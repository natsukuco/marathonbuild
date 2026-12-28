# Sub-4 System

A training app for a **4:00:00 marathon** in Singapore on Sunday 5 December 2027:
48 weeks, five training blocks, four runs a week. It opens on today's session, works out
your paces from your own results, and keeps your log on your phone.

It is static HTML, CSS and JavaScript, with no build step, no account and no server. The
look is an original "status window" design with a rank, a level, daily quests and
achievements. It uses no artwork, names or assets from any existing work.

## The plan

| Block | Weeks | Dates in 2027 | Km a week | Longest run | Ends with |
| --- | --- | --- | --- | --- | --- |
| 1 Base | 1–8 | 4 Jan – 28 Feb | 27–42 | 15 km | 5 km in 28:45 |
| 2 Speed | 9–16 | 1 Mar – 25 Apr | 34–47 | 19 km | 10 km in 56:30 |
| 3 Threshold | 17–28 | 26 Apr – 18 Jul | 38–52 | 22 km | Half marathon in 1:58:00 |
| 4 Endurance | 29–36 | 19 Jul – 12 Sep | 34–55 | 28 km | 28 km with the last 5 km steady |
| 5 Marathon | 37–48 | 13 Sep – 5 Dec | 35–57 | 30 km | Half marathon in 1:51:30, then the race |

The test times are for a 4:00 target from a 5:00 start. They move with your own result.

- **Every week:** Tuesday quality, Wednesday gym, Thursday medium-long, Saturday long run,
  Sunday recovery. Monday and Friday are rest.
- **Load:** no run is more than 10% longer than the longest of the 30 days before it. Weeks
  4, 12, 20, 24, 32, 36 and 44 are 20–26% lighter.
- **Size:** sessions are set for someone starting from about a five-hour marathon. Interval
  reps last under 5 minutes and no session has more than 40 minutes at threshold.
- **Time limit:** long runs show how long they should take. None goes past 3 h 30 min: if the
  distance would take longer at your pace, the session says to stop there.
- **Dress rehearsal:** 30 km with 14 km at goal pace, three weeks before the race.
- **Taper:** 18% less distance, then 36% less, at the same paces.

The race date is not confirmed. The organiser has only said the first weekend of December.

## How paces and targets work

A 5 km, 10 km, half-marathon or marathon time becomes a fitness level (Daniels–Gilbert
equations), and that level gives the recovery, easy, steady, threshold and interval paces.
Marathon predictions are half-marathon time × 2.15, which is more cautious than the usual
2.09. Until there is a result, paces and targets assume a 5:00 marathon.

The four tests are steps on a straight climb from your starting result to the goal, so
their target times move if either end moves. After each test the app says one of three things:

| Test result | What it says |
| --- | --- |
| On the checkpoint or faster | On track |
| Up to 2.5% slower | Close, keep the target for now |
| More than 2.5% slower | Behind, with the target your results point to. The 5 km alone never moves it. |

After the dress rehearsal it asks how hard the goal-pace kilometres felt. RPE 7 or less
means go, 8 means start slower, and 9 or more means add ten minutes.

A new result also gets a verdict: whether the target is within reach, ambitious, a big ask, or
probably two years away, and which one is more realistic. The target can go from 3:50 to 5:50.
Goal-pace runs only start in week 33. Until then the target changes the test times and the
paces shown beyond the next test, not the training itself.

Changing the target is always your tap. Distances and sessions never change by themselves.
If missed long runs have left a gap, today's card says how far to go instead.

## Logging

**Log sessions** opens a short questionnaire on the latest session you haven't logged. The
circle beside a session marks it done at the planned distance. For several sessions at
once, use the file tab:

| Source | File |
| --- | --- |
| Strava, everything | *Settings → My Account → Download or Delete Your Account → Request your archive*, then `activities.csv` from the zip |
| Strava, one activity | Activity page → ⋯ → *Export GPX* |
| Suunto | Export the activity as GPX or TCX. `.fit` files can't be read. |
| Anything else | One line per session: `2027-01-05 6.2 km 42:10 rpe 4 hot, felt fine` |

Activities are matched to the plan by date and shown for checking before anything is saved.
Strava's export doesn't say which time zone its dates are in, so the app tries both and has a
button for shifting them. There is no live sync with Strava or Suunto. That needs a small
server to hold a secret key, which a static page can't do.

**Back up** shows the whole log as one line of text. Paste it into the same box on another
device to restore it. The log exists only in the browser you use, so clearing that browser's
data deletes it.

## Rank, level and achievements

- **Rank** goes from E to A as the first four blocks are cleared. S is the marathon.
- **Level** is lifetime XP, including 2026. A session is worth 10 XP, plus 2 per km and a
  bonus by type.
- **Attributes** are read from the log: longest run, 28-day distance, latest result against
  the goal, gym sessions done, runs done, and the share of easy runs kept easy.

The 2026 season stays in the log and keeps its XP and achievements. The first time this
version opens on a device with a 2026 log, it saves an untouched copy under
`marathon430.v1.2026`.

## On an Android phone

**As an app.** Host the folder somewhere, for example with GitHub Pages (*Settings → Pages →
Deploy from a branch*). Open it in Chrome and choose *⋮ → Add to Home screen*. It then works
offline.

**As a widget.** `widget.html` is a small card with today's session, the block and the days
left. Android can't show a web page as a widget by itself, so it needs a widget app that can
load a URL. Such an app has its own storage, so ticked sessions won't appear on the card
unless it shares Chrome's.

## Files

| File | What it holds |
| --- | --- |
| `assets/plan.js` | The 2027 plan as data: weeks, sessions, tests, gym, rules |
| `assets/plan-2026.js` | The 2026 sessions, so older logs still make sense |
| `assets/fitness.js` | Results to levels to paces |
| `assets/core.js` | The saved log, paces, rank, XP and achievements. Shared with the widget. |
| `assets/app.js` | Status, today, quest log, volume chart, reference, log form, backup |
| `assets/goal.js` | Objective, tests, training blocks, 2026 review |
| `assets/quest.js`, `assets/perf.js` | Attributes and achievements, analysis |
| `assets/import.js` | Reading Strava, Suunto and typed sessions |
| `assets/widget.js`, `widget.html` | The home-screen card |
| `sw.js`, `manifest.webmanifest` | Offline use and installing |

To change a week, edit its row in `assets/plan.js` and run `node tools/check-plan.js`. It
checks the calendar, the four runs, the 10% rule, the weekly steps and how long the hardest
sessions last. To move the race by
whole weeks, change `startDate` and `raceDate` together. After any change, raise the number
in `CACHE` at the top of `sw.js` so installed copies update.
