import type { Chip, Tag, ViewName } from '@cw/model';

/** What one situation chip raises. */
export interface ChipRule {
  /** The tags whose weight the chip adds to. */
  tags: Tag[];
  /** True when the chip raises only abilities that affect an area. */
  areaOnly: boolean;
}

/**
 * Every number the suggestions are worked out from, in one place so that it can be tuned from
 * real play (spec section 9). Nothing else in the code holds a weight, a bonus or a cap.
 */
export const SUGGEST: {
  /** How much each tag is worth in each view. An ability counts for the best of its tags. */
  tagWeight: Record<ViewName, Record<Tag, number>>;
  /** What a chip that is on adds to the weight of each tag it raises. */
  chipBonus: number;
  /** The average of an ability's damage dice is divided by this to order abilities of equal weight. */
  diceDivisor: number;
  /** The most the dice can add. Below 1, so the dice never outrank a tag. */
  diceCap: number;
  chips: Record<Chip, ChipRule>;
} = {
  tagWeight: {
    combat: { damage: 10, debuff: 10, control: 8, buff: 7, healing: 6, defence: 5, movement: 4, utility: 2, social: 1 },
    explore: { movement: 10, utility: 10, social: 10, healing: 6, buff: 5, defence: 4, control: 3, debuff: 2, damage: 1 },
  },
  chipBonus: 10,
  diceDivisor: 50,
  diceCap: 0.9,
  chips: {
    'ally-hurt': { tags: ['healing'], areaOnly: false },
    'in-trouble': { tags: ['defence', 'movement'], areaOnly: false },
    'many-enemies': { tags: ['damage', 'debuff', 'control'], areaOnly: true },
  },
};
