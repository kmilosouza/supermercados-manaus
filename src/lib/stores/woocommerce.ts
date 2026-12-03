// WooCommerce (used by Super Veneza) exposes a public "Store API" with products as JSON.

import type { ParsedProduct, StoreId } from "../types";
import { cleanText, titleCaseIfLower } from "../parse";
import { fetchJson } from "./http";

interface WooProduct {
  id?: number;
  name?: string;
  permalink?: string;
  is_in_stock?: boolean;
  is_purchasable?: boolean;
  images?: { src?: string; thumbnail?: string }[];
  prices?: { price?: string; regular_price?: string; currency_minor_unit?: number };
}

/** Prices come as integer strings in minor units: "399" with minor_unit 2 → 3.99. */
function toAmount(value: string | undefined, minorUnit = 2): number | undefined {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 ? n / 10 ** minorUnit : undefined;
}

// Accent entities used in Portuguese: &atilde; &eacute; &ccedil; &ocirc; …
const ACCENTS: Record<string, string> = {
  acute: "\u0301",
  grave: "\u0300",
  circ: "\u0302",
  tilde: "\u0303",
  uml: "\u0308",
  cedil: "\u0327",
};
const NAMED: Record<string, string> = { ndash: "–", mdash: "—", ordm: "º", ordf: "ª", deg: "°", reg: "®", trade: "™" };

/** WooCommerce returns names with HTML entities, e.g. "Feij&atilde;o". */
export function decodeEntities(text: string): string {
  return text
    .replace(/&([a-zA-Z])(acute|grave|circ|tilde|uml|cedil);/g, (_, letter, mark) => (letter + ACCENTS[mark]).normalize("NFC"))
    .replace(/&([a-z]+);/g, (m, name) => NAMED[name] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

export function parseWooCommerce(json: WooProduct[], store: StoreId): ParsedProduct[] {
  const products: ParsedProduct[] = [];
  for (const p of json) {
    const name = titleCaseIfLower(cleanText(decodeEntities(p.name ?? "")));
    const minor = p.prices?.currency_minor_unit;
    const price = toAmount(p.prices?.price, minor);
    if (!name || !p.permalink || !price || p.is_in_stock === false || p.is_purchasable === false) continue;
    const regular = toAmount(p.prices?.regular_price, minor);
    products.push({
      store,
      id: String(p.id ?? p.permalink),
      name,
      price,
      listPrice: regular && regular > price ? regular : undefined,
      imageUrl: p.images?.[0]?.thumbnail || p.images?.[0]?.src,
      url: p.permalink,
    });
  }
  return products;
}

export function createWooCommerceSearch(store: StoreId, baseUrl: string) {
  return async function search(q: string, signal?: AbortSignal): Promise<ParsedProduct[]> {
    const url = new URL("/wp-json/wc/store/v1/products", baseUrl);
    url.searchParams.set("search", q);
    url.searchParams.set("per_page", "24");
    return parseWooCommerce(await fetchJson<WooProduct[]>(url, signal), store);
  };
}
