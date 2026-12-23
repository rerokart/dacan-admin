// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { handleLogout } from "./token";

test("logout keeps the print choice", () => {
  const data = new Map<string, string>([
    ["admin_user", JSON.stringify({ id: "a1", email: "a@b.com", full_name: "A" })],
    ["rk_pos_print_size", "a4"],
    ["theme", "dark"],
  ]);
  const storage = {
    getItem: (key: string) => (data.has(key) ? (data.get(key) as string) : null),
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
  };
  const g = globalThis as Record<string, unknown>;
  const saved = { window: g.window, localStorage: g.localStorage, document: g.document };
  const location = { href: "/pos" };
  g.window = { location };
  g.localStorage = storage;
  g.document = { cookie: "" };
  try {
    handleLogout();
    assert.equal(data.has("admin_user"), false);
    assert.equal(data.get("rk_pos_print_size"), "a4");
    assert.equal(data.get("theme"), "dark");
    assert.equal(location.href, "/signin");
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete g[key];
      else g[key] = value;
    }
  }
});
