# 🏡 Family Hub

A self-hosted family wall dashboard with a warm, hand-made "family scrapbook"
look — cream paper, pastel cards, taped polaroids, sticky notes, and a
hand-drawn sticker set. Runs full-screen on a living-room TV (Raspberry Pi
in Chromium kiosk mode) and is administered from a phone or laptop.

> **Note:** this repo is a proof-of-concept snapshot, shared as a reference —
> it is not actively maintained. MIT licensed; fork away.

![Day mode](docs/screenshots/day.png)

| Evening (tomorrow preview) | Ambient (photo frame) | Dark theme |
|---|---|---|
| ![Evening](docs/screenshots/evening.png) | ![Ambient](docs/screenshots/ambient.png) | ![Dark](docs/screenshots/dark.png) |

## Feature highlights

- **Scrapbook TV display**, composed at 1080p and scale-to-fit on any screen
  (wide screens full-bleed, phones get a stacked layout)
- **Time-of-day layouts**: morning rush → day → evening tomorrow-preview →
  ambient photo-frame screensaver; plus light/dark/auto themes
- **Google Calendar** via each parent's own OAuth login (no service account),
  plus any **iCal/ICS feed** — school feeds produce "NO SCHOOL" badges and
  automatic countdowns to breaks
- **Recipes**: paste a URL, get the dish name + photo on the dinner card
  (schema.org JSON-LD parsing, ingredient extraction into a shared
  shopping list)
- **Kid routines**: icon step-strips with the current step highlighted by
  clock time; countdown tiles ("5 sleeps to go!"); rotating quote card
- **Instant sync**: SSE push — phone edits hit the TV in seconds; server-side
  calendar watcher pushes new events without page reloads
- **Sleep mode**: one tap turns the room dark instantly and powers the TV off
  via the Pi (HDMI-CEC or signal cut), on a schedule or on demand
- **Kiosk resilience**: offline-tolerant caching with stale indicators,
  nightly self-reload, error containment — never an error wall on the TV

- **TV view** (`/display?token=…`): read-only, designed for 1920×1080 at
  10 feet. Never scrolls, never shows an error wall, hides the cursor, reloads
  itself nightly at 3:30 AM.
- **Admin** (`/admin`): Google sign-in restricted to an email allowlist.
  Mobile-first settings for family, calendars, dinner menu, reminders,
  statuses, photos, content rotations, display schedule, and access.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Prisma + SQLite ·
Auth.js (NextAuth) with Google OAuth · SWR polling · Luxon (timezone-safe) ·
sharp (photo processing) · Open-Meteo (weather, no key needed) · googleapis
(Calendar via service account).

## Quick start

```bash
cp .env.example .env        # fill in secrets (see below)
npm install                 # also runs `prisma generate`
npm run db:push             # create the SQLite schema
npm run db:seed             # default family, content packs, sample week
npm run dev                 # http://localhost:3000
```

Open `/admin` (after configuring Google OAuth) — the **Display** section shows
the tokenized kiosk URL for the TV. For a quick look without OAuth, grab the
token directly:

```bash
npx tsx -e "import {PrismaClient} from '@prisma/client'; const p=new PrismaClient(); p.setting.findUnique({where:{key:'displayToken'}}).then(r=>{console.log('/display?token='+JSON.parse(r.value)); return p.\$disconnect()})"
```

## Environment (`.env`)

| Var | Purpose |
|---|---|
| `DATABASE_URL` | SQLite path, relative to `prisma/` (default `file:../data/runtime/familyhub.db`) |
| `DATA_DIR` | Where uploaded photos live (default `./data/runtime`) |
| `NEXTAUTH_SECRET` / `AUTH_SECRET` | Session encryption secret |
| `GOOGLE_OAUTH_CLIENT_ID/SECRET` | OAuth client for admin sign-in **and** calendar reads |
| `ADMIN_EMAIL_1`, `ADMIN_EMAIL_2` | Always-allowlisted admin emails |
| `AUTH_URL`, `AUTH_TRUST_HOST` | Public base URL for Auth.js |

> **Tip:** set `MOCK_CALENDAR=1` to feed the display fabricated events while
> designing — no Google setup needed.

## Testing

- `npm test` — Vitest unit suite (`tests/unit/`): schedule windows incl. DST
  and midnight wrap, daily rotation determinism, sticker mapping + asset
  presence, event filtering/badges/countdowns, layout-mode resolution,
  recipe JSON-LD parsing, HTML note sanitizing, SSE bus.
- `npm run test:e2e` — Playwright (`tests/e2e/`): boots the built app on port
  3105 against a fresh seeded SQLite DB with `MOCK_CALENDAR=1` and verifies
  token gating (display + APIs + admin 401s), all four layout modes render,
  the slow/schedule API payload shapes, and the SSE hello frame. Run
  `npm run build` first.
- CI (`.github/workflows/ci.yml`) runs lint → unit → build → e2e on every
  push and PR.

## Google Calendar setup (via the admin login)

Calendar access rides on the same Google OAuth login used for admin — no
service account, no manual calendar sharing:

1. Enable the **Google Calendar API** in the same Cloud project as your OAuth
   client (APIs & Services → Library → Google Calendar API → Enable).
2. Sign in to `/admin` — the Google consent screen asks for **read-only
   calendar access**. The server stores a refresh token, and your primary
   calendar is added to the dashboard automatically.
3. In `/admin/calendars`, add any other calendars you can see (shared family
   calendar, kids' school calendars…), map each to a family member (colors the
   event dots), and optionally mark a calendar **Important**. Events whose
   title starts with `!` are highlighted regardless of calendar.
4. To pull a second parent's calendars, have them sign in once (their email
   must be on the allowlist).
5. **School / ICS feeds:** paste any iCal URL in `/admin/calendars`. Tip: many
   US district sites run Finalsite, which exposes a feed at
   `https://<district-site>/fs/calendar-manager/events.ics?calendar_ids[]=<N>`
   (find `data-calendar-ids` in the calendar page's HTML). Feeds marked
   “school” also produce NO SCHOOL / EARLY RELEASE header badges and automatic
   countdowns to breaks and the first/last day of school.

Revoking: sign in to [myaccount.google.com/permissions](https://myaccount.google.com/permissions)
and remove the app; then delete the account row in the admin UI or database.
Refresh tokens are stored in the local SQLite file — treat backups of it like
a password.

## Google OAuth setup (admin sign-in)

Google Cloud Console → APIs & Services → Credentials → **OAuth client ID
(Web application)**. Authorized redirect URI:
`http://<your-host>:3000/api/auth/callback/google`. Put the client id/secret
in `.env`. Only allowlisted emails (env vars + `/admin/access`) can sign in.

## The TV / Raspberry Pi

Everything for the Pi — Chromium kiosk unit, HDMI-CEC power control script,
systemd units, and a walkthrough — is in [`scripts/`](scripts/README.md).
The display on/off windows are set in **Settings → Display** and served at
`GET /api/display-schedule?token=…` as
`{ timezone, windows, shouldBeOnNow }`.

## Design notes

- Pastel-per-card is fixed (schedule = powder blue, next up = mint,
  dinner = peach, reminders = butter, smile = lavender, important = blush) so
  the layout reads the same every day.
- Handwriting (Caveat) is display-only; all data/text uses Nunito with
  tabular numerals for the clock and countdown.
- All tape/doodle placements are deterministic — no layout shift between
  refreshes; daily content rotations are hash-of-date, so a reload never
  changes the joke.
- Content is bundled and local: ~100 jokes, ~150 fun facts, 50 kindness
  challenges, 25 sticky-note affirmations, plus your own additions in
  `/admin/content`. Stickers are original SVGs in `public/stickers/`.
- Empty states are in-voice ("Nothing else today — go play! ⭐").
- **Responsive:** the dashboard is composed once at 1920×1080 and uniformly
  scaled to fit any landscape screen (720p or 4K TV, laptop window), with the
  paper background filling any letterbox on off-aspect displays. Below 820px
  wide (phones, portrait), the same cards reflow into a scrollable column.

## Resilience

- Weather cached 15 min, calendar 5 min server-side; on upstream failure the
  last payload is served with `stale: true` (a tiny amber dot on the TV).
- The TV polls: slow data every 5 min, statuses/reminders every 60 s; SWR
  keeps previous data on errors, and a small wifi-off glyph appears offline.
- Full page self-reload daily at 3:30 AM; countdown ring and cross-fades are
  plain CSS transitions; reduced-motion is respected.
- Done reminders are cleared automatically at local midnight.

## Deploying on Render

The repo ships a [`render.yaml`](render.yaml) blueprint: web service (Starter
plan — a **persistent disk** for SQLite/photos/OAuth tokens requires a paid
instance), 1GB disk at `/var/data`, auto-generated `AUTH_SECRET`, and
`AUTH_URL` wired to Render's public URL.

1. Render dashboard → **New → Blueprint** → pick this repo. Render reads
   `render.yaml` and prompts for the four secrets it deliberately doesn't
   store: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`,
   `ADMIN_EMAIL_1`, `ADMIN_EMAIL_2`.
2. After the first deploy, note your URL (`https://family-hub-….onrender.com`)
   and add it to the Google OAuth client:
   - Authorized JavaScript origin: `https://family-hub-….onrender.com`
   - Authorized redirect URI:
     `https://family-hub-….onrender.com/api/auth/callback/google`
3. Sign in at `/admin` — this connects your calendar (tokens are stored on
   the Render disk, not locally). Re-add the school ICS feed, dinner menu,
   photos, and countdowns, or copy your local `data/runtime` onto the disk
   via Render's SSH.
4. Point the TV/Pi at `https://family-hub-….onrender.com/display?token=…`
   (token shown in Settings → Display) and set `FAMILY_HUB_URL` in
   `/etc/family-hub.env` accordingly.

Notes: keep it at 1 instance (SQLite); deploys are zero-config on every
`git push` to main; the SSE push channel works through Render's proxy.

## Docker (optional)

```bash
docker build -t family-hub .
docker run -p 3000:3000 --env-file .env \
  -v family-hub-data:/app/data/runtime \
  -v ./secrets:/app/secrets:ro family-hub
```

## Roadmap & design research

[`docs/ROADMAP.md`](docs/ROADMAP.md) contains the full feature roadmap,
benchmarked against Skylight, Hearth, DAKboard, MagicMirror², Home Assistant
wall builds, and family-calendar field research — with per-item
implementation notes. [`docs/PI-SETUP.md`](docs/PI-SETUP.md) covers the
Raspberry Pi + TV installation end to end.

## License

MIT — see [LICENSE](LICENSE).
