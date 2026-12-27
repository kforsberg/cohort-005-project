import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { toast } from "sonner";
import { RotateCcw, Trophy } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import type { LearnerQuiz } from "~/modules/lesson-page/index.server";
import { QuizForm } from "./quiz-form";
import { QuizResultCard } from "./quiz-result";
import type { BestAttempt, QuizResult } from "./types";

function PassedQuizCard({
  quiz,
  bestAttempt,
  onRetake,
}: {
  quiz: LearnerQuiz;
  bestAttempt: BestAttempt;
  onRetake: () => void;
}) {
  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="size-5 text-green-600" />
            <span className="font-medium">{quiz.title}</span>
            <span className="text-sm text-muted-foreground">
              — Best score: {Math.round(bestAttempt.score * 100)}%
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={onRetake}>
            <RotateCcw className="mr-2 size-4" />
            Retake
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function useResultToast(quizResult: QuizResult | null, retaking: boolean) {
  useEffect(() => {
    if (quizResult && !retaking) {
      if (quizResult.passed) {
        toast.success(
          `Quiz passed! Score: ${Math.round(quizResult.score * 100)}%`
        );
      } else {
        toast.error(
          `Quiz not passed. Score: ${Math.round(quizResult.score * 100)}%`
        );
      }
    }
  }, [quizResult, retaking]);
}

export function QuizSection({
  quiz,
  bestAttempt,
  lessonId,
}: {
  quiz: LearnerQuiz;
  bestAttempt: BestAttempt | null;
  lessonId: number;
}) {
  const quizFetcher = useFetcher({ key: `quiz-${lessonId}` });
  const quizResult: QuizResult | null = quizFetcher.data?.quizResult ?? null;
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});
  const [showQuiz, setShowQuiz] = useState(!bestAttempt?.passed);
  const [retaking, setRetaking] = useState(false);
  useResultToast(quizResult, retaking);

  if (quizResult && !retaking) {
    const retake = () => {
      setSelectedAnswers({});
      setRetaking(true);
    };
    return (
      <QuizResultCard quiz={quiz} quizResult={quizResult} onRetake={retake} />
    );
  }

  if (!showQuiz && bestAttempt?.passed) {
    return (
      <PassedQuizCard
        quiz={quiz}
        bestAttempt={bestAttempt}
        onRetake={() => setShowQuiz(true)}
      />
    );
  }

  return (
    <QuizForm
      quiz={quiz}
      quizFetcher={quizFetcher}
      isSubmitting={quizFetcher.state !== "idle"}
      answers={selectedAnswers}
      onAnswersChange={setSelectedAnswers}
      onSubmit={() => setRetaking(false)}
    />
  );
}
