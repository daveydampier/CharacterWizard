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
