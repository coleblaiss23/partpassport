import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";

export type ObjectStorage = {
  put(key: string, buffer: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  deleteAllForOrg(orgId: string): Promise<void>;
};

function storageConfigured(): boolean {
  return Boolean(
    process.env.STORAGE_ENDPOINT?.trim() &&
      process.env.STORAGE_BUCKET?.trim() &&
      process.env.STORAGE_ACCESS_KEY_ID?.trim() &&
      process.env.STORAGE_SECRET_ACCESS_KEY?.trim()
  );
}

export function storageReady(): boolean {
  if (storageConfigured()) return true;
  return process.env.NODE_ENV !== "production";
}

/** Why uploads cannot run (null when ready). */
export function storageUnavailableReason(
  nodeEnv: string | undefined = process.env.NODE_ENV
): string | null {
  if (storageConfigured()) return null;
  if (nodeEnv !== "production") return null;
  return "Object storage is not configured (set STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY)";
}

function s3Client(): S3Client {
  return new S3Client({
    region: process.env.STORAGE_REGION?.trim() || "auto",
    endpoint: process.env.STORAGE_ENDPOINT!.trim(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

function bucket(): string {
  return process.env.STORAGE_BUCKET!.trim();
}

function orgPrefix(orgId: string): string {
  return `uploads/${orgId}/`;
}

function createS3Backend(): ObjectStorage {
  const client = s3Client();
  const b = bucket();

  return {
    async put(key, buffer, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: b,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        })
      );
    },
    async get(key) {
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: b, Key: key }));
        const bytes = await out.Body?.transformToByteArray();
        return bytes ? Buffer.from(bytes) : null;
      } catch (e) {
        const name = (e as { name?: string }).name;
        if (name === "NoSuchKey" || name === "NotFound") return null;
        throw e;
      }
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: b, Key: key }));
    },
    async deleteAllForOrg(orgId) {
      const prefix = orgPrefix(orgId);
      let token: string | undefined;
      do {
        const listed = await client.send(
          new ListObjectsV2Command({
            Bucket: b,
            Prefix: prefix,
            ContinuationToken: token,
          })
        );
        const keys = (listed.Contents ?? [])
          .map((o) => o.Key)
          .filter((k): k is string => Boolean(k));
        if (keys.length) {
          await client.send(
            new DeleteObjectsCommand({
              Bucket: b,
              Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
            })
          );
        }
        token = listed.IsTruncated ? listed.NextContinuationToken : undefined;
      } while (token);
    },
  };
}

function createLocalBackend(): ObjectStorage {
  const root = path.join(process.cwd(), ".data");

  return {
    async put(key, buffer) {
      const abs = path.join(root, key);
      await mkdir(path.dirname(abs), { recursive: true });
      await writeFile(abs, buffer);
    },
    async get(key) {
      try {
        return await readFile(path.join(root, key));
      } catch {
        return null;
      }
    },
    async delete(key) {
      await rm(path.join(root, key), { force: true });
    },
    async deleteAllForOrg(orgId) {
      await rm(path.join(root, orgPrefix(orgId)), { recursive: true, force: true });
    },
  };
}

let cached: ObjectStorage | null = null;

/** Production requires S3-compatible env; non-production may use local `.data/`. */
export function getStorage(): ObjectStorage {
  if (cached) return cached;
  if (storageConfigured()) {
    cached = createS3Backend();
    return cached;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(storageUnavailableReason()!);
  }
  cached = createLocalBackend();
  return cached;
}

/** Test helper. */
export function resetStorageCache() {
  cached = null;
}
