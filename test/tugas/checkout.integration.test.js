import { describe, expect, it, vi } from "vitest";
import { Cart } from "../../src/cart.js";
import { StockLedger } from "../../src/inventory.js";
import {
  changeBreakdown,
  payCash,
  payment,
  splitPay,
  toCents,
} from "../../src/payment.js";
import { calculateTotals, pointsEarned } from "../../src/pricing.js";
import { getProduct, parseBarcode } from "../../src/products.js";
import { paginate, renderReceipt, transactionId } from "../../src/receipt.js";
import { runCardCheckout } from "../../src/terminal.js";
import { CIDER, COFFEE, MILK, SANDWICH, TODAY } from "../fixtures.js";

describe("End-to-end multi-module kiosk checkout & rollback", () => {
  it("completes full checkout: barcode -> inventory -> cart -> pricing -> split card/cash -> receipt", async () => {
    const ledger = new StockLedger({
      [COFFEE]: 20,
      [SANDWICH]: 10,
      [MILK]: 8,
      [CIDER]: 6,
    });
    const cart = new Cart();

    const scans = [
      [COFFEE, 2],
      [SANDWICH, 1],
      [MILK, 1],
      [CIDER, 1],
    ];

    cart.verifyAge(parseBarcode(CIDER));
    for (const [rawCode, qty] of scans) {
      const sku = parseBarcode(rawCode);
      getProduct(sku);
      ledger.reserve(sku, qty);
      cart.add(sku, qty);
    }

    const totals = calculateTotals(cart, {
      coupons: ["SAVE5"],
      today: TODAY,
      loyaltyPoints: 99,
    });
    expect(totals).toEqual({
      subtotal: 3499,
      discount: 599,
      taxable: 2547,
      tax: 210,
      total: 3110,
    });

    const terminal = {
      charge: vi
        .fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValueOnce({ status: "approved", authCode: "AUTH777" }),
    };
    const cardResult = await runCardCheckout({
      totalCents: 2000,
      terminal,
      sleep: async () => {},
    });
    expect(cardResult).toEqual({ ok: true, authCode: "AUTH777", attempts: 2 });

    const remainingCents = splitPay(totals.total, [payment("card", 2000)]);
    expect(remainingCents).toBe(1110);

    const tenderedCents = toCents("15.00");
    const changeCents = payCash(remainingCents, tenderedCents);
    expect(changeCents).toBe(390);
    expect(changeBreakdown(changeCents)).toEqual({
      $1: 3,
      quarter: 3,
      dime: 1,
      nickel: 1,
    });

    const earnedPoints = pointsEarned(totals.total);
    expect(earnedPoints).toBe(311);

    const when = new Date(2026, 7, 15, 14, 5, 9);
    const lines = renderReceipt({
      store: "NODE-MART",
      txn: transactionId(when),
      when,
      items: cart.lines.map((l) => ({
        name: l.product.name,
        qty: l.qty,
        lineTotalCents: l.lineTotalCents,
      })),
      subtotalCents: totals.subtotal,
      discountCents: totals.discount,
      taxCents: totals.tax,
      totalCents: totals.total,
      tenderedCents: 2000 + tenderedCents,
      changeCents,
      earnedPoints,
    });

    expect(lines[1]).toBe("TXN-20260815-140509");
    expect(lines).toContain("+311 loyalty points");
    expect(paginate(lines, 6).flat()).toEqual(lines);

    expect(ledger.stockOf(COFFEE)).toBe(18);
    expect(ledger.stockOf(CIDER)).toBe(5);
  });

  it("releases reserved stock when card payment is declined", async () => {
    const ledger = new StockLedger({ [COFFEE]: 10, [SANDWICH]: 5 });
    const cart = new Cart();

    ledger.reserve(COFFEE, 3);
    cart.add(COFFEE, 3);
    ledger.reserve(SANDWICH, 2);
    cart.add(SANDWICH, 2);

    const { total } = calculateTotals(cart, { today: TODAY });
    const terminal = {
      charge: vi.fn().mockResolvedValue({ status: "declined", reason: "EXPIRED_CARD" }),
    };

    const res = await runCardCheckout({
      totalCents: total,
      terminal,
      sleep: async () => {},
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      for (const line of cart.lines) {
        ledger.release(line.product.sku, line.qty);
      }
      cart.clear();
    }

    expect(cart.isEmpty).toBe(true);
    expect(ledger.stockOf(COFFEE)).toBe(10);
    expect(ledger.stockOf(SANDWICH)).toBe(5);
  });
});
