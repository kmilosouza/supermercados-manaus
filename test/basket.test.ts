import { describe, expect, it } from "vitest";
import { BASKET_ITEMS, matchesItem, pickCheapest, productSize, summarize, type BasketItem } from "../src/lib/basket";
import type { Product } from "../src/lib/types";

const item = (id: string) => BASKET_ITEMS.find((i) => i.id === id)!;

const p = (name: string, over: Partial<Product> = {}): Product => ({
  store: "novaera",
  id: name,
  name,
  price: 1,
  url: "https://example.test/produto/x/p",
  relevance: 1,
  ...over,
});

describe("cesta básica items", () => {
  it("has unique ids and valid size ranges", () => {
    expect(new Set(BASKET_ITEMS.map((i) => i.id)).size).toBe(BASKET_ITEMS.length);
    for (const i of BASKET_ITEMS) expect(i.size.min).toBeLessThanOrEqual(i.size.max);
  });
});

describe("matchesItem", () => {
  it("accepts the right product in the right size", () => {
    expect(matchesItem(item("arroz"), p("Arroz Bulnez Agulhinha Tipo 1 5kg"))).toBe(true);
    expect(matchesItem(item("oleo"), p("Óleo de Soja Concórdia Garrafa 900ml"))).toBe(true);
    expect(matchesItem(item("macarrao"), p("Macarrão de Sêmola Bulnez Espaguete 500g"))).toBe(true);
  });

  it("rejects other sizes", () => {
    expect(matchesItem(item("arroz"), p("Arroz Polido Caçarola Tipo 1 Pacote 1kg"))).toBe(false);
    expect(matchesItem(item("flocao"), p("Flocão de Milho Gota 400g"))).toBe(false);
  });

  it("rejects excluded variants", () => {
    expect(matchesItem(item("arroz"), p("Arroz Integral Tio João 5kg"))).toBe(false);
    expect(matchesItem(item("sal"), p("Sal Marinho Refinado Extra Pacote 1kg"))).toBe(false);
    expect(matchesItem(item("cafe"), p("Café Solúvel Granulado 250g"))).toBe(false);
    expect(matchesItem(item("leite"), p("Composto Lácteo Ninho em Pó 380g"))).toBe(false);
    expect(matchesItem(item("macarrao"), p("Macarrão Instantâneo Espaguete Nissin 500g"))).toBe(false);
  });

  it("matches on the product name only, not the brand", () => {
    expect(matchesItem(item("cafe"), p("Flocão de Milho Nordestino 250g", { brand: "Café do Ponto" }))).toBe(false);
  });

  it("rejects products whose size is unknown", () => {
    expect(matchesItem(item("arroz"), p("Arroz Catarinão branco"))).toBe(false);
  });

  it("reads the size from the URL when the name has none", () => {
    const veneza = p("Arroz Catarinão branco", { url: "https://superveneza.com/produto/arroz-catarinao-branco-5kg/" });
    expect(productSize(veneza)).toEqual({ amount: 5, unit: "kg" });
    expect(matchesItem(item("arroz"), veneza)).toBe(true);
  });
});

describe("pickCheapest / summarize", () => {
  const feijao: BasketItem = item("feijao");

  it("picks the cheapest matching product across stores", () => {
    const line = pickCheapest(feijao, [
      p("Feijão Carioca Bom Bocado 1kg", { price: 6.79, store: "novaera" }),
      p("Feijão Carioca Da Casa 1kg", { price: 6.49, store: "atacadao" }),
      p("Feijão Carioca 2kg", { price: 5 }), // wrong size, cheaper: ignored
      p("Feijão Preto 1kg", { price: 4 }), // wrong product: ignored
    ]);
    expect(line.product?.name).toBe("Feijão Carioca Da Casa 1kg");
    expect(line.compared).toBe(2);
  });

  it("reports items that were not found", () => {
    expect(pickCheapest(feijao, [p("Arroz 5kg")])).toEqual({ item: { id: "feijao", label: feijao.label }, product: undefined, compared: 0 });
  });

  it("totals the prices of the items found", () => {
    const lines = [
      pickCheapest(feijao, [p("Feijão Carioca 1kg", { price: 6.49 })]),
      pickCheapest(item("sal"), [p("Sal Refinado 1kg", { price: 1.49 })]),
      pickCheapest(item("arroz"), []),
    ];
    const r = summarize(lines, [], new Date("2026-12-03T12:00:00Z"));
    expect(r).toMatchObject({ total: 7.98, found: 2, unavailableStores: [], generatedAt: "2026-12-03T12:00:00.000Z" });
  });
});
