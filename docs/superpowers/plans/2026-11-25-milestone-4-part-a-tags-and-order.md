# Milestone 4, Part A: Tags and Order Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every row in Combat and Explore is tagged and sits in a useful order without the player arranging anything, three situation chips raise what the moment calls for, and the Features page says which features are worth adding to a view.

**Architecture:** Tags reach an ability from four sources in a fixed order: the player's edit, D&D Beyond, a curated list of SRD class features matched on the sheet's own names, and the ability's own roll. A pure score in `packages/rules` (the best tag's weight for the view, plus a little for bigger damage dice) orders the rows the player has not positioned; rows the player positioned never move. The order depends only on the sheet and the chips, so nothing moves when an ability is used. The chips are kept on the device and never synced. There is no database change in this part.

**Tech Stack:** Node 24, pnpm 11 workspaces, TypeScript 7 (strict), Vitest 5 (projects `node` and `web` on jsdom), React 19, Vite 8, Tailwind CSS 4, Zustand 5, `idb` 8, dnd-kit, React Testing Library 16, `fake-indexeddb` 6. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-11-character-wizard-design.md` (sections 5.1, 5.3, 5.4, 5.5, 6, 8, 9.1 to 9.3, 10.1, 10.2, 10.4, 10.5, 10.6, 14 and 15). Executors read the spec as well as this plan.

**This is the first of milestone 4's three parts.** Part B (suggested turns) and Part C (thumbs and the usage tally) are outlined at the end of this document and get their own detailed plans when their turn comes. Each part is usable by itself and has its own pull request.

## Global Constraints

- No code may branch on a specific character, subclass, item, campaign, table or user. Branching on SRD rule names is allowed. No list of feature names decides what is shown: the curated list gives tags and a timing, and adds nothing to any view.
- The curated list holds names and tags only: no rules text and no D&D Beyond ID. The code reads the list and never names a feature.
- Every weight, bonus and cap of the suggestions lives in `packages/rules/src/settings.ts` and nowhere else.
- Unknown input must never throw. Stored and synced records are checked and repaired when read; a record that cannot be repaired is ignored.
- Never edit `fixtures/expected/*.json`. Never edit `fixtures/characters/*.json`. Tests that need a variation copy a fixture in memory and change the copy.
- Rules text must not be committed. Fixture descriptions are `"[removed]"`; tests that need description text write their own.
- Never commit a real D&D Beyond character ID, username, email address, Discord ID, Supabase URL or key. Test user IDs are made-up strings (`user-test`, `user-dm`).
- An agent must not create accounts, read or type a secret key, or run a command that needs one. Nothing in this plan needs one.
- Nothing is pushed, merged or deleted without the owner's say-so. The local branches `backup/pre-clean-branch` and `backup/pre-clean-main` are never pushed or merged.
- Only `@cw/ddb-import` may read D&D Beyond field names. `@cw/rules` reads only `@cw/model` types. `apps/web` never reads raw D&D Beyond fields; it calls `convertCharacter`.
- `@cw/rules` and `@cw/model` stay pure: no network, storage, DOM or React.
- The views, the turn engine and the store's play logic read only the sheet that `applyEdits` returns. An editor may read the stored edit of the row it edits.
- The app never adds a feature to Combat or Explore. Only the player's tick, or the "Add to" button that makes that tick, does (spec section 5.5).
- A row the player positioned by hand is never moved by the app: not by the score and not by a chip.
- The order of a view does not change when an ability is used, on Undo, on "Start my turn" or on a rest. It changes at once for an edit or a chip.
- The situation chips never leave the device.
- The app never applies a conditional modifier to a number. It shows it as a note.
- Out of scope, do not build: the "Suggested turn" card, turn plans, pairing rules, reasons, thumbs, the "Not suggested" drawer, the usage tally, any database change, a service worker or install prompt, curated tags for feats, species traits or backgrounds, a slot cost in the score.
- UI copy: sentence case; no "please", no exclamation marks; messages exactly as written in this plan's tests.
- Every tappable control is at least 44 px tall (`min-h-11`).
- Single-class characters only.
- Package names: `@cw/model`, `@cw/ddb-import`, `@cw/rules`, `@cw/web`. Packages have no build step except `@cw/web`.
- Work on the local branch `milestone-4-suggestions`, which already holds the design and this plan. Commit after every task. End every commit message with: `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`

## How this plan was checked

Every task from 1 to 9 is one commit in a throwaway copy of the repository, built in order on top of the branch as it stood when the design was approved (`54e7e0b`), and outside the repository itself. The code blocks in this plan were generated from those commits, and the test counts beside each task are what `pnpm test` printed at that commit. `pnpm typecheck` was clean at every commit and `pnpm build` succeeded at the last.

The file steps of this document (create, replace, apply a change) were then replayed by a script onto a fresh checkout of `54e7e0b`. The result was identical to the tested copy, file for file. Task 9 was built in a second copy from the same starting point, in parallel with Tasks 1 to 4, and brought across after Task 8; it merged with no change by hand.

The new screens were opened in a browser at 375 px wide against the in-memory account, with the level 3 Cleric fixture: the three chips on one line and the order they raise, a row the player arranged staying put, "Suggested order" in "Edit list", a Short Rest turning the chips off, a chip still on after a reload, "Useful in Combat" and "Add to Combat" on the Features page, and the editor and reminder row of a feature that already has rows in play. Taps were made by script, not with a finger or a mouse, and nothing was dragged. The console showed no errors, no page scrolled sideways, and no control in the Combat view was shorter than 44 px. Task 10's walk-through does all of it again by hand, with an editor open and with "Edit list" on.

The suite starts at 1314 tests in 51 files, where the branch stands, and ends at 1588 in 57.

Not checked: anything on a real phone. "The owner's checks on a phone", near the end of this document, lists what is left for the owner, including the checks milestone 3 left unrun.

## What the fixtures hold

Facts the tests rely on. All are examples of general rules; no code names any of them.

- **Tags before this plan:** every class, feat and species action is untagged. Spells carry D&D Beyond's tags. Weapons and Unarmed Strike are tagged damage.
- **Names:** a class feature's name on a sheet is the SRD's (Rage, Second Wind, Channel Divinity, Font of Magic). Its action rows are named D&D Beyond's way ("Rage (Enter)", "Channel Divinity: Divine Spark") and are linked to the feature by `playKeys`. D&D Beyond also lists bookkeeping entries as features ("Core Barbarian Traits", "Barbarian Subclass") and repeats some with a level number in front ("6: Ability Score Improvement").
- **Subclasses:** only `maya`'s (Life Domain) is in the SRD. The other seven are homebrew or from other books, so the list says nothing about them and their rows stay as they came.
- `vlad` (Warlock 3): Hex is a Bonus Action tagged damage and debuff. The options Pact of the Blade, Armor of Shadows and Fiendish Vigor are in play; Armor of Shadows' row is the spell Mage Armor. Alert is a feat with no ability of its own.
- `maya` (Cleric 3): Channel Divinity has three rows of different purpose. Healing Word and Shield of Faith are her two Bonus Actions.
- `minkis` (Wizard 3): Acid Splash and Sleep affect an area and are tagged damage and control; Detect Magic affects an area and is only utility.
- `franny` (Barbarian 3): Twig Attack is a homebrew attack listed twice, with an attack roll and no tags. Danger Sense, Reckless Attack and Primal Knowledge have no ability of their own. Nothing of hers heals.
- `danger` (Fighter 9): the feat War Caster is in play as Reactive Spell. The class feature Second Wind is in play as a row of the same name. War Magic belongs to a subclass the list does not have.

## File structure

```
packages/model/src/index.ts                tagSource gains 'roll' (1); + CHIPS, Chip (3)
packages/rules/src/curated.ts              CuratedFeature, curatedEntry, tagAbilities, withRollTags      (1)
packages/rules/src/curated-features.ts     CURATED_FEATURES: the data                                    (1, 2)
packages/rules/src/universal.ts            tags on the universal actions; isNeverSuggested               (1)
packages/rules/src/settings.ts             SUGGEST: every weight, bonus and cap                          (3)
packages/rules/src/score.ts                Ranking, score, tagWeight, diceBonus, chipRaises              (3)
packages/rules/src/order.ts                + suggestedOrder, isArranged, withoutGroupOrder               (3)
packages/rules/src/views.ts                groups in suggested order; + combatRows, usefulChips          (3)
packages/rules/src/features.ts             + featureReminder; featureAbility takes the curated entry     (4)
packages/rules/src/edits.ts                roll tags after an edit (1); usefulIn, reminder rows (4)
packages/rules/src/sheet.ts                buildSheet tags its abilities                                 (1)
packages/rules/src/normalise.ts            + normaliseDevice                                             (5)
apps/web/src/storage/types.ts              + the 'device' item kind, DEVICE_KEY                          (5)
apps/web/src/store.ts                      + chips, toggleChip, resetOrder (5); isCharacter, syncNow (9)
apps/web/src/components/SituationChips.tsx the three toggles                                             (6)
apps/web/src/components/ArrangeSection.tsx + "Suggested order"                                           (6)
apps/web/src/views/{CombatView,EditList}.tsx   chips, the raised order, "Suggested order"                (6)
apps/web/src/views/FeaturesView.tsx        "Useful in" labels, "Add to" buttons                          (7)
apps/web/src/components/{FeatureEditor,useAbilityEdit,rowLabel}.tsx   "Shown in" for a feature in play   (8)
apps/web/src/screens/{Import,Waiting,Players,Home}.tsx   the five small faults                           (9)
README.md, docs/superpowers/plans/2026-11-18-milestone-3-deferred-findings.md                            (10)
```

## Background the implementer needs

- **Commands:** `pnpm test` runs everything. `pnpm exec vitest run <path>` runs one file. `pnpm typecheck` checks every package, the web app, the shared handler and the database tests. `pnpm dev` starts the app with the in-memory account and a "Continue as test player" button.
- **Fixtures:** `loadRaw(slug)` from `test-utils/fixtures.ts`. Slugs: `anastasia` (Sorcerer 3), `danger` (Fighter 9), `franny` (Barbarian 3), `maya` (Cleric 3), `milton` (Bard 3), `minkis` (Wizard 3), `sid` (Rogue 3), `vlad` (Warlock 3). `seed(slug)` in `apps/web/src/test/helpers.ts` gives a signed-in store holding that fixture, opened.
- **Words used in this plan:**
  - *An item* is one row attached to a character: a kind (`play`, `edit`, `custom`, `order`, and on the device only `turn` and now `device`), a key and some data.
  - *The base sheet* is the sheet as imported, with no edits. *The sheet* is the base sheet with the edits applied.
  - *A feature's row* is the ability built from a feature that has none of its own (`featureAbility`). *A reminder row* is the plain row of a feature that already has abilities (`featureReminder`).
  - *Positioned by hand* means the row's key is in the view's stored order (`edits.order.combat` or `.explore`). *Arranged* is said of a group with at least one such row.
  - *A chip* is one of the three situation toggles. In code they are `'ally-hurt'`, `'in-trouble'` and `'many-enemies'`.
  - *The curated list* is `CURATED_FEATURES`. *An entry* is one feature in it.
- **Tests of the rules use made-up abilities and made-up list entries.** The fixtures are added as evidence, never as the only test of a rule.
- **A diff step** in this plan shows removed lines with `-`, added lines with `+` and three lines of unchanged context. Apply it by hand or with `git apply`. On Windows, pass a patch to `git apply` as bytes: a text pipe turns its line endings into CRLF and the patch fails.
- **Bash heredocs that contain apostrophes fail in this environment.** Write files with the file-writing tool, not with `cat <<EOF`.
- **One database test can fail once in a long while** (`supabase/tests/access.test.ts`, "gives them a profile: named as on Discord, not approved, not an admin"). Nothing in this plan touches the database. If it fails, rerun it before looking for a cause in the task at hand.

---

### Task 1: Tags from a curated list and from the roll

Today every class, feat and species action arrives untagged, so nothing can rank it. This task adds the two new sources of tags (spec section 5.1): a curated list matched on the sheet's own class and feature names, and the ability's own roll. It also gives the universal actions their tags. The list itself is empty until Task 2; this task is the machinery, tested with entries made up in the tests.

An ability's tags come from the first of these that has any, and `tagSource` says which:

1. `user`: the player's edit. An edit that sets the tags decides them, even when it sets none.
2. `import`: D&D Beyond's tags, on spells and weapons.
3. `curated`: the curated list.
4. `roll`: an ability left untagged whose roll is an attack, a save with damage, or damage only is tagged damage.

No screen changes in this task except what the tags already drive: seven universal actions (Dash, Disengage, Hide, Influence, Search, Study, Utilize) now carry a utility, social or movement tag, so the existing Explore rule lists them in Explore as well. The spec says so (section 5.1), and the player can untick any of them.

**Files:**
- Modify (test): `apps/web/src/components/editor.test.tsx`
- Modify (test): `apps/web/src/views/ExploreView.test.tsx`
- Modify (test): `apps/web/src/views/editlist.test.tsx`
- Modify: `packages/model/src/index.ts`
- Create: `packages/rules/src/curated-features.ts`
- Create: `packages/rules/src/curated.ts`
- Modify: `packages/rules/src/edits.ts`
- Modify: `packages/rules/src/index.ts`
- Modify: `packages/rules/src/sheet.ts`
- Modify: `packages/rules/src/universal.ts`
- Create (test): `packages/rules/test/curated.test.ts`
- Modify (test): `packages/rules/test/edits.test.ts`
- Modify (test): `packages/rules/test/feature-edits.test.ts`
- Modify (test): `packages/rules/test/views.test.ts`

**Interfaces:**
- Consumes:
  - `Ability`, `Feature`, `Roll`, `Tag`, `Timing` from `@cw/model`.
  - `buildSheet`, `applyEdits`, `universalActions`, `exploreAbilities` in `packages/rules` (milestones 1 to 3).
- Produces:
  - `Ability['tagSource']` gains `'roll'`.
  - `packages/rules/src/curated.ts`:
    - `interface CuratedFeature { origin: string; feature: string; tags: Tag[]; timing?: Timing; rows?: Record<string, Tag[]> }`.
    - `curatedName(name: string): string`: a name as the list is matched on. Lower case, trimmed, a curly apostrophe read as a straight one, and a leading level number that D&D Beyond adds ("6: Ability Score Improvement") removed.
    - `curatedEntry(feature: Pick<Feature, 'origin' | 'originName' | 'name'>, list?: CuratedFeature[]): CuratedFeature | null`. Only a feature whose origin is `class` or `subclass` can match, options included.
    - `knowsOrigin(originName: string, list?: CuratedFeature[]): boolean`.
    - `rollTags(roll: Roll): Tag[]` and `withRollTags(ability: Ability): Ability`.
    - `tagAbilities(abilities: Ability[], features: Feature[], list?: CuratedFeature[]): Ability[]`.
    - Every `list` parameter defaults to `CURATED_FEATURES`.
  - `packages/rules/src/curated-features.ts`: `CURATED_FEATURES: CuratedFeature[]`, empty until Task 2.
  - `isNeverSuggested(abilityKey: string): boolean` in `packages/rules/src/universal.ts`: true for Attack, Magic and Ready. Nothing in Part A reads it; Part B's turn plans do.
  - `buildSheet` returns abilities that have been through `tagAbilities`. `applyEdits` tags an ability again from its roll when the player replaces the roll, and tags a custom ability the player gave no tags from its roll.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/components/editor.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -447,12 +447,13 @@ describe('AbilityEditor', () => {
 
   it('edits a universal action, which stays under "Anyone can do this"', async () => {
     await open('vlad');
-    const dialog = await edit('Dash');
-    await userEvent.click(within(dialog).getByRole('button', { name: 'Movement' }));
+    // Ready is one of the two universal actions that start with no tags.
+    const dialog = await edit('Ready');
+    await userEvent.click(within(dialog).getByRole('button', { name: 'Defence' }));
     await save();
-    expect(ability('Dash').tags).toEqual(['movement']);
-    expect(row('Dash')).toHaveTextContent('edited');
-    expect(row('Dash').closest('details')).toHaveTextContent('Anyone can do this');
+    expect(ability('Ready').tags).toEqual(['defence']);
+    expect(row('Ready')).toHaveTextContent('edited');
+    expect(row('Ready').closest('details')).toHaveTextContent('Anyone can do this');
   });
 
   it('takes a universal action out of Combat when Combat is unticked', async () => {
```

Apply this change to `apps/web/src/views/ExploreView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -58,6 +58,7 @@ describe('Explore view', () => {
     await openExplore('vlad');
     expect(labels('Out of combat abilities')).toEqual([
       'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning',
+      'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize',
     ]);
     expect(screen.queryByRole('button', { name: 'Start my turn' })).toBeNull();
     expect(screen.queryByRole('button', { name: /^Action: / })).toBeNull();
```

Apply this change to `apps/web/src/views/editlist.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -8,6 +8,9 @@ import { useStore } from '../store';
 import { ability, seed } from '../test/helpers';
 import { moved } from './EditList';
 
+/** The universal actions tagged utility, social or movement: Explore lists them on every character. */
+const ANYONE = ['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];
+
 async function open(slug: Slug, view: View = 'combat') {
   const record = await seed(slug);
   const screenOf = render(<CharacterScreen id={record.id} view={view} />);
@@ -130,7 +133,7 @@ describe('Edit list', () => {
     show('explore');
     await screen.findByRole('region', { name: 'Out of combat abilities' });
     expect(played('Out of combat abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning',
+      'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning', ...ANYONE,
     ]);
     await arrange();
     expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Abilities']);
@@ -138,13 +141,13 @@ describe('Edit list', () => {
     await tap('Move Magical Cunning up');
     await tap('Move Magical Cunning up');
     expect(arranged('Abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)',
+      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)', ...ANYONE,
     ]);
     await done();
     expect(played('Out of combat abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)',
+      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)', ...ANYONE,
     ]);
-    expect(state().edits.order.explore).toHaveLength(5);
+    expect(state().edits.order.explore).toHaveLength(12);
 
     show('combat');
     await screen.findByRole('region', { name: 'Action' });
@@ -256,7 +259,7 @@ describe('Edit list', () => {
 
   it('is reached from Explore even when no ability is listed there', async () => {
     await open('franny', 'explore');
-    for (const name of ['Beast Sense', 'Speak with Animals']) state().setEdit(ability(name).key, { inExplore: false });
+    for (const name of ['Beast Sense', 'Speak with Animals', ...ANYONE]) state().setEdit(ability(name).key, { inExplore: false });
     await arrange();
     expect(screen.queryByRole('region')).toBeNull();
     await done();
```

Create `packages/rules/test/curated.test.ts`:

```ts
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
    const wind = base.abilities.find((a) => a.name === 'Second Wind');
    if (!wind) throw new Error('no Second Wind');
    const roll: Roll = { kind: 'damage', damage: [{ dice: '2d6', type: 'Fire' }] };
    const edited = applyEdits(base, { ...emptyEdits(), abilities: { [wind.key]: { roll } } });
    expect(edited.abilities.find((a) => a.key === wind.key)).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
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
```

Apply this change to `packages/rules/test/edits.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -269,7 +269,9 @@ describe('which views list an ability', () => {
     const sheet = sheetOf('vlad');
     expect(defaultViews(named(sheet, 'Hex'))).toEqual({ combat: true, explore: false });
     expect(defaultViews(named(sheet, 'Misty Step', 'slot'))).toEqual({ combat: true, explore: true });
-    expect(defaultViews(named(sheet, 'Dash'))).toEqual({ combat: true, explore: false });
+    // Dash is tagged movement, which Explore lists. Dodge is tagged defence, which it does not.
+    expect(defaultViews(named(sheet, 'Dash'))).toEqual({ combat: true, explore: true });
+    expect(defaultViews(named(sheet, 'Dodge'))).toEqual({ combat: true, explore: false });
     expect(defaultViews({ ...named(sheet, 'Hex'), timing: 'long' })).toEqual({ combat: false, explore: true });
     expect(defaultViews({ ...named(sheet, 'Hex'), ritual: true })).toEqual({ combat: true, explore: true });
   });
```

Apply this change to `packages/rules/test/feature-edits.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -102,7 +102,7 @@ describe('ticking a feature into a view', () => {
   it('lists it in Explore alone when only that box is ticked', () => {
     const base = sheetOf('vlad');
     const sheet = edited(base, { Alert: { inExplore: true } });
-    expect(names(exploreAbilities(sheet))).toEqual([...names(exploreAbilities(base)), 'Alert']);
+    expect(names(exploreAbilities(sheet)).sort()).toEqual([...names(exploreAbilities(base)), 'Alert'].sort());
     expect(names(combatGroups(sheet).passive)).toEqual(names(combatGroups(base).passive));
   });
 
```

Replace the whole of `packages/rules/test/views.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import { applyEdits, buildSheet, combatGroups, emptyEdits, exploreAbilities } from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));

describe('combatGroups', () => {
  it('groups by timing and keeps the sheet\'s order', () => {
    const groups = combatGroups(sheetOf('vlad'));
    expect(groups.action.slice(0, 4).map((a) => a.name)).toEqual([
      'Wurms Claw - Sword', 'Wurms Claw - Axe', 'Wurms Claw - Hammer', 'Unarmed Strike',
    ]);
    expect(groups.bonus.map((a) => a.name)).toEqual([
      'Hex', 'Misty Step', 'Misty Step', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
    ]);
    expect(groups.reaction.map((a) => a.name)).toEqual(['Hellish Rebuke', 'Hellish Rebuke']);
    expect(groups.free.map((a) => a.name)).toContain('Luck Points');
    expect(groups.other).toEqual([]);
  });

  it('keeps passive abilities apart from the ones that need no action', () => {
    const base = sheetOf('vlad');
    const hex = base.abilities.find((a) => a.name === 'Hex');
    if (!hex) throw new Error('no Hex');
    const before = combatGroups(base);
    const edits = { ...emptyEdits(), abilities: { [hex.key]: { timing: 'passive' as const } } };
    const after = combatGroups(applyEdits(base, edits));
    expect(after.passive.map((a) => a.name)).toEqual([...before.passive.map((a) => a.name), 'Hex']);
    expect(after.free).toEqual(before.free);
    expect(after.bonus.map((a) => a.name)).not.toContain('Hex');
  });

  it.each(SLUGS)('lists only free abilities under "No action needed" and only passive ones under "Always on": %s', (slug) => {
    const groups = combatGroups(sheetOf(slug));
    expect(groups.free.every((a) => a.timing === 'free')).toBe(true);
    expect(groups.passive.every((a) => a.timing === 'passive')).toBe(true);
  });

  it('puts abilities with unknown timing in other', () => {
    expect(combatGroups(sheetOf('franny')).other.map((a) => a.name)).toEqual(['Twig Attack', 'Twig Attack']);
  });

  it.each(SLUGS)('leaves out only the abilities that take a minute or more: %s', (slug) => {
    const sheet = sheetOf(slug);
    const { universal, ...groups } = combatGroups(sheet);
    const shown = Object.values(groups).reduce((n, list) => n + list.length, 0);
    expect(shown).toBe(sheet.abilities.filter((a) => a.timing !== 'long').length);
    expect(universal).toEqual(sheet.universal);
  });
});

describe('exploreAbilities', () => {
  /** The universal actions tagged utility, social or movement, which every character has. */
  const ANYONE = ['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];

  it('lists utility, social and movement abilities, rituals and long abilities', () => {
    expect(exploreAbilities(sheetOf('vlad')).map((a) => a.name)).toEqual([
      'Charm Person', 'Misty Step', 'Phantasmal Force', 'Misty Step', 'Magical Cunning', ...ANYONE,
    ]);
    expect(exploreAbilities(sheetOf('minkis')).map((a) => a.name)).toEqual([
      'Feather Fall', 'Find Familiar', 'Detect Magic', 'Identify', 'Mind Spike', 'Message', 'Mage Hand', ...ANYONE,
    ]);
  });

  it('leaves out an untagged feature with a combat timing', () => {
    expect(exploreAbilities(sheetOf('danger')).map((a) => a.name)).not.toContain('Second Wind');
    expect(exploreAbilities(sheetOf('franny')).map((a) => a.name)).toEqual(['Beast Sense', 'Speak with Animals', ...ANYONE]);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/components/editor.test.tsx apps/web/src/views/ExploreView.test.tsx apps/web/src/views/editlist.test.tsx packages/rules/test/curated.test.ts packages/rules/test/edits.test.ts packages/rules/test/feature-edits.test.ts packages/rules/test/views.test.ts
```

Expected: FAIL. `../src/index` does not export `curatedEntry`, `curatedName`, `isNeverSuggested`, `rollTags`, `tagAbilities` or `withRollTags` yet, so `curated.test.ts` fails on its first call. The older test files fail on the Explore lists, which do not hold the seven universal actions yet.

- [ ] **Step 3: Write the implementation**

Three things to know before reading the code:

- **A row is never matched by name.** D&D Beyond names action rows in its own way ("Rage (Enter)"), so an entry's tags go to each action the sheet attaches to that feature (`Feature.playKeys`). A spell among them keeps the tags it came with.
- **The player's tags are final, even when there are none.** `withRollTags` only touches an ability whose `tagSource` is `none` or `roll`. That is how a player removes a tag the roll gave: they untick it, the edit holds `tags: []`, and the source becomes `user`.
- **A custom ability with no tags is tagged from its roll.** It is the one case where the player's "none" is not final, because the custom editor has no way to tell "I chose none" from "I did not look".

Eight existing tests change, all for one reason: Explore now lists seven universal actions on every character. The test that tagged Dash as Movement uses Ready instead, because Dash is tagged already.

Apply this change to `packages/model/src/index.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -252,7 +252,11 @@ export interface Ability {
   description: string;
   /** Short facts from the sheet, shown on the row. */
   notes: string[];
-  tagSource: 'import' | 'curated' | 'user' | 'none';
+  /**
+   * Where the tags came from: the player's edit, D&D Beyond, the curated list, or the ability's
+   * own roll. 'none' when nothing has tagged it.
+   */
+  tagSource: 'import' | 'curated' | 'user' | 'roll' | 'none';
 }
 
 /** Which parts of the current turn are used up. True means spent. */
```

Create `packages/rules/src/curated-features.ts`:

```ts
import type { CuratedFeature } from './curated';

/**
 * The curated list: what each class and subclass feature of SRD 5.2 is for, as tags. It holds
 * names and tags only (CC-BY-4.0 names; the attribution is in the README and on the About screen).
 * The entries are added in the next task.
 */
export const CURATED_FEATURES: CuratedFeature[] = [];
```

Create `packages/rules/src/curated.ts`:

```ts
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
```

Apply this change to `packages/rules/src/edits.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -2,6 +2,7 @@ import type {
   Ability, AbilityEdit, CharacterEdits, CustomAbility, Roll, Tag, Timing, UsesEdit, ViewName,
 } from '@cw/model';
 import type { Resource } from './abilities';
+import { withRollTags } from './curated';
 import { arrangeFeatures, featureAbility, isFeatureKey } from './features';
 import type { Sheet } from './sheet';
 
@@ -56,7 +57,10 @@ const escapeHtml = (text: string): string =>
     .replace(/"/g, '&quot;')
     .replace(/\r?\n/g, '<br>');
 
-/** A custom ability as a row. A cost in uses spends from a pool under the ability's own key. */
+/**
+ * A custom ability as a row. A cost in uses spends from a pool under the ability's own key. Its
+ * tags are the player's; one they gave no tags is tagged from its roll, as an imported ability is.
+ */
 function customAbility(custom: CustomAbility, sheet: Sheet): Ability {
   const cost: Ability['cost'] =
     custom.cost.kind === 'uses'
@@ -64,7 +68,7 @@ function customAbility(custom: CustomAbility, sheet: Sheet): Ability {
       : custom.cost.kind === 'slot'
         ? { kind: 'slot', minLevel: custom.cost.minLevel, pact: sheet.pactSlots !== null && Object.keys(sheet.slots).length === 0 }
         : { kind: 'none' };
-  return {
+  return withRollTags({
     key: custom.key,
     name: custom.name,
     source: 'custom',
@@ -79,8 +83,8 @@ function customAbility(custom: CustomAbility, sheet: Sheet): Ability {
     area: false,
     description: escapeHtml(custom.description),
     notes: [],
-    tagSource: 'user',
-  };
+    tagSource: custom.tags.length > 0 ? 'user' : 'none',
+  });
 }
 
 const usesPool = (ability: Ability, key: string): boolean =>
@@ -124,7 +128,8 @@ export function applyEdits(sheet: Sheet, edits: CharacterEdits): Sheet {
     let next: Ability = ability;
     if (change.timing) next = { ...next, timing: change.timing };
     if (change.tags) next = { ...next, tags: change.tags, tagSource: 'user' };
-    if (change.roll) next = { ...next, roll: change.roll };
+    // A new roll can give an untagged ability its tag, or take away the one the old roll gave.
+    if (change.roll) next = withRollTags({ ...next, roll: change.roll });
     // An ability that costs a spell slot keeps that cost, and so does one whose item's charges are
     // spent by hand on its row: their uses cannot be edited.
     if (change.uses && canEditUses(next)) {
```

Replace the whole of `packages/rules/src/index.ts` with:

```ts
export * from './core';
export * from './checks';
export * from './defence';
export * from './attacks';
export * from './spellcasting';
export * from './resources';
export * from './tags';
export * from './curated';
export { CURATED_FEATURES } from './curated-features';
export * from './abilities';
export * from './text';
export * from './notes';
export * from './universal';
export * from './features';
export * from './sheet';
export * from './play';
export * from './normalise';
export * from './edits';
export * from './views';
```

Replace the whole of `packages/rules/src/sheet.ts` with:

```ts
import {
  ABILITIES, ABILITY_FULL, SKILLS,
  type Ability, type AbilityName, type Character, type Feature, type OrderName, type ProficiencyLevel, type SkillName,
} from '@cw/model';
import { buildAbilities, resources, type Resource } from './abilities';
import { savingThrows, skillLevel, skills } from './checks';
import { abilityScores, hasModifier, proficiencyBonus } from './core';
import { tagAbilities } from './curated';
import { armorClass, attacksPerAction, initiative } from './defence';
import { arrangeFeatures, featureAbility, featureSource, hiddenOnSheet, type FeatureGroup, type FeatureSource } from './features';
import { conditionalNotes, type Note } from './notes';
import { spellSlots, spellcasting } from './spellcasting';
import { universalActions } from './universal';

/** How the player has arranged the views. Empty on a sheet with no edits. */
export interface SheetLayout {
  /** Keys in the player's order, for each view and for the Features page. What is not listed follows in sheet order. */
  order: Record<OrderName, string[]>;
  /** By ability key: the player's choice of which views list it. Absent means the app decides. */
  show: Record<string, { combat?: boolean; explore?: boolean }>;
}

export interface Sheet {
  name: string;
  level: number;
  /** "Warlock 3". Empty when the character has no class. */
  classLine: string;
  proficiencyBonus: number;
  scores: Record<AbilityName, number>;
  saves: Record<AbilityName, number>;
  saveProficiency: Record<AbilityName, boolean>;
  skills: Record<SkillName, number>;
  skillLevels: Record<SkillName, ProficiencyLevel>;
  initiative: number;
  armorClass: number;
  attacksPerAction: number;
  spellcasting: { ability: AbilityName; attack: number; saveDc: number } | null;
  slots: Record<string, number>;
  pactSlots: { level: number; count: number } | null;
  resources: Resource[];
  abilities: Ability[];
  /** The actions every character can take. Kept apart from `abilities`, which come from the sheet. */
  universal: Ability[];
  notes: Note[];
  /** Everything the Features page is built from, hidden or not. */
  featureSource: FeatureSource;
  /** The Features page, in order, without what is hidden. Nothing here is used or spent. */
  features: FeatureGroup[];
  /** Features that are hidden: by the player, or by D&D Beyond's own flag until the player restores one. */
  hiddenFeatures: Feature[];
  /**
   * By feature key: the feature as a row in play, with the player's edits. Only for a feature with
   * no ability of its own. The ones the player ticked into a view are also in `abilities`.
   */
  featureRows: Record<string, Ability>;
  /** Pools that are not shown, because nothing listed spends them. The editor still reads them. */
  unshownResources: Resource[];
  /** Abilities the player has hidden. They are in neither `abilities` nor `universal`. */
  hidden: Ability[];
  /** Keys of the abilities that carry an edit. */
  edited: string[];
  layout: SheetLayout;
}

function saveProficiency(c: Character): Record<AbilityName, boolean> {
  const out = {} as Record<AbilityName, boolean>;
  for (const ability of ABILITIES) {
    out[ability] = hasModifier(c, 'proficiency', `${ABILITY_FULL[ability]}-saving-throws`);
  }
  return out;
}

function skillLevels(c: Character): Record<SkillName, ProficiencyLevel> {
  const out = {} as Record<SkillName, ProficiencyLevel>;
  for (const skill of SKILLS) out[skill] = skillLevel(c, skill);
  return out;
}

export function buildSheet(c: Character): Sheet {
  const { slots, pact } = spellSlots(c);
  const source = featureSource(c);
  return {
    name: c.name,
    level: c.level,
    classLine: c.classes.map((k) => `${k.name} ${k.level}`).join(' / '),
    proficiencyBonus: proficiencyBonus(c.level),
    scores: abilityScores(c),
    saves: savingThrows(c),
    saveProficiency: saveProficiency(c),
    skills: skills(c),
    skillLevels: skillLevels(c),
    initiative: initiative(c),
    armorClass: armorClass(c),
    attacksPerAction: attacksPerAction(c),
    spellcasting: spellcasting(c),
    slots,
    pactSlots: pact,
    resources: resources(c),
    abilities: tagAbilities(buildAbilities(c), c.features),
    universal: universalActions(),
    notes: conditionalNotes(c),
    featureSource: source,
    features: arrangeFeatures(source, hiddenOnSheet(source.list)),
    hiddenFeatures: source.list.filter((f) => f.hiddenOnSheet),
    featureRows: Object.fromEntries(source.list.filter((f) => f.playKeys.length === 0).map((f) => [f.key, featureAbility(f)])),
    unshownResources: [],
    hidden: [],
    edited: [],
    layout: { order: { combat: [], explore: [], features: [] }, show: {} },
  };
}
```

Replace the whole of `packages/rules/src/universal.ts` with:

```ts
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
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1358 tests in 52 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Tags from a curated list and from the roll, and tags for the universal actions" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 2: The curated list: twelve classes and one subclass each

The data for Task 1's machinery: what every class feature of SRD 5.2 is for, as tags, for the twelve classes and the one subclass the SRD has for each. The file holds names and tags only. It holds no rules text and no D&D Beyond ID, and a test checks the second.

Read this file as data to review, not as code. Each entry is a judgement about what a feature is for at the table, and every one of them is cheap to change. A reviewer who knows the game should read the tags for the classes they play.

How the entries were written:

- **Tags say what the feature is for,** using the nine tags the app already has. A feature that does two things carries two tags; the score counts only the best one (Task 3).
- **`timing` is where the feature's row lands** when the player adds it to a view from the Features page (Task 4 and Task 7). Without one the row is passive and sits under "Always on".
- **`rows` tags one row of a feature that has several** (Channel Divinity's Turn Undead is control; its other rows take the entry's own tags).
- **`nothing(...)` lists what was looked at and left untagged on purpose:** the effect is already in the sheet's numbers (Unarmored Defense, Extra Attack), the feature only grants spells or choices that have rows of their own (Spellcasting, Metamagic), or it is bookkeeping. D&D Beyond's own bookkeeping entries are in that list too ("Core Fighter Traits", "Fighter Subclass", "Metamagic Options"), because a sheet lists them as features.
- **Options are listed under their class** where the SRD has them: the ten Metamagic options and the Eldritch Invocations.

What is checked and what is not:

- The eight fixtures cover eight classes at level 3 (the Fighter at level 9) and one SRD subclass, Life Domain. Every feature those sheets list for a class or subclass the list knows has an entry, and a test fails if one is added to a fixture without one.
- **Not checked against any sheet:** every feature above the fixtures' levels, the four classes with no fixture (Druid, Monk, Paladin, Ranger), and eleven of the twelve subclass names. They were written from the SRD. A name that does not match a sheet does no harm: that feature behaves as it did before this plan.

**Files:**
- Modify (test): `apps/web/src/components/editor.test.tsx`
- Modify (test): `apps/web/src/views/ExploreView.test.tsx`
- Modify (test): `apps/web/src/views/editlist.test.tsx`
- Modify: `packages/rules/src/curated-features.ts`
- Create (test): `packages/rules/test/curated-features.test.ts`
- Modify (test): `packages/rules/test/curated.test.ts`
- Modify (test): `packages/rules/test/edits.test.ts`
- Modify (test): `packages/rules/test/views.test.ts`

**Interfaces:**
- Consumes:
  - `CuratedFeature` and `curatedEntry`, `curatedName`, `knowsOrigin` from Task 1.
- Produces:
  - `CURATED_FEATURES` filled in. Nothing else changes shape.
  - Fixture rows that later tests rely on: "Rage (Enter)" is `['buff', 'defence']`; "Second Wind" is `['healing']`; "Cunning Action" is `['movement', 'defence']`; "Channel Divinity: Turn Undead" is `['control']`; "Pact of the Blade: Conjure" and "Pact of the Blade: Bond" are `['utility']`, so Explore lists them.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/components/editor.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -483,10 +483,11 @@ describe('AbilityEditor', () => {
     replaceBase((base) => ({ ...base, resources: base.resources.map((r) => (r.key === key ? { ...r, max: 100 } : r)) }));
     const dialog = await edit('Second Wind');
     expect(within(dialog).getByLabelText('Maximum uses')).toHaveValue(100);
-    await userEvent.click(within(dialog).getByRole('button', { name: 'Healing' }));
+    // Second Wind comes tagged healing, from the curated list.
+    await userEvent.click(within(dialog).getByRole('button', { name: 'Defence' }));
     await save();
     expect(screen.queryByRole('dialog')).toBeNull();
-    expect(edits()).toEqual({ [key]: { tags: ['healing'] } });
+    expect(edits()).toEqual({ [key]: { tags: ['healing', 'defence'] } });
   });
 
   it('records only what the player changed when the ability changes underneath the open editor', async () => {
@@ -499,10 +500,10 @@ describe('AbilityEditor', () => {
       resources: base.resources.map((r) => (r.key === key ? { ...r, max: 4 } : r)),
       abilities: base.abilities.map((a) => (a.key === key ? { ...a, timing: 'action', roll: { kind: 'dice', dice: '1d10+12' } } : a)),
     }));
-    await userEvent.click(within(dialog).getByRole('button', { name: 'Healing' }));
+    await userEvent.click(within(dialog).getByRole('button', { name: 'Defence' }));
     await save();
-    expect(edits()).toEqual({ [key]: { tags: ['healing'] } });
-    expect(ability('Second Wind')).toMatchObject({ timing: 'action', roll: { kind: 'dice', dice: '1d10+12' }, tags: ['healing'] });
+    expect(edits()).toEqual({ [key]: { tags: ['healing', 'defence'] } });
+    expect(ability('Second Wind')).toMatchObject({ timing: 'action', roll: { kind: 'dice', dice: '1d10+12' }, tags: ['healing', 'defence'] });
   });
 
   it('records only the timing when only the timing changes, and the Combat box follows it', async () => {
```

Apply this change to `apps/web/src/views/ExploreView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -58,6 +58,7 @@ describe('Explore view', () => {
     await openExplore('vlad');
     expect(labels('Out of combat abilities')).toEqual([
       'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning',
+      'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
       'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize',
     ]);
     expect(screen.queryByRole('button', { name: 'Start my turn' })).toBeNull();
```

Apply this change to `apps/web/src/views/editlist.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -6,10 +6,14 @@ import type { View } from '../router';
 import { CharacterScreen } from '../screens/Character';
 import { useStore } from '../store';
 import { ability, seed } from '../test/helpers';
+import { exploreAbilities } from '@cw/rules';
 import { moved } from './EditList';
 
-/** The universal actions tagged utility, social or movement: Explore lists them on every character. */
-const ANYONE = ['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];
+/**
+ * What Explore lists after the spells on the level 3 Warlock: two class actions the curated list
+ * tags utility, then the universal actions tagged utility, social or movement.
+ */
+const ANYONE = ['Pact of the Blade: Conjure', 'Pact of the Blade: Bond', 'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];
 
 async function open(slug: Slug, view: View = 'combat') {
   const record = await seed(slug);
@@ -32,6 +36,9 @@ const played = (group: string) =>
   within(screen.getByRole('region', { name: group })).getAllByRole('article').map((a) => a.getAttribute('aria-label'));
 
 const state = () => useStore.getState();
+const sheetMissing = (): never => {
+  throw new Error('no character is open');
+};
 
 describe('moved', () => {
   it('puts the dragged key where the key it was dropped on is', () => {
@@ -147,7 +154,7 @@ describe('Edit list', () => {
     expect(played('Out of combat abilities')).toEqual([
       'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)', ...ANYONE,
     ]);
-    expect(state().edits.order.explore).toHaveLength(12);
+    expect(state().edits.order.explore).toHaveLength(14);
 
     show('combat');
     await screen.findByRole('region', { name: 'Action' });
@@ -259,7 +266,7 @@ describe('Edit list', () => {
 
   it('is reached from Explore even when no ability is listed there', async () => {
     await open('franny', 'explore');
-    for (const name of ['Beast Sense', 'Speak with Animals', ...ANYONE]) state().setEdit(ability(name).key, { inExplore: false });
+    for (const row of exploreAbilities(state().sheet ?? sheetMissing())) state().setEdit(row.key, { inExplore: false });
     await arrange();
     expect(screen.queryByRole('region')).toBeNull();
     await done();
```

Create `packages/rules/test/curated-features.test.ts`:

```ts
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
```

Apply this change to `packages/rules/test/curated.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -209,11 +209,13 @@ describe('tags on a built sheet', () => {
 
   it('tags an ability again when the player changes its roll', () => {
     const base = sheetOf('danger');
-    const wind = base.abilities.find((a) => a.name === 'Second Wind');
-    if (!wind) throw new Error('no Second Wind');
+    // A row of a subclass the curated list does not have, so nothing has tagged it.
+    const magic = base.abilities.find((a) => a.name === 'War Magic');
+    if (!magic) throw new Error('no War Magic');
+    expect(magic).toMatchObject({ tags: [], tagSource: 'none' });
     const roll: Roll = { kind: 'damage', damage: [{ dice: '2d6', type: 'Fire' }] };
-    const edited = applyEdits(base, { ...emptyEdits(), abilities: { [wind.key]: { roll } } });
-    expect(edited.abilities.find((a) => a.key === wind.key)).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
+    const edited = applyEdits(base, { ...emptyEdits(), abilities: { [magic.key]: { roll } } });
+    expect(edited.abilities.find((a) => a.key === magic.key)).toMatchObject({ tags: ['damage'], tagSource: 'roll' });
     const [twig] = sheetOf('franny').abilities.filter((a) => a.name === 'Twig Attack');
     const plain = applyEdits(sheetOf('franny'), { ...emptyEdits(), abilities: { [twig.key]: { roll: { kind: 'none' } } } });
     expect(plain.abilities.find((a) => a.key === twig.key)).toMatchObject({ tags: [], tagSource: 'none' });
```

Apply this change to `packages/rules/test/edits.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -351,7 +351,7 @@ describe('the editor\'s form', () => {
   it('describes an ability as it stands', () => {
     const sheet = sheetOf('danger');
     expect(editForm(sheet, named(sheet, 'Second Wind'))).toEqual({
-      timing: 'bonus', uses: { max: 3, reset: 'long' }, tags: [], roll: { kind: 'dice', dice: '1d10+9' },
+      timing: 'bonus', uses: { max: 3, reset: 'long' }, tags: ['healing'], roll: { kind: 'dice', dice: '1d10+9' },
       inCombat: true, inExplore: false, hidden: false,
     });
     expect(editForm(sheet, named(sheet, 'Dash')).uses).toBeNull();
```

Replace the whole of `packages/rules/test/views.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import { applyEdits, buildSheet, combatGroups, emptyEdits, exploreAbilities } from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));

describe('combatGroups', () => {
  it('groups by timing and keeps the sheet\'s order', () => {
    const groups = combatGroups(sheetOf('vlad'));
    expect(groups.action.slice(0, 4).map((a) => a.name)).toEqual([
      'Wurms Claw - Sword', 'Wurms Claw - Axe', 'Wurms Claw - Hammer', 'Unarmed Strike',
    ]);
    expect(groups.bonus.map((a) => a.name)).toEqual([
      'Hex', 'Misty Step', 'Misty Step', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
    ]);
    expect(groups.reaction.map((a) => a.name)).toEqual(['Hellish Rebuke', 'Hellish Rebuke']);
    expect(groups.free.map((a) => a.name)).toContain('Luck Points');
    expect(groups.other).toEqual([]);
  });

  it('keeps passive abilities apart from the ones that need no action', () => {
    const base = sheetOf('vlad');
    const hex = base.abilities.find((a) => a.name === 'Hex');
    if (!hex) throw new Error('no Hex');
    const before = combatGroups(base);
    const edits = { ...emptyEdits(), abilities: { [hex.key]: { timing: 'passive' as const } } };
    const after = combatGroups(applyEdits(base, edits));
    expect(after.passive.map((a) => a.name)).toEqual([...before.passive.map((a) => a.name), 'Hex']);
    expect(after.free).toEqual(before.free);
    expect(after.bonus.map((a) => a.name)).not.toContain('Hex');
  });

  it.each(SLUGS)('lists only free abilities under "No action needed" and only passive ones under "Always on": %s', (slug) => {
    const groups = combatGroups(sheetOf(slug));
    expect(groups.free.every((a) => a.timing === 'free')).toBe(true);
    expect(groups.passive.every((a) => a.timing === 'passive')).toBe(true);
  });

  it('puts abilities with unknown timing in other', () => {
    expect(combatGroups(sheetOf('franny')).other.map((a) => a.name)).toEqual(['Twig Attack', 'Twig Attack']);
  });

  it.each(SLUGS)('leaves out only the abilities that take a minute or more: %s', (slug) => {
    const sheet = sheetOf(slug);
    const { universal, ...groups } = combatGroups(sheet);
    const shown = Object.values(groups).reduce((n, list) => n + list.length, 0);
    expect(shown).toBe(sheet.abilities.filter((a) => a.timing !== 'long').length);
    expect(universal).toEqual(sheet.universal);
  });
});

describe('exploreAbilities', () => {
  /** The universal actions tagged utility, social or movement, which every character has. */
  const ANYONE = ['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];

  it('lists utility, social and movement abilities, rituals and long abilities', () => {
    expect(exploreAbilities(sheetOf('vlad')).map((a) => a.name)).toEqual([
      'Charm Person', 'Misty Step', 'Phantasmal Force', 'Misty Step', 'Magical Cunning',
      'Pact of the Blade: Conjure', 'Pact of the Blade: Bond', ...ANYONE,
    ]);
    expect(exploreAbilities(sheetOf('minkis')).map((a) => a.name)).toEqual([
      'Feather Fall', 'Find Familiar', 'Detect Magic', 'Identify', 'Mind Spike', 'Message', 'Mage Hand', 'Arcane Recovery',
      ...ANYONE,
    ]);
  });

  it('leaves out an untagged feature with a combat timing', () => {
    expect(exploreAbilities(sheetOf('danger')).map((a) => a.name)).not.toContain('Second Wind');
    expect(exploreAbilities(sheetOf('franny')).map((a) => a.name)).toEqual(['Beast Sense', 'Speak with Animals', ...ANYONE]);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/components/editor.test.tsx apps/web/src/views/ExploreView.test.tsx apps/web/src/views/editlist.test.tsx packages/rules/test/curated-features.test.ts packages/rules/test/curated.test.ts packages/rules/test/edits.test.ts packages/rules/test/views.test.ts
```

Expected: FAIL. `CURATED_FEATURES` is empty, so the first test finds no origins, the fixture tests find untagged rows, and the completeness test still passes (the list knows no class yet).

- [ ] **Step 3: Write the implementation**

Seven existing tests change. Second Wind now arrives tagged healing, so the tests that used "tag Second Wind as Healing" as their example edit tap Defence instead and expect both tags. The Explore lists gain the class actions the list tags utility: the two Pact of the Blade rows on the Warlock, and Arcane Recovery on the Wizard.

Apply this change to `packages/rules/src/curated-features.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,8 +1,327 @@
 import type { CuratedFeature } from './curated';
 
+type Entry = Omit<CuratedFeature, 'origin'>;
+
+/** Entries for one class or subclass. */
+const from = (origin: string, entries: Entry[]): CuratedFeature[] => entries.map((entry) => ({ origin, ...entry }));
+
+/**
+ * Features looked at and left untagged on purpose: the effect is already in the sheet's numbers,
+ * the feature only grants spells or choices that have rows of their own, or it is bookkeeping.
+ */
+const nothing = (...features: string[]): Entry[] => features.map((feature) => ({ feature, tags: [] }));
+
 /**
- * The curated list: what each class and subclass feature of SRD 5.2 is for, as tags. It holds
- * names and tags only (CC-BY-4.0 names; the attribution is in the README and on the About screen).
- * The entries are added in the next task.
+ * The curated list: what each class feature of SRD 5.2 is for, as tags, for the twelve classes
+ * and the one subclass the SRD has for each. It holds names and tags only, no rules text and no
+ * D&D Beyond ID (the names are from SRD 5.2, CC-BY-4.0; the attribution is in the README and on
+ * the About screen). A few names are D&D Beyond's own bookkeeping entries ("Core Fighter Traits",
+ * "Fighter Subclass"), listed so that a test can tell a feature left out on purpose from one
+ * forgotten.
+ *
+ * `timing` is where the feature's row lands when the player adds it to a view; without one it is
+ * passive. `rows` tags one of a feature's rows by words in that row's name.
  */
-export const CURATED_FEATURES: CuratedFeature[] = [];
+export const CURATED_FEATURES: CuratedFeature[] = [
+  ...from('Barbarian', [
+    { feature: 'Rage', tags: ['buff', 'defence'], timing: 'bonus' },
+    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
+    { feature: 'Danger Sense', tags: ['defence'] },
+    { feature: 'Reckless Attack', tags: ['damage'], timing: 'free' },
+    { feature: 'Primal Knowledge', tags: ['utility'] },
+    { feature: 'Feral Instinct', tags: ['buff'] },
+    { feature: 'Instinctive Pounce', tags: ['movement'], timing: 'free' },
+    { feature: 'Brutal Strike', tags: ['damage', 'control'], timing: 'free' },
+    { feature: 'Relentless Rage', tags: ['defence'], timing: 'free' },
+    { feature: 'Improved Brutal Strike', tags: ['damage', 'control'], timing: 'free' },
+    { feature: 'Persistent Rage', tags: ['buff'], timing: 'free' },
+    { feature: 'Indomitable Might', tags: ['utility'] },
+    ...nothing(
+      'Core Barbarian Traits', 'Unarmored Defense', 'Barbarian Subclass', 'Ability Score Improvement', 'Extra Attack',
+      'Fast Movement', 'Epic Boon', 'Primal Champion',
+    ),
+  ]),
+  ...from('Path of the Berserker', [
+    { feature: 'Frenzy', tags: ['damage'], timing: 'free' },
+    { feature: 'Mindless Rage', tags: ['defence'] },
+    { feature: 'Retaliation', tags: ['damage'], timing: 'reaction' },
+    { feature: 'Intimidating Presence', tags: ['debuff', 'control'], timing: 'bonus' },
+  ]),
+
+  ...from('Bard', [
+    { feature: 'Bardic Inspiration', tags: ['buff'], timing: 'bonus' },
+    { feature: 'Font of Inspiration', tags: ['utility'], timing: 'free' },
+    { feature: 'Countercharm', tags: ['defence'], timing: 'reaction' },
+    { feature: 'Superior Inspiration', tags: ['buff'] },
+    ...nothing(
+      'Core Bard Traits', 'Spellcasting', 'Expertise', 'Jack of All Trades', 'Bard Subclass', 'Ability Score Improvement',
+      'Magical Secrets', 'Epic Boon', 'Words of Creation',
+    ),
+  ]),
+  ...from('College of Lore', [
+    { feature: 'Cutting Words', tags: ['debuff'], timing: 'reaction' },
+    { feature: 'Peerless Skill', tags: ['utility', 'buff'], timing: 'free' },
+    ...nothing('Bonus Proficiencies', 'Magical Discoveries'),
+  ]),
+
+  ...from('Cleric', [
+    {
+      feature: 'Channel Divinity', tags: ['healing', 'damage'], timing: 'action',
+      rows: { 'Divine Spark': ['healing', 'damage'], 'Turn Undead': ['control'] },
+    },
+    { feature: 'Sear Undead', tags: ['damage'], timing: 'free' },
+    { feature: 'Blessed Strikes', tags: ['damage'], timing: 'free' },
+    { feature: 'Divine Intervention', tags: ['utility'], timing: 'action' },
+    { feature: 'Improved Blessed Strikes', tags: ['damage'], timing: 'free' },
+    { feature: 'Greater Divine Intervention', tags: ['utility'], timing: 'action' },
+    ...nothing('Core Cleric Traits', 'Spellcasting', 'Divine Order', 'Cleric Subclass', 'Ability Score Improvement', 'Epic Boon'),
+  ]),
+  ...from('Life Domain', [
+    { feature: 'Disciple of Life', tags: ['healing'] },
+    { feature: 'Preserve Life', tags: ['healing'], timing: 'action' },
+    { feature: 'Blessed Healer', tags: ['healing'] },
+    { feature: 'Supreme Healing', tags: ['healing'] },
+    ...nothing('Life Domain Spells'),
+  ]),
+
+  ...from('Druid', [
+    { feature: 'Wild Shape', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Wild Companion', tags: ['utility'], timing: 'action' },
+    { feature: 'Wild Resurgence', tags: ['utility'], timing: 'free' },
+    { feature: 'Elemental Fury', tags: ['damage'], timing: 'free' },
+    { feature: 'Improved Elemental Fury', tags: ['damage'], timing: 'free' },
+    { feature: 'Beast Spells', tags: ['utility'] },
+    { feature: 'Archdruid', tags: ['utility'], timing: 'free' },
+    ...nothing(
+      'Core Druid Traits', 'Spellcasting', 'Druidic', 'Primal Order', 'Druid Subclass', 'Ability Score Improvement', 'Epic Boon',
+    ),
+  ]),
+  ...from('Circle of the Land', [
+    { feature: 'Land\'s Aid', tags: ['healing', 'damage'], timing: 'action' },
+    { feature: 'Natural Recovery', tags: ['utility'], timing: 'free' },
+    { feature: 'Nature\'s Ward', tags: ['defence'] },
+    { feature: 'Nature\'s Sanctuary', tags: ['defence', 'buff'], timing: 'action' },
+    ...nothing('Circle of the Land Spells'),
+  ]),
+
+  ...from('Fighter', [
+    { feature: 'Second Wind', tags: ['healing'], timing: 'bonus' },
+    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
+    { feature: 'Action Surge', tags: ['damage'], timing: 'free' },
+    { feature: 'Tactical Mind', tags: ['utility'], timing: 'free' },
+    { feature: 'Tactical Shift', tags: ['movement'], timing: 'free' },
+    { feature: 'Indomitable', tags: ['defence'], timing: 'free' },
+    {
+      feature: 'Tactical Master', tags: ['control', 'debuff'], timing: 'free',
+      rows: { Push: ['control'], Sap: ['debuff'], Slow: ['control'] },
+    },
+    { feature: 'Studied Attacks', tags: ['damage'] },
+    ...nothing(
+      'Core Fighter Traits', 'Fighting Style', 'Fighter Subclass', 'Ability Score Improvement', 'Extra Attack',
+      'Two Extra Attacks', 'Three Extra Attacks', 'Epic Boon',
+    ),
+  ]),
+  ...from('Champion', [
+    { feature: 'Improved Critical', tags: ['damage'] },
+    { feature: 'Remarkable Athlete', tags: ['movement'] },
+    { feature: 'Heroic Warrior', tags: ['buff'], timing: 'free' },
+    { feature: 'Superior Critical', tags: ['damage'] },
+    { feature: 'Survivor', tags: ['defence', 'healing'] },
+    ...nothing('Additional Fighting Style'),
+  ]),
+
+  ...from('Monk', [
+    { feature: 'Martial Arts', tags: ['damage'], timing: 'bonus' },
+    {
+      feature: 'Monk\'s Focus', tags: ['damage', 'defence', 'movement'], timing: 'bonus',
+      rows: { 'Flurry of Blows': ['damage'], 'Patient Defense': ['defence'], 'Step of the Wind': ['movement'] },
+    },
+    { feature: 'Uncanny Metabolism', tags: ['healing'], timing: 'free' },
+    { feature: 'Deflect Attacks', tags: ['defence'], timing: 'reaction' },
+    { feature: 'Slow Fall', tags: ['defence'], timing: 'reaction' },
+    { feature: 'Stunning Strike', tags: ['control'], timing: 'free' },
+    { feature: 'Empowered Strikes', tags: ['damage'] },
+    { feature: 'Evasion', tags: ['defence'] },
+    { feature: 'Acrobatic Movement', tags: ['movement'] },
+    { feature: 'Heightened Focus', tags: ['damage', 'defence', 'movement'] },
+    { feature: 'Self-Restoration', tags: ['defence'], timing: 'free' },
+    { feature: 'Deflect Energy', tags: ['defence'] },
+    { feature: 'Disciplined Survivor', tags: ['defence'], timing: 'free' },
+    { feature: 'Perfect Focus', tags: ['utility'], timing: 'free' },
+    { feature: 'Superior Defense', tags: ['defence'], timing: 'free' },
+    ...nothing(
+      'Core Monk Traits', 'Unarmored Defense', 'Unarmored Movement', 'Monk Subclass', 'Ability Score Improvement',
+      'Extra Attack', 'Epic Boon', 'Body and Mind',
+    ),
+  ]),
+  ...from('Warrior of the Open Hand', [
+    { feature: 'Open Hand Technique', tags: ['control', 'debuff'], timing: 'free' },
+    { feature: 'Wholeness of Body', tags: ['healing'], timing: 'bonus' },
+    { feature: 'Fleet Step', tags: ['movement'], timing: 'free' },
+    { feature: 'Quivering Palm', tags: ['damage'], timing: 'free' },
+  ]),
+
+  ...from('Paladin', [
+    { feature: 'Lay On Hands', tags: ['healing'], timing: 'bonus' },
+    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
+    { feature: 'Paladin\'s Smite', tags: ['damage'], timing: 'bonus' },
+    { feature: 'Channel Divinity', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Faithful Steed', tags: ['movement', 'utility'], timing: 'action' },
+    { feature: 'Aura of Protection', tags: ['defence', 'buff'] },
+    { feature: 'Abjure Foes', tags: ['control', 'debuff'], timing: 'action' },
+    { feature: 'Aura of Courage', tags: ['defence', 'buff'] },
+    { feature: 'Radiant Strikes', tags: ['damage'] },
+    { feature: 'Restoring Touch', tags: ['healing'], timing: 'free' },
+    { feature: 'Aura Expansion', tags: ['buff'] },
+    ...nothing(
+      'Core Paladin Traits', 'Spellcasting', 'Fighting Style', 'Paladin Subclass', 'Ability Score Improvement',
+      'Extra Attack', 'Epic Boon',
+    ),
+  ]),
+  ...from('Oath of Devotion', [
+    { feature: 'Sacred Weapon', tags: ['buff'], timing: 'free' },
+    { feature: 'Aura of Devotion', tags: ['defence', 'buff'] },
+    { feature: 'Smite of Protection', tags: ['defence', 'buff'] },
+    { feature: 'Holy Nimbus', tags: ['damage', 'defence'], timing: 'bonus' },
+    ...nothing('Oath of Devotion Spells'),
+  ]),
+
+  ...from('Ranger', [
+    { feature: 'Favored Enemy', tags: ['damage'], timing: 'bonus' },
+    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
+    { feature: 'Roving', tags: ['movement'] },
+    { feature: 'Tireless', tags: ['defence'], timing: 'action' },
+    { feature: 'Relentless Hunter', tags: ['damage'] },
+    { feature: 'Nature\'s Veil', tags: ['defence'], timing: 'bonus' },
+    { feature: 'Precise Hunter', tags: ['damage'] },
+    { feature: 'Feral Senses', tags: ['utility'] },
+    { feature: 'Foe Slayer', tags: ['damage'] },
+    ...nothing(
+      'Core Ranger Traits', 'Spellcasting', 'Deft Explorer', 'Fighting Style', 'Ranger Subclass',
+      'Ability Score Improvement', 'Extra Attack', 'Expertise', 'Epic Boon',
+    ),
+  ]),
+  ...from('Hunter', [
+    { feature: 'Hunter\'s Lore', tags: ['utility'] },
+    { feature: 'Hunter\'s Prey', tags: ['damage'], timing: 'free' },
+    { feature: 'Defensive Tactics', tags: ['defence'] },
+    { feature: 'Superior Hunter\'s Prey', tags: ['damage'], timing: 'free' },
+    { feature: 'Superior Hunter\'s Defense', tags: ['defence'], timing: 'reaction' },
+  ]),
+
+  ...from('Rogue', [
+    { feature: 'Sneak Attack', tags: ['damage'], timing: 'free' },
+    { feature: 'Weapon Mastery', tags: ['damage', 'control'] },
+    { feature: 'Cunning Action', tags: ['movement', 'defence'], timing: 'bonus' },
+    { feature: 'Steady Aim', tags: ['buff'], timing: 'bonus' },
+    { feature: 'Cunning Strike', tags: ['control', 'debuff'], timing: 'free' },
+    { feature: 'Uncanny Dodge', tags: ['defence'], timing: 'reaction' },
+    { feature: 'Evasion', tags: ['defence'] },
+    { feature: 'Reliable Talent', tags: ['utility'] },
+    { feature: 'Improved Cunning Strike', tags: ['control', 'debuff'], timing: 'free' },
+    { feature: 'Devious Strikes', tags: ['control', 'debuff'], timing: 'free' },
+    { feature: 'Elusive', tags: ['defence'] },
+    { feature: 'Stroke of Luck', tags: ['buff'], timing: 'free' },
+    ...nothing(
+      'Core Rogue Traits', 'Expertise', 'Thieves\' Cant', 'Rogue Subclass', 'Ability Score Improvement', 'Slippery Mind',
+      'Epic Boon',
+    ),
+  ]),
+  ...from('Thief', [
+    { feature: 'Fast Hands', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Second-Story Work', tags: ['movement'] },
+    { feature: 'Supreme Sneak', tags: ['defence'], timing: 'free' },
+    { feature: 'Use Magic Device', tags: ['utility'] },
+    { feature: 'Thief\'s Reflexes', tags: ['buff'] },
+  ]),
+
+  ...from('Sorcerer', [
+    { feature: 'Innate Sorcery', tags: ['buff'], timing: 'bonus' },
+    { feature: 'Font of Magic', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Sorcerous Restoration', tags: ['utility'] },
+    { feature: 'Sorcery Incarnate', tags: ['buff'], timing: 'free' },
+    { feature: 'Arcane Apotheosis', tags: ['buff'] },
+    // The Metamagic options. Each is chosen under Metamagic and has a row of its own.
+    { feature: 'Careful Spell', tags: ['buff'], timing: 'free' },
+    { feature: 'Distant Spell', tags: ['utility'], timing: 'free' },
+    { feature: 'Empowered Spell', tags: ['damage'], timing: 'free' },
+    { feature: 'Extended Spell', tags: ['buff'], timing: 'free' },
+    { feature: 'Heightened Spell', tags: ['debuff'], timing: 'free' },
+    { feature: 'Quickened Spell', tags: ['utility'], timing: 'free' },
+    { feature: 'Seeking Spell', tags: ['damage'], timing: 'free' },
+    { feature: 'Subtle Spell', tags: ['utility', 'social'], timing: 'free' },
+    { feature: 'Transmuted Spell', tags: ['damage'], timing: 'free' },
+    { feature: 'Twinned Spell', tags: ['buff'], timing: 'free' },
+    ...nothing(
+      'Core Sorcerer Traits', 'Spellcasting', 'Metamagic', 'Metamagic Options', 'Sorcerer Subclass',
+      'Ability Score Improvement', 'Epic Boon',
+    ),
+  ]),
+  ...from('Draconic Sorcery', [
+    { feature: 'Elemental Affinity', tags: ['damage', 'defence'] },
+    { feature: 'Dragon Wings', tags: ['movement'], timing: 'bonus' },
+    { feature: 'Dragon Companion', tags: ['utility'], timing: 'action' },
+    ...nothing('Draconic Resilience', 'Draconic Spells'),
+  ]),
+
+  ...from('Warlock', [
+    { feature: 'Magical Cunning', tags: ['utility'], timing: 'long' },
+    { feature: 'Contact Patron', tags: ['utility'], timing: 'long' },
+    { feature: 'Eldritch Master', tags: ['utility'], timing: 'long' },
+    // The Eldritch Invocations. Each is chosen under Eldritch Invocations.
+    { feature: 'Agonizing Blast', tags: ['damage'] },
+    { feature: 'Armor of Shadows', tags: ['defence'], timing: 'action' },
+    { feature: 'Ascendant Step', tags: ['movement'], timing: 'action' },
+    { feature: 'Devil\'s Sight', tags: ['utility'] },
+    { feature: 'Devouring Blade', tags: ['damage'] },
+    { feature: 'Eldritch Mind', tags: ['defence'] },
+    { feature: 'Eldritch Smite', tags: ['damage', 'control'], timing: 'free' },
+    { feature: 'Eldritch Spear', tags: ['damage'] },
+    { feature: 'Fiendish Vigor', tags: ['defence'], timing: 'action' },
+    { feature: 'Gaze of Two Minds', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Gift of the Depths', tags: ['movement', 'utility'] },
+    { feature: 'Gift of the Protectors', tags: ['defence'] },
+    { feature: 'Investment of the Chain Master', tags: ['buff'] },
+    { feature: 'Lifedrinker', tags: ['damage', 'healing'], timing: 'free' },
+    { feature: 'Mask of Many Faces', tags: ['social', 'utility'], timing: 'action' },
+    { feature: 'Master of Myriad Forms', tags: ['social', 'utility'], timing: 'action' },
+    { feature: 'Misty Visions', tags: ['utility', 'control'], timing: 'action' },
+    { feature: 'One with Shadows', tags: ['defence'], timing: 'action' },
+    { feature: 'Otherworldly Leap', tags: ['movement'], timing: 'action' },
+    { feature: 'Pact of the Blade', tags: ['utility'], timing: 'bonus' },
+    { feature: 'Pact of the Chain', tags: ['utility'], timing: 'action' },
+    { feature: 'Pact of the Tome', tags: ['utility'], timing: 'long' },
+    { feature: 'Repelling Blast', tags: ['control'], timing: 'free' },
+    { feature: 'Thirsting Blade', tags: ['damage'] },
+    { feature: 'Visions of Distant Realms', tags: ['utility'], timing: 'action' },
+    { feature: 'Whispers of the Grave', tags: ['utility', 'social'], timing: 'action' },
+    { feature: 'Witch Sight', tags: ['utility'] },
+    ...nothing(
+      'Core Warlock Traits', 'Eldritch Invocations', 'Eldritch Invocation Options', 'Pact Magic', 'Warlock Subclass',
+      'Ability Score Improvement', 'Mystic Arcanum', 'Lessons of the First Ones', 'Epic Boon',
+    ),
+  ]),
+  ...from('Fiend Patron', [
+    { feature: 'Dark One\'s Blessing', tags: ['defence'] },
+    { feature: 'Dark One\'s Own Luck', tags: ['buff'], timing: 'free' },
+    { feature: 'Fiendish Resilience', tags: ['defence'] },
+    { feature: 'Hurl Through Hell', tags: ['damage', 'control'], timing: 'free' },
+    ...nothing('Fiend Spells'),
+  ]),
+
+  ...from('Wizard', [
+    { feature: 'Ritual Adept', tags: ['utility'] },
+    { feature: 'Arcane Recovery', tags: ['utility'], timing: 'long' },
+    { feature: 'Memorize Spell', tags: ['utility'], timing: 'long' },
+    { feature: 'Spell Mastery', tags: ['utility'] },
+    { feature: 'Signature Spells', tags: ['utility'] },
+    ...nothing('Core Wizard Traits', 'Spellcasting', 'Scholar', 'Wizard Subclass', 'Ability Score Improvement', 'Epic Boon'),
+  ]),
+  ...from('Evoker', [
+    { feature: 'Potent Cantrip', tags: ['damage'] },
+    { feature: 'Sculpt Spells', tags: ['buff'], timing: 'free' },
+    { feature: 'Empowered Evocation', tags: ['damage'] },
+    { feature: 'Overchannel', tags: ['damage'], timing: 'free' },
+    ...nothing('Evocation Savant'),
+  ]),
+];
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1386 tests in 53 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "The curated list: the twelve SRD classes and one subclass each" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 3: A score for every row, and the suggested order within a group

Now that rows have tags, they can be put in a useful order (spec sections 9.1 and 9.2). Every row in Combat and Explore gets a score for the view it is in, and within a group the rows the player has not positioned follow by score. The rows the player positioned by hand still come first and nothing moves them.

```
score = tagWeight(view, chips)   // the best of the ability's tags, after the chips
      + diceBonus                // below 1: among equals, bigger damage dice first
```

Part C adds a third term for usage. Nothing in this task reads play state, so the order cannot change when an ability is used, when a turn starts or on a rest. It changes only when the sheet changes (an edit) or a chip is toggled.

Every number is in one new file, `packages/rules/src/settings.ts`. No other file may hold a weight, a bonus or a cap.

The chips' effect on the score is built here, as a parameter of the rules. The chips themselves reach the screen in Tasks 5 and 6; until then every caller passes none.

**Files:**
- Modify (test): `apps/web/src/views/CombatView.test.tsx`
- Modify (test): `apps/web/src/views/ExploreView.test.tsx`
- Modify (test): `apps/web/src/views/editlist.test.tsx`
- Modify: `packages/model/src/index.ts`
- Modify: `packages/rules/src/edits.ts`
- Modify: `packages/rules/src/index.ts`
- Modify: `packages/rules/src/order.ts`
- Create: `packages/rules/src/score.ts`
- Create: `packages/rules/src/settings.ts`
- Modify: `packages/rules/src/views.ts`
- Create (test): `packages/rules/test/score.test.ts`
- Modify (test): `packages/rules/test/views.test.ts`

**Interfaces:**
- Consumes:
  - Tags on every ability, from Tasks 1 and 2.
  - `sortByOrder`, `withGroupOrder` in `packages/rules/src/order.ts` and `viewsOf` in `edits.ts` (milestone 3).
- Produces:
  - `CHIPS = ['ally-hurt', 'in-trouble', 'many-enemies'] as const` and `type Chip` in `@cw/model`.
  - `packages/rules/src/settings.ts`: `SUGGEST` (`tagWeight`, `chipBonus`, `diceDivisor`, `diceCap`, `chips`) and `interface ChipRule { tags: Tag[]; areaOnly: boolean }`.
  - `packages/rules/src/score.ts`:
    - `interface Ranking { chips: Chip[] }` and `NO_RANKING`. Part C adds fields to `Ranking`; pass the whole object on, never just the chips.
    - `diceAverage(dice: string): number`, `diceBonus(roll: Roll): number`.
    - `chipRaises(chip: Chip, ability: Pick<Ability, 'tags' | 'area'>): boolean`.
    - `tagWeight(ability: Pick<Ability, 'tags' | 'area'>, view: ViewName, chips?: Chip[]): number`.
    - `score(ability: Ability, view: ViewName, ranking?: Ranking): number`.
  - `packages/rules/src/order.ts`:
    - `suggestedOrder<T extends { key: string }>(list: T[], order: string[], scoreOf: (item: T) => number): T[]`.
    - `isArranged(order: string[], groupKeys: string[]): boolean`.
    - `withoutGroupOrder(order: string[], groupKeys: string[]): string[]`.
  - `packages/rules/src/views.ts`:
    - `combatGroups(sheet: Sheet, ranking?: Ranking): CombatGroups`, every group in suggested order.
    - `exploreAbilities(sheet: Sheet): Ability[]`, in suggested order. The chips belong to Combat and are not a parameter here.
    - `combatRows(groups: CombatGroups): Ability[]`, every row group after group.
    - `usefulChips(sheet: Sheet): Chip[]`, the chips with at least one row in Combat to raise.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/views/CombatView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -23,7 +23,7 @@ describe('Combat view', () => {
     await openCombat('vlad');
     const names = (group: string) =>
       within(screen.getByRole('region', { name: group })).getAllByRole('article').map((a) => a.getAttribute('aria-label'));
-    expect(names('Action').slice(0, 4)).toEqual(['Wurms Claw - Sword', 'Wurms Claw - Axe', 'Wurms Claw - Hammer', 'Unarmed Strike']);
+    expect(names('Action').slice(0, 4)).toEqual(['Phantasmal Force', 'Wurms Claw - Sword', 'Wurms Claw - Axe', 'Wurms Claw - Hammer']);
     expect(names('Bonus Action')).toEqual([
       'Hex', 'Misty Step (pact slot)', 'Misty Step (free cast)', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
     ]);
```

Apply this change to `apps/web/src/views/ExploreView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -57,7 +57,7 @@ describe('Explore view', () => {
   it('lists out of combat abilities and has no turn tracker', async () => {
     await openExplore('vlad');
     expect(labels('Out of combat abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning',
+      'Phantasmal Force', 'Charm Person', 'Misty Step (pact slot)', 'Misty Step (free cast)', 'Magical Cunning',
       'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
       'Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize',
     ]);
```

Apply this change to `apps/web/src/views/editlist.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -114,7 +114,7 @@ describe('Edit list', () => {
     expect(played('Bonus Action')).toEqual([
       'Misty Step (free cast)', 'Misty Step (pact slot)', 'Hex', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
     ]);
-    expect(played('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Wurms Claw - Axe']);
+    expect(played('Action').slice(0, 2)).toEqual(['Phantasmal Force', 'Wurms Claw - Sword']);
   });
 
   it('disables moving the first row up and the last row down', async () => {
@@ -131,16 +131,16 @@ describe('Edit list', () => {
 
   it('keeps an order for each view: arranging Combat leaves Explore alone, and the other way round', async () => {
     const { show } = await open('vlad');
-    expect(played('Action').filter((n) => n === 'Charm Person' || n === 'Phantasmal Force')).toEqual(['Charm Person', 'Phantasmal Force']);
+    expect(played('Action').slice(0, 2)).toEqual(['Phantasmal Force', 'Wurms Claw - Sword']);
     await arrange();
-    await tap('Move Phantasmal Force up');
+    await tap('Move Phantasmal Force down');
     await done();
-    expect(played('Action').filter((n) => n === 'Charm Person' || n === 'Phantasmal Force')).toEqual(['Phantasmal Force', 'Charm Person']);
+    expect(played('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Phantasmal Force']);
 
     show('explore');
     await screen.findByRole('region', { name: 'Out of combat abilities' });
     expect(played('Out of combat abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Phantasmal Force', 'Misty Step (free cast)', 'Magical Cunning', ...ANYONE,
+      'Phantasmal Force', 'Charm Person', 'Misty Step (pact slot)', 'Misty Step (free cast)', 'Magical Cunning', ...ANYONE,
     ]);
     await arrange();
     expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Abilities']);
@@ -148,17 +148,17 @@ describe('Edit list', () => {
     await tap('Move Magical Cunning up');
     await tap('Move Magical Cunning up');
     expect(arranged('Abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)', ...ANYONE,
+      'Phantasmal Force', 'Charm Person', 'Magical Cunning', 'Misty Step (pact slot)', 'Misty Step (free cast)', ...ANYONE,
     ]);
     await done();
     expect(played('Out of combat abilities')).toEqual([
-      'Charm Person', 'Misty Step (pact slot)', 'Magical Cunning', 'Phantasmal Force', 'Misty Step (free cast)', ...ANYONE,
+      'Phantasmal Force', 'Charm Person', 'Magical Cunning', 'Misty Step (pact slot)', 'Misty Step (free cast)', ...ANYONE,
     ]);
     expect(state().edits.order.explore).toHaveLength(14);
 
     show('combat');
     await screen.findByRole('region', { name: 'Action' });
-    expect(played('Action').filter((n) => n === 'Charm Person' || n === 'Phantasmal Force')).toEqual(['Phantasmal Force', 'Charm Person']);
+    expect(played('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Phantasmal Force']);
     expect(played('Bonus Action')[0]).toBe('Hex');
   });
 
@@ -233,14 +233,14 @@ describe('Edit list', () => {
   it('arranges and hides the universal actions like any other row', async () => {
     await open('vlad');
     await arrange();
-    expect(arranged('Anyone can do this').slice(0, 3)).toEqual(['Attack', 'Dash', 'Disengage']);
-    await tap('Move Dash up');
+    expect(arranged('Anyone can do this').slice(0, 3)).toEqual(['Attack', 'Help', 'Disengage']);
+    await tap('Move Help up');
     await tap('Hide Disengage');
-    expect(arranged('Anyone can do this').slice(0, 3)).toEqual(['Dash', 'Attack', 'Dodge']);
+    expect(arranged('Anyone can do this').slice(0, 3)).toEqual(['Help', 'Attack', 'Dodge']);
     await done();
     const universal = screen.getByText('Anyone can do this').closest('details');
     if (!universal) throw new Error('no universal group');
-    expect(within(universal).getAllByRole('article').map((a) => a.getAttribute('aria-label')).slice(0, 3)).toEqual(['Dash', 'Attack', 'Dodge']);
+    expect(within(universal).getAllByRole('article').map((a) => a.getAttribute('aria-label')).slice(0, 3)).toEqual(['Help', 'Attack', 'Dodge']);
   });
 
   it('opens the editor from a row, and shows the change in the list', async () => {
@@ -299,7 +299,7 @@ describe('dragging with the keyboard', () => {
     await userEvent.keyboard('[ArrowDown]');
     await userEvent.keyboard('[Space]');
     expect(arranged('Bonus Action').slice(0, 3)).toEqual(['Misty Step (pact slot)', 'Misty Step (free cast)', 'Hex']);
-    expect(arranged('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Wurms Claw - Axe']);
+    expect(arranged('Action').slice(0, 2)).toEqual(['Phantasmal Force', 'Wurms Claw - Sword']);
     await done();
     expect(played('Bonus Action').slice(0, 3)).toEqual(['Misty Step (pact slot)', 'Misty Step (free cast)', 'Hex']);
   });
```

Create `packages/rules/test/score.test.ts`:

```ts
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
```

Replace the whole of `packages/rules/test/views.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { convertCharacter } from '@cw/ddb-import';
import { applyEdits, buildSheet, combatGroups, emptyEdits, exploreAbilities } from '../src/index';
import { SLUGS, loadRaw } from '../../../test-utils/fixtures';

const sheetOf = (slug: (typeof SLUGS)[number]) => buildSheet(convertCharacter(loadRaw(slug)));

describe('combatGroups', () => {
  it('groups by timing', () => {
    const groups = combatGroups(sheetOf('vlad'));
    expect(groups.action.slice(0, 4).map((a) => a.name)).toEqual([
      'Phantasmal Force', 'Wurms Claw - Sword', 'Wurms Claw - Axe', 'Wurms Claw - Hammer',
    ]);
    expect(groups.bonus.map((a) => a.name)).toEqual([
      'Hex', 'Misty Step', 'Misty Step', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond',
    ]);
    expect(groups.reaction.map((a) => a.name)).toEqual(['Hellish Rebuke', 'Hellish Rebuke']);
    expect(groups.free.map((a) => a.name)).toContain('Luck Points');
    expect(groups.other).toEqual([]);
  });

  it('keeps passive abilities apart from the ones that need no action', () => {
    const base = sheetOf('vlad');
    const hex = base.abilities.find((a) => a.name === 'Hex');
    if (!hex) throw new Error('no Hex');
    const before = combatGroups(base);
    const edits = { ...emptyEdits(), abilities: { [hex.key]: { timing: 'passive' as const } } };
    const after = combatGroups(applyEdits(base, edits));
    expect(after.passive.map((a) => a.name)).toEqual([...before.passive.map((a) => a.name), 'Hex']);
    expect(after.free).toEqual(before.free);
    expect(after.bonus.map((a) => a.name)).not.toContain('Hex');
  });

  it.each(SLUGS)('lists only free abilities under "No action needed" and only passive ones under "Always on": %s', (slug) => {
    const groups = combatGroups(sheetOf(slug));
    expect(groups.free.every((a) => a.timing === 'free')).toBe(true);
    expect(groups.passive.every((a) => a.timing === 'passive')).toBe(true);
  });

  it('puts abilities with unknown timing in other', () => {
    expect(combatGroups(sheetOf('franny')).other.map((a) => a.name)).toEqual(['Twig Attack', 'Twig Attack']);
  });

  it.each(SLUGS)('leaves out only the abilities that take a minute or more: %s', (slug) => {
    const sheet = sheetOf(slug);
    const { universal, ...groups } = combatGroups(sheet);
    const shown = Object.values(groups).reduce((n, list) => n + list.length, 0);
    expect(shown).toBe(sheet.abilities.filter((a) => a.timing !== 'long').length);
    const byKey = (a: { key: string }, b: { key: string }) => a.key.localeCompare(b.key);
    expect([...universal].sort(byKey)).toEqual([...sheet.universal].sort(byKey));
  });
});

describe('exploreAbilities', () => {
  /** The universal actions tagged utility, social or movement, which every character has. */
  const ANYONE = ['Dash', 'Disengage', 'Hide', 'Influence', 'Search', 'Study', 'Utilize'];

  it('lists utility, social and movement abilities, rituals and long abilities', () => {
    expect(exploreAbilities(sheetOf('vlad')).map((a) => a.name)).toEqual([
      'Phantasmal Force', 'Charm Person', 'Misty Step', 'Misty Step', 'Magical Cunning',
      'Pact of the Blade: Conjure', 'Pact of the Blade: Bond', ...ANYONE,
    ]);
    expect(exploreAbilities(sheetOf('minkis')).map((a) => a.name)).toEqual([
      'Mind Spike', 'Feather Fall', 'Find Familiar', 'Detect Magic', 'Identify', 'Message', 'Mage Hand', 'Arcane Recovery',
      ...ANYONE,
    ]);
  });

  it('leaves out an untagged feature with a combat timing', () => {
    expect(exploreAbilities(sheetOf('danger')).map((a) => a.name)).not.toContain('Second Wind');
    expect(exploreAbilities(sheetOf('franny')).map((a) => a.name)).toEqual(['Beast Sense', 'Speak with Animals', ...ANYONE]);
  });
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/views/CombatView.test.tsx apps/web/src/views/ExploreView.test.tsx apps/web/src/views/editlist.test.tsx packages/rules/test/score.test.ts packages/rules/test/views.test.ts
```

Expected: FAIL. `../src/index` does not export `SUGGEST`, `score`, `suggestedOrder` and the rest yet. The older tests fail because rows are still in sheet order.

- [ ] **Step 3: Write the implementation**

- **The best tag, not the sum.** `tagWeight` takes the highest weight among the ability's tags, so an ability with four weak tags does not outrank one with a single strong tag.
- **The dice only break ties.** `diceBonus` is capped below 1 and every tag weight is a whole number, so the dice never lift an ability past one with a better tag. A test holds the cap below 1.
- **Equal scores keep sheet order.** `suggestedOrder` sorts on the score and then on the row's position in the list it was given.
- **Strength, not cost.** A spell that costs a slot can come before a cantrip, because its dice are bigger. The spec accepts this for the first version.
- **"Lots of enemies" raises only an area ability,** and only its damage, debuff and control tags. An area spell that is only utility (Detect Magic) is not raised.

Sixteen existing tests change, all because rows are no longer in sheet order. On the Warlock fixture the Action group now starts with Phantasmal Force, not the first weapon, and the universal actions start Attack, Help, Disengage.

Apply this change to `packages/model/src/index.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -280,6 +280,13 @@ export interface PlayState {
 /** The two views. Each keeps its own order of abilities. */
 export type ViewName = 'combat' | 'explore';
 
+/**
+ * The situation chips of the Combat view: toggles that say what is going on in the fight.
+ * 'ally-hurt' is "Ally is hurt", 'in-trouble' is "I'm in trouble" and 'many-enemies' is "Lots of enemies".
+ */
+export const CHIPS = ['ally-hurt', 'in-trouble', 'many-enemies'] as const;
+export type Chip = (typeof CHIPS)[number];
+
 /** A list the player can put in order: the two views, and the Features page. */
 export type OrderName = ViewName | 'features';
 
```

Apply this change to `packages/rules/src/edits.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -6,7 +6,7 @@ import { withRollTags } from './curated';
 import { arrangeFeatures, featureAbility, isFeatureKey } from './features';
 import type { Sheet } from './sheet';
 
-export { sortByOrder, withGroupOrder } from './order';
+export { isArranged, sortByOrder, suggestedOrder, withGroupOrder, withoutGroupOrder } from './order';
 
 export const emptyEdits = (): CharacterEdits => ({ abilities: {}, custom: [], order: { combat: [], explore: [], features: [] } });
 
```

Replace the whole of `packages/rules/src/index.ts` with:

```ts
export * from './core';
export * from './checks';
export * from './defence';
export * from './attacks';
export * from './spellcasting';
export * from './resources';
export * from './tags';
export * from './curated';
export { CURATED_FEATURES } from './curated-features';
export * from './abilities';
export * from './text';
export * from './notes';
export * from './universal';
export * from './features';
export * from './sheet';
export * from './play';
export * from './normalise';
export * from './edits';
export * from './settings';
export * from './score';
export * from './views';
```

Replace the whole of `packages/rules/src/order.ts` with:

```ts
/** `list` with the rows named in `order` first, in that order; the rest keep their places. */
export function sortByOrder<T extends { key: string }>(list: T[], order: string[]): T[] {
  const rank = new Map(order.map((key, index) => [key, index]));
  const placed = list.filter((a) => rank.has(a.key)).sort((a, b) => (rank.get(a.key) ?? 0) - (rank.get(b.key) ?? 0));
  return [...placed, ...list.filter((a) => !rank.has(a.key))];
}

/**
 * `list` in the order a view shows it (spec section 9.2): the rows the player positioned by hand
 * first, in that order, then the rest by score, highest first. Rows with equal scores keep the
 * order they have in `list`. Nothing but the player moves a row that is named in `order`.
 */
export function suggestedOrder<T extends { key: string }>(list: T[], order: string[], scoreOf: (item: T) => number): T[] {
  const placed = new Set(order);
  const rest = list
    .filter((item) => !placed.has(item.key))
    .map((item, index) => ({ item, index, score: scoreOf(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
  return [...sortByOrder(list.filter((item) => placed.has(item.key)), order), ...rest];
}

/**
 * A list's order after the player arranged one group. Only the order within a group matters, so
 * the group's keys are taken out of the list and put back, in their new order, at the end.
 */
export function withGroupOrder(order: string[], groupKeys: string[]): string[] {
  const moved = new Set(groupKeys);
  return [...order.filter((key) => !moved.has(key)), ...groupKeys];
}

/** True when the player has positioned at least one of a group's rows by hand. */
export function isArranged(order: string[], groupKeys: string[]): boolean {
  const placed = new Set(order);
  return groupKeys.some((key) => placed.has(key));
}

/** A list's order after the player gave one group back to the suggested order: its keys are forgotten. */
export function withoutGroupOrder(order: string[], groupKeys: string[]): string[] {
  const dropped = new Set(groupKeys);
  return order.filter((key) => !dropped.has(key));
}
```

Create `packages/rules/src/score.ts`:

```ts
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
```

Create `packages/rules/src/settings.ts`:

```ts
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
```

Replace the whole of `packages/rules/src/views.ts` with:

```ts
import { CHIPS, type Ability, type Chip } from '@cw/model';
import { suggestedOrder, viewsOf } from './edits';
import { NO_RANKING, chipRaises, score, type Ranking } from './score';
import type { Sheet } from './sheet';

export interface CombatGroups {
  action: Ability[];
  bonus: Ability[];
  reaction: Ability[];
  /** "No action needed": timing free. */
  free: Ability[];
  /** "Always on": timing passive. Reminders, kept apart from what the player chooses to do. */
  passive: Ability[];
  /** Timing the import could not tell, and abilities the player put in Combat that have no group there. */
  other: Ability[];
  /** "Anyone can do this": the universal actions. */
  universal: Ability[];
}

export type CombatGroupName = keyof CombatGroups;

/** Every row of the Combat view, group after group. */
export const combatRows = (groups: CombatGroups): Ability[] =>
  (Object.keys(groups) as CombatGroupName[]).flatMap((name) => groups[name]);

/** The abilities Combat lists, each in the group for its timing, in sheet order. */
function listedInCombat(sheet: Sheet): CombatGroups {
  const groups: CombatGroups = { action: [], bonus: [], reaction: [], free: [], passive: [], other: [], universal: [] };
  for (const a of sheet.abilities) {
    if (!viewsOf(sheet, a).combat) continue;
    if (a.timing === 'action' || a.timing === 'bonus' || a.timing === 'reaction') groups[a.timing].push(a);
    else if (a.timing === 'free' || a.timing === 'passive') groups[a.timing].push(a);
    else groups.other.push(a);
  }
  groups.universal = sheet.universal.filter((a) => viewsOf(sheet, a).combat);
  return groups;
}

/**
 * The Combat view's groups. An ability is listed unless it takes a minute or more, or the player
 * has chosen otherwise. Within a group the rows the player positioned come first and the rest
 * follow by score (spec section 9.2); a chip that is on raises what it is for.
 */
export function combatGroups(sheet: Sheet, ranking: Ranking = NO_RANKING): CombatGroups {
  const groups = listedInCombat(sheet);
  const order = sheet.layout.order.combat;
  for (const name of Object.keys(groups) as CombatGroupName[]) {
    groups[name] = suggestedOrder(groups[name], order, (a) => score(a, 'combat', ranking));
  }
  return groups;
}

/**
 * The Explore view's abilities: those tagged utility, social or movement, rituals, anything
 * taking a minute or more, and whatever the player has put there. The rows the player positioned
 * come first and the rest follow by score. The situation chips belong to Combat and do not count here.
 */
export function exploreAbilities(sheet: Sheet): Ability[] {
  const listed = [...sheet.abilities, ...sheet.universal].filter((a) => viewsOf(sheet, a).explore);
  return suggestedOrder(listed, sheet.layout.order.explore, (a) => score(a, 'explore'));
}

/** The chips worth showing: those with at least one row in Combat to raise. */
export function usefulChips(sheet: Sheet): Chip[] {
  const rows = combatRows(listedInCombat(sheet));
  return CHIPS.filter((chip) => rows.some((a) => chipRaises(chip, a)));
}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1445 tests in 54 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "A score for every row, and the suggested order within a group" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 4: Features take the curated tags, say where they would help, and can be a reminder beside their own rows

Three changes to how a feature becomes a row, all in `packages/rules` (spec sections 5.5 and 10.6). No screen changes yet; Tasks 7 and 8 put them on screen.

1. **A feature with no ability of its own takes the curated list's tags and timing.** When the player adds Reckless Attack to Combat it lands under "No action needed", tagged damage, without the player having to know either. The app still adds nothing by itself.
2. **`usefulIn` says which views a feature would help in.** Combat for any tag but utility and social; Explore for utility, social and movement. It goes by the feature's row, so the player's own tags count, and a homebrew feature the player tagged is covered too.
3. **A feature that already has rows in play can be shown as a reminder.** Until now such a feature could only be hidden, so a feat with several parts, only one of which has an ability (War Caster), could not be put in Combat as a reminder of the rest. Now a tick stored under its key lists a plain reminder row beside its ability rows: the feature's key, name and description, passive, with no roll, cost or tags. Nothing else stored under that key has any effect.

**Files:**
- Modify: `packages/rules/src/edits.ts`
- Modify: `packages/rules/src/features.ts`
- Modify (test): `packages/rules/test/feature-edits.test.ts`
- Create (test): `packages/rules/test/feature-tags.test.ts`

**Interfaces:**
- Consumes:
  - `curatedEntry`, `CuratedFeature`, `CURATED_FEATURES` from Tasks 1 and 2.
  - `featureAbility`, `isFeatureKey` in `packages/rules/src/features.ts` and `applyEdits` in `edits.ts` (milestone 3).
- Produces:
  - `featureReminder(f: Feature): Ability` in `packages/rules/src/features.ts`: the plain reminder row.
  - `featureAbility(f: Feature, list?: CuratedFeature[]): Ability`: the reminder with the curated entry's tags (`tagSource: 'curated'`) and timing where the entry has tags; otherwise the plain reminder.
  - `usefulIn(sheet: Sheet, featureKey: string): Record<ViewName, boolean>` in `packages/rules/src/edits.ts`. False for both views when the feature has rows in play, has no tags, or is not a feature. False for a view the feature is already ticked into.
  - `applyEdits`: for a feature with `playKeys`, an edit's `inCombat` and `inExplore` list `featureReminder(f)` in those views. `hidden` works as it does for any feature. `sheet.featureRows` still holds only features with no ability of their own.

- [ ] **Step 1: Write the failing tests**

Apply this change to `packages/rules/test/feature-edits.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -5,7 +5,7 @@ import { SLUGS, loadRaw, type Slug } from '../../../test-utils/fixtures';
 import {
   applyEdits, defaultViews, diffEdit, editForm, emptyEdits, hiddenByDefault, viewsOf, withHidden,
 } from '../src/edits';
-import { featureAbility, featureGroups, isFeatureKey } from '../src/features';
+import { featureAbility, featureGroups, featureReminder, isFeatureKey } from '../src/features';
 import { applyUse, availability, clampState, emptyPlayState, pools, rest } from '../src/play';
 import { buildSheet, type Sheet } from '../src/sheet';
 import { combatGroups, exploreAbilities } from '../src/views';
@@ -183,14 +183,15 @@ describe('ticking a feature into a view', () => {
     expect(clampState(state, edited(base, {})).spent).toEqual({});
   });
 
-  it('adds no row for a feature that already has an ability, whatever its edit says', () => {
+  it('adds only a reminder for a feature that already has an ability, whatever else its edit says', () => {
     const base = sheetOf('vlad');
     const lucky = feature(base, 'Lucky');
     expect(lucky.playKeys.length).toBeGreaterThan(0);
     const sheet = edited(base, { Lucky: { inCombat: true, inExplore: true, timing: 'action' } });
-    expect(sheet.abilities).toEqual(base.abilities);
+    expect(sheet.abilities).toEqual([...base.abilities, featureReminder(lucky)]);
     expect(sheet.featureRows[lucky.key]).toBeUndefined();
     expect(sheet.edited).toEqual([]);
+    expect(edited(base, { Lucky: { timing: 'action' } }).abilities).toEqual(base.abilities);
   });
 });
 
```

Create `packages/rules/test/feature-tags.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run packages/rules/test/feature-edits.test.ts packages/rules/test/feature-tags.test.ts
```

Expected: FAIL. `../src/index` does not export `featureReminder` or `usefulIn` yet.

- [ ] **Step 3: Write the implementation**

- **A reminder beside rows that are already tagged is not tagged again.** Rage's curated tags are on "Rage (Enter)". The reminder row for Rage is untagged and passive, so it sits last under "Always on" and no chip raises it.
- **`usefulIn` reads `sheet.featureRows`,** which has no entry for a feature with rows in play. That is what keeps the "Useful in" label off a feature that carries "In play".
- **The editor starts from the curated values.** `editForm` reads the feature's row, so a feature's timing starts from the list's, and `diffEdit` records only what the player changes from that.

One existing test changes: "adds no row for a feature that already has an ability" becomes "adds only a reminder".

Apply this change to `packages/rules/src/edits.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -3,7 +3,7 @@ import type {
 } from '@cw/model';
 import type { Resource } from './abilities';
 import { withRollTags } from './curated';
-import { arrangeFeatures, featureAbility, isFeatureKey } from './features';
+import { arrangeFeatures, featureAbility, featureReminder, isFeatureKey } from './features';
 import type { Sheet } from './sheet';
 
 export { isArranged, sortByOrder, suggestedOrder, withGroupOrder, withoutGroupOrder } from './order';
@@ -36,6 +36,22 @@ export function viewsOf(sheet: Sheet, ability: Ability): Record<ViewName, boolea
   return { combat: chosen?.combat ?? fallback.combat, explore: chosen?.explore ?? fallback.explore };
 }
 
+/**
+ * Which views a feature would help in and is not listed in yet, going by its tags: the curated
+ * list's, or the player's own. Combat for any tag but utility and social; Explore for utility,
+ * social and movement. Neither for a feature that already has abilities in play, and neither for
+ * one with no tags, which is what the curated list's "nothing to remember" comes to.
+ */
+export function usefulIn(sheet: Sheet, featureKey: string): Record<ViewName, boolean> {
+  const row = sheet.featureRows[featureKey];
+  if (!row) return { combat: false, explore: false };
+  const shown = sheet.layout.show[featureKey];
+  return {
+    combat: !shown?.combat && row.tags.some((t) => t !== 'utility' && t !== 'social'),
+    explore: !shown?.explore && row.tags.some((t) => EXPLORE_TAGS.includes(t)),
+  };
+}
+
 /** True for a feature that D&D Beyond hides on its own sheet: it starts hidden. False for everything else. */
 export const hiddenByDefault = (sheet: Sheet, key: string): boolean =>
   sheet.featureSource.list.some((f) => f.key === key && f.hiddenOnSheet);
@@ -95,8 +111,9 @@ const usesPool = (ability: Ability, key: string): boolean =>
  * calculated sheet is not changed. Edits apply to imported abilities, universal actions, custom
  * abilities and features alike, by key. An edit whose ability is not on the sheet has no effect.
  *
- * A feature is hidden and put in order under its own key. One with no ability of its own also
- * becomes a row in each view the player ticked it into.
+ * A feature is hidden and put in order under its own key, and becomes a row in each view the
+ * player ticked it into. For a feature with no ability of its own that row takes the feature's
+ * other edits. For one that already has abilities it is a reminder beside them and nothing more.
  */
 export function applyEdits(sheet: Sheet, edits: CharacterEdits): Sheet {
   const resources = new Map<string, Resource>(sheet.resources.map((r) => [r.key, r]));
@@ -111,6 +128,15 @@ export function applyEdits(sheet: Sheet, edits: CharacterEdits): Sheet {
   const edited: string[] = [];
   const show: Sheet['layout']['show'] = {};
 
+  /** Records the player's choice of which views list a row. */
+  const noteShown = (key: string, change: AbilityEdit | undefined): void => {
+    if (!change || (change.inCombat === undefined && change.inExplore === undefined)) return;
+    show[key] = {
+      ...(change.inCombat !== undefined ? { combat: change.inCombat } : {}),
+      ...(change.inExplore !== undefined ? { explore: change.inExplore } : {}),
+    };
+  };
+
   const edit = (ability: Ability): Ability => {
     const change = edits.abilities[ability.key];
     if (!change || isEmptyEdit(change)) return ability;
@@ -119,12 +145,7 @@ export function applyEdits(sheet: Sheet, edits: CharacterEdits): Sheet {
     if (!feature || change.timing || change.uses || change.tags || change.roll) edited.push(ability.key);
     // Whether a feature is hidden is settled below, since one can be hidden with no edit at all.
     if (change.hidden && !feature) hiddenKeys.add(ability.key);
-    if (change.inCombat !== undefined || change.inExplore !== undefined) {
-      show[ability.key] = {
-        ...(change.inCombat !== undefined ? { combat: change.inCombat } : {}),
-        ...(change.inExplore !== undefined ? { explore: change.inExplore } : {}),
-      };
-    }
+    noteShown(ability.key, change);
     let next: Ability = ability;
     if (change.timing) next = { ...next, timing: change.timing };
     if (change.tags) next = { ...next, tags: change.tags, tagSource: 'user' };
@@ -158,10 +179,16 @@ export function applyEdits(sheet: Sheet, edits: CharacterEdits): Sheet {
   const inPlay: Ability[] = [];
   const hiddenRows: Ability[] = [];
   for (const f of list) {
-    // A feature that already has abilities is in play as those, and they are edited where they are listed.
-    if (f.playKeys.length > 0) continue;
-    const row = edit(featureAbility(f));
-    featureRows[f.key] = row;
+    let row: Ability;
+    if (f.playKeys.length > 0) {
+      // Already in play as its abilities, which are edited where they are listed. Its own row is
+      // a reminder beside them: only the views it is ticked into are read from its edit.
+      row = featureReminder(f);
+      noteShown(f.key, edits.abilities[f.key]);
+    } else {
+      row = edit(featureAbility(f));
+      featureRows[f.key] = row;
+    }
     const chosen = show[f.key];
     if (!chosen?.combat && !chosen?.explore) continue;
     (hiddenFeatureKeys.has(f.key) ? hiddenRows : inPlay).push(row);
```

Apply this change to `packages/rules/src/features.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,4 +1,6 @@
 import type { Ability, Character, Feature } from '@cw/model';
+import { curatedEntry, type CuratedFeature } from './curated';
+import { CURATED_FEATURES } from './curated-features';
 import { sortByOrder } from './order';
 
 /** A feature, with the options chosen within it. */
@@ -154,10 +156,10 @@ const SOURCE: Record<Feature['origin'], Ability['source']> = {
 };
 
 /**
- * A feature as a row in play: a reminder under the feature's own key, name and description. It is
- * passive and has no roll, cost or tags until the player gives it some.
+ * A feature as a reminder row: the feature's own key, name and description, passive, with no
+ * roll, cost or tags. This is all the row of a feature that already has abilities ever is.
  */
-export function featureAbility(f: Feature): Ability {
+export function featureReminder(f: Feature): Ability {
   return {
     key: f.key,
     name: f.name,
@@ -176,3 +178,16 @@ export function featureAbility(f: Feature): Ability {
     tagSource: 'none',
   };
 }
+
+/**
+ * A feature with no ability of its own, as a row in play. It is a reminder with no roll and no
+ * cost. Where the curated list tags the feature, the row takes those tags, and the list's timing
+ * for it, so that it lands in the right group when the player adds it to a view. Otherwise it is
+ * passive and untagged until the player says more.
+ */
+export function featureAbility(f: Feature, list: CuratedFeature[] = CURATED_FEATURES): Ability {
+  const row = featureReminder(f);
+  const entry = curatedEntry(f, list);
+  if (!entry || entry.tags.length === 0) return row;
+  return { ...row, tags: [...entry.tags], tagSource: 'curated', timing: entry.timing ?? 'passive' };
+}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1467 tests in 55 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Features take the curated tags, say where they would help, and can be a reminder beside their own rows" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 5: The store keeps the situation chips on the device, and can give a group back to the suggested order

Two things the screens of Task 6 need from the store. No screen changes in this task.

**The chips** (spec sections 5.3, 8 and 9.3). Which chips are on is kept for each character, on the device only. It is a new kind of item, `device`, with the key `combat`, stored beside the `turn` item and never sent to the account. A rest turns every chip off, and undoing the rest does not turn them back on.

**"Suggested order"** (spec section 9.2). One drag fixes a group's order for good, so the player needs a way back. `resetOrder` takes one group's keys out of the view's stored order; the group's rows are then in suggested order again.

**Files:**
- Modify: `apps/web/src/storage/index.ts`
- Modify (test): `apps/web/src/storage/storage.test.ts`
- Modify: `apps/web/src/storage/types.ts`
- Create (test): `apps/web/src/store.chips.test.ts`
- Modify (test): `apps/web/src/store.edits.test.ts`
- Modify: `apps/web/src/store.ts`
- Modify (test): `apps/web/src/sync/engine.test.ts`
- Modify: `apps/web/src/sync/engine.ts`
- Modify: `packages/rules/src/normalise.ts`
- Modify (test): `packages/rules/test/normalise.test.ts`

**Interfaces:**
- Consumes:
  - `CHIPS`, `Chip` from `@cw/model` (Task 3).
  - `withoutGroupOrder` from `packages/rules/src/order.ts` (Task 3).
  - `AppStorage.updateItem`, `nextStamp`, `savePlay`, `changeEdits`, `loadSaved` in `apps/web/src/store.ts` and `apps/web/src/storage` (milestone 3).
- Produces:
  - `packages/rules/src/normalise.ts`: `interface DeviceState { chips: Chip[] }` and `normaliseDevice(data: unknown): DeviceState`. It never throws; an unknown chip name, a repeat or anything that is not a list is dropped, and the chips come back in the order of `CHIPS`.
  - `apps/web/src/storage`: `ItemKind` gains `'device'`; `DEVICE_KEY = 'combat'`.
  - `apps/web/src/store.ts`:
    - State `chips: Chip[]`: the open character's chips that are on, in the order of `CHIPS`; `[]` when no character is open.
    - `toggleChip(chip: Chip): void`. Nothing happens unless a character is open and loaded.
    - `rest(kind)` also turns every chip off.
    - `resetOrder(view: OrderName, groupKeys: string[]): void`. `groupKeys` is the whole group. Nothing is written when that changes nothing.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/storage/storage.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -3,7 +3,7 @@ import { openDB } from 'idb';
 import { beforeEach, describe, expect, it, vi } from 'vitest';
 import { DB_NAME, DB_VERSION } from './idb';
 import {
-  idbStorage, memoryStorage, openStorage, serial, type AppStorage, type StoredCharacter, type StoredItem,
+  DEVICE_KEY, idbStorage, memoryStorage, openStorage, serial, type AppStorage, type StoredCharacter, type StoredItem,
 } from './index';
 
 const character = (id: string, over: Partial<StoredCharacter> = {}): StoredCharacter => ({
@@ -65,6 +65,31 @@ describe.each([
     expect(await storage.listItems('a')).toEqual([item('a', 'turn', 'state', 2)]);
   });
 
+  it('stores a device item beside the turn item, and lists, updates and removes it like one', async () => {
+    const storage = await open();
+    await storage.putCharacter(character('a'));
+    await storage.putItem(item('a', 'turn', 'state', { action: true }));
+    await storage.putItem(item('a', 'device', DEVICE_KEY, { chips: ['ally-hurt'] }));
+    expect((await storage.listItems('a')).sort(byKey)).toEqual([
+      item('a', 'device', 'combat', { chips: ['ally-hurt'] }),
+      item('a', 'turn', 'state', { action: true }),
+    ]);
+    await storage.updateItem('a', 'device', DEVICE_KEY, (current, owner) => {
+      expect(current).toEqual(item('a', 'device', 'combat', { chips: ['ally-hurt'] }));
+      expect(owner?.id).toBe('a');
+      return { put: { ...item('a', 'device', DEVICE_KEY, { chips: [] }), dirty: false } };
+    });
+    expect((await storage.listItems()).sort(byKey)).toEqual([
+      { ...item('a', 'device', 'combat', { chips: [] }), dirty: false },
+      item('a', 'turn', 'state', { action: true }),
+    ]);
+    await storage.removeItem('a', 'device', DEVICE_KEY);
+    expect(await storage.listItems('a')).toEqual([item('a', 'turn', 'state', { action: true })]);
+    await storage.putItem(item('a', 'device', DEVICE_KEY, { chips: ['in-trouble'] }));
+    await storage.removeCharacter('a');
+    expect(await storage.listItems()).toEqual([]);
+  });
+
   it('removes a character together with its items', async () => {
     const storage = await open();
     await storage.putCharacter(character('a'));
```

Create `apps/web/src/store.chips.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadRaw } from '../../../test-utils/fixtures';
import { DEVICE_KEY, memoryStorage, type AppStorage, type StoredItem } from './storage';
import { useStore } from './store';
import { hasUnsynced, syncOnce } from './sync/engine';
import { ability, rawWithId, seed, testRemote, testServer } from './test/helpers';

const state = () => useStore.getState();

/** Lets the store's fire-and-forget storage writes finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** What the device keeps for a character's Combat view: null when it keeps nothing. */
const deviceItem = async (storage: AppStorage, id: string): Promise<StoredItem | null> =>
  (await storage.listItems(id)).find((item) => item.kind === 'device') ?? null;

describe('the situation chips', () => {
  it('start off, and a tap turns one on and another tap turns it off', async () => {
    await seed('maya');
    expect(state().chips).toEqual([]);
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual(['ally-hurt']);
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual([]);
  });

  it('are kept in the order the app lists them, whatever order they are tapped in', async () => {
    await seed('maya');
    state().toggleChip('many-enemies');
    state().toggleChip('ally-hurt');
    state().toggleChip('in-trouble');
    expect(state().chips).toEqual(['ally-hurt', 'in-trouble', 'many-enemies']);
    state().toggleChip('in-trouble');
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it('do nothing when no character is open, or before the open character has loaded', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await state().init(storage, testRemote());
    state().toggleChip('ally-hurt');
    expect(state().chips).toEqual([]);
    const opening = state().open(record.id);
    expect(state().loaded).toBe(false);
    state().toggleChip('ally-hurt');
    await opening;
    expect(state().loaded).toBe(true);
    expect(state().chips).toEqual([]);
    await settle();
    expect(await deviceItem(storage, record.id)).toBeNull();
  });

  it('are saved on the device, and read back when the character is opened again', async () => {
    const storage = memoryStorage();
    const server = testServer();
    const record = await seed('maya', storage, testRemote(server));
    state().toggleChip('many-enemies');
    state().toggleChip('ally-hurt');
    await settle();
    expect(await deviceItem(storage, record.id)).toMatchObject({
      characterId: record.id, kind: 'device', key: DEVICE_KEY, data: { chips: ['ally-hurt', 'many-enemies'] },
      deleted: false, dirty: false,
    });
    expect(DEVICE_KEY).toBe('combat');
    await state().init(storage, testRemote(server));
    expect(state().chips).toEqual([]);
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it('stamps each write later than the one before', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    await settle();
    const first = await deviceItem(storage, record.id);
    state().toggleChip('ally-hurt');
    await settle();
    const second = await deviceItem(storage, record.id);
    expect(second?.data).toEqual({ chips: [] });
    expect(Date.parse(second?.updatedAt ?? '')).toBeGreaterThan(Date.parse(first?.updatedAt ?? ''));
  });

  it('are not sent to the account, and do not count as a change to sync', async () => {
    const storage = memoryStorage();
    const server = testServer();
    await seed('maya', storage, testRemote(server));
    await state().syncNow();
    expect(state().syncState).toBe('saved');
    state().toggleChip('ally-hurt');
    await settle();
    expect(state().syncState).toBe('saved');
    expect(await hasUnsynced(storage)).toBe(false);
    await state().syncNow();
    expect(state().syncState).toBe('saved');
    expect((await testRemote(server).pullItems(0)).map((item) => item.kind)).not.toContain('device');
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('do not clear the undo step', async () => {
    await seed('maya');
    state().use(ability('Healing Word'), 'combat');
    const undo = state().undo;
    expect(undo).not.toBeNull();
    state().toggleChip('ally-hurt');
    expect(state().undo).toBe(undo);
  });

  it('are turned off by a rest, which is written to the device', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    state().toggleChip('in-trouble');
    state().rest('short');
    expect(state().chips).toEqual([]);
    await settle();
    expect(await deviceItem(storage, record.id)).toMatchObject({ data: { chips: [] }, deleted: false, dirty: false });

    state().toggleChip('many-enemies');
    state().rest('long');
    expect(state().chips).toEqual([]);
    await settle();
    expect((await deviceItem(storage, record.id))?.data).toEqual({ chips: [] });
  });

  it('are turned off by a rest that changes nothing else', async () => {
    await seed('maya');
    const before = state().play;
    state().toggleChip('ally-hurt');
    state().rest('short');
    expect(state().chips).toEqual([]);
    expect(state().play).toEqual(before);
  });

  it('writes nothing to the device for a rest when no chip is on', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().use(ability('Healing Word'), 'combat');
    state().rest('long');
    await settle();
    expect(await deviceItem(storage, record.id)).toBeNull();
  });

  it('stay off when the rest is undone, though the play state comes back', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    state().use(ability('Healing Word'), 'combat');
    const spent = state().play;
    state().toggleChip('ally-hurt');
    state().rest('long');
    expect(state().play.spent).toEqual({});
    state().undoLast();
    expect(state().play).toEqual(spent);
    expect(state().chips).toEqual([]);
    await settle();
    expect((await deviceItem(storage, record.id))?.data).toEqual({ chips: [] });
  });

  it('are left alone by Use, by "Start my turn" and by undo', async () => {
    await seed('maya');
    state().toggleChip('ally-hurt');
    state().toggleChip('many-enemies');
    const on = state().chips;
    state().use(ability('Healing Word'), 'combat');
    expect(state().chips).toEqual(on);
    state().startTurn();
    expect(state().chips).toEqual(on);
    state().undoLast();
    expect(state().chips).toEqual(on);
    state().togglePill('action');
    state().endConcentration();
    expect(state().chips).toEqual(on);
  });

  it('belong to one character: opening another shows its own', async () => {
    const storage = memoryStorage();
    const maya = await seed('maya', storage);
    state().toggleChip('ally-hurt');
    await settle();
    const vlad = await state().saveImported(rawWithId('vlad', 424242));
    if (!vlad) throw new Error('the second character did not import');
    await state().open(vlad.id);
    expect(state().chips).toEqual([]);
    state().toggleChip('in-trouble');
    await settle();
    await state().open(maya.id);
    expect(state().chips).toEqual(['ally-hurt']);
    await state().open(vlad.id);
    expect(state().chips).toEqual(['in-trouble']);
  });

  it('are kept in memory when the open character is opened again, even if saving them failed', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    storage.updateItem = async () => { throw new Error('quota'); };
    state().toggleChip('ally-hurt');
    await settle();
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('drop a chip name the app does not know when read from the device', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.putItem({
      characterId: record.id, kind: 'device', key: DEVICE_KEY,
      data: { chips: ['on-fire', 'many-enemies', 7, 'ally-hurt', 'ally-hurt'], cardFolded: 'yes' },
      updatedAt: '2026-11-18T12:00:00.000Z', deleted: false, dirty: false,
    });
    await state().init(storage, testRemote());
    await state().open(record.id);
    expect(state().chips).toEqual(['ally-hurt', 'many-enemies']);
  });

  it.each([
    ['is not an object', 'nonsense'],
    ['has no list of chips', { chips: 'ally-hurt' }],
  ])('open with none on when what the device holds %s', async (_what, data) => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.putItem({
      characterId: record.id, kind: 'device', key: DEVICE_KEY, data,
      updatedAt: '2026-11-18T12:00:00.000Z', deleted: false, dirty: false,
    });
    await state().init(storage, testRemote());
    await state().open(record.id);
    expect(state().loaded).toBe(true);
    expect(state().chips).toEqual([]);
  });

  it('turn on the not-saving flag when the write fails, and stay on in memory', async () => {
    const storage = memoryStorage();
    await seed('maya', storage);
    storage.updateItem = async () => { throw new Error('quota'); };
    state().toggleChip('in-trouble');
    await settle();
    expect(state().persistent).toBe(false);
    expect(state().chips).toEqual(['in-trouble']);
  });

  it('are not written for a character the device no longer holds', async () => {
    const storage = memoryStorage();
    const record = await seed('maya', storage);
    await storage.removeCharacter(record.id);
    state().toggleChip('ally-hurt');
    state().rest('short');
    await settle();
    expect(await storage.listItems(record.id)).toEqual([]);
  });

  it('are left alone by a re-import of the open character', async () => {
    const record = await seed('maya');
    state().toggleChip('ally-hurt');
    await state().saveImported(loadRaw('maya'), record.id);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('are left alone by a sync that brings a change to the open character', async () => {
    const server = testServer();
    server.addUser('user-dm', 'Dee', { approved: true, admin: true });
    const record = await seed('maya', memoryStorage(), testRemote(server));
    await state().syncNow();
    state().toggleChip('ally-hurt');
    const word = ability('Healing Word');
    const dm = { storage: memoryStorage(), remote: server.remote({ userId: 'user-dm' }) };
    await syncOnce(dm);
    await dm.storage.putItem({
      characterId: record.id, kind: 'edit', key: word.key, data: { tags: ['utility'] },
      updatedAt: new Date().toISOString(), deleted: false, dirty: true,
    });
    await syncOnce(dm);
    await state().syncNow();
    expect(ability('Healing Word').tags).toEqual(['utility']);
    expect(state().chips).toEqual(['ally-hurt']);
  });

  it('are gone when the character is closed', async () => {
    await seed('maya');
    state().toggleChip('ally-hurt');
    await state().open('no-such-id');
    expect(state().chips).toEqual([]);
  });
});
```

Apply this change to `apps/web/src/store.edits.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,4 +1,5 @@
 import type { CustomAbility } from '@cw/model';
+import { combatGroups, exploreAbilities } from '@cw/rules';
 import { describe, expect, it } from 'vitest';
 import { loadRaw } from '../../../test-utils/fixtures';
 import { memoryStorage, type AppStorage, type StoredItem } from './storage';
@@ -266,6 +267,107 @@ describe('order', () => {
   });
 });
 
+describe('giving a group back to the suggested order', () => {
+  const groups = () => {
+    const sheet = state().sheet;
+    if (!sheet) throw new Error('no character is open');
+    return combatGroups(sheet);
+  };
+  const keys = (list: { key: string }[]): string[] => list.map((a) => a.key);
+  const BONUS = ['Hex', 'Misty Step', 'Misty Step', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond'];
+
+  it('forgets that group\'s keys, keeps another group\'s, and puts its rows back in suggested order', async () => {
+    await seed('vlad');
+    const bonus = keys(groups().bonus);
+    const action = keys(groups().action);
+    expect(names(groups().bonus)).toEqual(BONUS);
+    state().setOrder('combat', [...bonus].reverse());
+    state().setOrder('combat', [...action].reverse());
+    expect(names(groups().bonus)).toEqual([...BONUS].reverse());
+
+    state().resetOrder('combat', bonus);
+    expect(state().edits.order.combat).toEqual([...action].reverse());
+    expect(state().sheet?.layout.order.combat).toEqual([...action].reverse());
+    expect(names(groups().bonus)).toEqual(BONUS);
+    expect(keys(groups().action)).toEqual([...action].reverse());
+    expect(state().edits.order.explore).toEqual([]);
+  });
+
+  it('stores what is left as the view\'s one order item, to be sent', async () => {
+    const storage = memoryStorage();
+    const server = testServer();
+    const record = await seed('vlad', storage, testRemote(server));
+    const bonus = keys(groups().bonus);
+    const action = keys(groups().action);
+    state().setOrder('combat', [...bonus].reverse());
+    state().setOrder('combat', [...action].reverse());
+    await settle();
+    await state().syncNow();
+    expect(state().syncState).toBe('saved');
+
+    state().resetOrder('combat', bonus);
+    await settle();
+    expect(state().syncState).toBe('waiting');
+    expect(await itemsOf(storage, record.id, 'order')).toMatchObject([
+      { key: 'combat', data: [...action].reverse(), deleted: false, dirty: true },
+    ]);
+    // The last arranged group given back leaves an empty order, which is still the view's item.
+    state().resetOrder('combat', action);
+    expect(state().edits.order.combat).toEqual([]);
+    await settle();
+    expect(await itemsOf(storage, record.id, 'order')).toMatchObject([{ key: 'combat', data: [], deleted: false, dirty: true }]);
+    expect(editsFrom(await storage.listItems(record.id))).toEqual(state().edits);
+  });
+
+  it('writes nothing when the group was not arranged', async () => {
+    const storage = memoryStorage();
+    const record = await seed('vlad', storage);
+    const bonus = keys(groups().bonus);
+    state().resetOrder('combat', bonus);
+    await settle();
+    expect(await itemsOf(storage, record.id, 'order')).toEqual([]);
+
+    state().setOrder('combat', [...keys(groups().action)].reverse());
+    await settle();
+    const [first] = await itemsOf(storage, record.id, 'order');
+    const before = state().edits;
+    await new Promise((resolve) => setTimeout(resolve, 5));
+    state().resetOrder('combat', bonus);
+    state().resetOrder('explore', bonus);
+    await settle();
+    expect(state().edits).toBe(before);
+    expect(await itemsOf(storage, record.id, 'order')).toEqual([first]);
+  });
+
+  it('forgets a group that was only partly arranged, and works for Explore too', async () => {
+    const storage = memoryStorage();
+    const record = await seed('vlad', storage);
+    const sheet = () => state().sheet ?? (() => { throw new Error('no character is open'); })();
+    const suggested = keys(exploreAbilities(sheet()));
+    // Only two of the group's keys are in the order, as when rows arrived after it was arranged.
+    state().setOrder('explore', [suggested[2], suggested[0]]);
+    expect(keys(exploreAbilities(sheet())).slice(0, 2)).toEqual([suggested[2], suggested[0]]);
+    state().resetOrder('explore', suggested);
+    expect(state().edits.order.explore).toEqual([]);
+    expect(keys(exploreAbilities(sheet()))).toEqual(suggested);
+    await settle();
+    expect(await itemsOf(storage, record.id, 'order')).toMatchObject([{ key: 'explore', data: [], dirty: true }]);
+  });
+
+  it('does nothing until the saved state has loaded', async () => {
+    const storage = memoryStorage();
+    const record = await seed('vlad', storage);
+    const bonus = keys(groups().bonus);
+    state().setOrder('combat', [...bonus].reverse());
+    await settle();
+    await state().init(storage, testRemote());
+    const opening = state().open(record.id);
+    state().resetOrder('combat', bonus);
+    await opening;
+    expect(state().edits.order.combat).toEqual([...bonus].reverse());
+  });
+});
+
 describe('re-import with edits', () => {
   it('keeps the edits of the open character and applies them to the new sheet', async () => {
     const record = await seed('danger');
```

Apply this change to `apps/web/src/sync/engine.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -112,6 +112,18 @@ describe('sending', () => {
     expect(await hasUnsynced(a.storage)).toBe(false);
   });
 
+  it('never sends what the device keeps for the Combat view, and does not count it as unsynced', async () => {
+    const server = table();
+    const a = device(server, ANN);
+    await a.storage.putCharacter(character('c1'));
+    await a.storage.putItem(item('c1', 'device', 'combat', { data: { chips: ['ally-hurt'] }, dirty: true }));
+    await push(a);
+    expect(await a.remote.pullItems(0)).toEqual([]);
+    expect(await hasUnsynced(a.storage)).toBe(false);
+    // It is still on the device, as it was written.
+    expect(await a.storage.listItems('c1')).toEqual([item('c1', 'device', 'combat', { data: { chips: ['ally-hurt'] }, dirty: true })]);
+  });
+
   it('does not send a character that has no owner yet', async () => {
     const server = table();
     const a = device(server, ANN);
```

Apply this change to `packages/rules/test/normalise.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,6 +1,6 @@
 import { describe, expect, it } from 'vitest';
 import {
-  normaliseCustom, normaliseEdit, normaliseOrder, normalisePlayItem, normaliseRoll, normaliseTurn,
+  normaliseCustom, normaliseDevice, normaliseEdit, normaliseOrder, normalisePlayItem, normaliseRoll, normaliseTurn,
 } from '../src/normalise';
 
 describe('normalisePlayItem', () => {
@@ -159,3 +159,31 @@ describe('normaliseOrder', () => {
     expect(normaliseOrder(data)).toEqual([]);
   });
 });
+
+describe('normaliseDevice', () => {
+  it('keeps the chips that are on', () => {
+    expect(normaliseDevice({ chips: ['ally-hurt', 'many-enemies'] })).toEqual({ chips: ['ally-hurt', 'many-enemies'] });
+    expect(normaliseDevice({ chips: [] })).toEqual({ chips: [] });
+  });
+
+  it('puts the chips in the order the app lists them, without repeats', () => {
+    expect(normaliseDevice({ chips: ['many-enemies', 'ally-hurt', 'many-enemies', 'in-trouble', 'ally-hurt'] }))
+      .toEqual({ chips: ['ally-hurt', 'in-trouble', 'many-enemies'] });
+  });
+
+  it('drops a chip name it does not know, and anything that is not text', () => {
+    expect(normaliseDevice({ chips: ['in-trouble', 'on-fire', 7, null, ['ally-hurt'], { chip: 'ally-hurt' }, 'Ally-Hurt'] }))
+      .toEqual({ chips: ['in-trouble'] });
+  });
+
+  it('ignores every other field', () => {
+    expect(normaliseDevice({ chips: ['ally-hurt'], cardFolded: true, spent: { pact: 1 } })).toEqual({ chips: ['ally-hurt'] });
+  });
+
+  it.each([null, undefined, 'ally-hurt', 7, ['ally-hurt'], {}, { chips: 'ally-hurt' }, { chips: { 0: 'ally-hurt' } }, { chips: null }])(
+    'turns %j into no chips',
+    (data) => {
+      expect(normaliseDevice(data)).toEqual({ chips: [] });
+    },
+  );
+});
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/storage/storage.test.ts apps/web/src/store.chips.test.ts apps/web/src/store.edits.test.ts apps/web/src/sync/engine.test.ts packages/rules/test/normalise.test.ts
```

Expected: FAIL. `normaliseDevice` and `DEVICE_KEY` do not exist, and the store has no `chips`, `toggleChip` or `resetOrder`. One of the new tests passes before the implementation: the sync engine already sends only the kinds it knows, so "never sent, never counted as unsynced" is true of any new kind. It is there to keep it true.

- [ ] **Step 3: Write the implementation**

- **A chip is not a change to sync.** `toggleChip` writes the `device` item with `dirty: false`, does not touch the undo step and does not mark the device as waiting to sync. A failed write turns on the "not saving" banner like any other.
- **The store does not ask whether a chip is useful.** It stores what it is told. The view shows and counts only the chips that have something to raise (Task 6).
- **Undo holds only the play state,** so undoing a rest cannot bring the chips back. That is the spec's rule, and it costs no code.
- **A sync and a re-import leave the chips alone.** They are this device's own.
- **For Part B:** the `device` item's data is `{ chips }` here, and `saveChips` writes the whole of it. When Part B adds `cardFolded` to the same item, that write has to keep the other field.
- **The fixtures all carry the same D&D Beyond ID.** A test that needs two characters at once imports the second through the test helper that gives it another ID, or it replaces the first.

Replace the whole of `apps/web/src/storage/index.ts` with:

```ts
import { idbStorage } from './idb';
import { memoryStorage } from './memory';
import { serial } from './serial';
import type { AppStorage } from './types';

export { DEVICE_KEY, STATE_KEY, SYNCED_KINDS } from './types';
export type { AppStorage, ItemKind, StoredCharacter, StoredItem, SyncedKind, Update } from './types';
export { memoryStorage } from './memory';
export { idbStorage } from './idb';
export { serial } from './serial';

/**
 * IndexedDB when it works. Otherwise (private browsing, storage blocked) an in-memory store, with
 * `persistent: false` so the app can say that nothing will be saved. Calls run one at a time.
 */
export async function openStorage(): Promise<{ storage: AppStorage; persistent: boolean }> {
  try {
    return { storage: serial(await idbStorage()), persistent: true };
  } catch {
    return { storage: serial(memoryStorage()), persistent: false };
  }
}
```

Replace the whole of `apps/web/src/storage/types.ts` with:

```ts
/** The kinds of item that sync to the account, one row each in `character_items`. */
export const SYNCED_KINDS = ['play', 'edit', 'custom', 'order'] as const;
export type SyncedKind = (typeof SYNCED_KINDS)[number];

/**
 * Two kinds never leave the device: `turn` (the Action, Bonus Action and Reaction pills) and
 * `device` (what this device keeps for a character's Combat view: the situation chips that are on).
 */
export type ItemKind = SyncedKind | 'turn' | 'device';

/** The key of the one `play` item and the one `turn` item each character has. */
export const STATE_KEY = 'state';

/** The key of the one `device` item each character has. */
export const DEVICE_KEY = 'combat';

/** One imported character. Mirrors a row of the `characters` table. */
export interface StoredCharacter {
  /** `ddb-<ddbId>-<ownerId>` for an imported character; a UUID for pasted JSON with no D&D Beyond ID. */
  id: string;
  /** The account that owns it. Null only for a character imported before accounts existed. */
  ownerId: string | null;
  /** The D&D Beyond character ID, as a string. "0" when the JSON had none. */
  ddbId: string;
  name: string;
  /** The D&D Beyond response exactly as it was imported. Null once the character is deleted. */
  rawJson: unknown;
  /** ISO 8601 date and time. */
  importedAt: string;
  /** When this record last changed, by this device's clock when it made the change. */
  updatedAt: string;
  /** A deleted character is kept until the account has been told. */
  deleted: boolean;
  /** Changed on this device and not yet accepted by the account. */
  dirty: boolean;
}

/** Something attached to a character: what is spent, one ability's edits, one view's order. */
export interface StoredItem {
  characterId: string;
  kind: ItemKind;
  key: string;
  /** Checked and repaired by whoever reads it. Null once the item is deleted. */
  data: unknown;
  updatedAt: string;
  deleted: boolean;
  dirty: boolean;
}

/** What to do with a record once it has been looked at: store this in its place, remove it, or leave it. */
export type Update<T> = { put: T } | 'remove' | 'keep';

/**
 * Where this device keeps its copy of everything. Named AppStorage because `Storage` is already
 * the browser's own type for localStorage. Every value is copied on the way in and on the way out.
 */
export interface AppStorage {
  /** Every character, including deleted ones that the account has not yet been told about. */
  listCharacters(): Promise<StoredCharacter[]>;
  putCharacter(character: StoredCharacter): Promise<void>;
  /**
   * Looks at one character and stores, removes or keeps it, as one step: no other call can change
   * the record in between. `decide` is given a copy, or null when the device holds none, and must
   * answer at once, without waiting for anything. Removing a character removes its items.
   */
  updateCharacter(id: string, decide: (current: StoredCharacter | null) => Update<StoredCharacter>): Promise<void>;
  /** Removes the character and every item it has from this device. */
  removeCharacter(id: string): Promise<void>;
  /** Stores `character` in place of the one with `oldId`, moving that character's items to it. */
  rekeyCharacter(oldId: string, character: StoredCharacter): Promise<void>;
  /** One character's items, or every item when no ID is given. */
  listItems(characterId?: string): Promise<StoredItem[]>;
  putItem(item: StoredItem): Promise<void>;
  /**
   * The same for one item. `decide` is also given the item's character, or null when the device
   * does not hold it.
   */
  updateItem(
    characterId: string, kind: ItemKind, key: string,
    decide: (current: StoredItem | null, character: StoredCharacter | null) => Update<StoredItem>,
  ): Promise<void>;
  removeItem(characterId: string, kind: ItemKind, key: string): Promise<void>;
  /** A small named value: who is signed in, how far fetching has got. Null when never set. */
  getMeta(name: string): Promise<unknown>;
  setMeta(name: string, value: unknown): Promise<void>;
  /** Empties everything. Used when signing out. */
  clear(): Promise<void>;
}
```

Apply this change to `apps/web/src/store.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,14 +1,16 @@
 import { convertCharacter } from '@cw/ddb-import';
-import type { Ability, AbilityEdit, CharacterEdits, CustomAbility, OrderName, PlayState } from '@cw/model';
+import { CHIPS, type Ability, type AbilityEdit, type CharacterEdits, type Chip, type CustomAbility, type OrderName, type PlayState } from '@cw/model';
 import {
   adjustPool, applyEdits, applyUse, buildSheet, clampState, emptyEdits, emptyPlayState, endConcentration,
-  isEmptyEdit, normaliseCustom, normaliseEdit, normaliseOrder, normalisePlayItem, normaliseTurn, pools, rest,
-  startTurn, togglePill, useSummary, withGroupOrder, type PlayItem, type Sheet, type TurnTiming, type ViewMode,
+  isEmptyEdit, normaliseCustom, normaliseDevice, normaliseEdit, normaliseOrder, normalisePlayItem, normaliseTurn, pools,
+  rest, startTurn, togglePill, useSummary, withGroupOrder, withoutGroupOrder,
+  type PlayItem, type Sheet, type TurnTiming, type ViewMode,
 } from '@cw/rules';
 import { create } from 'zustand';
 import { CHARACTER_LIMIT, RemoteError, defaultRemote, type ImportResult, type Profile, type Remote } from './remote';
 import {
-  STATE_KEY, memoryStorage, openStorage, type AppStorage, type StoredCharacter, type StoredItem, type SyncedKind,
+  DEVICE_KEY, STATE_KEY, memoryStorage, openStorage,
+  type AppStorage, type StoredCharacter, type StoredItem, type SyncedKind,
 } from './storage';
 import { characterId, claimLocalCharacters, hasUnsynced, nextStamp, resetCursors, syncOnce } from './sync/engine';
 import { createScheduler, type Scheduler } from './sync/scheduler';
@@ -51,6 +53,11 @@ export interface AppStore {
   /** The open character's edits. */
   edits: CharacterEdits;
   play: PlayState;
+  /**
+   * The open character's situation chips that are on, in the order of `CHIPS`. Kept on this device
+   * only, and empty when no character is open.
+   */
+  chips: Chip[];
   /** False while the open character's saved play state is still being read. Nothing can be changed until it is. */
   loaded: boolean;
   /** One step, held in memory only. */
@@ -86,7 +93,10 @@ export interface AppStore {
   open(id: string): Promise<void>;
   use(ability: Ability, mode: ViewMode, slot?: string): void;
   startTurn(): void;
+  /** Takes a rest. It also turns every situation chip off, and undoing the rest does not turn them back on. */
   rest(kind: 'short' | 'long'): void;
+  /** Turns a situation chip on or off for the open character. Saved on this device and never sent. */
+  toggleChip(chip: Chip): void;
   adjust(poolKey: string, delta: number): void;
   togglePill(timing: TurnTiming): void;
   endConcentration(): void;
@@ -99,6 +109,8 @@ export interface AppStore {
   deleteCustom(abilityKey: string): void;
   /** Records the order the player gave one group of a view or of the Features page. `groupKeys` is the whole group, in order. */
   setOrder(view: OrderName, groupKeys: string[]): void;
+  /** Gives one group back to the suggested order: its keys are taken out of the list's order. `groupKeys` is the whole group. */
+  resetOrder(view: OrderName, groupKeys: string[]): void;
 }
 
 /** A key for a new custom ability. */
@@ -182,13 +194,27 @@ export function editsFrom(items: StoredItem[]): CharacterEdits {
   return edits;
 }
 
+/** The situation chips held in a character's items, checked and repaired. None when nothing is saved. */
+function chipsFrom(items: StoredItem[]): Chip[] {
+  const item = items.find((i) => i.kind === 'device' && i.key === DEVICE_KEY && !i.deleted);
+  return normaliseDevice(item?.data).chips;
+}
+
+/** What the device holds for one character besides its sheet. */
+interface Saved {
+  play: PlayState;
+  edits: CharacterEdits;
+  /** The situation chips that are on. They are this device's own, so a sync never changes them. */
+  chips: Chip[];
+}
+
 /**
- * A character's saved play state and edits. Empty when nothing is saved. Rejects when what is
- * saved cannot be read, so that nobody mistakes an unreadable state for an empty one.
+ * A character's saved play state, edits and chips. Empty when nothing is saved. Rejects when what
+ * is saved cannot be read, so that nobody mistakes an unreadable state for an empty one.
  */
-async function loadSaved(id: string): Promise<{ play: PlayState; edits: CharacterEdits }> {
+async function loadSaved(id: string): Promise<Saved> {
   const items = await storage.listItems(id);
-  return { play: playFrom(items), edits: editsFrom(items) };
+  return { play: playFrom(items), edits: editsFrom(items), chips: chipsFrom(items) };
 }
 
 /**
@@ -217,6 +243,19 @@ async function savePlay(id: string, next: PlayState, previous: PlayState | null)
   return playChanged;
 }
 
+/**
+ * Saves the situation chips that are on as the character's `device` item, which never syncs.
+ * Stamped and written in one step, as the turn is.
+ */
+function saveChips(id: string, chips: Chip[]): Promise<void> {
+  return storage.updateItem(id, 'device', DEVICE_KEY, (current, character) => (gone(character) ? 'keep' : {
+    put: {
+      characterId: id, kind: 'device', key: DEVICE_KEY, data: { chips },
+      updatedAt: nextStamp(current?.updatedAt), deleted: false, dirty: false,
+    },
+  }));
+}
+
 /**
  * A random version 4 UUID. Browsers offer `crypto.randomUUID` only on secure pages, so a phone
  * reaching the dev server over the local network builds one from random bytes instead.
@@ -236,6 +275,7 @@ const closed = {
   baseSheet: null as Sheet | null,
   edits: emptyEdits(),
   play: emptyPlayState(),
+  chips: [] as Chip[],
   loaded: false,
   undo: null as Undo | null,
 };
@@ -279,6 +319,17 @@ export const useStore = create<AppStore>()((set, get) => {
     });
   };
 
+  /**
+   * Sets the open character's situation chips and saves them on this device. Nothing here syncs,
+   * so this is not a local change, and it leaves the undo step alone.
+   */
+  const changeChips = (next: Chip[]): void => {
+    const { openId, loaded } = get();
+    if (openId === null || !loaded) return;
+    set({ chips: next });
+    void save(saveChips(openId, next));
+  };
+
   /**
    * Stores one item of the open character's edits, or marks it deleted when `data` is null, then
    * rebuilds the sheet from the edits as they now stand. What was spent is clamped to the new
@@ -335,7 +386,7 @@ export const useStore = create<AppStore>()((set, get) => {
     // The device's copy of the edits is the newest: every edit made here is written as it is
     // made, and a fetched edit replaces one only when it is later. So the edits are read back,
     // and read again if the player made one during the read.
-    let saved: { play: PlayState; edits: CharacterEdits };
+    let saved: Saved;
     let editsSeen: number;
     do {
       editsSeen = localEdits;
@@ -620,7 +671,7 @@ export const useStore = create<AppStore>()((set, get) => {
         return;
       }
       set({ ...closed, openId: id, sheet: baseSheet, baseSheet });
-      let saved: { play: PlayState; edits: CharacterEdits };
+      let saved: Saved;
       try {
         saved = await loadSaved(id);
       } catch {
@@ -632,7 +683,7 @@ export const useStore = create<AppStore>()((set, get) => {
       // Ignore the answer if the player has already moved to another character.
       if (get().openId !== id) return;
       const sheet = applyEdits(baseSheet, saved.edits);
-      set({ sheet, edits: saved.edits, play: clampState(saved.play, sheet), loaded: true });
+      set({ sheet, edits: saved.edits, play: clampState(saved.play, sheet), chips: saved.chips, loaded: true });
     },
 
     use(ability, mode, slot) {
@@ -654,6 +705,13 @@ export const useStore = create<AppStore>()((set, get) => {
         state: play,
         message: kind === 'long' ? 'Took a Long Rest.' : 'Took a Short Rest.',
       });
+      // A rest ends the fight the chips were about. They are not part of the undo step.
+      if (get().chips.length > 0) changeChips([]);
+    },
+
+    toggleChip(chip) {
+      const { chips } = get();
+      changeChips(CHIPS.filter((c) => (c === chip ? !chips.includes(c) : chips.includes(c))));
     },
 
     // The three manual controls below clear the undo step: undo only ever reverses the last change.
@@ -712,5 +770,12 @@ export const useStore = create<AppStore>()((set, get) => {
       if (same(order, edits.order[view])) return;
       changeEdits({ ...edits, order: { ...edits.order, [view]: order } }, [{ kind: 'order', key: view, data: order }]);
     },
+
+    resetOrder(view, groupKeys) {
+      const { edits } = get();
+      const order = withoutGroupOrder(edits.order[view], groupKeys);
+      if (same(order, edits.order[view])) return;
+      changeEdits({ ...edits, order: { ...edits.order, [view]: order } }, [{ kind: 'order', key: view, data: order }]);
+    },
   };
 });
```

Apply this change to `apps/web/src/sync/engine.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -65,7 +65,7 @@ export async function claimLocalCharacters(storage: AppStorage, userId: string):
     for (const item of await storage.listItems(character.id)) {
       const other = theirs.find((i) => i.kind === item.kind && i.key === item.key);
       if (other && !later(item.updatedAt, other.updatedAt)) continue;
-      // A synced item that moves must be sent; the turn never is.
+      // A synced item that moves must be sent; the turn and what the device keeps for itself never are.
       await storage.putItem({ ...item, characterId: id, dirty: isSynced(item.kind) ? true : item.dirty });
     }
     await storage.removeCharacter(character.id);
```

Apply this change to `packages/rules/src/normalise.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,6 +1,6 @@
 import {
-  ABILITIES, RESET_TYPES, TAGS, TIMINGS,
-  type AbilityEdit, type AbilityName, type CustomAbility, type DamagePart, type PlayState, type ResetType,
+  ABILITIES, CHIPS, RESET_TYPES, TAGS, TIMINGS,
+  type AbilityEdit, type AbilityName, type Chip, type CustomAbility, type DamagePart, type PlayState, type ResetType,
   type Roll, type Tag, type Timing, type TurnState, type UsesEdit,
 } from '@cw/model';
 
@@ -160,3 +160,18 @@ export function normaliseOrder(data: unknown): string[] {
   }
   return out;
 }
+
+/** What a device keeps for one character's Combat view and never sends to the account. */
+export interface DeviceState {
+  /** The situation chips that are on. */
+  chips: Chip[];
+}
+
+/**
+ * What the device keeps for the Combat view, as stored. The chips are the names the app knows,
+ * without repeats, in the order of `CHIPS`; anything else is dropped. Other fields are ignored.
+ */
+export function normaliseDevice(data: unknown): DeviceState {
+  const stored = isRecord(data) && Array.isArray(data.chips) ? data.chips : [];
+  return { chips: CHIPS.filter((chip) => stored.includes(chip)) };
+}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1510 tests in 56 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "The store keeps the situation chips on the device, and can give a group back to the suggested order" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 6: Situation chips at the top of Combat, and "Suggested order" in "Edit list"

The first change the player sees (spec sections 9.3, 10.1 and 10.4).

- **Three toggles in one line** at the top of Combat, under the concentration banner: "Ally is hurt", "I'm in trouble", "Lots of enemies". Tapping one raises what it is for to the top of its group, at once. A chip with nothing in Combat to raise on this character is not shown, so a Barbarian with no healing never sees "Ally is hurt".
- **"Suggested order"** on any group the player has arranged, in "Edit list". It gives that group back to the suggested order.

**Files:**
- Modify: `apps/web/src/components/ArrangeSection.tsx`
- Create: `apps/web/src/components/SituationChips.tsx`
- Create (test): `apps/web/src/components/situationchips.test.tsx`
- Modify (test): `apps/web/src/views/CombatView.test.tsx`
- Modify: `apps/web/src/views/CombatView.tsx`
- Modify: `apps/web/src/views/EditList.tsx`
- Modify (test): `apps/web/src/views/editlist.test.tsx`

**Interfaces:**
- Consumes:
  - `combatGroups(sheet, ranking)`, `usefulChips(sheet)`, `isArranged`, `type Ranking` from `@cw/rules` (Task 3).
  - The store's `chips`, `toggleChip` and `resetOrder` (Task 5).
  - `EditList`, `ArrangeSection`, `CombatView` (milestone 3).
- Produces:
  - `apps/web/src/components/SituationChips.tsx`: `SituationChips({ available, on, onToggle }: { available: Chip[]; on: Chip[]; onToggle: (chip: Chip) => void })` and `CHIP_LABEL: Record<Chip, string>`. It renders nothing when `available` is empty. Otherwise a group named "Situation" with one toggle button for each available chip; `aria-pressed` says whether it is on.
  - `EditList` takes an optional `ranking?: Ranking`. Combat passes its own; Explore passes none.
  - `ArrangeSection` takes an optional `onSuggested?: () => void`. When given, the heading row has a button that reads "Suggested order" and is named "Suggested order for {title}".
  - Part B's card sits under the chips and reads the same `ranking` that `CombatView` builds here.

- [ ] **Step 1: Write the failing tests**

Create `apps/web/src/components/situationchips.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CHIPS, type Chip } from '@cw/model';
import { describe, expect, it, vi } from 'vitest';
import { CHIP_LABEL, SituationChips } from './SituationChips';

const ALL: Chip[] = [...CHIPS];

const buttons = () => within(screen.getByRole('group', { name: 'Situation' })).getAllByRole('button');

describe('SituationChips', () => {
  it('renders nothing when no chip is available', () => {
    const { container } = render(<SituationChips available={[]} on={['ally-hurt']} onToggle={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a toggle for each chip, named as the player would say it', () => {
    render(<SituationChips available={ALL} on={[]} onToggle={() => {}} />);
    expect(buttons().map((b) => b.textContent)).toEqual(['Ally is hurt', "I'm in trouble", 'Lots of enemies']);
    expect(screen.getByRole('button', { name: 'Ally is hurt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "I'm in trouble" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lots of enemies' })).toBeInTheDocument();
    expect(CHIP_LABEL).toEqual({ 'ally-hurt': 'Ally is hurt', 'in-trouble': "I'm in trouble", 'many-enemies': 'Lots of enemies' });
  });

  it('shows only the chips that are available, in the order given', () => {
    render(<SituationChips available={['many-enemies', 'ally-hurt']} on={[]} onToggle={() => {}} />);
    expect(buttons().map((b) => b.textContent)).toEqual(['Lots of enemies', 'Ally is hurt']);
    expect(screen.queryByRole('button', { name: "I'm in trouble" })).toBeNull();
  });

  it('says which chips are on', () => {
    render(<SituationChips available={ALL} on={['in-trouble']} onToggle={() => {}} />);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('does not show a chip that is on but not available', () => {
    render(<SituationChips available={['in-trouble']} on={['ally-hurt', 'in-trouble']} onToggle={() => {}} />);
    expect(buttons().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([["I'm in trouble", 'true']]);
  });

  it('tells the caller which chip was tapped, whether it is on or off', async () => {
    const onToggle = vi.fn();
    render(<SituationChips available={ALL} on={['ally-hurt']} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole('button', { name: 'Lots of enemies' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ally is hurt' }));
    expect(onToggle.mock.calls).toEqual([['many-enemies'], ['ally-hurt']]);
  });

  it('gives every chip a tap target of full height', () => {
    render(<SituationChips available={ALL} on={['ally-hurt']} onToggle={() => {}} />);
    for (const button of buttons()) {
      expect(button).toHaveClass('min-h-11');
      expect(button).toHaveAttribute('type', 'button');
    }
  });
});
```

Apply this change to `apps/web/src/views/CombatView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -192,3 +192,98 @@ describe('Combat view', () => {
     expect(screen.getByText('Concentrating on Hex')).toBeInTheDocument();
   });
 });
+
+describe('the situation chips in Combat', () => {
+  const line = () => screen.getByRole('group', { name: 'Situation' });
+  const chips = () => within(line()).getAllByRole('button');
+  const chip = (name: string) => within(line()).getByRole('button', { name });
+  const names = (group: string) =>
+    within(screen.getByRole('region', { name: group })).getAllByRole('article').map((a) => a.getAttribute('aria-label'));
+  const arranged = (section: string) =>
+    within(screen.getByRole('region', { name: section })).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));
+
+  it('shows all three on a character with something for each to raise, and none is on', async () => {
+    await openCombat('maya');
+    expect(chips().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
+      ['Ally is hurt', 'false'], ["I'm in trouble", 'false'], ['Lots of enemies', 'false'],
+    ]);
+    expect(names('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+  });
+
+  it('raises what a chip is for at once, and puts the order back when the chip is tapped off', async () => {
+    await openCombat('maya');
+    await userEvent.click(chip('Ally is hurt'));
+    expect(chip('Ally is hurt')).toHaveAttribute('aria-pressed', 'true');
+    expect(chip("I'm in trouble")).toHaveAttribute('aria-pressed', 'false');
+    expect(names('Bonus Action')).toEqual(['Healing Word', 'Shield of Faith']);
+    expect(useStore.getState().chips).toEqual(['ally-hurt']);
+
+    await userEvent.click(chip('Ally is hurt'));
+    expect(chip('Ally is hurt')).toHaveAttribute('aria-pressed', 'false');
+    expect(names('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+    expect(useStore.getState().chips).toEqual([]);
+  });
+
+  it('shows only the chips that have something in Combat to raise', async () => {
+    await openCombat('franny');
+    expect(chips().map((b) => b.textContent)).toEqual(["I'm in trouble"]);
+  });
+
+  it('does not count a chip that is on but has nothing to raise', async () => {
+    await openCombat('franny');
+    const before = names('Action');
+    act(() => useStore.getState().toggleChip('ally-hurt'));
+    expect(chips().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([["I'm in trouble", 'false']]);
+    expect(names('Action')).toEqual(before);
+  });
+
+  it('does not move a row the player positioned by hand', async () => {
+    await openCombat('maya');
+    act(() => useStore.getState().setOrder('combat', [ability('Shield of Faith').key, ability('Healing Word').key]));
+    expect(names('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+    await userEvent.click(chip('Ally is hurt'));
+    expect(chip('Ally is hurt')).toHaveAttribute('aria-pressed', 'true');
+    expect(names('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+  });
+
+  it('turns a chip off on screen when the character takes a Short Rest', async () => {
+    await openCombat('maya');
+    await userEvent.click(chip('Ally is hurt'));
+    expect(names('Bonus Action')).toEqual(['Healing Word', 'Shield of Faith']);
+    act(() => useStore.getState().rest('short'));
+    expect(chip('Ally is hurt')).toHaveAttribute('aria-pressed', 'false');
+    expect(names('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+  });
+
+  it('stays on screen while arranging, and "Edit list" lists the rows in the raised order', async () => {
+    await openCombat('maya');
+    await userEvent.click(chip('Ally is hurt'));
+    await userEvent.click(screen.getByRole('button', { name: 'Edit list' }));
+    expect(chip('Ally is hurt')).toHaveAttribute('aria-pressed', 'true');
+    expect(arranged('Bonus Action')).toEqual(['Healing Word', 'Shield of Faith']);
+    await userEvent.click(chip('Ally is hurt'));
+    expect(arranged('Bonus Action')).toEqual(['Shield of Faith', 'Healing Word']);
+    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
+    expect(chips()).toHaveLength(3);
+  });
+
+  it('sits under the concentration banner and above the list', async () => {
+    await openCombat('maya');
+    act(() => useStore.getState().use(ability('Shield of Faith'), 'combat'));
+    const banner = screen.getByText('Concentrating on Shield of Faith');
+    const follows = (a: Node, b: Node): boolean => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
+    expect(follows(banner, line())).toBe(true);
+    expect(follows(line(), screen.getByRole('region', { name: 'Action' }))).toBe(true);
+  });
+
+  it('keeps a chip on when the view is left and opened again', async () => {
+    const record = await seed('maya');
+    const { rerender } = render(<CharacterScreen id={record.id} view="combat" />);
+    await screen.findByRole('heading', { name: record.name });
+    await userEvent.click(chip('Lots of enemies'));
+    rerender(<CharacterScreen id={record.id} view="explore" />);
+    expect(screen.queryByRole('group', { name: 'Situation' })).toBeNull();
+    rerender(<CharacterScreen id={record.id} view="combat" />);
+    expect(chip('Lots of enemies')).toHaveAttribute('aria-pressed', 'true');
+  });
+});
```

Apply this change to `apps/web/src/views/editlist.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -6,7 +6,7 @@ import type { View } from '../router';
 import { CharacterScreen } from '../screens/Character';
 import { useStore } from '../store';
 import { ability, seed } from '../test/helpers';
-import { exploreAbilities } from '@cw/rules';
+import { combatGroups, exploreAbilities } from '@cw/rules';
 import { moved } from './EditList';
 
 /**
@@ -274,6 +274,111 @@ describe('Edit list', () => {
   });
 });
 
+describe('"Suggested order"', () => {
+  const suggested = (section?: string) =>
+    screen.queryByRole('button', { name: section === undefined ? /^Suggested order/ : `Suggested order for ${section}` });
+  const BONUS = ['Hex', 'Misty Step (pact slot)', 'Misty Step (free cast)', 'Pact of the Blade: Conjure', 'Pact of the Blade: Bond'];
+  const keysOf = (group: 'action' | 'bonus'): string[] =>
+    combatGroups(useStore.getState().baseSheet ?? sheetMissing())[group].map((a) => a.key);
+
+  it('is not offered before anything is arranged', async () => {
+    await open('vlad');
+    await arrange();
+    expect(suggested()).toBeNull();
+  });
+
+  it('is offered for the group the player arranged, and for no other', async () => {
+    await open('vlad');
+    await arrange();
+    await tap('Move Hex down');
+    const offered = suggested('Bonus Action');
+    expect(offered).toBeInTheDocument();
+    expect(offered).toHaveTextContent(/^Suggested order$/);
+    expect(within(screen.getByRole('region', { name: 'Bonus Action' })).getByRole('button', { name: 'Suggested order for Bonus Action' })).toBe(offered);
+    expect(suggested('Action')).toBeNull();
+    expect(screen.getAllByRole('button', { name: /^Suggested order/ })).toHaveLength(1);
+  });
+
+  it('puts the group back in suggested order, goes away, and keeps another arranged group as it is', async () => {
+    await open('vlad');
+    const bonus = keysOf('bonus');
+    const action = keysOf('action');
+    await arrange();
+    await tap('Move Phantasmal Force down');
+    await tap('Move Hex down');
+    expect(arranged('Bonus Action')[0]).toBe('Misty Step (pact slot)');
+    expect(state().edits.order.combat.filter((key) => bonus.includes(key))).toHaveLength(bonus.length);
+
+    await tap('Suggested order for Bonus Action');
+    expect(arranged('Bonus Action')).toEqual(BONUS);
+    expect(suggested('Bonus Action')).toBeNull();
+    expect(suggested('Action')).toBeInTheDocument();
+    expect(state().edits.order.combat.filter((key) => bonus.includes(key))).toEqual([]);
+    expect(state().edits.order.combat).toEqual([action[1], action[0], ...action.slice(2)]);
+    expect(arranged('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Phantasmal Force']);
+    await done();
+    expect(played('Bonus Action')).toEqual(BONUS);
+    expect(played('Action').slice(0, 2)).toEqual(['Wurms Claw - Sword', 'Phantasmal Force']);
+  });
+
+  it('is offered again after the group is arranged again', async () => {
+    await open('vlad');
+    await arrange();
+    await tap('Move Hex down');
+    await tap('Suggested order for Bonus Action');
+    expect(state().edits.order.combat).toEqual([]);
+    await tap('Move Pact of the Blade: Bond up');
+    expect(suggested('Bonus Action')).toBeInTheDocument();
+  });
+
+  it('is still offered when the view is arranged again later', async () => {
+    await open('vlad');
+    await arrange();
+    await tap('Move Hex down');
+    await done();
+    await arrange();
+    expect(suggested('Bonus Action')).toBeInTheDocument();
+  });
+
+  it('works in Explore for its one section', async () => {
+    await open('vlad', 'explore');
+    await arrange();
+    expect(suggested()).toBeNull();
+    const before = arranged('Abilities');
+    await tap('Move Magical Cunning up');
+    expect(arranged('Abilities')).not.toEqual(before);
+    expect(state().edits.order.explore).toHaveLength(before.length);
+    await tap('Suggested order for Abilities');
+    expect(arranged('Abilities')).toEqual(before);
+    expect(state().edits.order.explore).toEqual([]);
+    expect(suggested()).toBeNull();
+  });
+
+  it('leaves the other view\'s order alone', async () => {
+    const { show } = await open('vlad');
+    await arrange();
+    await tap('Move Phantasmal Force down');
+    await done();
+    const combat = state().edits.order.combat;
+    show('explore');
+    await screen.findByRole('region', { name: 'Out of combat abilities' });
+    await arrange();
+    // Phantasmal Force is in Explore too, and Combat's arrangement of it does not count here.
+    expect(suggested()).toBeNull();
+    await tap('Move Phantasmal Force down');
+    await tap('Suggested order for Abilities');
+    expect(state().edits.order.combat).toEqual(combat);
+  });
+
+  it('is not offered on the Features page, which keeps the sheet\'s order', async () => {
+    await open('vlad', 'features');
+    await arrange();
+    await tap('Move Alert down');
+    expect(state().edits.order.features.length).toBeGreaterThan(0);
+    expect(suggested()).toBeNull();
+  });
+});
+
 describe('dragging with the keyboard', () => {
   afterEach(() => {
     vi.restoreAllMocks();
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/components/situationchips.test.tsx apps/web/src/views/CombatView.test.tsx apps/web/src/views/editlist.test.tsx
```

Expected: FAIL. There is no `SituationChips` component, Combat shows no chips, and "Edit list" has no "Suggested order" button.

- [ ] **Step 3: Write the implementation**

- **Only a chip that is on and has something to raise counts.** `CombatView` builds the ranking from the chips that are both on in the store and in `usefulChips(sheet)`. A chip can be on and not useful only after the player hides or retags what it raised.
- **The chips stay on screen while arranging,** and "Edit list" lists the rows in the order the view shows them, raised rows included. The spec says the first drag fixes a group "as shown", so a drag made with a chip on keeps the raised order for that group. "Suggested order" undoes it.
- **A chip never moves a row the player positioned.** That comes from `suggestedOrder` (Task 3); a test here holds it on screen.
- **The Features page's "Edit list" has no "Suggested order":** that page keeps the sheet's order.
- The three labels fit one line at 375 px. Each button may not wrap its text.

Replace the whole of `apps/web/src/components/ArrangeSection.tsx` with:

```tsx
import {
  DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors,
  type Announcements, type DragEndEvent, type Modifier, type UniqueIdentifier,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import { ArrangeRow } from './ArrangeRow';

/** One row of a section: an ability's or a feature's key, and the name it is known by. */
export interface ArrangeItem {
  key: string;
  label: string;
  /** What the row says, where that is not its label. */
  text?: string;
  /** Shown under the row and moved with it: a feature's options. */
  below?: ReactNode;
}

interface Props {
  title: string;
  items: ArrangeItem[];
  /** The row with `activeKey` was dropped on, or stepped onto, the row with `overKey`. Both are in this section. */
  onMove: (activeKey: string, overKey: string) => void;
  onEdit: (key: string) => void;
  onHide: (key: string) => void;
  /** When given, the heading offers "Suggested order": the player arranged this section and can give it back. */
  onSuggested?: () => void;
}

/** A dragged row moves up and down only. */
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * One group of rows that can be put in order, by dragging a row's handle or with its buttons.
 * Each section is a drag area of its own, so a row cannot leave its section.
 */
export function ArrangeSection({ title, items, onMove, onEdit, onHide, onSuggested }: Props) {
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a tap on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const keys = items.map((item) => item.key);
  const labelOf = (id: UniqueIdentifier): string => items.find((item) => item.key === id)?.label ?? 'the row';
  const place = (id: UniqueIdentifier): string => `position ${keys.indexOf(String(id)) + 1} of ${keys.length}`;

  /** What a screen reader says during a drag: the row's name, not its key. */
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${labelOf(active.id)}, at ${place(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${labelOf(active.id)} is at ${place(over.id)}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `Dropped ${labelOf(active.id)} at ${place(over.id)}.` : `Dropped ${labelOf(active.id)}.`),
    onDragCancel: ({ active }) => `Put ${labelOf(active.id)} back.`,
  };

  function dropped({ active, over }: DragEndEvent): void {
    if (over && over.id !== active.id) onMove(String(active.id), String(over.id));
  }

  return (
    <section aria-label={title} className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-slate-700">{title}</h2>
        {onSuggested ? (
          <button
            type="button"
            aria-label={`Suggested order for ${title}`}
            onClick={onSuggested}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-medium text-indigo-700"
          >
            Suggested order
          </button>
        ) : null}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[vertical]}
        accessibility={{ announcements }}
        onDragEnd={dropped}
      >
        <SortableContext items={keys} strategy={verticalListSortingStrategy}>
          <ul>
            {items.map(({ key, label, text, below }, index) => (
              <ArrangeRow
                key={key}
                id={key}
                label={label}
                text={text}
                first={index === 0}
                last={index === items.length - 1}
                onStep={(direction) => onMove(key, keys[index + direction])}
                onEdit={() => onEdit(key)}
                onHide={() => onHide(key)}
              >
                {below}
              </ArrangeRow>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  );
}
```

Create `apps/web/src/components/SituationChips.tsx`:

```tsx
import type { Chip } from '@cw/model';

/** What each situation chip says. */
export const CHIP_LABEL: Record<Chip, string> = {
  'ally-hurt': 'Ally is hurt',
  'in-trouble': "I'm in trouble",
  'many-enemies': 'Lots of enemies',
};

interface Props {
  /** The chips worth showing on this character, in the order to show them. */
  available: Chip[];
  /** The chips that are on. */
  on: Chip[];
  onToggle: (chip: Chip) => void;
}

/**
 * The situation chips: one line of toggles that say what is going on in the fight. Each says
 * whether it is on. Nothing when the character has nothing for any chip to raise.
 */
export function SituationChips({ available, on, onToggle }: Props) {
  if (available.length === 0) return null;
  return (
    <div role="group" aria-label="Situation" className="mt-3 flex gap-2">
      {available.map((chip) => {
        const pressed = on.includes(chip);
        return (
          <button
            key={chip}
            type="button"
            aria-pressed={pressed}
            onClick={() => onToggle(chip)}
            className={`min-h-11 flex-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-sm ${
              pressed ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-400 text-slate-700'
            }`}
          >
            {CHIP_LABEL[chip]}
          </button>
        );
      })}
    </div>
  );
}
```

Apply this change to `apps/web/src/views/CombatView.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,10 +1,11 @@
 import type { Ability } from '@cw/model';
-import { TIMING_LABEL, combatGroups, pools, type Sheet, type TurnTiming } from '@cw/rules';
+import { TIMING_LABEL, combatGroups, pools, usefulChips, type Ranking, type Sheet, type TurnTiming } from '@cw/rules';
 import { useMemo, useState, type ReactNode } from 'react';
 import { AbilityRow } from '../components/AbilityRow';
 import { ConcentrationBanner } from '../components/ConcentrationBanner';
 import { NotesList } from '../components/NotesList';
 import { ResourceChips } from '../components/ResourceChips';
+import { SituationChips } from '../components/SituationChips';
 import { useAbilityEdit } from '../components/useAbilityEdit';
 import { useAbilityUse } from '../components/useAbilityUse';
 import { useStore } from '../store';
@@ -42,6 +43,8 @@ function Folded({ title, count, children }: { title: string; count?: number; chi
 
 export function CombatView({ sheet }: { sheet: Sheet }) {
   const play = useStore((s) => s.play);
+  const chips = useStore((s) => s.chips);
+  const toggleChip = useStore((s) => s.toggleChip);
   const adjust = useStore((s) => s.adjust);
   const togglePill = useStore((s) => s.togglePill);
   const endConcentration = useStore((s) => s.endConcentration);
@@ -49,7 +52,10 @@ export function CombatView({ sheet }: { sheet: Sheet }) {
   const { edit, editor } = useAbilityEdit();
   /** True while the player is arranging the list instead of playing from it. */
   const [arranging, setArranging] = useState(false);
-  const groups = useMemo(() => combatGroups(sheet), [sheet]);
+  /** The chips with something in Combat to raise. Only these are shown, and only these count. */
+  const available = useMemo(() => usefulChips(sheet), [sheet]);
+  const ranking = useMemo<Ranking>(() => ({ chips: chips.filter((chip) => available.includes(chip)) }), [chips, available]);
+  const groups = useMemo(() => combatGroups(sheet, ranking), [sheet, ranking]);
   const allPools = useMemo(() => pools(sheet), [sheet]);
 
   const rows = (abilities: Ability[]): ReactNode =>
@@ -129,7 +135,9 @@ export function CombatView({ sheet }: { sheet: Sheet }) {
 
       <ConcentrationBanner sheet={sheet} concentrationKey={play.concentrationKey} onEnd={endConcentration} />
 
-      {arranging ? <EditList view="combat" sheet={sheet} onDone={() => setArranging(false)} /> : playing}
+      <SituationChips available={available} on={ranking.chips} onToggle={toggleChip} />
+
+      {arranging ? <EditList view="combat" sheet={sheet} ranking={ranking} onDone={() => setArranging(false)} /> : playing}
     </div>
   );
 }
```

Replace the whole of `apps/web/src/views/EditList.tsx` with:

```tsx
import { arrayMove } from '@dnd-kit/sortable';
import type { ViewName } from '@cw/model';
import {
  combatGroups, exploreAbilities, hiddenByDefault, isArranged, withHidden, type CombatGroupName, type Ranking, type Sheet,
} from '@cw/rules';
import { useMemo } from 'react';
import { ArrangeSection } from '../components/ArrangeSection';
import { HiddenDrawer } from '../components/HiddenDrawer';
import { rowLabel } from '../components/rowLabel';
import { useAbilityEdit } from '../components/useAbilityEdit';
import { useStore } from '../store';

/** The Combat view's groups, in the order the view shows them. */
const COMBAT_SECTIONS: { group: CombatGroupName; title: string }[] = [
  { group: 'action', title: 'Action' },
  { group: 'bonus', title: 'Bonus Action' },
  { group: 'reaction', title: 'Reaction' },
  { group: 'other', title: 'Other' },
  { group: 'free', title: 'No action needed' },
  { group: 'passive', title: 'Always on' },
  { group: 'universal', title: 'Anyone can do this' },
];

/**
 * A section's keys after the row `activeKey` is dropped on the row `overKey`: the dragged row
 * takes that place and the rows between shift by one. Unchanged when either key is not in the list.
 */
export function moved(keys: string[], activeKey: string, overKey: string): string[] {
  const from = keys.indexOf(activeKey);
  const to = keys.indexOf(overKey);
  return from < 0 || to < 0 || from === to ? keys : arrayMove(keys, from, to);
}

interface Props {
  view: ViewName;
  sheet: Sheet;
  /** What Combat's order is worked out from besides the sheet, so the rows are listed as the view shows them. */
  ranking?: Ranking;
  onDone: () => void;
}

/**
 * A view while it is being arranged: the same rows under the same headings, each with a handle
 * instead of a Use button. Rows are put in order, edited, hidden and restored here, and abilities
 * of the player's own are added. A group the player has arranged can be given back to the
 * suggested order.
 */
export function EditList({ view, sheet, ranking, onDone }: Props) {
  const edits = useStore((s) => s.edits);
  const setEdit = useStore((s) => s.setEdit);
  const setOrder = useStore((s) => s.setOrder);
  const resetOrder = useStore((s) => s.resetOrder);
  const { edit, add, editor } = useAbilityEdit();

  const sections = useMemo(() => {
    const groups = combatGroups(sheet, ranking);
    const all = view === 'combat'
      ? COMBAT_SECTIONS.map(({ group, title }) => ({ title, abilities: groups[group] }))
      : [{ title: 'Abilities', abilities: exploreAbilities(sheet) }];
    return all.filter((section) => section.abilities.length > 0);
  }, [view, sheet, ranking]);

  /** A feature that D&D Beyond hides starts hidden, so hiding and restoring record only a choice that differs. */
  const setHidden = (key: string, hidden: boolean): void =>
    setEdit(key, withHidden(edits.abilities[key], hidden, hiddenByDefault(sheet, key)));

  /** Dragging and the two buttons both end here: the whole section's keys go to the store in their new order. */
  function reorder(keys: string[], activeKey: string, overKey: string): void {
    const next = moved(keys, activeKey, overKey);
    if (next !== keys) setOrder(view, next);
  }

  return (
    <div>
      {sections.map(({ title, abilities }) => {
        const keys = abilities.map((ability) => ability.key);
        return (
          <ArrangeSection
            key={title}
            title={title}
            items={abilities.map((ability) => ({ key: ability.key, label: rowLabel(ability, sheet) }))}
            onMove={(activeKey, overKey) => reorder(keys, activeKey, overKey)}
            onEdit={(key) => edit({ key })}
            onHide={(key) => setHidden(key, true)}
            onSuggested={isArranged(sheet.layout.order[view], keys) ? () => resetOrder(view, keys) : undefined}
          />
        );
      })}

      <HiddenDrawer hidden={sheet.hidden} label={(ability) => rowLabel(ability, sheet)} onRestore={(ability) => setHidden(ability.key, false)} />

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => add(view)} className="min-h-11 flex-1 rounded-lg border border-slate-400 px-3 py-2 font-medium">
          Add an ability
        </button>
        <button type="button" onClick={onDone} className="min-h-11 flex-1 rounded-lg bg-slate-900 px-4 py-2 font-medium text-white">
          Done
        </button>
      </div>

      {editor}
    </div>
  );
}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1534 tests in 57 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Situation chips at the top of Combat, and \"Suggested order\" for a group the player arranged" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 7: The Features page says where a feature would help, and adds it with one tap

Milestone 3 left a known gap: the app never adds a feature to Combat or Explore, so a new player has to know which features matter in a fight (spec section 17). This task narrows it without breaking the rule (spec section 10.6).

- A feature that has tags and no row in play carries a label: "Useful in Combat", "Useful in Explore" or "Useful in Combat and Explore".
- The opened feature offers "Add to Combat", "Add to Explore" or both, beside "Edit". Each does exactly what ticking that "Shown in" box does.

The app still adds nothing by itself. The label is advice and the tap is the player's.

**Files:**
- Modify (test): `apps/web/src/views/FeaturesView.test.tsx`
- Modify: `apps/web/src/views/FeaturesView.tsx`

**Interfaces:**
- Consumes:
  - `usefulIn(sheet, featureKey)` from `@cw/rules` (Task 4).
  - The store's `setEdit` and `edits` (milestone 3).
  - `FeaturesView` and its `FeatureRow` (milestone 3).
- Produces:
  - On the Features page, a row's label pill and its "Add {label} to Combat" and "Add {label} to Explore" buttons. `{label}` is the name the row's "Edit {label}" button already uses, so two features with the same name are told apart the same way.
  - Nothing later tasks call.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/views/FeaturesView.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,5 +1,6 @@
-import { render, screen, within } from '@testing-library/react';
+import { act, render, screen, within } from '@testing-library/react';
 import userEvent from '@testing-library/user-event';
+import { combatGroups, combatRows, exploreAbilities } from '@cw/rules';
 import { describe, expect, it } from 'vitest';
 import type { Slug } from '../../../../test-utils/fixtures';
 import { CharacterScreen } from '../screens/Character';
@@ -135,6 +136,179 @@ describe('Features view', () => {
   });
 });
 
+describe('a feature that would help in a view', () => {
+  const state = () => useStore.getState();
+  const sheet = () => {
+    const now = state().sheet;
+    if (!now) throw new Error('no character is open');
+    return now;
+  };
+  /** The key of the feature with this name that the page lists. */
+  const key = (name: string): string => {
+    const found = sheet().featureSource.list.find((f) => f.name === name && !f.hiddenOnSheet);
+    if (!found) throw new Error(`no feature ${name}`);
+    return found.key;
+  };
+  const names = (list: { name: string }[]): string[] => list.map((a) => a.name);
+  /** What a row's "Useful in" label says; null when it has none. */
+  const useful = (article: HTMLElement): string | null => within(article).queryByText(/^Useful in /)?.textContent ?? null;
+  const adds = (article: HTMLElement): (string | null)[] =>
+    within(article).queryAllByRole('button', { name: /^Add / }).map((b) => b.getAttribute('aria-label'));
+  /** Opens a feature's row, so that its buttons are there. */
+  const openRow = (article: HTMLElement) => userEvent.click(within(article).getAllByRole('button')[0]);
+
+  it('says where a feature with tags and no row in play would help', async () => {
+    await openFeatures('franny');
+    expect(useful(row('Barbarian 3', 'Danger Sense'))).toBe('Useful in Combat');
+    expect(useful(row('Barbarian 3', 'Reckless Attack'))).toBe('Useful in Combat');
+    expect(useful(row('Barbarian 3', 'Primal Knowledge'))).toBe('Useful in Explore');
+    expect(useful(row('Barbarian 3', 'Unarmored Defense'))).toBeNull();
+    // The label sits beside the name, on the button that opens the row.
+    expect(within(row('Barbarian 3', 'Danger Sense')).getAllByRole('button')[0]).toHaveTextContent('Danger SenseUseful in Combat');
+  });
+
+  it('does not label a feature that has rows in play, and never gives a row both labels', async () => {
+    await openFeatures('franny');
+    const rage = row('Barbarian 3', 'Rage (Barbarian, level 1)');
+    expect(within(rage).getByText('In play')).toBeInTheDocument();
+    expect(useful(rage)).toBeNull();
+    for (const article of screen.getAllByRole('article')) {
+      expect(within(article).queryByText('In play') !== null && useful(article) !== null).toBe(false);
+    }
+  });
+
+  it('labels a feature the player tagged, for both views when both hold', async () => {
+    await openFeatures('vlad');
+    expect(useful(row('Feats', 'Alert'))).toBeNull();
+    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
+    expect(useful(row('Feats', 'Alert'))).toBe('Useful in Combat and Explore');
+    act(() => state().setEdit(key('Alert'), { tags: ['social'] }));
+    expect(useful(row('Feats', 'Alert'))).toBe('Useful in Explore');
+    act(() => state().setEdit(key('Alert'), { tags: [] }));
+    expect(useful(row('Feats', 'Alert'))).toBeNull();
+  });
+
+  it('offers to add the opened feature to the view it would help in, beside Edit, and adds nothing by itself', async () => {
+    await openFeatures('franny');
+    expect(screen.queryByRole('button', { name: /^Add / })).toBeNull();
+    const danger = row('Barbarian 3', 'Danger Sense');
+    await openRow(danger);
+    const add = within(danger).getByRole('button', { name: 'Add Danger Sense to Combat' });
+    expect(add).toHaveTextContent(/^Add to Combat$/);
+    expect(adds(danger)).toEqual(['Add Danger Sense to Combat']);
+    expect(within(danger).queryByRole('button', { name: 'Add Danger Sense to Explore' })).toBeNull();
+    expect(within(danger).getByRole('button', { name: 'Edit Danger Sense' })).toBeInTheDocument();
+
+    const knowledge = row('Barbarian 3', 'Primal Knowledge');
+    await openRow(knowledge);
+    expect(adds(knowledge)).toEqual(['Add Primal Knowledge to Explore']);
+    expect(within(knowledge).getByRole('button', { name: 'Add Primal Knowledge to Explore' })).toHaveTextContent(/^Add to Explore$/);
+
+    const plain = row('Barbarian 3', 'Unarmored Defense');
+    await openRow(plain);
+    expect(adds(plain)).toEqual([]);
+    const rage = row('Barbarian 3', 'Rage (Barbarian, level 1)');
+    await openRow(rage);
+    expect(adds(rage)).toEqual([]);
+    // Nothing is in a view until the player taps.
+    expect(state().edits.abilities).toEqual({});
+    expect(names(combatGroups(sheet()).passive)).toEqual([]);
+  });
+
+  it('adds the feature to Combat with one tap: the tick is stored and nothing else, and the label and the button go', async () => {
+    const record = await seed('franny');
+    const view = render(<CharacterScreen id={record.id} view="features" />);
+    await screen.findByRole('heading', { name: record.name });
+    const danger = row('Barbarian 3', 'Danger Sense');
+    await openRow(danger);
+    await userEvent.click(within(danger).getByRole('button', { name: 'Add Danger Sense to Combat' }));
+    expect(state().edits.abilities).toEqual({ [key('Danger Sense')]: { inCombat: true } });
+    expect(useful(danger)).toBeNull();
+    expect(adds(danger)).toEqual([]);
+    expect(within(danger).getByRole('button', { name: 'Edit Danger Sense' })).toBeInTheDocument();
+    expect(names(combatGroups(sheet()).passive)).toEqual(['Danger Sense']);
+
+    view.rerender(<CharacterScreen id={record.id} view="combat" />);
+    await userEvent.click(await screen.findByText('Always on (1)'));
+    const article = screen.getByRole('article', { name: 'Danger Sense' });
+    expect(article).toHaveTextContent('defence');
+    expect(article).not.toHaveTextContent('edited');
+    expect(within(article).queryByRole('button', { name: 'Use Danger Sense' })).toBeNull();
+  });
+
+  it('puts a feature the curated list gives a timing in the group for that timing', async () => {
+    const record = await seed('franny');
+    const view = render(<CharacterScreen id={record.id} view="features" />);
+    await screen.findByRole('heading', { name: record.name });
+    const reckless = row('Barbarian 3', 'Reckless Attack');
+    await openRow(reckless);
+    await userEvent.click(within(reckless).getByRole('button', { name: 'Add Reckless Attack to Combat' }));
+    expect(state().edits.abilities).toEqual({ [key('Reckless Attack')]: { inCombat: true } });
+    expect(names(combatGroups(sheet()).free)).toEqual(['Reckless Attack']);
+    expect(names(combatGroups(sheet()).passive)).toEqual([]);
+    view.rerender(<CharacterScreen id={record.id} view="combat" />);
+    await userEvent.click(await screen.findByText('No action needed (1)'));
+    expect(screen.getByRole('article', { name: 'Reckless Attack' })).toBeInTheDocument();
+  });
+
+  it('adds a feature to Explore with one tap', async () => {
+    await openFeatures('franny');
+    const knowledge = row('Barbarian 3', 'Primal Knowledge');
+    await openRow(knowledge);
+    await userEvent.click(within(knowledge).getByRole('button', { name: 'Add Primal Knowledge to Explore' }));
+    expect(state().edits.abilities).toEqual({ [key('Primal Knowledge')]: { inExplore: true } });
+    expect(useful(knowledge)).toBeNull();
+    expect(adds(knowledge)).toEqual([]);
+    expect(names(exploreAbilities(sheet()))).toContain('Primal Knowledge');
+    expect(names(combatRows(combatGroups(sheet())))).not.toContain('Primal Knowledge');
+  });
+
+  it('keeps an edit the feature already had when a view is added', async () => {
+    await openFeatures('vlad');
+    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
+    const alert = row('Feats', 'Alert');
+    await openRow(alert);
+    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Explore' }));
+    expect(state().edits.abilities).toEqual({ [key('Alert')]: { tags: ['movement'], inExplore: true } });
+  });
+
+  it('leaves the other view on offer when one of two is added', async () => {
+    await openFeatures('vlad');
+    act(() => state().setEdit(key('Alert'), { tags: ['movement'] }));
+    const alert = row('Feats', 'Alert');
+    await openRow(alert);
+    expect(adds(alert)).toEqual(['Add Alert to Combat', 'Add Alert to Explore']);
+    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Combat' }));
+    expect(useful(alert)).toBe('Useful in Explore');
+    expect(adds(alert)).toEqual(['Add Alert to Explore']);
+    await userEvent.click(within(alert).getByRole('button', { name: 'Add Alert to Explore' }));
+    expect(useful(alert)).toBeNull();
+    expect(adds(alert)).toEqual([]);
+    expect(state().edits.abilities).toEqual({ [key('Alert')]: { tags: ['movement'], inCombat: true, inExplore: true } });
+  });
+
+  it('names the button by what tells two features with one name apart', async () => {
+    await openFeatures('franny');
+    const mastery = row('Barbarian 3', 'Weapon Mastery (Barbarian, level 1)');
+    expect(useful(mastery)).toBe('Useful in Combat');
+    await openRow(mastery);
+    expect(adds(mastery)).toEqual(['Add Weapon Mastery (Barbarian, level 1) to Combat']);
+    expect(within(mastery).getByRole('button', { name: 'Edit Weapon Mastery (Barbarian, level 1)' })).toBeInTheDocument();
+  });
+
+  it('labels an option and adds it the same way', async () => {
+    await openFeatures('vlad');
+    const name = 'Increase three scores (+1 / +1 / +1)';
+    act(() => state().setEdit(key(name), { tags: ['utility'] }));
+    const option = row('Feats', name);
+    expect(useful(option)).toBe('Useful in Explore');
+    await openRow(option);
+    await userEvent.click(within(option).getByRole('button', { name: `Add ${name} to Explore` }));
+    expect(state().edits.abilities).toEqual({ [key(name)]: { tags: ['utility'], inExplore: true } });
+    expect(useful(option)).toBeNull();
+  });
+});
+
 describe('the view switch', () => {
   it('offers Combat, Explore and Features, and marks the one that is open', async () => {
     const record = await seed('vlad');
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/views/FeaturesView.test.tsx
```

Expected: FAIL. The page shows no "Useful in" label and no "Add to" button.

- [ ] **Step 3: Write the implementation**

- **"In play" wins.** A feature with rows in play shows "In play" and never a "Useful in" label, and `usefulIn` is false for it anyway.
- **The tap stores the tick and nothing else.** It reads the feature's stored edit at the moment of the tap and adds `inCombat: true` or `inExplore: true` to it, so tags the player gave the feature are kept.
- **The label follows the tags, whoever gave them.** A homebrew feature the player tagged is labelled too.
- **Where it lands** is the curated timing (Task 4): Reckless Attack goes under "No action needed", Danger Sense under "Always on".
- Once a feature is in a view, the label and the button for that view go, because `usefulIn` no longer says that view.

Replace the whole of `apps/web/src/views/FeaturesView.tsx` with:

```tsx
import type { Feature, ViewName } from '@cw/model';
import { featureLine, usefulIn, type Sheet } from '@cw/rules';
import { useMemo, useState } from 'react';
import { Description } from '../components/Description';
import { featureLabeller } from '../components/featureLabel';
import { useAbilityEdit } from '../components/useAbilityEdit';
import { useStore } from '../store';
import { FeatureEditList } from './FeatureEditList';

const VIEWS: { view: ViewName; name: string }[] = [
  { view: 'combat', name: 'Combat' },
  { view: 'explore', name: 'Explore' },
];

const PILL = 'ml-2 rounded-full px-2 py-0.5 text-xs';
const BUTTON = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-sm font-medium';

interface RowProps {
  feature: Feature;
  /** The name the row and its buttons are known by; what the row says is the plain name. */
  label: string;
  /** The views the feature would help in and is not listed in yet. */
  useful: Record<ViewName, boolean>;
  onEdit: (feature: Feature) => void;
  /** Lists the feature in a view, as ticking that "Shown in" box does. */
  onAdd: (feature: Feature, view: ViewName) => void;
}

/**
 * One feature: its name, where it comes from, and on tap the description and Edit. A feature that
 * would help in a view says so, and when opened offers to add itself there. Nothing here is used or spent.
 */
function FeatureRow({ feature, label, useful, onEdit, onAdd }: RowProps) {
  const [open, setOpen] = useState(false);
  const line = featureLine(feature);
  const helps = VIEWS.filter(({ view }) => useful[view]);
  return (
    <article aria-label={label} className="border-t border-slate-200 py-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 w-full text-left">
        <span className="font-medium">{feature.name}</span>
        {feature.playKeys.length > 0 ? (
          <span className={`${PILL} bg-indigo-50 text-indigo-900`}>In play</span>
        ) : helps.length > 0 ? (
          <span className={`${PILL} bg-emerald-50 text-emerald-900`}>{`Useful in ${helps.map(({ name }) => name).join(' and ')}`}</span>
        ) : null}
        {line ? <span className="block text-sm text-slate-600">{line}</span> : null}
      </button>
      {open ? (
        <div className="mt-2 rounded-lg bg-slate-100 p-2">
          <Description html={feature.description} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" aria-label={`Edit ${label}`} onClick={() => onEdit(feature)} className={BUTTON}>
              Edit
            </button>
            {helps.map(({ view, name }) => (
              <button key={view} type="button" aria-label={`Add ${label} to ${name}`} onClick={() => onAdd(feature, view)} className={BUTTON}>
                {`Add to ${name}`}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** What the character has: every feature on the sheet, under a heading for where it comes from. */
export function FeaturesView({ sheet }: { sheet: Sheet }) {
  const setEdit = useStore((s) => s.setEdit);
  const { edit, editor } = useAbilityEdit();
  /** True while the player is arranging the list instead of reading it. */
  const [arranging, setArranging] = useState(false);
  /** Two features with the same name are told apart by what their rows and buttons are called. */
  const labelOf = useMemo(() => featureLabeller(sheet), [sheet]);

  /** One tap stores the tick and nothing else: whatever the feature's edit already holds is kept. */
  const add = (feature: Feature, view: ViewName): void => {
    const stored = useStore.getState().edits.abilities[feature.key];
    setEdit(feature.key, { ...stored, ...(view === 'combat' ? { inCombat: true } : { inExplore: true }) });
  };

  const row = (feature: Feature) => (
    <FeatureRow key={feature.key} feature={feature} label={labelOf(feature)} useful={usefulIn(sheet, feature.key)} onEdit={edit} onAdd={add} />
  );

  if (sheet.featureSource.list.length === 0) return <p className="py-2 text-sm text-slate-600">This sheet lists no features.</p>;
  if (arranging) return <FeatureEditList sheet={sheet} onDone={() => setArranging(false)} />;

  return (
    <div>
      {sheet.features.length === 0 ? (
        <p className="py-2 text-sm text-slate-600">Every feature is hidden. "Edit list" brings them back.</p>
      ) : null}
      {sheet.features.map((group) => (
        <section key={group.key} aria-label={group.heading} className="mt-4 first:mt-0">
          <h2 className="text-sm font-medium text-slate-700">{group.heading}</h2>
          {group.items.map((item) => (
            <div key={item.feature.key}>
              {row(item.feature)}
              {item.options.length > 0 ? (
                <div role="group" aria-label={`${labelOf(item.feature)} options`} className="ml-4">
                  {item.options.map(row)}
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ))}

      <button
        type="button"
        onClick={() => setArranging(true)}
        className="mt-4 min-h-11 w-full rounded-lg border border-slate-400 px-3 py-2 font-medium"
      >
        Edit list
      </button>

      {editor}
    </div>
  );
}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1545 tests in 57 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "The Features page labels a feature that would help in a view, and adds it with one tap" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 8: A feature that already has rows in play can be shown in a view as a reminder

The question milestone 3 left open, known as the War Caster question (spec sections 5.5 and 10.4). A feat with several parts, only one of which has an ability, could not be put in Combat as a reminder of the rest: its editor offered only Hide. The owner decided on 2026-11-24 that such a feature is offered the two "Shown in" boxes and nothing else.

Task 4 made the rules list the reminder row. This task lets the player ask for it:

- The small editor of a feature with rows in play gains "Shown in" with Combat and Explore, and a line saying that a tick adds a reminder row under "Always on".
- "Edit" on that reminder row, in a view, opens the same small editor.
- A reminder row that shares its name with another row is told apart from it for a screen reader.

**Files:**
- Modify: `apps/web/src/components/FeatureEditor.tsx`
- Modify: `apps/web/src/components/rowLabel.ts`
- Modify: `apps/web/src/components/useAbilityEdit.tsx`
- Modify (test): `apps/web/src/views/featureedit.test.tsx`

**Interfaces:**
- Consumes:
  - `applyEdits` listing `featureReminder(f)` for a ticked feature with `playKeys` (Task 4).
  - `ShownIn` in `apps/web/src/components/editorFields.tsx`, `withHidden`, `rowLabel`, `useAbilityEdit`, `FeatureEditor` (milestone 3).
- Produces:
  - `FeatureEditor` saves, under the feature's key, the stored edit with `inCombat`, `inExplore` and `hidden` replaced by the form. A ticked box is stored as `true` and an unticked box is left out, so an edit with nothing in it is removed. Saving with nothing changed writes nothing.
  - `useAbilityEdit`: a key that belongs to a feature with `playKeys` opens `FeatureEditor`, whether or not its reminder row is on the sheet.
  - `rowLabel(ability, sheet)`: a reminder row that has a namesake on the sheet is labelled "{name} (feature)". A reminder row does not count as the twin of an ordinary row, so no other label changes.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/views/featureedit.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -3,6 +3,7 @@ import userEvent from '@testing-library/user-event';
 import { combatGroups, exploreAbilities } from '@cw/rules';
 import { describe, expect, it } from 'vitest';
 import type { Slug } from '../../../../test-utils/fixtures';
+import { FeatureEditor } from '../components/FeatureEditor';
 import type { View } from '../router';
 import { CharacterScreen } from '../screens/Character';
 import { useStore } from '../store';
@@ -129,12 +130,15 @@ describe('editing a feature that has no ability of its own', () => {
 });
 
 describe('editing a feature that already has rows in play', () => {
-  it('offers only Hide, and says which rows those are', async () => {
+  it('offers "Shown in" and Hide, not timing, uses, tags or roll, and says which rows those are', async () => {
     await open('vlad');
     const dialog = await edit('Feats', 'Lucky');
-    expect(dialog).toHaveTextContent('In play as: Luck Points. Change those rows where they are listed, in Combat or Explore.');
+    expect(dialog).toHaveTextContent('In play as: Luck Points. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.');
     expect(within(dialog).queryByLabelText('Timing')).toBeNull();
-    expect(within(dialog).queryByRole('checkbox', { name: 'Combat' })).toBeNull();
+    expect(within(dialog).queryByRole('checkbox', { name: 'Limited uses' })).toBeNull();
+    expect(within(dialog).queryByRole('group', { name: 'Tags' })).toBeNull();
+    expect(within(dialog).queryByLabelText('Roll')).toBeNull();
+    expect(within(dialog).getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)).toEqual(['Combat', 'Explore', 'Hide this feature']);
     await save();
     expect(edits()).toEqual({});
     // The row is still open, so its Edit button is still there.
@@ -160,6 +164,264 @@ describe('editing a feature that already has rows in play', () => {
   });
 });
 
+describe('showing a feature that already has rows in play as a reminder', () => {
+  const REMINDER_LINE = 'Ticking a box adds a reminder row under "Always on".';
+  const box = (name: string) => within(screen.getByRole('dialog')).getByRole('checkbox', { name });
+  const tick = (name: string) => userEvent.click(box(name));
+  const played = (heading: string) => within(group(heading)).getAllByRole('article').map((a) => a.getAttribute('aria-label'));
+  const arranged = (heading: string) => within(group(heading)).getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));
+  /** The feature with this name, as the sheet lists it. */
+  const feature = (name: string) => {
+    const found = sheet().featureSource.list.find((f) => f.name === name);
+    if (!found) throw new Error(`no feature ${name}`);
+    return found;
+  };
+  /** Opens a row in a play view and taps its Edit button. */
+  async function editRow(name: string) {
+    const article = screen.getByRole('article', { name });
+    await userEvent.click(within(article).getAllByRole('button')[0]);
+    await userEvent.click(within(article).getByRole('button', { name: `Edit ${name}` }));
+    return screen.getByRole('dialog');
+  }
+
+  it('offers the two "Shown in" boxes, unticked, with a line saying what ticking one does', async () => {
+    await open('danger');
+    const dialog = await edit('Feats', 'War Caster');
+    expect(within(dialog).getByRole('group', { name: 'Shown in' })).toBeInTheDocument();
+    expect(box('Combat')).not.toBeChecked();
+    expect(box('Explore')).not.toBeChecked();
+    expect(box('Hide this feature')).not.toBeChecked();
+    expect(within(dialog).getByText(REMINDER_LINE)).toBeInTheDocument();
+    expect(dialog).toHaveTextContent('In play as: Reactive Spell. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.');
+    expect(within(dialog).queryByLabelText('Timing')).toBeNull();
+    expect(within(dialog).queryByRole('button', { name: 'Back to imported' })).toBeNull();
+    // The boxes come before the line, and the line before what says where the rows are.
+    const text = dialog.textContent ?? '';
+    expect(text.indexOf('Shown in')).toBeLessThan(text.indexOf(REMINDER_LINE));
+    expect(text.indexOf(REMINDER_LINE)).toBeLessThan(text.indexOf('In play as:'));
+  });
+
+  it('lists a reminder under "Always on" when Combat is ticked, beside the feature\'s own row', async () => {
+    const { show } = await open('danger');
+    await edit('Feats', 'War Caster');
+    await tick('Combat');
+    await save();
+    expect(screen.queryByRole('dialog')).toBeNull();
+    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true } });
+    // It is still a feature that is in play, and is still on the Features page.
+    expect(within(row('Feats', 'War Caster')).getByText('In play')).toBeInTheDocument();
+
+    show('combat');
+    await userEvent.click(await screen.findByText('Always on (1)'));
+    const reminder = screen.getByRole('article', { name: 'War Caster' });
+    expect(screen.getByText('Always on (1)').closest('details')).toContainElement(reminder);
+    expect(within(reminder).queryByRole('button', { name: /^Use / })).toBeNull();
+    expect(within(reminder).queryByRole('group')).toBeNull();
+    expect(reminder).not.toHaveTextContent('edited');
+    expect(played('Reaction')).toContain('Reactive Spell');
+    expect(names(combatGroups(sheet()).passive)).toEqual(['War Caster']);
+    expect(names(exploreAbilities(sheet()))).not.toContain('War Caster');
+  });
+
+  it('opens the same small editor from the reminder row in Combat, where unticking takes the row out', async () => {
+    await open('danger', 'combat');
+    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
+    await userEvent.click(await screen.findByText('Always on (1)'));
+    const dialog = await editRow('War Caster');
+    expect(dialog).toHaveAccessibleName('Edit War Caster');
+    expect(box('Combat')).toBeChecked();
+    expect(box('Explore')).not.toBeChecked();
+    expect(within(dialog).queryByLabelText('Timing')).toBeNull();
+    expect(dialog).toHaveTextContent('In play as: Reactive Spell.');
+
+    await tick('Combat');
+    await save();
+    expect(edits()).toEqual({});
+    expect(screen.queryByRole('dialog')).toBeNull();
+    expect(screen.queryByText(/^Always on/)).toBeNull();
+    expect(screen.queryByRole('article', { name: 'War Caster' })).toBeNull();
+    expect(played('Reaction')).toContain('Reactive Spell');
+  });
+
+  it('lists the reminder in Explore when Explore is ticked', async () => {
+    const { show } = await open('danger');
+    await edit('Feats', 'War Caster');
+    await tick('Explore');
+    await save();
+    expect(edits()).toEqual({ [key('War Caster')]: { inExplore: true } });
+    expect(names(exploreAbilities(sheet()))).toContain('War Caster');
+    expect(names(combatGroups(sheet()).passive)).toEqual([]);
+    show('explore');
+    await screen.findByRole('region', { name: 'Out of combat abilities' });
+    expect(played('Out of combat abilities')).toContain('War Caster');
+    const dialog = await editRow('War Caster');
+    expect(dialog).toHaveAccessibleName('Edit War Caster');
+    expect(box('Explore')).toBeChecked();
+  });
+
+  it('stores a ticked box as true and an unticked one as absent, and keeps the rest of the stored edit', async () => {
+    await open('danger');
+    // Tags stored under such a feature's key have no effect, and are not this editor's to drop.
+    act(() => state().setEdit(key('War Caster'), { tags: ['utility'], inCombat: true, inExplore: true }));
+    await edit('Feats', 'War Caster');
+    expect(box('Combat')).toBeChecked();
+    expect(box('Explore')).toBeChecked();
+    await tick('Explore');
+    await save();
+    expect(edits()).toEqual({ [key('War Caster')]: { tags: ['utility'], inCombat: true } });
+    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
+    await tick('Combat');
+    await save();
+    expect(edits()).toEqual({ [key('War Caster')]: { tags: ['utility'] } });
+  });
+
+  it('writes nothing when it is saved with nothing changed', async () => {
+    await open('danger');
+    const untouched = state().edits;
+    await edit('Feats', 'War Caster');
+    await save();
+    expect(state().edits).toBe(untouched);
+
+    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
+    const ticked = state().edits;
+    const sheetBefore = state().sheet;
+    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
+    await save();
+    expect(state().edits).toBe(ticked);
+    expect(state().sheet).toBe(sheetBefore);
+    // A box ticked and unticked again is nothing changed too.
+    await userEvent.click(within(row('Feats', 'War Caster')).getByRole('button', { name: 'Edit War Caster' }));
+    await tick('Explore');
+    await tick('Explore');
+    await save();
+    expect(state().edits).toBe(ticked);
+  });
+
+  it('hides the feature from its editor together with its reminder, and keeps the tick', async () => {
+    const { show } = await open('danger');
+    await edit('Feats', 'War Caster');
+    await tick('Combat');
+    await tick('Hide this feature');
+    await save();
+    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true, hidden: true } });
+    expect(within(group('Feats')).queryByRole('article', { name: 'War Caster' })).toBeNull();
+    expect(names(combatGroups(sheet()).passive)).toEqual([]);
+    // Its own row is still in play: hiding a feature does not hide its rows.
+    show('combat');
+    await screen.findByRole('region', { name: 'Reaction' });
+    expect(played('Reaction')).toContain('Reactive Spell');
+  });
+
+  it('starts the Hide box from whether the feature is hidden, and can show it again', async () => {
+    await seed('danger');
+    act(() => state().setEdit(key('War Caster'), { inCombat: true, hidden: true }));
+    const view = render(<FeatureEditor feature={feature('War Caster')} onClose={() => {}} />);
+    expect(box('Hide this feature')).toBeChecked();
+    expect(box('Combat')).toBeChecked();
+    await tick('Hide this feature');
+    await save();
+    expect(edits()).toEqual({ [key('War Caster')]: { inCombat: true } });
+    view.unmount();
+
+    // A feature that D&D Beyond hides starts hidden, and showing it is what gets recorded.
+    const languages = { ...feature('Languages'), playKeys: feature('War Caster').playKeys };
+    render(<FeatureEditor feature={languages} onClose={() => {}} />);
+    expect(box('Hide this feature')).toBeChecked();
+    await tick('Hide this feature');
+    await save();
+    expect(edits()[languages.key]).toEqual({ hidden: false });
+  });
+
+  it('says so when none of its rows is on the sheet', async () => {
+    await seed('danger');
+    render(<FeatureEditor feature={{ ...feature('War Caster'), playKeys: ['no-such-row'] }} onClose={() => {}} />);
+    expect(screen.getByRole('dialog')).toHaveTextContent(
+      'This feature already has rows in play. Timing, uses, tags and roll are edited on those rows, in Combat or Explore.',
+    );
+  });
+
+  it('adds "(feature)" to the name of a reminder that shares its name with one of its own rows, and renames nothing else', async () => {
+    const { show } = await open('danger', 'combat');
+    expect(played('Bonus Action')).toEqual(['Pole Strike', 'Second Wind', 'Second Wind: Tactical Shift', 'War Bond: Summon Weapon']);
+    show('features');
+    await edit('Fighter 9', 'Second Wind');
+    await tick('Combat');
+    await save();
+    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
+
+    show('combat');
+    await userEvent.click(await screen.findByText('Always on (2)'));
+    const always = screen.getByText('Always on (2)').closest('details');
+    if (!always) throw new Error('no "Always on" group');
+    expect(within(always).getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['Second Wind (feature)', 'War Caster']);
+    // What the row says is still the feature's plain name.
+    expect(within(always).getByRole('article', { name: 'Second Wind (feature)' })).toHaveTextContent(/^Second Wind/);
+    expect(within(always).getByRole('article', { name: 'Second Wind (feature)' })).not.toHaveTextContent('(feature)');
+    expect(played('Bonus Action')).toEqual(['Pole Strike', 'Second Wind', 'Second Wind: Tactical Shift', 'War Bond: Summon Weapon']);
+    expect(within(group('Bonus Action')).getByRole('button', { name: 'Use Second Wind' })).toBeInTheDocument();
+
+    const dialog = await editRow('Second Wind (feature)');
+    expect(dialog).toHaveAccessibleName('Edit Second Wind');
+    expect(dialog).toHaveTextContent('In play as: Second Wind.');
+    expect(box('Combat')).toBeChecked();
+    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
+
+    // The ability's own Edit still opens the ordinary editor.
+    const own = await editRow('Second Wind');
+    expect(own).toHaveAccessibleName('Edit Second Wind');
+    expect(within(own).getByLabelText('Timing')).toHaveValue('bonus');
+  });
+
+  it('moves a reminder within "Always on" and hides it in Combat\'s "Edit list"; hiding hides the feature, and Restore brings back both', async () => {
+    const { show } = await open('danger', 'combat');
+    act(() => state().setEdit(key('Second Wind'), { inCombat: true }));
+    act(() => state().setEdit(key('War Caster'), { inCombat: true }));
+    await userEvent.click(screen.getByRole('button', { name: 'Edit list' }));
+    expect(arranged('Always on')).toEqual(['Second Wind (feature)', 'War Caster']);
+    expect(arranged('Bonus Action')).toContain('Second Wind');
+    await userEvent.click(screen.getByRole('button', { name: 'Move War Caster up' }));
+    expect(arranged('Always on')).toEqual(['War Caster', 'Second Wind (feature)']);
+    expect(state().edits.order.combat).toEqual([key('War Caster'), key('Second Wind')]);
+
+    await userEvent.click(screen.getByRole('button', { name: 'Edit Second Wind (feature)' }));
+    expect(screen.getByRole('dialog')).toHaveAccessibleName('Edit Second Wind');
+    expect(box('Combat')).toBeChecked();
+    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
+
+    await userEvent.click(screen.getByRole('button', { name: 'Hide Second Wind (feature)' }));
+    expect(edits()).toEqual({ [key('Second Wind')]: { inCombat: true, hidden: true }, [key('War Caster')]: { inCombat: true } });
+    expect(arranged('Always on')).toEqual(['War Caster']);
+    // Hiding the reminder does not hide or rename the feature's own row.
+    expect(arranged('Bonus Action')).toContain('Second Wind');
+    await userEvent.click(screen.getByText('Hidden (1)'));
+    expect(screen.getByRole('button', { name: 'Restore Second Wind (feature)' })).toBeInTheDocument();
+
+    show('features');
+    await screen.findByRole('region', { name: 'Feats' });
+    expect(within(group('Fighter 9')).queryByRole('article', { name: 'Second Wind' })).toBeNull();
+
+    show('combat');
+    await userEvent.click(await screen.findByRole('button', { name: 'Edit list' }));
+    await userEvent.click(screen.getByText('Hidden (1)'));
+    await userEvent.click(screen.getByRole('button', { name: 'Restore Second Wind (feature)' }));
+    expect(edits()).toEqual({ [key('Second Wind')]: { inCombat: true }, [key('War Caster')]: { inCombat: true } });
+    expect(arranged('Always on')).toEqual(['War Caster', 'Second Wind (feature)']);
+    expect(screen.queryByText(/^Hidden/)).toBeNull();
+    show('features');
+    await screen.findByRole('region', { name: 'Feats' });
+    expect(row('Fighter 9', 'Second Wind')).toBeInTheDocument();
+  });
+
+  it('still opens the ordinary editor for a feature with no rows of its own', async () => {
+    await open('vlad', 'combat');
+    act(() => state().setEdit(key('Alert'), { inCombat: true }));
+    await userEvent.click(await screen.findByText('Always on (1)'));
+    const dialog = await editRow('Alert');
+    expect(within(dialog).getByLabelText('Timing')).toHaveValue('passive');
+    expect(within(dialog).queryByText(REMINDER_LINE)).toBeNull();
+  });
+});
+
 describe('a feature\'s row in the Combat Edit list', () => {
   it('is hidden and restored there, leaving no trace of either', async () => {
     await open('vlad', 'combat');
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/views/featureedit.test.tsx
```

Expected: FAIL. The editor has no "Shown in" boxes, and "Edit" on a reminder row opens the ordinary editor.

- [ ] **Step 3: Write the implementation**

- **Why the feature is looked for first in `useAbilityEdit`.** A reminder row is on the sheet under the feature's own key, so the old order (abilities first) would open the ordinary editor for it, with timing, uses, tags and roll that have no effect on a reminder.
- **Why a reminder is not a twin.** Without that, ticking the feature Second Wind into Combat would rename the Bonus Action row to "Second Wind (limited uses)", because the two rows share a name.
- **The "Hide this feature" box now starts from whether the feature is hidden** and can un-hide it, as the ordinary editor's does. Before, it could only hide.
- **Hide on the reminder row in a view's "Edit list" hides the feature everywhere,** as it does for any feature's row (milestone 3's rule). Unticking the box is how to take it out of one view.
- A stored `inCombat: false` under such a key reads as unticked and is dropped, stored as absent, on the first save that changes anything.

One existing test changes: the editor no longer offers "only Hide", so that test now checks for the two boxes and for the paragraph's new second sentence.

Replace the whole of `apps/web/src/components/FeatureEditor.tsx` with:

```tsx
import type { AbilityEdit, Feature } from '@cw/model';
import { withHidden } from '@cw/rules';
import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import { Dialog } from './Dialog';
import { ShownIn } from './editorFields';
import { BUTTON, CHECK, PRIMARY } from './fieldStyles';
import { rowLabel } from './rowLabel';

/** What the form holds: the views the feature is a reminder in, and whether it is hidden. */
interface Draft {
  inCombat: boolean;
  inExplore: boolean;
  hidden: boolean;
}

/**
 * The editor for a feature that already has rows in play. Timing, uses, tags and roll belong to
 * those rows, which are edited where they are listed, and it says which rows they are. What it
 * offers is showing the feature in a view as a reminder beside them, and hiding it.
 */
export function FeatureEditor({ feature, onClose }: { feature: Feature; onClose: () => void }) {
  const sheet = useStore((s) => s.sheet);
  const setEdit = useStore((s) => s.setEdit);
  const stored = useStore((s) => s.edits.abilities[feature.key]);
  /** A box is ticked only where the stored edit says so: the app never lists a feature unasked. */
  const [start] = useState<Draft>(() => ({
    inCombat: stored?.inCombat === true,
    inExplore: stored?.inExplore === true,
    hidden: stored?.hidden ?? feature.hiddenOnSheet,
  }));
  const [draft, setDraft] = useState<Draft>(start);

  if (!sheet) return null;

  const all = [...sheet.abilities, ...sheet.universal, ...sheet.hidden];
  const rows = feature.playKeys.flatMap((key) => {
    const ability = all.find((a) => a.key === key);
    return ability ? [rowLabel(ability, sheet)] : [];
  });

  function save(event: FormEvent): void {
    event.preventDefault();
    const changed = draft.inCombat !== start.inCombat || draft.inExplore !== start.inExplore || draft.hidden !== start.hidden;
    if (changed) {
      // A ticked box is recorded; an unticked one is left out, so an edit with nothing in it is removed.
      const { inCombat: _combat, inExplore: _explore, ...rest } = stored ?? {};
      const shown: AbilityEdit = {
        ...rest,
        ...(draft.inCombat ? { inCombat: true } : {}),
        ...(draft.inExplore ? { inExplore: true } : {}),
      };
      setEdit(feature.key, withHidden(shown, draft.hidden, feature.hiddenOnSheet));
    }
    onClose();
  }

  return (
    <Dialog title={`Edit ${feature.name}`} onClose={onClose}>
      <form onSubmit={save} noValidate className="mt-3 space-y-4">
        <ShownIn inCombat={draft.inCombat} inExplore={draft.inExplore} onChange={(change) => setDraft({ ...draft, ...change })} />
        <p className="text-sm text-slate-600">Ticking a box adds a reminder row under "Always on".</p>

        <p className="text-sm text-slate-700">
          {rows.length > 0 ? `In play as: ${rows.join(', ')}.` : 'This feature already has rows in play.'}
          {' '}Timing, uses, tags and roll are edited on those rows, in Combat or Explore.
        </p>

        <label className={CHECK}>
          <input type="checkbox" checked={draft.hidden} onChange={(event) => setDraft({ ...draft, hidden: event.target.checked })} className="size-5" />
          <span>Hide this feature</span>
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={PRIMARY}>Save</button>
          <button type="button" onClick={onClose} className={BUTTON}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}
```

Replace the whole of `apps/web/src/components/rowLabel.ts` with:

```ts
import type { Ability } from '@cw/model';
import { costKind, type Sheet } from '@cw/rules';

/**
 * True for the key of a feature that already has rows in play. A row under such a key is the
 * feature's reminder: it stands beside those rows and is not one of them.
 */
const isReminderKey = (sheet: Sheet, key: string): boolean =>
  sheet.featureSource.list.some((f) => f.key === key && f.playKeys.length > 0);

/**
 * The name a row and its buttons are known by. It is the ability's name, with the kind of cost
 * added where another row on the sheet has the same name, listed or hidden: "Misty Step (pact
 * slot)" and "Misty Step (free cast)". Hiding one twin does not rename the other.
 *
 * A feature's reminder can share its name with one of the feature's own rows. It is then the
 * reminder that says so, "Second Wind (feature)", and the other row keeps the name it had: a
 * reminder is never the twin that adds a cost to another row's name.
 */
export function rowLabel(ability: Ability, sheet: Sheet): string {
  const namesakes = [...sheet.abilities, ...sheet.universal, ...sheet.hidden].filter((a) => a.name === ability.name && a.key !== ability.key);
  if (isReminderKey(sheet, ability.key)) return namesakes.length > 0 ? `${ability.name} (feature)` : ability.name;
  const twin = namesakes.some((a) => !isReminderKey(sheet, a.key));
  const kind = twin ? costKind(ability, sheet) : null;
  return kind === null ? ability.name : `${ability.name} (${kind})`;
}
```

Replace the whole of `apps/web/src/components/useAbilityEdit.tsx` with:

```tsx
import type { ViewName } from '@cw/model';
import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { AbilityEditor } from './AbilityEditor';
import { CustomAbilityEditor } from './CustomAbilityEditor';
import { FeatureEditor } from './FeatureEditor';

/** What the editor is open for: a row on the sheet, by key, or an ability that does not exist yet, added from a view. */
type Target = { key: string } | { add: ViewName } | null;

interface Editing {
  /** Opens the editor for an ability or a feature. */
  edit: (row: { key: string }) => void;
  /** Opens the editor for a new ability of the player's own, added from `view`. */
  add: (view: ViewName) => void;
  /** The open editor, to render once in the view. */
  editor: ReactNode;
}

/**
 * What a view needs to make Edit work. An ability the player added opens the custom ability
 * editor. A feature that already has rows in play opens the small editor that shows it in a view
 * as a reminder, or hides it; so does its reminder row, from the view that lists it. Everything
 * else opens the ordinary one: an ability from the sheet, a custom action imported from D&D
 * Beyond, and a feature with no ability of its own, which is edited as the row it would be in
 * play. The row is remembered by key, so the editor closes by itself if the row leaves the sheet
 * while it is open.
 */
export function useAbilityEdit(): Editing {
  const sheet = useStore((s) => s.sheet);
  const customs = useStore((s) => s.edits.custom);
  const [target, setTarget] = useState<Target>(null);
  const close = (): void => setTarget(null);

  const key = target !== null && 'key' in target ? target.key : null;
  // Looked for first: such a feature's reminder row is on the sheet under the feature's own key.
  const feature = sheet && key !== null
    ? sheet.featureSource.list.find((f) => f.key === key && f.playKeys.length > 0)
    : undefined;
  const ability = sheet && key !== null && !feature
    ? [...sheet.abilities, ...sheet.universal].find((a) => a.key === key) ?? sheet.featureRows[key]
    : undefined;
  const custom = ability?.source === 'custom' ? customs.find((c) => c.key === ability.key) : undefined;

  // Forget a row that has left the sheet, so its editor does not come back if the row does.
  useEffect(() => {
    if (key !== null && !ability && !feature) setTarget(null);
  }, [key, ability, feature]);

  let editor: ReactNode = null;
  if (target !== null && 'add' in target) editor = <CustomAbilityEditor custom={null} view={target.add} onClose={close} />;
  // Keyed, so that opening the editor for another row starts a new form.
  else if (custom) editor = <CustomAbilityEditor key={custom.key} custom={custom} onClose={close} />;
  else if (ability) editor = <AbilityEditor key={ability.key} ability={ability} onClose={close} />;
  else if (feature) editor = <FeatureEditor key={feature.key} feature={feature} onClose={close} />;

  return { edit: (row) => setTarget({ key: row.key }), add: (view) => setTarget({ add: view }), editor };
}
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1557 tests in 57 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "A feature that already has rows in play can be shown in a view as a reminder" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 9: Five small faults milestone 3 left

The five items under "Settle in milestone 4" in `docs/superpowers/plans/2026-11-18-milestone-3-deferred-findings.md` (spec sections 6 and 10.5). None of them touches the suggestions; they are here because Part A is the next pull request. Each is small, and each has its own tests.

1. **Import: "not a character" before "ten characters".** On a full account, pasted or uploaded JSON that is not a character at all got the ten-character message, because the store answered null for both reasons and the screen guessed. The screen now checks that the JSON is a character first.
2. **Waiting screen: "Check again" tells "not reached" from "not approved".** It said "Still waiting." in both cases. It now says "Couldn't reach your account. Try again." when the account did not answer.
3. **"Checking your account" does not flash in an ordinary sign-in.** It showed for a moment between the session arriving and the profile arriving. The screen is now empty for its first second.
4. **A session that ended before any profile was learned.** "Try again" could not help there. The screen now says to sign out and sign in again, with "Sign out" as its only button.
5. **"Remove access" asks first, and "Table" cards show the import date.**

**Files:**
- Modify: `apps/web/src/screens/Home.tsx`
- Modify: `apps/web/src/screens/Import.tsx`
- Modify: `apps/web/src/screens/Players.tsx`
- Modify: `apps/web/src/screens/Waiting.tsx`
- Modify (test): `apps/web/src/screens/auth.test.tsx`
- Modify (test): `apps/web/src/screens/home.test.tsx`
- Modify (test): `apps/web/src/screens/players.test.tsx`
- Modify (test): `apps/web/src/screens/screens.test.tsx`
- Modify (test): `apps/web/src/store.session.test.ts`
- Modify (test): `apps/web/src/store.test.ts`
- Modify: `apps/web/src/store.ts`

**Interfaces:**
- Consumes:
  - `saveImported`, `canAddCharacter`, `syncNow`, `syncState` and the session in `apps/web/src/store.ts` (milestone 3).
  - `apps/web/src/screens/{Import,Waiting,Players,Home}.tsx` (milestone 3).
- Produces:
  - `isCharacter(raw: unknown): boolean`, exported from `apps/web/src/store.ts`. True when the JSON converts to a character with a name or a class and a sheet can be built from it. It never throws and stores nothing. `saveImported` uses it, and the Import screen calls it before saving.
  - `syncNow(): Promise<boolean>` (it resolved to nothing before). True when the account said who the player is in a round that started after the call, approved or not. False when the account could not be reached, the session has ended, nobody is signed in or syncing is stopped.
  - Waiting screen copy: "Couldn't reach your account. Try again."; the heading "Sign in again" with "Your sign-in ended before your account could be checked. Sign out, then sign in again."
  - Players screen: `window.confirm("Remove {name}'s access? They can't use the app until you approve them again.")` before access is removed.
  - Home screen: a "Table" card reads "{class and level} · {owner} · Imported {date}", or without the owner where the owner's name is not known.

- [ ] **Step 1: Write the failing tests**

Apply this change to `apps/web/src/screens/auth.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -1,6 +1,6 @@
-import { render, screen, waitFor } from '@testing-library/react';
+import { act, render, screen, waitFor } from '@testing-library/react';
 import userEvent from '@testing-library/user-event';
-import { describe, expect, it, vi } from 'vitest';
+import { afterEach, describe, expect, it, vi } from 'vitest';
 import { loadRaw } from '../../../../test-utils/fixtures';
 import { memoryServer, type MemoryServer } from '../remote/memory';
 import { RemoteError, type Remote } from '../remote/types';
@@ -176,12 +176,48 @@ describe('Waiting screen', () => {
     expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled();
   });
 
-  it('says the same when the account cannot be reached, since it cannot tell which it is', async () => {
+  it('says so when the account cannot be reached, and not that it is still waiting', async () => {
     const server = await waitingApp();
     renderAt({ name: 'home' });
     server.offline = true;
     await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
-    expect(await screen.findByRole('status')).toHaveTextContent('Still waiting.');
+    expect(await screen.findByRole('status')).toHaveTextContent(/^Couldn't reach your account\. Try again\.$/);
+    expect(screen.queryByText('Still waiting.')).toBeNull();
+    expect(screen.getByRole('heading', { name: 'Waiting for your DM to approve you' })).toBeInTheDocument();
+    expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled();
+
+    server.offline = false;
+    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
+    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^Still waiting\.$/));
+    expect(screen.getAllByRole('status')).toHaveLength(1);
+  });
+
+  it('does not take the answer to an earlier check for the answer to this one', async () => {
+    const server = tableWithNewPlayer();
+    const inner = server.remote({ userId: NEW });
+    let hold = false;
+    let release: () => void = () => undefined;
+    await state().init(memoryStorage(), {
+      ...inner,
+      async profile() {
+        const profile = await inner.profile();
+        if (hold) await new Promise<void>((resolve) => { release = resolve; });
+        return profile;
+      },
+    });
+    renderAt({ name: 'home' });
+    // A sync of the app's own is running: the account has answered it, and the answer is on its way.
+    hold = true;
+    const earlier = state().syncNow();
+    await new Promise((resolve) => setTimeout(resolve, 0));
+    // The connection goes, and then the player taps.
+    hold = false;
+    server.offline = true;
+    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));
+    expect(screen.getByRole('button', { name: 'Check again' })).toBeDisabled();
+    release();
+    expect(await screen.findByRole('status')).toHaveTextContent("Couldn't reach your account. Try again.");
+    expect(await earlier).toBe(true);
   });
 
   it('asks before signing out when this device holds a character the account has never been sent', async () => {
@@ -229,9 +265,93 @@ describe('Waiting screen before the account has answered', () => {
     return { server, storage };
   }
 
-  it('says it is checking and that it needs a connection', async () => {
+  /** Shows the app and lets the first second pass, in which this screen shows nothing. */
+  function renderAfterASecond(): void {
+    vi.useFakeTimers();
+    try {
+      renderAt({ name: 'home' });
+      act(() => {
+        vi.advanceTimersByTime(1000);
+      });
+    } finally {
+      vi.useRealTimers();
+    }
+  }
+
+  afterEach(() => {
+    vi.useRealTimers();
+  });
+
+  it('shows nothing for the first second, then says it is checking', async () => {
     await uncheckedApp();
+    vi.useFakeTimers();
     renderAt({ name: 'home' });
+    expect(screen.getByRole('main')).toBeEmptyDOMElement();
+    expect(screen.queryByRole('heading')).toBeNull();
+    expect(screen.queryByRole('button')).toBeNull();
+    act(() => {
+      vi.advanceTimersByTime(999);
+    });
+    expect(screen.getByRole('main')).toBeEmptyDOMElement();
+    act(() => {
+      vi.advanceTimersByTime(1);
+    });
+    expect(screen.getByRole('heading', { level: 1, name: 'Checking your account' })).toBeInTheDocument();
+    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Try again', 'Sign out']);
+  });
+
+  it('never says it is checking when the account answers within the second, as in an ordinary sign-in', async () => {
+    const { server } = await uncheckedApp();
+    vi.useFakeTimers();
+    renderAt({ name: 'home' });
+    expect(screen.getByRole('main')).toBeEmptyDOMElement();
+    server.offline = false;
+    await act(async () => {
+      vi.advanceTimersByTime(400);
+      await state().syncNow();
+    });
+    expect(screen.getByRole('heading', { name: 'Your characters' })).toBeInTheDocument();
+    // The screen has gone, and its timer with it.
+    expect(vi.getTimerCount()).toBe(0);
+    act(() => {
+      vi.advanceTimersByTime(5000);
+    });
+    expect(screen.queryByText('Checking your account')).toBeNull();
+  });
+
+  it('goes straight to waiting for approval when the account answers "not approved" within the second', async () => {
+    const { server } = await uncheckedApp();
+    server.addUser(NEW, 'Nell');
+    vi.useFakeTimers();
+    renderAt({ name: 'home' });
+    server.offline = false;
+    await act(async () => {
+      await state().syncNow();
+    });
+    expect(screen.getByRole('heading', { name: 'Waiting for your DM to approve you' })).toBeInTheDocument();
+    act(() => {
+      vi.advanceTimersByTime(5000);
+    });
+    expect(screen.getByRole('heading', { name: 'Waiting for your DM to approve you' })).toBeInTheDocument();
+    expect(screen.queryByText('Checking your account')).toBeNull();
+  });
+
+  it('stops its timer when it goes away', async () => {
+    await uncheckedApp();
+    vi.useFakeTimers();
+    const view = renderAt({ name: 'home' });
+    // Whatever showing the app set going for "now" runs first, which leaves the screen's own timer.
+    act(() => {
+      vi.advanceTimersByTime(0);
+    });
+    expect(vi.getTimerCount()).toBe(1);
+    view.unmount();
+    expect(vi.getTimerCount()).toBe(0);
+  });
+
+  it('says it is checking and that it needs a connection', async () => {
+    await uncheckedApp();
+    renderAfterASecond();
     expect(screen.getByRole('heading', { level: 1, name: 'Checking your account' })).toBeInTheDocument();
     expect(screen.getByText('This needs a connection.')).toBeInTheDocument();
     expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Try again', 'Sign out']);
@@ -240,7 +360,7 @@ describe('Waiting screen before the account has answered', () => {
 
   it('stays there when trying again still gets no answer', async () => {
     await uncheckedApp();
-    renderAt({ name: 'home' });
+    renderAfterASecond();
     await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
     await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled());
     expect(screen.getByRole('heading', { name: 'Checking your account' })).toBeInTheDocument();
@@ -249,7 +369,7 @@ describe('Waiting screen before the account has answered', () => {
 
   it('shows the characters when trying again reaches the account', async () => {
     const { server } = await uncheckedApp();
-    renderAt({ name: 'home' });
+    renderAfterASecond();
     server.offline = false;
     await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
     expect(await screen.findByRole('heading', { name: 'Your characters' })).toBeInTheDocument();
@@ -257,10 +377,92 @@ describe('Waiting screen before the account has answered', () => {
 
   it('goes back to sign-in when the player signs out', async () => {
     const { storage } = await uncheckedApp();
+    renderAfterASecond();
+    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
+    expect(await screen.findByRole('heading', { name: 'Character Wizard' })).toBeInTheDocument();
+    expect(state().session).toBeNull();
+    expect(await storage.getMeta('session')).toBeNull();
+  });
+});
+
+describe('Waiting screen when the session ended before the account said who the player is', () => {
+  const ENDED = 'Your sign-in ended before your account could be checked. Sign out, then sign in again.';
+
+  /** A device that remembers who signed in, never learned their profile, and whose session has ended. */
+  async function endedApp(storage: AppStorage = memoryStorage()): Promise<AppStorage> {
+    await storage.setMeta('session', { userId: NEW, profile: null });
+    await state().init(storage, tableWithNewPlayer().remote());
+    return storage;
+  }
+
+  it('says to sign in again at once, with "Sign out" as the only button', async () => {
+    await endedApp();
+    expect(state()).toMatchObject({ session: { userId: NEW, profile: null }, syncState: 'signin' });
+    renderAt({ name: 'home' });
+    expect(screen.getByRole('heading', { level: 1, name: 'Sign in again' })).toBeInTheDocument();
+    expect(screen.getByText(ENDED)).toBeInTheDocument();
+    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Sign out']);
+    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveClass('min-h-11', 'bg-slate-900', 'text-white');
+    expect(screen.queryByText('Checking your account')).toBeNull();
+    expect(screen.queryByRole('link')).toBeNull();
+  });
+
+  it('turns to it when trying again finds that the session has ended', async () => {
+    const server = tableWithNewPlayer();
+    server.offline = true;
+    const storage = memoryStorage();
+    await storage.setMeta('session', { userId: NEW, profile: null });
+    const inner = server.remote({ userId: NEW });
+    let ended = false;
+    await state().init(storage, {
+      ...inner,
+      profile: () => (ended ? Promise.reject(new RemoteError('unauthorized')) : inner.profile()),
+    });
+    vi.useFakeTimers();
+    try {
+      renderAt({ name: 'home' });
+      act(() => {
+        vi.advanceTimersByTime(1000);
+      });
+    } finally {
+      vi.useRealTimers();
+    }
+    expect(screen.getByRole('heading', { name: 'Checking your account' })).toBeInTheDocument();
+    ended = true;
+    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
+    expect(await screen.findByRole('heading', { name: 'Sign in again' })).toBeInTheDocument();
+    expect(screen.getByText(ENDED)).toBeInTheDocument();
+    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
+  });
+
+  it('goes back to sign-in when the player signs out', async () => {
+    const storage = await endedApp();
     renderAt({ name: 'home' });
     await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
     expect(await screen.findByRole('heading', { name: 'Character Wizard' })).toBeInTheDocument();
+    expect(signInButton()).toBeInTheDocument();
     expect(state().session).toBeNull();
     expect(await storage.getMeta('session')).toBeNull();
   });
+
+  it('still asks before signing out when this device holds a change the account has never been sent', async () => {
+    const storage = memoryStorage();
+    await storage.putCharacter({
+      id: 'local-1', ownerId: null, ddbId: '1', name: 'Vlad', rawJson: loadRaw('vlad'),
+      importedAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-01T10:00:00.000Z', deleted: false, dirty: true,
+    });
+    await endedApp(storage);
+    renderAt({ name: 'home' });
+    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
+    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
+    await waitFor(() => expect(confirm).toHaveBeenCalledWith("Some changes haven't synced yet. Sign out and discard them?"));
+    expect(state().session?.userId).toBe(NEW);
+    expect(screen.getByRole('heading', { name: 'Sign in again' })).toBeInTheDocument();
+    expect(await storage.listCharacters()).toHaveLength(1);
+    confirm.mockReturnValue(true);
+    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
+    expect(await screen.findByRole('heading', { name: 'Character Wizard' })).toBeInTheDocument();
+    expect(await storage.listCharacters()).toEqual([]);
+    confirm.mockRestore();
+  });
 });
```

Apply this change to `apps/web/src/screens/home.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -45,6 +45,9 @@ async function asAdmin(server: MemoryServer, wrap: (remote: Remote) => Remote =
 
 const tableSection = () => screen.getByRole('region', { name: 'Table' });
 
+/** What a card says of a character imported when `stored` says, in this machine's own date format. */
+const IMPORTED = `Imported ${new Date('2026-01-01T10:00:00.000Z').toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
+
 describe('Home: whose characters are listed', () => {
   it('lists only the signed-in player\'s own under "Your characters"', async () => {
     const storage = memoryStorage();
@@ -70,15 +73,15 @@ describe('Home: whose characters are listed', () => {
     expect(listProfiles).not.toHaveBeenCalled();
   });
 
-  it('shows a table admin another player\'s character under Table, with the owner\'s name', async () => {
+  it('shows a table admin another player\'s character under Table, with the owner\'s name and the import date', async () => {
     await asAdmin(await table());
     await state().saveImported(rawWithId('minkis', 2));
     renderAt({ name: 'home' });
     expect(within(tableSection()).getByRole('heading', { level: 2, name: 'Table' })).toBeInTheDocument();
     const theirs = within(tableSection()).getByRole('link', { name: /Vlad/ });
     expect(theirs).toHaveAttribute('href', '#/c/ddb-1-user-test/combat');
-    expect(await within(theirs).findByText('Warlock 3 · Tess')).toBeInTheDocument();
-    expect(theirs).not.toHaveTextContent('Imported');
+    expect(await within(theirs).findByText(`Warlock 3 · Tess · ${IMPORTED}`)).toBeInTheDocument();
+    expect(IMPORTED).toMatch(/^Imported .*2026/);
 
     // The admin's own character stays under "Your characters", with its import date.
     expect(within(tableSection()).queryByRole('link', { name: /Minkis/ })).toBeNull();
@@ -94,7 +97,7 @@ describe('Home: whose characters are listed', () => {
     await asAdmin(server);
     expect(state().characters.map((c) => c.name)).toEqual(['Vlad', 'Minkis']);
     renderAt({ name: 'home' });
-    await within(tableSection()).findByText('Wizard 3 · Otto');
+    await within(tableSection()).findByText(`Wizard 3 · Otto · ${IMPORTED}`);
     const names = within(tableSection()).getAllByRole('link').map((link) => link.firstElementChild?.textContent);
     expect(names).toEqual(['Minkis', 'Vlad']);
   });
@@ -102,13 +105,13 @@ describe('Home: whose characters are listed', () => {
   it.each<[string, () => Promise<never[]>]>([
     ['the players cannot be loaded', () => Promise.reject(new RemoteError('offline'))],
     ['the owner is not among the players', async () => []],
-  ])('leaves the owner\'s name out when %s', async (_name, answer) => {
+  ])('leaves the owner\'s name out, and still gives the import date, when %s', async (_name, answer) => {
     const listProfiles = vi.fn(answer);
     await asAdmin(await table(), (remote) => ({ ...remote, listProfiles }));
     renderAt({ name: 'home' });
     await waitFor(() => expect(listProfiles).toHaveBeenCalledTimes(1));
     const theirs = within(tableSection()).getByRole('link', { name: /Vlad/ });
-    expect(within(theirs).getByText('Warlock 3')).toBeInTheDocument();
+    expect(within(theirs).getByText(`Warlock 3 · ${IMPORTED}`)).toBeInTheDocument();
   });
 
   it('asks for the players once, however often the screen re-renders', async () => {
@@ -119,7 +122,7 @@ describe('Home: whose characters are listed', () => {
       return { ...remote, listProfiles };
     });
     renderAt({ name: 'home' });
-    await within(tableSection()).findByText('Warlock 3 · Tess');
+    await within(tableSection()).findByText(`Warlock 3 · Tess · ${IMPORTED}`);
     await state().saveImported(rawWithId('minkis', 2));
     expect(await screen.findByRole('link', { name: /Minkis/ })).toBeInTheDocument();
     expect(listProfiles).toHaveBeenCalledTimes(1);
```

Apply this change to `apps/web/src/screens/players.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -106,14 +106,46 @@ describe('Players screen', () => {
     expect(screen.queryByRole('alert')).toBeNull();
   });
 
-  it('removes an approved player\'s access and loads the list again', async () => {
+  it('removes an approved player\'s access once the admin confirms, and loads the list again', async () => {
     const server = await playersAsAdmin();
+    const confirm = vi.fn((_message?: string) => true);
+    vi.stubGlobal('confirm', confirm);
     await userEvent.click(within(await approved()).getByRole('button', { name: 'Remove access for Tess' }));
+    expect(confirm.mock.calls).toEqual([["Remove Tess's access? They can't use the app until you approve them again."]]);
     expect(await within(await waiting()).findByRole('button', { name: 'Approve Tess' })).toBeInTheDocument();
     expect(within(await approved()).queryByRole('button')).toBeNull();
     expect(await approvedOnAccount(server, TEST_USER)).toBe(false);
   });
 
+  it('asks before removing access, and does nothing when the admin cancels', async () => {
+    const setApproved = vi.fn<Remote['setApproved']>();
+    let listProfiles = vi.fn<Remote['listProfiles']>();
+    const server = await playersAsAdmin(table(), (remote) => {
+      listProfiles = vi.fn(() => remote.listProfiles());
+      return { ...remote, listProfiles, setApproved };
+    });
+    const confirm = vi.fn((_message?: string) => false);
+    vi.stubGlobal('confirm', confirm);
+    await userEvent.click(within(await approved()).getByRole('button', { name: 'Remove access for Tess' }));
+    expect(confirm.mock.calls).toEqual([["Remove Tess's access? They can't use the app until you approve them again."]]);
+    expect(setApproved).not.toHaveBeenCalled();
+    expect(listProfiles).toHaveBeenCalledTimes(1);
+    expect(within(await approved()).getByRole('button', { name: 'Remove access for Tess' })).toBeEnabled();
+    expect(within(await waiting()).queryByRole('button', { name: 'Approve Tess' })).toBeNull();
+    expect(await approvedOnAccount(server, TEST_USER)).toBe(true);
+    expect(screen.queryByRole('alert')).toBeNull();
+  });
+
+  it('does not ask before approving', async () => {
+    const server = await playersAsAdmin();
+    const confirm = vi.fn((_message?: string) => false);
+    vi.stubGlobal('confirm', confirm);
+    await userEvent.click(within(await waiting()).getByRole('button', { name: 'Approve Nell' }));
+    expect(await within(await approved()).findByRole('button', { name: 'Remove access for Nell' })).toBeInTheDocument();
+    expect(confirm).not.toHaveBeenCalled();
+    expect(await approvedOnAccount(server, NEW)).toBe(true);
+  });
+
   it('says so when the players cannot be loaded, and loads them on "Try again"', async () => {
     const server = table();
     await state().init(memoryStorage(), server.remote({ userId: DM }));
```

Apply this change to `apps/web/src/screens/screens.test.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -237,6 +237,22 @@ describe('Import screen', () => {
     expect(useStore.getState().characters).toEqual([]);
   });
 
+  it('checks that pasted JSON is a character before it tries to save it', async () => {
+    await emptyApp();
+    const original = useStore.getState().saveImported;
+    const saveImported = vi.fn(original);
+    useStore.setState({ saveImported });
+    try {
+      renderAt({ name: 'import' });
+      fireEvent.change(screen.getByLabelText('Character JSON'), { target: { value: 'null' } });
+      await userEvent.click(screen.getByRole('button', { name: 'Use this JSON' }));
+      expect(await screen.findByRole('alert')).toHaveTextContent("That doesn't look like a D&D Beyond character.");
+      expect(saveImported).not.toHaveBeenCalled();
+    } finally {
+      useStore.setState({ saveImported: original });
+    }
+  });
+
   it('asks the account, which can refuse before the import service is called', async () => {
     const importer = vi.fn(async (_ddbId: string): Promise<ImportResult> => ({ status: 'ok', raw: loadRaw('vlad') }));
     const server = testServer({ importer });
@@ -352,6 +368,26 @@ describe('Import screen', () => {
       expect(useStore.getState().characters).toHaveLength(CHARACTER_LIMIT);
     });
 
+    it('says pasted JSON that is not a character is not one, and nothing about the limit', async () => {
+      await fullApp();
+      renderAt({ name: 'import' });
+      fireEvent.change(screen.getByLabelText('Character JSON'), { target: { value: '{"hello":"world"}' } });
+      await userEvent.click(screen.getByRole('button', { name: 'Use this JSON' }));
+      expect(await screen.findByRole('alert')).toHaveTextContent("That doesn't look like a D&D Beyond character.");
+      expect(screen.getByRole('alert')).not.toHaveTextContent(LIMIT);
+      expect(useStore.getState().characters).toHaveLength(CHARACTER_LIMIT);
+    });
+
+    it('says the same for a chosen file that is not a character', async () => {
+      await fullApp();
+      renderAt({ name: 'import' });
+      const file = new File(['[1, 2, 3]'], 'list.json', { type: 'application/json' });
+      await userEvent.upload(screen.getByLabelText('Or choose a JSON file'), file);
+      expect(await screen.findByRole('alert')).toHaveTextContent("That doesn't look like a D&D Beyond character.");
+      expect(screen.getByRole('alert')).not.toHaveTextContent(LIMIT);
+      expect(useStore.getState().characters).toHaveLength(CHARACTER_LIMIT);
+    });
+
     it('still takes pasted JSON of a character the player already has', async () => {
       await fullApp();
       renderAt({ name: 'import' });
```

Apply this change to `apps/web/src/store.session.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -357,6 +357,105 @@ describe('syncing', () => {
   });
 });
 
+describe('syncNow says whether the account answered who the player is', () => {
+  it('is true when it answered, whether or not the player is approved', async () => {
+    const server = testServer();
+    server.addUser('user-new', 'Nell');
+    await state().init(memoryStorage(), testRemote(server));
+    expect(await state().syncNow()).toBe(true);
+    await state().init(memoryStorage(), server.remote({ userId: 'user-new' }));
+    expect(state().session?.profile?.approved).toBe(false);
+    expect(await state().syncNow()).toBe(true);
+  });
+
+  it('is false while the account cannot be reached, and true again once it can', async () => {
+    const server = testServer();
+    await state().init(memoryStorage(), testRemote(server));
+    server.offline = true;
+    expect(await state().syncNow()).toBe(false);
+    expect(await state().syncNow()).toBe(false);
+    server.offline = false;
+    expect(await state().syncNow()).toBe(true);
+  });
+
+  it('is false when the session has ended, and when nobody is signed in', async () => {
+    const remote = testRemote();
+    await state().init(memoryStorage(), remote);
+    await remote.signOut();
+    expect(await state().syncNow()).toBe(false);
+    expect(state().syncState).toBe('signin');
+    await state().init(memoryStorage(), testServer().remote());
+    expect(state().session).toBeNull();
+    expect(await state().syncNow()).toBe(false);
+  });
+
+  it('is true when the account answered but the rest of the round failed', async () => {
+    const inner = testRemote();
+    let fail = false;
+    const remote: Remote = {
+      ...inner,
+      pullCharacters: (afterRev) => (fail ? Promise.reject(new RemoteError('offline')) : inner.pullCharacters(afterRev)),
+    };
+    await state().init(memoryStorage(), remote);
+    fail = true;
+    expect(await state().syncNow()).toBe(true);
+    expect(state().syncState).toBe('waiting');
+  });
+
+  it('does not count an answer from a round that was already running when it was asked', async () => {
+    const server = testServer();
+    const inner = testRemote(server);
+    let hold = false;
+    let release: () => void = () => undefined;
+    const remote: Remote = {
+      ...inner,
+      async profile() {
+        const profile = await inner.profile();
+        if (hold) await new Promise<void>((resolve) => { release = resolve; });
+        return profile;
+      },
+    };
+    await state().init(memoryStorage(), remote);
+    // A round starts and the account answers it, but the answer is held on its way back.
+    hold = true;
+    const first = state().syncNow();
+    await settle();
+    // The connection goes. A second request joins the running round and gets one more after it.
+    hold = false;
+    server.offline = true;
+    const second = state().syncNow();
+    release();
+    expect(await first).toBe(true);
+    expect(await second).toBe(false);
+  });
+
+  it('counts the round that runs after the one it joined', async () => {
+    const inner = testRemote();
+    let hold = false;
+    let release: () => void = () => undefined;
+    const remote: Remote = {
+      ...inner,
+      async profile() {
+        if (!hold) return inner.profile();
+        hold = false;
+        await new Promise<void>((resolve) => { release = resolve; });
+        throw new RemoteError('offline');
+      },
+    };
+    await state().init(memoryStorage(), remote);
+    // A round starts and is held; it will find that it cannot reach the account.
+    hold = true;
+    const first = state().syncNow();
+    await settle();
+    // A second request joins it, and the round that follows reaches the account.
+    const second = state().syncNow();
+    release();
+    expect(await second).toBe(true);
+    // That later round also started after the first request was made.
+    expect(await first).toBe(true);
+  });
+});
+
 describe('the ten-character limit', () => {
   const fill = async (storage: AppStorage) => {
     for (let i = 1; i <= CHARACTER_LIMIT; i += 1) await storage.putCharacter(stored(`ddb-${i}-user-test`, { ddbId: String(i) }));
```

Apply this change to `apps/web/src/store.test.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -2,7 +2,7 @@ import { describe, expect, it, vi } from 'vitest';
 import { emptyPlayState } from '@cw/rules';
 import { loadRaw } from '../../../test-utils/fixtures';
 import { memoryStorage, type AppStorage } from './storage';
-import { cachedSheetCount, sheetFor, useStore } from './store';
+import { cachedSheetCount, isCharacter, sheetFor, useStore } from './store';
 import { syncOnce } from './sync/engine';
 import { ability, putSavedPlay, rawWithId, savedPlay, seed, testRemote, testServer } from './test/helpers';
 
@@ -42,6 +42,49 @@ describe('init', () => {
   });
 });
 
+describe('isCharacter', () => {
+  it('is true for a character, with or without the envelope D&D Beyond wraps it in', () => {
+    expect(isCharacter(loadRaw('vlad'))).toBe(true);
+    expect(isCharacter(loadRaw('vlad').data)).toBe(true);
+  });
+
+  it('is true for JSON with a name or a class, as saving it needs', () => {
+    expect(isCharacter({ data: { id: 7, name: 'Blank' } })).toBe(true);
+    const raw = loadRaw('vlad');
+    raw.data.name = '';
+    expect(isCharacter(raw)).toBe(true);
+  });
+
+  it.each<[string, unknown]>([
+    ['an object that is not a character', { hello: 'world' }],
+    ['an envelope with nothing in it', { data: null }],
+    ['text', 'nonsense'],
+    ['a number', 42],
+    ['a list', [1, 2, 3]],
+    ['null', null],
+    ['nothing', undefined],
+  ])('is false for %s, and does not throw', (_name, raw) => {
+    expect(isCharacter(raw)).toBe(false);
+  });
+
+  it('is false, and does not throw, for a character whose sheet cannot be built', () => {
+    sheetBuild.fails = true;
+    try {
+      expect(isCharacter(loadRaw('vlad'))).toBe(false);
+    } finally {
+      sheetBuild.fails = false;
+    }
+  });
+
+  it('needs nobody signed in and stores nothing', async () => {
+    await state().init(memoryStorage(), testServer().remote());
+    expect(state().session).toBeNull();
+    expect(isCharacter(loadRaw('vlad'))).toBe(true);
+    expect(state().characters).toEqual([]);
+    expect(cachedSheetCount()).toBe(0);
+  });
+});
+
 describe('saveImported', () => {
   it('stores a new character with its name, D&D Beyond ID and raw JSON', async () => {
     const storage = memoryStorage();
```

- [ ] **Step 2: Run the tests to see them fail**

Run:

```bash
pnpm exec vitest run apps/web/src/screens/auth.test.tsx apps/web/src/screens/home.test.tsx apps/web/src/screens/players.test.tsx apps/web/src/screens/screens.test.tsx apps/web/src/store.session.test.ts apps/web/src/store.test.ts
```

Expected: FAIL. `isCharacter` is not exported yet; the waiting screen still says "Still waiting." when the account cannot be reached and still shows "Checking your account" at once; "Remove access" does not ask; the "Table" cards carry no date.

- [ ] **Step 3: Write the implementation**

- **Why `syncNow` counts rounds.** A tap on "Check again" can join a sync that is already running. That round's answer was asked for before the tap, so it must not count as the answer to this check. The store numbers each round as it starts and remembers the number of the last round in which the account answered who the player is; `syncNow` is true only when that number is higher than the round count at the tap. The scheduler already runs one more round when asked during a running one, and is not changed.
- **`isCharacter` also guards an import by link.** The check sits in the screen's `store()` step, which both paths use.
- **The quiet second is a timer per screen, not per account.** It starts when the waiting screen appears.

Existing tests that change, each because the behaviour it checks changed on purpose:

- `auth.test.tsx`: the test that expected "Still waiting." when the account could not be reached now expects the new message; the four tests of "Checking your account" wait out the quiet second first.
- `players.test.tsx`: removing access now confirms first.
- `home.test.tsx`: four tests expect the import date on a "Table" card.

Apply this change to `apps/web/src/screens/Home.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -18,9 +18,12 @@ const importedOn = (iso: string): string => {
   return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { dateStyle: 'medium' });
 };
 
+/** When a character was imported, as its card says it. */
+const imported = (character: StoredCharacter): string => `Imported ${importedOn(character.importedAt)}`;
+
 const byName = (a: StoredCharacter, b: StoredCharacter): number => a.name.localeCompare(b.name);
 
-/** One character. `detail` follows its class and level: when it was imported, or whose it is. */
+/** One character. `detail` follows its class and level: when it was imported and, under "Table", whose it is. */
 function CharacterCard({ character, detail }: { character: StoredCharacter; detail: string }) {
   const importCharacter = useStore((s) => s.importCharacter);
   const saveImported = useStore((s) => s.saveImported);
@@ -151,7 +154,7 @@ export function HomeScreen() {
       ) : (
         <ul className="mt-4 space-y-3">
           {own.map((character) => (
-            <CharacterCard key={character.id} character={character} detail={`Imported ${importedOn(character.importedAt)}`} />
+            <CharacterCard key={character.id} character={character} detail={imported(character)} />
           ))}
         </ul>
       )}
@@ -165,9 +168,12 @@ export function HomeScreen() {
         <section aria-label="Table" className="mt-8">
           <h2 className="font-medium">Table</h2>
           <ul className="mt-3 space-y-3">
-            {table.map((character) => (
-              <CharacterCard key={character.id} character={character} detail={names.get(character.ownerId ?? '') ?? ''} />
-            ))}
+            {table.map((character) => {
+              // The owner's name is left out until, or unless, the players have loaded.
+              const owner = names.get(character.ownerId ?? '');
+              const detail = owner ? `${owner} · ${imported(character)}` : imported(character);
+              return <CharacterCard key={character.id} character={character} detail={detail} />;
+            })}
           </ul>
         </section>
       )}
```

Apply this change to `apps/web/src/screens/Import.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -2,7 +2,7 @@ import { parseCharacterId } from '@cw/ddb-import';
 import { useState, type FormEvent } from 'react';
 import { IMPORT_MESSAGES, LIMIT_MESSAGE, PRIVACY_HINT } from '../import/client';
 import { navigate, routeHref } from '../router';
-import { useStore } from '../store';
+import { isCharacter, useStore } from '../store';
 import { characterId } from '../sync/engine';
 
 const NOT_A_CHARACTER = "That doesn't look like a D&D Beyond character.";
@@ -28,14 +28,16 @@ export function ImportScreen() {
 
   /** Stores the raw JSON and opens the character, or says why it could not. */
   async function store(raw: unknown): Promise<void> {
+    // Checked first, so that a full account is not told about its limit for something that is no character.
+    if (!isCharacter(raw)) return fail(NOT_A_CHARACTER);
     let record;
     try {
       record = await saveImported(raw);
     } catch {
       return fail(SAVE_FAILED);
     }
-    // Nothing was stored: the account is full, or this is not a character.
-    if (!record) return fail(canAddCharacter() ? NOT_A_CHARACTER : LIMIT_MESSAGE);
+    // It is a character, so nothing was stored because the account is full.
+    if (!record) return fail(LIMIT_MESSAGE);
     navigate({ name: 'character', id: record.id, view: 'combat' });
   }
 
```

Apply this change to `apps/web/src/screens/Players.tsx` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -54,6 +54,12 @@ export function PlayersScreen() {
     setBusy(false);
   }
 
+  /** Removing access shuts the player out of the app at once, so it asks first. Approving does not. */
+  function confirmRemove(profile: Profile): void {
+    const question = `Remove ${profile.displayName}'s access? They can't use the app until you approve them again.`;
+    if (window.confirm(question)) void change(profile.id, false);
+  }
+
   if (!isTableAdmin) {
     return (
       <main className="mx-auto max-w-md p-4">
@@ -122,7 +128,7 @@ export function PlayersScreen() {
                     <button
                       type="button"
                       aria-label={`Remove access for ${profile.displayName}`}
-                      onClick={() => void change(profile.id, false)}
+                      onClick={() => confirmRemove(profile)}
                       disabled={busy}
                       className={ROW_BUTTON}
                     >
```

Replace the whole of `apps/web/src/screens/Waiting.tsx` with:

```tsx
import { useEffect, useState } from 'react';
import { useStore } from '../store';

const PRIMARY = 'min-h-11 rounded-lg bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60';
const SECONDARY = 'min-h-11 rounded-lg border border-slate-300 px-4 py-2';

/** How long the screen shows nothing while the account has not yet said who the player is. */
const QUIET_MS = 1000;

/**
 * All that a signed-in player sees until a table admin has approved them, or, before that, until
 * the account has said who they are.
 */
export function WaitingScreen() {
  const profile = useStore((s) => s.session?.profile ?? null);
  const sessionEnded = useStore((s) => s.syncState === 'signin');
  const syncNow = useStore((s) => s.syncNow);
  const signOut = useStore((s) => s.signOut);
  const [busy, setBusy] = useState(false);
  /** What the last "Check again" found: whether the account answered. Null before one, and during one. */
  const [answered, setAnswered] = useState<boolean | null>(null);
  /** False for the first second, so that an ordinary sign-in does not flash "Checking your account". */
  const [quietOver, setQuietOver] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuietOver(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);

  async function check(): Promise<void> {
    setBusy(true);
    setAnswered(null);
    const reached = await syncNow();
    setBusy(false);
    setAnswered(reached);
  }

  // A device used before accounts existed may hold characters the account has never been sent,
  // and an unapproved player cannot send them. Signing out would remove them, so it asks first.
  async function leaveNow(): Promise<void> {
    if (await signOut()) return;
    if (window.confirm("Some changes haven't synced yet. Sign out and discard them?")) await signOut(true);
  }

  const leave = (style: string) => (
    <button type="button" onClick={() => void leaveNow()} className={style}>Sign out</button>
  );

  if (!profile && sessionEnded) {
    // Trying again cannot help: only signing in again will get an answer from the account.
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mt-6 text-xl font-semibold">Sign in again</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your sign-in ended before your account could be checked. Sign out, then sign in again.
        </p>
        <div className="mt-6 flex gap-3">{leave(PRIMARY)}</div>
      </main>
    );
  }

  if (!profile) {
    if (!quietOver) return <main className="mx-auto max-w-md p-4" />;
    return (
      <main className="mx-auto max-w-md p-4">
        <h1 className="mt-6 text-xl font-semibold">Checking your account</h1>
        <p className="mt-2 text-sm text-slate-600">This needs a connection.</p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => void check()} disabled={busy} className={PRIMARY}>Try again</button>
          {leave(SECONDARY)}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="mt-6 text-xl font-semibold">Waiting for your DM to approve you</h1>
      <p className="mt-2 text-sm text-slate-600">Signed in as {profile.displayName}.</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={() => void check()} disabled={busy} className={PRIMARY}>Check again</button>
        {leave(SECONDARY)}
      </div>
      {answered !== null && !busy ? (
        <p role="status" className="mt-3 text-sm text-slate-700">
          {answered ? 'Still waiting.' : "Couldn't reach your account. Try again."}
        </p>
      ) : null}
    </main>
  );
}
```

Apply this change to `apps/web/src/store.ts` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -75,8 +75,12 @@ export interface AppStore {
    * and `discard` is not true, it does nothing and resolves false.
    */
   signOut(discard?: boolean): Promise<boolean>;
-  /** Asks the account for this user's profile, then syncs. */
-  syncNow(): Promise<void>;
+  /**
+   * Asks the account for this user's profile, then syncs. Resolves true when the account said who
+   * the player is in a round that started after this call, approved or not; false when it could
+   * not be reached, the session has ended or nobody is signed in.
+   */
+  syncNow(): Promise<boolean>;
   listProfiles(): Promise<Profile[]>;
   setApproved(userId: string, approved: boolean): Promise<void>;
   /** Fetches a character from D&D Beyond through the account. Never rejects. */
@@ -86,7 +90,7 @@ export interface AppStore {
   /**
    * Adds a character, or replaces the signed-in player's copy of the same D&D Beyond character.
    * `replaceId` re-imports that character in place, whoever owns it. Null if `raw` is not a
-   * character, nobody is signed in, or the player already has ten.
+   * character (see `isCharacter`), nobody is signed in, or the player already has ten.
    */
   saveImported(raw: unknown, replaceId?: string): Promise<StoredCharacter | null>;
   remove(id: string): Promise<void>;
@@ -125,6 +129,10 @@ let scheduler: Scheduler | null = null;
 let localChanges = 0;
 /** Counts local changes to edits, so a read of them can tell that one happened while it was running. */
 let localEdits = 0;
+/** Counts the rounds with the account that have started. */
+let roundsStarted = 0;
+/** The latest round in which the account said who the player is. Zero when none has. */
+let roundAnswered = 0;
 
 /** One sheet per character: a re-import replaces it and a delete drops it. */
 const sheetCache = new Map<string, { importedAt: string; sheet: Sheet }>();
@@ -141,6 +149,21 @@ export function sheetFor(character: StoredCharacter): Sheet {
 /** How many sheets are cached. For tests. */
 export const cachedSheetCount = (): number => sheetCache.size;
 
+/**
+ * True when `raw` is a D&D Beyond character: it converts to something with a name or a class, and
+ * a sheet can be built from it. Never throws, whatever it is given, and stores nothing.
+ */
+export function isCharacter(raw: unknown): boolean {
+  try {
+    const converted = convertCharacter(raw);
+    if (converted.name === '' && converted.classes.length === 0) return false;
+    buildSheet(converted);
+    return true;
+  } catch {
+    return false;
+  }
+}
+
 const playItem = (state: PlayState): PlayItem => ({ spent: state.spent, concentrationKey: state.concentrationKey });
 const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
 const live = (all: StoredCharacter[]): StoredCharacter[] => all.filter((c) => !c.deleted);
@@ -429,8 +452,11 @@ export const useStore = create<AppStore>()((set, get) => {
   const runSync = async (): Promise<void> => {
     const session = get().session;
     if (!session || !remote) return;
+    roundsStarted += 1;
+    const round = roundsStarted;
     try {
       const profile = await remote.profile();
+      roundAnswered = round;
       const before = session.profile;
       if (!same(profile, before)) {
         // What this user may see has changed: fetch from the beginning.
@@ -560,7 +586,11 @@ export const useStore = create<AppStore>()((set, get) => {
     },
 
     async syncNow() {
+      // A round that is already running may have asked the account before this call. The scheduler
+      // runs one more after it, and only a round that started after this call counts.
+      const before = roundsStarted;
       await scheduler?.now();
+      return roundAnswered > before;
     },
 
     async listProfiles() {
@@ -585,9 +615,8 @@ export const useStore = create<AppStore>()((set, get) => {
 
     async saveImported(raw, replaceId) {
       const { session, characters } = get();
-      if (!session) return null;
+      if (!session || !isCharacter(raw)) return null;
       const converted = convertCharacter(raw);
-      if (converted.name === '' && converted.classes.length === 0) return null;
       const ddbId = String(converted.id);
       // An ID of 0 means the JSON had none, so it can never match a stored character.
       const id = replaceId ?? (ddbId === '0' ? newId() : characterId(ddbId, session.userId));
```

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1588 tests in 57 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Five small faults milestone 3 left: the import check, the waiting screen, Remove access and the Table cards" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 10: Check Part A at phone width, and update the README

Part A is complete in code. This task checks it in a real browser against the in-memory account, describes tags and order in the README, and records what was found. It ends with a short list for the owner, who is the only one who can check a real phone.

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/plans/2026-11-18-milestone-3-deferred-findings.md`

**Interfaces:**
- Consumes:
  - Everything in this plan.
- Produces: nothing later tasks rely on.

- [ ] **Step 1: Run the checks, then walk through Part A in a browser**

Run the three checks. Every one must pass before the walk-through.

```bash
pnpm test
```

```bash
pnpm typecheck
```

```bash
pnpm build
```

Then start the dev server and open it in a browser at 375 px wide:

```bash
pnpm dev
```

Sign in as the test player and add a character by pasting the contents of `fixtures/characters/maya.json` (the level 3 Cleric). Then walk through all of the following. Every point must hold before the task is committed. Fix what does not hold in the code of the task that owns it, with a test that fails first, and say so in the report.

The order:

1. In Combat, the Action group starts Guiding Bolt, Scorching Ray, Sacred Flame. Unarmed Strike is below every spell and weapon that deals damage. Rows show their tags, and "Channel Divinity: Turn Undead" reads control.
2. "Anyone can do this" starts Attack, Help, Disengage, Dodge.
3. The Bonus Action group reads Shield of Faith, then Healing Word.
4. Open Explore. The list starts with Mending and then holds Dash, Disengage, Hide, Influence, Search, Study and Utilize. There are no chips in Explore.

The chips:

5. Back in Combat, one line under the resources holds three toggles: "Ally is hurt", "I'm in trouble", "Lots of enemies". All three fit one line and none is pressed.
6. Tap "Ally is hurt". It fills in, the Bonus Action group becomes Healing Word, then Shield of Faith, and the Action group starts with the healing rows. Nothing else on the page changes.
7. Tap Use on Healing Word, then "Start my turn". No row changes place.
8. Tap "Lots of enemies" as well. Word of Radiance, which affects an area, goes to the top of the Action group.
9. Open Explore and tap Short Rest. Back in Combat no chip is pressed and the order is as in points 1 and 3.
10. Turn a chip on and reload the page. Sign in as the test player again and open the character: the chip is still on.

"Suggested order":

11. Tap "Edit list". The chips are still there. No group has a "Suggested order" button.
12. Tap "Move Shield of Faith down". The Bonus Action section now has a "Suggested order" button and no other section has one. Tap "Done": the group reads Healing Word, then Shield of Faith.
13. Tap "Ally is hurt" on and off. The Bonus Action group does not change, because the player arranged it. Other groups still react.
14. Tap "Edit list", then "Suggested order" in the Bonus Action section. The section goes back to Shield of Faith, then Healing Word, and the button goes.

The Features page:

15. Open Features. Disciple of Life carries "Useful in Combat". Channel Divinity and Preserve Life carry "In play" and no "Useful in" label. Spellcasting carries no label.
16. Open Disciple of Life. It offers "Edit" and "Add to Combat". Tap "Add to Combat": the label and the button go.
17. In Combat, "Always on (1)" holds Disciple of Life, tagged healing, with no Use button.

The reminder row:

18. On the Features page open Channel Divinity and tap Edit. The sheet is titled "Edit Channel Divinity" and holds "Shown in" with Combat and Explore unticked, the line `Ticking a box adds a reminder row under "Always on".`, a paragraph that starts "In play as: Channel Divinity," and ends "Timing, uses, tags and roll are edited on those rows, in Combat or Explore.", and "Hide this feature". There is no Timing field.
19. Tick Combat and save. In Combat, "Always on (2)" now also holds Channel Divinity, with no tags, no pips and no Use button. The four Channel Divinity rows under Action are unchanged.
20. Open that row and tap Edit. The same small editor opens. Untick Combat and save: the row is gone.

Everything together:

21. No button or link is shorter than 44 px, and no screen scrolls sideways, including with an editor open and with "Edit list" on.
22. The browser's console shows no errors.

- [ ] **Step 2: Write the implementation**

The README gains a "Tags and order" section and one changed line under "Editing a sheet". In the findings file, the five items under "Settle in milestone 4" are recorded as settled, a section "Milestone 4, Part A" lists what was found and left, and two lines join "Not verified in milestone 3".

If the walk-through finds something that is not fixed, add it to the findings file's new section in the same commit.

Replace the whole of `README.md` with:

```markdown
# Character Wizard

A play aid for D&D (2024 rules). It imports a character from D&D Beyond and shows what the character can do, grouped by Action, Bonus Action and Reaction, with every roll written out. Players sign in with Discord, and their characters follow them between devices.

This repository contains the import, the sheet maths, the turn engine, the web app and the database. See `docs/superpowers/specs/` for the design.

## Commands

    pnpm install
    pnpm test
    pnpm typecheck
    pnpm dev
    pnpm build
    pnpm sheet fixtures/characters/vlad.json
    pnpm fetch-character https://www.dndbeyond.com/characters/<id> <slug>

`pnpm dev` starts the app on your machine and on your local network. With no Supabase address configured it needs no account of any kind: "Continue as test player" signs in to an account held in memory, which is empty again after a reload, and the dev server answers character imports itself. Characters stay in the browser's own storage between reloads.

`fetch-character` and the app's import both need the sheet's Character Privacy set to Public.

`pnpm test` includes the database's access rules. They run on PGlite, a Postgres inside the test process, so no Docker and no Supabase project is needed.

## Accounts

- **Signing in** is by Discord, through Supabase Auth. The app stores no password and sends no email.
- **Anyone can sign in, and a new account can do nothing** until a table admin approves it on the Players screen.
- **The first table admin is made by hand,** once. Sign in on the deployed site, then in the Supabase dashboard's SQL Editor find your row with `select id, display_name from public.profiles;` and run `update public.profiles set approved = true, is_table_admin = true where id = '<your id>';`.
- **A table admin** sees every character at the table under "Table" and can open and edit any of them.
- **The device keeps its own copy** of everything, so the app opens and works without a connection. Changes are sent when one is available. Where two devices change the same thing, the later change wins.
- **Signing out** removes the device's copy.

## Editing a sheet

The imported sheet is never changed. A player's edits are stored beside it and applied each time the sheet is built, so they survive a re-import.

- **Edit** on an opened row changes one ability: when it is used, its limited uses, its tags, which views list it, its roll, and whether it is hidden. "Back to imported" removes every edit to it.
- **Edit list** at the bottom of each view is for arranging: drag a row or use its up and down buttons, hide rows, restore hidden ones, and add an ability of your own.
- Combat and Explore each keep their own order.
- **Features** lists everything the sheet says the character has. None of it is put in Combat or Explore by the app: open a feature, tap Edit, and tick Combat or Explore. It then sits under "Always on" until you give it another timing.
- The Features page has its own "Edit list" for ordering, hiding and restoring. It starts with the entries D&D Beyond hides on its own sheet already in "Hidden".
- A feature that already has rows in play (Rage, Lucky) is edited through those rows. Its own editor hides it, or ticks it into a view as a reminder row under "Always on".
- Edits sync like everything else, so a table admin can fix a player's sheet from their own device.

## Tags and order

Every row has tags that say what it is for (damage, healing, control and so on). The tags decide which rows Explore lists and what order the rows are in.

- **Where tags come from,** first that has any: the player's own edit, D&D Beyond (spells and weapons), a curated list of SRD class features in `packages/rules/src/curated-features.ts`, and the ability's own roll (an attack is damage). A sheet the curated list says nothing about, homebrew included, works as before and is tagged by its rolls and by the player.
- **Rows the player arranged come first and never move.** The rest are in suggested order: the best tag for the view, then bigger damage dice. "Edit list" has a "Suggested order" button for any group the player arranged.
- **The order is steady while playing.** Using an ability, Undo, "Start my turn" and a rest do not move a row. An edit or a situation chip does, at once.
- **Situation chips** at the top of Combat ("Ally is hurt", "I'm in trouble", "Lots of enemies") raise what the moment calls for. They are kept on the device only, and a rest turns them off.
- **The Features page** labels a feature that would help in a view ("Useful in Combat") and adds it with one tap. The app still adds nothing by itself.
- Every weight is in `packages/rules/src/settings.ts`.

## Deploying

The site is static and is built with `pnpm build` into `apps/web/dist`. It needs two values at build time, both public: `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the project's publishable key). `apps/web/.env.example` lists them.

The database is created from `supabase/migrations` with `pnpm dlx supabase db push --remote`, and the import function is deployed with `pnpm dlx supabase functions deploy import-character --use-api`. The function answers only the origins listed in its `ALLOWED_ORIGINS` secret, and only signed-in, approved players.

Never commit a Supabase address, a key, a Discord client secret or a database password.

## Packages

- `packages/model`: shared types.
- `packages/ddb-import`: converts D&D Beyond JSON into the app's `Character` format.
- `packages/rules`: calculates the sheet, the list of abilities, their tags and order, the roll lines and the turn engine.
- `apps/web`: the React app. `src/storage` is the device's copy, `src/remote` is the account (Supabase, or an in-memory stand-in), and `src/sync` moves changes between the two.
- `supabase/migrations`: the database: tables, access rules and the functions the app calls.
- `supabase/functions/import-character`: the Edge Function that fetches a public character.
- `supabase/tests`: tests of the access rules, run against the migrations.

## Licensing and attribution

This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Character Wizard is not affiliated with, endorsed by or sponsored by D&D Beyond or Wizards of the Coast.
```

Apply this change to `docs/superpowers/plans/2026-11-18-milestone-3-deferred-findings.md` (lines starting `-` are removed, lines starting `+` are added, the rest is unchanged context):

```diff
@@ -6,7 +6,7 @@ See also "Known gaps carried forward" in `2026-11-18-milestone-3-accounts-and-ov
 
 ## Settle in milestone 4 (suggestions)
 
-Found while the plan was being checked. All five are in milestone 4 Part A (spec sections 6 and 10.5, decided 2026-11-25).
+Found while the plan was being checked. All five were settled in milestone 4 Part A, Task 9 (spec sections 6 and 10.5), each with tests that fail without the fix. They are listed here as they were found.
 
 - On a full account, pasted JSON that is not a character at all gets the "ten characters" message, because the limit is checked before anything else.
 - The waiting screen says "Still waiting." both when the player is not approved and when the account could not be reached. It cannot tell which.
@@ -14,6 +14,21 @@ Found while the plan was being checked. All five are in milestone 4 Part A (spec
 - "Remove access" on the Players screen does not ask first. Approving again undoes it.
 - A card under "Table" shows the owner's name and not the import date.
 
+## Milestone 4, Part A
+
+Found while Part A's plan (`2026-11-25-milestone-4-part-a-tags-and-order.md`) was being built and checked. Smallest first. None blocks merging.
+
+- Two reminder rows with the same name are both called "{name} (feature)". The Fighter fixture has two options named Intelligence that both have rows in play; ticking both into Combat gives two rows with one accessible name. The Features page tells them apart; a view's rows do not.
+- A reminder row's editor is titled "Edit {name}", the same as the editor of its own ability row of that name.
+- The copy of a feature that D&D Beyond hides (the second Rage) has no rows in play, so if the player restores it, it reads "Useful in Combat" beside the Rage that is "In play".
+- Weapon Mastery reads "Useful in Combat" on every class that has it. It is a reminder worth having for some players and noise for others.
+- With a chip on, "Edit list" shows the raised order, and moving a row then fixes that group as shown. The raised order becomes the player's arrangement for it. "Suggested order" undoes it.
+- When the last arranged group is given back to the suggested order, the order item is stored as an empty list, not as deleted.
+- A pasted import now converts the JSON and builds the sheet three times (the screen's check, the store's check, and the sheet itself). It was measured at under a millisecond a time.
+- "Check again" on the waiting screen says "Couldn't reach your account. Try again." when the session has ended for a player whose profile is already known. Signing out and in is what helps there, and only the screen for a profile that is not yet known says so.
+- The quiet first second of "Checking your account" is timed from when the screen appears, not from when the account changes.
+- The tags in the curated list are judgements, and nothing reports a wrong one. Whoever plays a class should read its entries.
+
 ## Found by the task reviews of Part A
 
 Every task was reviewed after it was built. The reviews found thirteen faults in the plan's own code that were fixed as they were found, each with a test that fails without the fix: the in-memory account's import could throw; the database's write functions could deadlock, could report a passing failure as a permanent refusal, and counted the ten-character limit before taking their lock; claiming a device's characters at first sign-in could throw away a copy; a failed Discord sign-in was swallowed; a saved state that could not be read could be overwritten; a pill flipped during a fetch could undo another device's spending; a tap during a fetch's read-back could be lost; a damaged fetched character could throw; and a sync still running at sign-out could write a signed-out player's data back to the device.
@@ -206,6 +221,8 @@ Updated 2026-11-25. The owner ran Task 13 Step 9's five checks on real devices (
 - The automated walk-throughs ran in a desktop browser at 375 by 812 against the in-memory account, not on a phone.
 - Whether Discord sign-in returns to an app installed to an iPhone's home screen. Milestone 5 must check before install is offered.
 - Whether a successful fetch from the character service redirects. An unknown ID answers 403 directly; the import function now follows no redirects.
+- Anything in milestone 4 Part A on a real phone. Its walk-through ran in a desktop browser at 375 by 812 against the in-memory account, with taps made by script. The plan's "The owner's checks on a phone" lists what to look at.
+- The curated list's names for Druid, Monk, Paladin and Ranger, for every feature above the test sheets' levels, and for eleven of the twelve subclasses. Only Life Domain is on a test sheet. A name that does not match does no harm.
 - An offline start, end to end: sign in, wait more than an hour, turn on aeroplane mode, open the app. It should say the changes are waiting, not "Sign in again to sync", and sync by itself within about two minutes of the connection coming back, while the app is on screen (the auth library waits a minute after a renewal fails, then tries every 30 seconds). Tests cover the app's side; the auth library's side was read in its source, not run. Check it in Task 13.
 - What the screen shows between returning from Discord and the sign-in finishing. From the code, the sign-in screen shows again for a moment.
 - Dragging in "Edit list" on a real touch screen. It was checked with a mouse on the finished branch; the tests cover the keyboard and the up and down buttons.
```

- [ ] **Step 3: Finish**

Tell the owner that Part A is ready for their checks on a phone, and give them the list under "The owner's checks on a phone" below, word for word. The first nine need only the dev server and a phone on the same Wi-Fi. Record what they report, and what they leave for later, in the findings file under "Not verified in milestone 3" before the pull request is opened. Do not open the pull request, push or merge without the owner's say-so.

- [ ] **Step 4: Run everything**

Run:

```bash
pnpm test
```

```bash
pnpm typecheck
```

Expected: every test passes (1588 tests in 57 files) and the type check prints no errors.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Describe tags and order in the README and record what Part A found" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

## Done when

- `pnpm test` passes, `pnpm typecheck` is clean and `pnpm build` succeeds at the end of Task 10.
- The walk-through in Task 10 passes at 375 px wide.
- The owner has run the checks below on a phone, or has said which to leave for later. They are recorded in the findings file either way.

## The owner's checks on a phone

These cannot be run by an agent. The first group needs only the computer that runs the code and a phone on the same Wi-Fi. The second needs the deployed site, so it comes after Part A is merged and deployed.

**Before merging, on the dev server.** Run `pnpm dev`, and on the phone open the "Network" address it prints. Tap "Continue as test player" and add a character (paste a fixture's JSON, or import your own by link).

1. **The new order.** Open Combat. Under Action, your strongest damage is at the top, and Unarmed Strike is not above your spells or weapons. Under "Anyone can do this", the order starts Attack, Help.
2. **The chips.** Tap "I'm in trouble". Dodge and Disengage move to the top of "Anyone can do this" at once, and anything of yours that protects you or moves you goes to the top of its group. Tap it again and the order goes back. If the character can heal, "Ally is hurt" is there and does the same for healing; if it cannot, that chip is not shown.
3. **Chips and rests.** Turn a chip on, go to Explore and tap Short Rest. Back in Combat the chip is off.
4. **Nothing moves when you play.** Use an ability, tap Undo, tap "Start my turn". No row changes place.
5. **A finger drag in "Edit list".** Tap "Edit list", press and hold a row's handle, and drag it. It lands where you let go and cannot leave its group. This was only ever tried with a mouse.
6. **"Suggested order".** After that drag, the group has a "Suggested order" button. Tap it: the group goes back to the suggested order and the button goes.
7. **The Features page.** Some class features carry "Useful in Combat" or "Useful in Explore". Open one and tap "Add to Combat". It is in Combat, in the group that fits it, and the label is gone.
8. **The minus sign (iPhone).** In an ability's editor, set the roll to "Attack roll" and tap the attack bonus field. The keyboard must offer a minus sign. Do the same for "Ability check" on a custom ability if you have one with a check.
9. **How long a tap takes.** With your own real character open, tap Use on something. The row should change with no delay you can notice. If it lags, say roughly how long.

**After Part A is merged and deployed, on the live site.**

10. **An edit crossing devices.** On the phone, hide a row or change a tag. On a second device signed in to the same account, open the same character within a minute or two: the edit is there.
11. **The chips stay on the device.** Turn a chip on on the phone. On the second device it is off, and the row order there has not changed.
12. **An offline start.** Sign in, leave the app alone for more than an hour, turn on aeroplane mode, and open the app. It should open and say the changes are waiting, not "Sign in again to sync". Turn aeroplane mode off: within about two minutes, with the app on screen, it says "Saved to your account".

## Part B: suggested turns (outline)

Not planned in detail yet. Its plan is written when Part A is merged, because the reviews of one part change the plan of the next. No database change. Spec sections 9.4 and 10.1.

What it will build on from Part A: `score`, `Ranking` and `SUGGEST` (Task 3), `combatGroups(sheet, ranking)` for the ranking of each group, `isArranged` for "in a hand-arranged group the hand order is the ranking", `isNeverSuggested` (Task 1), the store's `chips` (Task 5), the `ranking` that `CombatView` builds (Task 6), and the `device` item, which gains `cardFolded`. Task 5 writes the whole of that item's data, so Part B must make the two writes keep each other's field.

Tasks, in order:

1. **Candidates and legality** (rules). The five best usable Actions and the five best usable Bonus Actions, plus "no Bonus Action". Usable is what the row's own Use check says. Never a candidate: an ability `isNeverSuggested` marks, and the ability being concentrated on. A pair is legal when the second step is still usable after the first is applied to a copy of the play state. The spec's examples run on the Warlock fixture: Hex plus Eldritch Blast is legal, Hex plus Arms of Hadar is not.
2. **Pair score, pairing rules and play order** (rules). Sum of the two rows plus the pairing bonus; the set-up step first; three plans, each with a different Action. The bonuses and the penalty go in `settings.ts`.
3. **Reasons** (rules). One line for each plan, in the spec's order of preference.
4. **The card's state** (store). Which plan is shown and which step is ticked, held in memory; "Start my turn" brings back plan 1; the fold kept on the device.
5. **The "Suggested turn" card** (web). Steps with the row's own Use, the tick, "Next", "1 of 3", "Nothing left to suggest this turn.", the fold. Not shown while arranging.
6. **Walk-through at phone width, README, findings.**

## Part C: learning (outline)

Not planned in detail yet. Spec sections 5.2, 9.5 and 9.6. It is the only part with a database change.

**The owner must apply one migration before Part C is merged.** It widens the check on `character_items.kind` to allow `usage` and `feedback`, and is applied with `pnpm dlx supabase db push --remote`. The old app with the new database is fine. The new app with the old database has every tally and thumb refused, so the order matters.

Tasks, in order:

1. **The migration and its tests.** One new SQL file; the access tests and the list of cases the in-memory account shares with the SQL gain the two kinds.
2. **The two item kinds on the device and in sync.** `SYNCED_KINDS` gains them; each is checked and repaired when read.
3. **The usage tally** (rules). A count that fades by half every 30 days, kept for each view; `Ranking` gains the tallies and the "not suggested" keys; `score` gains the usage term, capped at 3; an ability marked "not suggested" goes last in its group.
4. **Use adds to the tally, Undo takes it back** (store). The tallies and feedback are read once, when the character is opened.
5. **Thumbs on the card** (web and rules). Up pins the pair as plan 1; down asks "What's wrong with it?"; a brief Undo.
6. **The "Not suggested" drawer** in Combat's "Edit list", with "Suggest again".
7. **Two more reasons:** "You marked this as good." and "You use this often."
8. **Walk-through, README, findings, and the owner's checks.**

## Design points settled while this plan was built

The spec was changed to match where it said something else or said nothing. Each is cheap to change before execution.

- **Matching ignores more than case** (Task 1). A curly apostrophe counts as a straight one, and the level number D&D Beyond puts before a feature a class gives again ("6: Ability Score Improvement") is ignored. Without the second, the Fighter fixture's later Ability Score Improvements had no entry. Spec section 5.1.
- **The player's tags are final, even when there are none** (Task 1). An edit that clears every tag leaves the ability untagged; the roll does not tag it again. A custom ability with no tags is the exception and is tagged from its roll. Spec section 5.1.
- **The list holds a few of D&D Beyond's own names** (Task 2): "Core Fighter Traits", "Fighter Subclass", "Metamagic Options" and the like, marked "nothing to remember", because a sheet lists them as features and the completeness test would otherwise call them forgotten. Spec section 5.1.
- **The list has options too** (Task 2): the ten Metamagic options and the Eldritch Invocations, under their class. Spec section 5.1.
- **`isNeverSuggested` is built now and read in Part B** (Task 1), because the flag belongs with the universal actions' own data.
- **The chips stay on screen while arranging,** and "Edit list" shows the rows in the order the view shows them, raised rows included (Task 6). A drag then fixes the group as shown. Spec section 10.4.
- **A chip that is on but has nothing to raise does not count** (Task 6). It can only happen after the player hides or retags what it raised. Spec section 9.3.
- **Part A's `device` item holds `{ chips }`** (Task 5). Part B adds `cardFolded` to it. Spec section 5.3.
- **A reminder row that shares its name with one of its own rows is called "{name} (feature)"** by a screen reader (Task 8). Spec section 10.1.
- **The waiting screen's new text** (Task 9): the heading "Sign in again" and "Your sign-in ended before your account could be checked. Sign out, then sign in again." Spec section 10.5 said what the screen must do and not the words.
- **`isCharacter` also guards an import by link** (Task 9), since both paths store through one step.

## Known gaps carried forward

- Druid, Monk, Paladin and Ranger still have no fixture. Their curated names, every feature above the fixtures' levels, and eleven of the twelve subclass names were written from the SRD and have not been checked against a real sheet. A name that does not match does no harm; the feature behaves as it did before.
- The tags are judgements. A wrong one ranks a row wrongly until the player retags it or the list is corrected. Nothing reports a wrong tag back.
- D&D Beyond's own tags are taken as given, even where they look wrong (it tags Protection from Evil and Good as a debuff).
- The score has no cost in it. A spell that spends a slot can sit above a cantrip, every turn. Part B's "Next" and Part C's thumbs and tally are the answer the design gives.
- The weights are untested in play. They are all in `packages/rules/src/settings.ts`.
- Feats, species traits and backgrounds have no curated tags. They are tagged by their roll or by the player.
- A feature's reminder row comes after every tagged row in its group until the player arranges that group.
- The chips are not synced, by design: a second device does not see them.
- What the reviews of this plan's code find and leave goes in `docs/superpowers/plans/2026-11-18-milestone-3-deferred-findings.md`, under "Milestone 4, Part A".
