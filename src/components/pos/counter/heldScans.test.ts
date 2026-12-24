// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { HELD_FULL_NOTE, MAX_HELD, heldScanNote, holdScan } from "./heldScans";

test("holdScan: codes queue in order", () => {
  let queue: readonly string[] = [];
  for (const code of ["111", "222", "333"]) {
    const next = holdScan(queue, code);
    assert.equal(next.accepted, true);
    queue = next.queue;
  }
  assert.deepEqual(queue, ["111", "222", "333"]);
});

test("holdScan: the same code twice is held twice (two of the item)", () => {
  const once = holdScan([], "111").queue;
  assert.deepEqual(holdScan(once, "111").queue, ["111", "111"]);
});

test("holdScan: at most 10; the 11th is refused and the queue is unchanged", () => {
  const full = Array.from({ length: MAX_HELD }, (_, i) => `code${i}`);
  const next = holdScan(full, "extra");
  assert.equal(next.accepted, false);
  assert.equal(next.queue, full);
  assert.equal(MAX_HELD, 10);
});

test("holdScan: does not change the queue it is given", () => {
  const queue = ["111"];
  holdScan(queue, "222");
  assert.deepEqual(queue, ["111"]);
});

test("heldScanNote: none, one, several", () => {
  assert.equal(heldScanNote([]), null);
  assert.equal(heldScanNote(["8901234567893"]), "Scanned 8901234567893. It goes on the next bill.");
  assert.equal(
    heldScanNote(["111", "222", "333"]),
    "Scanned 333 and 2 more. They go on the next bill."
  );
});

test("HELD_FULL_NOTE names the refused code", () => {
  assert.equal(HELD_FULL_NOTE("999"), "10 scans are already waiting. Scan 999 again on the next bill.");
});
