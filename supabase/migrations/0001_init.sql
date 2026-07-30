-- supabase/migrations/0001_init.sql

create table zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  radius_meters integer not null check (radius_meters > 0),
  created_at timestamptz not null default now()
);

create table cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  zone_id uuid not null references zones(id),
  stake_cents integer not null check (stake_cents > 0),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  target_checkins integer not null check (target_checkins > 0),
  status text not null default 'active'
    check (status in ('active', 'succeeded', 'failed', 'failed_payment_pending')),
  stripe_setup_intent_id text,
  stripe_payment_method_id text,
  created_at timestamptz not null default now()
);

create table checkins (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references cycles(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  lat double precision not null,
  lng double precision not null,
  day date not null,
  unique (cycle_id, day)
);

alter table zones enable row level security;
alter table cycles enable row level security;
alter table checkins enable row level security;

create policy "Users manage their own zones"
  on zones for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own cycles"
  on cycles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage checkins on their own cycles"
  on checkins for all
  using (
    exists (
      select 1 from cycles
      where cycles.id = checkins.cycle_id
      and cycles.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from cycles
      where cycles.id = checkins.cycle_id
      and cycles.user_id = auth.uid()
    )
  );
