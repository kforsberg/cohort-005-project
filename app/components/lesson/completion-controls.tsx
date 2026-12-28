import { useEffect } from "react";
import { Link, useFetcher, useNavigate } from "react-router";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Button } from "~/components/ui/button";
import { LessonProgressStatus } from "~/db/schema";
import type { CourseSummary } from "./types";

type NextLesson = { id: number; title: string } | null;

function CompletedRow({
  course,
  nextLesson,
}: {
  course: CourseSummary;
  nextLesson: NextLesson;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 text-green-600">
        <CheckCircle2 className="size-5" />
        <span className="font-medium">Lesson completed</span>
      </div>
      {nextLesson && (
        <Link to={`/courses/${course.slug}/lessons/${nextLesson.id}`}>
          <Button variant="outline" size="sm">
            Up next: {nextLesson.title}
            <ChevronRight className="ml-1 size-4" />
          </Button>
        </Link>
      )}
    </div>
  );
}

function MarkCompleteLabel({
  isMarking,
  nextLesson,
}: {
  isMarking: boolean;
  nextLesson: NextLesson;
}) {
  if (nextLesson) {
    return isMarking ? (
      "Completing..."
    ) : (
      <>
        Up next: {nextLesson.title}
        <ChevronRight className="ml-1 size-4" />
      </>
    );
  }
  return (
    <>
      <CheckCircle2 className="mr-2 size-4" />
      {isMarking ? "Marking..." : "Mark as Complete"}
    </>
  );
}

export function CompletionControls({
  course,
  lesson,
  lessonStatus,
  nextLesson,
}: {
  course: CourseSummary;
  lesson: { id: number };
  lessonStatus: LessonProgressStatus | null;
  nextLesson: NextLesson;
}) {
  const fetcher = useFetcher({ key: `mark-complete-${lesson.id}` });
  const navigate = useNavigate();
  const isMarking =
    fetcher.state !== "idle" &&
    fetcher.formData?.get("intent") === "mark-complete";
  const justCompleted = fetcher.data?.success;
  const isCompleted =
    lessonStatus === LessonProgressStatus.Completed || justCompleted;

  // Navigate to next lesson after marking complete
  useEffect(() => {
    if (justCompleted && nextLesson) {
      navigate(`/courses/${course.slug}/lessons/${nextLesson.id}`);
    }
  }, [justCompleted, nextLesson, course.slug, navigate]);

  return (
    <div className="mb-8">
      {isCompleted ? (
        <CompletedRow course={course} nextLesson={nextLesson} />
      ) : (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="mark-complete" />
          <Button disabled={isMarking}>
            <MarkCompleteLabel isMarking={isMarking} nextLesson={nextLesson} />
          </Button>
        </fetcher.Form>
      )}
    </div>
  );
}
