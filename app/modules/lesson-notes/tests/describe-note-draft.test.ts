import { describe, it, expect } from "vitest";
import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { describeNoteDraft, saveNoteSchema } from "../index";

describe("describeNoteDraft", () => {
  it("allows saving a note with text in it", () => {
    expect(describeNoteDraft("Remember the Result type")).toEqual({
      length: 24,
      max: MAX_NOTE_LENGTH,
      tooLong: false,
      empty: false,
      canSave: true,
      counter: "24 / 2,000",
    });
  });

  it("refuses an empty note", () => {
    const draft = describeNoteDraft("");
    expect(draft.empty).toBe(true);
    expect(draft.canSave).toBe(false);
    expect(draft.counter).toBe("0 / 2,000");
  });

  it("treats a note of only whitespace as empty", () => {
    const draft = describeNoteDraft("  \n\t ");
    expect(draft.empty).toBe(true);
    expect(draft.canSave).toBe(false);
    expect(draft.length).toBe(0);
  });

  it("does not count the whitespace the save will trim off", () => {
    const draft = describeNoteDraft(`  ${"a".repeat(MAX_NOTE_LENGTH)}\n`);
    expect(draft.length).toBe(MAX_NOTE_LENGTH);
    expect(draft.canSave).toBe(true);
  });

  it("allows a note exactly at the limit", () => {
    const draft = describeNoteDraft("a".repeat(MAX_NOTE_LENGTH));
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("refuses a note one character over the limit", () => {
    const draft = describeNoteDraft("a".repeat(MAX_NOTE_LENGTH + 1));
    expect(draft.tooLong).toBe(true);
    expect(draft.canSave).toBe(false);
    expect(draft.counter).toBe("2,001 / 2,000");
  });

  it("allows Save exactly when the save-note action would accept the note", () => {
    for (const body of [
      "",
      "  ",
      "ok",
      " a ",
      "a".repeat(MAX_NOTE_LENGTH),
      "a".repeat(MAX_NOTE_LENGTH + 1),
    ]) {
      expect(describeNoteDraft(body).canSave).toBe(
        saveNoteSchema.safeParse({ body }).success
      );
    }
  });

  it("tells the Student why the save-note action refused a note", () => {
    const messages = (body: string) => {
      const result = saveNoteSchema.safeParse({ body });
      return result.success ? [] : result.error.issues.map((i) => i.message);
    };
    expect(messages(" ")).toEqual(["Write something before saving your note."]);
    expect(messages("a".repeat(MAX_NOTE_LENGTH + 1))).toEqual([
      "Your note is over 2,000 characters, so it was not saved.",
    ]);
  });
});
