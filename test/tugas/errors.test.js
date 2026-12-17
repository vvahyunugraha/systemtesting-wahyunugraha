import { describe, expect, it } from "vitest";
import {
  AgeRestrictedError,
  CouponError,
  InsufficientStockError,
  InvalidBarcodeError,
  InvalidQuantityError,
  InventoryError,
  KioskError,
  PaymentError,
  UnknownProductError,
} from "../../src/errors.js";

const SUBCLASSES = [
  ["UnknownProductError", UnknownProductError],
  ["InvalidBarcodeError", InvalidBarcodeError],
  ["InvalidQuantityError", InvalidQuantityError],
  ["AgeRestrictedError", AgeRestrictedError],
  ["CouponError", CouponError],
  ["PaymentError", PaymentError],
  ["InsufficientStockError", InsufficientStockError],
  ["InventoryError", InventoryError],
];

describe("KioskError hierarchy & isolation", () => {
  it("KioskError inherits from built-in Error", () => {
    const err = new KioskError("base failure");
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(KioskError);
    expect(err.message).toBe("base failure");
  });

  it.each(SUBCLASSES)(
    "%s inherits from KioskError and Error, and preserves message & cause",
    (label, ErrClass) => {
      const rootCause = new Error("root");
      const err = new ErrClass(`${label} occurred`, { cause: rootCause });
      expect(err).toBeInstanceOf(ErrClass);
      expect(err).toBeInstanceOf(KioskError);
      expect(err).toBeInstanceOf(Error);
      expect(err.message).toBe(`${label} occurred`);
      expect(err.cause).toBe(rootCause);
    },
  );

  it("error subclasses are mutually distinct (no cross-matching)", () => {
    for (const [, ClassA] of SUBCLASSES) {
      const instance = new ClassA("x");
      for (const [, ClassB] of SUBCLASSES) {
        if (ClassA !== ClassB) {
          expect(instance).not.toBeInstanceOf(ClassB);
        }
      }
    }
  });
});
