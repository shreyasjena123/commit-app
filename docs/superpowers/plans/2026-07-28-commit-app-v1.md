# Commit App v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the v1 web app for Commit — a gym-accountability tool where users define a geofenced zone, commit to a check-in target over a calendar window, and put a financial stake behind it (charged only if the target becomes mathematically unreachable, never on success).

**Architecture:** Next.js (App Router, TypeScript) single codebase for UI + API routes, deployed to Vercel. Supabase provides Postgres + Auth with Row-Level Security. Stripe SetupIntent saves a card at cycle start; a one-time off-session charge fires only when a cycle's target becomes unreachable. Business logic (distance math, reachability checks) lives in plain, dependency-injected TypeScript functions so it's unit-testable without hitting real services.

**Tech Stack:** Next.js 15 (TypeScript, App Router), Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Stripe (`stripe`, `@stripe/stripe-js`, `@stripe/react-stripe-js`), Leaflet (`leaflet`, `react-leaflet`), Vitest.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-28-commit-app-design.md` — every task's requirements implicitly include this document.
- No upfront charge and no refund flow — the stake is charged exactly once, only when the target becomes mathematically unreachable (per spec's "Payment Mechanics").
- Max one check-in counted per calendar day per cycle, enforced at the database level via a unique constraint, not just in application code.
- A cycle's `zone_id` is immutable once created — no mid-cycle zone editing in v1.
- No charity/anti-charity payout options and no dynamic/partial stake loss in v1 — full stake or nothing.
- All check-in validation happens server-side; the client's claimed location is never trusted on its own.
- Row-Level Security must be enabled on every user-owned table so a user can only read/write their own rows.

---

## Prerequisites (manual, one-time — not automatable)

Before Task 1, the following accounts/keys must exist. These are external services this plan cannot create on your behalf:

1. **Supabase project** — create at supabase.com, note the Project URL, `anon` public key, and `service_role` secret key.
2. **Stripe account** (test mode is fine for now) — note the test **Secret key** and **Publishable key** from the Stripe dashboard.
3. A `.env.local` file (created in Task 1) will hold these as:
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   STRIPE_SECRET_KEY=
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
   CRON_SECRET=
   ```
   `CRON_SECRET` is any random string you generate (e.g. `openssl rand -hex 32`) — it authenticates calls to the daily cycle-resolution endpoint.

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `vitest.config.ts`
- Create: `.gitignore`
- Create: `.env.local.example`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Test: `tests/sanity.test.ts`

**Interfaces:**
- Produces: a working Next.js + TypeScript + Vitest toolchain that every later task builds on.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "commit",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "^15.0.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "@supabase/ssr": "^0.5.0",
    "@supabase/supabase-js": "^2.45.0",
    "stripe": "^17.0.0",
    "@stripe/stripe-js": "^4.0.0",
    "@stripe/react-stripe-js": "^2.8.0",
    "leaflet": "^1.9.4",
    "react-leaflet": "^4.2.1"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@types/leaflet": "^1.9.12",
    "vitest": "^2.0.0",
    "eslint": "^8.57.0",
    "eslint-config-next": "^15.0.0"
  }
}
```

- [ ] **Step 2: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Write `next.config.ts`**

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

- [ ] **Step 4: Write `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
  },
});
```

- [ ] **Step 5: Write `.gitignore`**

```
node_modules/
.next/
.env.local
```

- [ ] **Step 6: Write `.env.local.example`**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
CRON_SECRET=
```

- [ ] **Step 7: Write `src/app/layout.tsx`**

```tsx
export const metadata = {
  title: "Commit",
  description: "Geofenced accountability, backed by a stake.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 8: Write `src/app/page.tsx`**

```tsx
export default function Home() {
  return <main>Commit</main>;
}
```

- [ ] **Step 9: Write `tests/sanity.test.ts`**

```ts
import { describe, it, expect } from "vitest";

describe("toolchain sanity", () => {
  it("runs a basic assertion", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 10: Install dependencies**

Run: `npm install`
Expected: completes with no errors, creates `node_modules/` and `package-lock.json`.

- [ ] **Step 11: Run the test suite**

Run: `npm test`
Expected: PASS — 1 test passed.

- [ ] **Step 12: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts vitest.config.ts .gitignore .env.local.example src tests
git commit -m "chore: scaffold Next.js + TypeScript + Vitest project"
```

---

### Task 2: Geo Distance Library

**Files:**
- Create: `src/lib/geo.ts`
- Test: `tests/lib/geo.test.ts`

**Interfaces:**
- Produces: `distanceMeters(a: Coordinates, b: Coordinates): number`, `isWithinZone(point: Coordinates, zone: Coordinates & { radiusMeters: number }): boolean`, and the `Coordinates` type — consumed by the check-in API route (Task 10).

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/geo.test.ts
import { describe, it, expect } from "vitest";
import { distanceMeters, isWithinZone } from "@/lib/geo";

describe("distanceMeters", () => {
  it("returns 0 for identical points", () => {
    const p = { lat: 40.7128, lng: -74.006 };
    expect(distanceMeters(p, p)).toBeCloseTo(0, 1);
  });

  it("returns roughly the known distance between two NYC landmarks", () => {
    // Empire State Building to Times Square, ~830m apart.
    const empireState = { lat: 40.748817, lng: -73.985428 };
    const timesSquare = { lat: 40.758, lng: -73.9855 };
    const d = distanceMeters(empireState, timesSquare);
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(950);
  });
});

describe("isWithinZone", () => {
  const zone = { lat: 40.7128, lng: -74.006, radiusMeters: 100 };

  it("returns true when point is at the zone center", () => {
    expect(isWithinZone({ lat: 40.7128, lng: -74.006 }, zone)).toBe(true);
  });

  it("returns false when point is far outside the radius", () => {
    expect(isWithinZone({ lat: 40.758, lng: -73.9855 }, zone)).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/lib/geo.test.ts`
Expected: FAIL — `Cannot find module '@/lib/geo'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/geo.ts
export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

  return EARTH_RADIUS_METERS * c;
}

export function isWithinZone(
  point: Coordinates,
  zone: Coordinates & { radiusMeters: number }
): boolean {
  return distanceMeters(point, zone) <= zone.radiusMeters;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/lib/geo.test.ts`
Expected: PASS — 4 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/geo.ts tests/lib/geo.test.ts
git commit -m "feat: add geo distance and zone-containment helpers"
```

---

### Task 3: Cycle Status Library

**Files:**
- Create: `src/lib/cycles.ts`
- Test: `tests/lib/cycles.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `CycleState` type, `daysRemaining(endDate: string, today: string): number`, `isTargetMet(cycle: CycleState): boolean`, `isTargetReachable(cycle: CycleState, today: string): boolean`, `resolveCycleStatus(cycle: CycleState, today: string): "active" | "succeeded" | "failed"` — consumed by the check-in API route (Task 10) and the cycle-resolution cron route (Task 11). Dates are `YYYY-MM-DD` strings throughout.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/cycles.test.ts
import { describe, it, expect } from "vitest";
import {
  daysRemaining,
  isTargetMet,
  isTargetReachable,
  resolveCycleStatus,
  type CycleState,
} from "@/lib/cycles";

describe("daysRemaining", () => {
  it("counts today as a remaining day", () => {
    expect(daysRemaining("2026-08-10", "2026-08-10")).toBe(1);
  });

  it("counts inclusively across a range", () => {
    expect(daysRemaining("2026-08-10", "2026-08-01")).toBe(10);
  });

  it("returns 0 once the end date has passed", () => {
    expect(daysRemaining("2026-08-01", "2026-08-10")).toBe(0);
  });
});

describe("isTargetMet", () => {
  it("is true when check-ins meet or exceed the target", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 15,
    };
    expect(isTargetMet(cycle)).toBe(true);
  });

  it("is false when check-ins are below target", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 14,
    };
    expect(isTargetMet(cycle)).toBe(false);
  });
});

describe("isTargetReachable", () => {
  it("is true when enough days remain to hit the target", () => {
    // 5 more needed, 5 days left (today counts).
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 10,
    };
    expect(isTargetReachable(cycle, "2026-08-26")).toBe(true);
  });

  it("is false when fewer days remain than check-ins needed", () => {
    // 5 more needed, only 3 days left.
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 10,
    };
    expect(isTargetReachable(cycle, "2026-08-28")).toBe(false);
  });

  it("is true when the target is already met", () => {
    const cycle: CycleState = {
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      currentCheckins: 15,
    };
    expect(isTargetReachable(cycle, "2026-08-30")).toBe(true);
  });
});

describe("resolveCycleStatus", () => {
  const base: CycleState = {
    startDate: "2026-08-01",
    endDate: "2026-08-30",
    targetCheckins: 15,
    currentCheckins: 0,
  };

  it("is succeeded when target is met", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 15 }, "2026-08-15")
    ).toBe("succeeded");
  });

  it("is failed when target is unreachable", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 10 }, "2026-08-28")
    ).toBe("failed");
  });

  it("is active when target is not yet met but still reachable", () => {
    expect(
      resolveCycleStatus({ ...base, currentCheckins: 5 }, "2026-08-10")
    ).toBe("active");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/lib/cycles.test.ts`
Expected: FAIL — `Cannot find module '@/lib/cycles'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/cycles.ts
export interface CycleState {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetCheckins: number;
  currentCheckins: number;
}

export type CycleResolution = "active" | "succeeded" | "failed";

function parseUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function daysRemaining(endDate: string, today: string): number {
  const end = parseUtcDate(endDate);
  const now = parseUtcDate(today);
  const diffDays = Math.floor(
    (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(0, diffDays + 1);
}

export function isTargetMet(cycle: CycleState): boolean {
  return cycle.currentCheckins >= cycle.targetCheckins;
}

export function isTargetReachable(cycle: CycleState, today: string): boolean {
  if (isTargetMet(cycle)) return true;
  const needed = cycle.targetCheckins - cycle.currentCheckins;
  const remaining = daysRemaining(cycle.endDate, today);
  return remaining >= needed;
}

export function resolveCycleStatus(
  cycle: CycleState,
  today: string
): CycleResolution {
  if (isTargetMet(cycle)) return "succeeded";
  if (!isTargetReachable(cycle, today)) return "failed";
  return "active";
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/lib/cycles.test.ts`
Expected: PASS — 9 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/cycles.ts tests/lib/cycles.test.ts
git commit -m "feat: add cycle status resolution logic"
```

---

### Task 4: Supabase Schema & Row-Level Security

**Files:**
- Create: `supabase/migrations/0001_init.sql`
- Create: `src/types/db.ts`

**Interfaces:**
- Produces: the `zones`, `cycles`, `checkins` tables and their TypeScript row types (`ZoneRow`, `CycleRow`, `CheckinRow`) — consumed by every task from Task 6 onward.

- [ ] **Step 1: Write the migration**

```sql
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
```

- [ ] **Step 2: Apply the migration**

Run: `npx supabase link --project-ref <your-project-ref>` (one-time, requires the Supabase CLI and the project ref from your Supabase dashboard URL)
Run: `npx supabase db push`
Expected: CLI reports the migration applied with no errors.

- [ ] **Step 3: Verify manually**

In the Supabase dashboard's SQL editor, run:

```sql
select table_name from information_schema.tables
where table_schema = 'public';
```

Expected: `zones`, `cycles`, `checkins` are listed.

- [ ] **Step 4: Write the TypeScript row types**

```ts
// src/types/db.ts
export interface ZoneRow {
  id: string;
  user_id: string;
  name: string;
  lat: number;
  lng: number;
  radius_meters: number;
  created_at: string;
}

export type CycleStatus = "active" | "succeeded" | "failed" | "failed_payment_pending";

export interface CycleRow {
  id: string;
  user_id: string;
  zone_id: string;
  stake_cents: number;
  start_date: string;
  end_date: string;
  target_checkins: number;
  status: CycleStatus;
  stripe_setup_intent_id: string | null;
  stripe_payment_method_id: string | null;
  created_at: string;
}

export interface CheckinRow {
  id: string;
  cycle_id: string;
  checked_in_at: string;
  lat: number;
  lng: number;
  day: string;
}
```

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0001_init.sql src/types/db.ts
git commit -m "feat: add Supabase schema for zones, cycles, checkins with RLS"
```

---

### Task 5: Supabase Client Wrappers

**Files:**
- Create: `src/lib/supabase/browser.ts`
- Create: `src/lib/supabase/server.ts`
- Create: `src/lib/supabase/admin.ts`

**Interfaces:**
- Consumes: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` env vars (Prerequisites section).
- Produces: `createBrowserSupabaseClient()`, `createServerSupabaseClient()` (reads/writes the session cookie in Server Components/Route Handlers), `createAdminSupabaseClient()` (service-role, bypasses RLS — used only by the cron resolution route in Task 11) — consumed by Tasks 6, 7, 8, 9, 10, 11.

- [ ] **Step 1: Write the browser client**

```ts
// src/lib/supabase/browser.ts
import { createBrowserClient } from "@supabase/ssr";

export function createBrowserSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

- [ ] **Step 2: Write the server client**

```ts
// src/lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );
}
```

- [ ] **Step 3: Write the admin client**

```ts
// src/lib/supabase/admin.ts
import { createClient } from "@supabase/supabase-js";

export function createAdminSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
```

- [ ] **Step 4: Install the SSR package explicitly and verify the build compiles**

Run: `npm install`
Run: `npx tsc --noEmit`
Expected: no type errors (env vars are asserted non-null with `!`, which is acceptable here since the app cannot function without them).

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase
git commit -m "feat: add Supabase browser, server, and admin client wrappers"
```

---

### Task 6: Auth — Signup & Login

**Files:**
- Create: `src/app/signup/page.tsx`
- Create: `src/app/login/page.tsx`
- Create: `src/app/auth/callback/route.ts`

**Interfaces:**
- Consumes: `createBrowserSupabaseClient` (Task 5).
- Produces: working signup/login pages that leave the user with a valid Supabase session cookie — consumed by every authenticated page from Task 7 onward, which will read the session via `createServerSupabaseClient`.

- [ ] **Step 1: Write the signup page**

```tsx
// src/app/signup/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createBrowserSupabaseClient();
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main>
      <h1>Sign up</h1>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          minLength={6}
          required
        />
        <button type="submit">Sign up</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
```

- [ ] **Step 2: Write the login page**

```tsx
// src/app/login/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createBrowserSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main>
      <h1>Log in</h1>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
        />
        <button type="submit">Log in</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
```

- [ ] **Step 3: Write the auth callback route (required for email confirmation links)**

```ts
// src/app/auth/callback/route.ts
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
```

- [ ] **Step 4: Manual verification**

Run: `npm run dev`
In a browser, visit `/signup`, create an account with a test email/password, confirm you land on `/dashboard` (a 404 is expected at this point — that page doesn't exist until Task 12; a 404 with the right URL confirms the redirect worked). Then visit `/login` and confirm signing in with the same credentials also redirects to `/dashboard`.

- [ ] **Step 5: Commit**

```bash
git add src/app/signup src/app/login src/app/auth
git commit -m "feat: add signup and login pages with Supabase auth"
```

---

### Task 7: Zone Creation

**Files:**
- Create: `src/lib/zones.ts`
- Create: `src/app/api/zones/route.ts`
- Create: `src/app/zones/new/page.tsx`
- Create: `src/components/ZonePicker.tsx`
- Test: `tests/lib/zones.test.ts`

**Interfaces:**
- Consumes: `ZoneRow` (Task 4), a Supabase client shaped as `{ from, auth }` (matches both browser and server clients from Task 5).
- Produces: `createZone(supabase, params): Promise<ZoneRow>` — consumed by Task 9 (cycle creation needs an existing zone to reference).

- [ ] **Step 1: Write the failing test for the zone-creation logic**

```ts
// tests/lib/zones.test.ts
import { describe, it, expect, vi } from "vitest";
import { createZone } from "@/lib/zones";

function fakeSupabase(insertResult: unknown) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: insertResult, error: null }),
        }),
      }),
    }),
  };
}

describe("createZone", () => {
  it("inserts a zone row scoped to the given user", async () => {
    const zoneRow = {
      id: "zone-1",
      user_id: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radius_meters: 100,
      created_at: "2026-07-28T00:00:00Z",
    };
    const supabase = fakeSupabase(zoneRow);

    const result = await createZone(supabase as never, {
      userId: "user-1",
      name: "Main Street Gym",
      lat: 40.7128,
      lng: -74.006,
      radiusMeters: 100,
    });

    expect(supabase.from).toHaveBeenCalledWith("zones");
    expect(result).toEqual(zoneRow);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/zones.test.ts`
Expected: FAIL — `Cannot find module '@/lib/zones'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/zones.ts
import type { ZoneRow } from "@/types/db";

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => Promise<{ data: ZoneRow | null; error: { message: string } | null }>;
      };
    };
  };
}

export interface CreateZoneParams {
  userId: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export async function createZone(
  supabase: SupabaseLike,
  params: CreateZoneParams
): Promise<ZoneRow> {
  const { data, error } = await supabase
    .from("zones")
    .insert({
      user_id: params.userId,
      name: params.name,
      lat: params.lat,
      lng: params.lng,
      radius_meters: params.radiusMeters,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create zone");
  }
  return data;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/lib/zones.test.ts`
Expected: PASS — 1 test passed.

- [ ] **Step 5: Write the API route**

```ts
// src/app/api/zones/route.ts
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createZone } from "@/lib/zones";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { name, lat, lng, radiusMeters } = body;

  if (
    typeof name !== "string" ||
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    typeof radiusMeters !== "number" ||
    radiusMeters <= 0
  ) {
    return NextResponse.json({ error: "Invalid zone parameters" }, { status: 400 });
  }

  const zone = await createZone(supabase, { userId: user.id, name, lat, lng, radiusMeters });
  return NextResponse.json({ zone }, { status: 201 });
}
```

- [ ] **Step 6: Write the zone picker component**

```tsx
// src/components/ZonePicker.tsx
"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";

interface ZonePickerProps {
  onChange: (point: { lat: number; lng: number }) => void;
  radiusMeters: number;
}

function ClickCapture({ onClick }: { onClick: (point: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      onClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function ZonePicker({ onChange, radiusMeters }: ZonePickerProps) {
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);

  function handleClick(p: { lat: number; lng: number }) {
    setPoint(p);
    onChange(p);
  }

  return (
    <MapContainer center={[40.7128, -74.006]} zoom={15} style={{ height: 400 }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ClickCapture onClick={handleClick} />
      {point && (
        <>
          <Marker position={[point.lat, point.lng]} />
          <Circle center={[point.lat, point.lng]} radius={radiusMeters} />
        </>
      )}
    </MapContainer>
  );
}
```

- [ ] **Step 7: Write the "new zone" page**

```tsx
// src/app/zones/new/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const ZonePicker = dynamic(() => import("@/components/ZonePicker"), { ssr: false });

export default function NewZonePage() {
  const [name, setName] = useState("");
  const [radiusMeters, setRadiusMeters] = useState(100);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!point) {
      setError("Click the map to drop a pin for your zone.");
      return;
    }
    const res = await fetch("/api/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, lat: point.lat, lng: point.lng, radiusMeters }),
    });
    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Failed to create zone");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main>
      <h1>Set up a zone</h1>
      <form onSubmit={handleSubmit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Zone name (e.g. Main Street Gym)"
          required
        />
        <label>
          Radius (meters)
          <input
            type="number"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(Number(e.target.value))}
            min={10}
          />
        </label>
        <ZonePicker onChange={setPoint} radiusMeters={radiusMeters} />
        <button type="submit">Save zone</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
```

- [ ] **Step 8: Manual verification**

Run: `npm run dev`, log in, visit `/zones/new`, click the map, submit the form, and confirm a row appears in the `zones` table in the Supabase dashboard with the correct `user_id`.

- [ ] **Step 9: Commit**

```bash
git add src/lib/zones.ts tests/lib/zones.test.ts src/app/api/zones src/app/zones src/components/ZonePicker.tsx
git commit -m "feat: add zone creation API, map picker, and new-zone page"
```

---

### Task 8: Stripe Card Setup

**Files:**
- Create: `src/lib/stripe.ts`
- Create: `src/app/api/stripe/setup-intent/route.ts`
- Create: `src/components/CardSetupForm.tsx`
- Test: `tests/lib/stripe.test.ts`

**Interfaces:**
- Consumes: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` env vars.
- Produces: `getStripeClient(): Stripe`, a `POST /api/stripe/setup-intent` route returning `{ clientSecret: string }` — consumed by Task 9 (cycle creation requires a saved card first).

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/stripe.test.ts
import { describe, it, expect } from "vitest";
import { getStripeClient } from "@/lib/stripe";

describe("getStripeClient", () => {
  it("returns a Stripe client instance", () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_fake";
    const stripe = getStripeClient();
    expect(stripe).toBeDefined();
    expect(typeof stripe.setupIntents.create).toBe("function");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/stripe.test.ts`
Expected: FAIL — `Cannot find module '@/lib/stripe'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/stripe.ts
import Stripe from "stripe";

let client: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!client) {
    client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2024-06-20",
    });
  }
  return client;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/lib/stripe.test.ts`
Expected: PASS — 1 test passed.

- [ ] **Step 5: Write the SetupIntent API route**

```ts
// src/app/api/stripe/setup-intent/route.ts
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getStripeClient } from "@/lib/stripe";

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stripe = getStripeClient();
  const setupIntent = await stripe.setupIntents.create({
    usage: "off_session",
    metadata: { user_id: user.id },
  });

  return NextResponse.json({
    clientSecret: setupIntent.client_secret,
    setupIntentId: setupIntent.id,
  });
}
```

- [ ] **Step 6: Write the card setup form component**

```tsx
// src/components/CardSetupForm.tsx
"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

function InnerForm({
  onSaved,
}: {
  onSaved: (paymentMethodId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const { error, setupIntent } = await stripe.confirmSetup({
      elements,
      redirect: "if_required",
    });

    setSubmitting(false);

    if (error) {
      setError(error.message ?? "Failed to save card");
      return;
    }
    if (setupIntent?.payment_method) {
      onSaved(setupIntent.payment_method as string);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement />
      <button type="submit" disabled={!stripe || submitting}>
        {submitting ? "Saving..." : "Save card"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function CardSetupForm({
  clientSecret,
  onSaved,
}: {
  clientSecret: string;
  onSaved: (paymentMethodId: string) => void;
}) {
  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <InnerForm onSaved={onSaved} />
    </Elements>
  );
}
```

- [ ] **Step 7: Manual verification**

Run: `npm run dev`. From a page that calls `POST /api/stripe/setup-intent` and renders `<CardSetupForm>` with the returned `clientSecret` (this wiring happens in Task 9's cycle creation page), use Stripe's test card `4242 4242 4242 4242` with any future expiry/CVC, and confirm the Stripe dashboard's test-mode "Payment methods" shows a newly saved card.

- [ ] **Step 8: Commit**

```bash
git add src/lib/stripe.ts tests/lib/stripe.test.ts src/app/api/stripe/setup-intent src/components/CardSetupForm.tsx
git commit -m "feat: add Stripe SetupIntent route and card setup form"
```

---

### Task 9: Cycle Creation

**Files:**
- Create: `src/lib/cycles-repo.ts`
- Create: `src/app/api/cycles/route.ts`
- Create: `src/app/cycles/new/page.tsx`
- Test: `tests/lib/cycles-repo.test.ts`

**Interfaces:**
- Consumes: `CycleRow` (Task 4), `getStripeClient` (Task 8), a Supabase client.
- Produces: `createCycle(supabase, params): Promise<CycleRow>` (rejects if no `stripePaymentMethodId` provided) — consumed by Task 12 (dashboard reads the active cycle).

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/cycles-repo.test.ts
import { describe, it, expect, vi } from "vitest";
import { createCycle } from "@/lib/cycles-repo";

function fakeSupabase(insertResult: unknown) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: insertResult, error: null }),
        }),
      }),
    }),
  };
}

describe("createCycle", () => {
  it("inserts a cycle row with the given payment method attached", async () => {
    const cycleRow = {
      id: "cycle-1",
      user_id: "user-1",
      zone_id: "zone-1",
      stake_cents: 5000,
      start_date: "2026-08-01",
      end_date: "2026-08-30",
      target_checkins: 15,
      status: "active",
      stripe_setup_intent_id: "seti_1",
      stripe_payment_method_id: "pm_1",
      created_at: "2026-08-01T00:00:00Z",
    };
    const supabase = fakeSupabase(cycleRow);

    const result = await createCycle(supabase as never, {
      userId: "user-1",
      zoneId: "zone-1",
      stakeCents: 5000,
      startDate: "2026-08-01",
      endDate: "2026-08-30",
      targetCheckins: 15,
      stripeSetupIntentId: "seti_1",
      stripePaymentMethodId: "pm_1",
    });

    expect(supabase.from).toHaveBeenCalledWith("cycles");
    expect(result.status).toBe("active");
  });

  it("throws if no payment method is provided", async () => {
    const supabase = fakeSupabase(null);
    await expect(
      createCycle(supabase as never, {
        userId: "user-1",
        zoneId: "zone-1",
        stakeCents: 5000,
        startDate: "2026-08-01",
        endDate: "2026-08-30",
        targetCheckins: 15,
        stripeSetupIntentId: "seti_1",
        stripePaymentMethodId: "",
      })
    ).rejects.toThrow("A saved card is required to start a cycle");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/lib/cycles-repo.test.ts`
Expected: FAIL — `Cannot find module '@/lib/cycles-repo'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/cycles-repo.ts
import type { CycleRow } from "@/types/db";

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => Promise<{ data: CycleRow | null; error: { message: string } | null }>;
      };
    };
  };
}

export interface CreateCycleParams {
  userId: string;
  zoneId: string;
  stakeCents: number;
  startDate: string;
  endDate: string;
  targetCheckins: number;
  stripeSetupIntentId: string;
  stripePaymentMethodId: string;
}

export async function createCycle(
  supabase: SupabaseLike,
  params: CreateCycleParams
): Promise<CycleRow> {
  if (!params.stripePaymentMethodId) {
    throw new Error("A saved card is required to start a cycle");
  }

  const { data, error } = await supabase
    .from("cycles")
    .insert({
      user_id: params.userId,
      zone_id: params.zoneId,
      stake_cents: params.stakeCents,
      start_date: params.startDate,
      end_date: params.endDate,
      target_checkins: params.targetCheckins,
      status: "active",
      stripe_setup_intent_id: params.stripeSetupIntentId,
      stripe_payment_method_id: params.stripePaymentMethodId,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create cycle");
  }
  return data;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/lib/cycles-repo.test.ts`
Expected: PASS — 2 tests passed.

- [ ] **Step 5: Write the API route**

```ts
// src/app/api/cycles/route.ts
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createCycle } from "@/lib/cycles-repo";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const {
    zoneId,
    stakeCents,
    startDate,
    endDate,
    targetCheckins,
    stripeSetupIntentId,
    stripePaymentMethodId,
  } = body;

  try {
    const cycle = await createCycle(supabase, {
      userId: user.id,
      zoneId,
      stakeCents,
      startDate,
      endDate,
      targetCheckins,
      stripeSetupIntentId,
      stripePaymentMethodId,
    });
    return NextResponse.json({ cycle }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create cycle";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
```

- [ ] **Step 6: Write the "new cycle" page**

```tsx
// src/app/cycles/new/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import CardSetupForm from "@/components/CardSetupForm";

export default function NewCyclePage() {
  const [zoneId, setZoneId] = useState("");
  const [stakeDollars, setStakeDollars] = useState(50);
  const [days, setDays] = useState(30);
  const [targetCheckins, setTargetCheckins] = useState(15);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [setupIntentId, setSetupIntentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/stripe/setup-intent", { method: "POST" })
      .then((res) => res.json())
      .then((body) => {
        setClientSecret(body.clientSecret);
        setSetupIntentId(body.setupIntentId);
      });
  }, []);

  async function handleCardSaved(paymentMethodId: string) {
    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + days - 1);

    const res = await fetch("/api/cycles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        stakeCents: Math.round(stakeDollars * 100),
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
        targetCheckins,
        stripeSetupIntentId: setupIntentId,
        stripePaymentMethodId: paymentMethodId,
      }),
    });

    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Failed to create cycle");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <main>
      <h1>Start a commitment</h1>
      <label>
        Zone ID
        <input value={zoneId} onChange={(e) => setZoneId(e.target.value)} required />
      </label>
      <label>
        Stake ($)
        <input
          type="number"
          value={stakeDollars}
          onChange={(e) => setStakeDollars(Number(e.target.value))}
          min={1}
        />
      </label>
      <label>
        Duration (days)
        <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} min={1} />
      </label>
      <label>
        Target check-ins
        <input
          type="number"
          value={targetCheckins}
          onChange={(e) => setTargetCheckins(Number(e.target.value))}
          min={1}
        />
      </label>
      {clientSecret && <CardSetupForm clientSecret={clientSecret} onSaved={handleCardSaved} />}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
```

- [ ] **Step 7: Manual verification**

Run: `npm run dev`, log in, create a zone (Task 7) and note its ID, visit `/cycles/new`, fill in the zone ID and cycle parameters, complete card entry with Stripe's test card, and confirm a row appears in the `cycles` table with `status = 'active'`.

- [ ] **Step 8: Commit**

```bash
git add src/lib/cycles-repo.ts tests/lib/cycles-repo.test.ts src/app/api/cycles src/app/cycles/new
git commit -m "feat: add cycle creation API and new-cycle page"
```

---

### Task 10: Check-In Flow

**Files:**
- Create: `src/lib/checkins.ts`
- Create: `src/app/api/checkins/route.ts`
- Create: `src/components/CheckInButton.tsx`
- Test: `tests/lib/checkins.test.ts`

**Interfaces:**
- Consumes: `isWithinZone` (Task 2), `CheckinRow` (Task 4).
- Produces: `recordCheckIn(supabase, params): Promise<{ ok: true; checkin: CheckinRow } | { ok: false; reason: "out_of_zone" | "already_checked_in" | "db_error"; distanceMeters?: number }>` — consumed by Task 11's reachability recomputation trigger and Task 12's dashboard.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/checkins.test.ts
import { describe, it, expect, vi } from "vitest";
import { recordCheckIn } from "@/lib/checkins";

function fakeSupabase({
  insertData,
  insertError,
}: {
  insertData: unknown;
  insertError: { code?: string; message: string } | null;
}) {
  return {
    from: vi.fn().mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: insertData, error: insertError }),
        }),
      }),
    }),
  };
}

const zone = { lat: 40.7128, lng: -74.006, radiusMeters: 100 };

describe("recordCheckIn", () => {
  it("rejects a check-in outside the zone without touching the database", async () => {
    const supabase = fakeSupabase({ insertData: null, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.758, lng: -73.9855 }, // ~830m away
      today: "2026-08-01",
    });

    expect(result).toEqual(
      expect.objectContaining({ ok: false, reason: "out_of_zone" })
    );
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("records a valid check-in inside the zone", async () => {
    const checkinRow = {
      id: "checkin-1",
      cycle_id: "cycle-1",
      checked_in_at: "2026-08-01T12:00:00Z",
      lat: 40.7128,
      lng: -74.006,
      day: "2026-08-01",
    };
    const supabase = fakeSupabase({ insertData: checkinRow, insertError: null });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-01",
    });

    expect(result).toEqual({ ok: true, checkin: checkinRow });
  });

  it("reports already_checked_in on a unique constraint violation", async () => {
    const supabase = fakeSupabase({
      insertData: null,
      insertError: { code: "23505", message: "duplicate key value" },
    });

    const result = await recordCheckIn(supabase as never, {
      cycleId: "cycle-1",
      zone,
      point: { lat: 40.7128, lng: -74.006 },
      today: "2026-08-01",
    });

    expect(result).toEqual({ ok: false, reason: "already_checked_in" });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/lib/checkins.test.ts`
Expected: FAIL — `Cannot find module '@/lib/checkins'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/checkins.ts
import { isWithinZone, type Coordinates } from "@/lib/geo";
import type { CheckinRow } from "@/types/db";

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => Promise<{
          data: CheckinRow | null;
          error: { code?: string; message: string } | null;
        }>;
      };
    };
  };
}

export interface RecordCheckInParams {
  cycleId: string;
  zone: Coordinates & { radiusMeters: number };
  point: Coordinates;
  today: string; // YYYY-MM-DD
}

export type RecordCheckInResult =
  | { ok: true; checkin: CheckinRow }
  | { ok: false; reason: "out_of_zone"; distanceMeters: number }
  | { ok: false; reason: "already_checked_in" }
  | { ok: false; reason: "db_error"; message: string };

const UNIQUE_VIOLATION_CODE = "23505";

export async function recordCheckIn(
  supabase: SupabaseLike,
  params: RecordCheckInParams
): Promise<RecordCheckInResult> {
  if (!isWithinZone(params.point, params.zone)) {
    const { distanceMeters } = await import("@/lib/geo");
    return {
      ok: false,
      reason: "out_of_zone",
      distanceMeters: distanceMeters(params.point, params.zone),
    };
  }

  const { data, error } = await supabase
    .from("checkins")
    .insert({
      cycle_id: params.cycleId,
      lat: params.point.lat,
      lng: params.point.lng,
      day: params.today,
    })
    .select()
    .single();

  if (error) {
    if (error.code === UNIQUE_VIOLATION_CODE) {
      return { ok: false, reason: "already_checked_in" };
    }
    return { ok: false, reason: "db_error", message: error.message };
  }

  return { ok: true, checkin: data! };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/lib/checkins.test.ts`
Expected: PASS — 3 tests passed.

- [ ] **Step 5: Write the API route**

```ts
// src/app/api/checkins/route.ts
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { recordCheckIn } from "@/lib/checkins";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { cycleId, lat, lng, accuracyMeters } = body;

  const { data: cycle } = await supabase
    .from("cycles")
    .select("id, status, zone_id, zones(lat, lng, radius_meters)")
    .eq("id", cycleId)
    .eq("status", "active")
    .single();

  if (!cycle) {
    return NextResponse.json({ error: "No active cycle found" }, { status: 404 });
  }

  const zoneData = (cycle as unknown as {
    zones: { lat: number; lng: number; radius_meters: number };
  }).zones;

  if (typeof accuracyMeters === "number" && accuracyMeters > zoneData.radius_meters) {
    return NextResponse.json(
      {
        error:
          "Your location reading isn't precise enough to confirm you're in the zone. Try again with better GPS signal.",
      },
      { status: 400 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const result = await recordCheckIn(supabase, {
    cycleId,
    zone: { lat: zoneData.lat, lng: zoneData.lng, radiusMeters: zoneData.radius_meters },
    point: { lat, lng },
    today,
  });

  if (!result.ok) {
    const messages: Record<string, string> = {
      out_of_zone: `You're too far from the zone (${Math.round(
        (result as { distanceMeters: number }).distanceMeters
      )}m away).`,
      already_checked_in: "You've already checked in today.",
      db_error: "Something went wrong recording your check-in.",
    };
    return NextResponse.json({ error: messages[result.reason] }, { status: 400 });
  }

  return NextResponse.json({ checkin: result.checkin }, { status: 201 });
}
```

- [ ] **Step 6: Write the check-in button component**

```tsx
// src/components/CheckInButton.tsx
"use client";

import { useState } from "react";

export default function CheckInButton({ cycleId }: { cycleId: string }) {
  const [status, setStatus] = useState<"idle" | "checking" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  function handleClick() {
    if (!navigator.geolocation) {
      setStatus("error");
      setMessage("Your browser doesn't support location access.");
      return;
    }

    setStatus("checking");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const res = await fetch("/api/checkins", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cycleId,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyMeters: position.coords.accuracy,
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(body.error);
          return;
        }
        setStatus("done");
        setMessage("Checked in!");
      },
      () => {
        setStatus("error");
        setMessage("Location access is required to check in. Please enable it and try again.");
      }
    );
  }

  return (
    <div>
      <button onClick={handleClick} disabled={status === "checking" || status === "done"}>
        {status === "checking" ? "Checking in..." : "Check In"}
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
```

- [ ] **Step 7: Manual verification**

Run: `npm run dev`. Using browser dev tools' geolocation override, set the location to inside a saved zone's coordinates, click "Check In," confirm success and a new row in `checkins`. Then set location far outside the zone and confirm the "too far" error message with distance.

- [ ] **Step 8: Commit**

```bash
git add src/lib/checkins.ts tests/lib/checkins.test.ts src/app/api/checkins src/components/CheckInButton.tsx
git commit -m "feat: add server-validated check-in flow"
```

---

### Task 11: Cycle Resolution & Off-Session Charge

**Files:**
- Create: `src/lib/resolve-cycle.ts`
- Create: `src/app/api/cron/resolve-cycles/route.ts`
- Test: `tests/lib/resolve-cycle.test.ts`

**Interfaces:**
- Consumes: `resolveCycleStatus`, `CycleState` (Task 3), `getStripeClient` (Task 8), `CycleRow` (Task 4).
- Produces: `resolveCycle(deps, cycle, today): Promise<CycleStatus>` — the daily cron entrypoint used only by this task's route.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/resolve-cycle.test.ts
import { describe, it, expect, vi } from "vitest";
import { resolveCycle, type ResolveCycleDeps } from "@/lib/resolve-cycle";
import type { CycleRow } from "@/types/db";

function baseCycle(overrides: Partial<CycleRow> = {}): CycleRow {
  return {
    id: "cycle-1",
    user_id: "user-1",
    zone_id: "zone-1",
    stake_cents: 5000,
    start_date: "2026-08-01",
    end_date: "2026-08-30",
    target_checkins: 15,
    status: "active",
    stripe_setup_intent_id: "seti_1",
    stripe_payment_method_id: "pm_1",
    created_at: "2026-08-01T00:00:00Z",
    ...overrides,
  };
}

function fakeDeps(currentCheckins: number): ResolveCycleDeps {
  return {
    countCheckins: vi.fn().mockResolvedValue(currentCheckins),
    updateCycleStatus: vi.fn().mockResolvedValue(undefined),
    chargeStake: vi.fn().mockResolvedValue(undefined),
  };
}

describe("resolveCycle", () => {
  it("marks a cycle succeeded and never charges when target is met", async () => {
    const deps = fakeDeps(15);
    const status = await resolveCycle(deps, baseCycle(), "2026-08-15");

    expect(status).toBe("succeeded");
    expect(deps.updateCycleStatus).toHaveBeenCalledWith("cycle-1", "succeeded");
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("marks a cycle failed and charges once when target becomes unreachable", async () => {
    const deps = fakeDeps(10); // needs 5 more, only 3 days left
    const status = await resolveCycle(deps, baseCycle(), "2026-08-28");

    expect(status).toBe("failed");
    expect(deps.updateCycleStatus).toHaveBeenCalledWith("cycle-1", "failed");
    expect(deps.chargeStake).toHaveBeenCalledWith(
      expect.objectContaining({ cycleId: "cycle-1", paymentMethodId: "pm_1", amountCents: 5000 })
    );
  });

  it("leaves an on-track cycle active and does not charge", async () => {
    const deps = fakeDeps(5);
    const status = await resolveCycle(deps, baseCycle(), "2026-08-10");

    expect(status).toBe("active");
    expect(deps.updateCycleStatus).not.toHaveBeenCalled();
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });

  it("skips cycles that are already resolved", async () => {
    const deps = fakeDeps(10);
    const status = await resolveCycle(deps, baseCycle({ status: "succeeded" }), "2026-08-28");

    expect(status).toBe("succeeded");
    expect(deps.countCheckins).not.toHaveBeenCalled();
    expect(deps.chargeStake).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/lib/resolve-cycle.test.ts`
Expected: FAIL — `Cannot find module '@/lib/resolve-cycle'`.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/resolve-cycle.ts
import { resolveCycleStatus, type CycleState } from "@/lib/cycles";
import type { CycleRow, CycleStatus } from "@/types/db";

export interface ChargeStakeParams {
  cycleId: string;
  paymentMethodId: string;
  amountCents: number;
}

export interface ResolveCycleDeps {
  countCheckins: (cycleId: string) => Promise<number>;
  updateCycleStatus: (cycleId: string, status: CycleStatus) => Promise<void>;
  chargeStake: (params: ChargeStakeParams) => Promise<void>;
}

export async function resolveCycle(
  deps: ResolveCycleDeps,
  cycle: CycleRow,
  today: string
): Promise<CycleStatus> {
  if (cycle.status !== "active") {
    return cycle.status;
  }

  const currentCheckins = await deps.countCheckins(cycle.id);
  const state: CycleState = {
    startDate: cycle.start_date,
    endDate: cycle.end_date,
    targetCheckins: cycle.target_checkins,
    currentCheckins,
  };

  const resolution = resolveCycleStatus(state, today);

  if (resolution === "active") {
    return "active";
  }

  await deps.updateCycleStatus(cycle.id, resolution);

  if (resolution === "failed") {
    await deps.chargeStake({
      cycleId: cycle.id,
      paymentMethodId: cycle.stripe_payment_method_id!,
      amountCents: cycle.stake_cents,
    });
  }

  return resolution;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/lib/resolve-cycle.test.ts`
Expected: PASS — 4 tests passed.

- [ ] **Step 5: Write the cron route wiring real dependencies**

```ts
// src/app/api/cron/resolve-cycles/route.ts
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { resolveCycle, type ResolveCycleDeps } from "@/lib/resolve-cycle";
import type { CycleRow, CycleStatus } from "@/types/db";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminSupabaseClient();
  const stripe = getStripeClient();

  const deps: ResolveCycleDeps = {
    countCheckins: async (cycleId) => {
      const { count } = await supabase
        .from("checkins")
        .select("id", { count: "exact", head: true })
        .eq("cycle_id", cycleId);
      return count ?? 0;
    },
    updateCycleStatus: async (cycleId, status: CycleStatus) => {
      await supabase.from("cycles").update({ status }).eq("id", cycleId);
    },
    chargeStake: async ({ paymentMethodId, amountCents, cycleId }) => {
      const { data: cycle } = await supabase
        .from("cycles")
        .select("user_id")
        .eq("id", cycleId)
        .single();

      try {
        await stripe.paymentIntents.create({
          amount: amountCents,
          currency: "usd",
          payment_method: paymentMethodId,
          customer: undefined,
          off_session: true,
          confirm: true,
          metadata: { cycle_id: cycleId, user_id: cycle?.user_id ?? "" },
        });
      } catch {
        await supabase
          .from("cycles")
          .update({ status: "failed_payment_pending" })
          .eq("id", cycleId);
      }
    },
  };

  const { data: activeCycles } = await supabase
    .from("cycles")
    .select("*")
    .eq("status", "active");

  const today = new Date().toISOString().slice(0, 10);
  const results = [];
  for (const cycle of (activeCycles ?? []) as CycleRow[]) {
    const status = await resolveCycle(deps, cycle, today);
    results.push({ cycleId: cycle.id, status });
  }

  return NextResponse.json({ resolved: results });
}
```

- [ ] **Step 6: Configure the daily schedule**

Create `vercel.json` in the project root:

```json
{
  "crons": [
    {
      "path": "/api/cron/resolve-cycles",
      "schedule": "0 6 * * *"
    }
  ]
}
```

Note: Vercel's cron feature calls the path with a GET request and does not let you attach a custom `Authorization` header — for the deployed version, add a matching GET handler that checks a `cron` query param or Vercel's `x-vercel-cron` header instead of relying solely on the POST+Bearer flow used for manual/local testing.

- [ ] **Step 7: Manual verification**

Run: `npm run dev`, seed a test cycle in Supabase with `end_date` a few days out and too few check-ins to reach target, then run:
`curl -X POST http://localhost:3000/api/cron/resolve-cycles -H "Authorization: Bearer <your CRON_SECRET>"`
Expected: JSON response shows the cycle resolved to `failed`, and Stripe's test-mode dashboard shows a new payment intent for the stake amount.

- [ ] **Step 8: Commit**

```bash
git add src/lib/resolve-cycle.ts tests/lib/resolve-cycle.test.ts src/app/api/cron vercel.json
git commit -m "feat: add cycle resolution logic and daily cron endpoint"
```

---

### Task 12: Dashboard

**Files:**
- Create: `src/app/dashboard/page.tsx`
- Create: `src/components/CycleProgress.tsx`
- Modify: `src/app/page.tsx` (redirect root to `/dashboard` or `/login`)

**Interfaces:**
- Consumes: `createServerSupabaseClient` (Task 5), `CycleRow`/`CheckinRow` (Task 4), `CheckInButton` (Task 10).
- Produces: the authenticated landing experience — no further tasks depend on this one directly.

- [ ] **Step 1: Write the cycle progress component**

```tsx
// src/components/CycleProgress.tsx
import type { CycleRow, CheckinRow } from "@/types/db";

export default function CycleProgress({
  cycle,
  checkins,
}: {
  cycle: CycleRow;
  checkins: CheckinRow[];
}) {
  const checkedDays = new Set(checkins.map((c) => c.day));
  const start = new Date(`${cycle.start_date}T00:00:00Z`);
  const end = new Date(`${cycle.end_date}T00:00:00Z`);
  const days: string[] = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }

  return (
    <section>
      <p>
        {checkins.length} / {cycle.target_checkins} check-ins
      </p>
      <p>Stake at risk: ${(cycle.stake_cents / 100).toFixed(2)}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {days.map((day) => (
          <div
            key={day}
            title={day}
            style={{
              width: 20,
              height: 20,
              background: checkedDays.has(day) ? "#2e7d32" : "#e0e0e0",
            }}
          />
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Write the dashboard page**

```tsx
// src/app/dashboard/page.tsx
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import CycleProgress from "@/components/CycleProgress";
import CheckInButton from "@/components/CheckInButton";
import type { CycleRow, CheckinRow } from "@/types/db";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: cycle } = await supabase
    .from("cycles")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<CycleRow>();

  if (!cycle) {
    return (
      <main>
        <h1>Commit</h1>
        <p>No active commitment yet.</p>
        <a href="/cycles/new">Start a commitment</a>
      </main>
    );
  }

  const { data: checkins } = await supabase
    .from("checkins")
    .select("*")
    .eq("cycle_id", cycle.id)
    .returns<CheckinRow[]>();

  return (
    <main>
      <h1>Commit</h1>
      <CycleProgress cycle={cycle} checkins={checkins ?? []} />
      <CheckInButton cycleId={cycle.id} />
      <a href="/history">View history</a>
    </main>
  );
}
```

- [ ] **Step 3: Update the root page to redirect**

```tsx
// src/app/page.tsx
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/dashboard" : "/login");
}
```

- [ ] **Step 4: Manual verification**

Run: `npm run dev`, log in with a user that has an active cycle and some check-ins, confirm the dashboard shows correct progress counts, a calendar grid with checked days highlighted, and the check-in button. Log out and visit `/`, confirm it redirects to `/login`.

- [ ] **Step 5: Commit**

```bash
git add src/app/dashboard src/components/CycleProgress.tsx src/app/page.tsx
git commit -m "feat: add dashboard with cycle progress and check-in"
```

---

### Task 13: History Page

**Files:**
- Create: `src/app/history/page.tsx`

**Interfaces:**
- Consumes: `createServerSupabaseClient` (Task 5), `CycleRow` (Task 4).
- Produces: nothing consumed by later tasks — this is the last task in the plan.

- [ ] **Step 1: Write the history page**

```tsx
// src/app/history/page.tsx
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { CycleRow } from "@/types/db";

export default async function HistoryPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: cycles } = await supabase
    .from("cycles")
    .select("*")
    .eq("user_id", user.id)
    .neq("status", "active")
    .order("created_at", { ascending: false })
    .returns<CycleRow[]>();

  return (
    <main>
      <h1>History</h1>
      <a href="/dashboard">Back to dashboard</a>
      <ul>
        {(cycles ?? []).map((cycle) => (
          <li key={cycle.id}>
            {cycle.start_date} – {cycle.end_date}: {cycle.target_checkins} check-in target,{" "}
            {cycle.status === "succeeded"
              ? `succeeded, $${(cycle.stake_cents / 100).toFixed(2)} refunded`
              : `failed, $${(cycle.stake_cents / 100).toFixed(2)} charged`}
          </li>
        ))}
      </ul>
    </main>
  );
}
```

- [ ] **Step 2: Manual verification**

Run: `npm run dev`, log in as a user with at least one resolved cycle (from Task 11's manual test), visit `/history`, confirm past cycles show with the correct outcome text.

- [ ] **Step 3: Commit**

```bash
git add src/app/history
git commit -m "feat: add history page for past cycles"
```

---

## Self-Review Notes

- **Spec coverage:** signup/login (Task 6), zone creation (Task 7), Stripe card save + charge-on-failure-only (Tasks 8, 11), cycle creation (Task 9), check-in with server-side geo validation and max-1/day (Task 10, enforced at DB level in Task 4), dashboard with progress/calendar/stake-at-risk (Task 12), history (Task 13), error handling for geolocation denial/low accuracy/card decline/duplicate check-in/missed cron run (folded into Tasks 10 and 11 rather than a separate task, per task right-sizing) — all spec sections are covered.
- **Type consistency checked:** `ZoneRow`/`CycleRow`/`CheckinRow` (Task 4) are used identically across Tasks 7, 9, 10, 11, 12, 13. `recordCheckIn`'s return shape (Task 10) and `resolveCycle`'s `ResolveCycleDeps` (Task 11) are each defined once and consumed as specified.
- **No placeholders:** every step has literal file content; no "TBD" or "add appropriate handling" phrasing remains.
