# Commit — Design Spec

Date: 2026-07-28

## Overview

Commit is a gym-accountability web app. It uses geofenced check-ins (similar
to iClicker's location-based class check-in) combined with a financial stake
to keep the user honest. The user commits to a check-in target over a
calendar window (e.g. 15 check-ins in 30 days) and puts money behind it: the
stake is only ever charged if the target becomes unreachable, and never
charged on success.

v1 is the web app (mobile-first, used primarily on a phone browser). A
native app may follow later but is out of scope here.

## Goals (v1)

- Multi-user (signup/login) from day one.
- User defines a geofenced "zone" (e.g. their gym) by dropping a pin on a
  map and setting a radius.
- User starts a "cycle": a zone, a stake amount, a duration (days), and a
  target number of check-ins.
- Check-in is a manual tap, validated server-side against the zone via a
  single GPS read (no dwell-time requirement).
- Each calendar day counts at most once toward the target, regardless of
  how many times the user checks in that day.
- Dashboard shows current cycle progress, days remaining, a calendar view
  of check-ins, and stake amount at risk.
- History view of past cycles and their outcomes.
- Real money is on the line via Stripe, using a charge-on-confirmed-failure
  model (see Payment Mechanics) rather than upfront charge/refund.

## Non-Goals (v1)

- No charity/anti-charity payout options — forfeited stakes are kept as app
  revenue.
- No dynamic/partial stake loss based on how close the user got — full
  stake is charged on failure, all-or-nothing. Explicitly deferred to a
  future version.
- No dwell-time requirement for check-ins (single GPS read at tap time is
  sufficient).
- No mid-cycle zone editing — a cycle's zone is locked once the cycle
  starts.
- No native mobile app.

## Architecture

```
┌─────────────────────────────────────────┐
│         Next.js App (Vercel)             │
│  ┌───────────────┐   ┌────────────────┐ │
│  │  Pages/UI      │   │  API Routes     │ │
│  │  (React, TS)   │   │  (server logic) │ │
│  └───────┬────────┘   └────────┬────────┘ │
└──────────┼─────────────────────┼──────────┘
           │                     │
           ▼                     ▼
   ┌───────────────┐   ┌──────────────────┐
   │   Supabase     │   │      Stripe       │
   │ Postgres + Auth│   │ SetupIntent, one- │
   │  (RLS per user)│   │ time off-session  │
   │                │   │ charge on failure │
   └───────────────┘   └──────────────────┘
```

- **Client** (phone browser): renders dashboard, map picker, check-in
  button. Reads GPS via the browser Geolocation API and sends raw
  coordinates to the server — never trusts itself to decide if it's "in
  the zone."
- **Server** (Next.js API routes): sole authority for validating a
  check-in; computes distance from the zone server-side and writes the
  check-in row. Also runs the daily cycle-resolution logic.
- **Supabase**: stores users (via Supabase Auth), zones, cycles,
  check-ins. Row-Level Security ensures a user can only read/write their
  own data.
- **Stripe**: a SetupIntent saves the user's card at cycle start (no
  charge, no hold). A one-time off-session charge fires only if/when the
  cycle's target becomes mathematically unreachable.

### Stack choice

Next.js (TypeScript) + Supabase (Postgres + Auth) + Stripe + Vercel
hosting. Chosen over SvelteKit+Supabase (smaller ecosystem, less common
for agent-driven builds) and Django+Postgres (two-language split for an
interactive map/geolocation-heavy frontend) for being the fastest path to
a solo-maintainable MVP with a single language end-to-end.

## Data Model

- **users** — Supabase Auth's built-in table; no custom table needed
  beyond it.
- **zones** — `id, user_id, name, lat, lng, radius_meters, created_at`.
  A user may have multiple saved zones; each cycle references one.
- **cycles** — `id, user_id, zone_id, stake_cents, start_date, end_date,
  target_checkins, status (active | succeeded | failed |
  failed_payment_pending), stripe_setup_intent_id,
  stripe_payment_method_id, created_at`.
- **checkins** — `id, cycle_id, checked_in_at, lat, lng, day (date)`,
  with a `unique(cycle_id, day)` constraint enforcing max-one-per-day at
  the database level.

## Core Screens

- **Sign up / Log in** — Supabase Auth UI (email/password for v1).
- **Set up a zone** — map (Leaflet) with address search or drop-pin, plus
  a radius slider.
- **Start a cycle** — pick a zone, stake amount, duration, target
  check-in count; requires a saved card (SetupIntent) before creation is
  allowed.
- **Dashboard** — active cycle progress (X/Y check-ins), days remaining,
  calendar grid of check-ins, stake amount at risk, big "Check In"
  button (disabled if no active cycle or already checked in today).
- **History** — list of past cycles with outcome (succeeded/failed) and
  what happened to the stake.

## Check-in Flow

1. Client taps "Check In"; browser requests GPS coordinates (and reports
   accuracy radius).
2. Client sends coordinates to a server API route.
3. Server computes distance from the active cycle's zone (Haversine
   formula), confirms it's within `radius_meters`, confirms no check-in
   already exists for today's date on this cycle, inserts the row.
4. Server returns success, or a specific failure reason (out of zone with
   distance shown, already checked in today, GPS accuracy too coarse).

## Payment Mechanics

Charging upfront and refunding on success was considered and rejected:
Stripe authorization holds expire (typically within 7 days, well short of
a 30-day cycle), and charging upfront undermines the psychological stakes
— the money already feels "lost" the moment it's taken, defeating the
purpose of the accountability mechanism.

Instead:

1. **At cycle start:** a Stripe SetupIntent saves the user's card on
   file. No charge, no hold.
2. **Daily (and on every check-in):** the server evaluates whether the
   target is still mathematically reachable:
   `remaining_days_in_cycle >= target_checkins - current_checkins`.
3. **The moment it becomes unreachable,** the cycle is immediately marked
   `failed` and the saved payment method is charged once, off-session,
   for the full stake — without waiting for `end_date`.
4. **If the target is reached before failure is locked in,** the cycle
   is immediately marked `succeeded` and closed. The user may start a new
   cycle right away. The card is never charged.

A future version may explore partial/dynamic stake loss (e.g. losing less
if the user was close to the target) — explicitly out of scope for v1.

## Error Handling & Edge Cases

- **Geolocation denied/unavailable:** clear in-app messaging to enable
  location access; check-in disabled until granted.
- **Low GPS accuracy:** if the browser-reported accuracy radius exceeds
  the zone's radius, warn the user their location reading may be too
  imprecise rather than silently failing the check-in.
- **Card charge fails on confirmed failure:** cycle is marked
  `failed_payment_pending`; user is notified and prompted to update
  their card; not silently dropped.
- **No saved card when starting a cycle:** cycle creation is blocked
  until a card is saved via SetupIntent.
- **Daily job failure (missed cron run):** resolution logic is
  idempotent and always computed from `today` vs. `end_date`/`target`,
  not from "time since last run," so a missed run self-corrects on the
  next run with no cumulative drift.
- **Duplicate check-in same day:** rejected by the DB's
  `unique(cycle_id, day)` constraint; API returns a friendly
  "already checked in today" rather than a hard error.
- **Zone editing mid-cycle:** not supported in v1; a cycle's `zone_id` is
  immutable once the cycle starts.

## Testing

- **Unit tests:** Haversine distance/zone-validation math, the
  "mathematically unreachable" failure-detection logic, and the
  unique-per-day constraint behavior.
- **Integration tests:** check-in API route (valid location, invalid
  location, duplicate same-day), cycle-resolution logic against seeded
  cycles in various states (on track, unreachable, succeeded).
- **Manual/E2E:** Stripe test-mode cards for the SetupIntent + off-session
  charge flow; geolocation mocked in browser dev tools to simulate
  in-zone/out-of-zone check-ins.

## Open Questions / Future Versions

- Dynamic/partial stake loss based on proximity to the target (v2).
- Charity/anti-charity payout destinations for forfeited stakes (v2+).
- Native mobile app.
- Mid-cycle zone editing.
