-- supabase/migrations/0002_lock_down_rls.sql
--
-- Locks down the permissive `for all` RLS policies from 0001, adds the
-- one-active-cycle-per-user constraint, and adds the per-cycle timezone
-- used for calendar-day computation.
--
-- Security model after this migration:
--   * zones    — users may SELECT and INSERT their own rows. No UPDATE and no
--                DELETE from the client, which is what makes a cycle's zone
--                (and therefore its geofence) immutable once the cycle starts.
--   * cycles   — users may SELECT their own rows only. Every INSERT/UPDATE/
--                DELETE goes through server-side code using the service-role
--                client, after a route-level auth check.
--   * checkins — users may SELECT check-ins belonging to their own cycles only.
--                All writes go through the service-role client after the server
--                has validated GPS position, calendar day, and cycle window.
--
-- The service-role key bypasses RLS entirely, so no policies are needed for it.

-- ---------------------------------------------------------------------------
-- 1. Replace the permissive "for all" policies
-- ---------------------------------------------------------------------------

drop policy if exists "Users manage their own zones" on zones;
drop policy if exists "Users manage their own cycles" on cycles;
drop policy if exists "Users manage checkins on their own cycles" on checkins;

create policy "Users read their own zones"
  on zones for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users create their own zones"
  on zones for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users read their own cycles"
  on cycles for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users read checkins on their own cycles"
  on checkins for select
  to authenticated
  using (
    exists (
      select 1 from cycles
      where cycles.id = checkins.cycle_id
      and cycles.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 2. At most one active cycle per user
-- ---------------------------------------------------------------------------

create unique index if not exists cycles_one_active_per_user
  on cycles (user_id)
  where status = 'active';

-- ---------------------------------------------------------------------------
-- 3. Per-cycle IANA timezone, used to derive the calendar day for check-ins
--    and for cycle resolution. Existing rows keep the previous UTC behaviour.
-- ---------------------------------------------------------------------------

alter table cycles
  add column if not exists timezone text not null default 'UTC';
