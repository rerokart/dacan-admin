// Run: pnpm test
import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { PRINT_CHOICE_KEY, getPrintChoice, setPrintChoice } from "./printChoice";

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  clear() {
    this.data.clear();
  }
}

const g = globalThis as { localStorage?: unknown };

beforeEach(() => {
  g.localStorage = new MemoryStorage();
});

afterEach(() => {
  delete g.localStorage;
});

test("defaults to 80 mm", () => {
  assert.equal(PRINT_CHOICE_KEY, "rk_pos_print_size");
  assert.equal(getPrintChoice(), "80mm");
});

test("remembers A4", () => {
  setPrintChoice("a4");
  assert.equal((g.localStorage as MemoryStorage).getItem(PRINT_CHOICE_KEY), "a4");
  assert.equal(getPrintChoice(), "a4");
  setPrintChoice("80mm");
  assert.equal(getPrintChoice(), "80mm");
});

test("ignores a bad stored value", () => {
  (g.localStorage as MemoryStorage).setItem(PRINT_CHOICE_KEY, "letter");
  assert.equal(getPrintChoice(), "80mm");
});

test("no storage (server) or unreadable storage gives 80 mm", () => {
  delete g.localStorage;
  assert.equal(getPrintChoice(), "80mm");
  assert.doesNotThrow(() => setPrintChoice("a4"));
  g.localStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  assert.equal(getPrintChoice(), "80mm");
  assert.doesNotThrow(() => setPrintChoice("a4"));
});
