// "Produtos principais": common products the user can tick in "Minha lista". Each one has tuned
// matching rules and a fixed pack size (like the cesta básica items), so every store is compared
// on the same product. Anything else is added through the search.

import { BASKET_ITEMS, type BasketItem } from "./basket";

const EXTRA_ITEMS: BasketItem[] = [
  {
    id: "leite-uht",
    label: "Leite UHT integral 1 L",
    query: "leite integral 1l",
    include: ["leite", "integral"],
    exclude: ["po", "zero", "lactose", "condensado", "fermentado", "achocolatado", "vegetal", "coco", "semidesnatado", "desnatado"],
    size: { min: 1, max: 1, unit: "L" },
  },
  {
    id: "farinha-trigo",
    label: "Farinha de trigo 1 kg",
    query: "farinha de trigo 1kg",
    include: ["farinha", "trigo"],
    exclude: ["integral", "pizza", "pastel", "rosca", "temperada", "mistura"],
    size: { min: 1, max: 1, unit: "kg" },
  },
  {
    id: "margarina",
    label: "Margarina 500 g",
    query: "margarina 500g",
    include: ["margarina"],
    exclude: ["light", "culinaria", "folhada"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
  {
    id: "manteiga",
    label: "Manteiga 200 g",
    query: "manteiga 200g",
    include: ["manteiga"],
    exclude: ["garrafa", "ghee", "amendoim", "cacau", "biscoito", "bolacha", "pipoca", "sabor", "base", "vegetal", "alimento", "creme"],
    size: { min: 0.2, max: 0.2, unit: "kg" },
  },
  {
    id: "achocolatado",
    label: "Achocolatado em pó 350–400 g",
    query: "achocolatado em pó",
    include: ["achocolatado"],
    exclude: ["liquido", "zero", "diet", "light", "caixa", "200ml"],
    size: { min: 0.35, max: 0.4, unit: "kg" },
  },
  {
    id: "detergente",
    label: "Detergente líquido 500 ml",
    query: "detergente líquido 500ml",
    include: ["detergente"],
    exclude: ["roupa", "roupas", "maquina", "po", "pastoso", "refil", "galao"],
    size: { min: 0.5, max: 0.5, unit: "L" },
  },
  {
    id: "sabao-po",
    label: "Sabão em pó 1,6 kg",
    query: "sabão em pó 1,6kg",
    include: ["sabao", "po"],
    exclude: ["barra", "liquido", "coco"],
    size: { min: 1.6, max: 1.6, unit: "kg" },
  },
  {
    id: "creme-dental",
    label: "Creme dental 90 g",
    query: "creme dental 90g",
    include: ["creme", "dental"],
    exclude: ["infantil", "kids", "escova", "kit", "leve", "pague"],
    size: { min: 0.09, max: 0.09, unit: "kg" },
  },
];

const ORDER = [
  "arroz", "feijao", "macarrao", "leite-uht", "leite", "acucar", "cafe", "oleo", "farinha", "farinha-trigo",
  "sal", "sardinha", "biscoito", "flocao", "margarina", "manteiga", "achocolatado", "detergente", "sabao-po", "creme-dental",
];

const byId = new Map([...BASKET_ITEMS, ...EXTRA_ITEMS].map((i) => [i.id, i]));

/** The products shown in the "Produtos principais" panel, in display order. */
export const MAIN_PRODUCTS: BasketItem[] = ORDER.map((id) => byId.get(id)!);

/** A main product by id (only those shown in the panel). */
export const mainProduct = (id: string): BasketItem | undefined => (ORDER.includes(id) ? byId.get(id) : undefined);
