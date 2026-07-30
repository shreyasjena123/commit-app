# Mobile-First Styling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply a consistent, dark, mobile-first visual design (calendar-first dashboard, teal accent) across every existing screen of the already-built Commit app, with no behavior changes.

**Architecture:** Tailwind CSS v4, configured via a `@theme` block in a single global stylesheet that defines the app's exact color tokens. Every page/component gets restyled in place using those tokens via Tailwind utility classes — no new components, no new routes, no logic changes.

**Tech Stack:** Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/postcss`), on top of the existing Next.js 15 / React 18 / TypeScript stack.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-30-mobile-styling-design.md` — every task's requirements implicitly include this document.
- Dark mode only — no light theme, no `prefers-color-scheme` handling.
- No new pages, features, props, or behavior changes. If a task's diff changes anything other than markup/styling/className, that's out of scope.
- Design tokens (defined once in Task 1, referenced by name in every later task):
  ```
  bg      #0a0a0a   page background
  card    #141414   card/surface background
  line    #232323   borders
  text    #f2f2f2   primary text
  text2   #8a8a8a   secondary text
  muted   #6b6b6b   labels/muted text
  accent  #3fb8a8   teal accent (buttons, active states, checked-in grid cells)
  accent-ink #06201c  text color placed on top of the teal accent
  grid    #1a1a1a   empty calendar grid cell
  ```
- Mobile-first: every layout is designed for a phone-width viewport by default (a centered column, generous touch targets, no desktop-first breakpoints to undo).
- Verification per task is `npx tsc --noEmit`, `npm run build`, and the user visually confirming the screen in a mobile-width browser view — not new unit tests, since this pass has no new logic.

---

### Task 1: Tailwind Setup, Design Tokens, Root Shell

**Files:**
- Modify: `package.json`
- Create: `postcss.config.mjs`
- Create: `src/app/globals.css`
- Modify: `src/app/layout.tsx`

**Interfaces:**
- Produces: the `bg`, `card`, `line`, `text`, `text2`, `muted`, `accent`, `accent-ink`, `grid` Tailwind color tokens (available as `bg-*`, `text-*`, `border-*` utilities) — consumed by every later task.

- [ ] **Step 1: Add Tailwind dependencies to `package.json`**

Add to `devDependencies` (alongside the existing entries — do not remove any existing dependency):

```json
    "tailwindcss": "^4.0.0",
    "@tailwindcss/postcss": "^4.0.0"
```

- [ ] **Step 2: Write `postcss.config.mjs`**

```js
/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

- [ ] **Step 3: Write `src/app/globals.css`**

```css
@import "tailwindcss";

@theme {
  --color-bg: #0a0a0a;
  --color-card: #141414;
  --color-line: #232323;
  --color-text: #f2f2f2;
  --color-text2: #8a8a8a;
  --color-muted: #6b6b6b;
  --color-accent: #3fb8a8;
  --color-accent-ink: #06201c;
  --color-grid: #1a1a1a;
}

body {
  background-color: var(--color-bg);
  color: var(--color-text);
}
```

- [ ] **Step 4: Update `src/app/layout.tsx` to import the stylesheet and apply the base shell classes**

```tsx
import "./globals.css";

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
      <body className="bg-bg text-text min-h-screen antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 5: Install and verify**

Run: `npm install`
Run: `npx tsc --noEmit`
Expected: no errors.
Run: `npm run build`
Expected: succeeds. The build's CSS output should now be non-trivial in size (previously there was no stylesheet at all).

- [ ] **Step 6: Manual verification**

Run: `npm run dev`. Visit any page (e.g. `/login`) in a browser resized to a phone width (~390px). Confirm the page background is near-black (`#0a0a0a`) and text is light — even though the page's own content isn't restyled yet, the root shell's dark background should already be visible.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json postcss.config.mjs src/app/globals.css src/app/layout.tsx
git commit -m "feat: add Tailwind CSS with dark theme design tokens"
```

---

### Task 2: Auth Screens (Signup, Login)

**Files:**
- Modify: `src/app/signup/page.tsx`
- Modify: `src/app/login/page.tsx`

**Interfaces:**
- Consumes: design tokens from Task 1.
- Produces: nothing consumed by later tasks — purely visual, self-contained.

- [ ] **Step 1: Restyle `src/app/signup/page.tsx`**

Replace the `return (...)` block with:

```tsx
  return (
    <main className="min-h-screen flex flex-col justify-center gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Sign up</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          minLength={6}
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm mt-2"
        >
          Sign up
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <p className="text-sm text-text2">
        Already have an account?{" "}
        <a href="/login" className="text-accent hover:underline">
          Log in
        </a>
      </p>
    </main>
  );
```

Leave every line above the `return` (state, `handleSubmit`, imports) untouched.

- [ ] **Step 2: Restyle `src/app/login/page.tsx`**

Replace the `return (...)` block with the same structure, swapped for login:

```tsx
  return (
    <main className="min-h-screen flex flex-col justify-center gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Log in</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm mt-2"
        >
          Log in
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <p className="text-sm text-text2">
        New here?{" "}
        <a href="/signup" className="text-accent hover:underline">
          Sign up
        </a>
      </p>
    </main>
  );
```

Leave every line above the `return` untouched.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` — expect no errors.
Run: `npm run build` — expect success.

- [ ] **Step 4: Manual verification**

Run: `npm run dev`. Visit `/signup` and `/login` at phone width. Confirm: dark background, centered form, teal button, readable placeholder text, error text (trigger by submitting a bad login) shows in red and is legible against the dark background.

- [ ] **Step 5: Commit**

```bash
git add src/app/signup/page.tsx src/app/login/page.tsx
git commit -m "style: restyle signup and login screens"
```

---

### Task 3: Zone Setup Screen

**Files:**
- Modify: `src/app/zones/new/page.tsx`
- Modify: `src/components/ZonePicker.tsx`

**Interfaces:**
- Consumes: design tokens from Task 1.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Restyle `src/app/zones/new/page.tsx`**

Replace the `return (...)` block with:

```tsx
  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Set up a zone</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Zone name (e.g. Main Street Gym)"
          required
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <label className="flex flex-col gap-1.5 text-sm text-text2">
          Radius (meters)
          <input
            type="number"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(Number(e.target.value))}
            min={10}
            className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
          />
        </label>
        <div className="rounded-2xl overflow-hidden border border-line">
          <ZonePicker onChange={setPoint} radiusMeters={radiusMeters} />
        </div>
        <button
          type="submit"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm"
        >
          Save zone
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <a href="/dashboard" className="text-accent text-sm hover:underline">
        Back to dashboard
      </a>
    </main>
  );
```

Leave every line above the `return` untouched.

- [ ] **Step 2: Restyle the map container in `src/components/ZonePicker.tsx`**

The map itself is rendered by Leaflet and isn't restyled via Tailwind classes on its internal elements, but the container sizing stays consistent with the new rounded/bordered wrapper added in Step 1. Update the `MapContainer` style so it fills its new wrapper cleanly:

```tsx
    <MapContainer center={[40.7128, -74.006]} zoom={15} style={{ height: 320, width: "100%" }}>
```

(This only changes the height from 400 to 320 to better fit a phone viewport alongside the rest of the form — everything else in this file is unchanged.)

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` — expect no errors.
Run: `npm run build` — expect success.

- [ ] **Step 4: Manual verification**

Run: `npm run dev`. Visit `/zones/new` at phone width. Confirm the form fields and button match the dark/teal style from Task 2, the map sits inside a rounded, bordered container, and clicking the map still drops a pin (functionality unchanged).

- [ ] **Step 5: Commit**

```bash
git add src/app/zones/new/page.tsx src/components/ZonePicker.tsx
git commit -m "style: restyle zone setup screen and map container"
```

---

### Task 4: Start-a-Commitment Screen

**Files:**
- Modify: `src/app/cycles/new/page.tsx`
- Modify: `src/components/CardSetupForm.tsx`

**Interfaces:**
- Consumes: design tokens from Task 1.
- Produces: nothing consumed by later tasks.

- [ ] **Step 1: Restyle `src/app/cycles/new/page.tsx`**

Replace the `return (...)` block with:

```tsx
  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Start a commitment</h1>

      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Zone
        {zones === null ? (
          <span className="text-muted">Loading your zones…</span>
        ) : hasZones ? (
          <select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            required
            className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
          >
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name} ({zone.radius_meters}m)
              </option>
            ))}
          </select>
        ) : (
          <span className="text-muted">You don&apos;t have any zones yet.</span>
        )}
      </label>

      <a href="/zones/new" className="text-accent text-sm hover:underline -mt-2">
        {hasZones ? "Set up another zone" : "Set up your first zone"}
      </a>

      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Stake ($)
        <input
          type="number"
          value={stakeDollars}
          onChange={(e) => setStakeDollars(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Duration (days)
        <input
          type="number"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-text2">
        Target check-ins
        <input
          type="number"
          value={targetCheckins}
          onChange={(e) => setTargetCheckins(Number(e.target.value))}
          min={1}
          className="bg-card border border-line rounded-xl px-3.5 py-2.5 text-text focus:outline-none focus:border-accent"
        />
      </label>

      {setupError && (
        <p role="alert" className="text-sm text-red-400">
          {setupError}
        </p>
      )}

      {hasZones && clientSecret && (
        <CardSetupForm clientSecret={clientSecret} onSaved={handleCardSaved} />
      )}
      {hasZones && !clientSecret && !setupError && (
        <p className="text-sm text-muted">Loading card setup…</p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      <a href="/dashboard" className="text-accent text-sm hover:underline">
        Back to dashboard
      </a>
    </main>
  );
```

Leave every line above the `return` untouched.

- [ ] **Step 2: Restyle `src/components/CardSetupForm.tsx`, including Stripe's own Elements theme**

Stripe's `PaymentElement` renders inside an iframe and isn't reachable by Tailwind classes — it has its own `appearance` API for this. Update the file:

```tsx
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting ? "Saving..." : "Save card"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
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
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: "night",
          variables: {
            colorBackground: "#141414",
            colorText: "#f2f2f2",
            colorTextSecondary: "#8a8a8a",
            colorPrimary: "#3fb8a8",
            colorDanger: "#f87171",
            borderRadius: "12px",
          },
          rules: {
            ".Input": {
              border: "1px solid #232323",
            },
          },
        },
      }}
    >
      <InnerForm onSaved={onSaved} />
    </Elements>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` — expect no errors.
Run: `npm run build` — expect success.

- [ ] **Step 4: Manual verification**

Run: `npm run dev`. Visit `/cycles/new` at phone width (with a saved zone already existing, per the setup done in earlier manual testing). Confirm the form matches the dark/teal style, and the Stripe card element itself renders in a matching dark theme (not Stripe's default white box) — this is the one area where a visual mismatch would otherwise stand out.

- [ ] **Step 5: Commit**

```bash
git add src/app/cycles/new/page.tsx src/components/CardSetupForm.tsx
git commit -m "style: restyle start-a-commitment screen and Stripe card element theme"
```

---

### Task 5: Dashboard (Calendar-First Layout)

**Files:**
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/components/CycleProgress.tsx`
- Modify: `src/components/CheckInButton.tsx`

**Interfaces:**
- Consumes: design tokens from Task 1.
- Produces: nothing consumed by later tasks.

This is the screen the approved mockup was built for — the check-in grid is the visual focal point, with the numeric stats (check-in count, days left, stake) underneath as supporting detail, matching the "calendar-first" direction chosen over "number first" and "stacked cards."

- [ ] **Step 1: Restyle `src/components/CycleProgress.tsx`**

```tsx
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
    <section className="flex flex-col gap-4">
      <div className="text-xs uppercase tracking-widest text-muted">This cycle</div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <div
            key={day}
            title={day}
            className={`aspect-square rounded-sm ${
              checkedDays.has(day) ? "bg-accent" : "bg-grid"
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between items-baseline text-sm text-text2">
        <span>
          {checkins.length}/{cycle.target_checkins} check-ins
        </span>
        <span className="text-text font-medium">
          {days.length} day{days.length === 1 ? "" : "s"} total
        </span>
      </div>
      <div className="flex justify-between items-baseline text-sm text-text2">
        <span>Stake at risk</span>
        <span className="text-text font-medium">
          ${(cycle.stake_cents / 100).toFixed(2)}
        </span>
      </div>
    </section>
  );
}
```

(Note: the original component didn't compute or display "days left" — it doesn't have `today` available. This restyle keeps the same data the component already receives; a "days remaining" figure would need a new prop and is out of scope for a styling-only pass. "days total" is shown instead, using data already present.)

- [ ] **Step 2: Restyle `src/components/CheckInButton.tsx`**

Replace the `return (...)` block with:

```tsx
  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={handleClick}
        disabled={status === "checking" || status === "done"}
        className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === "checking" ? "Checking in..." : "Check In"}
      </button>
      {message && (
        <p role="status" className="text-sm text-text2">
          {message}
        </p>
      )}
    </div>
  );
```

Leave every line above the `return` untouched.

- [ ] **Step 3: Restyle `src/app/dashboard/page.tsx`**

Replace the whole function body's JSX (both the no-active-cycle branch and the active-cycle branch):

```tsx
  if (!cycle) {
    return (
      <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
        <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
        <p className="text-text2">No active commitment yet.</p>
        <a
          href="/cycles/new"
          className="bg-accent text-accent-ink font-semibold rounded-xl px-4 py-3 text-sm text-center"
        >
          Start a commitment
        </a>
        {/* Zone creation was previously unreachable from anywhere in the app. */}
        <a href="/zones/new" className="text-accent text-sm hover:underline">
          Set up a zone
        </a>
        <a href="/history" className="text-accent text-sm hover:underline">
          View history
        </a>
      </main>
    );
  }

  const { data: checkins } = await supabase
    .from("checkins")
    .select("*")
    .eq("cycle_id", cycle.id)
    .returns<CheckinRow[]>();

  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <CycleProgress cycle={cycle} checkins={checkins ?? []} />
      <CheckInButton cycleId={cycle.id} />
      <a href="/history" className="text-accent text-sm hover:underline">
        View history
      </a>
    </main>
  );
```

The `const { data: checkins } = ...` query already exists in the file exactly as shown — it's included here only so the full replacement block is unambiguous; do not duplicate it if your diff tool already treats it as unchanged context.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit` — expect no errors.
Run: `npm run build` — expect success.

- [ ] **Step 5: Manual verification**

Run: `npm run dev`. Visit `/dashboard` at phone width, both with and without an active cycle (use the existing manual-testing account/flow from earlier verification, or the empty state if no cycle exists). Confirm: the check-in grid is teal for checked-in days and a muted dark gray for empty days, stats sit below the grid, the check-in button is prominent, and the empty state's three links/button are clearly distinguishable (one solid button, two text links).

- [ ] **Step 6: Commit**

```bash
git add src/app/dashboard/page.tsx src/components/CycleProgress.tsx src/components/CheckInButton.tsx
git commit -m "style: restyle dashboard with calendar-first layout"
```

---

### Task 6: History Page

**Files:**
- Modify: `src/app/history/page.tsx`

**Interfaces:**
- Consumes: design tokens from Task 1.
- Produces: nothing consumed by later tasks — final task in the plan.

- [ ] **Step 1: Restyle `src/app/history/page.tsx`**

Replace the `return (...)` block with:

```tsx
  return (
    <main className="min-h-screen flex flex-col gap-6 px-5 py-8 max-w-sm mx-auto w-full">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">History</h1>
        <a href="/dashboard" className="text-accent text-sm hover:underline">
          Dashboard
        </a>
      </div>
      {(cycles ?? []).length === 0 && (
        <p className="text-text2 text-sm">No past commitments yet.</p>
      )}
      <ul className="flex flex-col gap-3">
        {(cycles ?? []).map((cycle) => (
          <li
            key={cycle.id}
            className="bg-card border border-line rounded-2xl p-4 flex flex-col gap-1"
          >
            <div className="text-sm text-text2">
              {cycle.start_date} – {cycle.end_date}
            </div>
            <div className="text-sm text-text2">
              {cycle.target_checkins} check-in target
            </div>
            <div className="text-sm text-text font-medium">{outcomeLabel(cycle)}</div>
          </li>
        ))}
      </ul>
    </main>
  );
```

Leave the `outcomeLabel` function and everything above the final `return` untouched.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit` — expect no errors.
Run: `npm run build` — expect success.

- [ ] **Step 3: Manual verification**

Run: `npm run dev`. Visit `/history` at phone width with at least one resolved cycle in the account used for earlier manual testing. Confirm each past cycle renders as a distinct card with legible outcome text.

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: 75/75 passing — this pass touched no logic, so the existing suite should be unaffected. If anything fails, stop and investigate before committing; a styling-only change should never break a logic test.

- [ ] **Step 5: Commit**

```bash
git add src/app/history/page.tsx
git commit -m "style: restyle history page"
```

---

## Self-Review Notes

- **Spec coverage:** Tailwind setup + tokens (Task 1), auth screens (Task 2), zone setup (Task 3), start-a-commitment + Stripe Elements theming (Task 4), dashboard calendar-first layout (Task 5), history (Task 6) — every screen listed in the spec's Scope section has a task. Dark-only, mobile-first, teal accent, calendar-first dashboard are all directly reflected in the token definitions and Task 5's layout.
- **Non-goals respected:** no new pages/props/behavior in any task; `CycleProgress`'s restyle explicitly calls out that it doesn't add a "days left" figure since that would require a new prop (out of scope).
- **No placeholders:** every step has literal file content or an exact, narrow diff instruction (e.g. Task 3 Step 2's single-line height change).
- **Type consistency:** no new types or interfaces introduced anywhere in this plan; all restyled components keep their existing props exactly as before.
