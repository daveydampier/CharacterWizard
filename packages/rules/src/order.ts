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
