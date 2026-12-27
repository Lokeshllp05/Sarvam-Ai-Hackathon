-- BANDHAM AI — Day 4 Relationship Continuity Migration
-- Table: follow_ups with strict user_id + relationship_id + interaction_id ownership RLS.

create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid not null references public.relationships(id) on delete cascade,
  interaction_id uuid null references public.interactions(id) on delete set null,
  topic text not null check (char_length(trim(topic)) between 1 and 200),
  suggested_message text not null default '' check (char_length(suggested_message) <= 600),
  remind_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'dismissed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_follow_ups_user_status_remind
  on public.follow_ups(user_id, status, remind_at asc);

create index if not exists idx_follow_ups_user_rel
  on public.follow_ups(user_id, relationship_id);

alter table public.follow_ups enable row level security;
alter table public.follow_ups force row level security;

create policy "follow_ups_select_own"
  on public.follow_ups for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
    and (
      interaction_id is null
      or exists (
        select 1 from public.interactions i
        where i.id = interaction_id
          and i.user_id = auth.uid()
          and i.relationship_id = relationship_id
      )
    )
  );

create policy "follow_ups_insert_own"
  on public.follow_ups for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
    and (
      interaction_id is null
      or exists (
        select 1 from public.interactions i
        where i.id = interaction_id
          and i.user_id = auth.uid()
          and i.relationship_id = relationship_id
      )
    )
  );

create policy "follow_ups_update_own"
  on public.follow_ups for update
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
    and (
      interaction_id is null
      or exists (
        select 1 from public.interactions i
        where i.id = interaction_id
          and i.user_id = auth.uid()
          and i.relationship_id = relationship_id
      )
    )
  );

create policy "follow_ups_delete_own"
  on public.follow_ups for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create trigger trg_follow_ups_updated_at
  before update on public.follow_ups
  for each row execute function public.set_updated_at();
