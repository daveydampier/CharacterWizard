import type { CuratedFeature } from './curated';

type Entry = Omit<CuratedFeature, 'origin'>;

/** Entries for one class or subclass. */
const from = (origin: string, entries: Entry[]): CuratedFeature[] => entries.map((entry) => ({ origin, ...entry }));

/**
 * Features looked at and left untagged on purpose: the effect is already in the sheet's numbers,
 * the feature only grants spells or choices that have rows of their own, or it is bookkeeping.
 */
const nothing = (...features: string[]): Entry[] => features.map((feature) => ({ feature, tags: [] }));

/**
 * The curated list: what each class feature of SRD 5.2 is for, as tags, for the twelve classes
 * and the one subclass the SRD has for each. It holds names and tags only, no rules text and no
 * D&D Beyond ID (the names are from SRD 5.2, CC-BY-4.0; the attribution is in the README and on
 * the About screen). A few names are D&D Beyond's own bookkeeping entries ("Core Fighter Traits",
 * "Fighter Subclass"), listed so that a test can tell a feature left out on purpose from one
 * forgotten.
 *
 * `timing` is where the feature's row lands when the player adds it to a view; without one it is
 * passive. `rows` tags one of a feature's rows by words in that row's name.
 */
export const CURATED_FEATURES: CuratedFeature[] = [
  ...from('Barbarian', [
    { feature: 'Rage', tags: ['buff', 'defence'], timing: 'bonus' },
    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
    { feature: 'Danger Sense', tags: ['defence'] },
    { feature: 'Reckless Attack', tags: ['damage'], timing: 'free' },
    { feature: 'Primal Knowledge', tags: ['utility'] },
    { feature: 'Feral Instinct', tags: ['buff'] },
    { feature: 'Instinctive Pounce', tags: ['movement'], timing: 'free' },
    { feature: 'Brutal Strike', tags: ['damage', 'control'], timing: 'free' },
    { feature: 'Relentless Rage', tags: ['defence'], timing: 'free' },
    { feature: 'Improved Brutal Strike', tags: ['damage', 'control'], timing: 'free' },
    { feature: 'Persistent Rage', tags: ['buff'], timing: 'free' },
    { feature: 'Indomitable Might', tags: ['utility'] },
    ...nothing(
      'Core Barbarian Traits', 'Unarmored Defense', 'Barbarian Subclass', 'Ability Score Improvement', 'Extra Attack',
      'Fast Movement', 'Epic Boon', 'Primal Champion',
    ),
  ]),
  ...from('Path of the Berserker', [
    { feature: 'Frenzy', tags: ['damage'], timing: 'free' },
    { feature: 'Mindless Rage', tags: ['defence'] },
    { feature: 'Retaliation', tags: ['damage'], timing: 'reaction' },
    { feature: 'Intimidating Presence', tags: ['debuff', 'control'], timing: 'bonus' },
  ]),

  ...from('Bard', [
    { feature: 'Bardic Inspiration', tags: ['buff'], timing: 'bonus' },
    { feature: 'Font of Inspiration', tags: ['utility'], timing: 'free' },
    { feature: 'Countercharm', tags: ['defence'], timing: 'reaction' },
    { feature: 'Superior Inspiration', tags: ['buff'] },
    ...nothing(
      'Core Bard Traits', 'Spellcasting', 'Expertise', 'Jack of All Trades', 'Bard Subclass', 'Ability Score Improvement',
      'Magical Secrets', 'Epic Boon', 'Words of Creation',
    ),
  ]),
  ...from('College of Lore', [
    { feature: 'Cutting Words', tags: ['debuff'], timing: 'reaction' },
    { feature: 'Peerless Skill', tags: ['utility', 'buff'], timing: 'free' },
    ...nothing('Bonus Proficiencies', 'Magical Discoveries'),
  ]),

  ...from('Cleric', [
    {
      feature: 'Channel Divinity', tags: ['healing', 'damage'], timing: 'action',
      rows: { 'Divine Spark': ['healing', 'damage'], 'Turn Undead': ['control'] },
    },
    { feature: 'Sear Undead', tags: ['damage'], timing: 'free' },
    { feature: 'Blessed Strikes', tags: ['damage'], timing: 'free' },
    { feature: 'Divine Intervention', tags: ['utility'], timing: 'action' },
    { feature: 'Improved Blessed Strikes', tags: ['damage'], timing: 'free' },
    { feature: 'Greater Divine Intervention', tags: ['utility'], timing: 'action' },
    ...nothing('Core Cleric Traits', 'Spellcasting', 'Divine Order', 'Cleric Subclass', 'Ability Score Improvement', 'Epic Boon'),
  ]),
  ...from('Life Domain', [
    { feature: 'Disciple of Life', tags: ['healing'] },
    { feature: 'Preserve Life', tags: ['healing'], timing: 'action' },
    { feature: 'Blessed Healer', tags: ['healing'] },
    { feature: 'Supreme Healing', tags: ['healing'] },
    ...nothing('Life Domain Spells'),
  ]),

  ...from('Druid', [
    { feature: 'Wild Shape', tags: ['utility'], timing: 'bonus' },
    { feature: 'Wild Companion', tags: ['utility'], timing: 'action' },
    { feature: 'Wild Resurgence', tags: ['utility'], timing: 'free' },
    { feature: 'Elemental Fury', tags: ['damage'], timing: 'free' },
    { feature: 'Improved Elemental Fury', tags: ['damage'], timing: 'free' },
    { feature: 'Beast Spells', tags: ['utility'] },
    { feature: 'Archdruid', tags: ['utility'], timing: 'free' },
    ...nothing(
      'Core Druid Traits', 'Spellcasting', 'Druidic', 'Primal Order', 'Druid Subclass', 'Ability Score Improvement', 'Epic Boon',
    ),
  ]),
  ...from('Circle of the Land', [
    { feature: 'Land\'s Aid', tags: ['healing', 'damage'], timing: 'action' },
    { feature: 'Natural Recovery', tags: ['utility'], timing: 'free' },
    { feature: 'Nature\'s Ward', tags: ['defence'] },
    { feature: 'Nature\'s Sanctuary', tags: ['defence', 'buff'], timing: 'action' },
    ...nothing('Circle of the Land Spells'),
  ]),

  ...from('Fighter', [
    { feature: 'Second Wind', tags: ['healing'], timing: 'bonus' },
    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
    { feature: 'Action Surge', tags: ['damage'], timing: 'free' },
    { feature: 'Tactical Mind', tags: ['utility'], timing: 'free' },
    { feature: 'Tactical Shift', tags: ['movement'], timing: 'free' },
    { feature: 'Indomitable', tags: ['defence'], timing: 'free' },
    {
      feature: 'Tactical Master', tags: ['control', 'debuff'], timing: 'free',
      rows: { Push: ['control'], Sap: ['debuff'], Slow: ['control'] },
    },
    { feature: 'Studied Attacks', tags: ['damage'] },
    ...nothing(
      'Core Fighter Traits', 'Fighting Style', 'Fighter Subclass', 'Ability Score Improvement', 'Extra Attack',
      'Two Extra Attacks', 'Three Extra Attacks', 'Epic Boon',
    ),
  ]),
  ...from('Champion', [
    { feature: 'Improved Critical', tags: ['damage'] },
    { feature: 'Remarkable Athlete', tags: ['movement'] },
    { feature: 'Heroic Warrior', tags: ['buff'], timing: 'free' },
    { feature: 'Superior Critical', tags: ['damage'] },
    { feature: 'Survivor', tags: ['defence', 'healing'] },
    ...nothing('Additional Fighting Style'),
  ]),

  ...from('Monk', [
    { feature: 'Martial Arts', tags: ['damage'], timing: 'bonus' },
    {
      feature: 'Monk\'s Focus', tags: ['damage', 'defence', 'movement'], timing: 'bonus',
      rows: { 'Flurry of Blows': ['damage'], 'Patient Defense': ['defence'], 'Step of the Wind': ['movement'] },
    },
    { feature: 'Uncanny Metabolism', tags: ['healing'], timing: 'free' },
    { feature: 'Deflect Attacks', tags: ['defence'], timing: 'reaction' },
    { feature: 'Slow Fall', tags: ['defence'], timing: 'reaction' },
    { feature: 'Stunning Strike', tags: ['control'], timing: 'free' },
    { feature: 'Empowered Strikes', tags: ['damage'] },
    { feature: 'Evasion', tags: ['defence'] },
    { feature: 'Acrobatic Movement', tags: ['movement'] },
    { feature: 'Heightened Focus', tags: ['damage', 'defence', 'movement'] },
    { feature: 'Self-Restoration', tags: ['defence'], timing: 'free' },
    { feature: 'Deflect Energy', tags: ['defence'] },
    { feature: 'Disciplined Survivor', tags: ['defence'], timing: 'free' },
    { feature: 'Perfect Focus', tags: ['utility'], timing: 'free' },
    { feature: 'Superior Defense', tags: ['defence'], timing: 'free' },
    ...nothing(
      'Core Monk Traits', 'Unarmored Defense', 'Unarmored Movement', 'Monk Subclass', 'Ability Score Improvement',
      'Extra Attack', 'Epic Boon', 'Body and Mind',
    ),
  ]),
  ...from('Warrior of the Open Hand', [
    { feature: 'Open Hand Technique', tags: ['control', 'debuff'], timing: 'free' },
    { feature: 'Wholeness of Body', tags: ['healing'], timing: 'bonus' },
    { feature: 'Fleet Step', tags: ['movement'], timing: 'free' },
    { feature: 'Quivering Palm', tags: ['damage'], timing: 'free' },
  ]),

  ...from('Paladin', [
    { feature: 'Lay On Hands', tags: ['healing'], timing: 'bonus' },
    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
    { feature: 'Paladin\'s Smite', tags: ['damage'], timing: 'bonus' },
    { feature: 'Channel Divinity', tags: ['utility'], timing: 'bonus' },
    { feature: 'Faithful Steed', tags: ['movement', 'utility'], timing: 'action' },
    { feature: 'Aura of Protection', tags: ['defence', 'buff'] },
    { feature: 'Abjure Foes', tags: ['control', 'debuff'], timing: 'action' },
    { feature: 'Aura of Courage', tags: ['defence', 'buff'] },
    { feature: 'Radiant Strikes', tags: ['damage'] },
    { feature: 'Restoring Touch', tags: ['healing'], timing: 'free' },
    { feature: 'Aura Expansion', tags: ['buff'] },
    ...nothing(
      'Core Paladin Traits', 'Spellcasting', 'Fighting Style', 'Paladin Subclass', 'Ability Score Improvement',
      'Extra Attack', 'Epic Boon',
    ),
  ]),
  ...from('Oath of Devotion', [
    { feature: 'Sacred Weapon', tags: ['buff'], timing: 'free' },
    { feature: 'Aura of Devotion', tags: ['defence', 'buff'] },
    { feature: 'Smite of Protection', tags: ['defence', 'buff'] },
    { feature: 'Holy Nimbus', tags: ['damage', 'defence'], timing: 'bonus' },
    ...nothing('Oath of Devotion Spells'),
  ]),

  ...from('Ranger', [
    { feature: 'Favored Enemy', tags: ['damage'], timing: 'bonus' },
    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
    { feature: 'Roving', tags: ['movement'] },
    { feature: 'Tireless', tags: ['defence'], timing: 'action' },
    { feature: 'Relentless Hunter', tags: ['damage'] },
    { feature: 'Nature\'s Veil', tags: ['defence'], timing: 'bonus' },
    { feature: 'Precise Hunter', tags: ['damage'] },
    { feature: 'Feral Senses', tags: ['utility'] },
    { feature: 'Foe Slayer', tags: ['damage'] },
    ...nothing(
      'Core Ranger Traits', 'Spellcasting', 'Deft Explorer', 'Fighting Style', 'Ranger Subclass',
      'Ability Score Improvement', 'Extra Attack', 'Expertise', 'Epic Boon',
    ),
  ]),
  ...from('Hunter', [
    { feature: 'Hunter\'s Lore', tags: ['utility'] },
    { feature: 'Hunter\'s Prey', tags: ['damage'], timing: 'free' },
    { feature: 'Defensive Tactics', tags: ['defence'] },
    { feature: 'Superior Hunter\'s Prey', tags: ['damage'], timing: 'free' },
    { feature: 'Superior Hunter\'s Defense', tags: ['defence'], timing: 'reaction' },
  ]),

  ...from('Rogue', [
    { feature: 'Sneak Attack', tags: ['damage'], timing: 'free' },
    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
    { feature: 'Cunning Action', tags: ['movement', 'defence'], timing: 'bonus' },
    { feature: 'Steady Aim', tags: ['buff'], timing: 'bonus' },
    { feature: 'Cunning Strike', tags: ['control', 'debuff'], timing: 'free' },
    { feature: 'Uncanny Dodge', tags: ['defence'], timing: 'reaction' },
    { feature: 'Evasion', tags: ['defence'] },
    { feature: 'Reliable Talent', tags: ['utility'] },
    { feature: 'Improved Cunning Strike', tags: ['control', 'debuff'], timing: 'free' },
    { feature: 'Devious Strikes', tags: ['control', 'debuff'], timing: 'free' },
    { feature: 'Elusive', tags: ['defence'] },
    { feature: 'Stroke of Luck', tags: ['buff'], timing: 'free' },
    ...nothing(
      'Core Rogue Traits', 'Expertise', 'Thieves\' Cant', 'Rogue Subclass', 'Ability Score Improvement', 'Slippery Mind',
      'Epic Boon',
    ),
  ]),
  ...from('Thief', [
    { feature: 'Fast Hands', tags: ['utility'], timing: 'bonus' },
    { feature: 'Second-Story Work', tags: ['movement'] },
    { feature: 'Supreme Sneak', tags: ['defence'], timing: 'free' },
    { feature: 'Use Magic Device', tags: ['utility'] },
    { feature: 'Thief\'s Reflexes', tags: ['buff'] },
  ]),

  ...from('Sorcerer', [
    { feature: 'Innate Sorcery', tags: ['buff'], timing: 'bonus' },
    { feature: 'Font of Magic', tags: ['utility'], timing: 'bonus' },
    { feature: 'Sorcerous Restoration', tags: ['utility'] },
    { feature: 'Sorcery Incarnate', tags: ['buff'], timing: 'free' },
    { feature: 'Arcane Apotheosis', tags: ['buff'] },
    // The Metamagic options. Each is chosen under Metamagic and has a row of its own.
    { feature: 'Careful Spell', tags: ['buff'], timing: 'free' },
    { feature: 'Distant Spell', tags: ['utility'], timing: 'free' },
    { feature: 'Empowered Spell', tags: ['damage'], timing: 'free' },
    { feature: 'Extended Spell', tags: ['buff'], timing: 'free' },
    { feature: 'Heightened Spell', tags: ['debuff'], timing: 'free' },
    { feature: 'Quickened Spell', tags: ['utility'], timing: 'free' },
    { feature: 'Seeking Spell', tags: ['damage'], timing: 'free' },
    { feature: 'Subtle Spell', tags: ['utility', 'social'], timing: 'free' },
    { feature: 'Transmuted Spell', tags: ['damage'], timing: 'free' },
    { feature: 'Twinned Spell', tags: ['buff'], timing: 'free' },
    ...nothing(
      'Core Sorcerer Traits', 'Spellcasting', 'Metamagic', 'Metamagic Options', 'Sorcerer Subclass',
      'Ability Score Improvement', 'Epic Boon',
    ),
  ]),
  ...from('Draconic Sorcery', [
    { feature: 'Elemental Affinity', tags: ['damage', 'defence'] },
    { feature: 'Dragon Wings', tags: ['movement'], timing: 'bonus' },
    { feature: 'Dragon Companion', tags: ['utility'], timing: 'action' },
    ...nothing('Draconic Resilience', 'Draconic Spells'),
  ]),

  ...from('Warlock', [
    { feature: 'Magical Cunning', tags: ['utility'], timing: 'long' },
    { feature: 'Contact Patron', tags: ['utility'], timing: 'long' },
    { feature: 'Eldritch Master', tags: ['utility'], timing: 'long' },
    // The Eldritch Invocations. Each is chosen under Eldritch Invocations.
    { feature: 'Agonizing Blast', tags: ['damage'] },
    { feature: 'Armor of Shadows', tags: ['defence'], timing: 'action' },
    { feature: 'Ascendant Step', tags: ['movement'], timing: 'action' },
    { feature: 'Devil\'s Sight', tags: ['utility'] },
    { feature: 'Devouring Blade', tags: ['damage'] },
    { feature: 'Eldritch Mind', tags: ['defence'] },
    { feature: 'Eldritch Smite', tags: ['damage', 'control'], timing: 'free' },
    { feature: 'Eldritch Spear', tags: ['damage'] },
    { feature: 'Fiendish Vigor', tags: ['defence'], timing: 'action' },
    { feature: 'Gaze of Two Minds', tags: ['utility'], timing: 'bonus' },
    { feature: 'Gift of the Depths', tags: ['movement', 'utility'] },
    { feature: 'Gift of the Protectors', tags: ['defence'] },
    { feature: 'Investment of the Chain Master', tags: ['buff'] },
    { feature: 'Lifedrinker', tags: ['damage', 'healing'], timing: 'free' },
    { feature: 'Mask of Many Faces', tags: ['social', 'utility'], timing: 'action' },
    { feature: 'Master of Myriad Forms', tags: ['social', 'utility'], timing: 'action' },
    { feature: 'Misty Visions', tags: ['utility', 'control'], timing: 'action' },
    { feature: 'One with Shadows', tags: ['defence'], timing: 'action' },
    { feature: 'Otherworldly Leap', tags: ['movement'], timing: 'action' },
    { feature: 'Pact of the Blade', tags: ['utility'], timing: 'bonus' },
    { feature: 'Pact of the Chain', tags: ['utility'], timing: 'action' },
    { feature: 'Pact of the Tome', tags: ['utility'], timing: 'long' },
    { feature: 'Repelling Blast', tags: ['control'], timing: 'free' },
    { feature: 'Thirsting Blade', tags: ['damage'] },
    { feature: 'Visions of Distant Realms', tags: ['utility'], timing: 'action' },
    { feature: 'Whispers of the Grave', tags: ['utility', 'social'], timing: 'action' },
    { feature: 'Witch Sight', tags: ['utility'] },
    ...nothing(
      'Core Warlock Traits', 'Eldritch Invocations', 'Eldritch Invocation Options', 'Pact Magic', 'Warlock Subclass',
      'Ability Score Improvement', 'Mystic Arcanum', 'Lessons of the First Ones', 'Epic Boon',
    ),
  ]),
  ...from('Fiend Patron', [
    { feature: 'Dark One\'s Blessing', tags: ['defence'] },
    { feature: 'Dark One\'s Own Luck', tags: ['buff'], timing: 'free' },
    { feature: 'Fiendish Resilience', tags: ['defence'] },
    { feature: 'Hurl Through Hell', tags: ['damage', 'control'], timing: 'free' },
    ...nothing('Fiend Spells'),
  ]),

  ...from('Wizard', [
    { feature: 'Ritual Adept', tags: ['utility'] },
    { feature: 'Arcane Recovery', tags: ['utility'], timing: 'long' },
    { feature: 'Memorize Spell', tags: ['utility'], timing: 'long' },
    { feature: 'Spell Mastery', tags: ['utility'] },
    { feature: 'Signature Spells', tags: ['utility'] },
    ...nothing('Core Wizard Traits', 'Spellcasting', 'Scholar', 'Wizard Subclass', 'Ability Score Improvement', 'Epic Boon'),
  ]),
  ...from('Evoker', [
    { feature: 'Potent Cantrip', tags: ['damage'] },
    { feature: 'Sculpt Spells', tags: ['buff'], timing: 'free' },
    { feature: 'Empowered Evocation', tags: ['damage'] },
    { feature: 'Overchannel', tags: ['damage'], timing: 'free' },
    ...nothing('Evocation Savant'),
  ]),
];
