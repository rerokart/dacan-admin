// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { QueryClient } from "@tanstack/react-query";
import { invalidateAfterPosChange } from "./posInvalidation";

// A fake query client that only records the keys it is asked to refresh.
const fakeClient = () => {
  const keys: string[] = [];
  const client = {
    invalidateQueries: (filters: { queryKey: readonly unknown[] }) => {
      keys.push(JSON.stringify(filters.queryKey));
      return Promise.resolve();
    },
  } as unknown as QueryClient;
  return { client, keys };
};

const key = (...parts: unknown[]) => JSON.stringify(parts);

// Every key a POS change must refresh, whatever the ids.
const COMMON = [
  // Catalogue (invalidateCatalog)
  key("products"),
  key("price-history"),
  key("inventory"),
  key("dashboard", "lowStock"),
  key("brands", "list"),
  key("categories"),
  // POS product search
  key("pos", "products"),
  // Orders, bills, returns, daily sales, dashboard
  key("orders", "list"),
  key("pos-bills", "list"),
  key("pos-returns", "list"),
  key("pos-reports"),
  key("dashboard", "overview"),
  key("dashboard", "salesChart"),
];

const detailKeys = (id: string) => [key("orders", "detail", id), key("pos-bills", "detail", id)];

const sorted = (list: string[]) => [...new Set(list)].sort();

test("a sale refreshes every listed key and the new bill's details", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client, ["order-1"]);
  assert.deepEqual(sorted(keys), sorted([...COMMON, ...detailKeys("order-1")]));
});

test("a cancel refreshes every listed key and the cancelled bill's details", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client, ["bill-9"]);
  assert.deepEqual(sorted(keys), sorted([...COMMON, ...detailKeys("bill-9")]));
});

test("a return with an exchange refreshes both bills' details", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client, ["bill-9", "bill-10"]);
  assert.deepEqual(sorted(keys), sorted([...COMMON, ...detailKeys("bill-9"), ...detailKeys("bill-10")]));
});

test("no ids: only the listed keys, no detail key", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client);
  assert.deepEqual(sorted(keys), sorted(COMMON));
});

test("missing ids (null, undefined, empty) are skipped", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client, [null, undefined, "", "bill-3"]);
  assert.deepEqual(sorted(keys), sorted([...COMMON, ...detailKeys("bill-3")]));
});

test("each key is asked once", () => {
  const { client, keys } = fakeClient();
  invalidateAfterPosChange(client, ["bill-3", "bill-3"]);
  assert.equal(keys.length, new Set(keys).size);
});
