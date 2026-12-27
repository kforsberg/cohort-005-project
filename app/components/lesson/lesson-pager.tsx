import { Link } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "~/lib/utils";
import type { CourseSummary } from "./types";

type Neighbour = { id: number; title: string } | null;

function PagerLink({
  to,
  label,
  title,
  direction,
}: {
  to: string;
  label: string;
  title: string;
  direction: "back" | "forward";
}) {
  return (
    <Link
      to={to}
      className={cn(
        "flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground",
        direction === "forward" && "text-right"
      )}
    >
      {direction === "back" && <ChevronLeft className="size-4" />}
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-medium text-foreground">{title}</div>
      </div>
      {direction === "forward" && <ChevronRight className="size-4" />}
    </Link>
  );
}

export function LessonPager({
  course,
  prevLesson,
  nextLesson,
}: {
  course: CourseSummary;
  prevLesson: Neighbour;
  nextLesson: Neighbour;
}) {
  const lessonPath = (id: number) => `/courses/${course.slug}/lessons/${id}`;

  return (
    <div className="flex items-center justify-between border-t pt-6">
      {prevLesson ? (
        <PagerLink
          to={lessonPath(prevLesson.id)}
          label="Previous"
          title={prevLesson.title}
          direction="back"
        />
      ) : (
        <div />
      )}

      {nextLesson ? (
        <PagerLink
          to={lessonPath(nextLesson.id)}
          label="Next"
          title={nextLesson.title}
          direction="forward"
        />
      ) : (
        <PagerLink
          to={`/courses/${course.slug}`}
          label="Back to"
          title={course.title}
          direction="forward"
        />
      )}
    </div>
  );
}
