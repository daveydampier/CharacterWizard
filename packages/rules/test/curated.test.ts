import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import type { Ability, CustomAbility, Feature, Roll } from '@cw/model';
import {
  applyEdits, buildSheet, curatedEntry, curatedName, emptyEdits, exploreAbilities, isNeverSuggested, rollTags,
  tagAbilities, universalActions, withRollTags, type CuratedFeature,
} from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));

/** A made-up ability: an untagged class action with no roll. */
function ability(over: Partial<Ability> = {}): Ability {
  return {
    key: 'action:1:base', name: 'Made-up Action', source: 'class', timing: 'action', roll: { kind: 'none' },
    cost: { kind: 'none' }, poolKey: null, tags: [], concentration: false, ritual: false, range: null, area: false,
    description: '', notes: [], tagSource: 'none', ...over,
  };
}

/** A made-up class feature. */
function feature(over: Partial<Feature> = {}): Feature {
  return {
    key: 'feature:1:1', name: 'Battle Cry', origin: 'class', originName: 'Shouter', classIndex: 0, level: 1,
    parentKey: null, description: '', playKeys: [], hiddenOnSheet: false, ...over,
  };
}

const LIST: CuratedFeature[] = [
  { origin: 'Shouter', feature: 'Battle Cry', tags: ['buff'], rows: { 'Loud': ['control'] } },
  { origin: 'Shouter', feature: 'Thick Skin', tags: [] },
  { origin: 'Way of Echoes', feature: 'Shouter\'s Reply', tags: ['defence'], timing: 'reaction' },
];

describe('curatedName', () => {
  it('ignores case and surrounding spaces', () => {
    expect(curatedName('  Battle CRY ')).toBe('battle cry');
  });

  it('ignores the level number D&D Beyond puts before a feature it lists again', () => {
    expect(curatedName('6: Ability Score Improvement')).toBe('ability score improvement');
    expect(curatedName('12 :Weapon Mastery')).toBe('weapon mastery');
  });

  it('reads a curly apostrophe as a straight one', () => {
    expect(curatedName('Thieves’ Cant')).toBe('thieves\' cant');
  });
});

describe('curatedEntry', () => {
  it('finds a class feature by the name of its class and its own name', () => {
    expect(curatedEntry(feature(), LIST)).toBe(LIST[0]);
    expect(curatedEntry(feature({ name: ' battle cry', originName: 'SHOUTER' }), LIST)).toBe(LIST[0]);
  });

  it('finds a subclass feature and an option the same way', () => {
    const reply = feature({ name: 'Shouter’s Reply', origin: 'subclass', originName: 'Way of Echoes' });
    expect(curatedEntry(reply, LIST)).toBe(LIST[2]);
    expect(curatedEntry(feature({ parentKey: 'feature:1:9', level: null }), LIST)).toBe(LIST[0]);
  });

  it('finds nothing for a class or a feature the list does not have', () => {
    expect(curatedEntry(feature({ originName: 'Whisperer' }), LIST)).toBeNull();
    expect(curatedEntry(feature({ name: 'War Cry' }), LIST)).toBeNull();
  });

  it('never matches a feat, a species trait or a background feature', () => {
    for (const origin of ['feat', 'species', 'background'] as const) {
      expect(curatedEntry(feature({ origin }), LIST)).toBeNull();
    }
  });
});

describe('rollTags', () => {
  const damage = [{ dice: '1d6', type: 'Fire' }];
  it.each<[string, Roll, string[]]>([
    ['an attack', { kind: 'attack', bonus: 3, damage, optionalDamage: [] }, ['damage']],
    ['an attack with no dice', { kind: 'attack', bonus: 3, damage: [], optionalDamage: [] }, ['damage']],
    ['a save with damage', { kind: 'save', ability: 'dex', dc: 13, damage }, ['damage']],
    ['damage only', { kind: 'damage', damage }, ['damage']],
    ['a save with no damage', { kind: 'save', ability: 'wis', dc: 13, damage: [] }, []],
    ['dice whose meaning is not known', { kind: 'dice', dice: '1d10+3' }, []],
    ['a check', { kind: 'check', bonus: 2 }, []],
    ['no roll', { kind: 'none' }, []],
  ])('reads %s', (_name, roll, tags) => {
    expect(rollTags(roll)).toEqual(tags);
  });
});

describe('withRollTags', () => {
  const attack: Roll = { kind: 'attack', bonus: 3, damage: [{ dice: '1d6', type: null }], optionalDamage: [] };

  it('tags an untagged ability from its roll and says so', () => {
    expect(withRollTags(ability({ roll: attack }))).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
  });

  it('leaves an untagged ability with no telling roll as it is', () => {
    const plain = ability();
    expect(withRollTags(plain)).toBe(plain);
  });

  it('takes the tag back when the roll no longer says it', () => {
    const was = ability({ tags: ['damage'], tagSource: 'roll' });
    expect(withRollTags(was)).toMatchObject({ tags: [], tagSource: 'none' });
  });

  it.each(['import', 'curated', 'user'] as const)('does not touch tags that came from %s', (tagSource) => {
    const tagged = ability({ roll: attack, tags: ['utility'], tagSource });
    expect(withRollTags(tagged)).toBe(tagged);
    const cleared = ability({ roll: attack, tags: [], tagSource });
    expect(withRollTags(cleared)).toBe(cleared);
  });
});

describe('tagAbilities', () => {
  it('gives a feature\'s tags to each of its action rows', () => {
    const rows = [ability({ key: 'action:1:base' }), ability({ key: 'action:2:base' }), ability({ key: 'action:3:base' })];
    const tagged = tagAbilities(rows, [feature({ playKeys: ['action:1:base', 'action:2:base'] })], LIST);
    expect(tagged.map((a) => [a.tags, a.tagSource])).toEqual([[['buff'], 'curated'], [['buff'], 'curated'], [[], 'none']]);
  });

  it('gives a row named in the entry its own tags, whatever the case', () => {
    const rows = [
      ability({ key: 'action:1:base', name: 'Battle Cry' }),
      ability({ key: 'action:2:base', name: 'Battle Cry: LOUD one' }),
    ];
    const tagged = tagAbilities(rows, [feature({ playKeys: ['action:1:base', 'action:2:base'] })], LIST);
    expect(tagged.map((a) => a.tags)).toEqual([['buff'], ['control']]);
  });

  it('leaves a spell among the rows with the tags it came with', () => {
    const rows = [
      ability({ key: 'spell:1:9:free', source: 'spell', tags: ['utility'], tagSource: 'import' }),
      ability({ key: 'spell:2:9:free', source: 'spell' }),
    ];
    const tagged = tagAbilities(rows, [feature({ playKeys: ['spell:1:9:free', 'spell:2:9:free'] })], LIST);
    expect(tagged).toEqual(rows);
  });

  it('does not replace tags a row already has', () => {
    const rows = [ability({ tags: ['damage'], tagSource: 'import' })];
    expect(tagAbilities(rows, [feature({ playKeys: ['action:1:base'] })], LIST)).toEqual(rows);
  });

  it('leaves the rows of a feature marked "nothing to remember" untagged', () => {
    const rows = [ability()];
    const thick = feature({ name: 'Thick Skin', playKeys: ['action:1:base'] });
    expect(tagAbilities(rows, [thick], LIST)).toEqual(rows);
  });

  it('tags from the roll what the list leaves untagged, and never over the list', () => {
    const attack: Roll = { kind: 'attack', bonus: 3, damage: [], optionalDamage: [] };
    const rows = [ability({ key: 'action:1:base', roll: attack }), ability({ key: 'action:2:base', roll: attack })];
    const tagged = tagAbilities(rows, [feature({ playKeys: ['action:1:base'] })], LIST);
    expect(tagged.map((a) => [a.tags, a.tagSource])).toEqual([[['buff'], 'curated'], [['damage'], 'roll']]);
  });

  it('does not change what it is given', () => {
    const rows = [ability()];
    tagAbilities(rows, [feature({ playKeys: ['action:1:base'] })], LIST);
    expect(rows[0].tags).toEqual([]);
  });
});

describe('the universal actions', () => {
  it('carry their own tags', () => {
    expect(Object.fromEntries(universalActions().map((a) => [a.name, a.tags]))).toEqual({
      Attack: ['damage'], Dash: ['movement'], Disengage: ['movement', 'defence'], Dodge: ['defence'], Help: ['buff'],
      Hide: ['defence', 'utility'], Influence: ['social'], Magic: [], Ready: [], Search: ['utility'],
      Study: ['utility'], Utilize: ['utility'],
    });
  });

  it('say where the tags came from', () => {
    for (const a of universalActions()) expect(a.tagSource).toBe(a.tags.length > 0 ? 'curated' : 'none');
  });

  it('mark the three that stand for other rows as never suggested', () => {
    const never = universalActions().filter((a) => isNeverSuggested(a.key)).map((a) => a.name);
    expect(never).toEqual(['Attack', 'Magic', 'Ready']);
    expect(isNeverSuggested('action:1:base')).toBe(false);
  });

  it('put the seven with an Explore tag in Explore as well', () => {
    const names = exploreAbilities(sheetOf('franny')).filter((a) => a.source === 'universal').map((a) => a.name);
    expect(names).toEqual(['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize']);
  });
});

describe('tags on a built sheet', () => {
  it('tags a homebrew attack that came with no tags from its roll', () => {
    const twigs = sheetOf('franny').abilities.filter((a) => a.name === 'Twig Attack');
    expect(twigs).toHaveLength(2);
    for (const twig of twigs) expect(twig).toMatchObject({ roll: { kind: 'attack' }, tags: ['damage'], tagSource: 'roll' });
  });

  it.each(SLUGS)('gives no spell and no weapon a tag from the list: %s', (slug) => {
    for (const a of sheetOf(slug).abilities) {
      if (a.source === 'spell' || a.source === 'item') expect(a.tagSource).not.toBe('curated');
    }
  });

  it('keeps a player\'s tags, even none, over the roll', () => {
    const base = sheetOf('franny');
    const [twig] = base.abilities.filter((a) => a.name === 'Twig Attack');
    const cleared = applyEdits(base, { ...emptyEdits(), abilities: { [twig.key]: { tags: [] } } });
    expect(cleared.abilities.find((a) => a.key === twig.key)).toMatchObject({ tags: [], tagSource: 'user' });
  });

  it('tags an ability again when the player changes its roll', () => {
    const base = sheetOf('danger');
    // A row of a subclass the curated list does not have, so nothing has tagged it.
    const magic = base.abilities.find((a) => a.name === 'War Magic');
    if (!magic) throw new Error('no War Magic');
    expect(magic).toMatchObject({ tags: [], tagSource: 'none' });
    const roll: Roll = { kind: 'damage', damage: [{ dice: '2d6', type: 'Fire' }] };
    const edited = applyEdits(base, { ...emptyEdits(), abilities: { [magic.key]: { roll } } });
    expect(edited.abilities.find((a) => a.key === magic.key)).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
    const [twig] = sheetOf('franny').abilities.filter((a) => a.name === 'Twig Attack');
    const plain = applyEdits(sheetOf('franny'), { ...emptyEdits(), abilities: { [twig.key]: { roll: { kind: 'none' } } } });
    expect(plain.abilities.find((a) => a.key === twig.key)).toMatchObject({ tags: [], tagSource: 'none' });
  });

  it('tags an ability the player added from its roll when they gave it no tags', () => {
    const roll: Roll = { kind: 'attack', bonus: 5, damage: [{ dice: '1d8', type: null }], optionalDamage: [] };
    const custom: CustomAbility = {
      key: 'own:1', name: 'Made-up Strike', timing: 'action', roll, cost: { kind: 'none' },
      tags: [], concentration: false, description: '',
    };
    const sheet = applyEdits(sheetOf('franny'), { ...emptyEdits(), custom: [custom, { ...custom, key: 'own:2', tags: ['utility'] }] });
    expect(sheet.abilities.find((a) => a.key === 'own:1')).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
    expect(sheet.abilities.find((a) => a.key === 'own:2')).toMatchObject({ tags: ['utility'], tagSource: 'user' });
  });
});
