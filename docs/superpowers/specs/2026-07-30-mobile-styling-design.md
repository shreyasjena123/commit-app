# Commit — Mobile-First Styling Pass

Date: 2026-07-30

## Overview

Commit v1 is functionally complete and deployed but visually unstyled — plain
HTML with no CSS. This pass applies a consistent, mobile-first visual design
across every existing screen. No new features, no new pages, no behavior
changes — this is a visual layer on top of the app that was already built,
reviewed, and verified end-to-end.

## Visual Direction

Established via the brainstorming visual companion, with the user selecting
each choice directly:

- **Mood:** clean & minimal — calm, editorial, understated. Gets out of the
  way and shows the facts (progress, stake, days left) without noise.
- **Color mode:** dark only. No light theme, no system-preference switching.
- **Dashboard layout:** calendar-first — the check-in grid is the visual
  focal point, with the numeric stats (check-in count, days left, stake)
  as supporting detail underneath, not the hero element.
- **Accent color:** teal. Calm and trustworthy rather than urgent — reads as
  "healthy habit" more than "financial risk," which fits the "clean &
  minimal" mood chosen over the more intense alternatives (amber/gold,
  burnt orange) shown alongside it.

## Design Tokens

```
Background (page):     #0a0a0a
Background (card):     #141414
Border:                 #232323
Text (primary):         #f2f2f2
Text (secondary):       #8a8a8a
Text (label/muted):     #6b6b6b
Accent (teal):           #3fb8a8
Accent (teal, on-dark text pairing): #06201c   -- text color placed on teal buttons
Grid cell (empty):       #1a1a1a
Grid cell (checked-in):  teal accent
```

Typography: system font stack (`-apple-system, BlinkMacSystemFont, "Segoe UI",
sans-serif`) rather than a loaded web font — fastest on mobile, feels native
on each platform, consistent with the "minimal, gets out of the way" mood.
No separate confirmation needed on this; it's a low-risk default consistent
with the direction already chosen.

## Approach

**Tailwind CSS**, configured with the palette above as custom theme colors,
applied across every existing page and component. Chosen over plain CSS
(harder to keep consistent by hand across ~10 files) and CSS Modules (more
boilerplate for what's fundamentally one small, consistent design system)
because it lets the exact chosen palette get baked into config once and
reused predictably, and utility classes are fast and mechanical to apply
file-by-file — well suited to a styling pass with no new logic.

## Scope

Every existing screen gets restyled in place, mobile-first (designed for
phone-width viewports by default, not scaled down from a desktop layout):

- Signup / Login (`src/app/signup`, `src/app/login`)
- Zone setup (`src/app/zones/new`, `src/components/ZonePicker.tsx`)
- Start a commitment (`src/app/cycles/new`, `src/components/CardSetupForm.tsx`)
- Dashboard (`src/app/dashboard`, `src/components/CycleProgress.tsx`,
  `src/components/CheckInButton.tsx`) — calendar-first layout per the
  approved mockup
- History (`src/app/history`)
- Root shell (`src/app/layout.tsx`) — dark background, font, base styles

## Non-Goals

- No light mode / no system-preference theme switching.
- No new pages or behavior changes — this is styling only. In the course of
  restyling, a handful of small, zero-risk navigational additions were made
  where a screen had no way to reach an adjacent one (e.g. a "Back to
  dashboard" link on the zone-setup screen, a "New here? Sign up" /
  "Already have an account? Log in" cross-link between the auth screens,
  an explicit empty state on the history page, promoting "Start a
  commitment" from a text link to a button on the dashboard's empty
  state). These touch no data or state and were approved as part of
  execution rather than reverted to satisfy this line literally — see the
  implementation plan's per-task diffs for the exact list.
- No custom/loaded web fonts. (Implemented via Tailwind's default `font-sans`
  stack rather than the literal `-apple-system, BlinkMacSystemFont,
  "Segoe UI", sans-serif` stack originally written here — functionally
  equivalent, system-fonts-only either way.)
- No redesign of the underlying data or interaction flow (e.g. the
  check-in button's states, the zone map picker's click-to-drop-pin
  behavior) — only how they look.

## Testing / Verification Approach

This pass has no new business logic, so it does not follow the TDD task
structure used for the original build. Per-task verification is:

- `npx tsc --noEmit` and `npm run build` after each screen is restyled, to
  catch integration breakage.
- Manual visual verification: the user reviews each restyled screen in an
  actual mobile-width browser view (or the deployed app on a real phone)
  before the task is marked complete.
- The existing 75-test suite (unaffected by styling, since it covers pure
  logic and API routes, not markup) is re-run once at the end to confirm
  nothing broke.
