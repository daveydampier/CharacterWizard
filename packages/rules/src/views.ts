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
