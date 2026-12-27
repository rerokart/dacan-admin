// Pure: the message the Email bill window shows when sending fails. No imports, so `node --test` loads it.

export const EMAIL_SERVER_DOWN =
  "Couldn't send the email: email isn't working on the server right now. Print the bill or try later.";
const EMAIL_FAILED = "Couldn't send the email. Check the address and try again.";

/**
 * A 5xx (the server's mail sending failed, 502) is never the address's fault (ISSUE-04, live QA
 * 2026-12-27); a 4xx keeps the server's own message (a bad address, too many emails a minute).
 */
export function emailErrorText(error: { status?: number | null; message?: string } | null | undefined): string {
  const status = error?.status;
  if (typeof status === "number" && status >= 500) return EMAIL_SERVER_DOWN;
  return error?.message || EMAIL_FAILED;
}
