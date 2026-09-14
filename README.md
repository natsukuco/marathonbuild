# Sub-4:30 Console

An offline-first training dashboard for a 12-week marathon build to **4:30:00** —
start Wednesday 16 September 2026, race Sunday 6 December 2026, goal pace 6:24/km.

Two views, one shared training log:

| File | What it is |
| --- | --- |
| `index.html` | The full dashboard — today's session, all 12 weeks, session logging, volume chart, paces, race splits, gym blocks |
| `widget.html` | A compact glanceable card sized for a home-screen widget: days to race, today's session, block progress |

Everything is static HTML/CSS/JS with no build step and no dependencies. Your training
log lives in `localStorage` on the device — no account, no server, nothing leaves the phone.
A service worker caches the whole app, so it opens at 05:30 with no signal.

## Getting it onto an Android phone

First it needs a URL. The simplest host is GitHub Pages:

1. Push this branch, then in the repo go to **Settings → Pages**.
2. Under **Build and deployment → Source** choose *Deploy from a branch*, pick this
   branch and the `/ (root)` folder, and save.
3. After a minute the site is live at `https://<user>.github.io/marathonbuild/`.

Then, on the phone:

**As an app icon (works everywhere, no extra apps).** Open the URL in Chrome →
**⋮ → Add to Home screen**. It installs as a standalone PWA: its own icon, no browser
chrome, and it works offline. Opening it is one tap and it always lands on today's session.

**As a true resizable widget (live on the home screen).** Android has no built-in
"web page widget", so this needs a widget host that can render a URL in a WebView —
for example KWGT (its *WebView* module), Web Widget, or HTML Widget. Point it at:

```
https://<user>.github.io/marathonbuild/widget.html
```

Size it around 4×2 cells. `widget.html` is built for that box: solid background,
no scrolling, everything legible at a glance, and tapping it opens the full dashboard.

Two extras the widget URL accepts:

- `widget.html?theme=dark` / `?theme=light` — force a theme instead of following the
  phone's setting, which is useful over a light or busy wallpaper.

> Note: a widget host renders `widget.html` in its own WebView, which has its own
> storage. It will show the countdown, the plan and today's session correctly, but
> ticked-off sessions only appear there if the host shares Chrome's storage. Tick
> sessions in the installed app; treat the widget as the glance surface.

## Getting your Strava / Suunto sessions in

**Import sessions** in the footer takes three kinds of input, all parsed in the
browser — no upload, no account, no API key. Each activity is matched to the plan
**by date**, shown in a preview you can untick row by row, and only then written to
your log. Days with no session in the plan are skipped.

| Source | How to get the file |
| --- | --- |
| **Strava, everything at once** | Settings → *My Account* → **Download or Delete Your Account** → *Request your archive*. The email lands with a zip; the file you want is `activities.csv`. Drop the whole CSV in — it reads every activity and logs the ones that fall on plan days. |
| **Strava, one activity** | Activity page → ⋯ → **Export GPX**. |
| **Suunto** | Suunto app → activity → **Export** → GPX or TCX. `.fit` is skipped — export the same activity as GPX or TCX instead. |
| **A screenshot, or anything else** | Type it: one session per line in the paste box, e.g. `2026-09-16 6.2km 42:10 rpe 4 hot, felt fine`. Date, distance, time, `rpe N` and a note are picked out in any order. Or send the screenshot to Claude and have it write the lines for you. |

Suunto users: if the Suunto app is already set to auto-sync to Strava, you never need
to touch Suunto exports — the Strava CSV has everything.

Zero-distance activities (a gym session, a yoga session) import fine: they log the
duration. They arrive unticked unless they land on a gym day, so a weights session
never silently marks a run complete.

Once a session is logged with a time, the day row shows your **actual pace against
the planned pace** — which is the number that tells you whether the heat rule is
biting or your easy days have drifted.

### Live Strava sync — what it would take

Not possible from a static page alone: Strava's API uses OAuth, and the token
exchange needs a client secret, which cannot live in a page anyone can view-source.
Doing it properly means:

1. Register an API application at [strava.com/settings/api](https://www.strava.com/settings/api).
2. Put a small serverless function in front of it (a free Cloudflare Worker or Netlify
   function) holding the client secret, doing the OAuth exchange, and refreshing the token.
3. The dashboard calls that function for `/athlete/activities` since the last sync and
   feeds the results through the same matcher the file import already uses.

That is roughly an afternoon's work and adds a piece of infrastructure to maintain,
for a plan with five sessions a week. Dropping the CSV in once a week costs seconds.

## Using it

- **Tick a session** with the circle on the right of any day row — it stores the planned
  distance as your actual.
- **Log it** on today's card to record real distance, time, RPE and a note (heat,
  fuelling, how the legs felt) instead of the planned figure.
- **Import sessions** pulls in real activities from Strava or Suunto — see above.
- **Tap a bar** in the volume chart to jump to that week.
- **Back up log** in the footer prints your whole log as one line of JSON. Copy it
  somewhere safe; paste it back into the same box on a new device to restore.

## The plan in one screen

- 5 sessions a week: Tuesday quality, Wednesday gym, Thursday marathon-pace work,
  Saturday long run, Sunday recovery. Monday and Friday are rest.
- Volume peaks at **71 km** in week 7; longest run is **32 km** in week 9, three weeks out.
- Weeks 6 and 11 are deliberate cutbacks. Taper is 21 days and cuts volume, not intensity.
- Week 9's Saturday is the dress rehearsal: race kit, race shoes, race fuelling. If the
  final 10 km at 6:24 comes in at RPE 7 or below, 4:30 is safe.

## Files

```
index.html             dashboard shell
widget.html            compact home-screen card (self-contained styles)
assets/plan.js         the 12-week plan as data — every session, pace, zone and gym block
assets/app.js          state, rendering, weekly volume chart
assets/import.js       Strava CSV / GPX / TCX / typed-line import, all client-side
assets/style.css       design tokens and components (light + dark)
manifest.webmanifest   PWA install metadata
sw.js                  offline cache
icon.svg               app icon (icon-maskable.svg for Android's masked shape)
```

To change the plan, edit `assets/plan.js` only — every view reads from it.
