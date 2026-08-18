export const DEMO_PERSONAS = [
  {
    key: "client",
    username: "maria.smirnova",
    role: "CLIENT" as const,
    displayName: "Мария Смирнова",
    subtitle: "Клиент · Nord Office Group",
    description: "Заявки своей организации, комментарии и подтверждение работ",
  },
  {
    key: "dispatcher",
    username: "elena.orlova",
    role: "DISPATCHER" as const,
    displayName: "Елена Орлова",
    subtitle: "Диспетчер",
    description: "Все заявки, назначение, SLA, статусы и внутренние заметки",
  },
  {
    key: "technician",
    username: "alexandr.morozov",
    role: "TECHNICIAN" as const,
    displayName: "Александр Морозов",
    subtitle: "Исполнитель",
    description: "Назначенные заявки, работы, материалы и отчёт",
  },
  {
    key: "admin",
    username: "demo.admin",
    role: "ADMIN" as const,
    displayName: "Demo Admin",
    subtitle: "Администратор",
    description: "Организации, пользователи, справочники и журнал аудита",
  },
] as const;

export type DemoPersonaKey = (typeof DEMO_PERSONAS)[number]["key"];

export function isDemoPersonaKey(value: string): value is DemoPersonaKey {
  return DEMO_PERSONAS.some((persona) => persona.key === value);
}

export function getDemoPersona(key: DemoPersonaKey) {
  const persona = DEMO_PERSONAS.find((item) => item.key === key);
  if (!persona) throw new Error("Неизвестная demo-персона");
  return persona;
}

export function isDemoModeEnabled(env: NodeJS.Dict<string> = process.env): boolean {
  return env.DEMO_MODE === "true";
}
