import { z } from "zod";

export const PRIORITIES = ["Highest", "High", "Medium", "Low", "Lowest"] as const;

export const TicketSchema = z.object({
  title: z
    .string()
    .max(120)
    .describe(
      "Short summary of the bug as a noun phrase, e.g. 'Checkout total ignores discount code'. Not an instruction.",
    ),
  description: z
    .string()
    .describe(
      "For a developer: what is wrong and where, expected vs actual behavior, and any environment details visible in the screenshots (browser, OS, device, URL, app version, user role).",
    ),
  steps_to_reproduce: z
    .array(z.string())
    .describe("Only the steps the screenshots and notes actually support. Empty if they show none."),
  acceptance_criteria: z
    .array(z.string())
    .describe("Testable Given/When/Then statements the fix must satisfy."),
  priority: z
    .enum(PRIORITIES)
    .describe("Jira priority, judged from the user impact visible in the screenshots."),
  needs_info: z
    .array(z.string())
    .describe(
      "Questions for the reporter about details the screenshots cannot answer. Empty if nothing is missing.",
    ),
});

export type Ticket = z.infer<typeof TicketSchema>;
export type Priority = Ticket["priority"];

export function ticketToMarkdown(ticket: Ticket): string {
  const sections = [
    `# ${ticket.title}`,
    `**Priority:** ${ticket.priority}`,
    `## Description\n\n${ticket.description}`,
  ];
  if (ticket.steps_to_reproduce.length > 0) {
    const steps = ticket.steps_to_reproduce.map((step, i) => `${i + 1}. ${step}`);
    sections.push(`## Steps to reproduce\n\n${steps.join("\n")}`);
  }
  if (ticket.acceptance_criteria.length > 0) {
    const criteria = ticket.acceptance_criteria.map((item) => `- [ ] ${item}`);
    sections.push(`## Acceptance criteria\n\n${criteria.join("\n")}`);
  }
  if (ticket.needs_info.length > 0) {
    const questions = ticket.needs_info.map((question) => `- ${question}`);
    sections.push(`## Open questions\n\n${questions.join("\n")}`);
  }
  return sections.join("\n\n") + "\n";
}
