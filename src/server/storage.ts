import { randomUUID } from "crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import path from "path";

import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Media storage.
 *
 * Production: Cloudflare R2 (private bucket). The browser uploads videos
 * directly with a presigned PUT URL and views files via presigned GET URLs
 * (10 minutes) — the app server never proxies video bytes.
 *
 * Development fallback: when the R2_* variables are not configured, files
 * are stored on local disk under .storage/ and served through the
 * authenticated /api/files/[...key] route. Same key scheme, same access
 * patterns, so pages work identically in both modes.
 */

// ─── Key builders (all keys are validated against KEY_REGEX) ─────────────────

export const KEY_REGEX = /^[A-Za-z0-9][A-Za-z0-9/_.-]*$/;

export function assertValidKey(key: string): void {
  if (!KEY_REGEX.test(key) || key.includes("..") || key.length > 400) {
    throw new Error("Invalid storage key");
  }
}

export function submissionVideoKey(
  orderId: string,
  version: number,
  ext = "mp4",
): string {
  return `orders/${orderId}/submissions/${version}/${randomUUID()}.${ext}`;
}

export function programVideoKey(
  programId: string,
  creatorProfileId: string,
  version: number,
  ext = "mp4",
): string {
  return `programs/${programId}/videos/${creatorProfileId}/${version}/${randomUUID()}.${ext}`;
}

export function portfolioVideoKey(creatorProfileId: string, ext = "mp4"): string {
  return `portfolio/${creatorProfileId}/${randomUUID()}.${ext}`;
}

export function avatarKey(creatorProfileId: string, ext: string): string {
  return `avatars/${creatorProfileId}/${randomUUID()}.${ext}`;
}

export function logoKey(brandProfileId: string, ext: string): string {
  return `logos/${brandProfileId}/${randomUUID()}.${ext}`;
}

export function chatAttachmentKey(conversationId: string, ext: string): string {
  return `chat/${conversationId}/${randomUUID()}.${ext}`;
}

export function submissionPreviewKey(videoKey: string): string {
  return videoKey.replace(/\.mp4$/, "") + ".preview.mp4";
}

export function submissionThumbnailKey(videoKey: string): string {
  return videoKey.replace(/\.[a-z0-9]+$/, "") + ".thumb.jpg";
}

// ─── Validation constants ────────────────────────────────────────────────────

export const VIDEO_EXTENSIONS = ["mp4", "mov"] as const;
export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CHAT_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB
export const CHAT_ATTACHMENT_EXTENSIONS = [
  "mp4",
  "mov",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
] as const;

export function isAllowedFile(
  ext: string,
  sizeBytes: number,
  kind: "video" | "image" | "chat",
): boolean {
  const e = ext.toLowerCase();
  if (kind === "video") {
    return (
      (VIDEO_EXTENSIONS as readonly string[]).includes(e) &&
      sizeBytes > 0 &&
      sizeBytes <= MAX_VIDEO_BYTES
    );
  }
  if (kind === "image") {
    return (
      (IMAGE_EXTENSIONS as readonly string[]).includes(e) &&
      sizeBytes > 0 &&
      sizeBytes <= MAX_IMAGE_BYTES
    );
  }
  return (
    (CHAT_ATTACHMENT_EXTENSIONS as readonly string[]).includes(e) &&
    sizeBytes > 0 &&
    sizeBytes <= MAX_CHAT_ATTACHMENT_BYTES
  );
}

// ─── Driver detection ────────────────────────────────────────────────────────

function r2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    client: new S3Client({
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      region: "auto",
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

export function isR2Configured(): boolean {
  return r2Config() !== null;
}

const LOCAL_ROOT = path.join(process.cwd(), ".storage");

function localPath(key: string): string {
  assertValidKey(key);
  return path.join(LOCAL_ROOT, key);
}

// ─── Public API ──────────────────────────────────────────────────────────────

export type UploadTarget =
  | {
      mode: "presigned";
      key: string;
      uploadUrl: string;
      method: "PUT";
      headers: Record<string, string>;
    }
  | {
      mode: "direct";
      key: string;
      uploadUrl: string;
      method: "POST";
      headers?: undefined;
    };

/**
 * Issues an upload target for `key`. R2 mode returns a presigned PUT the
 * browser calls directly; local mode returns the /api/uploads/direct route
 * the browser POSTs the file to.
 */
export async function createUploadTarget(key: string): Promise<UploadTarget> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    const cmd = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: key,
    });
    const uploadUrl = await getSignedUrl(r2.client, cmd, { expiresIn: 600 });
    return { mode: "presigned", key, uploadUrl, method: "PUT", headers: {} };
  }
  return {
    mode: "direct",
    key,
    uploadUrl: "/api/uploads/direct",
    method: "POST",
  };
}

/**
 * A URL the browser can use to VIEW the file.
 * R2: presigned GET (valid 10 minutes). Local: authenticated /api/files route.
 */
export async function getMediaUrl(key: string): Promise<string> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    const cmd = new GetObjectCommand({ Bucket: r2.bucket, Key: key });
    return getSignedUrl(r2.client, cmd, { expiresIn: 600 });
  }
  return `/api/files/${key}`;
}

/** Whether the object exists (used by the worker). */
export async function objectExists(key: string): Promise<boolean> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    try {
      await r2.client.send(new HeadObjectCommand({ Bucket: r2.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
  try {
    const s = await stat(localPath(key));
    return s.isFile();
  } catch {
    return false;
  }
}

/** Reads the whole object into memory (worker: small files only). */
export async function getObjectBuffer(key: string): Promise<Buffer> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    const res = await r2.client.send(
      new GetObjectCommand({ Bucket: r2.bucket, Key: key }),
    );
    const bytes = await res.Body!.transformToByteArray();
    return Buffer.from(bytes);
  }
  return readFile(localPath(key));
}

/** Writes a whole object (worker: preview + thumbnail). */
export async function putObjectBuffer(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    await r2.client.send(
      new PutObjectCommand({
        Bucket: r2.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return;
  }
  await mkdir(path.dirname(localPath(key)), { recursive: true });
  await writeFile(localPath(key), body);
}

/** Streams one object to a local file path (worker input). */
export async function getObjectToFile(key: string, destination: string): Promise<void> {
  const buffer = await getObjectBuffer(key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, buffer);
}

export async function deleteObject(key: string): Promise<void> {
  assertValidKey(key);
  const r2 = r2Config();
  if (r2) {
    await r2.client.send(
      new DeleteObjectCommand({ Bucket: r2.bucket, Key: key }),
    );
    return;
  }
  try {
    await unlink(localPath(key));
  } catch {
    // Deleting a missing local file is fine.
  }
}

/** Short, opaque download id used when the browser streams a local file. */
export function contentTypeForKey(key: string): string {
  const ext = path.extname(key).toLowerCase();
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".pdf") return "application/pdf";
  return "application/octet-stream";
}
