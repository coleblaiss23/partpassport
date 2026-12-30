import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { rm } from "fs/promises";
import path from "path";
import { getStorage, resetStorageCache, storageUnavailableReason } from "./storage";

describe("storage", () => {
  const keys = [
    "STORAGE_ENDPOINT",
    "STORAGE_BUCKET",
    "STORAGE_ACCESS_KEY_ID",
    "STORAGE_SECRET_ACCESS_KEY",
  ] as const;
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    resetStorageCache();
    for (const k of keys) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
  });

  afterEach(async () => {
    resetStorageCache();
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    await rm(path.join(process.cwd(), ".data", "uploads", "org_test"), {
      recursive: true,
      force: true,
    });
  });

  it("allows local backend outside production", () => {
    expect(storageUnavailableReason("test")).toBeNull();
    expect(storageUnavailableReason("development")).toBeNull();
  });

  it("requires storage env in production", () => {
    expect(storageUnavailableReason("production")).toMatch(/STORAGE_/);
  });

  it("put/get/delete round-trip on local backend", async () => {
    const store = getStorage();
    const key = "uploads/org_test/file.pdf";
    const buf = Buffer.from("%PDF-1.4 test");
    await store.put(key, buf, "application/pdf");
    const got = await store.get(key);
    expect(got?.equals(buf)).toBe(true);
    await store.deleteAllForOrg("org_test");
    expect(await store.get(key)).toBeNull();
  });
});
