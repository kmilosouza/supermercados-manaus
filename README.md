# Cesta: supermarket price comparison for Manaus (AM, Brazil)

Search a product and compare prices across online supermarkets in **Manaus**, in real time.

This project started as a copy of [supermarket-prices](https://github.com/kmilosouza/supermarket-prices)
(the Portugal version) and keeps the same structure, relevance filtering, sorting and UI.

| Store | Source | Notes |
|---|---|---|
| **Nova Era** | VTEX intelligent search API (JSON) | Manaus chain, full online catalogue |
| **Atacadão** | VTEX intelligent search API, regionalized by CEP | National chain; prices and stock of the Manaus stores (Manaus Moderna, Manaus Japim), resolved from CEP 69005-000 |
| **Pátio Gourmet** | VTEX intelligent search API (JSON) | Manaus chain, full online catalogue (premium prices) |
| **Bemol** | VTEX intelligent search API, regionalized by CEP | Department store with groceries; prices of its Manaus stores |
| **Super Veneza** | WooCommerce Store API (JSON) | Small online catalogue |
| Carrefour | — | Not included: its API answers 503 to automated requests |
| DB Supermercados | — | Not included: orders by WhatsApp only, no online catalogue |
| Yroyak | — | Not included: physical stores only; no online shop found (Dec 2026) |

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # parser tests against saved store responses
```

API:
- `GET /api/search?q=arroz` returns `{ query, results: [{ store, storeName, products, error? }] }`.
- `GET /api/basket` returns the **Cesta Básica** comparison: `{ lines, total, found, stores, bestSingleStore?, savingVsBestSingle?, unavailableStores, generatedAt }`.

## Cesta Básica

The "Cesta Básica" button shows a typical supermarket basket of 12 staples, each at the lowest price found
across all stores, with the store it comes from and the total at the end. Items are defined in
`src/lib/basket.ts`: for each one, the search terms, words that must appear in the product name, words that
exclude a product (e.g. "integral" for white rice) and the accepted pack size (e.g. 5 kg rice), so the
comparison is like for like. The size is read from the product name, or from the product URL when the name
has none. Items that no store has in that size are shown as "não encontrado" and left out of the total.

The panel compares buying the whole basket in each supermarket with combining them (each item where it is
cheapest):
- **Per store**: the cheapest matching product of each item in that store, its total and the missing items.
- **Fair comparison**: a store is compared with the combined price of the *same items* it has, so a store
  missing items does not look cheaper (`extra` = store total − combined price of those items).
- **Savings**: the cheapest store that has every item is the "best single store"; `savingVsBestSingle` is how
  much combining saves compared with it.
- A comparison table shows each item's price per store, with the cheapest highlighted.
The basket is cached for 30 minutes.

## How it works

```
src/lib/stores/vtex.ts          VTEX adapter (Nova Era, Atacadão, Pátio Gourmet, Bemol); optional region by CEP
src/lib/stores/woocommerce.ts   WooCommerce Store API adapter (Super Veneza)
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, per-store in-memory cache (10 min)
src/lib/relevance.ts            filters out results that do not contain every searched word
src/lib/sort.ts, deals.ts       sorting, best deals and discounts
src/lib/basket.ts               Cesta Básica items and matching rules; basket-search.ts builds it
src/app/api/search/route.ts     API route
src/components/                 search UI
test/fixtures/                  real store responses used by the tests
```

- Out-of-stock products (VTEX `AvailableQuantity` 0) are not shown.
- Unit prices (R$/kg, R$/L) are derived from the product name (e.g. "Pacote 1kg", "Garrafa 900ml"),
  or from the weight for products sold by kg.
- Atacadão is a wholesaler: some products have lower prices for larger quantities, which are not shown.
- Check each store's terms of use before deploying publicly, and keep request volume low
  (the cache helps with that).

## Roadmap

1. **Crawl + database**: scheduled jobs store prices to enable price history and faster search.
2. **Product matching**: group the same product across stores (by EAN, which VTEX provides, or name/size).
3. **More stores** as they open online shops in Manaus.
4. **Phase 2 – selling products**: auth, cart, checkout.
