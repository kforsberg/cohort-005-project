import { describe, it, expect } from "vitest";
import { LessonProgressStatus } from "~/db/schema";
import {
  addCourse,
  addLesson,
  addModule,
  addProgress,
  addWatchEvent,
  setup,
} from "./fixtures";

function courseWithLessons() {
  const world = setup();
  const mod = addModule(world.db, world.course.id, 1);
  const video = addLesson(world.db, mod.id, {
    position: 1,
    videoUrl: "https://youtu.be/x",
    durationMinutes: 10,
  });
  const reading = addLesson(world.db, mod.id, { position: 2 });
  const student = { userId: world.user.id, courseId: world.course.id };
  return { ...world, video, reading, student };
}

describe("lessonPage.recordVisit", () => {
  it("marks a first visit in progress", () => {
    const { page, reading, student } = courseWithLessons();

    const progress = page.recordVisit(student, reading);

    expect(progress).toEqual({
      lessonStatus: LessonProgressStatus.InProgress,
      lessonProgressMap: { [reading.id]: LessonProgressStatus.InProgress },
      lastWatchPosition: 0,
      watchProgress: 0,
    });
  });

  it("keeps a completed lesson completed on a later visit", () => {
    const { page, reading, student } = courseWithLessons();
    page.recordVisit(student, reading);
    page.markComplete(student.userId, reading.id);

    const progress = page.recordVisit(student, reading);

    expect(progress.lessonStatus).toBe(LessonProgressStatus.Completed);
  });

  it("lists every visited lesson in the course for the sidebar", () => {
    const { page, video, reading, student } = courseWithLessons();
    page.markComplete(student.userId, video.id);

    const progress = page.recordVisit(student, reading);

    expect(progress.lessonProgressMap).toEqual({
      [video.id]: LessonProgressStatus.Completed,
      [reading.id]: LessonProgressStatus.InProgress,
    });
  });

  it("does not list another student's progress", () => {
    const { page, reading, video, student, instructor } = courseWithLessons();
    page.markComplete(instructor.id, video.id);

    const progress = page.recordVisit(student, reading);

    expect(Object.keys(progress.lessonProgressMap)).toEqual([
      String(reading.id),
    ]);
  });

  it("does not list progress in another course", () => {
    const { page, db, reading, student, instructor } = courseWithLessons();
    const other = addCourse(db, instructor.id, "other");
    const elsewhere = addLesson(db, addModule(db, other.id, 1).id, {
      position: 1,
    });
    page.markComplete(student.userId, elsewhere.id);

    const progress = page.recordVisit(student, reading);

    expect(progress.lessonProgressMap).toEqual({
      [reading.id]: LessonProgressStatus.InProgress,
    });
  });

  it("lists nothing for a course with no lessons", () => {
    const { page, db, reading, student, instructor } = courseWithLessons();
    const empty = addCourse(db, instructor.id, "empty");
    const noModules = { ...student, courseId: empty.id };
    expect(
      page.recordVisit(noModules, reading).lessonProgressMap
    ).toStrictEqual({});

    addModule(db, empty.id, 1);
    expect(
      page.recordVisit(noModules, reading).lessonProgressMap
    ).toStrictEqual({});
  });

  it("moves a not-started lesson to in progress", () => {
    const { page, db, reading, student } = courseWithLessons();
    addProgress(
      db,
      { userId: student.userId, lessonId: reading.id },
      LessonProgressStatus.NotStarted
    );

    expect(page.recordVisit(student, reading).lessonStatus).toBe(
      LessonProgressStatus.InProgress
    );
  });

  it("starts a video never watched from the beginning", () => {
    const { page, video, student } = courseWithLessons();
    expect(page.recordVisit(student, video)).toMatchObject({
      lastWatchPosition: 0,
      watchProgress: 0,
    });
  });

  it("resumes the video from the latest event and reports the furthest point", () => {
    const { page, db, video, student } = courseWithLessons();
    const watcher = { userId: student.userId, lessonId: video.id };
    addWatchEvent(db, watcher, {
      positionSeconds: 450,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    addWatchEvent(db, watcher, {
      positionSeconds: 120,
      createdAt: "2026-01-01T11:00:00.000Z",
    });

    const progress = page.recordVisit(student, video);

    expect(progress.lastWatchPosition).toBe(120);
    expect(progress.watchProgress).toBe(75);
  });

  it("caps watch progress at 100%", () => {
    const { page, db, video, student } = courseWithLessons();
    addWatchEvent(
      db,
      { userId: student.userId, lessonId: video.id },
      { positionSeconds: 900, createdAt: "2026-01-01T10:00:00.000Z" }
    );

    expect(page.recordVisit(student, video).watchProgress).toBe(100);
  });

  it("reports no watch progress for a video with no duration", () => {
    const { page, db, video, student } = courseWithLessons();
    addWatchEvent(
      db,
      { userId: student.userId, lessonId: video.id },
      { positionSeconds: 60, createdAt: "2026-01-01T10:00:00.000Z" }
    );

    const progress = page.recordVisit(student, {
      ...video,
      durationMinutes: null,
    });

    expect(progress.lastWatchPosition).toBe(60);
    expect(progress.watchProgress).toBe(0);
  });

  it("ignores watch events on a lesson without a video", () => {
    const { page, db, reading, student } = courseWithLessons();
    addWatchEvent(
      db,
      { userId: student.userId, lessonId: reading.id },
      { positionSeconds: 60, createdAt: "2026-01-01T10:00:00.000Z" }
    );

    expect(page.recordVisit(student, reading).lastWatchPosition).toBe(0);
  });
});

describe("lessonPage.markComplete", () => {
  it("completes a lesson never visited", () => {
    const { page, reading, student } = courseWithLessons();

    const row = page.markComplete(student.userId, reading.id);

    expect(row.status).toBe(LessonProgressStatus.Completed);
    expect(row.completedAt).not.toBeNull();
  });

  it("completes a lesson in progress without a second row", () => {
    const { page, reading, student } = courseWithLessons();
    page.recordVisit(student, reading);

    page.markComplete(student.userId, reading.id);

    expect(page.recordVisit(student, reading).lessonProgressMap).toEqual({
      [reading.id]: LessonProgressStatus.Completed,
    });
  });
});
