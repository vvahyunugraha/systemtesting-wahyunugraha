import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentError } from "../../src/errors.js";
import {
  FlakyCardTerminal,
  makeIdempotencyKey,
  runCardCheckout,
  runCardRefund,
} from "../../src/terminal.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("makeIdempotencyKey", () => {
  it("generates unique keys matching K<timestamp>-<counter>", () => {
    const k1 = makeIdempotencyKey();
    const k2 = makeIdempotencyKey();
    expect(k1).toMatch(/^K\d+-\d+$/);
    expect(k2).toMatch(/^K\d+-\d+$/);
    expect(k1).not.toBe(k2);
  });
});

describe("runCardCheckout advanced retry, backoff & error handling", () => {
  it.each([
    [1, 100, []],
    [2, 100, [100]],
    [3, 100, [100, 200]],
    [4, 50, [50, 100, 200]],
  ])(
    "retries=%i with backoffMs=%i waits %j before succeeding on final attempt",
    async (retries, backoffMs, expectedWaits) => {
      const waits = [];
      const charge = vi.fn();
      for (let i = 1; i < retries; i++) {
        charge.mockRejectedValueOnce(new Error(`FAIL_${i}`));
      }
      charge.mockResolvedValueOnce({ status: "approved", authCode: "OK_FINAL" });

      const res = await runCardCheckout({
        totalCents: 1200,
        terminal: { charge },
        retries,
        backoffMs,
        sleep: async (ms) => waits.push(ms),
      });

      expect(res).toEqual({ ok: true, authCode: "OK_FINAL", attempts: retries });
      expect(waits).toEqual(expectedWaits);
    },
  );

  it("handles missing authCode on approved and missing reason on declined", async () => {
    const approvedNull = {
      charge: vi.fn().mockResolvedValue({ status: "approved" }),
    };
    expect(
      await runCardCheckout({
        totalCents: 500,
        terminal: approvedNull,
        sleep: async () => {},
      }),
    ).toEqual({ ok: true, authCode: null, attempts: 1 });

    const declinedNull = {
      charge: vi.fn().mockResolvedValue({ status: "declined" }),
    };
    expect(
      await runCardCheckout({
        totalCents: 500,
        terminal: declinedNull,
        sleep: async () => {},
      }),
    ).toEqual({ ok: false, reason: "declined", declineCode: null, attempts: 1 });
  });

  it("handles non-Error / falsy rejections as unreachable without crashing", async () => {
    const terminal = {
      charge: vi.fn().mockRejectedValue(null),
    };
    const res = await runCardCheckout({
      totalCents: 500,
      terminal,
      retries: 2,
      sleep: async () => {},
    });
    expect(res).toEqual({
      ok: false,
      reason: "unreachable",
      attempts: 2,
      error: "unknown",
    });
  });

  it("drives real defaultSleep using vi.useFakeTimers()", async () => {
    vi.useFakeTimers();
    const terminal = {
      charge: vi
        .fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockRejectedValueOnce(new Error("NETWORK_DOWN"))
        .mockResolvedValueOnce({ status: "approved", authCode: "FAKE_TIMER_OK" }),
    };

    const promise = runCardCheckout({
      totalCents: 850,
      terminal,
      retries: 3,
      backoffMs: 200,
    });
    await vi.runAllTimersAsync();
    const res = await promise;

    expect(res).toEqual({ ok: true, authCode: "FAKE_TIMER_OK", attempts: 3 });
    expect(terminal.charge).toHaveBeenCalledTimes(3);
  });
});

describe("runCardRefund validation, retries & contract violations", () => {
  it.each([
    ["", 500],
    [null, 500],
    [123, 500],
    ["AUTH1", 0],
    ["AUTH1", -100],
    ["AUTH1", 12.5],
  ])("rejects invalid (%j, %j) before calling terminal.refund", async (authCode, amountCents) => {
    const terminal = { refund: vi.fn() };
    await expect(
      runCardRefund({ authCode, amountCents, terminal, sleep: async () => {} }),
    ).rejects.toThrow(PaymentError);
    expect(terminal.refund).not.toHaveBeenCalled();
  });

  it("retries transient errors with exponential backoff and forwards authCode + amountCents", async () => {
    const waits = [];
    const terminal = {
      refund: vi
        .fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValueOnce({ status: "approved", authCode: "REF_99" }),
    };

    const res = await runCardRefund({
      authCode: "AUTH_1",
      amountCents: 700,
      terminal,
      backoffMs: 150,
      sleep: async (ms) => waits.push(ms),
    });

    expect(res).toEqual({ ok: true, authCode: "REF_99", attempts: 2 });
    expect(waits).toEqual([150]);
    expect(terminal.refund).toHaveBeenCalledWith("AUTH_1", 700);
  });

  it("does not retry declined refunds and reports malformed responses", async () => {
    const declinedTerminal = {
      refund: vi.fn().mockResolvedValue({ status: "declined", reason: "ALREADY_REFUNDED" }),
    };
    expect(
      await runCardRefund({
        authCode: "AUTH_1",
        amountCents: 500,
        terminal: declinedTerminal,
        sleep: async () => {},
      }),
    ).toEqual({
      ok: false,
      reason: "declined",
      declineCode: "ALREADY_REFUNDED",
      attempts: 1,
    });
    expect(declinedTerminal.refund).toHaveBeenCalledTimes(1);

    const malformedTerminal = {
      refund: vi.fn().mockResolvedValue(undefined),
    };
    expect(
      await runCardRefund({
        authCode: "AUTH_1",
        amountCents: 500,
        terminal: malformedTerminal,
        sleep: async () => {},
      }),
    ).toEqual({ ok: false, reason: "malformed", attempts: 1 });
  });

  it("rejects invalid retries count with RangeError", async () => {
    const terminal = { refund: vi.fn() };
    await expect(
      runCardRefund({
        authCode: "AUTH_1",
        amountCents: 500,
        terminal,
        retries: 0,
        sleep: async () => {},
      }),
    ).rejects.toThrow(RangeError);
  });
});

describe("FlakyCardTerminal deterministic branches via Math.random spy", () => {
  it("covers TIMEOUT, NETWORK_DOWN, INSUFFICIENT_FUNDS, and approved charge", async () => {
    vi.useFakeTimers();
    const device = new FlakyCardTerminal();

    vi.spyOn(Math, "random").mockReturnValueOnce(0.01);
    const p1 = device.charge(500);
    const rejection1 = expect(p1).rejects.toThrow("TIMEOUT");
    await vi.runAllTimersAsync();
    await rejection1;

    vi.spyOn(Math, "random").mockReturnValueOnce(0.07);
    const p2 = device.charge(500);
    const rejection2 = expect(p2).rejects.toThrow("NETWORK_DOWN");
    await vi.runAllTimersAsync();
    await rejection2;

    vi.spyOn(Math, "random").mockReturnValueOnce(0.15);
    const p3 = device.charge(500);
    const resolution3 = expect(p3).resolves.toEqual({
      status: "declined",
      reason: "INSUFFICIENT_FUNDS",
    });
    await vi.runAllTimersAsync();
    await resolution3;

    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.123456);
    const p4 = device.charge(500);
    const resolution4 = expect(p4).resolves.toEqual({
      status: "approved",
      authCode: "AUTH123456",
    });
    await vi.runAllTimersAsync();
    await resolution4;
  });

  it("covers TIMEOUT and approved refund", async () => {
    vi.useFakeTimers();
    const device = new FlakyCardTerminal();

    vi.spyOn(Math, "random").mockReturnValueOnce(0.05);
    const p1 = device.refund("AUTH1", 500);
    const rejection1 = expect(p1).rejects.toThrow("TIMEOUT");
    await vi.runAllTimersAsync();
    await rejection1;

    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.654321);
    const p2 = device.refund("AUTH1", 500);
    const resolution2 = expect(p2).resolves.toEqual({
      status: "approved",
      authCode: "REF654321",
    });
    await vi.runAllTimersAsync();
    await resolution2;
  });
});
