import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { requiredEnv } from "@/lib/env";
import { TicketSchema, type Ticket } from "@/lib/ticket";
import type { Screenshot } from "@/lib/uploads";

const INSTRUCTIONS =
  "You turn a QA tester's bug screenshots into a Jira ticket a developer can act on. " +
  "Use only what is visible in the screenshots or stated in the tester's notes. " +
  "Never invent URLs, versions, error text, data, environments or steps that are not shown. " +
  "When a detail a developer would need is not visible, ask for it in needs_info instead of guessing.";

export async function analyzeScreenshots(
  screenshots: Screenshot[],
  notes: string | null,
): Promise<{ ticket: Ticket; model: string }> {
  const client = new OpenAI({ apiKey: requiredEnv("OPENAI_API_KEY") });

  const response = await client.responses.create({
    model: requiredEnv("OPENAI_MODEL"),
    instructions: INSTRUCTIONS,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: notes ? `Tester notes: ${notes}` : "The tester added no notes.",
          },
          ...screenshots.map((screenshot) => ({
            type: "input_image" as const,
            detail: "high" as const,
            image_url: `data:${screenshot.type};base64,${Buffer.from(screenshot.bytes).toString("base64")}`,
          })),
        ],
      },
    ],
    text: { format: zodTextFormat(TicketSchema, "bug_ticket") },
  });

  const ticket = TicketSchema.parse(JSON.parse(response.output_text));
  return { ticket, model: response.model };
}
