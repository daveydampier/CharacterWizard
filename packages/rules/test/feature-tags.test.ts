import { convertCharacter } from '@cw/ddb-import';
import type { AbilityEdit, CharacterEdits, Feature } from '@cw/model';
import { describe, expect, it } from 'vitest';
import { loadRaw, type Slug } from '../../../test-utils/fixtures';
import {
  applyEdits, buildSheet, combatGroups, diffEdit, editForm, emptyEdits, exploreAbilities, featureAbility,
  featureReminder, usefulIn, type CuratedFeature, type Sheet,
} from '../src/index';

const sheetOf = (slug: Slug): Sheet => buildSheet(convertCharacter(loadRaw(slug)));
const feature = (sheet: Sheet, name: string): Feature => {
  const found = sheet.featureSource.list.find((f) => f.name === name && !f.hiddenOnSheet);
  if (!found) throw new Error(`no feature ${name}`);
  return found;
};
/** The sheet with these edits, each given by the feature's name. */
function edited(sheet: Sheet, byName: Record<string, AbilityEdit>): Sheet {
  const abilities: CharacterEdits['abilities'] = {};
  for (const [name, edit] of Object.entries(byName)) abilities[feature(sheet, name).key] = edit;
  return applyEdits(sheet, { ...emptyEdits(), abilities });
}
const names = (list: { name: string }[]): string[] => list.map((x) => x.name);

/** A made-up class feature. */
function madeUp(over: Partial<Feature> = {}): Feature {
  return {
    key: 'feature:1:1', name: 'Sidestep', origin: 'class', originName: 'Dancer', classIndex: 0, level: 5,
    parentKey: null, description: 'Made-up text.', playKeys: [], hiddenOnSheet: false, ...over,
  };
}

const LIST: CuratedFeature[] = [
  { origin: 'Dancer', feature: 'Sidestep', tags: ['defence'], timing: 'reaction' },
  { origin: 'Dancer', feature: 'Poise', tags: ['buff'] },
  { origin: 'Dancer', feature: 'Dancer Subclass', tags: [] },
];

describe('a feature as a row, with the curated list', () => {
  it('takes the list\'s tags and timing, so that it lands in the right group', () => {
    expect(featureAbility(madeUp(), LIST)).toMatchObject({
      key: 'feature:1:1', name: 'Sidestep', description: 'Made-up text.', timing: 'reaction', tags: ['defence'],
      tagSource: 'curated', roll: { kind: 'none' }, cost: { kind: 'none' },
    });
  });

  it('is passive where the list gives no timing', () => {
    expect(featureAbility(madeUp({ name: 'Poise' }), LIST)).toMatchObject({ timing: 'passive', tags: ['buff'], tagSource: 'curated' });
  });

  it('is a plain reminder where the list says "nothing to remember", or says nothing', () => {
    expect(featureAbility(madeUp({ name: 'Dancer Subclass' }), LIST)).toEqual(featureReminder(madeUp({ name: 'Dancer Subclass' })));
    expect(featureAbility(madeUp({ name: 'Homebrew Twirl' }), LIST)).toEqual(featureReminder(madeUp({ name: 'Homebrew Twirl' })));
    expect(featureAbility(madeUp({ origin: 'feat', originName: '' }), LIST)).toMatchObject({ timing: 'passive', tags: [], tagSource: 'none' });
  });

  it('does not share its tags with the list', () => {
    featureAbility(madeUp(), LIST).tags.push('damage');
    expect(LIST[0].tags).toEqual(['defence']);
  });

  it('gives every fixture feature the list tags a row with those tags', () => {
    const sheet = sheetOf('franny');
    expect(sheet.featureRows[feature(sheet, 'Danger Sense').key]).toMatchObject({ timing: 'passive', tags: ['defence'], tagSource: 'curated' });
    expect(sheet.featureRows[feature(sheet, 'Reckless Attack').key]).toMatchObject({ timing: 'free', tags: ['damage'], tagSource: 'curated' });
    expect(sheet.featureRows[feature(sheet, 'Unarmored Defense').key]).toMatchObject({ timing: 'passive', tags: [], tagSource: 'none' });
  });
});

describe('adding a tagged feature to a view', () => {
  it('lists it in the group for the list\'s timing, tagged, and does not call it edited', () => {
    const base = sheetOf('franny');
    const sheet = edited(base, { 'Reckless Attack': { inCombat: true }, 'Danger Sense': { inCombat: true } });
    expect(names(combatGroups(sheet).free)).toContain('Reckless Attack');
    expect(names(combatGroups(sheet).passive)).toEqual(['Danger Sense']);
    expect(sheet.edited).toEqual([]);
  });

  it('still adds nothing by itself', () => {
    const sheet = sheetOf('franny');
    expect(names([...sheet.abilities, ...exploreAbilities(sheet)])).not.toContain('Reckless Attack');
    expect(names(exploreAbilities(sheet))).not.toContain('Primal Knowledge');
  });

  it('starts the editor from the list\'s timing and tags, and records only what the player changes', () => {
    const base = sheetOf('franny');
    const row = base.featureRows[feature(base, 'Reckless Attack').key];
    const form = editForm(base, row);
    expect(form).toMatchObject({ timing: 'free', tags: ['damage'], inCombat: false, inExplore: false });
    expect(diffEdit(base, row, { ...form, inCombat: true })).toEqual({ inCombat: true });
    expect(diffEdit(base, row, { ...form, timing: 'passive' })).toEqual({ timing: 'passive' });
  });
});

describe('usefulIn', () => {
  const none = { combat: false, explore: false };

  it('says Combat for a feature with any tag but utility and social', () => {
    const sheet = sheetOf('franny');
    expect(usefulIn(sheet, feature(sheet, 'Danger Sense').key)).toEqual({ combat: true, explore: false });
    expect(usefulIn(sheet, feature(sheet, 'Reckless Attack').key)).toEqual({ combat: true, explore: false });
  });

  it('says Explore for a feature tagged utility, social or movement', () => {
    const sheet = sheetOf('franny');
    expect(usefulIn(sheet, feature(sheet, 'Primal Knowledge').key)).toEqual({ combat: false, explore: true });
  });

  it('says both for movement, which helps in either', () => {
    const base = sheetOf('vlad');
    const sheet = edited(base, { Alert: { tags: ['movement'] } });
    expect(usefulIn(sheet, feature(sheet, 'Alert').key)).toEqual({ combat: true, explore: true });
  });

  it('goes by the player\'s own tags too, so a homebrew feature they tagged is labelled', () => {
    const base = sheetOf('milton');
    expect(usefulIn(base, feature(base, 'Fortissimo').key)).toEqual(none);
    const sheet = edited(base, { Fortissimo: { tags: ['damage', 'social'] } });
    expect(usefulIn(sheet, feature(sheet, 'Fortissimo').key)).toEqual({ combat: true, explore: true });
  });

  it('says nothing for a view the feature is already in', () => {
    const base = sheetOf('vlad');
    const key = feature(base, 'Alert').key;
    expect(usefulIn(edited(base, { Alert: { tags: ['movement'], inCombat: true } }), key)).toEqual({ combat: false, explore: true });
    expect(usefulIn(edited(base, { Alert: { tags: ['movement'], inCombat: true, inExplore: true } }), key)).toEqual(none);
  });

  it('says nothing for a feature with no tags, or one the list marks "nothing to remember"', () => {
    const sheet = sheetOf('franny');
    expect(usefulIn(sheet, feature(sheet, 'Unarmored Defense').key)).toEqual(none);
    expect(usefulIn(sheet, feature(sheet, 'Core Barbarian Traits').key)).toEqual(none);
  });

  it('says nothing for a feature that already has rows in play, or a key that is no feature', () => {
    const sheet = sheetOf('franny');
    expect(feature(sheet, 'Rage').playKeys.length).toBeGreaterThan(0);
    expect(usefulIn(sheet, feature(sheet, 'Rage').key)).toEqual(none);
    expect(usefulIn(sheet, 'feature:0:0')).toEqual(none);
  });
});

describe('a feature that already has rows in play', () => {
  it('adds a reminder row under "Always on" when the player ticks Combat, beside its abilities', () => {
    const base = sheetOf('danger');
    const caster = feature(base, 'War Caster');
    expect(caster.playKeys.length).toBeGreaterThan(0);
    const sheet = edited(base, { 'War Caster': { inCombat: true } });
    const row = combatGroups(sheet).passive.find((a) => a.key === caster.key);
    expect(row).toEqual(featureReminder(caster));
    expect(row).toMatchObject({ timing: 'passive', roll: { kind: 'none' }, cost: { kind: 'none' }, tags: [] });
    expect(names(combatGroups(sheet).reaction)).toContain('Reactive Spell');
    expect(names(exploreAbilities(sheet))).not.toContain('War Caster');
    expect(sheet.edited).toEqual([]);
  });

  it('adds it to Explore when that box is ticked', () => {
    const sheet = edited(sheetOf('danger'), { 'War Caster': { inExplore: true } });
    expect(names(exploreAbilities(sheet))).toContain('War Caster');
    expect(names(combatGroups(sheet).passive)).not.toContain('War Caster');
  });

  it('is only ever a reminder: a timing, uses, tags or roll under its key changes nothing', () => {
    const base = sheetOf('danger');
    const caster = feature(base, 'War Caster');
    const sheet = edited(base, {
      'War Caster': { inCombat: true, timing: 'action', tags: ['damage'], roll: { kind: 'dice', dice: '1d6' }, uses: { max: 2, reset: 'short' } },
    });
    expect(combatGroups(sheet).passive.find((a) => a.key === caster.key)).toEqual(featureReminder(caster));
    expect(sheet.resources.map((r) => r.key)).not.toContain(caster.key);
    expect(sheet.edited).toEqual([]);
  });

  it('does not take the curated tags of its feature: those are on its ability rows', () => {
    const base = sheetOf('franny');
    const rage = feature(base, 'Rage');
    const sheet = edited(base, { Rage: { inCombat: true } });
    expect(combatGroups(sheet).passive.find((a) => a.key === rage.key)).toMatchObject({ tags: [], tagSource: 'none' });
    expect(combatGroups(sheet).bonus.find((a) => a.name === 'Rage (Enter)')).toMatchObject({ tags: ['buff', 'defence'] });
  });

  it('has no row among the feature rows, which are for features with no ability', () => {
    const sheet = edited(sheetOf('danger'), { 'War Caster': { inCombat: true } });
    expect(Object.keys(sheet.featureRows)).not.toContain(feature(sheet, 'War Caster').key);
  });

  it('leaves both views when the feature is hidden, and is listed with the hidden rows', () => {
    const base = sheetOf('danger');
    const sheet = edited(base, { 'War Caster': { inCombat: true, hidden: true } });
    expect(names(combatGroups(sheet).passive)).not.toContain('War Caster');
    expect(names(sheet.hidden)).toContain('War Caster');
    expect(names(combatGroups(sheet).reaction)).toContain('Reactive Spell');
  });

  it('adds no row while neither box is ticked', () => {
    const base = sheetOf('danger');
    expect(edited(base, { 'War Caster': { timing: 'action', tags: ['damage'] } }).abilities).toEqual(base.abilities);
  });
});
