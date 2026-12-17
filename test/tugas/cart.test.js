import { describe, expect, it } from "vitest";
import { Cart, CartLine } from "../../src/cart.js";
import {
  AgeRestrictedError,
  InvalidQuantityError,
  UnknownProductError,
} from "../../src/errors.js";
import { getProduct } from "../../src/products.js";
import { CHIPS, CIDER, COFFEE, MILK, SANDWICH, SHOT } from "../fixtures.js";

describe("CartLine invariants", () => {
  it("computes lineTotalCents and freezes the CartLine instance", () => {
    const product = getProduct(COFFEE);
    const line = new CartLine(product, 3);
    expect(line.lineTotalCents).toBe(1050);
    expect(Object.isFrozen(line)).toBe(true);
    expect(() => {
      line.qty = 10;
    }).toThrow(TypeError);
  });
});

describe("Cart age verification & isolation", () => {
  it("verifyAge rejects unknown SKU with UnknownProductError", () => {
    const cart = new Cart();
    expect(() => cart.verifyAge("9999999999999")).toThrow(UnknownProductError);
  });

  it("verifying age for cider allows adding cider repeatedly and persists across clear()", () => {
    const cart = new Cart();
    cart.verifyAge(CIDER);
    cart.add(CIDER, 2);
    expect(cart.subtotalCents).toBe(2998);
    cart.clear();
    expect(cart.isEmpty).toBe(true);
    cart.add(CIDER, 1);
    expect(cart.itemCount).toBe(1);
  });

  it("unverified age-restricted item still throws even after another item is added", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);
    expect(() => cart.add(CIDER, 1)).toThrow(AgeRestrictedError);
    expect(cart.itemCount).toBe(2);
  });
});

describe("Cart maxPerTxn & line mutation safety", () => {
  it("enforces maxPerTxn across incremental adds without mutating existing qty on failure", () => {
    const cart = new Cart();
    cart.add(SHOT, 2);
    cart.add(SHOT, 2);
    expect(cart.itemCount).toBe(4);
    expect(() => cart.add(SHOT, 1)).toThrow(InvalidQuantityError);
    expect(cart.itemCount).toBe(4);

    // Removing the line resets its count and allows adding up to maxPerTxn again
    cart.remove(SHOT);
    expect(cart.isEmpty).toBe(true);
    cart.add(SHOT, 4);
    expect(cart.itemCount).toBe(4);
  });

  it("lines getter returns a defensive array copy", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1);
    cart.add(MILK, 2);
    const snapshot = cart.lines;
    snapshot.pop();
    expect(cart.lines).toHaveLength(2);
  });

  it("remove on missing SKU is a safe no-op and maintains totals", () => {
    const cart = new Cart();
    cart.add(SANDWICH, 1);
    cart.add(CHIPS, 2);
    cart.remove("0000000000000");
    expect(cart.itemCount).toBe(3);
    expect(cart.subtotalCents).toBe(875 + 2 * 199);
  });
});
