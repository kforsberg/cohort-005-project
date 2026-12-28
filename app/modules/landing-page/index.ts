import { buildLandingHero, type LandingHeroInput } from "./lib/hero";

export type { HeroLink, HeroStat, LandingHero } from "./lib/hero";

/**
 * What the landing page shows above the fold, worked out from the catalogue.
 *
 * Pass the newest published courses, newest first. The first one becomes the
 * hero's spotlight and the rest fill the Featured Courses grid, so the same
 * course never shows twice. With no courses there is no spotlight and no
 * eyebrow. A signed-in visitor's second link goes to their dashboard; anyone
 * else is offered an account.
 */
export function describeLandingHero<Course>(input: LandingHeroInput<Course>) {
  return buildLandingHero(input);
}
