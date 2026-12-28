import { describe, it, expect } from "vitest";
import { describeLandingHero } from "../index";

const base = {
  newestCourses: ["newest", "second", "third", "fourth"],
  totalCourses: 4,
  totalCategories: 5,
  signedIn: false,
};

describe("describeLandingHero", () => {
  it("spotlights the newest course and features the rest", () => {
    const hero = describeLandingHero(base);

    expect(hero.spotlight).toBe("newest");
    expect(hero.featured).toEqual(["second", "third", "fourth"]);
  });

  it("has no spotlight and nothing featured when there are no courses", () => {
    const hero = describeLandingHero({
      ...base,
      newestCourses: [],
      totalCourses: 0,
    });

    expect(hero.spotlight).toBeNull();
    expect(hero.featured).toEqual([]);
    expect(hero.eyebrow).toBeNull();
  });

  it("spotlights a lone course and features nothing", () => {
    const hero = describeLandingHero({ ...base, newestCourses: ["only"] });

    expect(hero.spotlight).toBe("only");
    expect(hero.featured).toEqual([]);
  });

  it.each([
    [4, 5, "4 courses across 5 categories"],
    [1, 1, "1 course across 1 category"],
    [2, 0, "2 courses to start today"],
    [1, 0, "1 course to start today"],
  ])(
    "with %i courses and %i categories, the eyebrow reads %s",
    (totalCourses, totalCategories, eyebrow) => {
      expect(
        describeLandingHero({ ...base, totalCourses, totalCategories }).eyebrow
      ).toBe(eyebrow);
    }
  );

  it("offers an account to someone who is not signed in", () => {
    expect(describeLandingHero(base).secondaryLink).toEqual({
      label: "Create a free account",
      to: "/signup",
    });
  });

  it("sends a signed-in person to their dashboard", () => {
    expect(
      describeLandingHero({ ...base, signedIn: true }).secondaryLink
    ).toEqual({ label: "Go to your dashboard", to: "/dashboard" });
  });

  it("counts courses and categories in the stats", () => {
    expect(describeLandingHero(base).stats).toEqual([
      { kind: "courses", value: "4", label: "Courses" },
      { kind: "categories", value: "5", label: "Categories" },
      { kind: "pace", value: "Self-paced", label: "Pace" },
    ]);
  });

  it("uses singular stat labels for one course and one category", () => {
    const [courses, categories] = describeLandingHero({
      ...base,
      totalCourses: 1,
      totalCategories: 1,
    }).stats;

    expect(courses).toMatchObject({ value: "1", label: "Course" });
    expect(categories).toMatchObject({ value: "1", label: "Category" });
  });
});
