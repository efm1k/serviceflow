import { describe, expect, it } from "vitest";
import {
  computeSlaDeadlines,
  computeSlaState,
  formatDuration,
  isNearBreach,
  isOverdue,
} from "@/domain/sla";

const policy = {
  firstResponseMinutes: 30,
  resolutionMinutes: 240,
  nearBreachMinutes: 20,
};

describe("SLA deadlines", () => {
  it("computes first response and resolution from createdAt", () => {
    const createdAt = new Date("2026-08-16T10:00:00.000Z");
    const result = computeSlaDeadlines(createdAt, policy);
    expect(result.firstResponseDueAt.toISOString()).toBe("2026-08-16T10:30:00.000Z");
    expect(result.dueAt.toISOString()).toBe("2026-08-16T14:00:00.000Z");
  });
});

describe("SLA states", () => {
  const createdAt = new Date("2026-08-16T10:00:00.000Z");
  const deadlines = computeSlaDeadlines(createdAt, policy);

  it("marks overdue after resolution deadline", () => {
    const now = new Date("2026-08-16T14:01:00.000Z");
    expect(isOverdue(deadlines.dueAt, now)).toBe(true);
    expect(
      computeSlaState(
        {
          createdAt,
          status: "IN_PROGRESS",
          dueAt: deadlines.dueAt,
          firstResponseDueAt: deadlines.firstResponseDueAt,
          firstResponseAt: new Date("2026-08-16T10:10:00.000Z"),
          resolvedAt: null,
        },
        now,
        policy.nearBreachMinutes,
      ),
    ).toBe("OVERDUE");
  });

  it("marks near breach inside the threshold window", () => {
    const now = new Date("2026-08-16T13:50:00.000Z");
    expect(isNearBreach(deadlines.dueAt, now, 20)).toBe(true);
    expect(
      computeSlaState(
        {
          createdAt,
          status: "IN_PROGRESS",
          dueAt: deadlines.dueAt,
          firstResponseDueAt: deadlines.firstResponseDueAt,
          firstResponseAt: new Date("2026-08-16T10:05:00.000Z"),
          resolvedAt: null,
        },
        now,
        20,
      ),
    ).toBe("NEAR_BREACH");
  });

  it("marks fulfilled when resolved before due", () => {
    expect(
      computeSlaState(
        {
          createdAt,
          status: "COMPLETED",
          dueAt: deadlines.dueAt,
          firstResponseDueAt: deadlines.firstResponseDueAt,
          firstResponseAt: new Date("2026-08-16T10:05:00.000Z"),
          resolvedAt: new Date("2026-08-16T12:00:00.000Z"),
        },
        new Date("2026-08-16T15:00:00.000Z"),
        20,
      ),
    ).toBe("FULFILLED");
  });

  it("formats remaining time", () => {
    expect(formatDuration(90 * 60_000)).toBe("01:30");
  });
});
