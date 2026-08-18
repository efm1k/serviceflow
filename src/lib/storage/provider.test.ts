import { describe, expect, it } from "vitest";
import { sniffMime, sanitizeOriginalName, createObjectKey } from "@/lib/storage/provider";

describe("file storage guards", () => {
  it("rejects path traversal in original names", () => {
    expect(sanitizeOriginalName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeOriginalName("C:\\\\temp\\\\photo.png")).toBe("photo.png");
  });

  it("sniffs png magic bytes", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(sniffMime(png)).toBe("image/png");
  });

  it("creates keys without user-controlled paths", () => {
    const key = createObjectKey("image/png");
    expect(key.includes("..")).toBe(false);
    expect(key.endsWith(".png")).toBe(true);
  });
});
