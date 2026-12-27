import { and, desc, eq, or, sql } from "drizzle-orm";
import {
  LessonProgressStatus,
  lessonProgress,
  lessons,
  modules,
  videoWatchEvents,
} from "~/db/schema";
import type { Db } from "./db";

export type LearnerLesson = { userId: number; lessonId: number };

function getLessonProgress(db: Db, { userId, lessonId }: LearnerLesson) {
  return db
    .select()
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.lessonId, lessonId)
      )
    )
    .get();
}

function getLessonProgressForCourse(db: Db, userId: number, courseId: number) {
  const courseModules = db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.courseId, courseId))
    .all();

  if (courseModules.length === 0) return [];

  const courseLessons = db
    .select({ id: lessons.id })
    .from(lessons)
    .where(or(...courseModules.map((m) => eq(lessons.moduleId, m.id))))
    .all();

  if (courseLessons.length === 0) return [];

  return db
    .select()
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        or(...courseLessons.map((l) => eq(lessonProgress.lessonId, l.id)))
      )
    )
    .all();
}

export function markLessonComplete(db: Db, learner: LearnerLesson) {
  const existing = getLessonProgress(db, learner);

  if (existing) {
    return db
      .update(lessonProgress)
      .set({
        status: LessonProgressStatus.Completed,
        completedAt: new Date().toISOString(),
      })
      .where(eq(lessonProgress.id, existing.id))
      .returning()
      .get();
  }

  return db
    .insert(lessonProgress)
    .values({
      ...learner,
      status: LessonProgressStatus.Completed,
      completedAt: new Date().toISOString(),
    })
    .returning()
    .get();
}

function markLessonInProgress(db: Db, learner: LearnerLesson) {
  const existing = getLessonProgress(db, learner);

  if (existing) {
    if (existing.status === LessonProgressStatus.Completed) {
      return existing;
    }
    return db
      .update(lessonProgress)
      .set({ status: LessonProgressStatus.InProgress })
      .where(eq(lessonProgress.id, existing.id))
      .returning()
      .get();
  }

  return db
    .insert(lessonProgress)
    .values({ ...learner, status: LessonProgressStatus.InProgress })
    .returning()
    .get();
}

function getLastWatchPosition(db: Db, { userId, lessonId }: LearnerLesson) {
  const lastEvent = db
    .select()
    .from(videoWatchEvents)
    .where(
      and(
        eq(videoWatchEvents.userId, userId),
        eq(videoWatchEvents.lessonId, lessonId)
      )
    )
    .orderBy(desc(videoWatchEvents.createdAt))
    .limit(1)
    .get();

  return lastEvent?.positionSeconds ?? 0;
}

function calculateWatchProgress(
  db: Db,
  { userId, lessonId }: LearnerLesson,
  videoDurationSeconds: number
) {
  const result = db
    .select({ maxPos: sql<number>`max(${videoWatchEvents.positionSeconds})` })
    .from(videoWatchEvents)
    .where(
      and(
        eq(videoWatchEvents.userId, userId),
        eq(videoWatchEvents.lessonId, lessonId)
      )
    )
    .get();

  const maxPosition = result?.maxPos ?? 0;

  return Math.min(Math.round((maxPosition / videoDurationSeconds) * 100), 100);
}

export type VisitedLesson = {
  id: number;
  videoUrl: string | null;
  durationMinutes: number | null;
};

/**
 * Marks the lesson in progress for the learner, then reads back everything
 * the page shows about their progress: this lesson's status, every lesson's
 * status for the sidebar, and where to resume the video.
 */
export function recordVisit(
  db: Db,
  { userId, courseId }: { userId: number; courseId: number },
  lesson: VisitedLesson
) {
  const learner = { userId, lessonId: lesson.id };
  markLessonInProgress(db, learner);
  const lessonStatus: string | null =
    getLessonProgress(db, learner)?.status ?? null;

  const lessonProgressMap: Record<number, string> = {};
  for (const record of getLessonProgressForCourse(db, userId, courseId)) {
    lessonProgressMap[record.lessonId] = record.status;
  }

  let lastWatchPosition = 0;
  let watchProgress = 0;
  if (lesson.videoUrl) {
    lastWatchPosition = getLastWatchPosition(db, learner);
    const videoDurationSeconds = (lesson.durationMinutes ?? 0) * 60;
    if (videoDurationSeconds > 0) {
      watchProgress = calculateWatchProgress(db, learner, videoDurationSeconds);
    }
  }

  return { lessonStatus, lessonProgressMap, lastWatchPosition, watchProgress };
}
