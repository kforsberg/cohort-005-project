import { Clock, Github } from "lucide-react";
import { CommentThread } from "~/components/comment-thread";
import { LessonNote } from "~/components/lesson-note";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { YouTubePlayer } from "~/components/youtube-player";
import { formatDuration } from "~/lib/utils";
import { BookmarkToggle } from "./bookmark-toggle";
import { CompletionControls } from "./completion-controls";
import { CurriculumSidebar } from "./curriculum-sidebar";
import { LessonBreadcrumb } from "./lesson-breadcrumb";
import { LessonPager } from "./lesson-pager";
import { QuizSection } from "./quiz-section";
import type { FullLessonData } from "./types";
import { useAutoplay } from "./use-autoplay";

function LessonHeader({
  lesson,
  currentUserId,
  bookmarked,
}: Pick<FullLessonData, "lesson" | "currentUserId" | "bookmarked">) {
  return (
    <>
      <div className="mb-2 flex items-start justify-between gap-3">
        <h1 className="text-3xl font-bold">{lesson.title}</h1>
        {currentUserId && <BookmarkToggle bookmarked={bookmarked} />}
      </div>
      <div className="mb-6 flex items-center gap-3">
        {lesson.durationMinutes && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="size-4" />
            {formatDuration(lesson.durationMinutes, true, false, false)}
          </div>
        )}
        {lesson.githubRepoUrl && (
          <a
            href={lesson.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm">
              <Github className="mr-1.5 size-4" />
              Open Code
            </Button>
          </a>
        )}
      </div>
    </>
  );
}

function LessonVideo({ data }: { data: FullLessonData }) {
  const [autoplay, toggleAutoplay] = useAutoplay();
  const { lesson } = data;
  if (!lesson.videoUrl) return null;
  return (
    <YouTubePlayer
      videoUrl={lesson.videoUrl}
      lessonId={lesson.id}
      title={lesson.title}
      startPosition={data.lastWatchPosition}
      durationMinutes={lesson.durationMinutes}
      watchProgress={data.watchProgress}
      trackingEnabled={data.enrolled && !!data.currentUserId}
      autoplay={autoplay}
      onToggleAutoplay={toggleAutoplay}
    />
  );
}

function LessonContent({ data }: { data: FullLessonData }) {
  if (data.contentHtml) {
    return (
      <div
        className="prose prose-neutral dark:prose-invert mb-8 max-w-none"
        // oxlint-disable-next-line react/no-danger -- the instructor wrote this Markdown
        dangerouslySetInnerHTML={{ __html: data.contentHtml }}
      />
    );
  }
  if (data.lesson.videoUrl) return null;
  return (
    <Card className="mb-8">
      <CardContent className="py-12 text-center text-muted-foreground">
        No content has been added to this lesson yet.
      </CardContent>
    </Card>
  );
}

function LessonMain({ data }: { data: FullLessonData }) {
  const { course, lesson, currentUserId, enrolled, quiz } = data;
  const learning = enrolled && !!currentUserId;
  return (
    <div className="mx-auto max-w-4xl">
      <LessonHeader
        lesson={lesson}
        currentUserId={currentUserId}
        bookmarked={data.bookmarked}
      />
      <LessonVideo data={data} />
      {/* Note — under the video, so the Student can write while they watch */}
      {currentUserId && <LessonNote key={lesson.id} note={data.note} />}
      <LessonContent data={data} />
      {quiz && learning && (
        <QuizSection
          quiz={quiz}
          bestAttempt={data.bestAttempt}
          lessonId={lesson.id}
        />
      )}
      {learning && (
        <CompletionControls
          course={course}
          lesson={lesson}
          lessonStatus={data.lessonStatus}
          nextLesson={data.nextLesson}
        />
      )}
      {/* Questions & Discussion — confidential to people with access */}
      <CommentThread
        comments={data.comments}
        currentUserId={currentUserId}
        canModerate={data.canModerate}
        canPost
        instructorName={data.instructorName}
      />
      <LessonPager
        course={course}
        prevLesson={data.prevLesson}
        nextLesson={data.nextLesson}
      />
    </div>
  );
}

export function FullLesson({ data }: { data: FullLessonData }) {
  return (
    <div className="flex">
      <CurriculumSidebar
        course={data.course}
        curriculum={data.curriculum}
        currentLessonId={data.lesson.id}
        lessonProgressMap={data.lessonProgressMap}
        enrolled={data.enrolled}
      />
      <div className="flex-1 p-6 lg:p-8">
        <LessonBreadcrumb
          course={data.course}
          mod={data.module}
          lessonTitle={data.lesson.title}
        />
        <LessonMain data={data} />
      </div>
    </div>
  );
}
