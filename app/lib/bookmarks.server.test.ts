import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData } from "~/test/setup";
import * as schema from "~/db/schema";
import { isBookmarked, listBookmarks, toggleBookmark } from "./bookmarks.server";

let db: ReturnType<typeof createTestDb>;
let base: ReturnType<typeof seedBaseData>;
let lessonId: number;
let otherLessonId: number;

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
  otherLessonId = db
    .insert(schema.lessons)
    .values({ moduleId: module.id, title: "Lesson 2", position: 2 })
    .returning()
    .get().id;
});

describe("toggling a Bookmark", () => {
  it("adds a Bookmark when there is none", () => {
    expect(toggleBookmark(db, base.user.id, lessonId)).toBe(true);
    expect(isBookmarked(db, base.user.id, lessonId)).toBe(true);
  });

  it("removes the Bookmark the second time", () => {
    toggleBookmark(db, base.user.id, lessonId);
    expect(toggleBookmark(db, base.user.id, lessonId)).toBe(false);
    expect(isBookmarked(db, base.user.id, lessonId)).toBe(false);
  });

  it("keeps each Student's Bookmarks separate", () => {
    toggleBookmark(db, base.user.id, lessonId);
    expect(isBookmarked(db, base.instructor.id, lessonId)).toBe(false);
  });
});

describe("listing Bookmarks", () => {
  it("returns only the Student's own, with the Lesson's Course", () => {
    toggleBookmark(db, base.user.id, lessonId);
    toggleBookmark(db, base.instructor.id, otherLessonId);

    expect(listBookmarks(db, base.user.id)).toEqual([
      expect.objectContaining({
        lessonId,
        lessonTitle: "Lesson 1",
        moduleTitle: "Basics",
        courseTitle: "Test Course",
        courseSlug: "test-course",
      }),
    ]);
  });
});
