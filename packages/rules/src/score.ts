import type { Ability, Chip, Roll, ViewName } from '@cw/model';
import { SUGGEST } from './settings';

/** What a view's order is worked out from, besides the sheet. */
export interface Ranking {
  /** The situation chips that are on. */
  chips: Chip[];
}

/** No chip is on. */
export const NO_RANKING: Ranking = { chips: [] };

/**
 * The average of a dice expression: "2d6+3" is 10, "1d4-1" is 1.5 and a flat "4" is 4. A part
 * that is neither dice nor a number counts as nothing, and the result is never below 0.
 */
export function diceAverage(dice: string): number {
  let total = 0;
  for (const [, sign, term] of dice.replace(/\s+/g, '').matchAll(/([+-]?)([^+-]+)/g)) {
    const rolled = /^(\d+)d(\d+)$/i.exec(term);
    const value = rolled ? (Number(rolled[1]) * (Number(rolled[2]) + 1)) / 2 : /^\d+$/.test(term) ? Number(term) : 0;
    total += sign === '-' ? -value : value;
  }
  return Math.max(0, total);
}

/**
 * A little extra for bigger damage dice, so that among abilities of equal tag weight the stronger
 * comes first. Damage the roll only lists as optional is left out.
 */
export function diceBonus(roll: Roll): number {
  if (roll.kind !== 'attack' && roll.kind !== 'save' && roll.kind !== 'damage') return 0;
  const average = roll.damage.reduce((sum, part) => sum + diceAverage(part.dice), 0);
  return Math.min(SUGGEST.diceCap, average / SUGGEST.diceDivisor);
}

/** True when the chip raises this ability: it has one of the chip's tags, and affects an area if the chip asks for that. */
export function chipRaises(chip: Chip, ability: Pick<Ability, 'tags' | 'area'>): boolean {
  const rule = SUGGEST.chips[chip];
  if (rule.areaOnly && !ability.area) return false;
  return ability.tags.some((tag) => rule.tags.includes(tag));
}

/**
 * What an ability's tags are worth in a view: the best of them, not their sum, so that an ability
 * with many tags does not outrank one with a single strong tag. A chip that is on adds to each
 * tag it raises before the best is taken. An ability with no tags is worth 0.
 */
export function tagWeight(ability: Pick<Ability, 'tags' | 'area'>, view: ViewName, chips: Chip[] = []): number {
  let best = 0;
  for (const tag of ability.tags) {
    let weight = SUGGEST.tagWeight[view][tag];
    for (const chip of chips) {
      const rule = SUGGEST.chips[chip];
      if (rule.tags.includes(tag) && (!rule.areaOnly || ability.area)) weight += SUGGEST.chipBonus;
    }
    best = Math.max(best, weight);
  }
  return best;
}

/** An ability's score in a view (spec section 9.1). Higher comes first. */
export function score(ability: Ability, view: ViewName, ranking: Ranking = NO_RANKING): number {
  return tagWeight(ability, view, ranking.chips) + diceBonus(ability.roll);
}
