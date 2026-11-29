# Character Wizard: design

Date: 2026-11-11
Status: approved in conversation, awaiting written review. Milestone 2 decisions added 2026-11-11 (sections 4, 5, 6, 8, 10, 12, 15 and 17). Milestone 3 decisions added 2026-11-18 (sections 2, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15, 16 and 17). Details settled by the Part A reviews added 2026-11-19 (sections 5.2, 5.3, 10.5, 11 and 12). The Features page added 2026-11-21 (sections 2, 4, 5, 10, 13, 14, 15, 16 and 17), approved in conversation and awaiting written review. Details settled while Part B's plan was revised added 2026-11-22 (sections 5.3, 5.4, 5.5, 10.4 and 12), awaiting review. Details settled by the Part B reviews added 2026-11-22 (sections 5.4, 8, 10.1, 10.3, 10.4 and 10.6), awaiting review. Milestone 4 decisions added 2026-11-25 (sections 2, 5.1 to 5.5, 6, 8, 9, 10, 11, 12, 14, 15, 16 and 17); the owner approved the written text the same day. Details settled while milestone 4 Part A's plan was built added 2026-11-25 (sections 5.1, 5.3, 9.3, 10.1, 10.4 and 14), awaiting review.

## 1. Purpose

New players at a home D&D table struggle to follow the rules and to find a flow for how their character plays. Character Wizard imports a character from D&D Beyond and presents a simplified, phone-first view for use during play. It shows what the character can do, grouped by when they can do it, with the exact roll written out, and it suggests legal, sensible turns.

**Audience for this version:** one home table (seven players and their DM). The design must not block a later public release, where homebrew content is the norm rather than the exception.

**Rules basis:** D&D SRD 5.2 (2024 rules), licensed CC-BY-4.0.

### Design principle: general, not fitted

The app is built for any D&D Beyond character, not for the characters used to test it.

- No code may branch on a specific character, subclass, item, campaign or table.
- The converter and engine work only from D&D Beyond's general data structure and from tags.
- Real characters are fixtures: examples that prove the maths and expose edge cases. Passing the fixtures is evidence, not the goal.
- Content the app has never seen (homebrew, third-party, new sourcebooks) must still import, calculate and display. At worst its abilities start untagged and are ordered by the player's own ordering and usage.

## 2. Decisions

| Topic | Decision |
|---|---|
| Launch audience | The DM's own table first; by approval only |
| Sign-in | Discord, through Supabase Auth. Sign-in is required to use the app. No passwords and no emails |
| Who may use it | Anyone can sign in with Discord. A new account can do nothing until a table admin approves it in the app |
| Table admin | Can open and edit every character at the table, exactly as its owner can |
| Edits | A player's changes are layered over the imported sheet by ability key and survive a re-import. Playing and arranging are separate modes |
| Features | A third page, Features, lists every class and subclass feature, feat, species trait and option on the sheet, except those D&D Beyond hides on its own sheet. None of them is added to Combat or Explore by the app; the player chooses which ones are, feature by feature. Nothing is filtered out by name. From milestone 4 the page labels a feature whose tags suit a view and offers a button that adds it |
| Play tracking | The app tracks the turn (Action, Bonus Action, Reaction) and limited-use resources (spell slots, feature uses). Hit points and conditions stay on D&D Beyond or paper |
| Suggestion intelligence | Deterministic rules plus tags. No machine learning and no LLM in this version |
| Row order | Rows the player arranged come first and never move. The rest are in suggested order, which is steady during play: it is worked out when the character is opened and changes at once only for a situation chip or an edit |
| Suggested turns | A card in Combat. Each step has its own Use button, the same Use as the row's |
| Learning | A fading tally of uses for each ability, and thumbs on suggested turns. Both are stored as items beside the edits. No record of each use is kept |
| Homebrew | First-class. Every ability is tagged from one of four sources: user edits, imported data, curated SRD data or, failing those, its own roll. The engine reads only tags |
| Architecture | Client-side engine. Sheet maths and suggestions run in the browser; Supabase stores data |
| Layout | Phone first |
| Mobile path | Capacitor wrapping the web app. React Native is not planned, because it would require rewriting the UI layer |

## 3. Import check findings

A real character (level 3 Warlock, 2024 rules, homebrew subclass and homebrew weapons) was fetched on 2026-11-11 from:

```
GET https://character-service.dndbeyond.com/character/v5/character/{id}
```

This endpoint is undocumented and unofficial. Findings:

- **Privacy:** a Private sheet returns HTTP 403 with `"serverMessage": "Unauthorized Access Attempt."`. A Public sheet returns HTTP 200 and about 250 KB of JSON to a plain request with no special headers. Campaign Only is not expected to work because the request is unauthenticated.
- **Spells are fully structured:** activation type, concentration, range, save ability or attack roll, upcasting, and D&D Beyond's own purpose tags (observed: `Damage`, `Control`, `Buff`, `Debuff`, `Warding`, `Teleportation`, `Social`, `Deception`, `Combat`).
- **Official class actions are structured:** activation type and limited uses (fixed, ability-modifier based, or proficiency-bonus based) with a reset type.
- **Homebrew items are structured:** base weapon type, damage dice, properties including weapon masteries, granted modifiers (for example `+1d6 poison`), and limited uses. Rules that exist only in the description (for example level scaling) are not structured.
- **Homebrew subclass effects are structured where the author wired them up:** save bonuses, advantage, always-prepared spells, and free spell casts tied to the granting feature by `componentId`.
- **Homebrew feature timing is text only.** A feature whose description says "takes a bonus action" has no activation type and does not appear in `actions`. It needs a tag from the user.
- **No derived numbers.** Attack bonuses, save DC and slot counts are absent. `pactMagic` and `spellSlots` report zero available; the real counts come from `classes[].definition.spellRules.levelSpellSlots`.
- **Noise exists.** Sourcebook-granted actions that the player never uses appear in `actions.class` (seven "Circle Spell" entries on this character).

A second pass the same day fetched thirteen more character IDs. Seven returned data and six returned the 403 above. The eight accessible characters are all single-class and all on 2024 rules:

| Class and level | Subclass | Homebrew present |
|---|---|---|
| Barbarian 3 | Path of the Pack Queen | Subclass, item, feat, one custom action |
| Bard 3 | College of the Soloist | Subclass, item, three custom items |
| Cleric 3 | Life Domain | Item |
| Fighter 9 | Eldritch Knight | Items |
| Rogue 3 | Shadow Stalker | Subclass, item |
| Sorcerer 3 | Prophet of Flame | Subclass, feat |
| Warlock 3 | Thressia, Spirit of the Tatzelwurm | Subclass, items |
| Wizard 3 | Grandmaster | Subclass, item, two custom items |

Additional findings from the wider set:

- `customActions` and `customItems` are in use and must be converted like any other ability or item.
- Homebrew feats occur as well as homebrew subclasses and items.
- A level 9 Fighter brings Extra Attack, so the Attack action must state how many attacks it grants.

ID mappings observed across the eight characters:

| Field | Values |
|---|---|
| Ability (`statId`, `saveDcAbilityId`) | 1 Strength, 2 Dexterity, 3 Constitution, 4 Intelligence, 5 Wisdom, 6 Charisma |
| `activation.activationType` | 1 Action, 2 No Action (Font of Magic conversion), 3 Bonus Action, 4 Reaction, 6 Minute, 7 Hour, 8 Special (Action Surge, Indomitable) |
| `limitedUse.resetType` (numeric) | 1 Short Rest (Action Surge), 2 Long Rest |
| `limitedUse.resetType` (items, string) | `"LongRest"`, `"Dawn"`, `"Consumable"` |
| Spell tags | `Damage`, `Control`, `Buff`, `Debuff`, `Warding`, `Healing`, `Utility`, `Social`, `Deception`, `Detection`, `Communication`, `Exploration`, `Teleportation`, `Summoning`, `Shapechanging`, `Combat` |

Any value not listed here must be handled as unknown, not rejected: the ability is still shown, with timing `unknown` or tag `utility`.

## 4. Architecture

One TypeScript monorepo (pnpm workspaces).

| Part | Job | Depends on |
|---|---|---|
| `packages/ddb-import` | Converts raw D&D Beyond JSON into the app's `Character` format. All D&D Beyond quirks live here | Nothing |
| `packages/model` | Shared types and constants: `Character`, `Ability`, ability and skill names | Nothing |
| `packages/rules` | Sheet maths, action economy, suggestion engine. Pure functions with no network or UI code | The `Character` format |
| `apps/web` | React + Vite PWA: screens, taps, local turn state, sync | Both packages, Supabase |
| `supabase/` | Auth, Postgres tables with row-level security, one Edge Function for import | Nothing of ours |

Libraries: React, Vite, Tailwind CSS, Zustand for client state, dnd-kit for drag and drop, supabase-js, vite-plugin-pwa, Vitest.

Libraries arrive with the milestone that first uses them: supabase-js and dnd-kit in milestone 3, vite-plugin-pwa in milestone 5. Milestone 2 calls the Edge Function with a plain `fetch`.

The Edge Function's logic lives in `supabase/functions/_shared/import-handler.ts`. It is written against the web-standard `Request` and `Response` only, so Vitest tests it and the Vite dev server mounts the same handler at the same path.

The web app routes by URL hash (`#/`, `#/import`, `#/about`, `#/players`, `#/c/{id}/combat`, `#/c/{id}/explore`, `#/c/{id}/features`), so the phone's back button works and static hosting needs no rewrite rules. A character ID is percent-encoded in the route.

From milestone 3 the web app reaches Supabase only through one `Remote` interface: sign-in, profiles, sending changes, fetching changes and import. `supabaseRemote` implements it with supabase-js. `memoryRemote` implements the same rules in memory. Tests use it, and the dev server uses it when no Supabase address is configured, with a "Continue as test player" button, so local development still needs no Supabase project.

If the endpoint changes, only `ddb-import` changes. A PDF or manual-entry importer can later produce the same `Character` format.

## 5. Data model

### 5.1 The ability shape

Everything a character can do is one record type.

```ts
// 'free' covers D&D Beyond's "No Action" and "Special": usable without spending
// an Action, Bonus Action or Reaction. 'long' covers anything taking a minute or more.
type Timing = 'action' | 'bonus' | 'reaction' | 'free' | 'passive' | 'long' | 'unknown';

type Tag =
  | 'damage' | 'healing' | 'buff' | 'debuff' | 'control'
  | 'movement' | 'defence' | 'utility' | 'social';

// DamagePart.dice is a dice expression ("1d8+3") or a flat number ("4", "0").
type Roll =
  | { kind: 'attack'; bonus: number; damage: DamagePart[]; optionalDamage: DamagePart[] }
  | { kind: 'save'; ability: AbilityName; dc: number; damage: DamagePart[] }
  | { kind: 'check'; bonus: number }
  // A spell with damage but no attack roll or saving throw (Hex).
  | { kind: 'damage'; damage: DamagePart[] }
  // A feature's dice whose meaning the import does not state (Second Wind, Bardic Inspiration).
  | { kind: 'dice'; dice: string }
  | { kind: 'none' };

type Cost =
  | { kind: 'none' }
  | { kind: 'slot'; minLevel: number; pact: boolean }
  | { kind: 'uses'; resourceKey: string };

interface Ability {
  key: string;                 // stable across re-imports
  name: string;
  source: 'spell' | 'class' | 'item' | 'feat' | 'species' | 'background' | 'universal' | 'custom';
  timing: Timing;
  roll: Roll;
  cost: Cost;
  poolKey: string | null;      // a pool shown on the row and spent by hand, never by Use
  tags: Tag[];
  concentration: boolean;
  ritual: boolean;
  range: string | null;
  area: boolean;               // affects an area; from the import's area-of-effect data
  description: string;         // from the player's own sheet
  notes: string[];             // short facts shown on the row: "From {item}", "Not attuned: ..."
  tagSource: 'import' | 'curated' | 'user' | 'roll' | 'none';   // 'roll' from milestone 4
}
```

**Source:** the import cannot tell a subclass feature from a class feature, and nothing reads the difference, so both are `class`. Background actions are `background`.

**Weapon charges:** the import does not say what a weapon's charge does. A weapon whose item has a charge pool carries that pool's key in `poolKey`. The row shows the pool as pips that the player taps; Use on the weapon spends only the Action.

**Item-granted spells:** the cost is one charge of the item if the item has a pool, otherwise a spell slot if D&D Beyond flags the spell as slot-using, otherwise nothing. The row carries the note "From {item}".

**Unattuned items:** an equipped weapon that needs attunement and is not attuned has no magic bonus, no extra damage and no charge pool, and carries the note "Not attuned: magic properties are off".

**Ability key:** `{kind}:{definitionId}:{grantingComponentId or "base"}`. Spells add a fourth part, `slot`, `free`, `atwill` or `item`, because one feature can grant the same spell twice with different costs: Misty Step cast with a slot and Misty Step cast free through a subclass feature. Every spell granted by an item uses `item`, whatever D&D Beyond's slot flag says. An ability created in the app has the key `own:{uuid}`.

**Key collisions:** edits are stored by key from milestone 3, so two different things must never share one. When two inventory entries or two actions produce the same key, the first keeps it and each later one gets `#2`, `#3` and so on, in sheet order; both are shown, each with its own pool. Spells differ: two spell entries with the same key are one grant listed twice, and only the first is kept. An action with neither an ID nor a name is keyed by a hash of its description and activation, not by its position, so reordering on D&D Beyond does not detach its edits.

**Tag mapping from D&D Beyond spell tags:** `Damage`→damage, `Healing`→healing, `Buff`→buff, `Debuff`→debuff, `Control`→control, `Teleportation`→movement, `Warding`→defence, `Social` and `Deception`→social, `Combat`→ignored, anything else→utility.

**Curated data** (shipped in `packages/rules`, written from SRD 5.2):

- The universal actions: Attack, Dash, Disengage, Dodge, Help, Hide, Influence, Magic, Ready, Search, Study, Utilize.
- Purpose tags for every class feature, levels 1 to 20, of all twelve SRD classes (Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock, Wizard) and the one subclass the SRD includes for each.
- The pairing rules in section 9.

A feature with no curated entry and no D&D Beyond tags starts untagged, unless its roll says otherwise (below); this is the normal path for non-SRD subclasses, third-party content and homebrew.

**Where tags come from (milestone 4).** An ability's tags come from the first of these that has any, and `tagSource` says which:

1. `user`: the player's own edit (section 5.4).
2. `import`: D&D Beyond's tags, on spells and weapons.
3. `curated`: the curated list.
4. `roll`: an ability left untagged whose roll is an attack, a save with damage, or damage only is tagged damage.

An edit that sets the tags decides them, even when it sets none: that is how a player removes a tag the roll gave. An ability the player added (section 5.4) is the exception. Its editor cannot tell "none chosen" from "not looked at", so one with no tags is tagged from its roll like any other.

**The curated list (milestone 4)** is one data file in `packages/rules`. It holds names and tags, and no rules text and no D&D Beyond ID.

```ts
interface CuratedFeature {
  origin: string;                 // the class or subclass by name: "Cleric", "Life Domain"
  feature: string;                // the feature by its SRD name: "Channel Divinity"
  tags: Tag[];                    // empty: nothing to remember at the table
  timing?: Timing;                // where an added feature lands; absent means passive
  rows?: Record<string, Tag[]>;   // tags for one of the feature's rows, by words in the row's name
}
```

- **Matching:** an entry matches a class or subclass feature, or an option under one, whose `originName` and `name` equal the entry's `origin` and `feature`. Case and surrounding spaces are ignored, and so is the level number D&D Beyond puts before a feature a class gives more than once ("6: Ability Score Improvement"). A curly apostrophe counts as a straight one. The match is on the sheet's own names; in the eight fixtures a class feature's name is the SRD's (Rage, Second Wind, Channel Divinity, Font of Magic).
- **Reaching the rows:** D&D Beyond names action rows in its own way ("Rage (Enter)", "Channel Divinity: Divine Spark"), so rows are not matched by name. An entry's tags go to each action in the feature's `playKeys` (section 5.5). A spell in `playKeys` keeps D&D Beyond's tags.
- **Several rows of different purpose:** `rows` gives tags to the row whose name contains the given words ("Turn Undead": control), and the feature's other rows take the entry's own tags.
- **The feature itself** takes the entry's tags and timing. They decide its label on the Features page (section 10.6) and where its row lands when the player adds it to a view (section 5.5).
- **Nothing to remember:** an entry with no tags records that the feature was looked at and left untagged on purpose: its effect is already in the sheet's numbers (Unarmored Defense) or it is bookkeeping (Ability Score Improvement). A test can then tell a feature left out on purpose from one forgotten (section 14). D&D Beyond lists a few bookkeeping entries of its own as features ("Core Fighter Traits", "Fighter Subclass", "Metamagic Options"); the list holds those names too, marked the same way.
- **Options:** the list has the options the SRD gives a class: the Metamagic options and the Eldritch Invocations, each under its class.
- **The universal actions** carry tags in their own data: Attack is damage; Dash is movement; Disengage is movement and defence; Dodge is defence; Help is buff; Hide is defence and utility; Influence is social; Search, Study and Utilize are utility; Magic and Ready have none. Attack, Magic and Ready stand for other rows and are marked as never suggested in a turn (section 9.4).
- **Not covered:** feats, species traits and backgrounds. They are tagged by the roll or by the player.
- **The Explore rule reads these tags too.** An action the curated list tags utility, social or movement is listed in Explore by the rule of section 10.2, as a spell with those tags already is. Seven universal actions therefore appear in Explore as well as in Combat: Dash, Disengage, Hide, Influence, Search, Study and Utilize. The player can untick any of them.

The code reads the file and never names a feature. A sheet the file says nothing about behaves as it did before milestone 4.

### 5.2 Stored data (Postgres)

| Table | Contents |
|---|---|
| `profiles` | `id` (auth user), `display_name` (from Discord), `approved`, `is_table_admin`, `created_at`. A trigger creates the row, not approved, when a user first signs in |
| `characters` | `id` (text), `owner_id`, `ddb_character_id`, `name`, `raw_json`, `imported_at`, `updated_at`, `deleted`, `rev`. Ten live characters per owner, enforced by a trigger |
| `character_items` | Keyed by (`character_id`, `kind`, `key`): `data` (jsonb), `updated_at`, `deleted`, `rev`. Everything attached to a character; the kinds are listed below |
| `import_log` | `user_id`, `at`. One row per import, read only by the rate limit |

Milestone 4 adds no table. Usage and feedback are item kinds, below; an earlier draft of this section gave each a table of its own.

**Character ID:** `ddb-{ddbCharacterId}-{ownerId}` for an imported character, so two devices that import the same character into the same account make the same record. A random UUID for JSON pasted with no D&D Beyond ID.

**Item kinds** (one row is one item; section 12 calls these "items"):

| `kind` | `key` | `data` |
|---|---|---|
| `play` | `state` | `{ spent, concentrationKey }` |
| `edit` | the ability key | an `AbilityEdit` (section 5.4) |
| `custom` | the ability's `own:{uuid}` key | a `CustomAbility` (section 5.4) |
| `order` | `combat`, `explore` or `features` | an array of ability keys, or of feature keys for `features` |
| `usage` (milestone 4, Part C) | the ability key | `{ combat?: { count, at }, explore?: { count, at } }`: a fading tally for each view (section 9.6) |
| `feedback` (milestone 4, Part C) | the ability key, or a plan key (section 9.4) | `{ target: 'ability' \| 'plan', thumb: 'up' \| 'down' }` (section 9.5). No text is stored |

The table accepts only the kinds listed. Part C adds the last two with a second migration file, which the owner applies with `supabase db push` before the app that writes them is deployed. The app as it was before Part C works with the updated database; the app after Part C does not work with the database as it was, because its saves would be refused.

One table holds every kind, so syncing, conflict handling and the access rule are each written once. The database does not check the shape of `data`; the app checks and repairs every item when it reads it (section 5.3).

**Sync columns:** `updated_at` is when the change was made, by the clock of the device that made it. A trigger on both tables caps it at the server's time, silently skips a write that is not newer than the row it would replace, and stamps `rev` from one sequence. The stamp is taken under an advisory lock, so `rev` order is commit order and a device can fetch "everything after the last `rev` I saw" without missing a row. The two database functions that write take the same lock before they touch any row, so that writers queue in one order, and they report as refused only what would be refused again. They check that the caller is approved before they take it.

**Deleting** sets `deleted`. A deleted character keeps its row with `raw_json` null and loses its items; a deleted item keeps its row with `data` null. Every device learns of the deletion at its next fetch.

Turn state (which of Action, Bonus Action and Reaction are spent, and whether a slot was spent this turn) is held on the device only. So, from milestone 4, are the situation chips that are on and whether the suggested turn card is folded.

**Spent, not remaining:** play state counts what is spent. A new character needs no initial state, and a re-import only clamps each count to the new maximum.

**Pool keys:** a feature, free spell cast or item pool uses its ability or item key. Spell slots use `slot:1` to `slot:9`. Pact Magic slots use `pact`.

Edits are keyed by ability key, so a re-import keeps every correction and ordering. The same key is what would let homebrew tags be shared between users later, by querying inside `data`.

### 5.3 On-device storage

One IndexedDB database, `character-wizard`, behind an `AppStorage` interface. (`Storage` is already the browser's name for localStorage.) Milestone 2 created version 1; milestone 3 upgrades it to version 2, which mirrors the two synced tables.

| Store | Record |
|---|---|
| `characters` | `id`, `ownerId`, `ddbId`, `name`, `rawJson`, `importedAt`, `updatedAt`, `deleted`, `dirty`. Re-import finds the record by `ddbId` and owner |
| `items` | `characterId`, `kind`, `key`, `data`, `updatedAt`, `deleted`, `dirty`. The kinds of section 5.2, plus two that never leave the device: `turn` (`action`, `bonus`, `reaction`, `slotSpentThisTurn`), and from milestone 4 `device`, with the key `combat` and the data `{ chips, cardFolded }`: the situation chips that are on, and whether the suggested turn card is folded. Part A stores the chips; Part B adds the fold |
| `meta` | The signed-in user's ID and profile as last seen, and the last `rev` fetched from each table |

`dirty` marks a record changed on this device and not yet accepted by the account.

**Upgrade from version 1:** each `play` record becomes a `play` item and a `turn` item. Characters imported before accounts existed have no owner; at the first sign-in on that device they are given the signed-in user as owner and the character ID of section 5.2, and are marked dirty so that they upload.

**Checked on read:** every record read from the device or fetched from the account is checked and repaired to its expected shape before the app uses it. A play item without `spent` becomes an empty one; an edit with an unknown timing loses that field. From milestone 4, a usage count that is not a number of zero or more is dropped, a feedback item with an unknown target or thumb is ignored, and an unknown chip name is dropped. An item of a kind the app does not know is kept and not read. A record that cannot be repaired is ignored. If a character's saved state cannot be read at all, the character does not open, so that nothing is written over it.

**Writes** go through one queue per database, so a delete waits for writes still in flight. Both the IndexedDB and the in-memory implementation store a copy of what they are given and return a copy.

**Look and write in one step:** the storage can read one record and store, remove or keep it as a single operation, so that nothing else changes the record in between. The sync engine decides what to do with a fetched or a sent record this way, and play state and edits are stamped and written this way. Without it, a change the player made between a read and the write that followed was overwritten.

Turn state is persisted, because phones discard background tabs when a player switches to D&D Beyond. The one-step undo snapshot is held in memory only.

If IndexedDB is unavailable (private browsing, quota), the app says so and keeps working in memory.

### 5.4 Edits (milestone 3)

A player's changes never alter the imported sheet. They are stored beside it and applied each time the sheet is built.

```ts
/** A player's changes to one ability. An absent field means "as imported". */
interface AbilityEdit {
  timing?: Timing;
  uses?: { max: number; reset: ResetType } | 'none';
  tags?: Tag[];
  roll?: Roll;
  inCombat?: boolean;
  inExplore?: boolean;
  hidden?: boolean;
}

/** An ability the player added. */
interface CustomAbility {
  key: string;                 // own:{uuid}
  name: string;
  timing: Timing;
  roll: Roll;
  cost:
    | { kind: 'none' }
    | { kind: 'uses'; max: number; reset: ResetType }
    | { kind: 'slot'; minLevel: number };
  tags: Tag[];
  concentration: boolean;
  description: string;         // plain text
}

interface CharacterEdits {
  abilities: Record<string, AbilityEdit>;   // by ability key
  custom: CustomAbility[];
  order: { combat: string[]; explore: string[]; features: string[] };
}
```

`applyEdits(sheet, edits)` in `packages/rules` is a pure function that returns the sheet the views show. The views, the turn engine and the store's play logic read only that sheet and know nothing of edits. It applies to imported abilities, universal actions and custom abilities alike, by key.

- **Timing, tags, roll:** replace the imported value. Edited tags set `tagSource` to `user`.
- **Uses:** `{ max, reset }` changes the pool the ability already spends from, or gives an ability with no cost a pool under its own key and makes Use spend from it. `'none'` removes the cost. Not offered for an ability that costs a spell slot, nor for one that carries its item's charges (a weapon with a charge pool): a pool under that ability's key would be the item's own. Where several abilities spend one pool, one edit holds its maximum: setting it through one ability removes it from the others' edits. What is spent from a pool is kept while the pool is not shown, and a rest restores it like any other.
- **inCombat, inExplore:** override which views list the ability. Unset, Combat lists every timing except `long`, and Explore lists what section 10.2 says. An ability forced into Combat whose timing has no group there is listed under "Other". A feature follows a different rule when unset (section 5.5).
- **hidden:** the ability leaves both views and is listed in `sheet.hidden`. A pool is not shown as a resource chip when at least one ability uses it and none of them is listed: all are hidden, or are features in neither view (section 5.5). The editor still reads such a pool, so the uses are there when the ability is edited again.
- **order:** within any group, abilities whose key is in the view's list come first, in list order; the rest follow in sheet order. From milestone 4 the rest follow by score in Combat and Explore (section 9.2); the Features page keeps sheet order.
- **Custom abilities** are converted to `Ability` records with source `custom` and appended. Editing one rewrites its `custom` item; hiding it or changing its views uses an `AbilityEdit` under its key, like any other ability. Its description is plain text and is escaped before display. A stored custom ability whose key does not start `own:` is ignored.
- The sheet records which keys carry an edit, so a row can show "edited".

An edit whose ability is not on the sheet (an unequipped weapon, a feature lost on re-import) is kept and has no effect.

### 5.5 Features (milestone 3)

An ability is something the character can do. A feature is something the sheet says the character has: a class or subclass feature, a feat, a species trait, or an option chosen within one of those. Most features have no ability of their own (Danger Sense, Extra Attack, Darkvision), so before this section the app did not show them at all. Across the eight fixtures, the Features page shows between 20 and 41 features for each character, and between 15 and 25 of them have no ability.

A feature is its own record type, kept in its own list beside the abilities.

```ts
interface Feature {
  key: string;               // stable across re-imports
  name: string;
  origin: 'class' | 'subclass' | 'feat' | 'species' | 'background';
  originName: string;        // the class, subclass, species or background by name; empty for a feat
  classIndex: number | null; // which of the character's classes grants it; null outside a class
  level: number | null;      // the class level that grants it; null outside a class and for an option
  parentKey: string | null;  // for an option, the feature that offers it
  description: string;       // from the player's own sheet
  playKeys: string[];        // the abilities the sheet attaches to this feature
  hiddenOnSheet: boolean;    // D&D Beyond's own flag: it does not show this entry on its sheet
}
```

**Where features come from:** `ddb-import` reads them from the raw JSON when the character is loaded, as it does abilities (section 6, step 3). A character imported before this section existed shows its features without a re-import, and nothing new is stored or synced.

| On the sheet | Becomes |
|---|---|
| A class feature whose required level is at most the character's level in that class | `class`, or `subclass` when the feature belongs to the subclass's own definition |
| A feat | `feat` |
| A species trait | `species`. A trait that names a required level above the character's level is left out |
| An option (class, feat or species) | A feature with the origin of the feature it is attached to, and that feature's key in `parentKey` |
| The background's own feature | `background`, and only when the background names a feature and grants no feats. A feat that a background grants is on the sheet's list of feats, and is listed there. A custom background has no definition of its own: its feature is read from the standard background it takes its features from, and it is called by the name the player gave it |

A class feature carries the ID of the class or subclass that defines it, which is how the two are told apart here. Action rows do not carry it, which is why section 5.1 gives both the source `class`. An option whose parent is not listed takes its origin from the list it is in: `class` and the first class, `feat`, `species` or `background`. The sheet has other option lists (one for items); an orphan option in any other list is placed with the feats, so that nothing on the sheet is dropped.

**Nothing is filtered by name:** every entry in those lists is a feature. The converter keeps no list of names to leave out, so bookkeeping entries (Ability Score Improvement, Size, Speed) are listed with the rest, and the player hides them (Part B).

**What the sheet itself hides:** D&D Beyond marks some entries "hide in sheet" and does not show them on its own sheet. The converter keeps them and sets `hiddenOnSheet`; the Features page leaves them out, and from Part B they start in its "Hidden" drawer, where Restore brings one back. In the eight fixtures the flag marks one or two entries per character: Languages on every one, a container for options (Eldritch Invocation Options), and the second copy of a feature that the sheet lists twice. Rage and Innate Sorcery are each listed twice; the copy that carries the action is not flagged, and the other is. Following the flag is what stops those two from showing twice.

**Feature key:** `feature:{entityTypeId}:{id}`, from D&D Beyond's own IDs. An ID of 0 counts as no ID, because the sheet uses 0 for "none". A feature with a name and no ID is keyed by a hash of its origin and name. An option's key also names the entry it is attached to: `feature:{entityTypeId}:{id}@{entityTypeId}:{id}`, the option's own IDs and then its parent's. The same option chosen under two features is two entries, and which is which must not depend on the order of the sheet's list. Two features with the same key follow the rule for actions in section 5.1: the first keeps it and each later one gets `#2`, `#3` and so on. In the eight fixtures every feature has an ID and no two share a key.

**Description:** the entry's full description, or its short one where the full one is empty. Section 13 applies.

**Play rows:** `playKeys` holds the keys of the abilities, actions and granted spells alike, whose granting component on the sheet is this feature. The match is on D&D Beyond's component type and ID, never on a name. In the eight fixtures, 54 actions belong to a listed feature (Rage, Lucky, Font of Magic, Polearm Master), and so do 41 of the 44 granted spells; the other 3 come from items. Another 47 actions belong to a feature the sheet does not list; they stay in Combat as before and no feature refers to them.

**Order:** one group for each class in sheet order, then Feats, then the species, then the background. Within a class, features are ordered by level, then by the sheet's display order, then by their position on the sheet; subclass features sit among the class's own at their level. Feats and species traits keep the sheet's order. An option comes straight after the feature that offers it. An option whose parent is not listed goes to the end of the group for its kind, and so does one whose parent is another option or is hidden. `ddb-import` puts each list in this order, because the display order is D&D Beyond's. `packages/rules` makes the groups, puts options under their features and leaves out what is hidden; the page only draws the result.

**Unknown shapes:** an entry with no name, or a name that is only spaces, is left out. Any other missing or malformed field takes a default (no level, an empty description, no parent). A list that is missing or is not a list yields no features. Nothing in this section can stop a character from opening.

**From Part B, features take edits.** A feature's key is used exactly as an ability key is: an `AbilityEdit` is stored under it, as an `edit` item.

- **inCombat, inExplore:** for a feature, unset means not listed, whatever its timing and tags. The app never adds a feature to a play view; only the player's tick does. A feature ticked into a view is listed there as an ability built from it: the feature's key, name and description, the source that matches its origin (`class` for a subclass feature), timing `passive`, and no roll, cost or tags. From milestone 4, a feature with a curated entry (section 5.1) takes that entry's tags, and its timing where it gives one, so Uncanny Dodge lands under Reaction. The app still adds nothing by itself.
- **Timing, uses, tags, roll:** apply to that ability as they do to any other. They have no effect on the Features page, and none of them ticks a view. The row carries the label "edited" only when one of these four was changed: the tick alone is not a change to what the row says. Limited uses are a pool under the feature's key.
- **hidden:** the feature leaves the Features page and both play views, and is listed in the Features page's "Hidden" drawer. A hidden feature that the player had ticked into a view is also listed in the views' own "Hidden" drawer, so that it can be restored from where it was hidden. Hiding a feature does not hide the abilities in its `playKeys`; those are hidden by their own keys. Unset, a feature is hidden when `hiddenOnSheet` is true and shown otherwise; Restore sets it to false. The choice is stored only where it differs from that, so hiding and restoring leaves no edit behind.
- **order.features:** as `order.combat`, within a group of the Features page. It orders a group's features; an option keeps the sheet's order under its parent and moves with it. An option whose parent is hidden is listed as one whose parent is missing, and can then be moved like any other row.
- **A feature with `playKeys`** can be hidden and moved, and is not offered timing, uses, tags or roll: it is already in play as those abilities, which are edited where they are listed. Until milestone 4 it is not offered "Shown in" either, so a feature with several parts, only one of which has an ability (War Caster), cannot be added to a play view as a reminder of the rest.
- **From milestone 4 it is offered "Shown in".** Ticking a view lists a reminder row there beside its ability rows: the feature's key, name and description, timing `passive`, and no roll, cost or tags, so it sits under "Always on" with no Use button and no pips. It can be moved and hidden like any row. A timing, uses, tags or roll stored under such a feature's key has no effect.

## 6. Import flow

1. The player pastes a D&D Beyond character URL or ID. The client extracts the numeric ID and rejects anything else. A URL may carry a query string or fragment.
2. The client posts `{ "id": "<digits>" }` to the `import-character` Edge Function. It accepts only 1 to 12 digits and requests only the character-service URL above. It sends no cookies or spoofed headers. It answers `{ "status": "ok", "raw": ... }`, or a status of `private`, `not-found`, `upstream-error`, `bad-request`, `unauthorized`, `not-approved` or `rate-limited`.
3. The raw JSON is stored on the device, and from milestone 3 synced to `characters.raw_json`. Conversion to `Character` runs in the browser on load, so converter fixes apply to existing characters without a re-import.
4. As a fallback, the import screen accepts the character JSON pasted or uploaded as a file.

**Access before accounts exist (milestone 2):** the caller sends the project's publishable key in the `apikey` header and the function checks it. If the deployed function has no key to check against, it refuses every request rather than skipping the check. The function answers a browser only from the origins listed in its `ALLOWED_ORIGINS` setting.

**Access from milestone 3:** the function accepts only a signed-in, approved player. It passes the caller's own token to one database function, `record_import`, which answers `ok`, `not-approved` or `rate-limited` and records the import. The database rejects a missing or invalid token itself. The publishable-key check of milestone 2 is removed, and the platform's `verify_jwt` setting is off, because the function's own check does not depend on it. If the deployed function cannot reach the database it refuses every request.

**Limits:** 30 imports per player per hour. The request body is capped at 1 KB and the body relayed from D&D Beyond at 5 MB. The function follows no redirects. The client gives up after 15 seconds and accepts an `ok` answer only when `raw` is an object.

**Local development:** the Vite dev server mounts the same handler at `/functions/v1/import-character`, with the same size caps and no access check, so no Supabase project is needed to run the app locally. The dev server stays reachable from the local network, because that is how a phone reaches it.

| Upstream result | Message to the player |
|---|---|
| 403 | "This sheet is Private. Set Character Privacy to Public on D&D Beyond, then try again", with where to find the setting |
| 404 | "No character with that ID" |
| Anything else | "D&D Beyond didn't respond as expected". The saved copy keeps working |
| The function cannot be reached | "Couldn't reach the import service", with the paste fallback |
| `unauthorized` | "Your sign-in has expired. Sign in again, then retry" |
| `not-approved` | "Your DM hasn't approved your account yet" |
| `rate-limited` | "Too many imports. Try again in an hour" |
| The account already has ten characters | "You have ten characters. Delete one to add another" (checked before the request is made). From milestone 4, pasted or uploaded JSON is first checked to be a character, so that a file that is not one gets the message for that and not this one |

**Re-import** replaces the raw JSON, keeps edits and custom abilities, clamps each spent count to the new maximum (an edited maximum where there is one), drops pools that no longer exist, and clears concentration if that ability is gone. Re-import is offered only for a character that has a D&D Beyond ID. For the character that is open, the play state in memory is the newest copy and is the one clamped and kept.

## 7. Sheet maths

`packages/rules` calculates:

- Ability scores and modifiers: base scores plus `bonus` modifiers on `*-score`, with `overrideStats` taking precedence.
- Proficiency bonus from total level.
- Skill checks and saving throws: proficiency, expertise, flat bonuses. Advantage is shown as a note, not applied.
- Spell attack bonus and save DC from the class's spellcasting ability.
- Weapon attacks and damage: Strength or Dexterity by weapon properties, `replace-weapon-ability` modifiers (Pact of the Blade), proficiency, magic bonus. Extra dice from item modifiers are listed as `optionalDamage`.
- Attacks per Attack action, from Extra Attack and its upgrades.
- Spell slots and Pact Magic slots from `spellRules.levelSpellSlots`.
- Limited-use maximums: fixed, ability-modifier based (`statModifierUsesId`), and proficiency-bonus based (`useProficiencyBonus`).
- Initiative and a basic Armor Class (armour, shield, Dexterity, flat bonuses, Barbarian Unarmored Defense).

Not calculated: effects that exist only in description text, hit points, conditions, and multiclass characters.

**A wrong number can be corrected where it matters most.** From milestone 3 the player can replace any ability's roll: the attack bonus and damage, the save and its DC, or the dice (section 5.4). A replaced roll is fixed text and does not follow a level-up; the row is marked "edited" and can be put back to the imported value. Overriding the sheet's own numbers (skills, saving throws, initiative, Armor Class, spell attack bonus and spell save DC) is not built in this version; see section 16.

## 8. Turn tracking and hard rules

**Turn state:** `action`, `bonus`, `reaction` (each available or spent), `slotSpentThisTurn`, and the current concentration ability.

**Use:** tapping Use marks the timing spent, deducts the slot or limited use, and sets concentration if applicable. From milestone 4 Part C it also adds one to the ability's usage tally for the view it was tapped in (section 9.6). Use on the suggested turn card is the same Use.

- When more than one slot level could pay for a spell, Use asks which. When only one could, it spends that one without asking.
- An ability with no timing to spend, no cost and no concentration is informational and has no Use button.
- In the Explore view, Use deducts the cost and sets concentration but leaves the turn alone, and the one-slot-per-turn rule is not checked.
- Use and the manual controls are disabled until the character's saved play state has loaded, so an early tap cannot overwrite it.

**Start my turn:** resets Action, Bonus Action, Reaction and `slotSpentThisTurn`.

**Rests:** Short Rest restores short-rest resources and Pact Magic slots. Long Rest restores everything and clears concentration. Item charges that reset at dawn are restored on a Long Rest. Consumables never reset. A pool whose reset type the import did not recognise is left alone; the player restores it by hand. Both rests also reset the turn, and from milestone 4 turn the situation chips off.

**Undo:** one step. It reverses the last Use, Start my turn or rest. Undoing a Use also puts the ability's usage tally back as it was. Undoing a rest does not turn the chips back on. A manual change (a pill, a pip, ending concentration) clears the undo step, so undo only ever reverses the most recent change. A change to the edits also clears it when the state it would put back no longer fits the sheet (more spent than an edited maximum allows, or concentration on an ability since hidden).

**Manual control:** the player can flip any of the three turn pills and can spend or restore one use of any pool by tapping its pips. This is how the player handles anything the app cannot model: Action Surge granting a second Action, a homebrew feature described only in text, or a mistake.

**Hard rules** (deterministic, from SRD 5.2):

- One Action, one Bonus Action and one Reaction per round.
- Only one spell slot may be spent per turn. Reaction spells are exempt: they neither check nor set `slotSpentThisTurn`, because they are normally cast on another creature's turn.
- One concentration effect at a time. A second is allowed and is labelled "Ends your {current}".
- An ability with no remaining uses, or needing a slot when none remain, is unavailable.

Unavailable abilities are greyed out, not hidden. Use is disabled on a greyed row and the row states the reason.

## 9. Suggestion engine

Milestone 4. It is built in three parts, each usable on its own (section 15): Part A is sections 9.1 to 9.3, Part B is section 9.4, and Part C is sections 9.5 and 9.6. Everything here is a pure function in `packages/rules`. Every weight, bonus and cap named in this section lives in one settings file there, so that it can be tuned from real play.

### 9.1 Score

Every ability row in Combat and Explore has a score for the view it is in.

```
score = tagWeight(view, chips)   // the best of the ability's tags, after the chips
      + diceBonus                // below 1: among equals, bigger damage dice first
      + usageScore               // Part C: at most 3 (section 9.6)
```

| Tag | Combat | Explore |
|---|---|---|
| damage | 10 | 1 |
| debuff | 10 | 2 |
| control | 8 | 3 |
| buff | 7 | 5 |
| healing | 6 | 6 |
| defence | 5 | 4 |
| movement | 4 | 10 |
| utility | 2 | 10 |
| social | 1 | 10 |

- **`tagWeight`** is the highest weight among the ability's tags, not their sum, so an ability with many tags does not outrank one with a single strong tag. An ability with no tags has a tag weight of 0. A chip that is on adds to the tags it raises before the highest is taken (section 9.3).
- **`diceBonus`** is the average of the roll's damage dice, optional damage left out, divided by 50 and capped at 0.9. It only orders abilities whose tag weight is equal. Without it, sheet order puts Unarmed Strike above a wizard's cantrips.
- **Strength, not cost:** a spell that costs a slot can come before a cantrip, because its dice are bigger.
- **D&D Beyond's tags are taken as given.** It tags Protection from Evil and Good as a debuff, so that spell ranks level with damage.
- Equal scores keep sheet order.

### 9.2 Order within a group

1. Abilities the player has positioned by hand come first, in that order. Nothing in this section moves them: not a chip, not usage and not feedback.
2. The rest follow by score, highest first. An ability marked "not suggested" (section 9.5) goes after all of them.

This applies to every group of Combat and to Explore's list of abilities. Explore's skills and saving throws, and the Features page, are not scored.

**The order is steady during play.**

- It is worked out when the character is opened. Usage tallies and feedback are read once, at that moment.
- A situation chip reorders at once.
- An edit to an ability takes effect at once, as it always has.
- Use, Undo, "Start my turn" and a rest do not move a row. Neither does a tally or a thumb that arrives from another device; it counts from the next time the character is opened.

**Back to the suggested order:** in "Edit list", a group the player has arranged has a "Suggested order" button, which takes that group's keys out of the view's order (section 10.4). Without it, one stray drag would fix a group for good.

### 9.3 Situation chips (Part A)

Three toggles in one line at the top of Combat (section 10.1).

| Chip | Raises |
|---|---|
| "Ally is hurt" | abilities tagged healing |
| "I'm in trouble" | abilities tagged defence or movement |
| "Lots of enemies" | abilities with an area of effect that are tagged damage, debuff or control |

- A chip that is on adds 10 to the weight of each tag it raises, so what it raises goes to the top of its group. "Lots of enemies" adds 10 to the damage, debuff and control weights of an area ability only; an area utility spell (Detect Magic) is not raised.
- More than one chip can be on.
- A chip stays on until the player taps it off or takes a Short or Long Rest.
- Chips are held on the device only (section 5.3).
- A chip is not shown on a character with nothing in Combat for it to raise.
- A chip that is on counts only while it has something to raise. It can be on with nothing to raise after the player hides or retags what it raised.
- A chip does not move a row the player positioned by hand. From Part B it still changes the suggested turn (section 9.4).

### 9.4 Turn plans (Part B)

A turn plan is one Action plus zero or one Bonus Action that are legal together. Reactions are not part of a plan. The plan key is `{actionKey}+{bonusKey or "none"}`.

**1. Candidates.** The five best Actions and the five best Bonus Actions that Use would accept right now (section 8), plus "no Bonus Action".

- They are ranked by score, chips included.
- In a group the player has arranged, the player's order is the ranking: each hand-placed row ranks above every row that is not, the first one highest. A chip still adds its 10 to a row it raises, wherever the row sits.
- The universal actions are candidates like any other row, so "I'm in trouble" can suggest Dodge. Those marked as never suggested (Attack, Magic and Ready, section 5.1) are left out, because each stands for other rows.
- The ability being concentrated on is not a candidate: casting it again is not a suggestion.
- From Part C, an ability marked "not suggested" is not a candidate (section 9.5).
- When the Action is already spent, a plan is a Bonus Action alone; when the Bonus Action is spent, an Action alone.

**2. Legal pairs.** The engine applies the first step to a copy of the play state, the lowest slot paying, and keeps the pair only if Use would still accept the second step. This is the same check the rows use, so it catches two slot spells in one turn and two abilities that share a last use, and any rule added to Use later.

**3. Play order.** The set-up step of the first pairing rule goes first. Otherwise the Action goes first.

**4. Score.** A pair scores the sum of its two steps' scores plus any pairing bonus. "No Bonus Action" scores 0.

| When | Effect | Reason shown |
|---|---|---|
| One step is a concentration ability tagged buff or debuff, nothing is being concentrated on, and the other step is tagged damage | Add 5; the concentration step goes first | "Set up {first}, then use {second}." |
| The character is concentrating on an ability tagged buff or debuff, and the Action has an attack roll | Add 2 | "{spell} is up." |
| A step would end a concentration effect, including one the plan's own first step started | Subtract 6 | (none) |

**5. Three plans.** The best pair is plan 1. Plan 2 is the best pair with a different Action, and plan 3 the best with an Action different from both. When there are fewer than three Actions to offer, the remaining places go to the next best pairs. The spec's first draft took the three best pairs outright, which is often one Action three times, so that "Next" changed only the Bonus Action. From Part C a pair the player marked good comes first whenever it is legal, and a pair marked bad is dropped (section 9.5).

**6. Reason.** Each plan shows one line, the first of these that applies:

| When | Reason |
|---|---|
| The player marked the pair good (Part C) | "You marked this as good." |
| A pairing rule with a reason applies | That rule's reason |
| A chip is on and raises a step of the plan | "An ally is hurt: this heals.", "You're in trouble: this protects you." (defence), "You're in trouble: this gets you away." (movement), "Lots of enemies: this hits an area." |
| The Action's faded usage count is 5 or more (Part C) | "You use this often." |
| Otherwise, by the best tag of the Action, or of the Bonus Action when there is no Action | damage: "Good for damage." debuff: "Weakens an enemy." control: "Holds enemies back." buff: "Helps you or an ally." healing: "Heals." defence: "Protects you." movement: "Gets you into place." utility or social: "Useful here." No tags: "Next on your list." |

**The card** is section 10.1's "Suggested turn". What it shows is worked out again after every Use, Undo, chip, "Start my turn" and rest, from the sheet, the play state and the chips, so it is never out of date.

- Each step has its own Use button. It is the row's Use: it asks which slot when more than one could pay, and Undo reverses it.
- A used step is ticked and the card keeps the rest of the plan. Undo unticks it.
- If the player uses something that is not in the plan, the card shows the plans for what is left of the turn.
- "Next" shows the next plan and the card says which it is ("1 of 3"). With one plan there is no "Next".
- When there is nothing left to suggest, the card says "Nothing left to suggest this turn."
- "Start my turn" brings back plan 1.
- Which plan is showing, and which step is ticked, are held in memory only, like the undo step.
- Tapping the card's title folds it to its title. The device remembers that for the character (section 5.3).

### 9.5 Feedback (Part C)

Thumbs are on the suggested turn card and nowhere else.

- **Thumbs up** is about the pair. The plan is marked good, and is plan 1 whenever it is legal. Tapping the thumb again clears it.
- **Thumbs down** asks "What's wrong with it?" and offers "Not {action}", "Not {bonus}", "Not these two together" and "Cancel". A plan with one step offers only that step.
- **"Not {ability}"** marks the ability "not suggested". It leaves every suggested turn at once and can still be used from its row. From the next time the character is opened it sits at the bottom of its group, unless the player positioned it by hand.
- **"Not these two together"** marks the pair bad. Only that pair is dropped.
- A brief "Undo" follows either choice.
- "Edit list" in Combat has a "Not suggested" drawer that lists each ability and each pair marked, with "Suggest again" (section 10.4).

Each mark is one `feedback` item (section 5.2): the ability or the pair, and up or down. Nothing the player typed and nothing about the fight is stored. "Suggest again", clearing a thumbs up and "Undo" delete the item. A mark whose ability is no longer on the sheet is kept and has no effect, as an edit is (section 5.4).

The first draft of this section gave feedback a number in the score. It does not have one: a thumb says yes or no, so it decides outright.

### 9.6 Usage (Part C)

The app keeps a running tally for each ability, not a record of each use.

- A tally is a count and the time it was last changed, kept apart for Combat and Explore in one `usage` item for the ability (section 5.2).
- **Fading:** a count halves every 30 days. Its value now is `count × 0.5 ^ (daysSince(at) / 30)`. A time in the future fades nothing.
- **Use** in a view, from a row or from the card, sets that view's count to its value now plus 1. A pip tapped by hand does not count.
- **Undo** of a Use puts the item back exactly as it was before the Use, or deletes it if there was none.
- **`usageScore`** is half the count's value now, capped at 3. An ability the player uses a great deal rises by about one step of section 9.1's table and no further: a favourite utility spell never passes damage in Combat.
- **"You use this often"** is a reason once the Action's count is worth 5 or more (section 9.4).
- Tallies are read when the character is opened (section 9.2), for row order and for plans alike, so nothing shuffles during a fight.
- **Two devices:** a tally is one item, so the later change wins (section 12). If two devices count the same ability while both are offline, the earlier device's few counts are lost. Accepted: the tally only nudges an order.

A table admin who plays a player's character adds to that character's tallies, as they spend its slots.

## 10. Views

Every view is phone first. Each is one scrolling page.

### 10.1 Combat

- Header with character name and, on a row of its own below it, a Combat / Explore / Features switch. Three choices do not fit beside the name on a phone. Features is section 10.6.
- Turn tracker: three pills for Action, Bonus Action and Reaction, pinned while the list scrolls. Tapping a pill flips it.
- Resources: this character's pools as chips with tappable pips.
- A banner naming the current concentration effect, with a control to end it.
- From milestone 4 Part A, the situation chips in one line (section 9.3). Each is a toggle button that says whether it is on.
- From Part B, the "Suggested turn" card (section 9.4): the title with "1 of 3", the steps in play order, each with its timing, the ability's name and a Use button, one reason line, and "Next". An earlier draft had a swipe for the next plan; a button needs no gesture and can be reached by a screen reader. From Part C the card also has thumbs up and thumbs down (section 9.5). The card is not shown while arranging.

  ```
  Suggested turn                          1 of 3
   1. Bonus Action   Hex              [ Use ]
   2. Action         Eldritch Blast   [ Use ]
   Set up Hex, then use Eldritch Blast.
   [ 👍 ]  [ 👎 ]                      [ Next ]
  ```

- From Part A, the rows of each group below are in the order of section 9.2.
- Abilities grouped by Action, Bonus Action, Reaction, "No action needed" (timing `free`, for example Action Surge; collapsed) and "Other" (timing `unknown`; shown only when not empty). Abilities that take a minute or more are not listed. Each row has the name, a cost label, tags, a plain-English roll line and a Use button. An edited row also carries the label "edited".
- From Part B, an "Always on" group (timing `passive`; collapsed; shown only when not empty), so that reminders do not sit among the abilities of "No action needed". Also from Part B, a row whose timing is `passive` and that costs nothing has no Use button. Until Part B, `passive` shares the "No action needed" group.
- A group whose timing is spent dims but stays visible.
- Two rows with the same name are told apart by their cost label ("free cast, 3 left" and "pact slot"). Where two rows on a sheet share a name, the kind of cost ("free cast", "pact slot") is also part of each row's accessible name and of its buttons', so a screen reader can tell them apart. A hidden row counts as a twin too, so hiding one of two does not rename the other, and the "Hidden" drawer names each by that fuller name. The editor's title uses it as well. From milestone 4, a reminder row (section 5.5) that shares its name with another row is called "{name} (feature)" in those names, and does not count as the other row's twin, so adding the reminder renames nothing else.
- A weapon with a charge pool shows the pool as pips on its row.
- The Action group states the number of attacks when it is more than one. Using any weapon spends the Action once; attacks within the Action are not counted.
- A collapsed "Anyone can do this" group for the universal actions. They use the normal row, so Use on Dash spends the Action.
- A collapsed "Keep in mind" group (see roll lines and notes below).
- A "Start my turn" button, pinned at the bottom.

**Roll lines** are short sentences generated from `Roll`. Ability names are spelled out.

- Attack: "Roll d20 + 5. Hit: 1d8 + 3 piercing. Extra: 1d6 poison (see the item)."
- Save: "They roll a Strength save against DC 13. Fail: 2d6 necrotic." ("an" before a vowel: "an Intelligence save".)
- Damage only: "Damage: 1d6 necrotic."
- Dice only: "Roll 1d10 + 9."
- Check: "Roll d20 + 3."
- Flat damage is printed as the number ("Hit: 4 bludgeoning."), and zero as "Hit: no damage."

**Conditional notes:** the app never applies a conditional modifier to a number. Every advantage or disadvantage modifier, and every modifier with a restriction, becomes a note that uses the sheet's own condition text.

- A note that belongs to a skill or a saving throw sits on that row: "Advantage (roll twice, keep the higher)." or "Advantage: {condition}".
- Every other note goes in a "Keep in mind" list, open in Explore and collapsed in Combat.
- Combat has no skill or saving throw rows, so its "Keep in mind" list also carries those notes, each prefixed with its subject ("Constitution save: Advantage: ...").

### 10.2 Explore (non-combat)

- Search across skills and abilities.
- The same resource chips as Combat.
- Skill checks with the full roll, proficient skills first and the rest folded, with inline notes.
- Saving throws in the same format.
- Abilities tagged utility, social or movement, rituals, and anything taking a minute or more. No turn tracker; Use still deducts resources. An untagged ability with Action, Bonus Action or Reaction timing appears in Combat only, unless the player ticks Explore in its editor. From milestone 4 the list is in the order of section 9.2, and curated tags count for this rule as any tag does (section 5.1).
- "Keep in mind".
- Short Rest and Long Rest buttons.

### 10.3 Shared behaviour

- Tapping a row opens the full description. Descriptions are HTML from the import and are sanitised to a small set of formatting tags before display.
- Dialogs (the slot choice and the editors) are `<dialog>` elements: focus moves into them, stays inside them, and Escape closes them. When one closes, focus goes back to the control that opened it. A yes-or-no question (delete, sign out with unsynced changes) uses the browser's own confirm box.

### 10.4 Editing and arranging (milestone 3)

Playing and arranging are separate, so that nobody moves or edits a row by accident in the middle of a fight.

**While playing,** rows look as section 10.1 describes. The opened row shows the description and one extra button, "Edit", which opens the editor for that ability.

**The editor** is a dialog with:

- Timing: Action, Bonus Action, Reaction, No action needed, Takes a minute or more, Passive.
- Limited uses: off, or a maximum and a reset (Short Rest, Long Rest, never). Not shown for an ability that costs a spell slot or that carries its item's charges; the editor says which.
- Tags: the nine tags as toggles.
- Shown in: Combat and Explore tick boxes, starting from where the app put the ability. A box the player has not set keeps following the app's rule as they change the timing and tags, so giving an ability the Utility tag ticks Explore by itself.
- Roll: none, an attack (bonus and damage), a save (ability, DC and damage), damage only, or dice only. Numbers are typed in. A bonus outside -20 to 40, a DC outside 1 to 40, a fraction, or a damage type with no dice is refused with a message, not changed.
- Save records only what the player changed in that sitting. A field they did not touch keeps following the imported sheet, even if a sync changed the ability while the editor was open.
- Hide, and "Back to imported", which removes every edit to that ability.

**"Edit list"** is a button at the bottom of each view. It switches the view into arranging:

- Each row shows a drag handle, "Move up" and "Move down" buttons, Edit and Hide, and no Use button. The two buttons do what dragging does, so arranging never requires a drag.
- Dragging moves a row within its own group. Moving an ability to another group is done by changing its timing in the editor.
- Combat and Explore each keep their own order. The first drag in a group fixes that group's order as shown; an ability that arrives later goes to the end of its group. From milestone 4 "as shown" is the suggested order (section 9.2), rows that arrive later follow the arranged ones by score, and a group the player has arranged has a "Suggested order" button that forgets the arrangement. The situation chips stay on screen while arranging, and a chip that is on raises rows here as it does in the view, so a drag made then fixes the group in the raised order.
- A "Hidden" drawer lists hidden abilities, each with Restore.
- From milestone 4 Part C, Combat's "Edit list" has a "Not suggested" drawer: each ability and each pair the player marked, with "Suggest again" (section 9.5). It is shown only when not empty.
- "Add an ability" opens the editor with three more fields: a name, a plain-text description, and a concentration tick box. Its cost is nothing, limited uses, or a spell slot of a chosen level. Its "Shown in" starts with the view it was added from ticked, so the new row appears where the player is. A custom ability can also be deleted from its editor.
- "Done" returns to playing.

Hide, order and edit work on any row, including the universal actions. The universal actions' own text does not refer to where other rows are.

**Features** (section 10.6) are edited and arranged the same way:

- An opened feature shows "Edit". It opens the same editor, with "Shown in" first and one line under it saying that a feature is listed only when ticked. Both boxes start unticked and stay so until the player ticks one; changing a feature's timing or tags never ticks one. A feature starts as Passive, or from milestone 4 with the timing the curated list gives it (section 5.1).
- A feature ticked into Combat or Explore is a row there like any other: it sits in the group for its timing, can be moved and hidden there, and gets pips and Use once it has limited uses. Hide on that row hides the feature everywhere, the Features page included; unticking "Shown in" takes it out of one view.
- The Features page has its own "Edit list", with Hide, the "Hidden" drawer, drag, "Move up" and "Move down" within a group, and its own order. It has no "Add an ability". An option is listed under its feature with Edit and Hide, and is not moved by itself. When every feature is hidden the page says so and still offers "Edit list".
- A feature that already has rows in play (section 5.5) offers only Hide in its editor, and says which rows those are. From milestone 4 its editor also has the two "Shown in" boxes, and the line says that timing, uses, tags and roll are edited on those rows. Ticking a box adds a reminder row under "Always on".

### 10.5 Other screens

- **Sign in:** one button, "Continue with Discord", and the link to About. Shown whenever nobody is signed in on the device. It says so when sign-in cannot start, and warns when a built site has no account settings.
- **Waiting for approval:** shown to a signed-in player who is not approved. It names the account, and has "Check again" and "Sign out". After "Check again" it says "Still waiting." if nothing has changed. Until the account has said who the player is, the same screen reads "Checking your account" with "Try again". From milestone 4: "Check again" says "Couldn't reach your account. Try again." when the account did not answer, and "Still waiting." only when it answered that the player is not approved; "Checking your account" appears only when the profile has not arrived a second after the session did, so an ordinary sign-in does not flash it; and where a session ended before any profile was learned, the screen says to sign out and sign in again, with "Sign out" as its main button. "Sign out" asks first if the device holds anything the account has not been sent.
- **Character list** (home): the player's characters with class, level and import date; add, re-import and delete. Deleting says that the character is removed from the account and from every device. A table admin also sees a "Table" section listing every other character with its owner's name, and from milestone 4 its import date as well. One line shows the sync state: "Saved to your account", "Waiting to sync", "Sign in again to sync" (with a "Sign in" button), or "Your account has ten characters. Delete one so the rest can sync." The screen has "Sign out", which asks before discarding changes that have not synced, and for a table admin a link to Players. A character whose sheet cannot be built still has a card, so that it can be re-imported or deleted.
- **Players** (table admin only): the people waiting, each with Approve, and the approved players, each with Remove access. An admin cannot remove their own access. From milestone 4 "Remove access" asks first, with the browser's confirm box (section 10.3).
- **Import:** see section 6.
- **About:** the attribution and statement in section 13.
- **Character:** if a character cannot be opened, the screen says so and links back to the list.

### 10.6 Features (milestone 3)

The third choice in the header switch. It answers "what does my character have?", where Combat and Explore answer "what can I do now?".

- It lists every feature of section 5.5 that the sheet does not itself hide, in that section's groups and order. Each group has a heading: the class's name and level, "Feats", the species' name, the background's name. A group with nothing in it is not shown.
- A row has the feature's name. A class or subclass feature also says where it comes from and at what level ("Warlock, level 2"; a subclass feature names the subclass). An option is indented under the feature that offers it, in a group named after that feature, so that a screen reader says what it belongs to.
- A feature that has rows in play carries the label "In play".
- From milestone 4, a feature that has tags and no row in play carries a label that says where it would help: "Useful in Combat" when it has a tag other than utility and social, "Useful in Explore" when it has utility, social or movement, and "Useful in Combat and Explore" when both hold. The tags are the curated list's (section 5.1) or the player's own, so a homebrew feature the player tagged is labelled too. A feature already in a view is not labelled for that view, and a feature the curated list marks "nothing to remember" has no tags and so no label.
- The opened feature then offers "Add to Combat", "Add to Explore" or both, beside "Edit". Each does what ticking that "Shown in" box does. The app still adds nothing by itself.
- Where two features share a name, the names of their controls, of their option groups and of their rows in the "Hidden" drawer add what tells them apart: the parent for an option, the class and level for a class feature, otherwise the group's heading. If they are still the same, the later ones in sheet order get a number; a copy that D&D Beyond itself hides is numbered after the others, so the one the player sees keeps the plain label. The visible text of a row stays the plain name.
- Tapping a row opens its description, as section 10.3 describes. A feature with no description says so.
- There is no turn tracker, no resource chips and no Use button: nothing on this page is spent.
- A sheet with no features shows one line saying so.
- Before Part B the page is read-only. Part B adds Edit and "Edit list" (section 10.4).

## 11. Accounts and security

**Sign-in**

- Sign-in is by Discord, through Supabase Auth. The app sends no email and stores no password. Sign-in returns to the site with a `code` in the query string, which does not collide with the hash routes.
- Sign-in is required. A device with nobody signed in shows only the sign-in screen and About.
- The device remembers who is signed in (section 5.3), so the app opens from the device's copy without a connection. If the session can no longer be renewed, the app keeps working from the device and shows "Sign in again to sync". Having no connection when the app opens is not a session that has ended: the app says the changes are waiting, and syncs when the connection returns.
- **Signing out** removes the device's copy of every character. If changes are still waiting to sync, the app says so and asks before discarding them.
- Signing out waits for a sync that is running, so that nothing it fetched is left on the device.
- If a different account signs in on a device whose earlier session had ended, the earlier account's copy is removed from the device, including any changes it had not yet sent. The device cannot send them without that account's session.

**Approval**

- A first sign-in creates a profile that is not approved. An unapproved player sees only the waiting screen.
- A table admin approves players, and removes access, on the Players screen. Removing access keeps the player's characters.
- A player who stops being a table admin loses the other players' characters from their device at the next sync.
- The first admin is made by hand: the owner signs in once, then marks their own profile approved and admin with one SQL statement in the Supabase dashboard. Nothing in the app can grant admin.

**Row-level security** is on for every table.

| Who | Can |
|---|---|
| Not signed in | Nothing |
| Signed in, not approved | Read their own profile |
| Approved player | Read and write their own characters and those characters' items. Ten live characters |
| Table admin | The same for every character; read every profile; approve and remove access |

- No policy lets anyone write `profiles`. Approval goes through one database function, `set_player_approved`, which checks that the caller is an admin and is not changing their own row.
- A character's owner is whoever created it and cannot be changed. An admin can edit another player's character but cannot create one in their name.
- An item can be read or written only while its character is visible to the caller and not deleted.
- Usage tallies and feedback (milestone 4) are items, so the same rule covers them: a character's owner and a table admin can read and write them, and nobody else can. No screen shows them to anyone.
- `import_log` has no policies; only `record_import` touches it.

**The Edge Function** is the only code that calls D&D Beyond, it cannot be used to fetch arbitrary URLs, and it serves only signed-in, approved players within the rate limit (section 6).

## 12. Offline behaviour and syncing

- Characters, play state and edits are stored on the device (section 5.3), so a saved character opens without a connection once the page itself has loaded. Every screen reads from the device's copy.
- The PWA caches the app shell (milestone 5).

**Syncing (milestone 3)**

- Every change is saved on the device first, marked dirty, and sent to the account in the background.
- **Sending:** about two seconds after a change, and again when a connection returns. A record stops being dirty once the account has answered, whether it accepted the change or already held a newer one.
- **Fetching:** at sign-in, when the app opens, when the player switches back to it, and every 30 seconds while it is on screen. The device asks for every character and item with a `rev` after the last one it saw. The account answers a page at a time, and a call that gets no answer within 20 seconds counts as no connection. When a fetched character becomes live on the device (it arrives for the first time, or comes back after being deleted there), the device fetches items from the beginning, so that the character has every item it should.
- **Merging a fetched record:** it replaces the device's copy unless the device's copy is dirty and newer. The look and the write are one storage step (section 5.3), so a change made on the device at that moment is not lost. After a fetch the open character's edits are read back from the device, which holds the newest copy of each. If the character on screen changed, the screen updates. A change the player makes to what is spent while a fetch is running, or while its result is being read back, wins over what was fetched; a change to the turn alone does not count, because the turn never syncs.
- **What syncs:** characters, and the `play`, `edit`, `custom` and `order` items, and from milestone 4 Part C the `usage` and `feedback` items. Turn state does not, and nor do the situation chips or the folded card.
- **First sign-in on a device:** characters already on it are uploaded (section 5.3). Where the account already has the same character, the ordinary rule decides each record: the newer import, and whichever play state changed last. Where the device itself already holds the character under the account's ID, the two copies are merged the same way, record by record.

**Conflicts:** the later change wins, item by item, and the earlier one is lost without a message. Edits to different abilities are different items, so both survive. The whole of what is spent is one item, and so is each view's order. "Later" goes by the clock of the device that made the change; the server never accepts a time in the future.

**Deleting** a character removes it from the account and, at their next fetch, from every device that has it.

**Milestone 4.** Usage tallies and feedback are written on the device first and sent in the same way, so suggestions, thumbs and counting all work without a connection. Each ability's tally is one item and each mark is one item, and the later change to an item wins as above (section 9.6 says what that costs a tally). What arrives from another device counts from the next time the character is opened (section 9.2).

## 13. Hosting and licensing

- Static frontend on Cloudflare Pages. Supabase free tier for auth, database and the Edge Function.
- Sign-in needs a Discord application whose ID and secret are entered in the Supabase dashboard by the owner. The database is created from the SQL files in `supabase/migrations`.
- Supabase pauses a free project after seven days of low activity and the owner resumes it from the dashboard. While it is paused the app works from each device's copy; signing in on a new device, syncing and import by link wait until it is resumed.
- An About screen carries the SRD 5.2 attribution required by CC-BY-4.0 and states that the app is not affiliated with D&D Beyond or Wizards of the Coast.
- Ability and feature descriptions shown in the app come only from the signed-in player's own imported sheet. The app ships no non-SRD rules text.

## 14. Testing

- **Converter and sheet maths:** each real character is a fixture. The stored JSON goes in; attack bonuses, save DC, slot counts and limited-use maximums must match what D&D Beyond's own sheet displays. Fixtures have `username`, `userId`, `campaign` and avatar URLs removed before they are committed.
- **Generality:** the converter is also tested with synthetic input containing unknown activation types, unknown reset types, unknown tags and features with no structure at all. Each must produce a displayable ability and never an error.
- **Coverage gap:** Druid, Monk, Paladin and Ranger have curated tags but no real fixture yet. Their maths is unverified against a real sheet until a fixture for each is added. From milestone 4 the same holds for their curated tags: they are written from the SRD and checked by reading, and whether their names match a real sheet's is unverified. The same is true of every feature above the fixtures' levels, and of eleven of the twelve subclass names: Life Domain is the only SRD subclass a fixture has. A name that does not match does no harm; that feature behaves as it did before milestone 4.
- **Rules and suggestions:** table-driven tests. A character plus a turn state goes in; expected availability, ordering and plans come out. For example, for the level 3 Warlock: Hex plus Eldritch Blast is legal; Hex plus Arms of Hadar is not (two slots); a free Misty Step plus Arms of Hadar is legal.
- **Milestone 4, rules:** scoring, order, chips, plans, reasons, tallies and feedback are tested with abilities and text made up in the test. The fixtures add evidence: an untagged class action with a curated entry comes out tagged; a homebrew attack with no tags comes out tagged damage from its roll; and the Warlock example above runs on the Warlock fixture.
- **Milestone 4, the curated list:** every class or subclass feature in the fixtures whose `originName` the list knows must have an entry, with tags or marked "nothing to remember". No entry may contain a run of digits, which is what an ID would look like. Every `rows` entry on a feature the fixtures have must match a row.
- **Milestone 4, web app:** component tests for the chips, the order and "Suggested order", the Features labels and "Add to Combat", the reminder row, the card (Use on a step, the tick, "Next", folding) and the thumbs with the "Not suggested" drawer. The two new item kinds go through the list of cases that `memoryRemote` and the SQL share. Each part's screens are walked through in a browser at phone size before its pull request.
- **Milestone 4, on a phone:** the plan for Part A ends with a checklist for the owner. It carries the checks milestone 3 left unrun (the offline start, a finger drag in "Edit list", the iPhone minus sign in the bonus field, an edit crossing devices on the live site, and timing a tap) and adds the chips and the new order.
- **Web app:** component tests for the Use, undo, Start my turn and rest flows, and from milestone 3 for sign-in, approval, editing, arranging and custom abilities, all against `memoryRemote`.
- **Access rules:** the SQL in `supabase/migrations` is run inside the test suite on PGlite, a Postgres that runs in-process, with a small stand-in for Supabase's `auth` schema. Tests act as an unapproved player, an approved player and a table admin, and cover the ten-character limit, the write-ordering trigger and the import rate limit. No Docker and no live project is needed.
- **Syncing:** two in-memory devices and one `memoryRemote`. Tests cover sending, fetching, the later change winning, deletion reaching the other device, and first sign-in upload. `memoryRemote` and the SQL trigger are tested against the same list of cases so that they cannot drift apart.
- **Edits:** table-driven tests of `applyEdits`, and synthetic converter input for each key collision of section 5.1, since no fixture has one.
- **Features:** the fixtures' descriptions are placeholders, so tests check what the fixtures do carry: names, origins, the level cut-off, grouping and order, options under their parents, and the links to play rows. Synthetic input covers what no fixture has: a background with a feature of its own, an option with no parent, two features with one key, a feature with no ID, and lists that are missing or malformed. The files in `fixtures/expected` hold sheet numbers, not features, and are not changed. The page is walked through in a browser at phone size before the pull request.
- **Not covered by automated tests:** Discord sign-in against the real services. The owner checks it after deploying.

## 15. Milestones

Each milestone is usable on its own and gets its own implementation plan.

1. **Import and sheet maths**, verified against every available fixture (eight characters across eight classes as of 2026-11-11). Curated tags for all twelve classes are written in milestone 4, where they are first used.
2. **Both views with turn and resource tracking**, stored on the device only. Includes the import Edge Function, which the browser needs to fetch a character, the Supabase project that hosts it, and the first deployment of the static site. No accounts, overlays, suggestions or usage events.
3. **Accounts, saved characters and overlays** (edit, reorder, hide, add custom). Three pieces, each with its own pull request:
   - **Part A, accounts and syncing:** the version 2 device storage, the database and its access rules, Discord sign-in, approval and the Players screen, syncing, the table admin's "Table" section, and the import function's access check and limits. Usable on its own: characters are backed up and follow the player between devices. Merged 2026-11-19.
   - **The Features page** (sections 5.5 and 10.6), read-only, with its own plan. It comes before Part B so that Part B's editor, hiding and arranging cover features from the start. Merged 2026-11-22.
   - **Part B, overlays:** the ability editor, "Edit list" with drag and drop, hiding, custom abilities, re-import with edits, and all of these for features, with the "Always on" group. Its plan was revised on 2026-11-22, after the Features page merged, and is `docs/superpowers/plans/2026-11-22-milestone-3-part-b-overlays.md`. It begins by closing two faults in the syncing that the Part A review left for it (sections 5.3 and 12).
4. **Suggestions:** turn plans, situation chips, feedback and usage learning. Three parts, each usable on its own and each with its own pull request. Part A is planned in detail first; Parts B and C are outlined in its plan and each gets a detailed plan when its turn comes, because milestone 3 showed that the reviews of one part change the plan of the next.
   - **Part A, tags and order:** the curated list and tags from the roll (section 5.1), the score, the suggested order and "Suggested order" (sections 9.1 and 9.2), the situation chips (section 9.3), the "Useful in" labels and "Add to" buttons (section 10.6), and "Shown in" with the reminder row for a feature that has rows in play (section 5.5). It also settles five small faults milestone 3 left (sections 6 and 10.5). No database change.
   - **Part B, suggested turns:** the turn plans and the card (sections 9.4 and 10.1). No database change.
   - **Part C, learning:** thumbs and the "Not suggested" drawer (section 9.5), and the usage tally with "You use this often" (section 9.6). One new migration, which the owner applies before the part is merged (section 5.2).
5. **Offline support and install to home screen.**

## 16. Out of scope for this version

- A Claude model pre-filling homebrew tags from ability text.
- A shared homebrew tag library across users.
- Native mobile builds.
- Hit points, conditions and death saves.
- Multiclass characters.
- Public sign-up, billing and moderation.
- A dashboard for usage and feedback data.
- A record of each use. The app keeps a fading tally for each ability (section 9.6), which is all the suggestions read. What was used when, and in which fight, is not stored.
- Curated tags for feats, species traits and backgrounds, and a cost for spending a slot in the score (section 9.1).
- Overriding the sheet's own numbers: skills, saving throws, initiative, Armor Class, spell attack bonus and spell save DC. It needs an edit screen for the sheet and rules for knock-on effects (a new spell save DC changes every spell's roll line). Until then a wrong ability roll is fixed in that ability's editor.
- A second sign-in provider such as Google. Adding one is a dashboard setting and one more button.
- Live updates between devices. A change made elsewhere arrives at the next fetch, within 30 seconds.
- A conflict screen. The later change wins (section 12).
- An admin creating a character for another player, or moving a character between players.
- The app deciding which features matter in play. Nothing on the sheet separates Danger Sense from Size, and a list of names would break the principle in section 1. The player ticks the ones they want. From milestone 4 the curated tags label the SRD features that would help in a view (section 10.6); the label is advice, the player still does the ticking, and a feature the list does not know is treated as before.
- Search on the Features page, and adding a feature by hand. A custom ability covers the second.

The ability key and overlay model leave room for the first three without rework.

### Ideas to discuss

Not designed, and not part of any milestone above.

- **Playbooks.** On 2026-11-24 the owner said they want to discuss a feature called "playbooks". It has not been described yet, so nothing here says what it is.
- **Importing a sheet from Battle Party.** On 2026-11-25 the owner said they want to discuss importing a character sheet from their other game project, Battle Party. The owner says its sheets are based on the D&D 2024 SRD, so they should have the same shape and settings as the characters read here. That has not been checked against a Battle Party sheet, so nothing here says how one would be read.

## 17. Risks

| Risk | Mitigation |
|---|---|
| The unofficial endpoint changes or is closed | All D&D Beyond handling is isolated in `ddb-import` and one Edge Function. Saved characters keep working from stored JSON. A PDF or manual importer can target the same `Character` format |
| A public release would lean on an unofficial endpoint and D&D Beyond's terms | Out of scope now; must be revisited before any public launch |
| Homebrew authored as text only | The ability editor (timing, uses, tags, roll) and custom abilities cover every case by hand |
| Sheet maths disagrees with D&D Beyond | Fixture tests against every available real sheet; any ability's roll can be replaced. The sheet's own numbers cannot be overridden yet (section 16) |
| The Features page is long, and part of it is bookkeeping (Size, Speed, Ability Score Improvement) | Accepted until Part B, which lets the player hide and reorder. The alternative is a list of names to leave out |
| A new player does not know which features to tick into Combat | From milestone 4 the Features page labels the ones whose tags suit a view and offers "Add to Combat" (section 10.6). That covers the SRD classes and what the player has tagged; homebrew features and feats are still the player's to judge |
| The curated list matches by name, and D&D Beyond could rename a feature | The feature then loses its curated tags and behaves as an unknown one: untagged, or tagged from its roll. Nothing breaks. The fixture test of section 14 catches a rename the next time a fixture is refreshed |
| A first suggested turn is poor: the strongest slot spell every turn, or a tag from D&D Beyond that is wrong | Accepted for the first version. "Next" offers other Actions, the weights are in one settings file, and from Part C thumbs and usage correct it for that character |
| Part C's app is deployed before its migration is applied, and every save of a tally or a thumb is refused | The owner applies the migration first (section 5.2). The plan for Part C puts that step before the merge and says how to check it |
| Two people change the same item at once and one change is lost silently | Accepted. Items are small (one ability's edits, one view's order), so it needs the same item on two devices within one fetch interval |
| A table admin spends a player's resources by accident while their character is open | Accepted, to avoid a read-only mode. Undo reverses the slip |
| Anyone with a Discord account can sign in and wait for approval | Accepted. An unapproved account can read only its own profile and can call nothing |
| Supabase pauses an idle free project | The app works from each device's copy until the owner resumes it (section 13) |
| Discord sign-in leaves the site and comes back, which may not return to an app installed to an iPhone's home screen | Not verified. To be checked in milestone 5, before install is offered |
| Players must set sheets to Public | The import screen explains it and recognises the 403 response |
| Until milestone 3 the Edge Function has no signed-in check | Accepted for milestone 2. It accepts only a numeric ID, fetches only the character-service URL, and returns only what a public sheet already exposes to anyone. It answers only listed origins. Milestone 3 adds the signed-in check |
| Until milestone 3 a character and its play state live only in the browser's storage, which a browser may clear. Safari removes a site's stored data after seven days of browser use without a visit to it | Accepted for milestone 2. Re-importing restores the character; only what was spent is lost. Accounts (milestone 3) and the installed app (milestone 5) remove the limit |
