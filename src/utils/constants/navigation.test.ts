import test from "node:test";
import assert from "node:assert/strict";
import { MAIN_NAV_ITEMS, OTHER_NAV_ITEMS, SETTINGS_GROUPS, SETTINGS_PATHS } from "./navigation";

test("settings groups hold each store setting once, without Admin Access", () => {
  assert.deepEqual(
    SETTINGS_GROUPS.map((g) => [g.title, g.items.map((i) => i.path)]),
    [
      ["Billing", ["/settings/tax", "/settings/invoice", "/settings/returns"]],
      ["Products", ["/settings/product-specs", "/settings/labels"]],
      ["Stock", ["/settings/inventory"]],
    ]
  );
  assert.deepEqual(SETTINGS_PATHS, SETTINGS_GROUPS.flatMap((g) => g.items.map((i) => i.path)));
});

test("Admin and Settings are plain links above Profile, with their permissions", () => {
  assert.ok(!MAIN_NAV_ITEMS.some((i) => i.name === "Settings"));
  assert.deepEqual(OTHER_NAV_ITEMS.map((i) => i.name), ["Admin", "Settings", "Profile"]);

  const [admin, settings] = OTHER_NAV_ITEMS;
  assert.equal(admin.path, "/settings/admin-access");
  assert.deepEqual(admin.permission, ["admin_access.view", "audit_log.view"]);
  assert.equal(admin.subItems, undefined);

  assert.equal(settings.path, "/settings/tax");
  assert.equal(settings.permission, "settings.view");
  assert.equal(settings.subItems, undefined);
  assert.deepEqual(settings.activePaths, SETTINGS_PATHS);
});
