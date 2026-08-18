import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

export type StoredFile = {
  buffer: Buffer;
  mimeType: string;
};

export interface StorageProvider {
  put(buffer: Buffer, mimeType: string, originalName?: string): Promise<{ key: string }>;
  get(key: string): Promise<StoredFile | null>;
  delete(key: string): Promise<void>;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "text/plain": "txt",
};

export const ALLOWED_UPLOAD_TYPES = new Set(Object.keys(MIME_TO_EXT));
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function sniffMime(buffer: Buffer, declared?: string): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") {
    return "application/pdf";
  }
  if (declared === "text/plain" && !buffer.includes(0)) {
    return "text/plain";
  }
  return null;
}

export function sanitizeOriginalName(name: string): string {
  // Split on both separators so Windows paths are stripped on POSIX CI too.
  const base = (name.split(/[/\\]/).pop() ?? name)
    .replace(/[^\w.\-а-яА-ЯёЁ ]+/g, "_")
    .slice(0, 120);
  return base || "file";
}

export function createObjectKey(mimeType: string): string {
  const ext = MIME_TO_EXT[mimeType] ?? "bin";
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}/${mm}/${randomBytes(16).toString("hex")}.${ext}`;
}

function assertSafeKey(key: string): void {
  if (!key || key.includes("..") || path.isAbsolute(key) || key.includes("\\") || key.startsWith("/")) {
    throw new Error("Некорректный ключ файла");
  }
}

export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    assertSafeKey(key);
    const full = path.join(this.root, key);
    const relative = path.relative(this.root, full);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error("Некорректный ключ файла");
    }
    return full;
  }

  async put(buffer: Buffer, mimeType: string): Promise<{ key: string }> {
    const key = createObjectKey(mimeType);
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buffer);
    return { key };
  }

  async putAt(key: string, buffer: Buffer): Promise<void> {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buffer);
  }

  async get(key: string): Promise<StoredFile | null> {
    try {
      const buffer = await readFile(this.resolve(key));
      const mimeType = sniffMime(buffer) ?? "application/octet-stream";
      return { buffer, mimeType };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolve(key));
    } catch {
      // missing file is fine
    }
  }
}

let storageSingleton: LocalStorageProvider | null = null;

export function getStorage(): LocalStorageProvider {
  if (!storageSingleton) {
    storageSingleton = new LocalStorageProvider(path.join(process.cwd(), "uploads"));
  }
  return storageSingleton;
}
