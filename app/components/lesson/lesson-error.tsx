import { Link, isRouteErrorResponse } from "react-router";
import { AlertTriangle } from "lucide-react";
import { Button } from "~/components/ui/button";

function describeError(error: unknown) {
  if (!isRouteErrorResponse(error)) {
    return {
      title: "Something went wrong",
      message: "An unexpected error occurred while loading this lesson.",
    };
  }
  if (error.status === 404) {
    return {
      title: "Lesson not found",
      message:
        "The lesson you're looking for doesn't exist or may have been removed.",
    };
  }
  if (error.status === 401) {
    return {
      title: "Sign in required",
      message:
        typeof error.data === "string"
          ? error.data
          : "Please select a user from the DevUI panel.",
    };
  }
  return {
    title: `Error ${error.status}`,
    message: typeof error.data === "string" ? error.data : error.statusText,
  };
}

export function LessonError({ error }: { error: unknown }) {
  const { title, message } = describeError(error);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="text-center">
        <AlertTriangle className="mx-auto mb-4 size-12 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        <p className="mb-6 text-muted-foreground">{message}</p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/courses">
            <Button variant="outline">Browse Courses</Button>
          </Link>
          <Link to="/dashboard">
            <Button>My Dashboard</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
