-- BANDHAM AI — Day 1 Foundation Migration
-- Tables: profiles, relationships, interactions
-- Includes RLS policies, triggers, and atomic confirmed-interaction RPC.

create extension if not exists "pgcrypto";

-- Helper trigger function to keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  preferred_language text not null default 'en-IN',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, preferred_language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'preferred_language', 'en-IN')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Relationships
create table if not exists public.relationships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  relationship_type text not null check (char_length(trim(relationship_type)) between 1 and 60),
  phone_number text not null check (char_length(trim(phone_number)) between 4 and 32),
  preferred_language text not null default 'te-IN',
  last_contacted_at timestamptz null,
  notes text not null default '',
  contact_frequency_days integer not null default 7 check (contact_frequency_days between 1 and 365),
  reminders_enabled boolean not null default true,
  contact_status text not null default 'active' check (contact_status in ('active', 'paused', 'do_not_contact')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_relationships_user_id on public.relationships(user_id);
create index if not exists idx_relationships_user_status on public.relationships(user_id, contact_status);

alter table public.relationships enable row level security;
alter table public.relationships force row level security;

create policy "relationships_select_own"
  on public.relationships for select
  using (auth.uid() = user_id);

create policy "relationships_insert_own"
  on public.relationships for insert
  with check (auth.uid() = user_id);

create policy "relationships_update_own"
  on public.relationships for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "relationships_delete_own"
  on public.relationships for delete
  using (auth.uid() = user_id);

create trigger trg_relationships_updated_at
  before update on public.relationships
  for each row execute function public.set_updated_at();

-- 3. Interactions (confirmed calls/conversations only)
create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid not null references public.relationships(id) on delete cascade,
  interaction_type text not null default 'call' check (interaction_type in ('call', 'voice_note', 'message', 'in_person')),
  notes text not null default '',
  occurred_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_interactions_user_rel on public.interactions(user_id, relationship_id, occurred_at desc);

alter table public.interactions enable row level security;
alter table public.interactions force row level security;

create policy "interactions_select_own"
  on public.interactions for select
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "interactions_insert_own"
  on public.interactions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

create policy "interactions_update_own"
  on public.interactions for update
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

create policy "interactions_delete_own"
  on public.interactions for delete
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.relationships r
      where r.id = relationship_id and r.user_id = auth.uid()
    )
  );

-- 4. Atomic RPC to confirm a completed interaction and update last_contacted_at together.
-- Runs as SECURITY INVOKER so auth.uid() and RLS policies are strictly enforced.
create or replace function public.log_confirmed_interaction(
  p_relationship_id uuid,
  p_interaction_type text default 'call',
  p_notes text default '',
  p_occurred_at timestamptz default timezone('utc', now())
)
returns public.interactions
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.interactions;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.relationships r
    where r.id = p_relationship_id and r.user_id = v_uid
  ) then
    raise exception 'Relationship not found or access denied' using errcode = '42501';
  end if;

  insert into public.interactions (user_id, relationship_id, interaction_type, notes, occurred_at)
  values (v_uid, p_relationship_id, p_interaction_type, coalesce(p_notes, ''), coalesce(p_occurred_at, timezone('utc', now())))
  returning * into v_row;

  update public.relationships
  set last_contacted_at = greatest(coalesce(last_contacted_at, v_row.occurred_at), v_row.occurred_at)
  where id = p_relationship_id and user_id = v_uid;

  return v_row;
end;
$$;
