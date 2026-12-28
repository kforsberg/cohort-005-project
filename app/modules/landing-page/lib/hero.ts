export type HeroLink = { label: string; to: string };

export type HeroStatKind = "courses" | "categories" | "pace";

export type HeroStat = { kind: HeroStatKind; value: string; label: string };

export type LandingHeroInput<Course> = {
  newestCourses: Course[];
  totalCourses: number;
  totalCategories: number;
  signedIn: boolean;
};

export type LandingHero<Course> = {
  eyebrow: string | null;
  secondaryLink: HeroLink;
  stats: HeroStat[];
  spotlight: Course | null;
  featured: Course[];
};

function pluralise(count: number, singular: string, plural: string) {
  return count === 1 ? singular : plural;
}

function countOf(count: number, singular: string, plural: string) {
  return `${count} ${pluralise(count, singular, plural)}`;
}

function describeEyebrow(totalCourses: number, totalCategories: number) {
  if (totalCourses === 0) return null;
  const courses = countOf(totalCourses, "course", "courses");
  if (totalCategories === 0) return `${courses} to start today`;
  return `${courses} across ${countOf(totalCategories, "category", "categories")}`;
}

export function buildLandingHero<Course>({
  newestCourses,
  totalCourses,
  totalCategories,
  signedIn,
}: LandingHeroInput<Course>): LandingHero<Course> {
  const [spotlight = null, ...featured] = newestCourses;

  return {
    eyebrow: describeEyebrow(totalCourses, totalCategories),
    secondaryLink: signedIn
      ? { label: "Go to your dashboard", to: "/dashboard" }
      : { label: "Create a free account", to: "/signup" },
    stats: [
      {
        kind: "courses",
        value: String(totalCourses),
        label: pluralise(totalCourses, "Course", "Courses"),
      },
      {
        kind: "categories",
        value: String(totalCategories),
        label: pluralise(totalCategories, "Category", "Categories"),
      },
      { kind: "pace", value: "Self-paced", label: "Pace" },
    ],
    spotlight,
    featured,
  };
}
