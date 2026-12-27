import { createReadStream } from "fs";
import path from "path";
import { Readable } from "stream";
import { stat } from "fs/promises";

import { auth } from "@/server/auth";
import { assertValidKey, contentTypeForKey } from "@/server/storage";

/**
 * Serves local-storage files in development mode (R2 presigned GETs replace
 * this route in production). Session required; keys are unguessable UUID
 * paths issued by the upload actions. Supports Range for video playback.
 */

export async function GET(
  req: Request,
  ctx: { params: Promise<{ key: string[] }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  try {
    assertValidKey(key);
  } catch {
    return new Response("Invalid key", { status: 400 });
  }

  const filePath = path.join(process.cwd(), ".storage", key);
  let size: number;
  try {
    const s = await stat(filePath);
    if (!s.isFile()) return new Response("Not found", { status: 404 });
    size = s.size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const contentType = contentTypeForKey(key);
  const range = req.headers.get("range");

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Number(match[2]) : size - 1;
      if (start >= size || start > end) {
        return new Response("Range not satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        });
      }
      const stream = createReadStream(filePath, { start, end });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes",
        },
      });
    }
  }

  const stream = createReadStream(filePath);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(size),
      "Accept-Ranges": "bytes",
    },
  });
}
