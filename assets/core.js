/* Everything the app and the widget both need to agree on: the saved log, what your
   results say about your fitness, the paces that follow, and XP, rank and achievements.
   No DOM in here. */

const CORE = (function () {
  "use strict";

  const KEY = "marathon430.v1";        // unchanged since the first version, so older logs still load
  const DAY = 86400000;
  const META = PLAN.meta;

  /* ---------- dates: local calendar days, never UTC ---------- */

  const two = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  const parse = (s) => { const p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  const today = () => iso(new Date());
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };

  /* ---------- times and paces ---------- */

  function fmtPace(sec) {
    sec = Math.round(sec);
    return Math.floor(sec / 60) + ":" + two(sec % 60);
  }
  function fmtClock(sec) {
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return (h ? h + ":" + two(m) : String(m)) + ":" + two(sec % 60);
  }
  // Hours and minutes only, for estimates: 4:41, never 4:41:20.
  function fmtHm(sec) {
    const m = Math.round(sec / 60);
    return Math.floor(m / 60) + ":" + two(m % 60);
  }
  // "1:40:50", "42:10", or "95" for minutes. A two-part time is read as h:mm when
  // mm:ss would mean running faster than 2:30/km ("4:41" for a marathon).
  function parseTime(str, km) {
    const t = String(str == null ? "" : str).trim();
    let m = t.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
    if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3] || undefined;
    m = t.match(/^(\d{1,3}):([0-5]\d)$/);
    if (m) {
      const ms = +m[1] * 60 + +m[2];
      return (km && ms / km < 150 && ms * 60 / km <= 1200 ? ms * 60 : ms) || undefined;
    }
    return /^\d+(\.\d+)?$/.test(t) && +t > 0 ? +t * 60 : undefined;
  }

  const DISTANCES = { 5: "5 km", 10: "10 km", 21.0975: "Half marathon", 42.195: "Marathon" };

  /* ---------- the saved state ---------- */

  function load() {
    let s = null;
    try {
      const raw = localStorage.getItem(KEY);
      s = JSON.parse(raw);
      // The first save on the 2027 plan rewrites this key, so keep the 2026 one as it was.
      if (s && s.season !== META.season && !localStorage.getItem(KEY + ".2026")) localStorage.setItem(KEY + ".2026", raw);
    } catch (e) { /* blocked or damaged storage */ }
    return adopt(s);
  }

  // Logs also arrive pasted in from a backup, so every field is checked before it reaches the page.
  function cleanLog(log) {
    const out = {}, num = (v) => (v != null && isFinite(v) && +v > 0 ? +v : undefined), str = (v) => (v ? String(v) : undefined);
    Object.keys(log).forEach((d) => {
      const e = log[d];
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || !e || typeof e !== "object") return;
      out[d] = { done: !!e.done, km: num(e.km), time: num(e.time), test: num(e.test), mp: num(e.mp), rpe: num(e.rpe), note: str(e.note), act: str(e.act), src: str(e.src) };
    });
    return out;
  }

  // Accepts whatever an earlier version saved and returns the current shape.
  function adopt(s) {
    if (!s || typeof s !== "object" || Array.isArray(s)) s = {};
    s.log = cleanLog(s.log && typeof s.log === "object" ? s.log : {});
    if (!Array.isArray(s.seenAch)) s.seenAch = [];
    s.results = (Array.isArray(s.results) ? s.results : []).filter((r) => r && /^\d{4}-\d\d-\d\d$/.test(r.d) && r.time > 0 && DISTANCES[r.km]);
    if (s.season !== META.season) {
      // First open on the 2027 plan: the log carries over, choices made for the 2026 race don't.
      s.before = { goal: s.goal, rehearsalRpe: s.rehearsalRpe };
      s.goal = META.goalSeconds;
      s.week = null;
      delete s.rehearsalRpe;
      s.season = META.season;
    }
    return s;
  }

  let state = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  /* ---------- sessions ---------- */

  const all = PLAN.weeks.reduce((a, w) => a.concat(w.s), []);
  const current = all.filter((s) => s.kind !== "rest");
  const past = PLAN_2026.weeks.reduce((a, w) => a.concat(w.s), []);
  past.forEach((s) => { s.season = 2026; });
  const byDate = {};
  past.concat(all).forEach((s) => { byDate[s.d] = s; });

  const isGym = (s) => s.kind === "gym" || s.kind === "mobility";
  const isRun = (s) => s.kind !== "rest" && !isGym(s);
  const entry = (d) => state.log[d] || null;
  const isDone = (d) => !!(state.log[d] && state.log[d].done);
  const kmOf = (d) => (isDone(d) && state.log[d].km) || 0;
  const doneList = (list) => list.filter((s) => isDone(s.d)).map((s) => ({ s: s, e: state.log[s.d] }));

  function weekOf(d) {
    if (d < META.startDate) return 1;
    return Math.min(PLAN.weeks.length, Math.floor(daysBetween(META.startDate, d) / 7) + 1);
  }
  const blockOf = (n) => PLAN.blocks[PLAN.weeks[n - 1].block - 1];
  const weekKm = (w) => w.s.reduce((a, s) => a + kmOf(s.d), 0);
  function weekHit(w) {
    const runs = w.s.filter(isRun);
    return { hit: runs.filter((s) => isDone(s.d)).length, due: runs.length };
  }
  const weekFull = (w) => { const h = weekHit(w); return h.due > 0 && h.hit === h.due; };

  // Sessions with goal-pace kilometres inside: their average pace says nothing useful.
  const hasMp = (s) => s.season === 2026 ? s.kind === "mp" || /\u2192/.test(s.p || "") : s.gp > 0;
  // Runs done at one easy pace throughout, where average pace does mean something.
  const isPlain = (s) => (s.kind === "easy" || s.kind === "long") && (s.season === 2026 ? !hasMp(s) : !!s.z);

  /* ---------- goal, results and fitness ---------- */

  const goal = () => state.goal || META.goalSeconds;
  const goalPace = () => Math.floor(goal() / META.distance);   // rounded down, so holding it beats the goal

  // Every timed performance on record, oldest first.
  function results() {
    const out = state.results.map((r) => ({ d: r.d, km: r.km, time: r.time, typed: true }));
    const dec = entry(PLAN_2026.raceDate);
    if (dec && dec.done && dec.time > 7200 && dec.km >= 40) out.push({ d: PLAN_2026.raceDate, km: FIT.FULL, time: dec.time });
    all.forEach((s) => {
      const e = entry(s.d);
      if (!e || !e.done) return;
      if (s.test && e.test) out.push({ d: s.d, km: s.test, time: e.test });
      if (s.kind === "race" && e.time > 7200 && e.km >= 40) out.push({ d: s.d, km: FIT.FULL, time: e.time });
    });
    return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }
  const worth = (r) => (r.km > 30 ? r.time : FIT.time(FIT.level(r.km, r.time), FIT.FULL));

  // Where the climb begins: the last result before the first test, or the plan's own start.
  const START = FIT.level(FIT.FULL, META.startTime);
  function startLevel() {
    const r = results().filter((x) => x.d < PLAN.checks[0].d).pop();
    return Math.min(r ? FIT.level(r.km, r.time) : START, FIT.level(FIT.FULL, goal()));
  }
  // Targets worth offering: the plan's own goal, the one you have, and those 5 to 65 minutes
  // faster than your latest result. The next one easier than yours stays in reach of that.
  function targets() {
    const r = results().pop(), now = r ? worth(r) : META.startTime;
    return PLAN.goals.filter((g) => g === META.goalSeconds || g === goal() || (now - g <= 3900 && (now - g >= 299 || g === goal() + 600)));
  }
  // The checkpoint times are steps on a straight climb from there to the goal.
  function checkTime(c) {
    const from = startLevel(), to = FIT.level(FIT.FULL, goal());
    return Math.round(FIT.time(from + (to - from) * c.step, c.km) / c.round) * c.round;
  }
  function checkState(c) {
    const e = entry(c.d), done = isDone(c.d);
    if (!c.km) return { done: done };
    const target = checkTime(c), time = done && e.test ? e.test : 0;
    return { done: done, target: target, time: time, hit: time > 0 && time <= target };
  }

  // The level behind a week's paces: your latest result before it, or, while a test
  // still lies between now and then, the level that test asks for.
  function levelFor(n) {
    const monday = PLAN.weeks[n - 1].from, t = today();
    const known = results().filter((r) => r.d < monday);
    const last = known[known.length - 1];
    const lv = last ? FIT.level(last.km, last.time) : 0;
    const ahead = PLAN.checks.filter((c) => c.km && c.d < monday && c.d >= t && !checkState(c).time);
    if (ahead.length) {
      const c = ahead[ahead.length - 1];
      return { lv: Math.max(lv, FIT.level(c.km, checkTime(c))), test: c };
    }
    return { lv: lv || START, from: last || null };
  }

  const near5 = (x) => Math.round(x / 5) * 5;
  const middle = (lv, z) => { const p = FIT.zone(lv, z); return (p[0] + p[1]) / 2; };
  function zonePace(z, n) {
    if (z === "G") return fmtPace(goalPace());
    const lv = levelFor(n).lv;
    if (z === "H") return fmtPace(FIT.time(lv, FIT.HALF) / FIT.HALF);
    if (z === "T" || z === "I") return fmtPace(middle(lv, z));
    return FIT.zone(lv, z).map((p) => fmtPace(near5(p))).join("–");
  }
  const fill = (text, n) => String(text || "").replace(/\{([RESTIHG])\}/g, (m, z) => zonePace(z, n));

  // One number to compare a plain run against: the middle of its range.
  function plannedPace(s) {
    if (!isPlain(s)) return null;
    if (s.season === 2026) { const m = /(\d+):(\d\d)/.exec(s.p || ""); return m ? +m[1] * 60 + +m[2] : null; }
    return near5(middle(levelFor(s.week).lv, s.z));
  }

  // About how long a long run takes at its week's paces, and whether that is over the limit.
  function longTime(s) {
    if (s.kind !== "long" || s.season === 2026) return 0;
    const lv = levelFor(s.week).lv, hard = s.hard || 0;
    return (s.km - hard) * middle(lv, "E") + hard * (s.gp ? goalPace() : middle(lv, "S"));
  }
  const tooLong = (s) => longTime(s) > META.maxRun;

  // If missed long runs have left a gap, how far is sensible: 10% over the longest run
  // of the last 30 days. Small shortfalls (a watch reading 16.8 for 17) don't count, and
  // neither does week 1, because runs from before the plan aren't in the log.
  function cap(s) {
    if (!s.km || !isRun(s) || s.kind === "race" || s.week === 1) return null;
    let longest = 0;
    Object.keys(state.log).forEach((d) => {
      const gap = daysBetween(d, s.d), at = byDate[d];
      if (gap > 0 && gap <= 30 && !(at && isGym(at))) longest = Math.max(longest, kmOf(d));
    });
    return longest && s.km > longest * 1.15 ? { longest: longest, max: Math.floor(longest * 1.1) } : null;
  }

  /* ---------- blocks and rank ---------- */

  const closes = (b) => (b.n === 5 ? META.raceDate : PLAN.checks.filter((c) => c.block === b.n)[0].d);
  function blockState(b) {
    const t = today();
    if (isDone(closes(b))) return "cleared";
    if (t >= b.start && t <= b.end) return "current";
    return t > b.end ? "open" : "ahead";
  }
  // Rank rises when a block's checkpoint is done. S is the marathon itself.
  function rank() {
    if (isDone(META.raceDate)) return "S";
    return "EDCBA"[PLAN.blocks.slice(0, 4).filter((b) => blockState(b) === "cleared").length];
  }

  /* ---------- xp ---------- */

  const BONUS = { long: 15, quality: 10, mp: 12, steady: 8, test: 40, gym: 8, mobility: 5, easy: 4, race: 200 };
  const sessionXp = (r) => 10 + Math.round((r.e.km || 0) * 2) + (BONUS[r.s.kind] || 0);
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

  function totals() {
    const done = doneList(past).concat(doneList(current));
    const xp = sum(done, sessionXp) + sum(achievements().filter((a) => a.got), (a) => a.xp);
    return { xp: xp, level: Math.floor(xp / 100) + 1, into: xp % 100, need: 100, done: done.length, km: sum(done, (r) => r.e.km || 0) };
  }

  /* ---------- achievements ---------- */

  const longestIn = (list) => list.reduce((a, r) => Math.max(a, r.e.km || 0), 0);
  const kept = (r) => isPlain(r.s) && r.e.km > 0 && r.e.time > 0 && plannedPace(r.s) && r.e.time / r.e.km - plannedPace(r.s) > -20;
  const oldWeekFull = (w) => w.s.every((s) => isDone(s.d));
  const check = (id) => PLAN.checks.filter((c) => c.id === id)[0];
  const wk26 = (n) => PLAN_2026.weeks[n - 1];

  function streak() {
    let best = 0, run = 0;
    PLAN.weeks.forEach((w) => { run = weekFull(w) ? run + 1 : 0; best = Math.max(best, run); });
    return best;
  }
  function best28(list) {
    return list.reduce((a, r) => Math.max(a, sum(list.filter((x) => { const g = daysBetween(x.s.d, r.s.d); return g >= 0 && g < 28; }), (x) => x.e.km || 0)), 0);
  }

  // when: "any" counts both seasons; 2026 ones show only if they were earned.
  const LIST = [
    { id: "b1", when: 2027, rank: "D", xp: 120, name: "Foundation Laid", need: "Clear block 1: run the 5 km test", test: () => isDone(check("t5").d) },
    { id: "p5", when: 2027, rank: "C", xp: 120, name: "First Rung", need: "Hit the 5 km checkpoint time", test: () => checkState(check("t5")).hit },
    { id: "b2", when: 2027, rank: "C", xp: 140, name: "Ceiling Raised", need: "Clear block 2: run the 10 km test", test: () => isDone(check("t10").d) },
    { id: "p10", when: 2027, rank: "B", xp: 140, name: "Halfway Up", need: "Hit the 10 km checkpoint time", test: () => checkState(check("t10")).hit },
    { id: "b3", when: 2027, rank: "B", xp: 180, name: "Line Held", need: "Clear block 3: run the July half marathon", test: () => isDone(check("h1").d) },
    { id: "ph1", when: 2027, rank: "A", xp: 180, name: "Thin Air", need: "Hit the July half-marathon time", test: () => checkState(check("h1")).hit },
    { id: "b4", when: 2027, rank: "A", xp: 200, name: "Built To Last", need: "Clear block 4: finish the 28 km checkpoint", test: () => isDone(check("e28").d) },
    { id: "ph2", when: 2027, rank: "S", xp: 250, name: "Within Reach", need: "Hit the October half-marathon time", test: () => checkState(check("h2")).hit },
    { id: "w4", when: 2027, rank: "D", xp: 100, name: "Four By Four", need: "Finish all four runs, four weeks in a row", test: () => streak() >= 4 },
    { id: "w12", when: 2027, rank: "A", xp: 250, name: "Unbroken", need: "Finish all four runs, twelve weeks in a row", test: () => streak() >= 12 },
    { id: "easy20", when: 2027, rank: "C", xp: 100, name: "Held Back", need: "Keep 20 easy runs easy", test: (c) => c.now.filter(kept).length >= 20 },
    { id: "gym20", when: 2027, rank: "C", xp: 100, name: "Iron Habit", need: "Finish 20 gym sessions", test: (c) => c.now.filter((r) => isGym(r.s)).length >= 20 },
    { id: "y500", when: 2027, rank: "D", xp: 80, name: "Five Hundred More", need: "Log 500 km in 2027", test: (c) => c.km >= 500 },
    { id: "y1000", when: 2027, rank: "B", xp: 150, name: "Four Figures", need: "Log 1,000 km in 2027", test: (c) => c.km >= 1000 },
    { id: "y1800", when: 2027, rank: "S", xp: 300, name: "The Long Road", need: "Log 1,800 km in 2027", test: (c) => c.km >= 1800 },
    { id: "m180", when: 2027, rank: "B", xp: 120, name: "Engine Room", need: "Log 180 km in 28 days", test: (c) => best28(c.now) >= 180 },
    { id: "l30", when: 2027, rank: "B", xp: 120, name: "Thirty Club", need: "Log a 30 km training run in 2027", test: (c) => longestIn(c.now.filter((r) => r.s.kind !== "race")) >= 30 },
    { id: "reh27", when: 2027, rank: "A", xp: 160, name: "Full Dress", need: "Finish the 30 km dress rehearsal", test: () => isDone(PLAN.rehearsal) },
    { id: "taper27", when: 2027, rank: "A", xp: 110, name: "Patience", need: "Finish every run in weeks 46 and 47", test: () => weekFull(PLAN.weeks[45]) && weekFull(PLAN.weeks[46]) },
    { id: "race27", when: 2027, rank: "S", xp: 300, name: "Finish Line", need: "Finish on race day 2027", test: () => isDone(META.raceDate) },
    { id: "goal27", when: 2027, rank: "S", xp: 400, name: "Objective Cleared", need: "Finish inside your own target", test: () => { const e = entry(META.raceDate); return !!(e && e.done && e.time && e.time <= goal()); } },
    { id: "sub4", when: 2027, rank: "S", xp: 500, name: "Sub-4", need: "Finish in under 4:00:00", test: () => { const e = entry(META.raceDate); return !!(e && e.done && e.time && e.time < 14400); } },

    { id: "first", when: "any", rank: "E", xp: 20, name: "First Steps", need: "Finish your first session", test: (c) => c.done.length >= 1 },
    { id: "ten", when: "any", rank: "E", xp: 25, name: "Double Digits", need: "Log a run of 10 km or more", test: (c) => longestIn(c.done) >= 10 },
    { id: "week1", when: "any", rank: "E", xp: 40, name: "Clean Sweep", need: "Finish every run in one week", test: () => PLAN_2026.weeks.some(oldWeekFull) || PLAN.weeks.some(weekFull) },
    { id: "gym5", when: "any", rank: "D", xp: 35, name: "Iron Discipline", need: "Finish 5 gym sessions", test: (c) => c.done.filter((r) => r.s.kind === "gym").length >= 5 },
    { id: "half", when: "any", rank: "D", xp: 50, name: "Halfway Mark", need: "Log a run of 21.1 km or more", test: (c) => longestIn(c.done) >= 21.1 },
    { id: "ten_s", when: "any", rank: "D", xp: 40, name: "Ten Down", need: "Finish 10 sessions", test: (c) => c.done.length >= 10 },
    { id: "band3", when: "any", rank: "C", xp: 60, name: "Pace Keeper", need: "Keep 3 easy runs easy", test: (c) => c.done.filter(kept).length >= 3 },
    { id: "s25", when: "any", rank: "C", xp: 60, name: "Quarter Century", need: "Finish 25 sessions", test: (c) => c.done.length >= 25 },
    { id: "s50", when: "any", rank: "B", xp: 85, name: "Fifty Cleared", need: "Finish 50 sessions", test: (c) => c.done.length >= 50 },

    { id: "heavy", when: 2026, rank: "C", xp: 70, name: "Heavy Week", need: "60 km in one week of 2026", test: () => PLAN_2026.weeks.some((w) => weekKm(w) >= 60) },
    { id: "mp_hit", when: 2026, rank: "C", xp: 65, name: "On The Number", need: "A 2026 marathon-pace block at target", test: (c) => c.old.some((r) => r.e.mp > 0 && r.e.mp <= ((state.before && state.before.goal) || PLAN_2026.goalSeconds) / META.distance) },
    { id: "thirty", when: 2026, rank: "B", xp: 90, name: "Thirty", need: "The 30 km long run, 31 Oct 2026", test: () => isDone("2026-10-31") },
    // the listed sessions of that week add up to 69 km, so 69 is a full week
    { id: "peak71", when: 2026, rank: "B", xp: 90, name: "Peak Week", need: "The biggest week of 2026", test: () => weekKm(wk26(7)) >= 69 },
    { id: "reh", when: 2026, rank: "A", xp: 140, name: "Dress Rehearsal", need: "The 32 km peak long run, 14 Nov 2026", test: () => isDone("2026-11-14") },
    { id: "km500", when: 2026, rank: "A", xp: 130, name: "Five Hundred", need: "500 km across the 2026 block", test: (c) => sum(c.old, (r) => r.e.km || 0) >= 500 },
    { id: "taper", when: 2026, rank: "A", xp: 110, name: "Held The Taper", need: "Every session in the 2026 taper", test: () => oldWeekFull(wk26(11)) && oldWeekFull(wk26(12)) },
    { id: "race", when: 2026, rank: "S", xp: 300, name: "Marathon", need: "Finished on 6 December 2026", test: () => isDone(PLAN_2026.raceDate) }
  ];

  function achievements() {
    const old = doneList(past), now = doneList(current);
    const c = { old: old, now: now, done: old.concat(now), km: sum(now, (r) => r.e.km || 0) };
    return LIST.map((a) => ({ id: a.id, when: a.when, rank: a.rank, xp: a.xp, name: a.name, need: a.need, got: !!a.test(c) }))
      .filter((a) => a.got || a.when !== 2026);
  }

  /* ---------- today ---------- */

  function currentSession() {
    const t = today();
    const exact = all.filter((s) => s.d === t)[0];
    if (exact) return { s: exact, when: "today" };
    const next = current.filter((s) => s.d > t)[0];
    return next ? { s: next, when: "next" } : { s: null, when: "done" };
  }
  const nextRun = (after) => current.filter((s) => s.d > after && isRun(s))[0] || null;

  return {
    KEY, get state() { return state; }, save, adopt,
    replace(s) { state = adopt(s); save(); },
    iso, parse, today, daysBetween, addDays, fmtPace, fmtClock, fmtHm, parseTime,
    all, current, past, byDate, isGym, isRun, entry, isDone, kmOf, doneList,
    weekOf, blockOf, weekKm, weekHit, weekFull, hasMp, isPlain, kept,
    goal, goalPace, DISTANCES, results, worth, startLevel, targets, checkTime, checkState, levelFor, zonePace, fill, plannedPace, longTime, tooLong, cap,
    closes, blockState, rank, totals, achievements, currentSession, nextRun
  };
})();
