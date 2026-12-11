create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  image_paths text[] not null,
  notes text,
  ticket jsonb not null,
  model text not null
);

-- No policies: only the server, using the service role key, reads or writes reports.
alter table public.bug_reports enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bug-screenshots',
  'bug-screenshots',
  false,
  4194304,
  array['image/png', 'image/jpeg', 'image/webp']
);
