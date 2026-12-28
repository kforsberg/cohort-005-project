import { describe, it, expect } from "vitest";
import { addCourse, addLesson, addModule, setup } from "./fixtures";

function courseWithTwoModules() {
  const world = setup();
  const second = addModule(world.db, world.course.id, 2);
  const first = addModule(world.db, world.course.id, 1);
  const b1 = addLesson(world.db, second.id, { position: 1, title: "B1" });
  const a2 = addLesson(world.db, first.id, { position: 2, title: "A2" });
  const a1 = addLesson(world.db, first.id, { position: 1, title: "A1" });
  return { ...world, first, second, a1, a2, b1 };
}

describe("lessonPage.find", () => {
  it("returns the outline in module and lesson order", () => {
    const { page, course, a1, first, second } = courseWithTwoModules();

    const found = page.find(course.id, a1.id);

    expect(found?.curriculum).toEqual([
      {
        id: first.id,
        title: "Module 1",
        lessons: [
          { id: a1.id, title: "A1" },
          expect.objectContaining({ title: "A2" }),
        ],
      },
      {
        id: second.id,
        title: "Module 2",
        lessons: [expect.objectContaining({ title: "B1" })],
      },
    ]);
    expect(found?.lesson.id).toBe(a1.id);
    expect(found?.module.id).toBe(first.id);
    expect(found?.course).toMatchObject({
      id: course.id,
      instructorName: "Test Instructor",
      categoryName: "Programming",
    });
  });

  it("links neighbours across a module boundary", () => {
    const { page, course, a2, a1, b1, first } = courseWithTwoModules();

    const found = page.find(course.id, a2.id);

    expect(found?.prevLesson).toEqual({
      id: a1.id,
      title: "A1",
      moduleId: first.id,
      moduleTitle: "Module 1",
    });
    expect(found?.nextLesson).toMatchObject({ id: b1.id, title: "B1" });
  });

  it("has no previous lesson at the start or next lesson at the end", () => {
    const { page, course, a1, b1 } = courseWithTwoModules();

    expect(page.find(course.id, a1.id)?.prevLesson).toBeNull();
    expect(page.find(course.id, a1.id)?.nextLesson).not.toBeNull();
    expect(page.find(course.id, b1.id)?.nextLesson).toBeNull();
    expect(page.find(course.id, b1.id)?.prevLesson).not.toBeNull();
  });

  it("returns null for a missing course", () => {
    const { page, course, db } = setup();
    const mod = addModule(db, course.id, 1);
    const lesson = addLesson(db, mod.id, { position: 1 });

    expect(page.find(course.id, lesson.id)).not.toBeNull();
    expect(page.find(9999, lesson.id)).toBeNull();
  });

  it("leaves out another course's lessons", () => {
    const { page, db, course, a1, instructor } = courseWithTwoModules();
    const other = addCourse(db, instructor.id, "other");
    addLesson(db, addModule(db, other.id, 1).id, { position: 1 });

    const lessons = page
      .find(course.id, a1.id)
      ?.curriculum.flatMap((m) => m.lessons.map((l) => l.title));

    expect(lessons).toEqual(["A1", "A2", "B1"]);
  });

  it("returns null for a missing lesson", () => {
    const { page, course } = courseWithTwoModules();
    expect(page.find(course.id, 9999)).toBeNull();
  });
});

describe("lessonPage.instructorName", () => {
  it("names the instructor", () => {
    const { page, instructor } = setup();
    expect(page.instructorName(instructor.id)).toBe("Test Instructor");
  });

  it("falls back when the instructor is gone", () => {
    const { page } = setup();
    expect(page.instructorName(9999)).toBe("your instructor");
  });
});
