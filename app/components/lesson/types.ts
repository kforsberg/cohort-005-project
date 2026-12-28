import type { LessonProgressStatus } from "~/db/schema";
import type { RenderedComment } from "~/components/comment-thread";
import type { DenialReason } from "~/modules/permissions/course-permissions.server";
import type {
  FlatLesson,
  StudentQuiz,
  QuestionResult,
} from "~/modules/lesson-page/index.server";

export type Curriculum = Array<{
  id: number;
  title: string;
  lessons: Array<{ id: number; title: string }>;
}>;

export type CourseSummary = { id: number; title: string; slug: string };

export type ModuleSummary = { id: number; title: string };

export type BestAttempt = { score: number; passed: boolean };

export type QuizResult = {
  attemptId: number;
  score: number;
  passed: boolean;
  grade: string;
  totalCorrect: number;
  totalQuestions: number;
  questionResults: QuestionResult[];
};

export type LockedLessonData = {
  course: CourseSummary;
  curriculum: Curriculum;
  module: ModuleSummary;
  lesson: { id: number; title: string };
  enrolled: boolean;
  lockedReason: DenialReason;
};

export type FullLessonData = {
  course: CourseSummary;
  curriculum: Curriculum;
  module: ModuleSummary;
  lesson: {
    id: number;
    title: string;
    videoUrl: string | null;
    githubRepoUrl: string | null;
    durationMinutes: number | null;
  };
  contentHtml: string | null;
  lessonStatus: LessonProgressStatus | null;
  enrolled: boolean;
  currentUserId: number | null;
  prevLesson: FlatLesson | null;
  nextLesson: FlatLesson | null;
  quiz: StudentQuiz | null;
  bestAttempt: BestAttempt | null;
  lastWatchPosition: number;
  watchProgress: number;
  lessonProgressMap: Record<number, LessonProgressStatus>;
  comments: RenderedComment[];
  canModerate: boolean;
  instructorName: string;
  bookmarked: boolean;
  note: { body: string; updatedAt: string } | null;
};
