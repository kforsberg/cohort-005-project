import { buildLandingHero, type LandingHeroInput } from "./lib/hero";

export type { HeroLink, HeroStat, HeroStatKind, LandingHero } from "./lib/hero";

/**
 * Pass the newest published courses, newest first. The first becomes the
 * spotlight and only the rest are featured, so no course shows twice.
 */
export function describeLandingHero<Course>(input: LandingHeroInput<Course>) {
  return buildLandingHero(input);
}
