import { useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, ChevronDown, Circle, PlayCircle } from "lucide-react";
import { LessonProgressStatus } from "~/db/schema";
import { cn } from "~/lib/utils";
import type { CourseSummary, Curriculum } from "./types";

type SidebarProps = {
  course: CourseSummary;
  curriculum: Curriculum;
  currentLessonId: number;
  lessonProgressMap: Record<number, LessonProgressStatus>;
  enrolled: boolean;
};

function useExpandedModules(curriculum: Curriculum, currentLessonId: number) {
  // Find which module the current lesson belongs to
  const currentModuleId = curriculum.find((m) =>
    m.lessons.some((l) => l.id === currentLessonId)
  )?.id;

  const [expandedModules, setExpandedModules] = useState<Set<number>>(() => {
    // Start with current module expanded
    const initial = new Set<number>();
    if (currentModuleId) initial.add(currentModuleId);
    return initial;
  });

  function toggleModule(moduleId: number) {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return next;
    });
  }

  return [expandedModules, toggleModule] as const;
}

function StatusIcon({
  enrolled,
  status,
}: {
  enrolled: boolean;
  status?: LessonProgressStatus;
}) {
  if (enrolled && status === LessonProgressStatus.Completed) {
    return <CheckCircle2 className="size-3.5 shrink-0 text-green-500" />;
  }
  if (enrolled && status === LessonProgressStatus.InProgress) {
    return <PlayCircle className="size-3.5 shrink-0 text-blue-500" />;
  }
  return <Circle className="size-3.5 shrink-0" />;
}

function ModuleLessons({
  lessons,
  course,
  currentLessonId,
  lessonProgressMap,
  enrolled,
}: Omit<SidebarProps, "curriculum"> & {
  lessons: Curriculum[number]["lessons"];
}) {
  return (
    <ul className="ml-4 space-y-0.5 py-1">
      {lessons.map((l) => (
        <li key={l.id}>
          <Link
            to={`/courses/${course.slug}/lessons/${l.id}`}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
              l.id === currentLessonId
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <StatusIcon enrolled={enrolled} status={lessonProgressMap[l.id]} />
            <span className="truncate">{l.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CurriculumSidebar(props: SidebarProps) {
  const { course, curriculum, currentLessonId } = props;
  const [expandedModules, toggleModule] = useExpandedModules(
    curriculum,
    currentLessonId
  );

  return (
    <aside className="hidden w-72 shrink-0 border-r border-border lg:block">
      <div className="sticky top-0 flex h-screen flex-col overflow-y-auto">
        <div className="border-b border-border p-4">
          <Link
            to={`/courses/${course.slug}`}
            className="text-sm font-semibold hover:text-primary"
          >
            {course.title}
          </Link>
        </div>

        <nav className="flex-1 p-2">
          {curriculum.map((mod) => (
            <div key={mod.id} className="mb-1">
              <button
                onClick={() => toggleModule(mod.id)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground/80 hover:bg-muted"
              >
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 transition-transform",
                    !expandedModules.has(mod.id) && "-rotate-90"
                  )}
                />
                <span className="flex-1 text-left">{mod.title}</span>
              </button>

              {expandedModules.has(mod.id) && (
                <ModuleLessons {...props} lessons={mod.lessons} />
              )}
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
}
