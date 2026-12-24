// Plain labels for permissions whose action name alone reads badly in the
// Roles & Permissions matrix. Every other permission keeps the label built
// from its action ("view" -> "View").
export const PERMISSION_LABELS: Readonly<Record<string, string>> = Object.freeze({
  "pos.return": "Make returns",
  "pos.cancel": "Cancel bills",
  "products.view_cost": "See cost price and margin",
});

export function permissionLabel(key: string, fallback: string): string {
  return Object.prototype.hasOwnProperty.call(PERMISSION_LABELS, key)
    ? PERMISSION_LABELS[key]
    : fallback;
}
