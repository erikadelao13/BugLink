"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  IMAGE_EXTENSIONS,
  MAX_IMAGES,
  MAX_NOTES_LENGTH,
  MAX_TOTAL_BYTES,
  isImageType,
} from "@/lib/uploads";

const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.85;
const ACCEPT = Object.keys(IMAGE_EXTENSIONS).join(",");
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Picked = { blob: Blob; url: string };
type Status =
  | { kind: "idle"; error: string | null }
  | { kind: "preparing" }
  | { kind: "analyzing" };

const READY: Status = { kind: "idle", error: null };

export function UploadForm() {
  const router = useRouter();
  const inputId = useId();
  const notesId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<Picked[]>([]);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<Status>(READY);
  const [dragging, setDragging] = useState(false);
  const imagesRef = useRef(images);
  const busy = status.kind !== "idle";

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useLayoutEffect(
    () => () => {
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url));
      setImages([]);
      setNotes("");
      setStatus(READY);
      setDragging(false);
    },
    [],
  );

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    void addFiles(files);
  });

  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event);
    window.addEventListener("paste", listener);
    return () => window.removeEventListener("paste", listener);
  }, []);

  async function addFiles(files: File[]) {
    if (busy) return;
    const supported = files.filter((file) => isImageType(file.type));
    const room = MAX_IMAGES - images.length;
    const accepted = supported.slice(0, room);
    const problems: string[] = [];
    if (supported.length < files.length) problems.push("Only PNG, JPEG and WebP images are supported.");
    if (supported.length > room) problems.push(`You can add up to ${MAX_IMAGES} screenshots.`);
    const error = problems.join(" ") || null;
    if (accepted.length === 0) {
      setStatus({ kind: "idle", error });
      return;
    }

    setStatus({ kind: "preparing" });
    try {
      const blobs = await Promise.all(accepted.map(downscale));
      setImages((current) => [
        ...current,
        ...blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) })),
      ]);
      setStatus({ kind: "idle", error });
    } catch {
      setStatus({ kind: "idle", error: "One of the images could not be read. Try another file." });
    }
  }

  function remove(url: string) {
    URL.revokeObjectURL(url);
    setImages((current) => current.filter((image) => image.url !== url));
    inputRef.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (images.length === 0) {
      setStatus({ kind: "idle", error: "Add at least one screenshot." });
      return;
    }
    const totalBytes = images.reduce((total, image) => total + image.blob.size, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      setStatus({
        kind: "idle",
        error: `These screenshots total ${megabytes(totalBytes)} MB. The limit is ${megabytes(MAX_TOTAL_BYTES)} MB, so remove one and try again.`,
      });
      return;
    }

    setStatus({ kind: "analyzing" });
    const body = new FormData();
    images.forEach((image, i) => body.append("images", image.blob, `screenshot-${i + 1}.jpg`));
    body.append("notes", notes);
    try {
      const response = await fetch("/api/reports", { method: "POST", body });
      const result: { id?: unknown; error?: unknown } = await response.json().catch(() => ({}));
      if (response.ok && typeof result.id === "string") {
        router.push(`/reports/${result.id}`);
        return;
      }
      setStatus({
        kind: "idle",
        error:
          typeof result.error === "string"
            ? result.error
            : `Something went wrong (HTTP ${response.status}). Please try again.`,
      });
    } catch {
      setStatus({
        kind: "idle",
        error: "Could not reach BugLink. Check your connection and try again.",
      });
    }
  }

  const progress = {
    idle: images.length > 0 ? `${images.length} of ${MAX_IMAGES} screenshots added.` : "",
    preparing: "Preparing images…",
    analyzing: `Analyzing ${images.length === 1 ? "1 screenshot" : `${images.length} screenshots`}. This can take up to a minute.`,
  }[status.kind];

  return (
    <form onSubmit={submit} aria-busy={busy} className="mt-8 flex flex-col gap-6">
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void addFiles(Array.from(event.dataTransfer.files));
        }}
        className={`flex flex-col items-center gap-1 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${
          busy ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-surface"
        } ${dragging ? "border-accent bg-surface" : "border-border"}`}
      >
        <span className="font-medium">
          Drop, paste or <span className="text-accent underline underline-offset-4">choose</span>{" "}
          screenshots
        </span>
        <span className="text-sm text-muted">PNG, JPEG or WebP, up to {MAX_IMAGES} images</span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT}
          multiple
          disabled={busy}
          className="sr-only"
          onChange={(event) => {
            void addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </label>

      {images.length > 0 && (
        <ul aria-label="Selected screenshots" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, i) => (
            <li
              key={image.url}
              className="relative aspect-video overflow-hidden rounded-lg border border-border bg-surface"
            >
              <Image
                src={image.url}
                alt={`Screenshot ${i + 1}`}
                fill
                unoptimized
                sizes="(min-width: 640px) 33vw, 50vw"
                className="object-contain"
              />
              <button
                type="button"
                onClick={() => remove(image.url)}
                disabled={busy}
                aria-label={`Remove screenshot ${i + 1}`}
                className={`absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-foreground/80 text-background hover:bg-foreground disabled:opacity-50 ${FOCUS_RING}`}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={notesId} className="font-medium">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={notesId}
          type="text"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={MAX_NOTES_LENGTH}
          disabled={busy}
          placeholder="e.g. Happens after applying a discount code in Safari"
          className={`rounded-lg border border-border bg-background px-3 py-2 placeholder:text-muted disabled:opacity-60 ${FOCUS_RING}`}
        />
      </div>

      {status.kind === "idle" && status.error && (
        <p role="alert" className="text-danger">
          {status.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className={`inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 font-medium text-accent-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 ${FOCUS_RING}`}
        >
          {status.kind === "analyzing" && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
            />
          )}
          {status.kind === "analyzing" ? "Analyzing…" : "Create ticket"}
        </button>
        <p role="status" className="text-sm text-muted">
          {progress}
        </p>
      </div>
    </form>
  );
}

async function downscale(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is not available.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the image."))),
      "image/jpeg",
      JPEG_QUALITY,
    ),
  );
}

function megabytes(bytes: number): string {
  return (bytes / 1024 / 1024).toFixed(1);
}
