import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, expect } from "vitest";

describe("db-backup workflow", () => {
  const path = resolve(__dirname, "../../.github/workflows/db-backup.yml");
  const yaml = readFileSync(path, "utf8");

  it("exists and is off by default (ENABLE_DB_BACKUP gate)", () => {
    expect(yaml).toContain("ENABLE_DB_BACKUP");
    expect(yaml).toMatch(/if:\s*\$\{\{\s*vars\.ENABLE_DB_BACKUP\s*==\s*'true'\s*\}\}/);
  });

  it("references secrets by name only (no embedded credential values)", () => {
    const secretNames = [
      "BACKUP_DATABASE_URL",
      "BACKUP_AGE_PUBLIC_KEY",
      "BACKUP_S3_ENDPOINT",
      "BACKUP_S3_BUCKET",
      "BACKUP_S3_ACCESS_KEY_ID",
      "BACKUP_S3_SECRET_ACCESS_KEY",
      "BACKUP_S3_REGION",
    ];
    for (const name of secretNames) {
      expect(yaml).toContain(`secrets.${name}`);
    }
    // No accidental private key / password literals
    expect(yaml).not.toMatch(/BEGIN (AGE |PRIVATE )/);
    expect(yaml).not.toMatch(/sk_live_|AKIA[0-9A-Z]{16}/);
    expect(yaml).not.toMatch(/password\s*[:=]\s*['\"][^'\"]+['\"]/i);
  });
});
