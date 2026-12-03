import { BASKET_ITEMS, pickCheapest, summarize, type BasketLine, type BasketResult } from "./basket";
import { searchAllStores } from "./search";

const CONCURRENCY = 3; // items searched at the same time (each hits every store)
const CACHE_TTL_MS = 30 * 60 * 1000;

let cached: { at: number; result: BasketResult } | null = null;
let inFlight: Promise<BasketResult> | null = null;

async function build(): Promise<BasketResult> {
  const lines: BasketLine[] = new Array(BASKET_ITEMS.length);
  const unavailable = new Set<string>();
  let next = 0;

  async function worker() {
    while (next < BASKET_ITEMS.length) {
      const i = next++;
      const item = BASKET_ITEMS[i];
      const { results } = await searchAllStores(item.query);
      for (const r of results) if (r.error) unavailable.add(r.storeName);
      lines[i] = pickCheapest(item, results.flatMap((r) => r.products));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return summarize(lines, [...unavailable]);
}

/** Cheapest cesta básica across all stores. Cached for 30 min; concurrent calls share one build. */
export async function getBasket(): Promise<BasketResult> {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.result;
  inFlight ??= build()
    .then((result) => {
      // Don't keep a result that was affected by a store outage.
      if (result.unavailableStores.length === 0) cached = { at: Date.now(), result };
      return result;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
