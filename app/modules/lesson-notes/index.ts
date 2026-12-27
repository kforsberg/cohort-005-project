import { z } from "zod";
import { describeDraft, noteBodySchema, type NoteDraft } from "./lib/draft";

export type { NoteDraft };

/**
 * The save-note action's form schema. The editor's Save button reads the
 * same rules through `describeNoteDraft`, so it never offers a save the
 * action will refuse.
 */
export const saveNoteSchema = z.object({ body: noteBodySchema });

/**
 * What the note editor shows for the text a Student has typed so far:
 * the character counter, and whether Save is allowed.
 */
export function describeNoteDraft(body: string): NoteDraft {
  return describeDraft(body);
}
