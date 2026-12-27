import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type NoteDraft = {
  length: number;
  max: number;
  tooLong: boolean;
  empty: boolean;
  canSave: boolean;
  counter: string;
};

export function describeDraft(body: string, max = MAX_NOTE_LENGTH): NoteDraft {
  // The save-note schema trims before it measures, so the counter does too.
  const length = body.trim().length;
  const tooLong = length > max;
  const empty = length === 0;
  return {
    length,
    max,
    tooLong,
    empty,
    canSave: !tooLong && !empty,
    counter: `${length.toLocaleString("en")} / ${max.toLocaleString("en")}`,
  };
}
