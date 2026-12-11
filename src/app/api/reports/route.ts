import { analyzeScreenshots } from "@/lib/analyze";
import { MissingEnvError } from "@/lib/env";
import { saveReport } from "@/lib/reports";
import {
  MAX_IMAGES,
  MAX_NOTES_LENGTH,
  MAX_TOTAL_BYTES,
  type ImageType,
  type Screenshot,
} from "@/lib/uploads";

const MAX_BODY_BYTES = MAX_TOTAL_BYTES + 64 * 1024;

type Upload = { screenshots: Screenshot[]; notes: string | null };
type Rejection = { status: number; error: string };

export async function POST(request: Request) {
  const upload = await parseUpload(request);
  if ("error" in upload) {
    return Response.json({ error: upload.error }, { status: upload.status });
  }

  let analysis;
  try {
    analysis = await analyzeScreenshots(upload.screenshots, upload.notes);
  } catch (error) {
    return failure(error, 502, "Could not analyze the screenshots. Please try again.");
  }

  try {
    const id = await saveReport({ ...upload, ...analysis });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return failure(error, 500, "Could not save the report. Please try again.");
  }
}

function failure(error: unknown, status: number, message: string) {
  console.error(error);
  if (error instanceof MissingEnvError) {
    return Response.json({ error: `Server misconfigured: ${error.message}` }, { status: 500 });
  }
  return Response.json({ error: message }, { status });
}

async function parseUpload(request: Request): Promise<Upload | Rejection> {
  const tooLarge = {
    status: 413,
    error: `Screenshots must total ${MAX_TOTAL_BYTES / 1024 / 1024} MB or less.`,
  };
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { status: 400, error: "Expected a multipart/form-data body." };
  }

  const entries = form.getAll("images");
  if (entries.length === 0) return { status: 400, error: "Add at least one screenshot." };
  if (entries.length > MAX_IMAGES) {
    return { status: 400, error: `Add at most ${MAX_IMAGES} screenshots.` };
  }
  const files = entries.filter((entry) => entry instanceof File);
  if (files.length !== entries.length) {
    return { status: 400, error: "Every screenshot must be a file." };
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) return tooLarge;

  const screenshots: Screenshot[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type) return { status: 415, error: `${file.name} is not a PNG, JPEG or WebP image.` };
    screenshots.push({ bytes, type });
  }

  const notes = form.get("notes");
  const trimmed = typeof notes === "string" ? notes.trim() : "";
  if (trimmed.length > MAX_NOTES_LENGTH) {
    return { status: 400, error: `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.` };
  }
  return { screenshots, notes: trimmed || null };
}

function sniffImageType(bytes: Uint8Array): ImageType | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (ascii(1, 4) === "PNG" && bytes[0] === 0x89) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
