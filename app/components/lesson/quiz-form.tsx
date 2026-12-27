import type { useFetcher } from "react-router";
import { QuizHeader } from "./quiz-header";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import type { LearnerQuiz } from "~/modules/lesson-page/index.server";

type Answers = Record<number, number>;
type Question = LearnerQuiz["questions"][number];

function QuestionField({
  question,
  index,
  selected,
  onSelect,
}: {
  question: Question;
  index: number;
  selected: number | undefined;
  onSelect: (optionId: number) => void;
}) {
  return (
    <div className="rounded-lg border p-4">
      <p className="mb-3 font-medium">
        {index + 1}. {question.questionText}
      </p>
      <div className="space-y-2">
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-muted"
          >
            <input
              type="radio"
              name={`question-${question.id}`}
              value={option.id}
              checked={selected === option.id}
              onChange={() => onSelect(option.id)}
              className="size-4 accent-primary"
            />
            <span className="text-sm">{option.optionText}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function SubmitRow({
  allAnswered,
  isSubmitting,
}: {
  allAnswered: boolean;
  isSubmitting: boolean;
}) {
  return (
    <div className="mt-6">
      <Button type="submit" disabled={!allAnswered || isSubmitting}>
        {isSubmitting ? "Submitting..." : "Submit Quiz"}
      </Button>
      {!allAnswered && (
        <p className="mt-2 text-sm text-muted-foreground">
          Please answer all questions before submitting.
        </p>
      )}
    </div>
  );
}

export function QuizForm({
  quiz,
  quizFetcher,
  isSubmitting,
  answers,
  onAnswersChange,
  onSubmit,
}: {
  quiz: LearnerQuiz;
  quizFetcher: ReturnType<typeof useFetcher>;
  isSubmitting: boolean;
  answers: Answers;
  onAnswersChange: (update: (prev: Answers) => Answers) => void;
  onSubmit: () => void;
}) {
  const allAnswered = quiz.questions.every((q) => answers[q.id] !== undefined);

  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <QuizHeader title={quiz.title} />
        <p className="mb-6 text-sm text-muted-foreground">
          Answer all questions and submit. Passing score:{" "}
          {Math.round(quiz.passingScore * 100)}%.
        </p>

        <quizFetcher.Form method="post" onSubmit={onSubmit}>
          <input type="hidden" name="intent" value="submit-quiz" />
          <input type="hidden" name="quizId" value={quiz.id} />

          <div className="space-y-6">
            {quiz.questions.map((question, qIndex) => (
              <QuestionField
                key={question.id}
                question={question}
                index={qIndex}
                selected={answers[question.id]}
                onSelect={(optionId) =>
                  onAnswersChange((prev) => ({
                    ...prev,
                    [question.id]: optionId,
                  }))
                }
              />
            ))}
          </div>

          <SubmitRow allAnswered={allAnswered} isSubmitting={isSubmitting} />
        </quizFetcher.Form>
      </CardContent>
    </Card>
  );
}
