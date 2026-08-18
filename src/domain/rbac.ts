import type { Role } from "@prisma/client";
import { forbidden, unauthorized } from "@/domain/errors";

export type Actor = {
  id: string;
  role: Role;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  organizationIds: string[];
};

export function displayName(actor: Pick<Actor, "firstName" | "lastName">): string {
  return `${actor.firstName} ${actor.lastName}`.trim();
}

export function assertAuthenticated(actor: Actor | null): asserts actor is Actor {
  if (!actor) throw unauthorized();
  if (!actor.isActive) throw unauthorized("Учётная запись отключена");
}

export function isStaff(actor: Actor): boolean {
  return actor.role === "DISPATCHER" || actor.role === "TECHNICIAN" || actor.role === "ADMIN";
}

export function isManager(actor: Actor): boolean {
  return actor.role === "DISPATCHER" || actor.role === "ADMIN";
}

export function assertStaff(actor: Actor): void {
  if (!isStaff(actor)) throw forbidden("Действие доступно только сотруднику");
}

export function assertManager(actor: Actor): void {
  if (!isManager(actor)) throw forbidden("Действие доступно только диспетчеру");
}

export function assertAdmin(actor: Actor): void {
  if (actor.role !== "ADMIN") throw forbidden("Действие доступно только администратору");
}

export function canAccessOrganization(actor: Actor, organizationId: string): boolean {
  if (actor.role === "ADMIN" || actor.role === "DISPATCHER") return true;
  if (actor.role === "CLIENT") return actor.organizationIds.includes(organizationId);
  return true;
}

export function assertOrganizationAccess(actor: Actor, organizationId: string): void {
  if (!canAccessOrganization(actor, organizationId)) {
    throw forbidden("Нет доступа к этой организации");
  }
}

export function canSeeInternalNotes(actor: Actor): boolean {
  return isStaff(actor);
}

export function canAssignTechnician(actor: Actor): boolean {
  return isManager(actor);
}

export function canChangeSla(actor: Actor): boolean {
  return isManager(actor);
}

export function canManageAdmin(actor: Actor): boolean {
  return actor.role === "ADMIN";
}

export function canCreateTicket(actor: Actor): boolean {
  return actor.role === "CLIENT" || isManager(actor);
}

export function canAddPublicComment(actor: Actor): boolean {
  return actor.role === "CLIENT" || isStaff(actor);
}

export function canAddInternalComment(actor: Actor): boolean {
  return isStaff(actor);
}

export function canAddWorkLog(actor: Actor): boolean {
  return actor.role === "TECHNICIAN" || isManager(actor);
}

export function canConfirmCompletion(actor: Actor): boolean {
  return actor.role === "CLIENT" || isManager(actor);
}

export function ticketVisibleToActor(actor: Actor, ticket: { organizationId: string; assignedToId: string | null }): boolean {
  if (actor.role === "ADMIN" || actor.role === "DISPATCHER") return true;
  if (actor.role === "CLIENT") return actor.organizationIds.includes(ticket.organizationId);
  if (actor.role === "TECHNICIAN") return ticket.assignedToId === actor.id;
  return false;
}

export function assertTicketAccess(
  actor: Actor,
  ticket: { organizationId: string; assignedToId: string | null },
): void {
  if (!ticketVisibleToActor(actor, ticket)) {
    throw forbidden("Нет доступа к этой заявке");
  }
}
