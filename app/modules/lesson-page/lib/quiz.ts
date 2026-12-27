import { and, desc, eq, inArray } from "drizzle-orm";
import {
  quizOptions,
  quizQuestions,
  quizzes,
  quizAttempts,
  type QuestionType,
} from "~/db/schema";
import type { Db } from "./db";

type Quiz = typeof quizzes.$inferSelect;

function getQuizWithQuestions(db: Db, quiz: Quiz) {
  const questions = db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quiz.id))
    .orderBy(quizQuestions.position)
    .all();

  const options =
    questions.length === 0
      ? []
      : db
          .select()
          .from(quizOptions)
          .where(
            inArray(
              quizOptions.questionId,
              questions.map((question) => question.id)
            )
          )
          .orderBy(quizOptions.id)
          .all();
  const questionsWithOptions = questions.map((question) => ({
    ...question,
    options: options.filter((option) => option.questionId === question.id),
  }));

  return { ...quiz, questions: questionsWithOptions };
}

function getBestAttempt(db: Db, userId: number, quizId: number) {
  return db
    .select()
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.userId, userId), eq(quizAttempts.quizId, quizId))
    )
    .orderBy(desc(quizAttempts.score))
    .limit(1)
    .get();
}

export type StudentQuiz = {
  id: number;
  title: string;
  passingScore: number;
  questions: Array<{
    id: number;
    questionText: string;
    questionType: QuestionType;
    position: number;
    options: Array<{ id: number; optionText: string }>;
  }>;
};

function withoutAnswers(
  quizData: ReturnType<typeof getQuizWithQuestions>
): StudentQuiz {
  return {
    id: quizData.id,
    title: quizData.title,
    passingScore: quizData.passingScore,
    questions: quizData.questions.map((q) => ({
      id: q.id,
      questionText: q.questionText,
      questionType: q.questionType,
      position: q.position,
      options: q.options.map((o) => ({
        id: o.id,
        optionText: o.optionText,
      })),
    })),
  };
}

/**
 * The lesson's quiz as the student may see it — with isCorrect stripped from
 * every option so answers aren't leaked to the client — and their best
 * attempt so far.
 */
export function getQuizForStudent(
  db: Db,
  lessonId: number,
  userId: number | null
) {
  let bestAttempt: { score: number; passed: boolean } | null = null;

  const quizRecord = findLessonQuiz(db, lessonId);
  if (!quizRecord) return { quiz: null, bestAttempt };

  const quiz = withoutAnswers(getQuizWithQuestions(db, quizRecord));

  if (userId) {
    const best = getBestAttempt(db, userId, quizRecord.id);
    if (best) bestAttempt = { score: best.score, passed: best.passed };
  }

  return { quiz, bestAttempt };
}

function findLessonQuiz(db: Db, lessonId: number) {
  return db.select().from(quizzes).where(eq(quizzes.lessonId, lessonId)).get();
}

/** The quiz, only if it belongs to this lesson. */
export function findQuizOnLesson(db: Db, lessonId: number, quizId: number) {
  const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
  return quiz?.lessonId === lessonId ? quiz : undefined;
}
