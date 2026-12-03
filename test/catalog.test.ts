import { describe, expect, it } from "vitest";
import { matchesItem } from "../src/lib/basket";
import { MAIN_PRODUCTS, mainProduct } from "../src/lib/catalog";
import { toBasketItems } from "../src/lib/list";
import type { Product } from "../src/lib/types";

const p = (name: string): Product => ({ store: "novaera", id: name, name, price: 1, url: "https://example.test/x/p", relevance: 1 });
const item = (id: string) => mainProduct(id)!;

describe("main products", () => {
  it("are 20 unique items with a pack size", () => {
    expect(MAIN_PRODUCTS).toHaveLength(20);
    expect(new Set(MAIN_PRODUCTS.map((i) => i.id)).size).toBe(20);
    for (const i of MAIN_PRODUCTS) expect(i.size).toBeDefined();
    expect(MAIN_PRODUCTS.slice(0, 4).map((i) => i.id)).toEqual(["arroz", "feijao", "macarrao", "leite-uht"]);
  });

  it("only exposes items shown in the panel", () => {
    expect(mainProduct("arroz")?.label).toBe("Arroz branco 5 kg");
    expect(mainProduct("nope")).toBeUndefined();
  });

  it("match the right products", () => {
    expect(matchesItem(item("leite-uht"), p("Leite UHT Elegê Integral 1L"))).toBe(true);
    expect(matchesItem(item("leite-uht"), p("Leite Piracanjuba Integral Zero Lactose 1L"))).toBe(false);
    expect(matchesItem(item("manteiga"), p("Manteiga Comum com Sal Italac 200g"))).toBe(true);
    expect(matchesItem(item("manteiga"), p("Alimento à Base de Manteiga Favorita Sal 200g"))).toBe(false);
    expect(matchesItem(item("detergente"), p("Detergente Lava Louça Limpol Coco Embalagem 500ml"))).toBe(true);
    expect(matchesItem(item("detergente"), p("Detergente Líquido Limpol Neutro 5L"))).toBe(false);
    expect(matchesItem(item("creme-dental"), p("Creme Dental Colgate Total 12 Whitening 4 un de 90g Leve Mais Pague Menos"))).toBe(false);
  });
});

describe("list requests with ticked items", () => {
  it("uses the main product's own rules and the quantity", () => {
    const r = toBasketItems({ items: [{ id: "arroz", qty: 2 }, { query: "bolacha maria", size: { amount: 0.4, unit: "kg" }, qty: 1 }] });
    if ("error" in r) throw new Error(r.error);
    expect(r[0]).toMatchObject({ id: "arroz", label: "Arroz branco 5 kg", qty: 2, size: { min: 5, max: 5, unit: "kg" } });
    expect(r[1]).toMatchObject({ label: "Bolacha maria · 400 g", qty: 1 });
  });

  it("ignores an item ticked twice and rejects unknown ids", () => {
    const r = toBasketItems({ items: [{ id: "sal", qty: 1 }, { id: "sal", qty: 3 }] });
    expect(Array.isArray(r) && r.length).toBe(1);
    expect(toBasketItems({ items: [{ id: "caviar", qty: 1 }] })).toEqual({ error: "Produto 1: produto desconhecido." });
  });
});
