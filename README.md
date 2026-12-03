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
- `POST /api/list` with `{ items: [{ query, size?: { amount, unit: "kg" | "L" }, qty }] }` (up to 30) prices
  the user's list and returns the same comparison.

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

## Minha lista

The user builds their own list and compares it like the Cesta Básica:

- **Produtos principais**: 20 common products the user ticks (arroz, feijão, macarrão, leite, café, óleo,
  margarina, detergente, …; `src/lib/catalog.ts`). Each has tuned matching rules and a fixed pack size, like
  the Cesta Básica items, so "Arroz" means white rice 5 kg in every store.
- **Outros produtos**: anything else is found with the search in the panel, or the **+** button on any search
  result. Search results that a main product already covers are not repeated; the panel offers to tick it.
- **Buscar preços** prices the list. The list (with quantities) is kept in the browser's `localStorage`.
- Each searched entry is **the searched words + the pack size of the picked product** ("Leite ninho · 380 g"). Every
  store is searched for those words (in the product name or brand) and its cheapest product in that size is
  used, so stores are compared on the same product. Products without a size (sold by kg or unit) match
  any size. More specific words give closer matches (e.g. "leite ninho integral" instead of "leite ninho").
- Products that no store sells are listed as "não encontrado" and don't stop a store from counting as
  complete for the "best single store".
- Totals multiply each price by its quantity; the comparison, the fair "same items" savings and the best
  single store work exactly as in the Cesta Básica.

## How it works

```
src/lib/stores/vtex.ts          VTEX adapter (Nova Era, Atacadão, Pátio Gourmet, Bemol); optional region by CEP
src/lib/stores/woocommerce.ts   WooCommerce Store API adapter (Super Veneza)
src/lib/stores/index.ts         store registry (add new supermarkets here)
src/lib/search.ts               parallel search, 10 s timeout per store, per-store in-memory cache (10 min)
src/lib/relevance.ts            filters out results that do not contain every searched word
src/lib/sort.ts, deals.ts       sorting, best deals and discounts
src/lib/basket.ts               Cesta Básica items, matching rules and the store comparison
src/lib/basket-search.ts        searches the items in every store (priceItems) and caches the Cesta Básica
src/lib/list.ts                 "Minha lista" request validation, labels and keys
src/lib/catalog.ts              "Produtos principais" (main products the user can tick)
src/app/api/                    search, basket and list API routes
src/components/                 search UI; Comparison.tsx is shared by the Cesta and list panels
test/fixtures/                  real store responses used by the tests
```

- Out-of-stock products (VTEX `AvailableQuantity` 0) are not shown.
- Unit prices (R$/kg, R$/L) are derived from the product name (e.g. "Pacote 1kg", "Garrafa 900ml"),
  or from the weight for products sold by kg.
- Atacadão is a wholesaler: some products have lower prices for larger quantities, which are not shown.
- Store icons in `public/stores/` are each store's own favicon, downloaded from its website
  (`src/components/StoreLogo.tsx`). They are the stores' trademarks, used only to identify them.
- Check each store's terms of use before deploying publicly, and keep request volume low
  (the cache helps with that).

## Roadmap

1. **Crawl + database**: scheduled jobs store prices to enable price history and faster search.
2. **Product matching**: group the same product across stores (by EAN, which VTEX provides, or name/size).
3. **More stores** as they open online shops in Manaus.
4. **Phase 2 – selling products**: auth, cart, checkout.
