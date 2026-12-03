import { describe, expect, it } from "vitest";
import { BASKET_ITEMS, buildBasket, matchesItem, pickCheapest, productSize, type BasketItem, type StoreInfo } from "../src/lib/basket";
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
    for (const i of BASKET_ITEMS) expect(i.size!.min).toBeLessThanOrEqual(i.size!.max);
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

describe("pickCheapest", () => {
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
    expect(pickCheapest(feijao, [p("Arroz 5kg")])).toEqual({ item: { id: "feijao", label: feijao.label }, qty: 1, product: undefined, compared: 0 });
  });
});

describe("buildBasket: comparing stores", () => {
  const items = [item("arroz"), item("feijao"), item("sal")];
  const stores: StoreInfo[] = [
    { id: "novaera", name: "Nova Era", unavailable: false },
    { id: "atacadao", name: "Atacadão", unavailable: false },
    { id: "veneza", name: "Super Veneza", unavailable: false },
  ];
  // Prices: arroz NE 30 / AT 26, feijão NE 6.79 / AT 6.49, sal NE 1.99 / AT 2.59 / VE 1.50
  const productsPerItem = [
    [p("Arroz Tipo 1 5kg", { store: "novaera", price: 30 }), p("Arroz Agulhinha 5kg", { store: "atacadao", price: 26 })],
    [p("Feijão Carioca 1kg", { store: "novaera", price: 6.79 }), p("Feijão Carioca Tipo 1 1kg", { store: "atacadao", price: 6.49 })],
    [
      p("Sal Refinado 1kg", { store: "novaera", price: 1.99 }),
      p("Sal Refinado Lebre 1kg", { store: "atacadao", price: 2.59 }),
      p("Sal Refinado Pop 1kg", { store: "atacadao", price: 2.29 }),
      p("Sal Refinado 1kg", { store: "veneza", price: 1.5 }),
    ],
  ];
  const r = buildBasket(items, productsPerItem, stores, new Date("2026-12-03T12:00:00Z"));
  const byStore = (id: string) => r.stores.find((s) => s.store === id)!;

  it("combines the cheapest item of each store", () => {
    expect(r.lines.map((l) => [l.item.id, l.product?.store, l.product?.price])).toEqual([
      ["arroz", "atacadao", 26],
      ["feijao", "atacadao", 6.49],
      ["sal", "veneza", 1.5],
    ]);
    expect(r).toMatchObject({ total: 33.99, found: 3, generatedAt: "2026-12-03T12:00:00.000Z" });
  });

  it("builds each store's basket with its own cheapest product per item", () => {
    expect(byStore("atacadao")).toMatchObject({ total: 34.78, found: 3, complete: true });
    expect(byStore("atacadao").products.map((x) => x?.price)).toEqual([26, 6.49, 2.29]);
    expect(byStore("novaera")).toMatchObject({ total: 38.78, found: 3, complete: true });
    expect(byStore("veneza")).toMatchObject({ total: 1.5, found: 1, complete: false });
    expect(byStore("veneza").products.map((x) => x?.price)).toEqual([undefined, undefined, 1.5]);
  });

  it("compares each store with combining stores for the same items", () => {
    expect(byStore("atacadao")).toMatchObject({ combinedSameItems: 33.99, extra: 0.79 });
    expect(byStore("novaera")).toMatchObject({ combinedSameItems: 33.99, extra: 4.79 });
    // Veneza only has salt, which is cheapest there: nothing to save on those items.
    expect(byStore("veneza")).toMatchObject({ combinedSameItems: 1.5, extra: 0 });
  });

  it("lists complete stores first, cheapest first", () => {
    expect(r.stores.map((s) => s.store)).toEqual(["atacadao", "novaera", "veneza"]);
  });

  it("names the best single store and the saving of combining", () => {
    expect(r.bestSingleStore).toBe("atacadao");
    expect(r.savingVsBestSingle).toBe(0.79);
  });

  it("never picks a store that failed as the best single store", () => {
    const failing = stores.map((s) => (s.id === "atacadao" ? { ...s, unavailable: true } : s));
    const r2 = buildBasket(items, productsPerItem, failing);
    expect(r2.bestSingleStore).toBe("novaera");
    expect(r2.savingVsBestSingle).toBe(4.79);
    expect(r2.unavailableStores).toEqual(["Atacadão"]);
  });

  it("ignores items that no store has when picking the best single store", () => {
    // Nobody sells feijão: Atacadão still has everything that can be bought.
    const r3 = buildBasket(items, [productsPerItem[0], [], productsPerItem[2]], stores);
    expect(r3.found).toBe(2);
    expect(r3.bestSingleStore).toBe("atacadao");
    expect(r3.savingVsBestSingle).toBe(0.79); // 26 + 2.29 vs 26 + 1.5
  });

  it("has no best single store when none has every item", () => {
    const noArrozAtAtacadao = [productsPerItem[0].filter((x) => x.store !== "atacadao"), productsPerItem[1], productsPerItem[2]];
    const noFeijaoAtNovaEra = [noArrozAtAtacadao[0], productsPerItem[1].filter((x) => x.store !== "novaera"), productsPerItem[2]];
    const r4 = buildBasket(items, noFeijaoAtNovaEra, stores);
    expect(r4.found).toBe(3);
    expect(r4.bestSingleStore).toBeUndefined();
    expect(r4.savingVsBestSingle).toBeUndefined();
  });
});
