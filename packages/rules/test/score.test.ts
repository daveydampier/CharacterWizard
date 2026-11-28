import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import { CHIPS, TAGS, type Ability, type Chip, type Roll, type Tag } from '@cw/model';
import {
  SUGGEST, applyEdits, buildSheet, chipRaises, combatGroups, combatRows, diceAverage, diceBonus, emptyEdits, exploreAbilities,
  isArranged, score, suggestedOrder, tagWeight, usefulChips, withoutGroupOrder, type CombatGroupName,
} from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));
const names = (list: Ability[]): string[] => list.map((a) => a.name);

/** A made-up ability with the given tags. */
function ability(tags: Tag[], over: Partial<Ability> = {}): Ability {
  return {
    key: `own:${tags.join('-') || 'plain'}`, name: 'Made-up', source: 'custom', timing: 'action', roll: { kind: 'none' },
    cost: { kind: 'none' }, poolKey: null, tags, concentration: false, ritual: false, range: null, area: false,
    description: '', notes: [], tagSource: tags.length > 0 ? 'user' : 'none', ...over,
  };
}

const attack = (dice: string, optional: string[] = []): Roll => ({
  kind: 'attack', bonus: 5, damage: [{ dice, type: null }], optionalDamage: optional.map((d) => ({ dice: d, type: null })),
});

describe('the settings', () => {
  it('give every tag a weight in both views', () => {
    for (const view of ['combat', 'explore'] as const) {
      expect(Object.keys(SUGGEST.tagWeight[view]).sort()).toEqual([...TAGS].sort());
    }
  });

  it('hold the weights the design gives', () => {
    expect(SUGGEST.tagWeight.combat).toEqual({
      damage: 10, debuff: 10, control: 8, buff: 7, healing: 6, defence: 5, movement: 4, utility: 2, social: 1,
    });
    expect(SUGGEST.tagWeight.explore).toEqual({
      movement: 10, utility: 10, social: 10, healing: 6, buff: 5, defence: 4, control: 3, debuff: 2, damage: 1,
    });
    expect(SUGGEST).toMatchObject({ chipBonus: 10, diceDivisor: 50, diceCap: 0.9 });
  });

  it('say what each chip raises', () => {
    expect(Object.keys(SUGGEST.chips).sort()).toEqual([...CHIPS].sort());
    expect(SUGGEST.chips).toEqual({
      'ally-hurt': { tags: ['healing'], areaOnly: false },
      'in-trouble': { tags: ['defence', 'movement'], areaOnly: false },
      'many-enemies': { tags: ['damage', 'debuff', 'control'], areaOnly: true },
    });
  });

  it('keep the dice below one point, so they never outrank a tag', () => {
    expect(SUGGEST.diceCap).toBeLessThan(1);
  });
});

describe('diceAverage', () => {
  it.each<[string, number]>([
    ['1d8', 4.5], ['2d6+3', 10], ['1d4-1', 1.5], ['4', 4], ['0', 0], ['1d6 + 1d4', 6], ['1D10', 5.5],
    ['1d4-9', 0], ['', 0], ['a handful', 0], ['2d6+strength', 7],
  ])('reads %j as %d', (dice, average) => {
    expect(diceAverage(dice)).toBe(average);
  });
});

describe('diceBonus', () => {
  it('is the average damage over fifty', () => {
    expect(diceBonus(attack('1d8+3'))).toBeCloseTo(0.15);
    expect(diceBonus({ kind: 'save', ability: 'dex', dc: 13, damage: [{ dice: '8d6', type: 'Fire' }] })).toBeCloseTo(0.56);
    expect(diceBonus({ kind: 'damage', damage: [{ dice: '1d6', type: null }, { dice: '1d6', type: null }] })).toBeCloseTo(0.14);
  });

  it('leaves optional damage out', () => {
    expect(diceBonus(attack('1d8', ['10d6']))).toBeCloseTo(0.09);
  });

  it('stops at the cap', () => {
    expect(diceBonus(attack('40d6'))).toBe(0.9);
  });

  it('is nothing for a roll that is not damage', () => {
    expect(diceBonus({ kind: 'none' })).toBe(0);
    expect(diceBonus({ kind: 'check', bonus: 9 })).toBe(0);
    expect(diceBonus({ kind: 'dice', dice: '4d10' })).toBe(0);
    expect(diceBonus({ kind: 'save', ability: 'wis', dc: 15, damage: [] })).toBe(0);
  });
});

describe('tagWeight', () => {
  it('is the best of the ability\'s tags, not their sum', () => {
    expect(tagWeight(ability(['utility', 'social', 'movement', 'defence']), 'combat')).toBe(5);
    expect(tagWeight(ability(['damage']), 'combat')).toBe(10);
    expect(tagWeight(ability(['damage', 'utility']), 'explore')).toBe(10);
  });

  it('is nothing for an ability with no tags', () => {
    expect(tagWeight(ability([]), 'combat')).toBe(0);
    expect(tagWeight(ability([]), 'explore')).toBe(0);
  });

  it('adds ten to each tag a chip raises, before the best is taken', () => {
    expect(tagWeight(ability(['healing']), 'combat', ['ally-hurt'])).toBe(16);
    expect(tagWeight(ability(['healing', 'damage']), 'combat', ['ally-hurt'])).toBe(16);
    expect(tagWeight(ability(['defence']), 'combat', ['in-trouble'])).toBe(15);
    expect(tagWeight(ability(['movement']), 'combat', ['in-trouble'])).toBe(14);
    expect(tagWeight(ability(['damage']), 'combat', ['ally-hurt', 'in-trouble'])).toBe(10);
  });

  it('raises only an area ability for "Lots of enemies", and only its damage, debuff and control', () => {
    const many: Chip[] = ['many-enemies'];
    expect(tagWeight(ability(['damage'], { area: true }), 'combat', many)).toBe(20);
    expect(tagWeight(ability(['control'], { area: true }), 'combat', many)).toBe(18);
    expect(tagWeight(ability(['debuff'], { area: true }), 'combat', many)).toBe(20);
    expect(tagWeight(ability(['damage']), 'combat', many)).toBe(10);
    expect(tagWeight(ability(['utility'], { area: true }), 'combat', many)).toBe(2);
  });

  it('counts every chip that is on', () => {
    const both: Chip[] = ['ally-hurt', 'in-trouble'];
    expect(tagWeight(ability(['healing', 'defence']), 'combat', both)).toBe(16);
    expect(tagWeight(ability(['movement']), 'combat', both)).toBe(14);
  });
});

describe('chipRaises', () => {
  it('says whether a chip is for an ability', () => {
    expect(chipRaises('ally-hurt', ability(['healing']))).toBe(true);
    expect(chipRaises('ally-hurt', ability(['buff']))).toBe(false);
    expect(chipRaises('in-trouble', ability(['movement']))).toBe(true);
    expect(chipRaises('many-enemies', ability(['damage']))).toBe(false);
    expect(chipRaises('many-enemies', ability(['damage'], { area: true }))).toBe(true);
    expect(chipRaises('many-enemies', ability(['utility'], { area: true }))).toBe(false);
  });
});

describe('score', () => {
  it('is the tag weight plus the dice', () => {
    expect(score(ability(['damage'], { roll: attack('1d8+3') }), 'combat')).toBeCloseTo(10.15);
    expect(score(ability(['damage'], { roll: attack('1d8+3') }), 'explore')).toBeCloseTo(1.15);
    expect(score(ability([], { roll: attack('1d8+3') }), 'combat')).toBeCloseTo(0.15);
  });

  it('counts the chips it is given', () => {
    expect(score(ability(['healing']), 'combat', { chips: ['ally-hurt'] })).toBe(16);
    expect(score(ability(['healing']), 'combat')).toBe(6);
  });

  it('puts a spell that costs a slot before a cantrip when its dice are bigger', () => {
    const cantrip = ability(['damage'], { roll: attack('1d10') });
    const slotSpell = ability(['damage'], { roll: attack('3d8'), cost: { kind: 'slot', minLevel: 1, pact: false } });
    expect(score(slotSpell, 'combat')).toBeGreaterThan(score(cantrip, 'combat'));
  });
});

describe('suggestedOrder', () => {
  const row = (key: string, value: number) => ({ key, value });
  const list = [row('a', 1), row('b', 5), row('c', 5), row('d', 9), row('e', 0)];
  const keys = (rows: { key: string }[]) => rows.map((r) => r.key).join('');

  it('puts the rest by score, highest first, and equal scores in the order given', () => {
    expect(keys(suggestedOrder(list, [], (r) => r.value))).toBe('dbcae');
  });

  it('puts the rows the player positioned first, in their order, whatever they score', () => {
    expect(keys(suggestedOrder(list, ['e', 'a'], (r) => r.value))).toBe('eadbc');
    expect(keys(suggestedOrder(list, ['c', 'zz', 'b'], (r) => r.value))).toBe('cbdae');
  });

  it('leaves the list it was given as it was', () => {
    suggestedOrder(list, ['e'], (r) => r.value);
    expect(keys(list)).toBe('abcde');
  });
});

describe('isArranged and withoutGroupOrder', () => {
  it('say whether the player positioned any of a group\'s rows', () => {
    expect(isArranged(['x', 'b'], ['a', 'b'])).toBe(true);
    expect(isArranged(['x', 'y'], ['a', 'b'])).toBe(false);
    expect(isArranged([], ['a'])).toBe(false);
  });

  it('forget one group\'s keys and keep the rest in order', () => {
    expect(withoutGroupOrder(['x', 'b', 'y', 'a'], ['a', 'b', 'c'])).toEqual(['x', 'y']);
    expect(withoutGroupOrder(['x', 'y'], ['a'])).toEqual(['x', 'y']);
  });
});

describe('the order of a view', () => {
  it('puts a wizard\'s spells by their dice, and no longer starts with Unarmed Strike', () => {
    const action = names(combatGroups(sheetOf('minkis')).action);
    expect(action.slice(0, 6)).toEqual(['Chromatic Orb', 'Mind Spike', 'Chill Touch', 'Ray of Frost', 'Acid Splash', 'Unarmed Strike']);
    expect(action.at(-1)).toBe('Initiate a Circle Spell');
  });

  it('orders every group of Combat, the universal actions too', () => {
    const groups = combatGroups(sheetOf('vlad'));
    expect(names(groups.bonus)).toEqual(['Hex', 'Misty Step', 'Misty Step', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond']);
    expect(names(groups.universal)).toEqual([
      'Attack', 'Help', 'Disengage', 'Dodge', 'Hide', 'Dash', 'Search', 'Study', 'Utilize', 'Influence', 'Magic', 'Ready',
    ]);
  });

  it.each(SLUGS)('lists the same rows in each group as the sheet has, whatever the order: %s', (slug) => {
    const sheet = sheetOf(slug);
    const shown = combatRows(combatGroups(sheet)).map((a) => a.key).sort();
    const listed = [...sheet.abilities.filter((a) => a.timing !== 'long'), ...sheet.universal].map((a) => a.key).sort();
    expect(shown).toEqual(listed);
  });

  it.each(SLUGS)('never puts a lower score above a higher one: %s', (slug) => {
    const sheet = sheetOf(slug);
    const groups = combatGroups(sheet);
    for (const name of Object.keys(groups) as CombatGroupName[]) {
      const scores = groups[name].map((a) => score(a, 'combat'));
      expect(scores, name).toEqual([...scores].sort((a, b) => b - a));
    }
    const explore = exploreAbilities(sheet).map((a) => score(a, 'explore'));
    expect(explore).toEqual([...explore].sort((a, b) => b - a));
  });

  it('keeps the rows the player positioned first, and orders the rest', () => {
    const base = sheetOf('minkis');
    const key = (name: string): string => base.abilities.find((a) => a.name === name)?.key ?? '';
    const order = { combat: [key('Mage Hand'), key('Sleep')], explore: [key('Identify')], features: [] };
    const sheet = applyEdits(base, { ...emptyEdits(), order });
    expect(names(combatGroups(sheet).action).slice(0, 4)).toEqual(['Mage Hand', 'Sleep', 'Chromatic Orb', 'Mind Spike']);
    expect(names(exploreAbilities(sheet)).slice(0, 2)).toEqual(['Identify', 'Mind Spike']);
  });

  it('orders Explore by what is useful outside a fight', () => {
    expect(names(exploreAbilities(sheetOf('minkis')))).toEqual([
      'Mind Spike', 'Feather Fall', 'Find Familiar', 'Detect Magic', 'Identify', 'Message', 'Mage Hand', 'Arcane Recovery',
      'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize',
    ]);
  });
});

describe('the situation chips', () => {
  it('raise what they are for to the top of its group, at once', () => {
    const sheet = sheetOf('maya');
    expect(names(combatGroups(sheet).bonus)).toEqual(['Shield of Faith', 'Healing Word']);
    const hurt = combatGroups(sheet, { chips: ['ally-hurt'] });
    expect(names(hurt.bonus)).toEqual(['Healing Word', 'Shield of Faith']);
    expect(names(hurt.action).slice(0, 5)).toEqual([
      'Channel Divinity: Divine Spark', 'Cure Wounds', 'Spare the Dying', 'Channel Divinity', 'Channel Divinity: Preserve Life',
    ]);
  });

  it('raise an area spell for "Lots of enemies", and not an area spell that is only utility', () => {
    const sheet = sheetOf('minkis');
    const many = names(combatGroups(sheet, { chips: ['many-enemies'] }).action);
    expect(many.slice(0, 3)).toEqual(['Acid Splash', 'Sleep', 'Chromatic Orb']);
    expect(many.indexOf('Detect Magic')).toBe(names(combatGroups(sheet).action).indexOf('Detect Magic'));
  });

  it('do not move a row the player positioned', () => {
    const base = sheetOf('maya');
    const shield = base.abilities.find((a) => a.name === 'Shield of Faith')?.key ?? '';
    const sheet = applyEdits(base, { ...emptyEdits(), order: { combat: [shield], explore: [], features: [] } });
    expect(names(combatGroups(sheet, { chips: ['ally-hurt'] }).bonus)).toEqual(['Shield of Faith', 'Healing Word']);
  });

  it('do not change Explore', () => {
    const sheet = sheetOf('maya');
    expect(names(exploreAbilities(sheet))).toEqual(['Mending', 'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize']);
  });

  it('are worth showing only where there is something in Combat to raise', () => {
    expect(usefulChips(sheetOf('maya'))).toEqual(['ally-hurt', 'in-trouble', 'many-enemies']);
    expect(usefulChips(sheetOf('franny'))).toEqual(['in-trouble']);
    expect(usefulChips(sheetOf('vlad'))).toEqual(['in-trouble', 'many-enemies']);
  });

  it('are not worth showing once the player has hidden everything they raise', () => {
    const base = sheetOf('franny');
    const raised = [...base.abilities, ...base.universal].filter((a) => chipRaises('in-trouble', a));
    const abilities = Object.fromEntries(raised.map((a) => [a.key, { hidden: true }]));
    expect(usefulChips(applyEdits(base, { ...emptyEdits(), abilities }))).toEqual([]);
  });
});
