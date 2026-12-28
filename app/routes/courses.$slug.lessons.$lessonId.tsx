import type { Route } from "./+types/courses.$slug.lessons.$lessonId";
import {
  coursePermissions,
  type Capability,
  type CourseRef,
} from "~/modules/permissions/course-permissions.server";
import { lessonPage } from "~/modules/lesson-page/index.server";
import {
  createComment,
  deleteComment,
  editComment,
} from "~/lib/comments.server";
import { defaultNotifications } from "~/lib/notifications.server";
import { isBookmarked, toggleBookmark } from "~/lib/bookmarks.server";
import { getNote, saveNote } from "~/lib/notes.server";
import { saveNoteSchema } from "~/modules/lesson-notes";
import { renderMarkdown } from "~/lib/markdown.server";
import { parseFormData } from "~/lib/validation";
import { db } from "~/db";
import { FullLesson } from "~/components/lesson/full-lesson";
import { LockedLesson } from "~/components/lesson/locked-lesson";
import { LessonError } from "~/components/lesson/lesson-error";
import { data } from "react-router";
import { z } from "zod";

const createCommentSchema = z.object({
  intent: z.literal("create-comment"),
  body: z.string(),
  parentId: z.coerce.number().int().optional(),
});

const editCommentSchema = z.object({
  intent: z.literal("edit-comment"),
  commentId: z.coerce.number().int(),
  body: z.string(),
});

const id = z.coerce.number().int().positive();

// Answers arrive as fields named "question-{questionId}" whose value is the
// chosen option's id. A field that isn't a valid pair is ignored, as an
// unanswered question.
const submitQuizSchema = z
  .object({ quizId: id })
  .catchall(z.unknown())
  .transform(({ quizId, ...fields }) => {
    const selectedAnswers: Record<number, number> = {};
    for (const [key, value] of Object.entries(fields)) {
      const questionId = id.safeParse(key.match(/^question-(.+)$/)?.[1]);
      const optionId = id.safeParse(value);
      if (questionId.success && optionId.success) {
        selectedAnswers[questionId.data] = optionId.data;
      }
    }
    return { quizId, selectedAnswers };
  });

const deleteCommentSchema = z.object({
  intent: z.literal("delete-comment"),
  commentId: z.coerce.number().int(),
});

/**
 * The course named by this route's slug, through this lesson. A lesson in
 * another course, or a malformed lesson id, counts as not found.
 */
function lessonRef(params: { slug: string; lessonId: string }): CourseRef {
  return { slug: params.slug, lessonId: params.lessonId };
}

/**
 * What each action intent needs: comments, Bookmarks and Notes need view;
 * progress and quizzes need take. Moderating Discussions (deleting someone
 * else's post) additionally needs manage, checked in the delete intent.
 */
const INTENT_CAPABILITY: Record<string, Capability | undefined> = {
  "create-comment": "view",
  "edit-comment": "view",
  "delete-comment": "view",
  "toggle-bookmark": "view",
  "save-note": "view",
  "mark-complete": "take",
  "submit-quiz": "take",
};

export function meta({ loaderData }: Route.MetaArgs) {
  const title = loaderData?.lesson?.title ?? "Lesson";
  const courseTitle = loaderData?.course?.title ?? "Course";
  return [{ title: `${title} — ${courseTitle} — Cadence` }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
  // Not found covers an unknown course, a malformed lesson id, and a lesson
  // from another course.
  const decisions = await coursePermissions.getCourseDecisions(
    request,
    lessonRef(params)
  );
  if (!decisions.found) {
    throw data("Lesson not found", { status: 404 });
  }

  const { course, person, enrolled, view, take, manage } = decisions;
  const currentUserId = person?.id ?? null;
  const lessonId = Number(params.lessonId);

  const page = lessonPage.find(course.id, lessonId);
  if (!page) {
    throw data("Lesson not found", { status: 404 });
  }
  const { lesson, module: mod, curriculum } = page;
  const courseSummary = {
    id: page.course.id,
    title: page.course.title,
    slug: page.course.slug,
  };

  // Someone who can't view the content gets the lesson's title, its module and
  // the course outline — never the body, video or quiz — plus the reason, so
  // the page can show the right call to action.
  if (!view.allowed) {
    return {
      view: "locked" as const,
      course: courseSummary,
      curriculum,
      module: { id: mod.id, title: mod.title },
      lesson: { id: lesson.id, title: lesson.title },
      enrolled,
      lockedReason: view.reason,
    };
  }

  // Progress is recorded only for people who can take the course, so a
  // Student under a Country Lock gets none.
  const progress =
    currentUserId && take.allowed
      ? lessonPage.recordVisit(
          { userId: currentUserId, courseId: course.id },
          lesson
        )
      : {
          lessonStatus: null,
          lessonProgressMap: {},
          lastWatchPosition: 0,
          watchProgress: 0,
        };

  // Everything from here on is behind the can-view-content bar above:
  // comments, Bookmarks and Notes are confidential to the course.
  const note = currentUserId ? getNote(db, currentUserId, lessonId) : undefined;

  return {
    view: "full" as const,
    course: courseSummary,
    curriculum,
    module: { id: mod.id, title: mod.title },
    lesson,
    contentHtml: lesson.content ? await renderMarkdown(lesson.content) : null,
    ...progress,
    enrolled,
    currentUserId,
    prevLesson: page.prevLesson,
    nextLesson: page.nextLesson,
    ...lessonPage.quizFor(lessonId, currentUserId),
    comments: await lessonPage.thread(lessonId),
    canModerate: manage.allowed,
    instructorName: lessonPage.instructorName(course.instructorId),
    bookmarked: currentUserId
      ? isBookmarked(db, currentUserId, lessonId)
      : false,
    note: note ? { body: note.body, updatedAt: note.updatedAt } : null,
  };
}

export async function action({ params, request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  // Every intent checks its own capability here — loader guards don't protect
  // actions. The ref includes the lesson, so a lesson from another course (or
  // a malformed id) is a 404.
  const capability =
    typeof intent === "string" ? INTENT_CAPABILITY[intent] : undefined;
  if (!capability) {
    throw data("Invalid action", { status: 400 });
  }
  const ref = lessonRef(params);
  const { person } = await coursePermissions.requireCapability(
    request,
    capability,
    ref
  );
  const currentUserId = person.id;
  const lessonId = Number(params.lessonId);

  if (
    intent === "create-comment" ||
    intent === "edit-comment" ||
    intent === "delete-comment"
  ) {
    try {
      if (intent === "create-comment") {
        const parsed = parseFormData(formData, createCommentSchema);
        if (!parsed.success) {
          return { ok: false, error: "Enter a comment before posting." };
        }
        const created = await createComment(
          db,
          currentUserId,
          lessonId,
          parsed.data.parentId ?? null,
          parsed.data.body,
          new Date(),
          await defaultNotifications()
        );
        if (!created.ok) return created;
        return { ok: true };
      }

      if (intent === "edit-comment") {
        const parsed = parseFormData(formData, editCommentSchema);
        if (!parsed.success) {
          return { ok: false, error: "Enter a comment before saving." };
        }
        // Scope the id to this lesson so a comment elsewhere can't be reached
        // by posting its id to this route.
        if (!lessonPage.findComment(lessonId, parsed.data.commentId)) {
          throw data("Comment not found", { status: 404 });
        }
        const edited = editComment(
          db,
          parsed.data.commentId,
          currentUserId,
          parsed.data.body,
          new Date()
        );
        if (!edited.ok) return edited;
        return { ok: true };
      }

      const parsed = parseFormData(formData, deleteCommentSchema);
      if (!parsed.success) {
        return { ok: false, error: "Could not delete that comment." };
      }
      if (!lessonPage.findComment(lessonId, parsed.data.commentId)) {
        throw data("Comment not found", { status: 404 });
      }
      // Anyone who can view may delete their own posts; moderating someone
      // else's takes the manage capability.
      const decisions = coursePermissions.decide(person, ref);
      const canModerate = decisions.found && decisions.manage.allowed;
      const deleted = await deleteComment(
        db,
        parsed.data.commentId,
        currentUserId,
        canModerate,
        new Date(),
        await defaultNotifications()
      );
      if (!deleted.ok) return deleted;
      return { ok: true };
    } catch (error) {
      // Service validation failures are user-correctable; anything thrown as a
      // Response (404 above) should keep bubbling.
      if (error instanceof Error) {
        return { ok: false, error: error.message };
      }
      throw error;
    }
  }

  if (intent === "toggle-bookmark" || intent === "save-note") {
    if (intent === "toggle-bookmark") {
      const bookmarked = toggleBookmark(
        db,
        currentUserId,
        lessonId,
        new Date()
      );
      return { ok: true, bookmarked };
    }

    const parsed = parseFormData(formData, saveNoteSchema);
    if (!parsed.success) {
      return { ok: false, error: parsed.errors.body };
    }
    const saved = saveNote(
      db,
      currentUserId,
      lessonId,
      parsed.data.body,
      new Date()
    );
    if (!saved.ok) return saved;
    return { ok: true };
  }

  if (intent === "mark-complete") {
    lessonPage.markComplete(currentUserId, lessonId, new Date());
    return { success: true };
  }

  if (intent === "submit-quiz") {
    const parsed = submitQuizSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      throw data("Invalid quiz ID", { status: 400 });
    }
    const { quizId, selectedAnswers } = parsed.data;
    // Scope the quiz to this lesson so a quiz elsewhere can't be reached by
    // posting its id to this route.
    if (!lessonPage.findQuiz(lessonId, quizId)) {
      throw data("Quiz not found", { status: 404 });
    }

    const result = lessonPage.submitQuiz(
      { userId: currentUserId, quizId },
      selectedAnswers
    );
    if (!result) {
      throw data("Failed to score quiz", { status: 500 });
    }

    return { quizResult: result };
  }

  throw data("Invalid action", { status: 400 });
}

export default function LessonViewer({ loaderData }: Route.ComponentProps) {
  if (loaderData.view === "locked") {
    return <LockedLesson data={loaderData} />;
  }
  return <FullLesson data={loaderData} />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <LessonError error={error} />;
}
