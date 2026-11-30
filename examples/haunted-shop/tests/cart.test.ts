import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addProductToCart, createCart, recalculateCartTotal } from "../src/cart.js";
import { formatPriceInEuro } from "../src/format.js";

const apple = { id: "a1", name: "Apple", priceCents: 120, stock: 3 };

describe("cart", () => {
  it("adds a product to the cart and increases the item quantity", () => {
    const cart = addProductToCart(addProductToCart(createCart(), apple), apple);
    assert.equal(cart.items[0].quantity, 2);
  });

  it("rejects the add request when the product is out of stock", () => {
    assert.throws(() => addProductToCart(createCart(), { ...apple, stock: 0 }));
  });

  it("recalculates the cart total when the cart changes", () => {
    const cart = createCart();
    cart.items.push({ product: apple, quantity: 2 });
    assert.equal(recalculateCartTotal(cart).totalCents, 240);
  });

  it("formats a price with the euro symbol", () => {
    assert.equal(formatPriceInEuro(240), "€2.40");
  });
});
