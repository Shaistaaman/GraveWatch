import type { Cart } from "./cart.js";

export interface Order {
  id: string;
  totalCents: number;
  itemCount: number;
}

/** When a shopper checks out, create an order from the cart. */
export function createOrderFromCart(cart: Cart): Order {
  return {
    id: `order-${Date.now()}`,
    totalCents: cart.totalCents,
    itemCount: cart.items.reduce((sum, item) => sum + item.quantity, 0),
  };
}

/** Empty the cart after checkout. */
export function emptyCartAfterCheckout(cart: Cart): void {
  cart.items = [];
  cart.totalCents = 0;
}
