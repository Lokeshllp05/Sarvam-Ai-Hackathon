-- BANDHAM AI — Day 3 Reconnect & Multilingual Voice Migration
-- Table: reconnection_drafts with ownership-aware RLS and indexes.

create table if not exists public.reconnection_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid not null references public.relationships(id) on delete cascade,
  style text not null check (style in ('casual', 'heartfelt', 'direct', 'reflection')),
  situation text not null default '' check (char_length(situation) <= 1000),
  original_text text not null check (char_length(trim(original_text)) between 1 and 2000),
  edited_text text not null check (char_length(trim(edited_text)) between 1 and 2000),
  translated_text text not null default '' check (char_length(translated_text) <= 2000),
  source_language text not null default 'en-IN',
  target_language text not null default 'te-IN',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_reconnection_drafts_user_rel_created
  on public.reconnection_drafts(user_id, relationship_id, created_at desc);

alter table public.reconnection_drafts enable row level security;
alter table public.reconnection_drafts force row level security;

create policy "reconnection_drafts_select_own"
  on public.reconnection_drafts for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "reconnection_drafts_insert_own"
  on public.reconnection_drafts for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "reconnection_drafts_update_own"
  on public.reconnection_drafts for update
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

create policy "reconnection_drafts_delete_own"
  on public.reconnection_drafts for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create trigger trg_reconnection_drafts_updated_at
  before update on public.reconnection_drafts
  for each row execute function public.set_updated_at();
