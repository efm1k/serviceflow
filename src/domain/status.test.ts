import { describe, expect, it } from "vitest";
import { AppError } from "@/domain/errors";
import { allowedTransitionsForRole, assertTransition, canTransition } from "@/domain/status";

describe("ticket lifecycle", () => {
  it("allows the main happy path", () => {
    expect(canTransition("NEW", "TRIAGE")).toBe(true);
    expect(canTransition("TRIAGE", "ASSIGNED")).toBe(true);
    expect(canTransition("ASSIGNED", "DIAGNOSTICS")).toBe(true);
    expect(canTransition("DIAGNOSTICS", "IN_PROGRESS")).toBe(true);
    expect(canTransition("IN_PROGRESS", "QUALITY_CHECK")).toBe(true);
    expect(canTransition("QUALITY_CHECK", "WAITING_CLIENT")).toBe(true);
    expect(canTransition("WAITING_CLIENT", "COMPLETED")).toBe(true);
  });

  it("allows reopen and cancel", () => {
    expect(canTransition("COMPLETED", "REOPENED")).toBe(true);
    expect(canTransition("NEW", "CANCELLED")).toBe(true);
    expect(canTransition("CANCELLED", "NEW")).toBe(false);
  });

  it("restricts technician from dispatcher-only transitions", () => {
    expect(allowedTransitionsForRole("TECHNICIAN", "NEW")).toEqual([]);
    expect(allowedTransitionsForRole("TECHNICIAN", "ASSIGNED")).toContain("DIAGNOSTICS");
    expect(() => assertTransition("NEW", "TRIAGE", "TECHNICIAN")).toThrow(AppError);
  });

  it("lets a client confirm or reopen waiting work", () => {
    expect(allowedTransitionsForRole("CLIENT", "WAITING_CLIENT")).toEqual(["COMPLETED", "REOPENED"]);
    expect(() => assertTransition("ASSIGNED", "DIAGNOSTICS", "CLIENT")).toThrow(AppError);
  });
});
