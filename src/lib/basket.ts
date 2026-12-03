// "Cesta básica": a fixed list of staple items. For each one we search every store, keep only
// products that really are that item in the expected pack size, and pick the cheapest.

import { parseSize } from "./parse";
import { relevance } from "./relevance";
import type { Product } from "./types";

export interface BasketItem {
  id: string;
  /** Shown to the user, e.g. "Arroz branco 5 kg". */
  label: string;
  /** What we send to each store's search. */
  query: string;
  /** Every one of these words must appear in the product name or brand. */
  include: string[];
  /** Products containing any of these words are rejected (e.g. "integral" for white rice). */
  exclude?: string[];
  /** Accepted pack size, in kg or L. */
  size: { min: number; max: number; unit: "kg" | "L" };
}

export const BASKET_ITEMS: BasketItem[] = [
  {
    id: "arroz",
    label: "Arroz branco 5 kg",
    query: "arroz tipo 1 5kg",
    include: ["arroz"],
    exclude: ["integral", "parboilizado", "arboreo", "basmati", "japones", "cateto", "graos", "quinoa", "negro", "vermelho", "risoto"],
    size: { min: 5, max: 5, unit: "kg" },
  },
  {
    id: "feijao",
    label: "Feijão carioca 1 kg",
    query: "feijão carioca 1kg",
    include: ["feijao", "carioca"],
    exclude: ["cozido", "pronto", "temperado"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "acucar",
    label: "Açúcar cristal 1 kg",
    query: "açúcar cristal 1kg",
    include: ["acucar"],
    exclude: ["mascavo", "demerara", "confeiteiro", "light", "adocante", "organico", "coco", "baunilha"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "oleo",
    label: "Óleo de soja 900 ml",
    query: "óleo de soja 900ml",
    include: ["oleo", "soja"],
    exclude: ["sardinha", "atum", "composto"],
    size: { min: 0.9, max: 0.9, unit: "L" },
  },
  {
    id: "cafe",
    // Ground coffee in Manaus is sold mostly in 250 g packs.
    label: "Café torrado e moído 250 g",
    query: "café torrado e moído 250g",
    include: ["cafe"],
    exclude: ["soluvel", "capsula", "capsulas", "grao", "graos", "cappuccino", "sache", "filtro", "descafeinado"],
    size: { min: 0.25, max: 0.25, unit: "kg" },
  },
  {
    id: "macarrao",
    label: "Macarrão espaguete 500 g",
    query: "macarrão espaguete 500g",
    include: ["espaguete"],
    exclude: ["integral", "arroz", "instantaneo", "grano duro"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
  {
    id: "farinha",
    label: "Farinha de mandioca 1 kg",
    query: "farinha de mandioca 1kg",
    include: ["farinha", "mandioca"],
    exclude: ["farofa", "temperada", "pronta"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "sal",
    label: "Sal refinado 1 kg",
    query: "sal refinado 1kg",
    include: ["sal"],
    exclude: ["grosso", "rosa", "marinho", "light", "parrilla", "churrasco", "temperado"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "leite",
    label: "Leite em pó integral 350–400 g",
    query: "leite em pó integral",
    include: ["leite", "po"],
    exclude: ["composto", "formula", "infantil", "desnatado", "semidesnatado", "zero", "lactose", "fases", "prebio"],
    size: { min: 0.35, max: 0.4, unit: "kg" },
  },
  {
    id: "sardinha",
    label: "Sardinha em lata 125 g",
    query: "sardinha lata 125g",
    include: ["sardinha"],
    size: { min: 0.12, max: 0.13, unit: "kg" },
  },
  {
    id: "biscoito",
    label: "Biscoito cream cracker 300–400 g",
    query: "biscoito cream cracker",
    include: ["cream", "cracker"],
    exclude: ["integral", "gergelim", "multigraos"],
    size: { min: 0.3, max: 0.4, unit: "kg" },
  },
  {
    id: "flocao",
    label: "Flocão de milho 500 g",
    query: "flocão de milho",
    include: ["flocao"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
];

/** Pack size from the name, or from the product URL slug when the name has none ("…-1kg/"). */
export function productSize(p: Pick<Product, "name" | "url">) {
  return parseSize(p.name) ?? parseSize(decodeURIComponent(p.url).replace(/[-_/]+/g, " "));
}

// Matched against the name only: a brand like "Café do Ponto" must not make a cornmeal count as coffee.
const hasAll = (words: string[], p: Product) => relevance(words.join(" "), p.name) >= 1;
const hasAny = (words: string[], p: Product) => words.some((w) => relevance(w, p.name) >= 1);

/** Whether a product really is this basket item in an accepted pack size. */
export function matchesItem(item: BasketItem, p: Product): boolean {
  if (!hasAll(item.include, p)) return false;
  if (item.exclude && hasAny(item.exclude, p)) return false;
  const size = productSize(p);
  if (!size || size.unit !== item.size.unit) return false;
  const tolerance = 0.005; // rounding, e.g. 0.9 L written as 900ml
  return size.amount >= item.size.min - tolerance && size.amount <= item.size.max + tolerance;
}

export interface BasketLine {
  item: Pick<BasketItem, "id" | "label">;
  /** Cheapest matching product, or undefined when no store has it. */
  product?: Product;
  /** How many matching products were compared, across all stores. */
  compared: number;
}

export interface BasketResult {
  lines: BasketLine[];
  /** Sum of the cheapest prices of the items that were found. */
  total: number;
  found: number;
  /** Stores that could not be searched for at least one item. */
  unavailableStores: string[];
  generatedAt: string;
}

/** Picks the cheapest matching product for an item from all the stores' results. */
export function pickCheapest(item: BasketItem, products: Product[]): BasketLine {
  const matches = products.filter((p) => matchesItem(item, p));
  const product = matches.reduce<Product | undefined>((best, p) => (!best || p.price < best.price ? p : best), undefined);
  return { item: { id: item.id, label: item.label }, product, compared: matches.length };
}

export function summarize(lines: BasketLine[], unavailableStores: string[], now = new Date()): BasketResult {
  const total = Math.round(lines.reduce((sum, l) => sum + (l.product?.price ?? 0), 0) * 100) / 100;
  return {
    lines,
    total,
    found: lines.filter((l) => l.product).length,
    unavailableStores,
    generatedAt: now.toISOString(),
  };
}
