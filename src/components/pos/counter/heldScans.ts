// Pure: scans that arrive while Payment, the done screen or another window is open wait here and go
// on the next bill (plan "Global scan capture"). No imports, so `node --test` loads it directly.

/** At most this many scans wait. */
export const MAX_HELD = 10;

/** Adds a scanned code at the end of the queue; a full queue refuses it and comes back unchanged. */
export function holdScan(queue: readonly string[], code: string): { queue: readonly string[]; accepted: boolean } {
  if (queue.length >= MAX_HELD) return { queue, accepted: false };
  return { queue: [...queue, code], accepted: true };
}

/** "Scanned {code}. It goes on the next bill." (the last code, with a count when more are waiting), or null. */
export function heldScanNote(queue: readonly string[]): string | null {
  if (queue.length === 0) return null;
  const last = queue[queue.length - 1];
  if (queue.length === 1) return `Scanned ${last}. It goes on the next bill.`;
  return `Scanned ${last} and ${queue.length - 1} more. They go on the next bill.`;
}

/** Shown when a scan finds the queue full. */
export const HELD_FULL_NOTE = (code: string) =>
  `${MAX_HELD} scans are already waiting. Scan ${code} again on the next bill.`;
