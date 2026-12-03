// VTEX is used by Nova Era and Atacadão. Its "intelligent search" API returns products as JSON.
// Stores that price by region (Atacadão) need a regionId, which VTEX derives from a postal code.

import type { ParsedProduct, StoreId } from "../types";
import { absoluteUrl, cleanText } from "../parse";
import { fetchJson } from "./http";

interface VtexOffer {
  Price?: number;
  ListPrice?: number;
  AvailableQuantity?: number;
}
interface VtexItem {
  itemId?: string;
  measurementUnit?: string;
  unitMultiplier?: number;
  images?: { imageUrl?: string }[];
  sellers?: { commertialOffer?: VtexOffer }[];
}
interface VtexProduct {
  productId?: string;
  productName?: string;
  brand?: string;
  link?: string;
  items?: VtexItem[];
}
export interface VtexSearchResponse {
  products?: VtexProduct[];
}

/** Picks the cheapest offer that is actually available. */
function bestOffer(item: VtexItem): VtexOffer | undefined {
  return (item.sellers ?? [])
    .map((s) => s.commertialOffer)
    .filter((o): o is VtexOffer => !!o && (o.AvailableQuantity ?? 0) > 0 && (o.Price ?? 0) > 0)
    .sort((a, b) => a.Price! - b.Price!)[0];
}

export function parseVtex(json: VtexSearchResponse, store: StoreId, baseUrl: string): ParsedProduct[] {
  const products: ParsedProduct[] = [];
  for (const p of json.products ?? []) {
    const name = cleanText(p.productName);
    const url = absoluteUrl(p.link, baseUrl);
    // A product can have several SKUs; use the first one with an available offer.
    const item = p.items?.find((i) => bestOffer(i));
    const offer = item && bestOffer(item);
    if (!name || !url || !item || !offer?.Price) continue;

    const price = offer.Price;
    const sizeKg = item.measurementUnit?.toLowerCase() === "kg" ? item.unitMultiplier : undefined;
    products.push({
      store,
      id: String(p.productId ?? item.itemId ?? url),
      name,
      brand: cleanText(p.brand) || undefined,
      price,
      listPrice: offer.ListPrice && offer.ListPrice > price ? offer.ListPrice : undefined,
      // Products sold by weight (e.g. fruit) state their weight; otherwise derived from the name later.
      unitPrice: sizeKg ? { value: Math.round((price / sizeKg) * 100) / 100, unit: "kg" } : undefined,
      quantity: sizeKg ? `${String(sizeKg).replace(".", ",")} kg` : undefined,
      imageUrl: item.images?.[0]?.imageUrl,
      url,
    });
  }
  return products;
}

interface VtexStoreOptions {
  store: StoreId;
  baseUrl: string;
  /** For stores that price by region: a postal code in the target city. */
  postalCode?: string;
}

const REGION_TTL_MS = 24 * 60 * 60 * 1000;

export function createVtexSearch({ store, baseUrl, postalCode }: VtexStoreOptions) {
  let region: { id: string; at: number } | null = null;

  async function regionId(signal?: AbortSignal): Promise<string | undefined> {
    if (!postalCode) return undefined;
    if (region && Date.now() - region.at < REGION_TTL_MS) return region.id;
    const url = new URL("/api/checkout/pub/regions", baseUrl);
    url.searchParams.set("country", "BRA");
    url.searchParams.set("postalCode", postalCode);
    const regions = await fetchJson<{ id?: string; sellers?: unknown[] }[]>(url, signal);
    const id = regions.find((r) => r.id && r.sellers?.length)?.id;
    if (!id) throw new Error(`não atende o CEP ${postalCode}.`);
    region = { id, at: Date.now() };
    return id;
  }

  return async function search(q: string, signal?: AbortSignal): Promise<ParsedProduct[]> {
    const url = new URL("/api/io/_v/api/intelligent-search/product_search", baseUrl);
    url.searchParams.set("query", q);
    url.searchParams.set("count", "24");
    url.searchParams.set("locale", "pt-BR");
    url.searchParams.set("hideUnavailableItems", "true");
    const rid = await regionId(signal);
    if (rid) url.searchParams.set("regionId", rid);
    return parseVtex(await fetchJson<VtexSearchResponse>(url, signal), store, baseUrl);
  };
}
