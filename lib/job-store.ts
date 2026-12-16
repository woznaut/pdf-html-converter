/**
 * Job state management via Upstash Redis (replaces deprecated @vercel/kv).
 *
 * All job state is serialised as JSON under the key `job:<id>`.
 * TTL: 24 hours (jobs auto-expire after a day).
 */

import { createClient, type RedisClientType } from "redis";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import type { Job, PipelineStage } from "./schema";

/**
 * Production: direct Redis connection via REDIS_URL (Upstash integration).
 * Local dev fallback: JSON file at .data/jobs.json.
 */
const REDIS_URL = process.env.REDIS_URL;

let redis: RedisClientType | null = null;
let redisConnecting = false;

async function getRedis(): Promise<RedisClientType | null> {
  if (!REDIS_URL) return null;
  if (!redis) {
    redis = createClient({ url: REDIS_URL });
    redis.on("error", (err) => console.error("Redis client error:", err));
  }
  if (!redisConnecting && !redis.isOpen) {
    redisConnecting = true;
    try {
      await redis.connect();
    } catch (err) {
      console.error("Redis connect failed:", err);
      redis = null;
    } finally {
      redisConnecting = false;
    }
  }
  return redis;
}

const JOB_TTL = 60 * 60 * 24; // 24 h
const LOCAL_JOBS_PATH = join(process.cwd(), ".data", "jobs.json");

// ─── Local file store ────────────────────────────────────────────────────────

interface LocalJobDB {
  [id: string]: Job;
}

function readLocalJobs(): LocalJobDB {
  try {
    return JSON.parse(readFileSync(LOCAL_JOBS_PATH, "utf-8"));
  } catch {
    return {};
  }
}

function writeLocalJobs(db: LocalJobDB): void {
  mkdirSync(dirname(LOCAL_JOBS_PATH), { recursive: true });
  writeFileSync(LOCAL_JOBS_PATH, JSON.stringify(db, null, 2));
}

export async function createJob(id: string, sourceBlobUrl: string): Promise<Job> {
  const now = new Date().toISOString();
  const job: Job = {
    id,
    stage:      "queued",
    progress:   0,
    log:        [],
    issues:     [],
    created_at: now,
    updated_at: now,
    document: {
      id,
      title:            "Untitled Document",
      language:         "en",
      pages:            0,
      elements:         [],
      created_at:       now,
      source_blob_url:  sourceBlobUrl,
    },
  };
  const r = await getRedis();
  if (r) {
    await r.set(`job:${id}`, JSON.stringify(job), { expiration: { type: "EX", value: JOB_TTL } });
  } else {
    const db = readLocalJobs();
    db[id] = job;
    writeLocalJobs(db);
  }
  return job;
}

export async function getJob(id: string): Promise<Job | null> {
  const r = await getRedis();
  if (r) {
    const raw = await r.get(`job:${id}`);
    if (!raw) return null;
    return typeof raw === "string" ? JSON.parse(raw) : (raw as Job);
  }
  const db = readLocalJobs();
  return db[id] ?? null;
}

export async function updateJob(
  id: string,
  patch: Partial<Omit<Job, "id" | "created_at">>
): Promise<Job> {
  const existing = await getJob(id);
  if (!existing) throw new Error(`Job ${id} not found`);
  const updated: Job = {
    ...existing,
    ...patch,
    updated_at: new Date().toISOString(),
  };
  const r = await getRedis();
  if (r) {
    await r.set(`job:${id}`, JSON.stringify(updated), { expiration: { type: "EX", value: JOB_TTL } });
  } else {
    const db = readLocalJobs();
    db[id] = updated;
    writeLocalJobs(db);
  }
  return updated;
}

export async function appendLog(id: string, line: string): Promise<void> {
  const job = await getJob(id);
  if (!job) return;
  await updateJob(id, { log: [...job.log, line] });
}

export async function setStage(
  id: string,
  stage: PipelineStage,
  progress: number,
  logLine?: string
): Promise<void> {
  const job = await getJob(id);
  if (!job) return;
  const log = logLine ? [...job.log, logLine] : job.log;
  await updateJob(id, { stage, progress, log });
}
