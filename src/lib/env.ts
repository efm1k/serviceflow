import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(16),
  APP_URL: z.string().optional(),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),
  STORAGE_DRIVER: z.enum(["local"]).default("local"),
  STORAGE_LOCAL_PATH: z.string().default("./uploads"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Некорректные переменные окружения: ${details}`);
  }
  cached = parsed.data;
  return cached;
}

export function isDemoMode(): boolean {
  return getEnv().DEMO_MODE === "true";
}

export function resetEnvCache() {
  cached = null;
}
