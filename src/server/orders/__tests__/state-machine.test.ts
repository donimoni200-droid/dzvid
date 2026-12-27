import { describe, expect, it } from "vitest";

import {
  ORDER_TRANSITIONS,
  OrderTransitionError,
  assertTransition,
  canOpenDispute,
  canRequestRevision,
  canSubmit,
  canTransition,
} from "@/server/orders/state-machine";

describe("order state machine", () => {
  it("follows the documented happy path", () => {
    const path = [
      "PENDING_PAYMENT",
      "FUNDED",
      "IN_PROGRESS",
      "SUBMITTED",
      "APPROVED",
      "COMPLETED",
    ] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i], path[i + 1])).toBe(true);
    }
  });

  it("supports the shipping detour", () => {
    expect(canTransition("FUNDED", "AWAITING_SHIPMENT")).toBe(true);
    expect(canTransition("AWAITING_SHIPMENT", "IN_PROGRESS")).toBe(true);
  });

  it("supports the revision loop", () => {
    expect(canTransition("SUBMITTED", "REVISION_REQUESTED")).toBe(true);
    expect(canTransition("REVISION_REQUESTED", "SUBMITTED")).toBe(true);
  });

  it("rejects illegal jumps", () => {
    expect(canTransition("PENDING_PAYMENT", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "IN_PROGRESS")).toBe(false);
    expect(canTransition("CANCELLED", "FUNDED")).toBe(false);
    expect(() => assertTransition("SUBMITTED", "FUNDED")).toThrow(
      OrderTransitionError,
    );
  });

  it("terminal states have no transitions", () => {
    expect(ORDER_TRANSITIONS.COMPLETED).toHaveLength(0);
    expect(ORDER_TRANSITIONS.CANCELLED).toHaveLength(0);
  });

  it("disputes resolve to completed or cancelled", () => {
    expect(canTransition("DISPUTED", "COMPLETED")).toBe(true);
    expect(canTransition("DISPUTED", "CANCELLED")).toBe(true);
    expect(canTransition("DISPUTED", "IN_PROGRESS")).toBe(false);
  });

  it("guards submissions and revisions", () => {
    expect(canSubmit("IN_PROGRESS")).toBe(true);
    expect(canSubmit("REVISION_REQUESTED")).toBe(true);
    expect(canSubmit("SUBMITTED")).toBe(false);

    expect(canRequestRevision("SUBMITTED", 0, 2)).toBe(true);
    expect(canRequestRevision("SUBMITTED", 2, 2)).toBe(false);
    expect(canRequestRevision("APPROVED", 0, 2)).toBe(false);

    expect(canOpenDispute("FUNDED")).toBe(true);
    expect(canOpenDispute("PENDING_PAYMENT")).toBe(false);
    expect(canOpenDispute("COMPLETED")).toBe(false);
  });
});
