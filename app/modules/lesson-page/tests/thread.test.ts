import { describe, it, expect } from "vitest";
import { UserRole } from "~/db/schema";
import { addComment, addLesson, addModule, addUser, setup } from "./fixtures";

function lessonWithStudents() {
  const world = setup();
  const mod = addModule(world.db, world.course.id, 1);
  const lesson = addLesson(world.db, mod.id, { position: 1 });
  const other = addLesson(world.db, mod.id, { position: 2 });
  return { ...world, lesson, other };
}

describe("lessonPage.thread", () => {
  it("renders comments oldest first with sanitised HTML", async () => {
    const { page, db, lesson, user } = lessonWithStudents();
    addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Second <script>alert(1)</script>",
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "**First**",
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const thread = await page.thread(lesson.id);

    expect(thread.map((c) => c.body)).toEqual([
      "**First**",
      "Second <script>alert(1)</script>",
    ]);
    expect(thread[0].bodyHtml).toContain("<strong>First</strong>");
    expect(thread[1].bodyHtml).not.toContain("<script>");
  });

  it("marks the course instructor and platform admins", async () => {
    const { page, db, lesson, user, instructor } = lessonWithStudents();
    const admin = addUser(db, "Ada Admin", UserRole.Admin);
    for (const author of [user, instructor, admin]) {
      addComment(db, { lessonId: lesson.id, userId: author.id, body: "Hi" });
    }

    const authors = (await page.thread(lesson.id)).map((c) => c.author);

    expect(authors).toEqual([
      {
        id: user.id,
        name: "Test User",
        avatarUrl: null,
        isInstructor: false,
        isPlatformAdmin: false,
      },
      expect.objectContaining({ isInstructor: true, isPlatformAdmin: false }),
      expect.objectContaining({ isInstructor: false, isPlatformAdmin: true }),
    ]);
  });

  it("nests replies under their question and drops deleted replies", async () => {
    const { page, db, lesson, user, instructor } = lessonWithStudents();
    const question = addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Why?",
      editedAt: "2026-01-01T00:00:00.000Z",
    });
    addComment(db, {
      lessonId: lesson.id,
      userId: instructor.id,
      body: "Because.",
      parentId: question.id,
    });
    addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Gone",
      parentId: question.id,
      deletedAt: "2026-01-01T00:00:00.000Z",
    });

    const [only, ...rest] = await page.thread(lesson.id);

    expect(rest).toEqual([]);
    expect(only.editedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(only.replies.map((r) => r.body)).toEqual(["Because."]);
    expect(only.replies[0].replies).toEqual([]);
  });

  it("drops a reply whose parent is itself a reply", async () => {
    const { page, db, lesson, user } = lessonWithStudents();
    const question = addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Q",
    });
    const reply = addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "R",
      parentId: question.id,
    });
    addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "R2",
      parentId: reply.id,
    });

    const [only] = await page.thread(lesson.id);

    expect(only.replies.map((r) => r.body)).toEqual(["R"]);
  });

  it("blanks a deleted question that still has replies", async () => {
    const { page, db, lesson, user, instructor } = lessonWithStudents();
    const question = addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Secret",
      editedAt: "2026-01-01T00:00:00.000Z",
      deletedAt: "2026-01-02T00:00:00.000Z",
    });
    addComment(db, {
      lessonId: lesson.id,
      userId: instructor.id,
      body: "Answer",
      parentId: question.id,
    });

    const [deleted] = await page.thread(lesson.id);

    expect(deleted).toMatchObject({
      deleted: true,
      body: "",
      bodyHtml: "",
      editedAt: null,
    });
    expect(deleted.replies).toHaveLength(1);
  });

  it("hides a deleted question with no replies", async () => {
    const { page, db, lesson, user } = lessonWithStudents();
    addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Never mind",
      deletedAt: "2026-01-01T00:00:00.000Z",
    });

    expect(await page.thread(lesson.id)).toEqual([]);
  });

  it("shows only this lesson's comments", async () => {
    const { page, db, lesson, other, user } = lessonWithStudents();
    addComment(db, { lessonId: other.id, userId: user.id, body: "Elsewhere" });

    expect(await page.thread(lesson.id)).toEqual([]);
  });

  it("is empty for a lesson that does not exist", async () => {
    const { page } = lessonWithStudents();
    expect(await page.thread(9999)).toEqual([]);
  });
});

describe("lessonPage.findComment", () => {
  it("finds a comment on this lesson only", () => {
    const { page, db, lesson, other, user } = lessonWithStudents();
    const comment = addComment(db, {
      lessonId: lesson.id,
      userId: user.id,
      body: "Hi",
    });

    expect(page.findComment(lesson.id, comment.id)?.id).toBe(comment.id);
    expect(page.findComment(other.id, comment.id)).toBeUndefined();
    expect(page.findComment(lesson.id, 9999)).toBeUndefined();
  });
});
