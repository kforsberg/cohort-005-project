import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { QuestionType, UserRole } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLessonPage } from "../index.server";

// The lesson page only reads the catalogue, comments and quizzes; nothing in
// this module writes them, so rows go in directly. Kept in one place so a
// schema change touches only this file.

export function setup() {
  const db = createTestDb();
  const base = seedBaseData(db);
  return { db, ...base, page: createLessonPage(db) };
}

export function addCourse(db: TestDb, instructorId: number, slug: string) {
  return db
    .insert(schema.courses)
    .values({
      title: slug,
      slug,
      description: slug,
      salesCopy: markdown(slug),
      instructorId,
      categoryId: db.select().from(schema.categories).get()?.id ?? 0,
      status: schema.CourseStatus.Published,
    })
    .returning()
    .get();
}

export function addProgress(
  db: TestDb,
  student: { userId: number; lessonId: number },
  status: schema.LessonProgressStatus
) {
  db.insert(schema.lessonProgress)
    .values({ ...student, status })
    .run();
}

export function addModule(db: TestDb, courseId: number, position: number) {
  return db
    .insert(schema.modules)
    .values({ courseId, title: `Module ${position}`, position })
    .returning()
    .get();
}

export function addLesson(
  db: TestDb,
  moduleId: number,
  fields: Partial<typeof schema.lessons.$inferInsert> & { position: number }
) {
  return db
    .insert(schema.lessons)
    .values({ moduleId, title: `Lesson ${fields.position}`, ...fields })
    .returning()
    .get();
}

export function addUser(db: TestDb, name: string, role = UserRole.Student) {
  return db
    .insert(schema.users)
    .values({ name, email: `${name.replaceAll(" ", ".")}@example.com`, role })
    .returning()
    .get();
}

export function addComment(
  db: TestDb,
  fields: {
    lessonId: number;
    userId: number;
    body: string;
    parentId?: number;
    deletedAt?: string;
    editedAt?: string;
    createdAt?: string;
  }
) {
  return db
    .insert(schema.comments)
    .values({ ...fields, body: markdown(fields.body) })
    .returning()
    .get();
}

export function addWatchEvent(
  db: TestDb,
  student: { userId: number; lessonId: number },
  event: { positionSeconds: number; createdAt: string }
) {
  db.insert(schema.videoWatchEvents)
    .values({ ...student, eventType: "progress", ...event })
    .run();
}

type QuestionSpec = {
  type: QuestionType;
  options: Array<{ text: string; correct: boolean }>;
};

export function addQuiz(
  db: TestDb,
  lessonId: number,
  questions: QuestionSpec[]
) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check yourself", passingScore: 0.7 })
    .returning()
    .get();
  const ids = questions.map((spec, index) => {
    const question = db
      .insert(schema.quizQuestions)
      .values({
        quizId: quiz.id,
        questionText: `Question ${index + 1}`,
        questionType: spec.type,
        position: index + 1,
      })
      .returning()
      .get();
    const options = spec.options.map(
      (option) =>
        db
          .insert(schema.quizOptions)
          .values({
            questionId: question.id,
            optionText: option.text,
            isCorrect: option.correct,
          })
          .returning()
          .get().id
    );
    return { questionId: question.id, options };
  });
  return { quiz, questions: ids };
}

export function trueFalse(answer: boolean): QuestionSpec {
  return {
    type: QuestionType.TrueFalse,
    options: [
      { text: "True", correct: answer },
      { text: "False", correct: !answer },
    ],
  };
}

export function multipleChoice(correctIndex: number): QuestionSpec {
  return {
    type: QuestionType.MultipleChoice,
    options: ["A", "B", "C"].map((text, index) => ({
      text,
      correct: index === correctIndex,
    })),
  };
}
