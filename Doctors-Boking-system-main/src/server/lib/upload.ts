import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { NextRequest } from "next/server";
import { ALLOWED_MIME_TYPES } from "../config/constants";
import { env } from "../config/env";
import { AppError } from "./errors";

/**
 * Private upload handling (§39) without multer:
 * - MIME + extension validation against the shared allow-list
 * - 10 MB size limit
 * - randomized stored filenames in a private directory (never publicly served)
 *
 * `req.formData()` buffers the part in memory first, so authorization can run
 * *before* any bytes reach the disk (better than the old stream-through
 * middleware, which had to delete rejected files afterwards).
 */
export interface StoredUpload {
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
}

export interface ParsedUpload {
  file: File;
  fields: Record<string, string>;
}

/** Reads a multipart body and returns the `file` part plus the text fields. */
export async function readMultipart(req: NextRequest): Promise<ParsedUpload> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw AppError.validation("Expected multipart/form-data with a `file` part");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw AppError.validation("Malformed multipart body");
  }

  const fields: Record<string, string> = {};
  let file: File | null = null;
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      if (key === "file" && !file) file = value;
    } else {
      fields[key] = value;
    }
  }
  if (!file) throw AppError.validation("file is required");
  return { file, fields };
}

/** Validates MIME/extension/size; throws the same messages as the old filter. */
export function validateUpload(file: File): void {
  const allowed = ALLOWED_MIME_TYPES[file.type];
  if (!allowed) {
    throw AppError.validation("Unsupported file type. Allowed: PDF, JPG, PNG, WEBP");
  }
  const ext = path.extname(file.name).toLowerCase();
  if (!allowed.includes(ext)) {
    throw AppError.validation(`File extension ${ext || "(none)"} does not match its type`);
  }
  if (file.size > env.storage.maxFileBytes) {
    throw AppError.validation("File is too large (max 10 MB)");
  }
  if (file.size === 0) {
    throw AppError.validation("file is empty");
  }
}

/** Writes validated bytes into the private storage directory. */
export async function storeUpload(file: File): Promise<StoredUpload> {
  validateUpload(file);
  fs.mkdirSync(env.storage.dir, { recursive: true });
  const ext = path.extname(file.name).toLowerCase() || ".bin";
  const filename = `${crypto.randomBytes(24).toString("hex")}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.promises.writeFile(path.join(env.storage.dir, filename), bytes);
  return {
    filename,
    originalName: file.name,
    mimeType: file.type,
    size: file.size,
  };
}

/** Best-effort removal of a stored file (used when a later step fails). */
export function removeStored(filename: string): void {
  try {
    fs.rmSync(path.join(env.storage.dir, filename), { force: true });
  } catch {
    /* ignore */
  }
}
