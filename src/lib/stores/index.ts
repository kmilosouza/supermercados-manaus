import type { ParsedProduct, StoreId } from "../types";
import { createVtexSearch } from "./vtex";
import { createWooCommerceSearch } from "./woocommerce";

export interface StoreAdapter {
  id: StoreId;
  name: string;
  search: (query: string, signal?: AbortSignal) => Promise<ParsedProduct[]>;
  /** How long successful results are cached; 0 disables caching. Defaults to 10 minutes. */
  cacheTtlMs?: number;
}

/** A postal code (CEP) in central Manaus, used by stores that price by region. */
export const MANAUS_CEP = "69005000";

/** To add a supermarket, write an adapter and register it here. */
export const STORES: StoreAdapter[] = [
  {
    id: "novaera",
    name: "Nova Era",
    search: createVtexSearch({ store: "novaera", baseUrl: "https://www.supernovaera.com.br" }),
  },
  {
    id: "atacadao",
    name: "Atacadão",
    // National chain: prices and stock depend on the region (Manaus Moderna / Manaus Japim stores).
    search: createVtexSearch({ store: "atacadao", baseUrl: "https://www.atacadao.com.br", postalCode: MANAUS_CEP }),
  },
  {
    id: "patio",
    name: "Pátio Gourmet",
    search: createVtexSearch({ store: "patio", baseUrl: "https://www.patiogourmet.com.br" }),
  },
  {
    id: "bemol",
    name: "Bemol",
    // Department store with groceries; prices of its Manaus stores, resolved from the CEP.
    search: createVtexSearch({ store: "bemol", baseUrl: "https://www.bemol.com.br", postalCode: MANAUS_CEP }),
  },
  {
    id: "veneza",
    name: "Super Veneza",
    search: createWooCommerceSearch("veneza", "https://superveneza.com"),
  },
];
