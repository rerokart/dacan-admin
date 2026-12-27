// Pure: what the whole-unit typed quantity box sends when it commits. No imports, so `node --test` loads it.

/**
 * The text to send to the cart, or null to send nothing: nothing was typed, or the box still shows what
 * it showed when it took the cursor. The second case matters when a scanner burst lands in the open box:
 * the global capture puts the old text back with an input event, the scan adds 1 to the line, and the
 * blur that follows must not send the old quantity over the scan.
 *
 * While the cart is refusing the box (`refused`), whatever is typed is sent, the opening text too:
 * typing back the quantity the line had is how the cashier undoes a refused number (ISSUE-02).
 */
export function typedQuantityToSend(
  text: string | null,
  opened: string | null,
  refused = false
): string | null {
  if (text === null) return null;
  if (refused) return text;
  if (opened !== null && text.trim() === opened.trim()) return null;
  return text;
}
