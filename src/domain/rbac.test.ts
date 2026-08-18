import { describe, expect, it } from "vitest";
import {
  assertAdmin,
  canAssignTechnician,
  canSeeInternalNotes,
  ticketVisibleToActor,
  type Actor,
} from "@/domain/rbac";
import { AppError } from "@/domain/errors";

function actor(role: Actor["role"], organizationIds = ["org-a"]): Actor {
  return {
    id: role.toLowerCase(),
    role,
    email: `${role}@example.com`,
    firstName: "Test",
    lastName: role,
    isActive: true,
    organizationIds,
  };
}

describe("RBAC", () => {
  it("hides internal notes from clients", () => {
    expect(canSeeInternalNotes(actor("CLIENT"))).toBe(false);
    expect(canSeeInternalNotes(actor("TECHNICIAN"))).toBe(true);
  });

  it("does not let client or technician assign", () => {
    expect(canAssignTechnician(actor("CLIENT"))).toBe(false);
    expect(canAssignTechnician(actor("TECHNICIAN"))).toBe(false);
    expect(canAssignTechnician(actor("DISPATCHER"))).toBe(true);
  });

  it("blocks technician and dispatcher from admin actions", () => {
    expect(() => assertAdmin(actor("TECHNICIAN"))).toThrow(AppError);
    expect(() => assertAdmin(actor("DISPATCHER"))).toThrow(AppError);
  });

  it("isolates client tickets by organization", () => {
    const client = actor("CLIENT", ["org-a"]);
    expect(ticketVisibleToActor(client, { organizationId: "org-a", assignedToId: null })).toBe(true);
    expect(ticketVisibleToActor(client, { organizationId: "org-b", assignedToId: null })).toBe(false);
  });

  it("limits technician to assigned tickets", () => {
    const tech = actor("TECHNICIAN");
    expect(ticketVisibleToActor(tech, { organizationId: "org-a", assignedToId: "technician" })).toBe(true);
    expect(ticketVisibleToActor(tech, { organizationId: "org-a", assignedToId: "other" })).toBe(false);
  });
});
