import { describeDraft, type NoteDraft } from "./lib/draft";

export type { NoteDraft };

/**
 * What the note editor shows for the text a Student has typed so far:
 * the character counter, and whether Save is allowed. The rules mirror the
 * save-note action's schema, so the button never offers a save it will refuse.
 */
export function describeNoteDraft(body: string, max?: number): NoteDraft {
  return describeDraft(body, max);
}
