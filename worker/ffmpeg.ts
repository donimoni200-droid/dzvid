import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";
import { mkdtemp, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";

// Prefer a bundled ffmpeg binary; the Docker image also installs system
// ffmpeg, and FFMPEG_PATH can force a specific binary.
ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH || ffmpegInstaller.path);

export interface ProcessResult {
  preview: Buffer;
  thumbnail: Buffer;
}

/**
 * Generates the watermarked 480p preview and the 1-second thumbnail.
 *
 * The watermark is a diagonal, semi-transparent "DzVid PREVIEW" text that
 * makes the unapproved video useless for publication while staying watchable
 * for the brand's review.
 */
export async function processVideo(inputPath: string): Promise<ProcessResult> {
  const workDir = await mkdtemp(path.join(tmpdir(), "dzvid-"));
  const previewPath = path.join(workDir, "preview.mp4");
  const thumbnailPath = path.join(workDir, "thumb.jpg");

  try {
    await new Promise<void>((resolve, reject) => {
      ffmpeg(inputPath)
        // 480p, aspect-preserving: scale width to 480.
        .videoFilters([
          "scale='min(480,iw)':-2",
          "drawtext=text='DzVid PREVIEW'"
            + ":fontsize=h/22:fontcolor=white@0.35"
            + ":x=(w-text_w)/2:y=(h-text_h)/2:angle=-(PI/6)"
            + ":borderw=1:bordercolor=black@0.15",
        ])
        .videoCodec("libx264")
        .audioCodec("aac")
        .outputOptions(["-preset", "veryfast", "-crf", "26", "-movflags", "+faststart"])
        .output(previewPath)
        .on("error", (err: Error) => reject(err))
        .on("end", () => resolve())
        .run();
    });

    await new Promise<void>((resolve, reject) => {
      ffmpeg(inputPath)
        .frames(1)
        .seek(1)
        .videoFilters(["scale='min(480,iw)':-2"])
        .outputOptions(["-q:v", "4"])
        .output(thumbnailPath)
        .on("error", (err: Error) => reject(err))
        .on("end", () => resolve())
        .run();
    });

    const [preview, thumbnail] = await Promise.all([
      readFile(previewPath),
      readFile(thumbnailPath),
    ]);
    return { preview, thumbnail };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
