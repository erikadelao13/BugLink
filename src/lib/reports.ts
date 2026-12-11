import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requiredEnv } from "@/lib/env";
import { TicketSchema, type Ticket } from "@/lib/ticket";
import { IMAGE_EXTENSIONS, type Screenshot } from "@/lib/uploads";

const BUCKET = "bug-screenshots";
const SIGNED_URL_TTL_SECONDS = 300;

const ReportRowSchema = z.object({
  image_paths: z.array(z.string()),
  notes: z.string().nullable(),
  ticket: TicketSchema,
  model: z.string(),
});

export type Report = z.infer<typeof ReportRowSchema> & { image_urls: string[] };

function supabase() {
  return createClient(requiredEnv("SUPABASE_URL"), requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function saveReport(input: {
  screenshots: Screenshot[];
  notes: string | null;
  ticket: Ticket;
  model: string;
}): Promise<string> {
  const db = supabase();
  const storage = db.storage.from(BUCKET);
  const id = crypto.randomUUID();
  const paths = input.screenshots.map(
    (screenshot, i) => `${id}/${i + 1}.${IMAGE_EXTENSIONS[screenshot.type]}`,
  );

  try {
    const uploads = await Promise.allSettled(
      input.screenshots.map((screenshot, i) =>
        storage.upload(paths[i], screenshot.bytes, { contentType: screenshot.type }),
      ),
    );
    for (const upload of uploads) {
      if (upload.status === "rejected") throw upload.reason;
      if (upload.value.error) throw upload.value.error;
    }

    const { error } = await db.from("bug_reports").insert({
      id,
      image_paths: paths,
      notes: input.notes,
      ticket: input.ticket,
      model: input.model,
    });
    if (error) throw new Error(`Inserting bug report failed: ${error.message}`, { cause: error });
  } catch (error) {
    await storage.remove(paths);
    throw error;
  }
  return id;
}

export async function getReport(id: string): Promise<Report | null> {
  if (!z.uuid().safeParse(id).success) return null;

  const db = supabase();
  const { data, error } = await db
    .from("bug_reports")
    .select("image_paths, notes, ticket, model")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Loading bug report failed: ${error.message}`, { cause: error });
  if (!data) return null;

  const row = ReportRowSchema.parse(data);
  const signed = await db.storage.from(BUCKET).createSignedUrls(row.image_paths, SIGNED_URL_TTL_SECONDS);
  if (signed.error) throw signed.error;

  const image_urls = signed.data.flatMap((entry) => (entry.signedUrl ? [entry.signedUrl] : []));
  return { ...row, image_urls };
}
