import "server-only";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { logEvent } from "./log";
import { HttpError } from "./security";

const MAX = 4 * 1024 * 1024; // Vercel Functions accept bodies up to 4.5 MB

/** The file is decoded and encoded again, so scripts or metadata inside it never reach visitors. */
export async function uploadImage(req: Request, actor: string) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new HttpError(503, "blob_unavailable");
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 10_000) throw new HttpError(413, "too_large");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "bad_image");
  if (file.size > MAX) throw new HttpError(413, "too_large");
  let out;
  try {
    const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await img.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif"].includes(format ?? "")) throw new Error("format");
    out = await img.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new HttpError(400, "bad_image");
  }
  const blob = await put(`portfolio/${randomUUID()}.webp`, out.data, { access: "public", contentType: "image/webp" });
  await logEvent(actor, "image_uploaded", { url: blob.url });
  return { url: blob.url, w: out.info.width, h: out.info.height };
}
