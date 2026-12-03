import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { deriveUnitPrice, parsePrice, parseSize, parseUnitPrice } from "../src/lib/parse";
import { parseVtex } from "../src/lib/stores/vtex";
import { decodeEntities, parseWooCommerce } from "../src/lib/stores/woocommerce";

const fixture = (name: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", name), "utf8"));

describe("parse helpers", () => {
  it("parses prices", () => {
    expect(parsePrice("R$ 7,49")).toBe(7.49);
    expect(parsePrice("1.29")).toBe(1.29);
    expect(parsePrice("")).toBeUndefined();
  });
  it("parses unit prices", () => {
    expect(parseUnitPrice("0,85€/lt")).toEqual({ value: 0.85, unit: "L" });
    expect(parseUnitPrice("12,99 €/Kg")).toEqual({ value: 12.99, unit: "kg" });
  });
  it("parses sizes from Brazilian product names", () => {
    expect(parseSize("Arroz Tio João Agulhinha - Tipo 1 5kg")).toEqual({ amount: 5, unit: "kg" });
    expect(parseSize("Leite em Pó Ninho Integral Sachet 750g")).toEqual({ amount: 0.75, unit: "kg" });
    expect(parseSize("Leite UHT Semidesnatado NINHO LEVINHO 1l")).toEqual({ amount: 1, unit: "L" });
    expect(parseSize("Fórmula Infantil Ninho Lata 1,2kg")).toEqual({ amount: 1.2, unit: "kg" });
    expect(parseSize("Refrigerante 6 x 350ml")).toEqual({ amount: 2.1, unit: "L" });
    expect(parseSize("Arroz Catarinão parboilizado")).toBeUndefined();
  });
  it("derives unit price from the name", () => {
    expect(deriveUnitPrice(47.9, undefined, "Leite em Pó Ninho Integral Sachet 750g")).toEqual({ value: 63.87, unit: "kg" });
  });
});

describe("VTEX (Nova Era, search: leite ninho)", () => {
  const json = fixture("novaera.json");
  const p = parseVtex(json, "novaera", "https://www.supernovaera.com.br");

  it("parses available products", () => {
    expect(p[0]).toMatchObject({
      store: "novaera",
      id: "1409640",
      name: "Leite UHT Semidesnatado Tipo A2 Ninho Levinho Forti+ 1L com Tampa",
      brand: "Ninho",
      price: 10.99,
      url: "https://www.supernovaera.com.br/leite-em-248721/p",
    });
    expect(p[0].imageUrl).toMatch(/^https:\/\/mercantilnovaera\.vtexassets\.com\//);
  });

  it("drops products that are out of stock or have no price", () => {
    expect(json.products).toHaveLength(24);
    expect(p).toHaveLength(7);
    expect(p.every((x) => x.price > 0)).toBe(true);
  });

  it("keeps the list price when on promotion", () => {
    expect(p.find((x) => x.id === "1394259")).toMatchObject({ price: 22.9, listPrice: 22.99 });
  });
});

describe("VTEX (Atacadão Manaus, search: arroz)", () => {
  const p = parseVtex(fixture("atacadao.json"), "atacadao", "https://www.atacadao.com.br");

  it("parses regional prices", () => {
    expect(p).toHaveLength(24);
    expect(p[0]).toMatchObject({
      store: "atacadao",
      id: "15018",
      name: "Arroz Tio João Agulhinha - Tipo 1 1kg",
      brand: "Tio João",
      price: 7.49,
      url: "https://www.atacadao.com.br/arroz-tio-joao-agulhinha-tipo-1-12158/p",
    });
  });
});

describe("VTEX (Pátio Gourmet and Bemol, search: feijão carioca)", () => {
  it("parses Pátio Gourmet, skipping unavailable products", () => {
    const json = fixture("patio.json");
    const p = parseVtex(json, "patio", "https://www.patiogourmet.com.br");
    expect(json.products).toHaveLength(7);
    expect(p).toHaveLength(3);
    expect(p.find((x) => x.id === "1408038")).toMatchObject({
      store: "patio",
      name: "Feijão Carioca Granbon Tipo 1 1kg",
      price: 9.49,
      url: "https://www.patiogourmet.com.br/feijao-em-279398/p",
    });
  });

  it("parses Bemol's Manaus prices", () => {
    const p = parseVtex(fixture("bemol.json"), "bemol", "https://www.bemol.com.br");
    expect(p).toHaveLength(4);
    expect(p.find((x) => x.id === "12882")).toMatchObject({
      store: "bemol",
      name: "Feijão Carioca Dona Dê 1kg",
      brand: "DONA DÊ",
      price: 8.49,
      url: "https://www.bemol.com.br/feijao-carioca-dona-de-1kg/p",
    });
  });
});

describe("VTEX products sold by weight", () => {
  it("computes price per kg from the unit multiplier", () => {
    const [p] = parseVtex(
      {
        products: [
          {
            productId: "1",
            productName: "Banana Prata",
            link: "/banana/p",
            items: [{ measurementUnit: "kg", unitMultiplier: 0.5, sellers: [{ commertialOffer: { Price: 3, AvailableQuantity: 5 } }] }],
          },
        ],
      },
      "novaera",
      "https://example.test",
    );
    expect(p).toMatchObject({ price: 3, unitPrice: { value: 6, unit: "kg" }, quantity: "0,5 kg" });
  });
});

describe("WooCommerce (Super Veneza, search: arroz)", () => {
  const p = parseWooCommerce(fixture("veneza.json"), "veneza");

  it("parses products with minor-unit prices", () => {
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({
      store: "veneza",
      id: "3682",
      name: "Arroz Catarinão parboilizado",
      price: 3.99,
      url: "https://superveneza.com/produto/arroz-catarinao-parboilizado-1kg/",
    });
  });

  it("decodes HTML entities, skips out-of-stock and reads sale prices", () => {
    const [x, ...rest] = parseWooCommerce(
      [
        {
          id: 1,
          name: "Feij&atilde;o carioca &#8211; 1kg",
          permalink: "https://superveneza.com/produto/feijao/",
          is_in_stock: true,
          prices: { price: "699", regular_price: "799", currency_minor_unit: 2 },
        },
        { id: 2, name: "Esgotado", permalink: "https://superveneza.com/produto/x/", is_in_stock: false, prices: { price: "100" } },
      ],
      "veneza",
    );
    expect(rest).toHaveLength(0);
    expect(x).toMatchObject({ name: "Feijão carioca – 1kg", price: 6.99, listPrice: 7.99 });
  });

  it("decodes Portuguese accent entities", () => {
    expect(decodeEntities("A&ccedil;&uacute;car Uni&atilde;o &Oacute;leo P&ecirc;ssego n&ordm; 1 &amp; Cia")).toBe(
      "Açúcar União Óleo Pêssego nº 1 & Cia",
    );
  });
});
