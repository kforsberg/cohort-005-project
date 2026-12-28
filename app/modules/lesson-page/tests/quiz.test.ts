import { describe, it, expect, vi } from "vitest";
import {
  addLesson,
  addModule,
  addQuiz,
  multipleChoice,
  setup,
  trueFalse,
} from "./fixtures";

function lessonWithQuiz(questionCount = 4) {
  const world = setup();
  const mod = addModule(world.db, world.course.id, 1);
  const lesson = addLesson(world.db, mod.id, { position: 1 });
  const other = addLesson(world.db, mod.id, { position: 2 });
  const specs = [
    trueFalse(true),
    multipleChoice(2),
    trueFalse(false),
    multipleChoice(0),
  ];
  const { quiz, questions } = addQuiz(
    world.db,
    lesson.id,
    specs.slice(0, questionCount)
  );
  const attempt = { userId: world.user.id, quizId: quiz.id };
  return { ...world, lesson, other, quiz, questions, attempt };
}

type Questions = ReturnType<typeof lessonWithQuiz>["questions"];

// Correct answers by question: True, C, False, A.
const CORRECT = [0, 2, 1, 0];

function answer(questions: Questions, picks: Array<number | undefined>) {
  const answers: Record<number, number> = {};
  questions.forEach((q, index) => {
    const pick = picks[index];
    if (pick !== undefined) answers[q.questionId] = q.options[pick];
  });
  return answers;
}

describe("lessonPage.quizFor", () => {
  it("hides which option is correct", () => {
    const { page, lesson, user, quiz, questions } = lessonWithQuiz(1);

    const { quiz: shown, bestAttempt } = page.quizFor(lesson.id, user.id);

    expect(shown).toEqual({
      id: quiz.id,
      title: "Check yourself",
      passingScore: 0.7,
      questions: [
        {
          id: questions[0].questionId,
          questionText: "Question 1",
          questionType: "true_false",
          position: 1,
          options: [
            { id: questions[0].options[0], optionText: "True" },
            { id: questions[0].options[1], optionText: "False" },
          ],
        },
      ],
    });
    expect(bestAttempt).toBeNull();
  });

  it("lists each question with only its own options, in order", () => {
    const { page, lesson, user, questions } = lessonWithQuiz(2);

    const shown = page.quizFor(lesson.id, user.id).quiz;

    expect(
      shown?.questions.map((q) => [q.id, q.options.map((o) => o.id)])
    ).toEqual(questions.map((q) => [q.questionId, q.options]));
  });

  it("reports the student's best attempt", () => {
    const { page, lesson, user, questions, attempt } = lessonWithQuiz();
    page.submitQuiz(attempt, answer(questions, CORRECT));
    page.submitQuiz(attempt, answer(questions, [1, 1, 1, 1]));

    expect(page.quizFor(lesson.id, user.id).bestAttempt).toEqual({
      score: 1,
      passed: true,
    });
  });

  it("has no best attempt for a signed-out visitor", () => {
    const { page, lesson, questions, attempt } = lessonWithQuiz();
    page.submitQuiz(attempt, answer(questions, CORRECT));

    const result = page.quizFor(lesson.id, null);

    expect(result.bestAttempt).toBeNull();
    expect(result.quiz).not.toBeNull();
  });

  it("has no quiz for a lesson without one", () => {
    const { page, other, user } = lessonWithQuiz();
    expect(page.quizFor(other.id, user.id)).toEqual({
      quiz: null,
      bestAttempt: null,
    });
  });
});

describe("lessonPage.findQuiz", () => {
  it("finds the quiz on its own lesson only", () => {
    const { page, lesson, other, quiz } = lessonWithQuiz();

    expect(page.findQuiz(lesson.id, quiz.id)?.id).toBe(quiz.id);
    expect(page.findQuiz(other.id, quiz.id)).toBeUndefined();
    expect(page.findQuiz(lesson.id, 9999)).toBeUndefined();
  });
});

describe("lessonPage.submitQuiz", () => {
  it("scores every answer and grades a full score A", () => {
    const { page, questions, attempt } = lessonWithQuiz();

    const result = page.submitQuiz(attempt, answer(questions, CORRECT));

    expect(result).toMatchObject({
      score: 1,
      passed: true,
      grade: "A",
      totalCorrect: 4,
      totalQuestions: 4,
    });
    expect(result?.questionResults[1]).toEqual({
      questionId: questions[1].questionId,
      correct: true,
      selectedOptionId: questions[1].options[2],
      correctOptionId: questions[1].options[2],
    });
  });

  it("marks a wrong answer and names the right one", () => {
    const { page, questions, attempt } = lessonWithQuiz();

    const result = page.submitQuiz(attempt, answer(questions, [1, 2, 1, 0]));

    expect(result?.questionResults[0]).toEqual({
      questionId: questions[0].questionId,
      correct: false,
      selectedOptionId: questions[0].options[1],
      correctOptionId: questions[0].options[0],
    });
    expect(result).toMatchObject({
      totalCorrect: 3,
      score: 0.75,
      passed: true,
      grade: "C",
    });
  });

  it("counts an unanswered question as wrong", () => {
    const { page, questions, attempt } = lessonWithQuiz();

    const result = page.submitQuiz(attempt, answer(questions, [0, 2, 1]));

    expect(result?.questionResults[3]).toEqual({
      questionId: questions[3].questionId,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    });
    expect(result?.totalCorrect).toBe(3);
  });

  it.each([
    [[0, 2, 1, 0], 1, "A"],
    [[0, 2, 1, 1], 0.75, "C"],
    [[0, 2, 0, 1], 0.5, "F"],
    [[1, 1, 0, 1], 0, "F"],
  ])("grades %j as %d (%s)", (picks, score, grade) => {
    const { page, questions, attempt } = lessonWithQuiz();
    const result = page.submitQuiz(attempt, answer(questions, picks));
    expect(result).toMatchObject({ score, grade, passed: score > 0.7 });
  });

  it("passes only above 70%", () => {
    const world = setup();
    const mod = addModule(world.db, world.course.id, 1);
    const lesson = addLesson(world.db, mod.id, { position: 1 });
    const specs = Array.from({ length: 10 }, () => trueFalse(true));
    const { quiz, questions } = addQuiz(world.db, lesson.id, specs);
    const attempt = { userId: world.user.id, quizId: quiz.id };
    const picks = (right: number) =>
      answer(
        questions,
        specs.map((_, i) => (i < right ? 0 : 1))
      );

    expect(world.page.submitQuiz(attempt, picks(7))).toMatchObject({
      passed: false,
      grade: "C",
    });
    expect(world.page.submitQuiz(attempt, picks(8))).toMatchObject({
      passed: true,
      grade: "B",
    });
    expect(world.page.submitQuiz(attempt, picks(9))).toMatchObject({
      grade: "A",
    });
    expect(world.page.submitQuiz(attempt, picks(6))).toMatchObject({
      grade: "D",
    });
    expect(world.page.submitQuiz(attempt, picks(5))).toMatchObject({
      grade: "F",
    });
  });

  it("records the attempt and the answers given", () => {
    const { page, lesson, user, questions, attempt } = lessonWithQuiz();

    const result = page.submitQuiz(attempt, answer(questions, [0, 0]));

    expect(page.recordedAnswers(result?.attemptId ?? 0)).toEqual([
      {
        questionId: questions[0].questionId,
        selectedOptionId: questions[0].options[0],
      },
      {
        questionId: questions[1].questionId,
        selectedOptionId: questions[1].options[0],
      },
    ]);
    expect(page.quizFor(lesson.id, user.id).bestAttempt).toEqual({
      score: 0.25,
      passed: false,
    });
  });

  it("scores a quiz with no questions as zero", () => {
    const { page, attempt } = lessonWithQuiz(0);
    expect(page.submitQuiz(attempt, {})).toMatchObject({
      score: 0,
      passed: false,
      totalQuestions: 0,
    });
  });

  it("returns null for a missing quiz", () => {
    const { page, user } = lessonWithQuiz();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(page.submitQuiz({ userId: user.id, quizId: 9999 }, {})).toBeNull();
    expect(errors).toHaveBeenCalledWith("quiz not found");
    errors.mockRestore();
  });

  it("returns null when recording the attempt fails", () => {
    const { page, quiz, questions } = lessonWithQuiz();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = page.submitQuiz(
      { userId: 9999, quizId: quiz.id },
      answer(questions, CORRECT)
    );

    expect(result).toBeNull();
    expect(errors).toHaveBeenCalledOnce();
    errors.mockRestore();
  });
});
