import { mkdir, writeFile } from "fs/promises";
import path from "path";

import { auth } from "@/server/auth";
import {
  assertValidKey,
  isR2Configured,
  KEY_REGEX,
  MAX_VIDEO_BYTES,
} from "@/server/storage";

/**
 * Local-storage upload endpoint (development mode only — when R2 is not
 * configured). The browser POSTs the file as multipart form data:
 *   fields: key, file
 * The key was issued by a request*UploadAction server action, which already
 * validated the file type/size and the caller's permissions.
 */

export async function POST(req: Request): Promise<Response> {
  if (isR2Configured()) {
    return new Response("R2 presigned uploads only", { status: 400 });
  }
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const form = await req.formData();
  const key = String(form.get("key") ?? "");
  const file = form.get("file");

  if (!key || !KEY_REGEX.test(key) || key.includes("..")) {
    return new Response("Invalid key", { status: 400 });
  }
  if (!(file instanceof File)) {
    return new Response("Missing file", { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
    return new Response("Invalid size", { status: 413 });
  }

  assertValidKey(key);
  const destination = path.join(process.cwd(), ".storage", key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, Buffer.from(await file.arrayBuffer()));
  return Response.json({ ok: true });
}
