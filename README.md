# Cesta: supermarket price comparison for Manaus (AM, Brazil)

Search a product and compare prices across online supermarkets in **Manaus**, in real time.

This project started as a copy of [supermarket-prices](https://github.com/kmilosouza/supermarket-prices)
(the Portugal version) and keeps the same structure, relevance filtering, sorting and UI.

| Store | Source | Notes |
|---|---|---|
| **Nova Era** | VTEX intelligent search API (JSON) | Manaus chain, full online catalogue |
| **Atacadão** | VTEX intelligent search API, regionalized by CEP | National chain; prices and stock of the Manaus stores (Manaus Moderna, Manaus Japim), resolved from CEP 69005-000 |
| **Super Veneza** | WooCommerce Store API (JSON) | Small online catalogue |
| Carrefour | — | Not included: its API answers 503 to automated requests |
| DB Supermercados | — | Not included: orders by WhatsApp only, no online catalogue |

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # parser tests against saved store responses
```

API: `GET /api/search?q=arroz` returns `{ query, results: [{ store, storeName, products, error? }] }`.

## How it works

```
src/lib/stores/vtex.ts          VTEX adapter (Nova Era, Atacadão); optional region by CEP
src/lib/stores/woocommerce.ts   WooCommerce Store API adapter (Super Veneza)
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, per-store in-memory cache (10 min)
src/lib/relevance.ts            filters out results that do not contain every searched word
src/lib/sort.ts, deals.ts       sorting, best deals and discounts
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
