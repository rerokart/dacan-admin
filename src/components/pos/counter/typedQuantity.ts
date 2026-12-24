// Pure: what the whole-unit typed quantity box sends when it commits. No imports, so `node --test` loads it.

/**
 * The text to send to the cart, or null to send nothing: nothing was typed, or the box still shows what
 * it showed when it took the cursor. The second case matters when a scanner burst lands in the open box:
 * the global capture puts the old text back with an input event, the scan adds 1 to the line, and the
 * blur that follows must not send the old quantity over the scan.
 */
export function typedQuantityToSend(text: string | null, opened: string | null): string | null {
  if (text === null) return null;
  if (opened !== null && text.trim() === opened.trim()) return null;
  return text;
}
