// Pure: which bill row takes the focus after a row is removed. No imports, so `node --test` loads it directly.

/**
 * The row that takes the focus after `removedId` is removed from a focused row: the next row, else the
 * row above, else null (the scan box takes it). A line that isn't on the bill gives null.
 */
export function rowAfterRemove(lineIds: readonly string[], removedId: string): string | null {
  const index = lineIds.indexOf(removedId);
  if (index < 0) return null;
  return lineIds[index + 1] ?? lineIds[index - 1] ?? null;
}
