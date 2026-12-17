import { describe, expect, it } from "vitest";
import { InvalidBarcodeError, UnknownProductError } from "../../src/errors.js";
import {
  CATALOG,
  Product,
  ean13CheckDigit,
  getProduct,
  isValidBarcode,
  parseBarcode,
} from "../../src/products.js";

describe("Product class invariants", () => {
  it("applies default flags and freezes the instance", () => {
    const item = new Product({
      sku: "5901234123457",
      name: "Test Item",
      priceCents: 100,
    });
    expect(item.category).toBe("general");
    expect(item.taxExempt).toBe(false);
    expect(item.ageRestricted).toBe(false);
    expect(item.maxPerTxn).toBeNull();
    expect(Object.isFrozen(item)).toBe(true);
    expect(() => {
      item.priceCents = 999;
    }).toThrow(TypeError);
  });
});

describe("ean13CheckDigit boundaries and validation", () => {
  it.each([
    ["000000000000", 0],
    ["999999999999", 4],
    ["590123412345", 7],
    ["400638133393", 1],
    ["700000000001", 0],
  ])("prefix %s computes check digit %i", (prefix, expected) => {
    expect(ean13CheckDigit(prefix)).toBe(expected);
  });

  it.each([
    ["too short", "59012341234"],
    ["too long", "5901234123457"],
    ["contains letter", "59012341234a"],
    ["leading space", " 59012341234"],
    ["number type", 590123412345],
    ["null", null],
    ["undefined", undefined],
    ["object", { code: "590123412345" }],
  ])("rejects malformed prefix (%s)", (_label, bad) => {
    expect(() => ean13CheckDigit(bad)).toThrow(InvalidBarcodeError);
  });
});

describe("isValidBarcode & parseBarcode", () => {
  it("detects single-digit corruption at every position (0..12) for all catalog SKUs", () => {
    for (const sku of CATALOG.keys()) {
      for (let idx = 0; idx < sku.length; idx++) {
        const flippedDigit = String((Number(sku[idx]) + 1) % 10);
        const corrupted = sku.slice(0, idx) + flippedDigit + sku.slice(idx + 1);
        expect(isValidBarcode(corrupted)).toBe(false);
        expect(() => parseBarcode(corrupted)).toThrow(InvalidBarcodeError);
      }
    }
  });

  it("parseBarcode returns exact code for every catalog SKU", () => {
    for (const sku of CATALOG.keys()) {
      expect(parseBarcode(sku)).toBe(sku);
    }
  });

  it.each([
    ["number", 5901234123457],
    ["array", ["5901234123457"]],
    ["boxed String", new String("5901234123457")],
    ["NaN", NaN],
    ["boolean", true],
  ])("rejects non-string type (%s)", (_label, bad) => {
    expect(isValidBarcode(bad)).toBe(false);
    expect(() => parseBarcode(bad)).toThrow(InvalidBarcodeError);
  });
});

describe("CATALOG & getProduct", () => {
  it("all catalog entries have unique non-empty names and valid EAN-13 SKUs", () => {
    const names = new Set();
    for (const [sku, product] of CATALOG.entries()) {
      expect(product.sku).toBe(sku);
      expect(typeof product.name).toBe("string");
      expect(product.name.trim().length).toBeGreaterThan(0);
      expect(names.has(product.name)).toBe(false);
      names.add(product.name);
      expect(isValidBarcode(sku)).toBe(true);
    }
  });

  it.each([
    "",
    "5901234123457 ",
    " 5901234123457",
    "0000000000000",
    null,
    undefined,
  ])("getProduct throws UnknownProductError for %j", (badSku) => {
    expect(() => getProduct(badSku)).toThrow(UnknownProductError);
  });
});
