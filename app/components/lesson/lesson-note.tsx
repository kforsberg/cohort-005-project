import { useState } from "react";
import { useFetcher } from "react-router";
import { Lock, NotebookPen } from "lucide-react";
import { LessonSection } from "~/components/lesson-section";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { cn, formatRelativeTime } from "~/lib/utils";
import { describeNoteDraft, type NoteDraft } from "~/modules/lesson-notes";

type SavedNote = { body: string; updatedAt: string };

export function LessonNote({ note }: { note: SavedNote | null }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const [body, setBody] = useState(note?.body ?? "");
  const isSaving = fetcher.state !== "idle";
  const error = fetcher.data?.error;
  const draft = describeNoteDraft(body);

  return (
    <LessonSection
      icon={NotebookPen}
      title="Your notes"
      description={
        <span className="inline-flex items-center gap-1">
          <Lock className="size-3" />
          Private to you. Jot things down while you watch.
        </span>
      }
    >
      <fetcher.Form method="post" className="space-y-2">
        <input type="hidden" name="intent" value="save-note" />
        <Textarea
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          aria-label="Your notes"
          placeholder="What do you want to remember from this lesson?"
          className="min-h-28 resize-y"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={isSaving || !draft.canSave}>
            {isSaving ? "Saving..." : "Save note"}
          </Button>
          <NoteStatus error={error} note={note} draft={draft} />
        </div>
      </fetcher.Form>
    </LessonSection>
  );
}

function NoteStatus({
  error,
  note,
  draft,
}: {
  error: string | undefined;
  note: SavedNote | null;
  draft: NoteDraft;
}) {
  return (
    <>
      {error && <span className="text-sm text-destructive">{error}</span>}
      {!error && note && (
        <span
          suppressHydrationWarning
          className="text-xs text-muted-foreground"
        >
          Last edited {formatRelativeTime(note.updatedAt)}
        </span>
      )}
      <span
        className={cn(
          "ml-auto text-xs",
          draft.tooLong ? "text-destructive" : "text-muted-foreground"
        )}
      >
        {draft.counter}
      </span>
    </>
  );
}
