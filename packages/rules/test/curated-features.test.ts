import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import { TAGS, TIMINGS, type Ability } from '@cw/model';
import { CURATED_FEATURES, buildSheet, curatedEntry, curatedName, exploreAbilities, knowsOrigin } from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));

const CLASSES = [
  'Barbarian', 'Bard', 'Cleric', 'Druid', 'Fighter', 'Monk', 'Paladin', 'Ranger', 'Rogue', 'Sorcerer', 'Warlock', 'Wizard',
];
/** The one subclass SRD 5.2 has for each class, in the same order. */
const SUBCLASSES = [
  'Path of the Berserker', 'College of Lore', 'Life Domain', 'Circle of the Land', 'Champion', 'Warrior of the Open Hand',
  'Oath of Devotion', 'Hunter', 'Thief', 'Draconic Sorcery', 'Fiend Patron', 'Evoker',
];

/** One row of a sheet by name. Throws when the sheet has none or more than one. */
function row(slug: (typeof SLUGS)[number], name: string): Ability {
  const found = sheetOf(slug).abilities.filter((a) => a.name === name);
  if (found.length !== 1) throw new Error(`${found.length} rows named ${name} on ${slug}`);
  return found[0];
}

describe('the curated list', () => {
  it('covers the twelve classes and one subclass for each, and nothing else', () => {
    const origins = [...new Set(CURATED_FEATURES.map((entry) => entry.origin))];
    expect([...origins].sort()).toEqual([...CLASSES, ...SUBCLASSES].sort());
  });

  it('uses only tags and timings the app knows', () => {
    for (const entry of CURATED_FEATURES) {
      const tags = [...entry.tags, ...Object.values(entry.rows ?? {}).flat()];
      for (const tag of tags) expect(TAGS, `${entry.origin}: ${entry.feature}`).toContain(tag);
      if (entry.timing !== undefined) expect(TIMINGS, `${entry.origin}: ${entry.feature}`).toContain(entry.timing);
      expect(new Set(entry.tags).size, `${entry.origin}: ${entry.feature}`).toBe(entry.tags.length);
    }
  });

  it('lists no feature twice under one class', () => {
    const seen = new Set<string>();
    for (const entry of CURATED_FEATURES) {
      const id = `${curatedName(entry.origin)}: ${curatedName(entry.feature)}`;
      expect(seen.has(id), id).toBe(false);
      seen.add(id);
    }
  });

  it('holds nothing that looks like an ID: no entry has a run of digits', () => {
    for (const entry of CURATED_FEATURES) {
      const text = [entry.origin, entry.feature, ...Object.keys(entry.rows ?? {})].join(' ');
      expect(text).not.toMatch(/\d/);
    }
  });

  it('gives a timing only to a feature it tags', () => {
    for (const entry of CURATED_FEATURES) {
      if (entry.tags.length === 0) expect(entry, `${entry.origin}: ${entry.feature}`).toEqual({ origin: entry.origin, feature: entry.feature, tags: [] });
    }
  });
});

describe('the curated list against the fixtures', () => {
  it.each(SLUGS)('has an entry for every feature of a class or subclass it knows: %s', (slug) => {
    const missing = sheetOf(slug).featureSource.list
      .filter((f) => (f.origin === 'class' || f.origin === 'subclass') && f.parentKey === null)
      .filter((f) => knowsOrigin(f.originName) && curatedEntry(f) === null)
      .map((f) => `${f.originName}: ${f.name}`);
    expect(missing).toEqual([]);
  });

  it('knows the class of every fixture, and the one fixture subclass that is in the SRD', () => {
    const known = (origin: 'class' | 'subclass') => [...new Set(SLUGS.flatMap((slug) => sheetOf(slug).featureSource.list
      .filter((f) => f.origin === origin && knowsOrigin(f.originName))
      .map((f) => f.originName)))].sort();
    expect(known('class')).toEqual(['Barbarian', 'Bard', 'Cleric', 'Fighter', 'Rogue', 'Sorcerer', 'Warlock', 'Wizard']);
    expect(known('subclass')).toEqual(['Life Domain']);
  });

  it.each(SLUGS)('matches a row for every row an entry names: %s', (slug) => {
    const sheet = sheetOf(slug);
    const unmatched: string[] = [];
    for (const feature of sheet.featureSource.list) {
      const entry = curatedEntry(feature);
      if (!entry?.rows || feature.playKeys.length === 0) continue;
      const names = sheet.abilities.filter((a) => feature.playKeys.includes(a.key)).map((a) => a.name.toLowerCase());
      for (const words of Object.keys(entry.rows)) {
        if (!names.some((name) => name.includes(words.toLowerCase()))) unmatched.push(`${feature.name}: ${words}`);
      }
    }
    expect(unmatched).toEqual([]);
  });

  it('tags an untagged class action from its feature', () => {
    expect(row('franny', 'Rage (Enter)')).toMatchObject({ tags: ['buff', 'defence'], tagSource: 'curated' });
    expect(row('danger', 'Second Wind')).toMatchObject({ tags: ['healing'], tagSource: 'curated' });
    expect(row('milton', 'Bardic Inspiration')).toMatchObject({ tags: ['buff'], tagSource: 'curated' });
    expect(row('sid', 'Cunning Action')).toMatchObject({ tags: ['movement', 'defence'], tagSource: 'curated' });
    expect(row('vlad', 'Magical Cunning')).toMatchObject({ tags: ['utility'], tagSource: 'curated' });
  });

  it('tags each row of a feature that has several purposes', () => {
    expect(row('maya', 'Channel Divinity: Turn Undead').tags).toEqual(['control']);
    expect(row('maya', 'Channel Divinity: Divine Spark').tags).toEqual(['healing', 'damage']);
    expect(row('maya', 'Channel Divinity').tags).toEqual(['healing', 'damage']);
    expect(row('danger', 'Tactical Master: Push').tags).toEqual(['control']);
    expect(row('danger', 'Tactical Master: Sap').tags).toEqual(['debuff']);
    expect(row('danger', 'Tactical Master: Slow').tags).toEqual(['control']);
    expect(row('danger', 'Tactical Master').tags).toEqual(['control', 'debuff']);
  });

  it('tags a subclass feature\'s row and an option\'s row', () => {
    expect(row('maya', 'Channel Divinity: Preserve Life')).toMatchObject({ tags: ['healing'], tagSource: 'curated' });
    expect(row('anastasia', 'Metamagic: Transmuted Spell')).toMatchObject({ tags: ['damage'], tagSource: 'curated' });
    expect(row('vlad', 'Pact of the Blade: Conjure')).toMatchObject({ tags: ['utility'], tagSource: 'curated' });
  });

  it('leaves a spell that a feature grants with D&D Beyond\'s own tags', () => {
    const armor = row('vlad', 'Mage Armor');
    expect(armor.source).toBe('spell');
    expect(armor.tagSource).not.toBe('curated');
  });

  it('says nothing about a subclass that is not in the SRD: its rows stay as they came', () => {
    expect(knowsOrigin('Eldritch Knight')).toBe(false);
    expect(row('danger', 'War Bond: Summon Weapon')).toMatchObject({ tags: [], tagSource: 'none' });
    expect(row('danger', 'War Magic')).toMatchObject({ tags: [], tagSource: 'none' });
  });

  it('lists in Explore the class actions it tags utility, social or movement', () => {
    const names = (slug: (typeof SLUGS)[number]) => exploreAbilities(sheetOf(slug)).filter((a) => a.tagSource === 'curated' && a.source !== 'universal').map((a) => a.name);
    expect(names('danger')).toEqual(['Tactical Mind', 'Second Wind: Tactical Shift']);
    expect(names('sid')).toEqual(['Cunning Action']);
  });
});
