import { describe, expect, it } from "vitest";
import { PaymentError } from "../../src/errors.js";
import {
  CARD_DECLINE_THRESHOLD_CENTS,
  changeBreakdown,
  payCard,
  payCash,
  payment,
  splitPay,
  toCents,
} from "../../src/payment.js";

describe("toCents edge & coercion cases", () => {
  it.each([
    [" 12.50 ", 1250],
    ["1e2", 10000],
    ["-0.01", -1],
    [-5, -500],
    [0, 0],
    ["0.00", 0],
  ])("converts %j to %i cents", (input, expected) => {
    expect(toCents(input)).toBe(expected);
  });

  it.each([
    "   ",
    Infinity,
    -Infinity,
    "0.005",
    1.234,
    { amount: 10 },
  ])("rejects %j with PaymentError", (bad) => {
    expect(() => toCents(bad)).toThrow(PaymentError);
  });
});

describe("payment factory & payCard / payCash validation", () => {
  it("payment returns a frozen object and rejects non-integer cents", () => {
    const p = payment("gift", 500);
    expect(p).toEqual({ kind: "gift", amountCents: 500 });
    expect(Object.isFrozen(p)).toBe(true);
    expect(() => {
      p.amountCents = 1000;
    }).toThrow(TypeError);

    for (const bad of [12.5, "100", NaN, null]) {
      expect(() => payment("cash", bad)).toThrow(PaymentError);
    }
  });

  it("payCard accepts 1 cent and exact threshold, rejects above threshold", () => {
    expect(payCard(1)).toEqual({ kind: "card", amountCents: 1 });
    expect(payCard(CARD_DECLINE_THRESHOLD_CENTS)).toEqual({
      kind: "card",
      amountCents: CARD_DECLINE_THRESHOLD_CENTS,
    });
    expect(() => payCard(CARD_DECLINE_THRESHOLD_CENTS + 1)).toThrow(PaymentError);
  });

  it("payCash rejects negative totalCents even when tenderedCents is positive", () => {
    expect(() => payCash(-1, 100)).toThrow(PaymentError);
  });
});

describe("changeBreakdown & splitPay", () => {
  it("uses every USD denomination greedily for 3891 cents", () => {
    expect(changeBreakdown(3891)).toEqual({
      $20: 1,
      $10: 1,
      $5: 1,
      $1: 3,
      quarter: 3,
      dime: 1,
      nickel: 1,
      penny: 1,
    });
  });

  it.each([-1, 1.5, "100", NaN])("changeBreakdown rejects %j", (bad) => {
    expect(() => changeBreakdown(bad)).toThrow(PaymentError);
  });

  it("splitPay handles multi-tender payments and rejects non-positive entries mid-list", () => {
    const remaining = splitPay(2500, [
      payment("gift", 500),
      payment("cash", 1000),
      payment("card", 750),
    ]);
    expect(remaining).toBe(250);

    expect(() =>
      splitPay(1000, [payment("cash", 500), payment("card", -100)]),
    ).toThrow(PaymentError);
  });
});
