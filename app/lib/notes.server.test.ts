import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { getNote, listNotes, saveNote } from "./notes.server";
import { MAX_NOTE_LENGTH } from "./notes";

const NOW = new Date(2026, 9, 6, 12, 0, 0);
const LATER = new Date(2026, 9, 6, 13, 0, 0);

let db: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;
let lessonId: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);

  const module = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();

  lessonId = db
    .insert(schema.lessons)
    .values({ moduleId: module.id, title: "Lesson 1", position: 1 })
    .returning()
    .get().id;
});

describe("saving a Note", () => {
  it("creates the Note with the body trimmed", () => {
    const result = saveNote(db, base.user.id, lessonId, "  remember this  ", NOW);

    expect(result).toMatchObject({
      ok: true,
      note: { body: "remember this", createdAt: NOW.toISOString() },
    });
  });

  it("updates the one Note instead of adding a second", () => {
    saveNote(db, base.user.id, lessonId, "first", NOW);
    saveNote(db, base.user.id, lessonId, "second", LATER);

    expect(listNotes(db, base.user.id)).toHaveLength(1);
    expect(getNote(db, base.user.id, lessonId)).toMatchObject({
      body: "second",
      createdAt: NOW.toISOString(),
      updatedAt: LATER.toISOString(),
    });
  });

  it("deletes the Note when the body is empty", () => {
    saveNote(db, base.user.id, lessonId, "first", NOW);

    expect(saveNote(db, base.user.id, lessonId, "   ", LATER)).toEqual({
      ok: true,
      note: null,
    });
    expect(getNote(db, base.user.id, lessonId)).toBeUndefined();
  });

  it(`refuses a body over ${MAX_NOTE_LENGTH} characters`, () => {
    const result = saveNote(
      db,
      base.user.id,
      lessonId,
      "a".repeat(MAX_NOTE_LENGTH + 1),
      NOW
    );

    expect(result.ok).toBe(false);
    expect(getNote(db, base.user.id, lessonId)).toBeUndefined();
  });
});

describe("listing Notes", () => {
  it("returns only the Student's own, with the Lesson's Course", () => {
    saveNote(db, base.user.id, lessonId, "mine", NOW);
    saveNote(db, base.instructor.id, lessonId, "not mine", NOW);

    expect(listNotes(db, base.user.id)).toEqual([
      expect.objectContaining({
        body: "mine",
        lessonId,
        lessonTitle: "Lesson 1",
        courseSlug: "test-course",
      }),
    ]);
  });
});
