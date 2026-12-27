import { and, eq } from "drizzle-orm";
import {
  quizAnswers,
  quizAttempts,
  quizOptions,
  quizQuestions,
  quizzes,
} from "~/db/schema";
import type { Db } from "./db";

export function calculateGrade(score: number): string {
  if (score >= 0.9) return "A";
  if (score >= 0.8) return "B";
  if (score >= 0.7) return "C";
  if (score >= 0.6) return "D";
  return "F";
}

export type QuestionResult = {
  questionId: number;
  correct: boolean;
  selectedOptionId: number | null;
  correctOptionId: number | null;
};

type Question = typeof quizQuestions.$inferSelect;

// Multiple-choice and true/false questions both have exactly one correct
// option.
function findCorrectOptionId(db: Db, question: Question): number | null {
  const correctOpt = db
    .select()
    .from(quizOptions)
    .where(
      and(
        eq(quizOptions.questionId, question.id),
        eq(quizOptions.isCorrect, true)
      )
    )
    .get();
  return correctOpt ? correctOpt.id : null;
}

function scoreQuestion(
  db: Db,
  question: Question,
  selected: number | undefined
): QuestionResult {
  if (!selected) {
    return {
      questionId: question.id,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    };
  }
  const correctOptionId = findCorrectOptionId(db, question);
  return {
    questionId: question.id,
    correct: selected === correctOptionId,
    selectedOptionId: selected,
    correctOptionId,
  };
}

function recordAttempt(
  db: Db,
  attempt: { userId: number; quizId: number; score: number; passed: boolean },
  questionResults: QuestionResult[]
) {
  const saved = db.insert(quizAttempts).values(attempt).returning().get();

  for (const result of questionResults) {
    if (result.selectedOptionId !== null) {
      db.insert(quizAnswers)
        .values({
          attemptId: saved.id,
          questionId: result.questionId,
          selectedOptionId: result.selectedOptionId,
        })
        .run();
    }
  }

  return saved;
}

function scoreAndRecord(
  db: Db,
  { userId, quizId }: { userId: number; quizId: number },
  selectedAnswers: Record<number, number>
) {
  const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
  if (!quiz) {
    console.error("quiz not found");
    return null;
  }

  const questions = db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(quizQuestions.position)
    .all();

  const questionResults = questions.map((q) =>
    scoreQuestion(db, q, selectedAnswers[q.id])
  );
  const correct = questionResults.filter((r) => r.correct).length;
  const total = questions.length;
  const scoreValue = total > 0 ? correct / total : 0;
  const passed = scoreValue > 0.7;

  const attempt = recordAttempt(
    db,
    { userId, quizId, score: scoreValue, passed },
    questionResults
  );

  return {
    attemptId: attempt.id,
    score: scoreValue,
    passed,
    grade: calculateGrade(scoreValue),
    totalCorrect: correct,
    totalQuestions: total,
    questionResults,
  };
}

/**
 * Scores the learner's answers, records the attempt, and returns the result
 * for the page. Null when the quiz is missing or scoring failed.
 */
export function submitQuiz(
  db: Db,
  attempt: { userId: number; quizId: number },
  selectedAnswers: Record<number, number>
) {
  try {
    return scoreAndRecord(db, attempt, selectedAnswers);
  } catch (error) {
    console.error(error);
    return null;
  }
}
