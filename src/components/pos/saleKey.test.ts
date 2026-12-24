// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { isNoAnswer, saleKeyFor, saleSignature } from "./saleKey";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("a failed attempt keeps the key", () => {
  const first = saleKeyFor(null, "cart-A|452100");
  assert.match(first.key, UUID);
  assert.equal(first.signature, "cart-A|452100");
  assert.equal(first.settled, false);

  // The request timed out (settled stays false); the staff press Complete Sale again.
  const second = saleKeyFor(first, "cart-A|452100");
  assert.equal(second.key, first.key);
  assert.equal(second.settled, false);
});

test("a cart change makes a new key", () => {
  const first = saleKeyFor(null, "cart-A|452100");
  const changed = saleKeyFor(first, "cart-B|452100");
  assert.notEqual(changed.key, first.key);
  assert.match(changed.key, UUID);
  assert.equal(changed.signature, "cart-B|452100");
  assert.equal(changed.settled, false);
});

test("a success makes a new key", () => {
  const first = saleKeyFor(null, "cart-A|452100");
  const next = saleKeyFor({ ...first, settled: true }, "cart-A|452100");
  assert.notEqual(next.key, first.key);
  assert.equal(next.signature, "cart-A|452100");
  assert.equal(next.settled, false);
});

test("the input is never changed", () => {
  const first = Object.freeze(saleKeyFor(null, "cart-A|452100"));
  assert.doesNotThrow(() => saleKeyFor(first, "cart-B|452100"));
  assert.equal(first.signature, "cart-A|452100");
});

test("the signature follows the cart and the quoted total", () => {
  const cart = '{"lines":[["p1",1000]],"coupon":""}';
  assert.equal(saleSignature(cart, 4521), saleSignature(cart, 4521));
  assert.notEqual(saleSignature(cart, 4521), saleSignature(cart, 4521.01));
  assert.notEqual(saleSignature(cart, 4521), saleSignature('{"lines":[["p1",2000]],"coupon":""}', 4521));
  // Float noise in the total never changes the key: worked out in paise.
  assert.equal(saleSignature(cart, 0.1 + 0.2), saleSignature(cart, 0.3));
  assert.notEqual(saleSignature(cart, null), saleSignature(cart, 0));
});

test("no answer", () => {
  assert.equal(isNoAnswer(new Error("Something went wrong")), true);
  const conflict = Object.assign(new Error("Only 2 left of Hinge"), { status: 409 });
  assert.equal(isNoAnswer(conflict), false);
  const forbidden = Object.assign(new Error("You don't have permission to do that."), { status: 403 });
  assert.equal(isNoAnswer(forbidden), false);
  // A 2xx answer with status 0 in its body is the server speaking, not silence.
  assert.equal(isNoAnswer({ error: "Bad", status: 0 }), false);
  assert.equal(isNoAnswer(null), false);
  assert.equal(isNoAnswer(undefined), false);
});
