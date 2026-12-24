import { ROUTES } from "@/utils/constants/NavigationRoutes";

/** The question asked before leaving the counter with lines on the bill: "Leave this bill? Its lines will be lost." */
export const LEAVE_TITLE = "Leave this bill?";
export const LEAVE_DETAIL = "Its lines will be lost.";
/** The question asked before Clear bill (and F2) empties a bill with lines; the detail is LEAVE_DETAIL. */
export const CLEAR_TITLE = "Clear this bill?";

/** The parts of a click that decide whether it leaves this tab. */
export type ClickInfo = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/**
 * True when a link click should ask first: the bill has lines and the click navigates this tab
 * (a plain left click). A middle click or a modifier opens a new tab or window, so the bill stays.
 */
export function shouldGuardClick(hasLines: boolean, click: ClickInfo): boolean {
  if (!hasLines) return false;
  if (click.button !== 0) return false;
  return !(click.metaKey || click.ctrlKey || click.shiftKey || click.altKey);
}

/** "Exit to admin": the dashboard with analytics.view or for a Super Admin, else the profile (as PermissionGuard). */
export function exitHref(isSuper: boolean, permissions: ReadonlySet<string>): string {
  return isSuper || permissions.has("analytics.view") ? ROUTES.DASHBOARD : ROUTES.PROFILE;
}
