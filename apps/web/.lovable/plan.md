# Borrow Oracle's structure, keep Diet Coke skin

Strip Oracle down to its *moves*, then re-skin every one in red / silver / ink.

## What we're stealing (and how it gets repainted)

| Oracle move | Fizz Club version |
|---|---|
| Yellow hero band | **Silver band** (`bg-secondary`), flat, no gradient |
| Big stacked Anton wordmark | Same — `FIZZ` / `CLUB`, ink color, ~12rem |
| Red handwritten tagline | Same — but in our red, slight rotate, Caveat or similar handwritten font |
| Blue framed stat cards w/ orange outline | **Ink-filled cards w/ red 2px outline**, white Anton number, mono caption |
| Cobalt+orange ticker strip | **Ink strip with red rule above & below**, white mono text, red `●` separators |
| Dark "intel" content zone | Same — flat ink (`hsl(0 0% 4%)`), red hairlines, mono everything |
| Yellow `TRENDING` tag | **Red `LEADER` tag** |
| Mono table headers with `:` suffix | Keep verbatim — `RANK :  MEMBER :  CITY :  CANS :  STREAK :  TREND` |
| Pill filter chips (yellow active) | Same shape, **red active fill** |

Zero yellow. Zero cobalt. Just the layout DNA.

## Changes

### 1. Hero — silver press band
File: `src/pages/Index.tsx`

- Flat `bg-secondary` (silver), no gradients, no floating cans/ice cubes.
- Top-left: mono eyebrow `CLOSED BETA · INDIA INTEL`.
- Stacked Anton wordmark `FIZZ` / `CLUB`, ink, line-height 0.82, ~clamp(5rem, 14vw, 12rem).
- Handwritten red tagline directly under wordmark: *"they sip. we rank."* — small rotation (~-2deg), red, Caveat font (Google Font, add to `index.html`).
- Right column: 3 framed stat cards in a row:
  - `100` — FOUNDING SEATS
  - `{liveCount}` — CLAIMED (wire to existing `waitlist_count` RPC)
  - `07`  — CITIES LIVE
  - Card style: ink fill, 2px red border, white Anton number ~5rem, mono uppercase caption underneath.
- Email capture bar at the bottom of the band: silver-deep input + red `NOTIFY ME` button, flat, no shadow, hard corners. Scrolls to `#waitlist` on submit.

### 2. Ticker strip — ink + red rules
File: `src/pages/Index.tsx`

- 2px red rule above, 2px red rule below.
- Ink fill (`bg-ink`), ~44px tall.
- White mono uppercase scrolling text, red `●` between items.
- Reuse existing `TICKER` array and `.ticker` keyframes; just restyle the wrapper.

### 3. Featured member card — "Top Drinker Unfolding Now"
File: `src/pages/Index.tsx` (new section, above leaderboard)

Mirrors Oracle's S09E05 hero card, repainted ink:

- Section bg: ink. Eyebrow row: red `●` + mono `2026 — TOP DRINKER UNFOLDING NOW`, red hairline rule under it.
- Card: dark ink panel, no rounding.
  - Left tile: small ink-darker block, big Anton `#01` in red, mono caption `RANK / MUMBAI / 38-DAY STREAK`.
  - Right: huge red Anton headline (member name), 3-line mono paragraph (last scan, store, time).
- Prev/next square buttons floating outside card edges: red fill, white chevron, no rounding. Static visual — no carousel logic yet.
- 6 dot pagination centered under card (1 active red, rest silver-deep).

### 4. Leaderboard — Oracle-style intel table
File: `src/pages/Index.tsx`

Replace current leaderboard styling:

- Same ink section continues.
- Filter chips row: `ALL / MUMBAI / DELHI / NCR / BENGALURU / HYDERABAD / CHENNAI / PUNE`. Mono uppercase, ink border, active = red fill / white text. Wire to existing city filter state.
- Header row: tiny mono uppercase labels with `:` suffix — `RANK :  MEMBER :  CITY :  CANS :  STREAK :  TREND`. Red hairline under header.
- Rows: thin red bottom border between rows, hover lifts row to `hsl(0 0% 8%)`.
- Top row gets red `LEADER` tag next to name (small bordered chip, mono).

### 5. Type & utilities
File: `src/index.css`

- Add Caveat handwritten font via Google Fonts link in `index.html`.
- New utilities:
  - `.eyebrow` — `font-mono uppercase text-[10px] tracking-[0.3em] text-muted-foreground`
  - `.rule-red` — `border-top: 2px solid hsl(var(--primary))`
  - `.rule-red-thin` — `border-top: 1px solid hsl(var(--primary))`
  - `.display-mega` — `font-size: clamp(5rem, 14vw, 12rem); line-height: 0.82;`
  - `.handwritten` — `font-family: 'Caveat', cursive; font-weight: 600;`

### 6. Cleanup
- Remove floating ice-cube / can-tilt / float-y usages from hero (CSS classes can stay, just unused).
- Remove `bg-gradient-silver` / `bg-gradient-red` from hero — flat surfaces only, true to Oracle's restraint.

## What we're NOT changing

- Palette: red `#F70000` + ink + silver. No yellow, no blue.
- Waitlist section, menu drawer, footer, nav untouched.
- No new deps. No GSAP. No carousel library (featured card is static).
- Anton + IBM Plex Mono stay as the type system; only addition is Caveat for the one tagline.

## Files touched

- `src/pages/Index.tsx` — Hero, Ticker, new Featured Member section, Leaderboard
- `src/index.css` — utilities
- `index.html` — Caveat Google Font link

```text
┌─────────────────────────────────────────────────┐  ← silver band
│ CLOSED BETA · INDIA INTEL                       │
│                                                 │
│  FIZZ              ┌────┐ ┌────┐ ┌────┐         │
│  CLUB              │100 │ │ 47 │ │ 07 │         │
│  ✎ they sip.       │SEAT│ │CLMD│ │CITY│         │
│    we rank.        └────┘ └────┘ └────┘         │
│                                                 │
│  [email____________________] [ NOTIFY ME ]      │
└─────────────────────────────────────────────────┘
═══════════ 2px red rule ═══════════════════════════
  ● AARAV LOGGED 9 CANS  ● PRIYA HIT 29-DAY ...     ← ink ticker
═══════════ 2px red rule ═══════════════════════════
┌─ ink section ──────────────────────────────────┐
│ ● 2026 — TOP DRINKER UNFOLDING NOW             │
│ ──────────────────────────────────             │
│ ┌────┬────────────────────────────────────┐    │
│◀│#01 │ AARAV MEHTA          [LEADER]      │▶  │
│ │MUM │ Last scan: 12-pack · Zepto BKC...  │    │
│ └────┴────────────────────────────────────┘    │
│ • • • • • •                                     │
│                                                 │
│ [ALL][MUM][DEL][NCR][BLR][HYD][CHN][PUN]        │
│ RANK :  MEMBER :  CITY :  CANS :  STREAK : TR   │
│ ──── red hairline ────                          │
│ #01    Aarav     Mumbai    184   38d    ↑       │
│ #02    Priya     Bengaluru 167   29d    ↑       │
│ ...                                             │
└─────────────────────────────────────────────────┘
```
