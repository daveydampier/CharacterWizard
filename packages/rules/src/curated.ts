import type { Ability, Feature, Roll, Tag, Timing } from '@cw/model';
import { CURATED_FEATURES } from './curated-features';

/**
 * What the curated list says about one class or subclass feature. The list holds names and tags
 * only: no rules text and no D&D Beyond ID. No code names a feature; it reads this.
 */
export interface CuratedFeature {
  /** The class or subclass by name: "Cleric", "Life Domain". */
  origin: string;
  /** The feature by its SRD name: "Channel Divinity". */
  feature: string;
  /** Empty: looked at and left untagged on purpose, because there is nothing to remember at the table. */
  tags: Tag[];
  /** Where the feature's row lands when the player adds it to a view. Absent means passive. */
  timing?: Timing;
  /** Tags for one of the feature's rows, by words in the row's name. The other rows take `tags`. */
  rows?: Record<string, Tag[]>;
}

/**
 * A name as the list is matched on. Case and surrounding spaces do not count, nor does the style
 * of an apostrophe, nor the level number D&D Beyond puts before a feature a class gives more than
 * once ("6: Ability Score Improvement").
 */
export function curatedName(name: string): string {
  return name.trim().replace(/^\d+\s*:\s*/, '').replace(/[‘’]/g, '\'').toLowerCase();
}

const idOf = (origin: string, feature: string): string => `${curatedName(origin)}\n${curatedName(feature)}`;

/** One lookup table for each list, built the first time the list is used. */
const tables = new WeakMap<CuratedFeature[], Map<string, CuratedFeature>>();

function tableOf(list: CuratedFeature[]): Map<string, CuratedFeature> {
  let table = tables.get(list);
  if (!table) {
    table = new Map();
    // The first entry for a name is the one that counts.
    for (const entry of list) if (!table.has(idOf(entry.origin, entry.feature))) table.set(idOf(entry.origin, entry.feature), entry);
    tables.set(list, table);
  }
  return table;
}

/**
 * The list's entry for a class or subclass feature, or for an option under one: the entry whose
 * origin and feature are the sheet's own names for them. Null when the list says nothing about it,
 * which is the normal case for a non-SRD subclass, third-party content and homebrew. A feat, a
 * species trait and a background's feature never match.
 */
export function curatedEntry(
  feature: Pick<Feature, 'origin' | 'originName' | 'name'>, list: CuratedFeature[] = CURATED_FEATURES,
): CuratedFeature | null {
  if (feature.origin !== 'class' && feature.origin !== 'subclass') return null;
  return tableOf(list).get(idOf(feature.originName, feature.name)) ?? null;
}

/** True when the list knows the class or subclass by this name. */
export function knowsOrigin(originName: string, list: CuratedFeature[] = CURATED_FEATURES): boolean {
  const name = curatedName(originName);
  return list.some((entry) => curatedName(entry.origin) === name);
}

/** The tags an ability's roll implies: an attack, a save with damage, or damage only is damage. */
export function rollTags(roll: Roll): Tag[] {
  if (roll.kind === 'attack' || roll.kind === 'damage') return ['damage'];
  if (roll.kind === 'save' && roll.damage.length > 0) return ['damage'];
  return [];
}

/**
 * An ability nothing has tagged takes the tag its roll implies, and one tagged from a roll it no
 * longer has loses that tag. Tags from the player, D&D Beyond or the curated list are not touched.
 */
export function withRollTags(ability: Ability): Ability {
  if (ability.tagSource !== 'none' && ability.tagSource !== 'roll') return ability;
  const tags = rollTags(ability.roll);
  if (tags.length > 0) return { ...ability, tags, tagSource: 'roll' };
  return ability.tagSource === 'none' ? ability : { ...ability, tags: [], tagSource: 'none' };
}

/** The tags an entry gives one row: those of the first `rows` name the row's name contains, or the entry's own. */
function tagsForRow(entry: CuratedFeature, rowName: string): Tag[] {
  const name = rowName.toLowerCase();
  for (const [words, tags] of Object.entries(entry.rows ?? {})) {
    if (name.includes(words.toLowerCase())) return tags;
  }
  return entry.tags;
}

/**
 * The sheet's abilities with tags for the ones that came with none. D&D Beyond names action rows
 * in its own way, so a row is never matched by name: an entry's tags go to each action the sheet
 * attaches to that feature (`playKeys`). A spell among them keeps the tags it came with. What is
 * still untagged after that is tagged from its roll.
 */
export function tagAbilities(abilities: Ability[], features: Feature[], list: CuratedFeature[] = CURATED_FEATURES): Ability[] {
  const entryFor = new Map<string, CuratedFeature>();
  for (const feature of features) {
    const entry = feature.playKeys.length > 0 ? curatedEntry(feature, list) : null;
    if (!entry) continue;
    // A row that two features claim takes the first one's tags.
    for (const key of feature.playKeys) if (!entryFor.has(key)) entryFor.set(key, entry);
  }
  return abilities.map((ability) => {
    const entry = entryFor.get(ability.key);
    if (!entry || ability.source === 'spell' || ability.tagSource !== 'none') return withRollTags(ability);
    const tags = tagsForRow(entry, ability.name);
    return tags.length > 0 ? { ...ability, tags: [...tags], tagSource: 'curated' as const } : withRollTags(ability);
  });
}
