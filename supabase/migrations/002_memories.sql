-- BANDHAM AI — Day 2 AI Memory Bridge Migration
-- Table: memories with ownership-aware RLS and indexes.
-- Note: audio_storage_path is nullable and null by default (audio discarded after transcription).

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid not null references public.relationships(id) on delete cascade,
  original_transcript text not null check (char_length(trim(original_transcript)) between 1 and 5000),
  edited_transcript text not null check (char_length(trim(edited_transcript)) between 1 and 5000),
  is_approved boolean not null default true,
  memory_summary text not null default '' check (char_length(memory_summary) <= 1000),
  topics text[] not null default '{}',
  suggestions jsonb not null default '[]'::jsonb,
  language_code text not null default 'te-IN',
  audio_storage_path text null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_memories_user_rel_created
  on public.memories(user_id, relationship_id, created_at desc);

create index if not exists idx_memories_user_lang
  on public.memories(user_id, language_code);

alter table public.memories enable row level security;
alter table public.memories force row level security;

create policy "memories_select_own"
  on public.memories for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "memories_insert_own"
  on public.memories for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "memories_update_own"
  on public.memories for update
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "memories_delete_own"
  on public.memories for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create trigger trg_memories_updated_at
  before update on public.memories
  for each row execute function public.set_updated_at();
