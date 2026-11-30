export interface Product {
  id: string;
  name: string;
  priceCents: number;
  stock: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  totalCents: number;
}

export function createCart(): Cart {
  return { items: [], totalCents: 0 };
}

/** Reject the add request when the product is out of stock. */
export function rejectOutOfStockProduct(product: Product): void {
  if (product.stock <= 0) throw new Error(`${product.name} is out of stock`);
}

/** When a shopper adds a product to the cart, increase the item quantity. */
export function addProductToCart(cart: Cart, product: Product): Cart {
  rejectOutOfStockProduct(product);
  const existing = cart.items.find((item) => item.product.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.items.push({ product, quantity: 1 });
  return recalculateCartTotal(cart);
}

/** Recalculate the cart total whenever the cart changes. */
export function recalculateCartTotal(cart: Cart): Cart {
  cart.totalCents = cart.items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);
  return cart;
}
