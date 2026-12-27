import { z } from "zod";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

export const noteBodySchema = z
  .string()
  .trim()
  .min(1, "Write something before saving your note.")
  .max(
    MAX_NOTE_LENGTH,
    `Your note is over ${MAX_NOTE_LENGTH.toLocaleString("en")} characters, so it was not saved.`
  );

export type NoteDraft = {
  length: number;
  max: number;
  tooLong: boolean;
  empty: boolean;
  canSave: boolean;
  counter: string;
};

export function describeDraft(body: string): NoteDraft {
  // The schema trims before it measures, so the counter does too.
  const length = body.trim().length;
  const max = MAX_NOTE_LENGTH;
  return {
    length,
    max,
    tooLong: length > max,
    empty: length === 0,
    canSave: noteBodySchema.safeParse(body).success,
    counter: `${length.toLocaleString("en")} / ${max.toLocaleString("en")}`,
  };
}
