/**
 * lib/storage.ts
 *
 * File storage abstraction. Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is
 * set (production), and falls back to local filesystem storage for local
 * development so the app runs without cloud dependencies.
 */

import { mkdirSync, writeFileSync, readFileSync, existsSync } from "fs";
import { join, dirname } from "path";

const LOCAL_DATA_DIR = join(process.cwd(), ".data", "files");

const hasBlobToken = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export interface StoredFile {
  url: string; // accessible URL for the file
}

export async function putFile(
  key: string,
  data: Buffer | Blob,
  contentType: string
): Promise<StoredFile> {
  if (hasBlobToken()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(key, data, { access: "public", contentType });
    return { url: blob.url };
  }

  // Local filesystem fallback
  const localPath = join(LOCAL_DATA_DIR, key);
  mkdirSync(dirname(localPath), { recursive: true });
  const buffer =
    data instanceof Blob ? Buffer.from(await data.arrayBuffer()) : data;
  writeFileSync(localPath, buffer);
  return { url: `/api/files/${key}` };
}

export function getLocalFilePath(key: string): string | null {
  const localPath = join(LOCAL_DATA_DIR, key);
  if (!hasBlobToken() && existsSync(localPath)) return localPath;
  return null;
}

/**
 * Read a file's bytes. In local mode, reads directly from disk.
 * In blob mode, the caller uses the stored URL.
 */
export async function readFileBytes(key: string): Promise<Buffer | null> {
  if (hasBlobToken()) return null; // caller should fetch from URL
  const localPath = getLocalFilePath(key);
  if (!localPath) return null;
  return readFileSync(localPath);
}
