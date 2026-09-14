# Sub-4:30 System

An offline-first training interface for a 12-week marathon build to **4:30:00** —
start Wednesday 16 September 2026, race Sunday 6 December 2026, goal pace 6:24/km.

The interface is styled as a hunter's status window: glowing panels with corner
brackets on a dark grid, a rank badge and XP meter, daily quests, attribute bars
and achievements that unlock as you train. An original design in that genre's
visual language — no artwork, names or assets from any existing work. Single dark
theme by deliberate choice; every colour is painted explicitly.

## Progression

All of it computed from sessions actually logged — nothing is awarded for opening
the app.

- **XP and level** — each cleared session pays 10 XP plus 2 per km plus a bonus by
  type (long run 15, MP session 12, quality 10, gym 8, race 200). Every 100 XP is a
  level; levels map to ranks E → D → C → B → A → S. A full block lands around S.
- **Attributes** — six bars, each derived from real data: Endurance (longest run
  against the 32 km peak), Stamina (28-day volume), Speed (best MP block against
  target), Strength (gym sessions cleared), Discipline (adherence to date), and
  Recovery — the share of easy runs kept within 20 s/km of plan, which is the plan's
  own test of whether easy days are actually easy.
- **17 achievements**, ranked E to S, each tied to a real threshold in this plan:
  first session, 10 km, a clean week, 5 gym sessions, a half-marathon distance, three
  easy runs held in the band, 60 km in a week, an MP block at or under target, the
  30 km long run, 70 km in week 7, the 32 km dress rehearsal, 500 km logged, holding
  the taper, and finishing on 6 December. Locked ones show the condition but not the
  name. Unlocking one raises a system notification.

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

**Import sessions** in the footer opens one dialog with two clearly labelled ways in:
a **questionnaire** (the default) and **file upload**. Nothing is uploaded anywhere —
files are read in the browser and everything is stored on the device.

### Questionnaire

Five labelled questions, answered in order:

1. **Which session are you logging?** — a dropdown of every session in the plan,
   grouped by week and marked ✓ when already logged. It opens on the most recent
   session you haven't logged yet, so catching up is just answering and saving.
2. **How far did you go?** — prefilled with the planned distance.
3. **How long did it take?** — `h:mm:ss` or `mm:ss`. Your pace appears underneath
   as you type, compared against the session's planned pace: *7:06/km — 14 s/km
   faster than planned*, green when you're within 25 s/km of plan, amber outside it.
4. **How hard did it feel?** — RPE 1–10 as tappable buttons, with the plan's own
   anchors (7 is comfortably hard, 9 is grinding).
5. **Anything worth remembering?** — heat, fuelling, how the legs felt.

Saving logs the session and loads the next unlogged one, so a week of catching up
is one pass through the form. **Clear** removes a log you'd rather redo.

The same form opens from **Log it** on any day row, with that session preselected.

### File upload

For bulk catch-up, the second tab reads activity files. Each activity is matched to
the plan **by date**, shown in a preview you can untick row by row, and only then
written to your log. Days with no session in the plan are skipped.

| Source | How to get the file |
| --- | --- |
| **Strava, everything at once** | Settings → *My Account* → **Download or Delete Your Account** → *Request your archive*. The email lands with a zip; the file you want is `activities.csv`. Drop the whole CSV in — it reads every activity and logs the ones that fall on plan days. |
| **Strava, one activity** | Activity page → ⋯ → **Export GPX**. |
| **Suunto** | Suunto app → activity → **Export** → GPX or TCX. `.fit` is skipped — export the same activity as GPX or TCX instead. |
| **A screenshot, or anything else** | Either answer the questionnaire, or paste one session per line in the box on this tab: `2026-09-16 6.2km 42:10 rpe 4 hot, felt fine`. |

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
- **Log it** on today's card, or **Import sessions** in the footer, opens the same
  five-question form — see above.
- **Tap a bar** in the volume chart to jump to that week.
- **Back up log** in the footer prints your whole log as one line of JSON. Copy it
  somewhere safe; paste it back into the same box on a new device to restore.

## Performance

A panel that reports what you logged, and never rewrites the plan:

- **Rolling load** — km in the last 7 and 28 days, plus session adherence to date.
- **Easy-run pace against plan** — every easy and long run plotted as seconds per km
  against its planned pace, with a ±15 s/km band. Runs more than 20 s/km *faster*
  than planned turn amber, because that is the failure mode your plan names: easy
  days run hard are what turn a 71 km week into an injury. Sessions with an MP block
  are excluded — their average pace would mean nothing.
- **Marathon-pace blocks** — logged separately, because a 16 km session with 3 × 3 km
  at MP averages out to a number that tells you nothing. When a session has an MP
  block, the questionnaire asks for the pace of those kilometres alone, and they are
  tracked against target.
- **Volume, planned against actual** — the last four weeks, with hit rate.

## Race target

The one place the app is allowed to change the plan, because the plan says so.

The target starts at 4:30:00. Once you log the **week 9 dress rehearsal** (32 km,
Saturday 14 November), the panel asks the single question the plan hangs the decision
on — how the final 10 km at marathon pace felt — and applies the plan's own rule:

| Final 10 km | Verdict |
| --- | --- |
| RPE ≤ 7 | 4:30 is safe, and 4:25 is on the table |
| RPE 8 | Hold 4:30 |
| RPE ≥ 9, grinding | Re-target 4:40–4:45 |

Changing the target updates everything downstream: the countdown header, the race
split table (recomputed from the new goal, keeping the plan's own pacing shape — out
9 s/km slow for 5 km, level by 10 km, spending the last 7), the pace zones, and the
marathon-pace figure inside every session's description. **Easy and recovery paces
never move** — those are anchored to effort, not to the finish time.

You can also set the target by hand at any time. Nothing else about the plan adapts:
distances, sessions and the calendar stay exactly as written.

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
assets/perf.js         performance readouts and the race-target decision
assets/style.css       design tokens and components (light + dark)
manifest.webmanifest   PWA install metadata
sw.js                  offline cache
icon.svg               app icon (icon-maskable.svg for Android's masked shape)
```

To change the plan, edit `assets/plan.js` only — every view reads from it.
