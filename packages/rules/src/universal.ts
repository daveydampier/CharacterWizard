import type { Ability, Tag } from '@cw/model';

interface Universal {
  slug: string;
  name: string;
  description: string;
  /** What the action is for. */
  tags: Tag[];
  /** False for an action that stands for other rows: a suggested turn names the row itself. */
  suggest: boolean;
}

/**
 * The actions every character can take, summarised in our own words from SRD 5.2
 * (CC-BY-4.0; the attribution is in the README and on the About screen).
 */
const UNIVERSAL: Universal[] = [
  { slug: 'attack', name: 'Attack', tags: ['damage'], suggest: false, description: 'Attack with a weapon or an Unarmed Strike. Each of your weapons has its own row.' },
  { slug: 'dash', name: 'Dash', tags: ['movement'], suggest: true, description: 'Gain extra movement equal to your Speed for the rest of this turn.' },
  { slug: 'disengage', name: 'Disengage', tags: ['movement', 'defence'], suggest: true, description: 'Your movement does not provoke Opportunity Attacks for the rest of this turn.' },
  { slug: 'dodge', name: 'Dodge', tags: ['defence'], suggest: true, description: 'Until your next turn, attacks against you have Disadvantage if you can see the attacker, and you make Dexterity saves with Advantage.' },
  { slug: 'help', name: 'Help', tags: ['buff'], suggest: true, description: 'Give an ally Advantage on an ability check or on their next attack against a creature within 5 feet of you.' },
  { slug: 'hide', name: 'Hide', tags: ['defence', 'utility'], suggest: true, description: 'Make a Dexterity (Stealth) check to become hidden. You need cover or heavy obscurement, out of sight of enemies.' },
  { slug: 'influence', name: 'Influence', tags: ['social'], suggest: true, description: 'Make a Charisma check, or a Wisdom (Animal Handling) check, to change how a creature treats you.' },
  { slug: 'magic', name: 'Magic', tags: [], suggest: false, description: 'Cast a spell, use a magic item, or use a magical feature. Each of your spells has its own row.' },
  { slug: 'ready', name: 'Ready', tags: [], suggest: false, description: 'Choose a trigger and an action. When the trigger happens before your next turn, use your Reaction to take the action.' },
  { slug: 'search', name: 'Search', tags: ['utility'], suggest: true, description: 'Make a Wisdom check (Insight, Medicine, Perception or Survival) to notice something that is not obvious.' },
  { slug: 'study', name: 'Study', tags: ['utility'], suggest: true, description: 'Make an Intelligence check (Arcana, History, Investigation, Nature or Religion) to recall or work something out.' },
  { slug: 'utilize', name: 'Utilize', tags: ['utility'], suggest: true, description: 'Use an object that is not magical.' },
];

const keyOf = (slug: string): string => `universal:${slug}:base`;

const NEVER_SUGGESTED = new Set(UNIVERSAL.filter((u) => !u.suggest).map((u) => keyOf(u.slug)));

/**
 * True for an ability that is never part of a suggested turn, because it stands for other rows:
 * Attack is every weapon's row, Magic is every spell's, and Ready is whatever is readied.
 */
export const isNeverSuggested = (abilityKey: string): boolean => NEVER_SUGGESTED.has(abilityKey);

export function universalActions(): Ability[] {
  return UNIVERSAL.map((u): Ability => ({
    key: keyOf(u.slug),
    name: u.name,
    source: 'universal',
    timing: 'action',
    roll: { kind: 'none' },
    cost: { kind: 'none' },
    poolKey: null,
    tags: [...u.tags],
    concentration: false,
    ritual: false,
    range: null,
    area: false,
    description: u.description,
    notes: [],
    tagSource: u.tags.length > 0 ? 'curated' : 'none',
  }));
}
