import { describe, expect, it } from "vitest";
import { InsufficientStockError, InventoryError } from "../../src/errors.js";
import { StockLedger } from "../../src/inventory.js";
import { COFFEE, MILK, SANDWICH, makeLedger } from "../fixtures.js";

describe("StockLedger initialization & setStock", () => {
  it("empty constructor defaults any SKU to 0", () => {
    const ledger = new StockLedger();
    expect(ledger.stockOf(COFFEE)).toBe(0);
  });

  it("constructor rejects invalid initial stock quantities", () => {
    expect(() => new StockLedger({ [COFFEE]: 0 })).toThrow(InventoryError);
    expect(() => new StockLedger({ [COFFEE]: -5 })).toThrow(InventoryError);
    expect(() => new StockLedger({ [COFFEE]: 1.5 })).toThrow(InventoryError);
  });

  it("setStock allows resetting to 0 and rejects negative or non-integer values", () => {
    const ledger = makeLedger();
    ledger.setStock(COFFEE, 0);
    expect(ledger.stockOf(COFFEE)).toBe(0);

    for (const bad of [-1, 2.5, "10", null, NaN]) {
      expect(() => ledger.setStock(COFFEE, bad)).toThrow(InventoryError);
    }
  });
});

describe("StockLedger release, restock & multi-step workflows", () => {
  it("release on an uninitialized SKU adds to zero stock", () => {
    const ledger = new StockLedger();
    ledger.release(SANDWICH, 4);
    expect(ledger.stockOf(SANDWICH)).toBe(4);
  });

  it.each([0, -2, 1.25, "3", false, NaN])(
    "release & restock reject invalid qty %j",
    (badQty) => {
      const ledger = makeLedger();
      expect(() => ledger.release(MILK, badQty)).toThrow(InventoryError);
      expect(() => ledger.restock(MILK, badQty)).toThrow(InventoryError);
    },
  );

  it("reserve -> partial release -> restock keeps ledger consistent", () => {
    const ledger = makeLedger(); // COFFEE: 40
    const remaining = ledger.reserve(COFFEE, 15);
    expect(remaining).toBe(25);
    ledger.release(COFFEE, 5);
    expect(ledger.stockOf(COFFEE)).toBe(30);
    ledger.restock(COFFEE, 10);
    expect(ledger.stockOf(COFFEE)).toBe(40);
  });

  it("failed reserve does not alter existing stock", () => {
    const ledger = makeLedger(); // MILK: 6
    expect(() => ledger.reserve(MILK, 7)).toThrow(InsufficientStockError);
    expect(ledger.stockOf(MILK)).toBe(6);
  });
});

describe("StockLedger isLow edge cases", () => {
  it.each([
    [0, -1, false],
    [1, 0, false],
    [9, 10, true],
    [10, 10, false],
  ])("stock %i with threshold %i -> isLow=%s", (stock, threshold, expected) => {
    const ledger = new StockLedger();
    ledger.setStock(COFFEE, stock);
    expect(ledger.isLow(COFFEE, threshold)).toBe(expected);
  });
});
