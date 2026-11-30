import assert from "node:assert/strict";
import { it } from "node:test";
import { createCart } from "../src/cart.js";
import { createOrderFromCart } from "../src/checkout.js";

it("creates an order from the cart when a shopper checks out", () => {
  const order = createOrderFromCart(createCart());
  assert.equal(order.itemCount, 0);
});
