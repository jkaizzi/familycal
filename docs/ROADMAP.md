# Family Hub — Feature Roadmap

Benchmarked against Skylight, Hearth, DAKboard, Mango, MagicMirror², Home
Assistant wall builds, Cozi/FamilyWall/TimeTree, and family-calendar field
research (Neustaedter et al., 44-family study). Items are picked one at a
time; each section is a self-contained implementation plan.

Legend: effort S = hours, M = a day-ish, L = multiple days.
"SSE" = item 4's push channel, a shared foundation several items reuse.

---

## Tier 1 — high value, low effort  ✅ SHIPPED (items 1–5)

### 1. Time-of-day layout modes + ambient photo evening  (M)  ✅
The most-paid-for feature across commercial boards; matches the two real
usage peaks (morning rush, evening-before check).

- **Modes:** `morning` (schedule emphasized), `day` (current layout),
  `evening` (tomorrow-preview panel replaces Next Up: tomorrow's first
  events + dinner tomorrow), `ambient` (full-bleed photo slideshow, warm
  dim, clock + tomorrow's first event overlaid), `off` (CEC handles).
- **Schema:** none. **Settings:** `dayModes: [{start:"06:30", mode:"morning"}, …]`
  edited in Admin → Display (same row UI as CEC windows).
- **Client:** `activeMode(now)` in DisplayClient; ambient = new component
  layering photos behind translucent chips; strengthen `.evening` warm
  filter ramp with sunset time (already fetched).
- **Notes:** keep transitions instant/fade-only (Pi GPU). Blur-fill from
  item 10 pairs naturally; can be pulled in here.

### 2. Long-horizon countdowns ("12 sleeps until Rwanda!")  (S)  ✅
Kid-magnet; fills empty days.

- **Schema:** `Countdown { id, title, date, sticker, memberId?, enabled }`.
- **Admin:** small "Countdowns" section under Family (title, date, sticker
  picker, member color chip). Auto-include member birthdays.
- **Display:** sticky-note-style tiles; slot: under the polaroid in the
  right column (up to 2, nearest-first). Phrase as "N sleeps" under 14 days,
  else "N days".

### 3. Week-of-dinners strip  (S)  ✅
Cozi's stickiest feature; we already store all 7 days + photos.

- **Schema:** none.
- **Display:** compact Mon–Sun strip at the bottom of the Dinner card:
  day initial + meal thumbnail (or dinner sticker) + 1-line name; tonight
  highlighted. Blank days show "—" (no pressure).
- **Admin:** none needed.

### 4. Instant push refresh (SSE)  (S–M)  ✅  ← 6/7/11/14 reuse it
DAKboard charges for this ("instant display refresh").

- **Server:** `GET /api/display/stream?token=` — token-gated SSE route
  (node runtime, single-process event bus in `globalThis`). Helper
  `notifyDisplay(kind)` called from every admin mutation route.
- **Client:** `EventSource` with auto-reconnect; on message → `mutate()`
  the slow SWR key. Reconnect success doubles as offline-recovery signal.
- **Bonus:** same channel carries commands later: `reload`, `setMode`
  (guest mode, ambient now), `celebrate` (routine confetti).

### 5. Calendar change badges  (S, cancellations +M)  ✅ phase 1
Paper calendars show cross-outs; digital edits are invisible. 75% of
families relied on visible change history.

- **Phase 1 (S):** Google events carry `created`/`updated`; badge events
  with a small "new" sticker (created <24h) or "changed" (updated <24h
  after creation). Pipe both timestamps through `CalEvent`.
- **Phase 2 (M):** cancellations — nightly snapshot table
  `DaySnapshot { date, eventIds JSON }`; events present this morning but
  missing now render struck-through until midnight.

---

## Tier 2 — high value, medium effort

### 6. Magic Import — flyer/email → draft events  (L)
The most-praised feature in the commercial space (Skylight Sidekick,
Ohai.ai); the only category that reduces the calendar-entry burden.

- **Flow:** Admin → Import: paste text OR upload photo/screenshot/PDF of a
  school newsletter → Claude API extracts `[{title, date, time?, notes,
  memberGuess}]` → drafts land in an approval queue → parent edits/approves
  on phone → approved items become **hub-local events**.
- **Schema:** `HubEvent { id, title, start, end, allDay, memberId?,
  sticker, isImportant, source }` + `status` field for drafts
  (`draft | approved | rejected`). Hub events merge into the display feed
  in `getEvents()` — avoids needing Google Calendar *write* scope.
- **Env:** `ANTHROPIC_API_KEY`. **Lib:** `lib/extractEvents.ts` (vision for
  images/PDF pages, text for paste).
- **Phase 2:** dedicated email address (poll an inbox via IMAP) so
  forwarding a newsletter works like Skylight's.

### 7. Kid routine strip (morning/bedtime)  (M, completion +M)  ✅ (streaks/confetti still open)
Hearth's killer feature; evidence-based for ages 6–12. Time-driven
highlighting works read-only — no touch needed.

- **Schema:** `Routine { id, name, memberId?, days JSON, start, end,
  steps JSON [{label, sticker, minutesFromStart}] }`.
- **Display:** during a routine window, a horizontal step strip appears
  (big stickers, kid's color); current step highlighted by clock time.
- **Admin:** routine editor (steps with sticker picker).
- **Phase 2 (needs SSE):** parent checks steps off on phone → TV plays a
  confetti/star burst; `Streak { memberId, routineId, count }` shown as a
  small flame. **Streaks + celebration only — no reward economy** (the
  motivation literature warns tangible rewards for expected tasks backfire).

### 8. School layer (ICS feeds, no-school flags, break countdowns)  (M, lunch +M)  ✅ (lunch menu still open)
Families literally pick calendars because school holidays come pre-filled.

- **Schema:** `CalendarConfig.kind = "google" | "ics"` + `icsUrl`; flag
  `isSchool`.
- **Lib:** ICS fetcher/parser (`node-ical`), merged into `getEvents()`
  with the same cache/stale pattern.
- **Display:** keyword rules ("no school", "early release", "half day") →
  big badge chip in the header from N days out ("NO SCHOOL FRIDAY");
  matched break events auto-create countdown tiles (reuses item 2).
- **Phase 2:** lunch menu tile via Nutrislice API (most US districts):
  config school slug → "Today's lunch: 🍕 pizza". Answers the daily
  "pack or buy?" question.

### 9. Shopping list (+ recipe ingredients)  (M)  ✅
The HA community's "most transformative" feature; pairs with our recipes.

- **Schema:** `ShoppingItem { id, name, done, addedBy?, createdAt }`.
- **Admin:** mobile-first list page — big input, tap to check, swipe/✕ to
  remove; checked items clear daily.
- **Recipes:** `fetchRecipe` also extracts JSON-LD `recipeIngredient[]`;
  "Add N ingredients to list" button on each dinner day.
- **Display:** small chip on the dinner card ("🛒 6 items on the list") —
  the list itself lives on phones (that's where the store is).

### 10. Photo polish (blur-fill, weighting, "on this day")  (M)
DAKboard charges extra purely for photo ordering control.

- **Blur-fill:** blurred copy of the image behind `object-contain` (ambient
  mode + polaroid) so portrait photos don't letterbox black.
- **Schema:** `Photo` + `favorite`, `takenAt` (EXIF via sharp on upload),
  `lastShownAt`.
- **Selection server-side:** slow API returns an ordered playlist per slot
  computed with: favorites ×2 weight, avoid-repeat window, "this week in a
  past year" boost. Deterministic per interval (no layout shift).
- **Admin:** ♥ toggle on each photo.

---

## Tier 3 — delight extras

### 11. Sticky notes from phone  (S; instant with SSE)
- **Schema:** `Note { id, text, author, expiresAt }`. Admin quick-add with
  preset durations (today / 24h / until removed).
- **Display:** handwritten sticky appears top-right (header area); gentle
  entrance, auto-expires. One at a time, newest wins.

### 12. "Leave by 8:12" drive time on Next Up  (M)
- For the next event <2h away that has a location: geocode (Nominatim,
  cached per location string) + route from home (OpenRouteService free
  tier or Google Routes; key in env) → "🚗 leave by 8:12" line.
- Cache aggressively (per event, refresh 10 min). Skip silently without a
  key — feature is optional.

### 13. Per-person day columns (alternate schedule view)  (S–M)
- Setting `scheduleView: "timeline" | "columns"`; columns per person with
  their events; shared events span a "Family" column. Hearth's most-praised
  layout — worth an A/B with the family.

### 14. Guest / privacy mode  (S; instant with SSE)
- One toggle in admin (+ tile on admin home): TV switches to ambient
  photos + clock, hides names/schedule until toggled back.

### 15. Fun slot: sports / packages  (S sports, M packages)
- One small fixed region (bottom-right of the schedule card or a slim
  strip) rotating every 45s between enabled sources — never the schedule
  itself (Echo Show anti-pattern).
- **Sports (S):** ESPN unofficial scoreboard API, configured teams, only
  today's games ("⚽ NE Revolution 2–1, 78'").
- **Packages (M):** 17track/Ship24 API key, or defer.

---

## Suggested order & dependencies

```
4 (SSE foundation) → 1 (modes/ambient) → 3 (dinner week) → 2 (countdowns)
→ 5 (change badges) → 9 (shopping) → 8 (school) → 7 (routines) → 6 (magic
import) → 10 (photos) → 11–15 as mood strikes
```

## Anti-patterns (from the research — hold these lines)
- Schedule zone stays spatially fixed; rotation only in designated slots.
- The board must stay **kid-shaped**, not parent-shaped: symbols, colors,
  countdowns, routines — not dense text.
- No tangible-reward star economies; streaks + celebration only.
- Every panel fails contained (error boundary, stale-serve) — never a
  white screen. A panel with no data shows a designed empty state.
- Density ceiling: today-view designed for ~3–5 comfortable rows; month
  grids are a phone job, not a TV job.
