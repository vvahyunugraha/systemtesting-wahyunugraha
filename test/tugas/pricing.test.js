import { describe, expect, it } from "vitest";
import { Cart } from "../../src/cart.js";
import { CouponError } from "../../src/errors.js";
import {
  applyCoupon,
  bogoDiscount,
  calculateTotals,
  computeTax,
  pointsEarned,
  redeem,
  roundDiv,
} from "../../src/pricing.js";
import { CHIPS, COFFEE, MILK, NOTEBOOK, SANDWICH, TODAY } from "../fixtures.js";

describe("roundDiv signed & error cases", () => {
  it.each([
    [-5, 2, -3],
    [5, -2, -3],
    [-5, -2, 3],
    [-1, 2, -1],
    [0, -5, 0],
  ])("roundDiv(%i, %i) === %i", (n, d, expected) => {
    const res = roundDiv(n, d);
    expect(res).toBe(expected);
    if (expected === 0) {
      expect(Object.is(res, 0)).toBe(true);
    }
  });

  it.each([
    [10, 0],
    [1.5, 2],
    [10, 2.5],
    [NaN, 2],
    [Infinity, 2],
    ["10", 2],
  ])("roundDiv(%j, %j) throws TypeError", (n, d) => {
    expect(() => roundDiv(n, d)).toThrow(TypeError);
  });
});

describe("applyCoupon fixed, expiry & cap rules", () => {
  it("SAVE5 requires exact 2500 subtotal and gives 500 at 2500", () => {
    const under = new Cart();
    under.add(SANDWICH, 2); // 1750
    under.add(COFFEE, 1);   // 350 -> 2100
    under.add(CHIPS, 2);    // 398 -> 2498
    expect(() => applyCoupon(under, "SAVE5", TODAY)).toThrow(CouponError);

    const exact = new Cart();
    exact.add(NOTEBOOK, 5); // 2500
    expect(applyCoupon(exact, "SAVE5", TODAY)).toBe(500);
  });

  it("SUMMER caps fixed discount at subtotal and respects expiry boundary", () => {
    const cart = new Cart();
    cart.add(CHIPS, 1); // 199 < 300
    expect(applyCoupon(cart, "SUMMER", "2026-08-31")).toBe(199);
    expect(() => applyCoupon(cart, "SUMMER", "2026-09-01")).toThrow(CouponError);
  });

  it("EXPIRED1 works on exact validUntil date and throws the day after", () => {
    const cart = new Cart();
    cart.add(NOTEBOOK, 2); // 1000
    expect(applyCoupon(cart, "EXPIRED1", "2025-01-01")).toBe(200);
    expect(() => applyCoupon(cart, "EXPIRED1", "2025-01-02")).toThrow(CouponError);
  });
});

describe("bogoDiscount custom ratios & validation", () => {
  it.each([
    [350, 0, 2, 1, 0],
    [350, 4, 1, 1, 700],
    [200, 10, 3, 2, 800],
    [500, 5, 2, 0, 0],
  ])("unit=%i qty=%i buy=%i get=%i -> %i", (unit, qty, buy, get, expected) => {
    expect(bogoDiscount(unit, qty, buy, get)).toBe(expected);
  });

  it.each([
    [100, 3, 0, 1],
    [100, 3, -1, 1],
    [100, 3, 2, -1],
    [100, 1.5, 2, 1],
    [100, 3, 1.5, 1],
  ])("rejects invalid bogo args (%i, %i, %i, %i)", (u, q, b, g) => {
    expect(() => bogoDiscount(u, q, b, g)).toThrow(RangeError);
  });
});

describe("computeTax standalone & loyalty boundaries", () => {
  it("computeTax excludes tax-exempt items and supports custom rates", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);   // 700 taxable
    cart.add(SANDWICH, 1); // 875 taxable
    cart.add(MILK, 2);     // 850 exempt
    expect(computeTax(cart)).toBe(130);
    expect(computeTax(cart, 0)).toBe(0);
    expect(computeTax(cart, 1000)).toBe(158);
  });

  it.each([
    [0, 0],
    [9, 0],
    [10, 1],
    [999, 99],
  ])("pointsEarned(%i) === %i", (cents, pts) => {
    expect(pointsEarned(cents)).toBe(pts);
  });

  it.each([
    [0, 0],
    [1, 1],
    [150, 150],
  ])("redeem(%i) === %i cents", (pts, cents) => {
    expect(redeem(pts)).toBe(cents);
  });

  it("pointsEarned & redeem reject floats and negative numbers", () => {
    expect(() => pointsEarned(10.5)).toThrow(RangeError);
    expect(() => redeem(-1)).toThrow(RangeError);
    expect(() => redeem(2.5)).toThrow(RangeError);
  });
});

describe("calculateTotals complex stacking, proration & loyalty caps", () => {
  it("stacks multiple coupons + loyalty points with tax proration across exempt/taxable items", () => {
    const cart = new Cart();
    cart.add(COFFEE, 2);   // 700
    cart.add(SANDWICH, 1); // 875
    cart.add(MILK, 1);     // 425 (tax-exempt)

    const totals = calculateTotals(cart, {
      coupons: ["WELCOME10", "SUMMER"],
      today: TODAY,
      loyaltyPoints: 100,
    });

    expect(totals).toEqual({
      subtotal: 2000,
      discount: 600,
      taxable: 1102,
      tax: 91,
      total: 1491,
    });
  });

  it("caps stacked coupons + loyalty points at subtotal, zeroing tax and total", () => {
    const cart = new Cart();
    cart.add(COFFEE, 1); // 350
    const totals = calculateTotals(cart, {
      coupons: ["HALFOFF", "SUMMER"],
      today: TODAY,
      loyaltyPoints: 500,
    });

    expect(totals).toEqual({
      subtotal: 350,
      discount: 350,
      taxable: 0,
      tax: 0,
      total: 0,
    });
  });

  it("empty cart with loyaltyPoints and custom taxBps stays all zeros", () => {
    const cart = new Cart();
    expect(
      calculateTotals(cart, { taxBps: 1000, loyaltyPoints: 200, today: TODAY }),
    ).toEqual({
      subtotal: 0,
      discount: 0,
      taxable: 0,
      tax: 0,
      total: 0,
    });
  });
});
