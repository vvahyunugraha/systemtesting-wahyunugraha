import { describe, expect, it } from "vitest";
import {
  formatMoney,
  paginate,
  renderReceipt,
  transactionId,
} from "../../src/receipt.js";

describe("formatMoney extended cases", () => {
  it.each([
    [0, "$0.00"],
    [-1, "-$0.01"],
    [-123456, "-$1,234.56"],
    [100000000, "$1,000,000.00"],
  ])("formatMoney(%i) === %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });
});

describe("transactionId boundaries", () => {
  it.each([
    [new Date(2026, 0, 1, 0, 0, 0), "TXN-20260101-000000"],
    [new Date(2026, 11, 31, 23, 59, 59), "TXN-20261231-235959"],
  ])("formats %s as %s", (date, expected) => {
    expect(transactionId(date)).toBe(expected);
  });
});

describe("paginate edge cases & immutability", () => {
  it("perPage = 1 splits every line into its own page without mutating input", () => {
    const lines = ["L1", "L2", "L3"];
    const pages = paginate(lines, 1);
    expect(pages).toEqual([["L1"], ["L2"], ["L3"]]);
    pages[0].push("MUTATED");
    expect(lines).toEqual(["L1", "L2", "L3"]);
  });

  it("perPage equal to lines.length returns a single page", () => {
    expect(paginate(["a", "b", "c"], 3)).toEqual([["a", "b", "c"]]);
  });

  it.each([0, -5, 1.5, Infinity, null, true, "3"])(
    "rejects invalid perPage %j",
    (bad) => {
      expect(() => paginate(["a"], bad)).toThrow(RangeError);
    },
  );
});

describe("renderReceipt conditional sections & pagination", () => {
  it("omits DISCOUNT when 0, includes loyalty line when > 0, and handles >= 40-char store name", () => {
    const longStore = "NODE-MART SUPERSTORE FLAGSHIP BRANCH #01"; // 40 chars
    const lines = renderReceipt({
      store: longStore,
      txn: "TXN-20260815-120000",
      when: new Date(2026, 7, 15, 12, 0, 0),
      items: [{ name: "Whole Milk 1gal", qty: 1, lineTotalCents: 425 }],
      subtotalCents: 425,
      discountCents: 0,
      taxCents: 0,
      totalCents: 425,
      tenderedCents: 500,
      changeCents: 75,
      earnedPoints: 42,
    });

    expect(lines[0]).toBe(longStore);
    expect(lines.some((l) => l.startsWith("DISCOUNT"))).toBe(false);
    expect(lines).toContain("+42 loyalty points");

    const paged = paginate(lines, 4);
    expect(paged.flat()).toEqual(lines);
  });
});
