// Save as: lib/pricing.ts
// Single source of truth for sale prices. Every place that shows or charges a product's
// price (card, product page, cart, checkout, and the server-side order route) must go
// through finalPrice() so they can never disagree.
import type { Product } from "@/types/store";

type Priced = Pick<Product, "price" | "discount_percent">;

/** Rounds a percent to 4 decimals — enough to hit any exact sale price the admin types. */
export function normalizePercent(value: unknown): number {
  const pct = Math.round((Number(value) || 0) * 10000) / 10000;
  return Math.min(Math.max(pct, 0), 99);
}

/** Percent off (decimals allowed, e.g. 6.6667), clamped to 0–99. Missing/invalid values mean "no discount". */
export function discountPercent(product: Pick<Product, "discount_percent">): number {
  return normalizePercent(product.discount_percent);
}

/** Whole-number percent for badges ("-7%"); never shows "-0%" for a real discount. */
export function discountBadge(product: Pick<Product, "discount_percent">): number {
  const pct = discountPercent(product);
  return pct > 0 ? Math.max(1, Math.round(pct)) : 0;
}

export function hasDiscount(product: Pick<Product, "discount_percent">): boolean {
  return discountPercent(product) > 0;
}

/**
 * "1,900 DA" as one left-to-right unit. The invisible isolate marks (U+2066 … U+2069) stop
 * Arabic (right-to-left) text from splitting the number from its currency ("DA1,900").
 * Works in JSX text and in plain strings such as <option> labels.
 */
export function formatPrice(amount: number, currency = "DZD", sign = ""): string {
  return `⁦${sign}${(Number(amount) || 0).toLocaleString("en-US")} ${currency}⁩`;
}

/** The price the customer actually pays for one unit. */
export function finalPrice(product: Priced): number {
  const pct = discountPercent(product);
  if (pct === 0) return product.price;
  return Math.round((product.price * (100 - pct)) / 100);
}
