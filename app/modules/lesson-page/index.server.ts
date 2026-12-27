import { db } from "~/db";
import {
  getCourseWithDetails,
  getLessonById,
  getModuleById,
  getNeighbours,
  getUserById,
  toCurriculum,
} from "./lib/curriculum";
import type { Db } from "./lib/db";
import {
  markLessonComplete,
  recordVisit,
  type VisitedLesson,
} from "./lib/progress";
import { findQuizOnLesson, getQuizForStudent } from "./lib/quiz";
import { getRecordedAnswers, submitQuiz } from "./lib/scoring";
import { findLessonComment, getRenderedThread } from "./lib/thread";

export type { FlatLesson } from "./lib/curriculum";
export type { StudentQuiz } from "./lib/quiz";
export type { QuestionResult } from "./lib/scoring";
export type { RenderedThreadComment } from "./lib/thread";

/**
 * The data behind a lesson page, bound to a database. The app uses
 * `lessonPage`; tests build their own against a test database.
 */
export function createLessonPage(database: Db) {
  return {
    /**
     * The course outline, the lesson, its module and its neighbours — or
     * null when any of them is missing.
     */
    find(courseId: number, lessonId: number) {
      const course = getCourseWithDetails(database, courseId);
      const lesson = getLessonById(database, lessonId);
      const mod = lesson ? getModuleById(database, lesson.moduleId) : undefined;
      if (!course || !lesson || !mod) return null;
      return {
        course,
        lesson,
        module: mod,
        curriculum: toCurriculum(course),
        ...getNeighbours(course, lessonId),
      };
    },
    instructorName(instructorId: number) {
      return getUserById(database, instructorId)?.name ?? "your instructor";
    },
    recordVisit(
      student: { userId: number; courseId: number },
      lesson: VisitedLesson
    ) {
      return recordVisit(database, student, lesson);
    },
    markComplete(userId: number, lessonId: number, now: Date) {
      return markLessonComplete(database, { userId, lessonId }, now);
    },
    thread(lessonId: number) {
      return getRenderedThread(database, lessonId);
    },
    findComment(lessonId: number, commentId: number) {
      return findLessonComment(database, lessonId, commentId);
    },
    quizFor(lessonId: number, userId: number | null) {
      return getQuizForStudent(database, lessonId, userId);
    },
    findQuiz(lessonId: number, quizId: number) {
      return findQuizOnLesson(database, lessonId, quizId);
    },
    submitQuiz(
      attempt: { userId: number; quizId: number },
      selectedAnswers: Record<number, number>
    ) {
      return submitQuiz(database, attempt, selectedAnswers);
    },
    recordedAnswers(attemptId: number) {
      return getRecordedAnswers(database, attemptId);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const lessonPage = /* @__PURE__ */ createLessonPage(db);
