import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/domain/errors";
import type { Actor } from "@/domain/rbac";
import { addComment, listCommentsForActor } from "@/server/comments";
import { createTicket, getTicket, assignTechnician, changeTicketStatus, listTickets } from "@/server/tickets";
import { NotificationService } from "@/lib/notifications/service";
import { MockNotificationProvider } from "@/lib/notifications/providers";
import type { PrismaClient, Role, TicketPriority, TicketStatus } from "@prisma/client";

type TicketRow = {
  id: string;
  number: string;
  organizationId: string;
  siteId: string;
  createdById: string;
  categoryId: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedToId: string | null;
  slaId: string | null;
  dueAt: Date | null;
  firstResponseDueAt: Date | null;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function actor(id: string, role: Role, organizationIds: string[]): Actor {
  return {
    id,
    role,
    email: `${id}@example.com`,
    firstName: id,
    lastName: role,
    isActive: true,
    organizationIds,
  };
}

function userRef(id: string, role: Role) {
  return { id, firstName: id, lastName: role, role };
}

function applyTicketWhere(rows: TicketRow[], where?: Record<string, unknown>): TicketRow[] {
  if (!where) return rows;
  let next = rows;
  const and = where.AND as Array<Record<string, unknown>> | undefined;
  if (and) {
    for (const clause of and) next = applyTicketWhere(next, clause);
  }
  if (where.id) next = next.filter((t) => t.id === where.id);
  const or = where.OR as Array<{ id?: string; number?: string; title?: unknown }> | undefined;
  if (or) {
    next = next.filter((t) =>
      or.some((clause) => {
        if (clause.id) return t.id === clause.id;
        if (clause.number) return t.number === clause.number;
        return true;
      }),
    );
  }
  const orgIn = (where.organizationId as { in?: string[] } | undefined)?.in;
  if (orgIn) next = next.filter((t) => orgIn.includes(t.organizationId));
  if (typeof where.organizationId === "string") {
    next = next.filter((t) => t.organizationId === where.organizationId);
  }
  if (where.assignedToId) next = next.filter((t) => t.assignedToId === where.assignedToId);
  if (where.siteId) next = next.filter((t) => t.siteId === where.siteId);
  return next;
}

function createMock() {
  const store = {
    users: [
      { id: "client-a", role: "CLIENT" as Role, isActive: true, firstName: "Maria", lastName: "A" },
      { id: "client-b", role: "CLIENT" as Role, isActive: true, firstName: "Olga", lastName: "B" },
      { id: "dispatcher", role: "DISPATCHER" as Role, isActive: true, firstName: "Elena", lastName: "D" },
      { id: "tech", role: "TECHNICIAN" as Role, isActive: true, firstName: "Alex", lastName: "T" },
      { id: "admin", role: "ADMIN" as Role, isActive: true, firstName: "Demo", lastName: "Admin" },
    ],
    sites: [
      { id: "site-a", organizationId: "org-a", isActive: true, name: "HQ", address: "A" },
      { id: "site-b", organizationId: "org-b", isActive: true, name: "Store", address: "B" },
    ],
    categories: [{ id: "cat-1", isActive: true, name: "HVAC" }],
    sla: [
      {
        id: "sla-crit",
        priority: "CRITICAL" as TicketPriority,
        isActive: true,
        name: "Crit",
        firstResponseMinutes: 30,
        resolutionMinutes: 240,
        nearBreachMinutes: 20,
      },
      {
        id: "sla-norm",
        priority: "NORMAL" as TicketPriority,
        isActive: true,
        name: "Norm",
        firstResponseMinutes: 480,
        resolutionMinutes: 960,
        nearBreachMinutes: 120,
      },
    ],
    tickets: [] as TicketRow[],
    comments: [] as Array<{
      id: string;
      ticketId: string;
      authorId: string;
      body: string;
      visibility: "PUBLIC" | "INTERNAL";
      createdAt: Date;
    }>,
    history: [] as Array<{ ticketId: string; fromStatus: TicketStatus | null; toStatus: TicketStatus }>,
    audit: [] as Array<{ action: string; entityId: string }>,
    assignments: [] as Array<{ ticketId: string; userId: string }>,
    notifications: [] as Array<{ userId: string; title: string }>,
  };

  const includeTicket = (ticket: TicketRow) => ({
    ...ticket,
    organization: { id: ticket.organizationId, name: ticket.organizationId },
    site: store.sites.find((s) => s.id === ticket.siteId) ?? { id: ticket.siteId, name: "S", address: "x" },
    category: { id: ticket.categoryId, name: "HVAC" },
    sla: store.sla.find((s) => s.id === ticket.slaId) ?? store.sla[1],
    assignedTo: ticket.assignedToId ? userRef(ticket.assignedToId, "TECHNICIAN") : null,
    createdBy: userRef(ticket.createdById, "CLIENT"),
    comments: store.comments
      .filter((c) => c.ticketId === ticket.id)
      .map((c) => ({ ...c, author: userRef(c.authorId, "CLIENT") })),
    attachments: [],
    statusHistory: store.history
      .filter((h) => h.ticketId === ticket.id)
      .map((h, index) => ({
        id: `h${index}`,
        ...h,
        note: null,
        createdAt: ticket.createdAt,
        changedBy: userRef("dispatcher", "DISPATCHER"),
      })),
    workEntries: [],
    materials: [],
    assignments: store.assignments
      .filter((a) => a.ticketId === ticket.id)
      .map((a, index) => ({
        id: `as${index}`,
        createdAt: ticket.createdAt,
        user: userRef(a.userId, "TECHNICIAN"),
        assignedBy: userRef("dispatcher", "DISPATCHER"),
      })),
  });

  const db = {
    site: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.sites.find((s) => s.id === where.id) ?? null,
      ),
    },
    ticketCategory: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.categories.find((c) => c.id === where.id) ?? null,
      ),
    },
    slaPolicy: {
      findUnique: vi.fn(async ({ where }: { where: { priority: TicketPriority } }) =>
        store.sla.find((s) => s.priority === where.priority) ?? null,
      ),
    },
    ticketCounter: {
      upsert: vi.fn(async () => ({ id: "tickets", value: 1024 })),
    },
    ticket: {
      findMany: vi.fn(async ({ where }: { where?: Record<string, unknown> }) => {
        return applyTicketWhere(store.tickets, where).map(includeTicket);
      }),
      count: vi.fn(async ({ where }: { where?: Record<string, unknown> }) => {
        return applyTicketWhere(store.tickets, where).length;
      }),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        const found = applyTicketWhere(store.tickets, where)[0];
        return found ? includeTicket(found) : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const found = store.tickets.find((t) => t.id === where.id);
        if (!found) throw new Error("missing");
        return includeTicket(found);
      }),
      create: vi.fn(async ({ data }: { data: TicketRow }) => {
        const ticket: TicketRow = {
          ...data,
          id: data.id ?? `t${store.tickets.length + 1}`,
          assignedToId: data.assignedToId ?? null,
          createdAt: data.createdAt ?? new Date(),
          updatedAt: new Date(),
        };
        store.tickets.push(ticket);
        return includeTicket(ticket);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<TicketRow> }) => {
        const ticket = store.tickets.find((t) => t.id === where.id);
        if (!ticket) throw new Error("missing");
        Object.assign(ticket, data, { updatedAt: new Date() });
        return includeTicket(ticket);
      }),
    },
    ticketStatusHistory: {
      create: vi.fn(async ({ data }: { data: { ticketId: string; fromStatus: TicketStatus | null; toStatus: TicketStatus } }) => {
        store.history.push(data);
        return data;
      }),
    },
    ticketAssignment: {
      create: vi.fn(async ({ data }: { data: { ticketId: string; userId: string } }) => {
        store.assignments.push(data);
        return data;
      }),
    },
    ticketComment: {
      create: vi.fn(async ({ data }: { data: (typeof store.comments)[number] }) => {
        const row = { ...data, id: `c${store.comments.length + 1}`, createdAt: new Date() };
        store.comments.push(row);
        return row;
      }),
      findMany: vi.fn(async ({ where }: { where: { ticketId: string; visibility?: "PUBLIC" } }) =>
        store.comments
          .filter((c) => c.ticketId === where.ticketId)
          .filter((c) => (where.visibility ? c.visibility === where.visibility : true))
          .map((c) => ({ ...c, author: userRef(c.authorId, "CLIENT") })),
      ),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: { action: string; entityId: string } }) => {
        store.audit.push(data);
        return data;
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.users.find((u) => u.id === where.id) ?? null,
      ),
      findMany: vi.fn(async () => store.users.filter((u) => u.role === "DISPATCHER" || u.role === "ADMIN")),
    },
    notification: {
      create: vi.fn(async ({ data }: { data: { userId: string; title: string } }) => {
        store.notifications.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async (fn: (tx: PrismaClient) => Promise<unknown>) => fn(db as unknown as PrismaClient)),
  } as unknown as PrismaClient;

  return { db, store };
}

describe("tickets application layer", () => {
  let db: PrismaClient;
  let store: ReturnType<typeof createMock>["store"];
  let notifications: NotificationService;
  const clientA = actor("client-a", "CLIENT", ["org-a"]);
  const clientB = actor("client-b", "CLIENT", ["org-b"]);
  const dispatcher = actor("dispatcher", "DISPATCHER", []);
  const tech = actor("tech", "TECHNICIAN", []);

  beforeEach(() => {
    const mock = createMock();
    db = mock.db;
    store = mock.store;
    notifications = new NotificationService(db, new MockNotificationProvider());
  });

  it("creates a ticket with history and audit in one transaction", async () => {
    const ticket = await createTicket(
      db,
      clientA,
      {
        siteId: "site-a",
        categoryId: "cat-1",
        title: "Не работает кондиционер в серверной",
        description: "В серверной на третьем этаже перестал работать кондиционер.",
        priority: "CRITICAL",
      },
      notifications,
    );
    expect(ticket.number).toBe("SF-1024");
    expect(store.history).toHaveLength(1);
    expect(store.audit.some((item) => item.action === "ticket.created")).toBe(true);
  });

  it("does not let client A see org B tickets via list or get", async () => {
    await createTicket(
      db,
      clientA,
      {
        siteId: "site-a",
        categoryId: "cat-1",
        title: "Заявка организации A длинное",
        description: "Описание достаточно длинное для валидации формы.",
        priority: "NORMAL",
      },
      notifications,
    );
    await createTicket(
      db,
      clientB,
      {
        siteId: "site-b",
        categoryId: "cat-1",
        title: "Заявка организации B длинное",
        description: "Описание достаточно длинное для валидации формы.",
        priority: "NORMAL",
      },
      notifications,
    );
    const listed = await listTickets(db, clientA, {});
    expect(listed.items.every((item) => item.organization.name === "org-a")).toBe(true);
    await expect(getTicket(db, clientA, store.tickets[1]!.id)).rejects.toBeInstanceOf(AppError);
  });

  it("hides internal notes from the client API", async () => {
    const created = await createTicket(
      db,
      clientA,
      {
        siteId: "site-a",
        categoryId: "cat-1",
        title: "Заявка с комментариями тест",
        description: "Описание достаточно длинное для валидации формы.",
        priority: "NORMAL",
      },
      notifications,
    );
    store.comments.push({
      id: "pub",
      ticketId: store.tickets[0]!.id,
      authorId: "client-a",
      body: "Публичный комментарий клиента",
      visibility: "PUBLIC",
      createdAt: new Date(),
    });
    store.comments.push({
      id: "int",
      ticketId: store.tickets[0]!.id,
      authorId: "dispatcher",
      body: "Секретная внутренняя заметка",
      visibility: "INTERNAL",
      createdAt: new Date(),
    });
    const comments = await listCommentsForActor(db, clientA, store.tickets[0]!.id);
    expect(comments.map((item) => item.body)).toEqual(["Публичный комментарий клиента"]);
    const detailed = await getTicket(db, clientA, created.id);
    expect(JSON.stringify(detailed)).not.toContain("Секретная внутренняя заметка");
    await expect(
      addComment(db, clientA, store.tickets[0]!.id, { body: "попытка", visibility: "INTERNAL" }, notifications),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("forbids client assignment and technician admin-like assign", async () => {
    await createTicket(
      db,
      clientA,
      {
        siteId: "site-a",
        categoryId: "cat-1",
        title: "Заявка для назначения исполнителя",
        description: "Описание достаточно длинное для валидации формы.",
        priority: "NORMAL",
      },
      notifications,
    );
    const id = store.tickets[0]!.id;
    await expect(assignTechnician(db, clientA, id, { userId: "tech" }, notifications)).rejects.toBeInstanceOf(AppError);
    await expect(assignTechnician(db, tech, id, { userId: "tech" }, notifications)).rejects.toBeInstanceOf(AppError);
  });

  it("assigns, changes status, reopens and closes with history", async () => {
    await createTicket(
      db,
      clientA,
      {
        siteId: "site-a",
        categoryId: "cat-1",
        title: "Заявка для смены статусов",
        description: "Описание достаточно длинное для валидации формы.",
        priority: "NORMAL",
      },
      notifications,
    );
    const id = store.tickets[0]!.id;
    await assignTechnician(db, dispatcher, id, { userId: "tech" }, notifications);
    expect(store.tickets[0]!.assignedToId).toBe("tech");
    await changeTicketStatus(db, tech, id, { status: "DIAGNOSTICS" }, notifications);
    await changeTicketStatus(db, tech, id, { status: "IN_PROGRESS" }, notifications);
    await changeTicketStatus(db, tech, id, { status: "WAITING_CLIENT" }, notifications);
    await changeTicketStatus(db, clientA, id, { status: "COMPLETED" }, notifications);
    expect(store.tickets[0]!.status).toBe("COMPLETED");
    await changeTicketStatus(db, clientA, id, { status: "REOPENED" }, notifications);
    expect(store.tickets[0]!.status).toBe("REOPENED");
    expect(store.history.length).toBeGreaterThan(3);
    expect(store.audit.some((item) => item.action === "ticket.status_changed")).toBe(true);
    expect(store.audit.some((item) => item.action === "ticket.assigned")).toBe(true);
  });
});
