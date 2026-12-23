// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { addToCart, availableStock, cartSignature, lineIdOf, removeLine, setLineQuantity } from "./cartOps";
import type { POSCartItem, POSProduct, POSVariant } from "@/services/pos.service";

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value as Record<string, unknown>).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

const hinge: POSProduct = {
  id: "p1",
  name: "Hinge",
  sku: "RK-1",
  price: 10,
  stock_quantity: 4,
  unit_of_measure: "piece",
  is_returnable: true,
  has_variants: false,
  variants: [],
};

const wire: POSProduct = {
  id: "p2",
  name: "Copper wire 1.5 sq mm",
  sku: "RK-2",
  price: 45.5,
  stock_quantity: 12.5,
  unit_of_measure: "metre",
  is_returnable: false,
  has_variants: false,
  variants: [],
};

const v0: POSVariant = {
  id: "v0",
  variant_name: "Brass",
  variant_type: "Finish",
  sku: "RK-3-B",
  price: 120,
  stock_quantity: 0,
  unit_of_measure: "piece",
  is_returnable: true,
};
const lock: POSProduct = {
  id: "p3",
  name: "Door lock",
  sku: "RK-3",
  price: 120,
  stock_quantity: 9,
  unit_of_measure: "piece",
  is_returnable: true,
  has_variants: true,
  variants: [v0, { ...v0, id: "v1", variant_name: "Steel", sku: "RK-3-S", stock_quantity: 9 }],
};

const lineOf = (cart: readonly POSCartItem[], id: string) => cart.find((l) => l.line_id === id);

test("a repeat scan of a whole-unit product adds exactly 1", () => {
  const first = addToCart([], hinge);
  assert.equal(first.cart.length, 1);
  assert.equal(first.cart[0].quantity, 1);
  assert.equal(first.cart[0].line_id, "p1");
  assert.equal(first.focusLineId, null);
  const frozen = deepFreeze(first.cart);
  const second = addToCart(frozen, hinge);
  assert.equal(second.cart[0].quantity, 2);
  assert.equal(frozen[0].quantity, 1, "the old cart is not changed");
  assert.notEqual(second.cart, frozen);
});

test("whole units stop at stock", () => {
  let cart: POSCartItem[] = [];
  for (let i = 0; i < 6; i += 1) cart = addToCart(deepFreeze(cart), hinge).cart;
  assert.equal(cart[0].quantity, 4);
});

test("a loose product is added as 1 and focused", () => {
  const { cart, focusLineId } = addToCart([], wire);
  assert.equal(cart[0].quantity, 1);
  assert.equal(cart[0].unit_of_measure, "metre");
  assert.equal(cart[0].is_returnable, false);
  assert.equal(cart[0].stock_quantity, 12.5);
  assert.equal(focusLineId, "p2");
});

test("a loose product with 0.5 left is added as 0.5", () => {
  const { cart, focusLineId } = addToCart([], { ...wire, stock_quantity: 0.5 });
  assert.equal(cart[0].quantity, 0.5);
  assert.equal(focusLineId, "p2");
});

test("scanning a loose product again focuses its box", () => {
  const first = addToCart([], wire);
  const typed = setLineQuantity(deepFreeze(first.cart), "p2", "2.5");
  const again = addToCart(deepFreeze(typed.cart), wire);
  assert.equal(lineOf(again.cart, "p2")?.quantity, 2.5);
  assert.equal(again.cart.length, 1);
  assert.equal(again.focusLineId, "p2");
});

test("a 0-stock variant never borrows the product's stock", () => {
  assert.equal(availableStock(lock, v0), 0);
  assert.equal(availableStock(lock, lock.variants![1]), 9);
  assert.equal(availableStock(hinge, undefined), 4);
  const before = deepFreeze(addToCart([], hinge).cart);
  const result = addToCart(before, lock, v0);
  assert.equal(result.cart, before);
  assert.equal(result.focusLineId, null);
  assert.equal(result.cart.length, 1);
});

test("a variant line keys on product and variant and takes the variant's details", () => {
  const { cart } = addToCart([], lock, lock.variants![1]);
  assert.equal(cart[0].line_id, lineIdOf("p3", "v1"));
  assert.notEqual(cart[0].line_id, "p3");
  assert.equal(cart[0].variant_id, "v1");
  assert.equal(cart[0].variant_name, "Steel");
  assert.equal(cart[0].sku, "RK-3-S");
  assert.equal(cart[0].stock_quantity, 9);
});

test("typed quantities", () => {
  const wireCart = deepFreeze(addToCart([], wire).cart);
  const ok = setLineQuantity(wireCart, "p2", "2.5");
  assert.equal(ok.error, null);
  assert.equal(lineOf(ok.cart, "p2")?.quantity, 2.5);
  assert.equal(wireCart[0].quantity, 1, "the old cart is not changed");

  const hingeCart = deepFreeze(addToCart([], hinge).cart);
  const fraction = setLineQuantity(hingeCart, "p1", "2.5");
  assert.equal(fraction.error, "This product is sold in whole units");
  assert.equal(fraction.cart, hingeCart);

  const short = deepFreeze(addToCart([], wire).cart);
  const tooMany = setLineQuantity(short, "p2", "13");
  assert.equal(tooMany.error, "Only 12.5 m left");
  assert.equal(tooMany.cart, short);

  const low = deepFreeze(addToCart([], { ...wire, stock_quantity: 2.5 }).cart);
  assert.equal(setLineQuantity(low, "p2", "3").error, "Only 2.5 m left");
  assert.equal(setLineQuantity(low, "p2", "2.5").error, null);

  const places = setLineQuantity(wireCart, "p2", "1.2345");
  assert.equal(places.error, "Enter up to 3 decimal places");
  assert.equal(places.cart, wireCart);

  assert.equal(setLineQuantity(wireCart, "p2", "0").error, "Enter more than 0");
  assert.equal(setLineQuantity(wireCart, "p2", "").error, "Enter a number");
});

test("whole-unit over-stock message has no unit", () => {
  const cart = deepFreeze(addToCart([], hinge).cart);
  assert.equal(setLineQuantity(cart, "p1", "5").error, "Only 4 left");
});

test("remove a line without changing the old cart", () => {
  const cart = deepFreeze([...addToCart([], hinge).cart, ...addToCart([], wire).cart]);
  const next = removeLine(cart, "p1");
  assert.deepEqual(next.map((l) => l.line_id), ["p2"]);
  assert.equal(cart.length, 2);
});

test("signature", () => {
  const cart = addToCart(addToCart([], hinge).cart, wire).cart;
  assert.equal(cartSignature(cart, "SAVE10"), cartSignature(structuredClone(cart), "SAVE10"));
  const more = addToCart(cart, hinge).cart;
  assert.notEqual(cartSignature(more, "SAVE10"), cartSignature(cart, "SAVE10"));
  assert.notEqual(cartSignature(cart, "SAVE20"), cartSignature(cart, "SAVE10"));
  const typed = setLineQuantity(cart, "p2", "1.25").cart;
  assert.notEqual(cartSignature(typed, ""), cartSignature(cart, ""));
});
