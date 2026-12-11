# BugLink

BugLink turns bug screenshots into a Jira-ready ticket. A QA tester drops in up to five screenshots and an optional one-line note. An OpenAI vision model reads them and BugLink writes a title, a description, steps to reproduce, Given/When/Then acceptance criteria, a Jira priority, and a list of questions the screenshots could not answer. "Copy for Jira" copies the ticket as Markdown, which Jira Cloud converts when you paste it into a description.

Stack: Next.js 16 (App Router, Cache Components), Supabase (Postgres and Storage), OpenAI Responses API with structured outputs, Tailwind CSS 4.

## Setup

Requirements: Node.js 22 or newer (`.nvmrc` pins 24, and the `openai` SDK needs 22+), a Supabase project, and an OpenAI API key.

```bash
nvm use
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Required | What it is |
| --- | --- | --- |
| `SUPABASE_URL` | yes | Project URL from Supabase Project Settings > API. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Service role (secret) key. It bypasses RLS, so it is only read on the server. |
| `OPENAI_API_KEY` | yes | OpenAI API key. |
| `OPENAI_MODEL` | yes | Model ID to use. It must accept image input and structured outputs. There is no default. |
| `OPENAI_BASE_URL` | no | Sends OpenAI requests elsewhere, for example to a local fake server in tests. |

A missing required variable fails the request with a message that names it.

### Database and storage

`supabase/migrations/0001_init.sql` creates the `bug_reports` table with RLS enabled and no policies, and a private `bug-screenshots` storage bucket that accepts PNG, JPEG and WebP up to 4 MB per file. Apply it one of two ways:

- With the Supabase CLI, linked to your project: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
- Without the CLI: paste the file into the SQL editor in the Supabase dashboard and run it.

## How it works

1. **Upload (`/`).** A client form takes 1 to 5 images by file picker, drag and drop, or paste. Each image is downscaled in the browser to a longest edge of 1568 px and re-encoded as JPEG at quality 0.85, so the request stays under the 4.5 MB body limit of serverless platforms.
2. **Analyze (`POST /api/reports`).** The route handler checks the count (1 to 5), the total size (4 MB), the notes length (500 characters), and the real file type from its first bytes. It answers 400, 413 or 415 with a message the form shows. It then calls the OpenAI Responses API once with every image as a base64 data URL plus the notes, asking for a strict JSON schema generated from `TicketSchema` in `src/lib/ticket.ts`, and parses the reply with that same schema. Only after a valid ticket comes back does it upload the images to Storage and insert the row. If the upload or the insert fails, it deletes the uploaded files. A failed OpenAI call therefore leaves no files and no row.
3. **Report (`/reports/[id]`).** The page loads the row on the server, validates it against `TicketSchema`, and shows the ticket next to the screenshots through signed URLs that expire after 5 minutes. Unknown IDs render the not-found page.

`TicketSchema` is the single source of truth for the model output, the `ticket` jsonb column, and the UI. The instructions for the model live in `src/lib/analyze.ts`, and the per-field guidance lives in the schema's field descriptions.

## Known limits

- **No authentication.** Anyone who can reach the app can create reports, and anyone with a report URL can read it. Put it behind your SSO or a private network before sharing it.
- **Five images per report**, 4 MB total after downscaling.
- **No direct Jira push.** You copy the Markdown and paste it into Jira yourself.
- **Not-found status.** With Cache Components the page streams, so an unknown report renders the not-found UI with a `noindex` tag but an HTTP 200 status.
- **The model can still be wrong.** It is told to report only what is visible and to put gaps in "Needs more info". Review the ticket before filing it.

## Scripts

- `npm run dev` starts the dev server.
- `npm run build` makes a production build.
- `npm run lint` runs ESLint.
