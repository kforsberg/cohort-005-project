import { and, eq, inArray } from "drizzle-orm";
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

// Multiple-choice and true/false questions both have exactly one correct
// option.
function findCorrectOptionIds(
  db: Db,
  questionIds: number[]
): Map<number, number> {
  if (questionIds.length === 0) return new Map();
  const correct = db
    .select({ id: quizOptions.id, questionId: quizOptions.questionId })
    .from(quizOptions)
    .where(
      and(
        inArray(quizOptions.questionId, questionIds),
        eq(quizOptions.isCorrect, true)
      )
    )
    .orderBy(quizOptions.id)
    .all();
  const byQuestion = new Map<number, number>();
  for (const option of correct) {
    if (!byQuestion.has(option.questionId)) {
      byQuestion.set(option.questionId, option.id);
    }
  }
  return byQuestion;
}

function scoreQuestion(
  questionId: number,
  selected: number | undefined,
  correctOptionId: number | null
): QuestionResult {
  if (!selected) {
    return {
      questionId,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    };
  }
  return {
    questionId,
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
  return db.transaction((tx) => {
    const saved = tx.insert(quizAttempts).values(attempt).returning().get();
    const answers = questionResults.flatMap((result) =>
      result.selectedOptionId === null
        ? []
        : [
            {
              attemptId: saved.id,
              questionId: result.questionId,
              selectedOptionId: result.selectedOptionId,
            },
          ]
    );
    if (answers.length > 0) tx.insert(quizAnswers).values(answers).run();
    return saved;
  });
}

/** The answers recorded for an attempt, in question order. */
export function getRecordedAnswers(db: Db, attemptId: number) {
  return db
    .select({
      questionId: quizAnswers.questionId,
      selectedOptionId: quizAnswers.selectedOptionId,
    })
    .from(quizAnswers)
    .innerJoin(quizQuestions, eq(quizQuestions.id, quizAnswers.questionId))
    .where(eq(quizAnswers.attemptId, attemptId))
    .orderBy(quizQuestions.position)
    .all();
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

  const correctOptionIds = findCorrectOptionIds(
    db,
    questions.map((q) => q.id)
  );
  const questionResults = questions.map((q) =>
    scoreQuestion(
      q.id,
      selectedAnswers[q.id],
      correctOptionIds.get(q.id) ?? null
    )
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
 * Scores the student's answers, records the attempt, and returns the result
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
