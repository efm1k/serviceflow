import { PrismaClient, type Prisma, type TicketPriority, type TicketStatus } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { computeSlaDeadlines } from "../src/domain/sla";
import { LocalStorageProvider } from "../src/lib/storage/provider";
import path from "node:path";

const prisma = new PrismaClient();

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60_000);
}

async function main() {
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.ticketAttachment.deleteMany();
  await prisma.materialEntry.deleteMany();
  await prisma.workEntry.deleteMany();
  await prisma.ticketComment.deleteMany();
  await prisma.ticketStatusHistory.deleteMany();
  await prisma.ticketAssignment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.ticketCounter.deleteMany();
  await prisma.organizationMember.deleteMany();
  await prisma.site.deleteMany();
  await prisma.ticketCategory.deleteMany();
  await prisma.slaPolicy.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hashPassword("serviceflow-demo");

  const sla = {
    CRITICAL: await prisma.slaPolicy.create({
      data: {
        name: "Критический",
        priority: "CRITICAL",
        firstResponseMinutes: 30,
        resolutionMinutes: 240,
        nearBreachMinutes: 20,
      },
    }),
    HIGH: await prisma.slaPolicy.create({
      data: {
        name: "Высокий",
        priority: "HIGH",
        firstResponseMinutes: 120,
        resolutionMinutes: 480,
        nearBreachMinutes: 45,
      },
    }),
    NORMAL: await prisma.slaPolicy.create({
      data: {
        name: "Обычный",
        priority: "NORMAL",
        firstResponseMinutes: 480,
        resolutionMinutes: 960,
        nearBreachMinutes: 120,
      },
    }),
    LOW: await prisma.slaPolicy.create({
      data: {
        name: "Низкий",
        priority: "LOW",
        firstResponseMinutes: 1440,
        resolutionMinutes: 2400,
        nearBreachMinutes: 240,
      },
    }),
  };

  const categoryRows: Array<[string, string, string, string]> = [
      ["hvac", "Климатическое оборудование", "Кондиционеры, вентиляция, чиллеры", sla.CRITICAL.id],
      ["electrical", "Электрика", "Щиты, освещение, розетки", sla.HIGH.id],
      ["plumbing", "Сантехника", "Водоснабжение и канализация", sla.HIGH.id],
      ["engineering", "Инженерные системы", "Отопление, ИТП, насосы", sla.NORMAL.id],
      ["maintenance", "Плановое ТО", "Регламентные работы", sla.LOW.id],
      ["emergency", "Аварийные работы", "Инциденты вне графика", sla.CRITICAL.id],
      ["access", "Контроль доступа", "СКУД, замки, домофоны", sla.NORMAL.id],
      ["facility", "Эксплуатация", "Общестроительные и хозяйственные работы", sla.LOW.id],
    ];
  const categories = await Promise.all(
    categoryRows.map((row) =>
      prisma.ticketCategory.create({
        data: { slug: row[0], name: row[1], description: row[2], slaId: row[3] },
      }),
    ),
  );

  const nord = await prisma.organization.create({
    data: { name: "Nord Office Group", slug: "nord-office" },
  });
  const vector = await prisma.organization.create({
    data: { name: "Vector Retail", slug: "vector-retail" },
  });
  const aurora = await prisma.organization.create({
    data: { name: "Aurora Medical", slug: "aurora-medical" },
  });

  const sites = {
    nordHq: await prisma.site.create({
      data: {
        organizationId: nord.id,
        name: "Центральный офис",
        address: "Санкт-Петербург, Невский пр-т, 12",
      },
    }),
    nordWh: await prisma.site.create({
      data: {
        organizationId: nord.id,
        name: "Склад",
        address: "Санкт-Петербург, Индустриальный пр-т, 44",
      },
    }),
    nordBranch: await prisma.site.create({
      data: {
        organizationId: nord.id,
        name: "Филиал на Невском",
        address: "Санкт-Петербург, Невский пр-т, 86",
      },
    }),
    vec12: await prisma.site.create({
      data: {
        organizationId: vector.id,
        name: "Магазин №12",
        address: "Москва, ул. Лесная, 5",
      },
    }),
    vec18: await prisma.site.create({
      data: {
        organizationId: vector.id,
        name: "Магазин №18",
        address: "Москва, проспект Мира, 91",
      },
    }),
    vecWh: await prisma.site.create({
      data: {
        organizationId: vector.id,
        name: "Региональный склад",
        address: "Подольск, складской комплекс «Южный»",
      },
    }),
    clinic: await prisma.site.create({
      data: {
        organizationId: aurora.id,
        name: "Клиника на Московском",
        address: "Санкт-Петербург, Московский пр-т, 140",
      },
    }),
  };

  const maria = await prisma.user.create({
    data: {
      email: "maria.smirnova@nord-office.example",
      username: "maria.smirnova",
      firstName: "Мария",
      lastName: "Смирнова",
      role: "CLIENT",
      passwordHash,
    },
  });
  const clients = [
    maria,
    await prisma.user.create({
      data: {
        email: "igor.volkov@nord-office.example",
        username: "igor.volkov",
        firstName: "Игорь",
        lastName: "Волков",
        role: "CLIENT",
        passwordHash,
      },
    }),
    await prisma.user.create({
      data: {
        email: "olga.kuznetsova@vector-retail.example",
        username: "olga.kuznetsova",
        firstName: "Ольга",
        lastName: "Кузнецова",
        role: "CLIENT",
        passwordHash,
      },
    }),
    await prisma.user.create({
      data: {
        email: "dmitry.sokolov@vector-retail.example",
        username: "dmitry.sokolov",
        firstName: "Дмитрий",
        lastName: "Соколов",
        role: "CLIENT",
        passwordHash,
      },
    }),
    await prisma.user.create({
      data: {
        email: "anna.belova@aurora-medical.example",
        username: "anna.belova",
        firstName: "Анна",
        lastName: "Белова",
        role: "CLIENT",
        passwordHash,
      },
    }),
  ];

  await prisma.organizationMember.createMany({
    data: [
      { userId: clients[0]!.id, organizationId: nord.id },
      { userId: clients[1]!.id, organizationId: nord.id },
      { userId: clients[2]!.id, organizationId: vector.id },
      { userId: clients[3]!.id, organizationId: vector.id },
      { userId: clients[4]!.id, organizationId: aurora.id },
    ],
  });

  const elena = await prisma.user.create({
    data: {
      email: "elena.orlova@serviceflow.example",
      username: "elena.orlova",
      firstName: "Елена",
      lastName: "Орлова",
      role: "DISPATCHER",
      passwordHash,
    },
  });
  await prisma.user.create({
    data: {
      email: "pavel.nazarov@serviceflow.example",
      username: "pavel.nazarov",
      firstName: "Павел",
      lastName: "Назаров",
      role: "DISPATCHER",
      passwordHash,
    },
  });

  const alexandr = await prisma.user.create({
    data: {
      email: "alexandr.morozov@serviceflow.example",
      username: "alexandr.morozov",
      firstName: "Александр",
      lastName: "Морозов",
      role: "TECHNICIAN",
      passwordHash,
    },
  });
  const techs = [
    alexandr,
    await prisma.user.create({
      data: {
        email: "nikita.frolov@serviceflow.example",
        username: "nikita.frolov",
        firstName: "Никита",
        lastName: "Фролов",
        role: "TECHNICIAN",
        passwordHash,
      },
    }),
    await prisma.user.create({
      data: {
        email: "sergey.lebedev@serviceflow.example",
        username: "sergey.lebedev",
        firstName: "Сергей",
        lastName: "Лебедев",
        role: "TECHNICIAN",
        passwordHash,
      },
    }),
    await prisma.user.create({
      data: {
        email: "irina.guseva@serviceflow.example",
        username: "irina.guseva",
        firstName: "Ирина",
        lastName: "Гусева",
        role: "TECHNICIAN",
        passwordHash,
      },
    }),
  ];

  const admin = await prisma.user.create({
    data: {
      email: "demo.admin@serviceflow.example",
      username: "demo.admin",
      firstName: "Demo",
      lastName: "Admin",
      role: "ADMIN",
      passwordHash,
    },
  });

  const storage = new LocalStorageProvider(path.join(process.cwd(), "uploads"));

  type TicketSeed = {
    number: string;
    orgId: string;
    siteId: string;
    authorId: string;
    categoryIndex: number;
    title: string;
    description: string;
    priority: TicketPriority;
    status: TicketStatus;
    assigneeId?: string;
    createdAt: Date;
    extra?: (ticketId: string) => Promise<void>;
  };

  const cat = (slug: string) => categories.find((item) => item.slug === slug)!;

  const tickets: TicketSeed[] = [
    {
      number: "SF-1024",
      orgId: nord.id,
      siteId: sites.nordHq.id,
      authorId: maria.id,
      categoryIndex: 0,
      title: "Не работает кондиционер в серверной",
      description:
        "В серверной на третьем этаже перестал работать кондиционер. Температура повышается, стойки уже тёплые. Нужен выезд в ближайший слот. Доступ через ресепшен, пропуска оформлены на исполнителей.",
      priority: "CRITICAL",
      status: "IN_PROGRESS",
      assigneeId: alexandr.id,
      createdAt: minutesAgo(180),
    },
  ];

  const templates: Array<Omit<TicketSeed, "number" | "createdAt"> & { createdMinutesAgo: number }> = [
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: maria.id, categoryIndex: 1, title: "Мигает освещение в переговорной", description: "На 2 этаже в переговорной «Нева» периодически мигает свет.", priority: "NORMAL", status: "NEW", createdMinutesAgo: 40 },
    { orgId: nord.id, siteId: sites.nordWh.id, authorId: clients[1]!.id, categoryIndex: 2, title: "Протечка у погрузочных ворот", description: "После дождя появляется вода у ворот №3.", priority: "HIGH", status: "TRIAGE", createdMinutesAgo: 90 },
    { orgId: nord.id, siteId: sites.nordBranch.id, authorId: maria.id, categoryIndex: 4, title: "Плановое ТО вентиляции", description: "Регламентная проверка приточной установки.", priority: "LOW", status: "ASSIGNED", assigneeId: techs[1]!.id, createdMinutesAgo: 200 },
    { orgId: vector.id, siteId: sites.vec12.id, authorId: clients[2]!.id, categoryIndex: 5, title: "Нет электричества в холодильной горке", description: "Горка в молочном отделе отключилась.", priority: "CRITICAL", status: "DIAGNOSTICS", assigneeId: techs[2]!.id, createdMinutesAgo: 50 },
    { orgId: vector.id, siteId: sites.vec18.id, authorId: clients[3]!.id, categoryIndex: 6, title: "Не открывается служебный вход", description: "Считыватель СКУД не реагирует на карты.", priority: "HIGH", status: "AWAITING_APPROVAL", assigneeId: techs[3]!.id, createdMinutesAgo: 300 },
    { orgId: vector.id, siteId: sites.vecWh.id, authorId: clients[2]!.id, categoryIndex: 3, title: "Шум насоса отопления", description: "Насос ИТП издает посторонний шум.", priority: "NORMAL", status: "QUALITY_CHECK", assigneeId: techs[1]!.id, createdMinutesAgo: 1400 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 0, title: "Слабый поток воздуха в процедурном кабинете", description: "Пациенты отмечают духоту.", priority: "HIGH", status: "WAITING_CLIENT", assigneeId: alexandr.id, createdMinutesAgo: 900 },
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: maria.id, categoryIndex: 7, title: "Замена доводчика входной двери", description: "Дверь громко захлопывается.", priority: "LOW", status: "COMPLETED", assigneeId: techs[3]!.id, createdMinutesAgo: 4000 },
    { orgId: vector.id, siteId: sites.vec12.id, authorId: clients[3]!.id, categoryIndex: 1, title: "Искрит розетка на кассе", description: "Кассир заметил искрение.", priority: "CRITICAL", status: "REOPENED", assigneeId: techs[2]!.id, createdMinutesAgo: 2200 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 2, title: "Засор в санитарной комнате персонала", description: "Вода уходит медленно.", priority: "NORMAL", status: "CANCELLED", createdMinutesAgo: 3200 },
    { orgId: nord.id, siteId: sites.nordWh.id, authorId: maria.id, categoryIndex: 5, title: "Аварийное отключение щита склада", description: "Сработал автомат ввода.", priority: "CRITICAL", status: "IN_PROGRESS", assigneeId: techs[1]!.id, createdMinutesAgo: 500 },
    { orgId: vector.id, siteId: sites.vec18.id, authorId: clients[2]!.id, categoryIndex: 4, title: "Сезонная проверка кондиционеров торгового зала", description: "Нужен осмотр внутренних блоков.", priority: "LOW", status: "TRIAGE", createdMinutesAgo: 70 },
    { orgId: nord.id, siteId: sites.nordBranch.id, authorId: clients[1]!.id, categoryIndex: 6, title: "Сброс доступа для новых сотрудников", description: "Нужно прописать 4 карты.", priority: "NORMAL", status: "ASSIGNED", assigneeId: techs[3]!.id, createdMinutesAgo: 160 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 1, title: "Замена ламп в коридоре ожидания", description: "Перегорела группа светильников.", priority: "LOW", status: "NEW", createdMinutesAgo: 25 },
    { orgId: vector.id, siteId: sites.vecWh.id, authorId: clients[3]!.id, categoryIndex: 3, title: "Падение давления в контуре отопления", description: "Манометр показывает ниже нормы.", priority: "HIGH", status: "DIAGNOSTICS", assigneeId: alexandr.id, createdMinutesAgo: 110 },
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: maria.id, categoryIndex: 2, title: "Капает кран в кухне open space", description: "Не закрывается до конца.", priority: "LOW", status: "COMPLETED", assigneeId: techs[3]!.id, createdMinutesAgo: 5000 },
    { orgId: vector.id, siteId: sites.vec12.id, authorId: clients[2]!.id, categoryIndex: 0, title: "Кондиционер над кассой дует теплом", description: "Режим охлаждения не включается.", priority: "HIGH", status: "IN_PROGRESS", assigneeId: techs[2]!.id, createdMinutesAgo: 260 },
    { orgId: nord.id, siteId: sites.nordWh.id, authorId: clients[1]!.id, categoryIndex: 7, title: "Повреждение отбойника у рампы", description: "Нужна замена резинового отбойника.", priority: "NORMAL", status: "AWAITING_APPROVAL", assigneeId: techs[1]!.id, createdMinutesAgo: 800 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 5, title: "Сработала пожарная сигнализация на этаже", description: "Ложное срабатывание, нужна диагностика.", priority: "CRITICAL", status: "QUALITY_CHECK", assigneeId: techs[0]!.id, createdMinutesAgo: 700 },
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: maria.id, categoryIndex: 3, title: "Неравномерный нагрев радиаторов", description: "В кабинете 305 батарея почти холодная.", priority: "NORMAL", status: "WAITING_CLIENT", assigneeId: techs[1]!.id, createdMinutesAgo: 1200 },
    { orgId: vector.id, siteId: sites.vec18.id, authorId: clients[3]!.id, categoryIndex: 7, title: "Уборка после протечки в подсобке", description: "Нужна просушка и проверка покрытия.", priority: "LOW", status: "CANCELLED", createdMinutesAgo: 2600 },
    { orgId: nord.id, siteId: sites.nordBranch.id, authorId: maria.id, categoryIndex: 1, title: "Нет питания у кофемашины ресепшен", description: "Розетка не работает.", priority: "NORMAL", status: "NEW", createdMinutesAgo: 15 },
    { orgId: vector.id, siteId: sites.vecWh.id, authorId: clients[2]!.id, categoryIndex: 4, title: "ТО компрессора ворот", description: "По графику раз в квартал.", priority: "LOW", status: "ASSIGNED", assigneeId: techs[2]!.id, createdMinutesAgo: 420 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 0, title: "Шум внешнего блока на фасаде", description: "Жалобы соседнего офиса.", priority: "HIGH", status: "TRIAGE", createdMinutesAgo: 85 },
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: clients[1]!.id, categoryIndex: 6, title: "Не закрывается турникет", description: "Створка остаётся открытой.", priority: "HIGH", status: "DIAGNOSTICS", assigneeId: techs[3]!.id, createdMinutesAgo: 130 },
    { orgId: vector.id, siteId: sites.vec12.id, authorId: clients[3]!.id, categoryIndex: 2, title: "Запах канализации у санузла персонала", description: "Нужна проверка гидрозатворов.", priority: "NORMAL", status: "IN_PROGRESS", assigneeId: techs[1]!.id, createdMinutesAgo: 340 },
    { orgId: nord.id, siteId: sites.nordWh.id, authorId: maria.id, categoryIndex: 5, title: "Перегрев щита освещения рампы", description: "Корпус тёплый, запах пластика.", priority: "CRITICAL", status: "ASSIGNED", assigneeId: alexandr.id, createdMinutesAgo: 35 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 4, title: "Плановая замена фильтров вентиляции", description: "По регламенту производителя.", priority: "LOW", status: "COMPLETED", assigneeId: techs[2]!.id, createdMinutesAgo: 6000 },
    { orgId: vector.id, siteId: sites.vec18.id, authorId: clients[2]!.id, categoryIndex: 1, title: "Отключается автомат освещения витрин", description: "Возможно перегруз.", priority: "HIGH", status: "REOPENED", assigneeId: techs[0]!.id, createdMinutesAgo: 1800 },
    { orgId: nord.id, siteId: sites.nordBranch.id, authorId: clients[1]!.id, categoryIndex: 7, title: "Скрип напольного покрытия у лифта", description: "Нужен осмотр порога.", priority: "LOW", status: "NEW", createdMinutesAgo: 55 },
    { orgId: vector.id, siteId: sites.vecWh.id, authorId: clients[3]!.id, categoryIndex: 3, title: "Утечка в узле учёта тепла", description: "Капли на фланце.", priority: "HIGH", status: "WAITING_CLIENT", assigneeId: techs[2]!.id, createdMinutesAgo: 1500 },
    { orgId: nord.id, siteId: sites.nordHq.id, authorId: maria.id, categoryIndex: 0, title: "Кондиционер в open space не держит 22°C", description: "Днём температура поднимается до 26.", priority: "NORMAL", status: "QUALITY_CHECK", assigneeId: techs[0]!.id, createdMinutesAgo: 980 },
    { orgId: aurora.id, siteId: sites.clinic.id, authorId: clients[4]!.id, categoryIndex: 2, title: "Нет горячей воды в процедурном блоке", description: "Холодная идёт, горячая нет.", priority: "CRITICAL", status: "IN_PROGRESS", assigneeId: techs[3]!.id, createdMinutesAgo: 210 },
  ];

  let n = 1001;
  for (const item of templates) {
    if (n === 1024) n += 1;
    tickets.push({
      number: `SF-${n}`,
      createdAt: minutesAgo(item.createdMinutesAgo),
      ...item,
    });
    n += 1;
  }

  for (const item of tickets) {
    const category = item.number === "SF-1024" ? cat("hvac") : categories[item.categoryIndex]!;
    const policy = sla[item.priority];
    const deadlines = computeSlaDeadlines(item.createdAt, policy);
    const resolved = item.status === "COMPLETED" || item.status === "CANCELLED";
    const firstResponseAt =
      item.status === "NEW" ? null : new Date(item.createdAt.getTime() + 20 * 60_000);

    const ticket = await prisma.ticket.create({
      data: {
        number: item.number,
        organizationId: item.orgId,
        siteId: item.siteId,
        createdById: item.authorId,
        categoryId: category.id,
        title: item.title,
        description: item.description,
        priority: item.priority,
        status: item.status,
        assignedToId: item.assigneeId ?? null,
        slaId: policy.id,
        dueAt: deadlines.dueAt,
        firstResponseDueAt: deadlines.firstResponseDueAt,
        firstResponseAt,
        resolvedAt: resolved ? new Date(item.createdAt.getTime() + 6 * 60 * 60_000) : null,
        closedAt: resolved ? new Date(item.createdAt.getTime() + 6 * 60 * 60_000) : null,
        createdAt: item.createdAt,
        updatedAt: new Date(),
      },
    });

    await prisma.ticketStatusHistory.create({
      data: {
        ticketId: ticket.id,
        fromStatus: null,
        toStatus: "NEW",
        changedById: item.authorId,
        createdAt: item.createdAt,
        note: "Заявка создана",
      },
    });

    if (item.assigneeId) {
      await prisma.ticketAssignment.create({
        data: {
          ticketId: ticket.id,
          userId: item.assigneeId,
          assignedById: elena.id,
          createdAt: new Date(item.createdAt.getTime() + 15 * 60_000),
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: item.authorId,
        action: "ticket.created",
        entityType: "Ticket",
        entityId: ticket.id,
        metadata: { number: ticket.number } as Prisma.InputJsonValue,
        createdAt: item.createdAt,
      },
    });
  }

  const showcase = await prisma.ticket.findUniqueOrThrow({ where: { number: "SF-1024" } });
  const t0 = showcase.createdAt.getTime();
  await prisma.ticketStatusHistory.createMany({
    data: [
      { ticketId: showcase.id, fromStatus: "NEW", toStatus: "TRIAGE", changedById: elena.id, note: "Принято в работу диспетчером", createdAt: new Date(t0 + 12 * 60_000) },
      { ticketId: showcase.id, fromStatus: "TRIAGE", toStatus: "ASSIGNED", changedById: elena.id, note: "Назначен Александр Морозов", createdAt: new Date(t0 + 18 * 60_000) },
      { ticketId: showcase.id, fromStatus: "ASSIGNED", toStatus: "DIAGNOSTICS", changedById: alexandr.id, note: "Выезд на объект", createdAt: new Date(t0 + 40 * 60_000) },
      { ticketId: showcase.id, fromStatus: "DIAGNOSTICS", toStatus: "IN_PROGRESS", changedById: alexandr.id, note: "Требуется замена конденсатора", createdAt: new Date(t0 + 70 * 60_000) },
    ],
  });
  await prisma.ticketComment.createMany({
    data: [
      {
        ticketId: showcase.id,
        authorId: maria.id,
        visibility: "PUBLIC",
        body: "Температура уже 28 °C. Серверная закрыта, ключ у охраны.",
        createdAt: new Date(t0 + 25 * 60_000),
      },
      {
        ticketId: showcase.id,
        authorId: alexandr.id,
        visibility: "INTERNAL",
        body: "Пусковой конденсатор вздулся. На складе есть 45 μF, закажу крепёж.",
        createdAt: new Date(t0 + 80 * 60_000),
      },
    ],
  });
  await prisma.workEntry.createMany({
    data: [
      {
        ticketId: showcase.id,
        description: "Диагностика климатического оборудования",
        durationHours: 1.5,
        performedById: alexandr.id,
        createdAt: new Date(t0 + 75 * 60_000),
      },
      {
        ticketId: showcase.id,
        description: "Замена пускового конденсатора",
        durationHours: 0.75,
        performedById: alexandr.id,
        createdAt: new Date(t0 + 110 * 60_000),
      },
    ],
  });
  await prisma.materialEntry.createMany({
    data: [
      { ticketId: showcase.id, name: "Конденсатор 45 μF", quantity: 1, unit: "шт.", createdById: alexandr.id },
      { ticketId: showcase.id, name: "Кабель", quantity: 3, unit: "м", createdById: alexandr.id },
      { ticketId: showcase.id, name: "Крепёж", quantity: 4, unit: "шт.", createdById: alexandr.id },
    ],
  });
  const stored = await storage.put(PNG, "image/png");
  await prisma.ticketAttachment.create({
    data: {
      ticketId: showcase.id,
      uploadedById: alexandr.id,
      originalName: "server-room-ac.png",
      storageKey: stored.key,
      mimeType: "image/png",
      byteSize: PNG.byteLength,
    },
  });
  await prisma.auditLog.createMany({
    data: [
      { actorId: elena.id, action: "ticket.assigned", entityType: "Ticket", entityId: showcase.id, metadata: { technicianId: alexandr.id } },
      { actorId: elena.id, action: "ticket.status_changed", entityType: "Ticket", entityId: showcase.id, metadata: { to: "ASSIGNED" } },
      { actorId: alexandr.id, action: "ticket.work_added", entityType: "Ticket", entityId: showcase.id, metadata: { durationHours: 1.5 } },
    ],
  });
  await prisma.notification.createMany({
    data: [
      { userId: alexandr.id, ticketId: showcase.id, title: "Вам назначена новая заявка SF-1024", body: "Не работает кондиционер в серверной" },
      { userId: maria.id, ticketId: showcase.id, title: "Заявка SF-1024 в работе", body: "Исполнитель выехал на объект" },
      { userId: elena.id, ticketId: showcase.id, title: "Клиент добавил комментарий", body: "SF-1024 · Nord Office Group" },
    ],
  });

  const overdue = await prisma.ticket.findFirst({ where: { number: "SF-1012" } });
  if (overdue) {
    await prisma.ticket.update({
      where: { id: overdue.id },
      data: { dueAt: minutesAgo(90), firstResponseDueAt: minutesAgo(400) },
    });
  }
  const near = await prisma.ticket.findFirst({ where: { number: "SF-1028" } });
  if (near) {
    await prisma.ticket.update({
      where: { id: near.id },
      data: { dueAt: new Date(Date.now() + 12 * 60_000), firstResponseAt: minutesAgo(10) },
    });
  }

  const extraCommentTicket = await prisma.ticket.findFirst({ where: { number: "SF-1008" } });
  if (extraCommentTicket) {
    await prisma.ticketComment.create({
      data: {
        ticketId: extraCommentTicket.id,
        authorId: clients[4]!.id,
        visibility: "PUBLIC",
        body: "Подтверждаем, что поток воздуха лучше, но вечером снова душно.",
      },
    });
  }

  await prisma.ticketCounter.create({ data: { id: "tickets", value: 1040 } });
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "seed.completed",
      entityType: "System",
      entityId: "seed",
      metadata: { tickets: tickets.length },
    },
  });

  console.log(`Seeded ${tickets.length} tickets. Showcase: SF-1024`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
