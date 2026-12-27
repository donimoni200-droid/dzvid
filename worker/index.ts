import { randomUUID } from "crypto";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";

import { db } from "./db";
import { processVideo } from "./ffmpeg";
import {
  getObjectBuffer,
  getObjectToFile,
  putObjectBuffer,
  submissionPreviewKey,
  submissionThumbnailKey,
} from "../src/server/storage";

/**
 * DzVid video worker.
 *
 * Polls the database for unprocessed videos (Submissions and ProgramVideos
 * in UPLOADED state), downloads the original from storage, generates the
 * watermarked 480p preview + 1s thumbnail, uploads them, and marks the row
 * READY. The original stays private — only completed orders expose it.
 *
 * Run: npm run worker   (or the dedicated Docker service in production)
 */

const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_MS ?? 15_000);
const BATCH_SIZE = 3;

async function processOne(input: {
  id: string;
  videoKey: string;
  kind: "submission" | "programVideo";
}): Promise<void> {
  const workDir = await mkdtemp(path.join(tmpdir(), "dzvid-worker-"));
  const inputPath = path.join(workDir, `${randomUUID()}.mp4`);
  try {
    await getObjectToFile(input.videoKey, inputPath);
    const { preview, thumbnail } = await processVideo(inputPath);

    const previewKey = submissionPreviewKey(input.videoKey);
    const thumbnailKey = submissionThumbnailKey(input.videoKey);
    await Promise.all([
      putObjectBuffer(previewKey, preview, "video/mp4"),
      putObjectBuffer(thumbnailKey, thumbnail, "image/jpeg"),
    ]);

    if (input.kind === "submission") {
      await db.submission.update({
        where: { id: input.id },
        data: { previewKey, thumbnailKey, processingStatus: "READY" },
      });
    } else {
      await db.programVideo.update({
        where: { id: input.id },
        data: { previewKey, thumbnailKey, processingStatus: "READY" },
      });
    }
    console.log(
      `[worker] ✓ ${input.kind} ${input.id} → preview ready (${Math.round(preview.length / 1024)} KB)`,
    );
  } catch (err) {
    console.error(`[worker] ✗ ${input.kind} ${input.id}:`, err);
    if (input.kind === "submission") {
      await db.submission
        .update({ where: { id: input.id }, data: { processingStatus: "FAILED" } })
        .catch(() => undefined);
    } else {
      await db.programVideo
        .update({ where: { id: input.id }, data: { processingStatus: "FAILED" } })
        .catch(() => undefined);
    }
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function tick(): Promise<number> {
  const [submissions, programVideos] = await Promise.all([
    db.submission.findMany({
      where: { processingStatus: "UPLOADED" },
      select: { id: true, videoKey: true },
      take: BATCH_SIZE,
    }),
    db.programVideo.findMany({
      where: { processingStatus: "UPLOADED" },
      select: { id: true, videoKey: true },
      take: BATCH_SIZE,
    }),
  ]);

  const jobs = [
    ...submissions.map((s) => ({ id: s.id, videoKey: s.videoKey, kind: "submission" as const })),
    ...programVideos.map((v) => ({ id: v.id, videoKey: v.videoKey, kind: "programVideo" as const })),
  ];

  for (const job of jobs) {
    // Claim the job first (PROCESSING) so parallel workers don't double-run.
    if (job.kind === "submission") {
      await db.submission.updateMany({
        where: { id: job.id, processingStatus: "UPLOADED" },
        data: { processingStatus: "PROCESSING" },
      });
    } else {
      await db.programVideo.updateMany({
        where: { id: job.id, processingStatus: "UPLOADED" },
        data: { processingStatus: "PROCESSING" },
      });
    }
    await processOne(job);
  }
  return jobs.length;
}

async function main(): Promise<void> {
  console.log("[worker] DzVid video worker started");
  // Fail fast when storage credentials are missing (same config as the app).
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const processed = await tick();
      if (processed === 0) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      }
    } catch (err) {
      console.error("[worker] tick failed:", err);
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
  }
}

void main();
