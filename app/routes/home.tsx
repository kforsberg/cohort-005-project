import { Link } from "react-router";
import { useState, useEffect } from "react";
import type { Route } from "./+types/home";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "~/components/ui/card";
import { CourseStatus } from "~/db/schema";
import {
  BookOpen,
  GraduationCap,
  Clock,
  type LucideIcon,
  ArrowRight,
  User,
  Moon,
  Sun,
  Sparkles,
} from "lucide-react";
import { describeLandingHero, type HeroStatKind } from "~/modules/landing-page";
import { CourseImage } from "~/components/course-image";
import { DevUI } from "~/components/dev-ui";
import { getCurrentUserId, getDevCountry } from "~/lib/session";
import { getCountryTierInfo, COUNTRIES } from "~/lib/ppp";
import { eq, like, and, or, sql, inArray } from "drizzle-orm";
import { db } from "~/db";
import { courses, categories, users, modules, lessons } from "~/db/schema";

function getAllUsers() {
  return db.select().from(users).all();
}

function getUserById(id: number) {
  return db.select().from(users).where(eq(users.id, id)).get();
}

function getAllCategories() {
  return db.select().from(categories).orderBy(categories.name).all();
}

function buildCourseQuery(
  search: string | null,
  category: string | null,
  status: CourseStatus | null,
  sortBy: string | null,
  limit: number,
  offset: number
) {
  const conditions = [];

  if (status) {
    conditions.push(eq(courses.status, status));
  }

  if (search) {
    const term = `%${search}%`;
    conditions.push(
      or(like(courses.title, term), like(courses.description, term))
    );
  }

  const query = db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      description: courses.description,
      salesCopy: courses.salesCopy,
      instructorId: courses.instructorId,
      categoryId: courses.categoryId,
      status: courses.status,
      coverImageUrl: courses.coverImageUrl,
      price: courses.price,
      pppEnabled: courses.pppEnabled,
      createdAt: courses.createdAt,
      updatedAt: courses.updatedAt,
      instructorName: users.name,
      instructorAvatarUrl: users.avatarUrl,
      categoryName: categories.name,
    })
    .from(courses)
    .innerJoin(users, eq(courses.instructorId, users.id))
    .innerJoin(categories, eq(courses.categoryId, categories.id));

  if (category) {
    conditions.push(eq(categories.slug, category));
  }

  const filtered =
    conditions.length > 0 ? query.where(and(...conditions)) : query;

  const sorted =
    sortBy === "title"
      ? filtered.orderBy(courses.title)
      : sortBy === "oldest"
        ? filtered.orderBy(courses.createdAt)
        : filtered.orderBy(sql`${courses.createdAt} DESC`);

  return sorted.limit(limit).offset(offset).all();
}

function countPublishedCourses() {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(courses)
    .where(eq(courses.status, CourseStatus.Published))
    .get();
  return row?.count ?? 0;
}

function getLessonCountsForCourses(courseIds: number[]) {
  if (courseIds.length === 0) return new Map<number, number>();

  const rows = db
    .select({ courseId: modules.courseId, count: sql<number>`count(*)` })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .where(inArray(modules.courseId, courseIds))
    .groupBy(modules.courseId)
    .all();

  return new Map(rows.map((row) => [row.courseId, row.count]));
}

const STAT_ICONS: Record<HeroStatKind, LucideIcon> = {
  courses: BookOpen,
  categories: GraduationCap,
  pace: Clock,
};

export function meta() {
  return [
    { title: "Cadence — Learn at your own pace" },
    {
      name: "description",
      content:
        "A modern course platform for developers. Browse courses, track your progress, and learn at your own pace.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const newestPublished = buildCourseQuery(
    null,
    null,
    CourseStatus.Published,
    "newest",
    4,
    0
  );
  const lessonCounts = getLessonCountsForCourses(
    newestPublished.map((course) => course.id)
  );
  const newest = newestPublished.map((course) => ({
    ...course,
    lessonCount: lessonCounts.get(course.id) ?? 0,
  }));
  const categories = getAllCategories();
  const users = getAllUsers();
  const currentUserId = await getCurrentUserId(request);
  const currentUser = currentUserId ? getUserById(currentUserId) : null;
  const devCountry = await getDevCountry(request);
  const countryTierInfo = getCountryTierInfo(devCountry);

  return {
    newestCourses: newest,
    totalCourses: countPublishedCourses(),
    totalCategories: categories.length,
    users: users.map((u) => ({ id: u.id, name: u.name, role: u.role })),
    currentUser: currentUser
      ? { id: currentUser.id, name: currentUser.name, role: currentUser.role }
      : null,
    devCountry,
    countryTierInfo,
    countries: COUNTRIES,
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const {
    newestCourses,
    totalCourses,
    totalCategories,
    users,
    currentUser,
    devCountry,
    countryTierInfo,
    countries,
  } = loaderData;
  const [isDark, setIsDark] = useState(false);
  const hero = describeLandingHero({
    newestCourses,
    totalCourses,
    totalCategories,
    signedIn: currentUser !== null,
  });

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleDarkMode() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("cadence-theme", next ? "dark" : "light");
    } catch {}
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="text-xl font-bold tracking-tight">
            Cadence
          </Link>
          <nav className="flex items-center gap-6">
            <Link
              to="/courses"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Courses
            </Link>
            <button
              onClick={toggleDarkMode}
              className="rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground"
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </button>
            {currentUser ? (
              <Button asChild size="sm">
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Log In
                </Link>
                <Button asChild size="sm">
                  <Link to="/signup">Sign Up</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-[1.1fr_1fr] lg:py-28">
        <div>
          {hero.eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1 text-sm font-medium text-muted-foreground">
              <Sparkles className="size-4 text-primary" />
              {hero.eyebrow}
            </p>
          )}
          <h1 className="mt-6 text-5xl font-bold tracking-tight sm:text-6xl">
            Learn to code,
            <br />
            <span className="text-muted-foreground">at your own pace</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Structured courses built by experienced instructors. Track your
            progress, take quizzes, and build real-world skills.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link to="/courses">
                Browse Courses
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to={hero.secondaryLink.to}>{hero.secondaryLink.label}</Link>
            </Button>
          </div>
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 sm:gap-6 border-t border-border pt-8">
            {hero.stats.map((stat) => {
              const Icon = STAT_ICONS[stat.kind];
              return (
                <div key={stat.kind}>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Icon className="size-4 text-primary" />
                    {stat.label}
                  </dt>
                  <dd className="mt-1 whitespace-nowrap text-lg font-bold sm:text-2xl">
                    {stat.value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        {hero.spotlight && (
          <Link
            to={`/courses/${hero.spotlight.slug}`}
            className="group relative isolate block"
          >
            <div className="absolute -inset-3 -z-10 rotate-2 rounded-2xl bg-primary/5" />
            <Card className="overflow-hidden pt-0 shadow-lg transition-shadow group-hover:shadow-xl">
              <CourseImage
                src={hero.spotlight.coverImageUrl}
                alt={hero.spotlight.title}
                className="aspect-video w-full object-cover"
              />
              <CardHeader>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Newest course
                  {hero.spotlight.categoryName
                    ? ` · ${hero.spotlight.categoryName}`
                    : ""}
                </p>
                <h2 className="text-xl font-semibold leading-snug group-hover:text-primary">
                  {hero.spotlight.title}
                </h2>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {hero.spotlight.description}
                </p>
              </CardContent>
              <CardFooter className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <User className="size-4" />
                  {hero.spotlight.instructorName ?? "Instructor"}
                </span>
                <span className="flex items-center gap-1 font-medium text-foreground">
                  Start learning
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </CardFooter>
            </Card>
          </Link>
        )}
      </section>

      {hero.featured.length > 0 && (
        <section className="border-t border-border bg-muted/30">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-10 flex items-end justify-between">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">
                  Featured Courses
                </h2>
                <p className="mt-2 text-muted-foreground">
                  More new courses to start learning with
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to="/courses">
                  View all
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {hero.featured.map((course) => (
                <Link
                  key={course.id}
                  to={`/courses/${course.slug}`}
                  className="group"
                >
                  <Card className="h-full overflow-hidden pt-0 transition-shadow group-hover:shadow-md">
                    <CourseImage
                      src={course.coverImageUrl}
                      alt={course.title}
                      className="aspect-video w-full object-cover"
                    />
                    <CardHeader>
                      <h3 className="font-semibold leading-snug group-hover:text-primary">
                        {course.title}
                      </h3>
                    </CardHeader>
                    <CardContent>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {course.description}
                      </p>
                    </CardContent>
                    <CardFooter className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="size-3" />
                        {course.instructorName ?? "Instructor"}
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="size-3" />
                        {course.lessonCount} lessons
                      </span>
                    </CardFooter>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Cadence</span>
          <Link
            to="/courses"
            className="transition-colors hover:text-foreground"
          >
            Browse all courses
          </Link>
        </div>
      </footer>

      <DevUI
        users={users}
        currentUser={currentUser}
        devCountry={devCountry}
        countryTierInfo={countryTierInfo}
        countries={countries}
      />
    </div>
  );
}
