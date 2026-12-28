/* The 2027 plan: 48 weeks to a 4:00 marathon, in five blocks, on four runs a week.
   Every date is counted from meta.startDate (a Monday), so moving the race by whole
   weeks means changing startDate and raceDate and nothing else.

   Sessions are sized for someone starting from about a five-hour marathon: interval reps
   under 5 minutes, threshold work under 40 minutes, no run over 3 h 30 min.
   tools/check-plan.js works those out.

   Text carries pace tokens instead of numbers, because paces come from results:
     {R} recovery  {E} easy and long  {S} steady  {T} threshold  {I} interval
     {H} half-marathon pace  {G} goal marathon pace
   assets/fitness.js turns a result into those paces; assets/app.js fills them in. */

const PLAN = (function () {
  "use strict";

  const meta = {
    season: 2027,
    goalSeconds: 4 * 3600,
    distance: 42.195,
    startDate: "2027-01-04",
    raceDate: "2027-12-05",
    raceDateNote: "The organiser has only said the first weekend of December 2027, so check the day when entries open.",
    city: "Singapore",
    startTime: 5 * 3600,    // the marathon that paces and targets assume until there is a result
    maxRun: 3.5 * 3600,     // no training run goes on longer than this, whatever its distance
    leadIn: 10              // km: the longest easy run to build to in the week before the start
  };

  // 3:50 to 5:50 in ten-minute steps. core.js offers the ones that make sense from your result.
  const goals = Array.from({ length: 13 }, (x, i) => 13800 + i * 600);

  const blocks = [
    { n: 1, name: "Base", from: 1, to: 8,
      focus: "Rebuild easy volume and leg strength. Nothing harder than a hill until week 6." },
    { n: 2, name: "Speed", from: 9, to: 16,
      focus: "Raise your ceiling so every slower pace costs less. One interval session a week." },
    { n: 3, name: "Threshold", from: 17, to: 28,
      focus: "Hold a hard pace for longer, building to a half marathon." },
    { n: 4, name: "Endurance", from: 29, to: 36,
      focus: "Long runs grow to 28 km, and goal pace appears for the first time." },
    { n: 5, name: "Marathon", from: 37, to: 48,
      focus: "Goal pace on tired legs, three 30 km runs, then a three-week taper." }
  ];

  /* ---------- session shapes: [kind, km, title, how, extra] ---------- */

  const km1 = (v) => String(v).replace(/\.0$/, "");

  const easy    = (km) => ["easy", km, "Easy run", "", { z: "E" }];
  const rec     = (km) => ["easy", km, "Recovery run", "Slower is fine.", { z: "R" }];
  const strides = (km) => ["easy", km, "Easy run + strides", "Finish with 4 × 20 s fast and relaxed, walking back between.", { z: "E" }];
  const long    = (km, how) => ["long", km, "Long run", how || "", { z: "E" }];

  const hills   = (km, n, s) => ["quality", km, "Hills: " + n + " × " + s + " s",
    "2 km easy, then " + n + " × " + s + " s uphill at a strong effort, jogging back down each time. Easy to finish.", { hard: 0 }];
  const reps    = (km, n, m, jog) => ["quality", km, "Intervals: " + n + " × " + m + " m",
    "2 km easy, then " + n + " × " + m + " m @ {I} with " + jog + " m jog between. Easy to finish.",
    { p: "{I}", hard: n * m / 1000, set: 2 + (n * m + (n - 1) * jog) / 1000 }];
  const cruise  = (km, n, d, jog) => ["quality", km, "Threshold: " + n + " × " + km1(d) + " km",
    "2 km easy, then " + n + " × " + km1(d) + " km @ {T} with " + jog + " m jog between. Easy to finish.",
    { p: "{T}", hard: n * d, set: 2 + n * d + (n - 1) * jog / 1000 }];
  const tempo   = (km, d) => ["quality", km, "Threshold: " + d + " km straight",
    "2 km easy, then " + d + " km @ {T} without a break. Easy to finish.", { p: "{T}", hard: d, set: 2 + d }];
  const steady  = (km, d) => ["steady", km, "Steady finish",
    "Easy @ {E}, then the last " + d + " km steady @ {S}.", { p: "{E} → {S}", hard: d, set: d }];
  const half    = (km, n, d, jog) => ["quality", km, "Half-marathon pace: " + n + " × " + km1(d) + " km",
    "2 km easy, then " + n + " × " + km1(d) + " km @ {H} with " + jog + " m jog between. Easy to finish.",
    { p: "{H}", hard: n * d, set: 2 + n * d + (n - 1) * jog / 1000 }];
  const goalReps = (km, n, d, jog) => ["mp", km, "Goal pace: " + n + " × " + km1(d) + " km",
    "2 km easy, then " + n + " × " + km1(d) + " km @ {G} with " + jog + " m jog between. Easy to finish.",
    { p: "{G}", gp: n * d, hard: n * d, set: 2 + n * d + (n - 1) * jog / 1000 }];
  const goalRun = (km, d) => ["mp", km, "Goal pace: " + d + " km straight",
    "2 km easy, then " + d + " km @ {G}. Easy to finish.", { p: "{G}", gp: d, hard: d, set: 2 + d }];
  const longSteady = (km, d, more) => ["long", km, "Long run, steady finish",
    "Easy @ {E}, then the last " + d + " km steady @ {S}." + (more ? " " + more : ""), { p: "{E} → {S}", hard: d, set: d }];
  const longGoal = (km, d) => ["long", km, "Long run, goal-pace finish",
    "Easy @ {E}, then the last " + d + " km @ {G}.", { p: "{E} → {G}", gp: d, hard: d, set: d }];

  const test5 = ["test", 9, "Test: 5 km",
    "2 km easy with 4 strides, 5 km flat out on a flat route at dawn, then jog home.", { test: 5, hard: 5, set: 7 }];
  const test10 = ["test", 14, "Test: 10 km",
    "2 km easy with 4 strides, 10 km flat out on a flat route at dawn, then jog home. A local race this week does the same job.", { test: 10, hard: 10, set: 12 }];
  const testHalf = ["test", 22, "Test: half marathon",
    "A short jog, then 21.1 km flat out at dawn. A local half within a week either side does the same job.", { test: 21.0975, hard: 21.1, set: 21.1 }];

  /* ---------- the weeks: note, then Tuesday, Thursday, Saturday, Sunday ---------- */

  const rows = [
    // Block 1 — Base
    ["First week back. It should feel too easy.",
      strides(6), easy(7), long(10), rec(5)],
    ["", hills(7, 6, 45), easy(8), long(11), rec(5)],
    ["", hills(8, 8, 45), steady(9, 2), long(12), rec(6)],
    ["cut", strides(6), easy(7), long(9), rec(5)],
    ["", hills(8, 8, 60), steady(10, 3), long(13), rec(6)],
    ["First threshold session. Short phrases only, never racing.",
      cruise(9, 4, 1, 200), easy(10), long(14), rec(6)],
    ["", cruise(10, 5, 1, 200), steady(11, 4), long(15), rec(6)],
    ["Test week. Saturday sets your paces for block 2.",
      strides(6), easy(5), test5, easy(10)],

    // Block 2 — Speed
    ["Intervals start. Run the first two reps slower than you want to.",
      reps(9, 5, 800, 400), easy(10), long(16), rec(7)],
    ["", reps(10, 6, 800, 400), tempo(10, 3), long(17), rec(7)],
    ["", reps(9, 5, 800, 300), strides(11), long(18), rec(7)],
    ["cut", reps(8, 8, 400, 200), easy(8), long(13), rec(6)],
    ["Same 800s as week 10 with less rest.",
      reps(10, 6, 800, 300), tempo(11, 4), long(18), rec(7)],
    ["", reps(10, 10, 400, 200), strides(11), long(19), rec(7)],
    ["", reps(10, 6, 800, 300), tempo(10, 4), long(17), rec(7)],
    ["Test week. Saturday sets your paces for block 3.",
      reps(7, 4, 400, 400), easy(5), test10, rec(8)],

    // Block 3 — Threshold
    ["Easy week after the test. No hard running.",
      strides(8), easy(10), long(17), rec(7)],
    ["", cruise(9, 3, 1.6, 200), steady(11, 4), long(19), rec(7)],
    ["", reps(9, 5, 800, 300), steady(12, 5), long(20), rec(7)],
    ["cut", reps(8, 6, 400, 400), easy(9), long(15), rec(6)],
    ["", cruise(10, 3, 2, 300), steady(12, 6), long(20), rec(7)],
    ["", cruise(11, 4, 1.6, 200), easy(12), longSteady(21, 4), rec(7)],
    ["", reps(10, 6, 800, 300), half(12, 2, 3, 500), long(22), rec(7)],
    ["cut", hills(8, 6, 60), easy(10), long(16), rec(6)],
    ["The longest threshold reps of the year are on Tuesday. Start the first one gently.",
      cruise(10, 2, 3, 400), steady(13, 6), long(22), rec(7)],
    ["", reps(9, 5, 800, 300), half(13, 2, 4, 500), long(22), rec(7)],
    ["Ease down. The half-marathon test is next Saturday.",
      tempo(9, 4), easy(10), long(15), rec(7)],
    ["Test week. This half marathon is the best guide yet to your December target.",
      half(7, 3, 1, 400), easy(5), testHalf, rec(5)],

    // Block 4 — Endurance
    ["Recovery week. Take it.",
      easy(6), easy(8), long(14), rec(6)],
    ["", hills(10, 8, 60), easy(12), long(20), rec(7)],
    ["Start practising race fuel on Saturday: a gel every 25–30 minutes and 400–500 ml of fluid an hour.",
      cruise(10, 3, 2, 300), steady(12, 5), long(22), rec(7)],
    ["cut", strides(8), easy(10), long(17), rec(6)],
    ["Goal pace for the first time. It should feel controlled. If it feels like a threshold session, the target is too fast.",
      reps(9, 5, 800, 300), goalReps(12, 2, 3, 500), long(24), rec(7)],
    ["", cruise(9, 3, 1.6, 200), goalReps(13, 2, 4, 500), long(26), rec(7)],
    ["Checkpoint: finish Saturday's 28 km with the last 5 km steady.",
      reps(9, 5, 800, 300), easy(12), longSteady(28, 5, "Fuel it like a race."), rec(6)],
    ["cut", strides(8), easy(10), long(18), rec(6)],

    // Block 5 — Marathon
    ["", cruise(10, 3, 2, 300), goalReps(13, 2, 4, 500), long(24), rec(7)],
    ["Saturday is your longest run so far. Pace it by breathing, not the watch.",
      reps(9, 5, 800, 300), easy(12), long(30), rec(6)],
    ["", cruise(9, 3, 1.6, 200), easy(12), longGoal(22, 8), rec(7)],
    ["Test week. This half marathon settles the pace you race at.",
      half(7, 3, 1, 400), easy(5), testHalf, rec(5)],
    ["Easy week. Absorb the test.",
      strides(8), easy(12), long(22), rec(7)],
    ["The key week of the year. Protect Saturday.",
      cruise(9, 3, 1.6, 300), easy(12),
      ["long", 30, "Long run: 3 × 4 km at goal pace",
        "13 km easy @ {E}, then 3 × 4 km @ {G} with 1 km easy between, then 3 km easy.", { p: "{E} → {G}", gp: 12, hard: 12, set: 30 }],
      rec(6)],
    ["", reps(9, 5, 800, 300), goalRun(13, 8), long(25), rec(7)],
    ["cut", strides(8), goalRun(10, 5), long(18), rec(6)],
    ["Dress rehearsal on Saturday: race kit, race shoes, race fuel, and a pre-dawn start.",
      cruise(8, 4, 1, 300), easy(11),
      ["long", 30, "Dress rehearsal: 14 km at goal pace",
        "14 km easy @ {E}, then 14 km @ {G}, then 2 km easy.", { p: "{E} → {G}", gp: 14, hard: 14, set: 30, rehearsal: true }],
      rec(6)],
    ["Taper starts. The distance drops, the pace does not.",
      cruise(9, 3, 1.6, 300), goalRun(11, 6), long(19), rec(6)],
    ["Taper. Feeling restless is a good sign.",
      cruise(8, 4, 1, 300), goalRun(9, 3), long(13), rec(5)],
    ["Race week. Nothing you do now makes you fitter, so sleep.",
      goalRun(6, 3), strides(5),
      ["easy", 3, "Shakeout + strides", "Very easy, then 3 × 20 s fast and relaxed.", { z: "R" }],
      ["race", 42.195, "MARATHON",
        "First 5 km about 9 s/km slower than goal pace, on pace from 10 km, level with the clock by halfway, and nothing brave before 32 km.", { p: "{G}", gp: 42.195, hard: 42.195, set: 42.195 }]]
  ];

  /* ---------- gym ---------- */

  // "4 × 5" and "3 km" must not break across lines
  const nb = (t) => t.replace(/ × /g, "\u00a0×\u00a0").replace(/(\d) (km|m|s)\b/g, "$1\u00a0$2");

  const gym = [
    { id: "A", label: "Rebuild", from: 1, to: 8, time: "45 min",
      note: "Moderate load, clean reps.",
      lifts: ["Squat: 3 × 8 at RPE 7", "Romanian deadlift: 3 × 8", "Walking lunge: 3 × 10 a leg", "Standing calf raise: 3 × 15", "Pogo hops: 3 × 20 s", "Side plank: 3 × 30 s a side"] },
    { id: "B", label: "Heavy and quick", from: 9, to: 28, time: "45 min",
      note: "Heavy lifts and jumps together have good evidence for running economy at your race speed.",
      lifts: ["Trap-bar or conventional deadlift: 4 × 5 at RPE 8", "Bulgarian split squat: 3 × 6 a leg", "Hip thrust: 3 × 6", "Single-leg calf raise, loaded: 3 × 10 a leg", "Box jump: 3 × 5, step down", "Dead bug: 3 × 10 a side"] },
    { id: "C", label: "Hold", from: 29, to: 46, time: "30 min",
      note: "No new lifts and no soreness. Weeks 47 and 48 are mobility only.",
      lifts: ["Deadlift: 2 × 5 at RPE 7", "Step-up: 2 × 8 a leg", "Single-leg calf raise: 2 × 12 a leg", "Pogo hops: 2 × 20 s", "Core circuit: 8 min", "Hip mobility: 5 min"] }
  ];

  gym.forEach((g) => { g.lifts = g.lifts.map(nb); });

  function gymFor(n, cut, test) {
    if (n >= 47) return ["mobility", 0, "Mobility", "20 min. No lifting.", {}];
    const g = gym.filter((b) => n >= b.from && n <= b.to)[0];
    const how = test ? "25 min, light. Keep the legs fresh for the test."
      : cut ? "One set fewer of everything." : g.time + ".";
    return ["gym", 0, "Gym: " + g.label.toLowerCase(), how, {}];
  }

  /* ---------- expand rows into dated weeks ---------- */

  function addDays(iso, n) {
    const p = iso.split("-");
    const d = new Date(+p[0], +p[1] - 1, +p[2] + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  const REST = ["rest", 0, "Rest", "", {}];

  const weeks = rows.map(function (r, i) {
    const n = i + 1;
    const block = blocks.filter((b) => n >= b.from && n <= b.to)[0];
    const cut = r[0] === "cut";
    const test = r[3][0] === "test";
    const monday = addDays(meta.startDate, i * 7);
    const s = [REST, r[1], gymFor(n, cut, test), r[2], REST, r[3], r[4]].map(function (x, day) {
      const o = Object.assign({ d: addDays(monday, day), week: n, block: block.n, kind: x[0], t: nb(x[2]), x: nb(x[3]) }, x[4]);
      if (x[1]) o.km = x[1];
      return o;
    });
    const total = s.reduce((a, x) => a + (x.km || 0), 0);
    return {
      n: n, block: block.n, phase: block.name, s: s,
      from: monday, to: addDays(monday, 6),
      km: Math.round(total), cutback: cut, test: test,
      taper: n === 46 || n === 47, race: n === rows.length,
      note: cut ? "Easier week. This is where the last three sink in, so don't add to it." : r[0]
    };
  });

  blocks.forEach(function (b) {
    const ws = weeks.slice(b.from - 1, b.to);
    const plain = ws.filter((w) => !w.race);
    b.start = ws[0].from;
    b.end = ws[ws.length - 1].to;
    b.minKm = Math.min.apply(null, plain.map((w) => w.km));
    b.maxKm = Math.max.apply(null, plain.map((w) => w.km));
    b.longest = Math.max.apply(null, plain.map((w) => w.s[5].kind === "long" ? w.s[5].km : 0));
  });

  /* ---------- checkpoints: what ends each block ----------
     step is how far along the climb it sits, from the starting level to the goal level. */

  const on = (n) => weeks[n - 1].s[5].d;
  const checks = [
    { id: "t5",  block: 1, week: 8,  d: on(8),  km: 5,       label: "5 km",          step: 0.23, round: 15 },
    { id: "t10", block: 2, week: 16, d: on(16), km: 10,      label: "10 km",         step: 0.47, round: 30 },
    { id: "h1",  block: 3, week: 28, d: on(28), km: 21.0975, label: "Half marathon", step: 0.725, round: 30 },
    { id: "e28", block: 4, week: 35, d: on(35), done: "28 km with the last 5 km steady" },
    { id: "h2",  block: 5, week: 40, d: on(40), km: 21.0975, label: "Half marathon", step: 1, round: 30 }
  ];

  return {
    meta: meta, goals: goals, blocks: blocks, weeks: weeks, checks: checks, gym: gym,
    rehearsal: on(45),

    zones: [
      { z: "R", name: "Recovery",      feel: "Almost too slow",            use: "Sundays",                    fam: "aerobic" },
      { z: "E", name: "Easy and long", feel: "Full sentences",             use: "Most of your running",       fam: "aerobic" },
      { z: "S", name: "Steady",        feel: "Controlled, a few words",    use: "Run finishes. Roughly marathon effort today", fam: "aerobic" },
      { z: "G", name: "Goal pace",     feel: "Easy at 5 km, work by 25",   use: "From week 33",               fam: "quality" },
      { z: "T", name: "Threshold",     feel: "Short phrases only",         use: "Tuesdays, blocks 1 and 3–5", fam: "quality" },
      { z: "I", name: "Interval",      feel: "One or two words",           use: "Tuesdays, from block 2",     fam: "quality" }
    ],

    weekShape: [
      ["Mon", "Rest", "Recover from the weekend."],
      ["Tue", "Quality", "Hills, intervals or threshold. The block decides which."],
      ["Wed", "Gym", "Strength and jumps. Doesn't count as one of the four runs."],
      ["Thu", "Medium-long", "Easy, steady or goal pace."],
      ["Fri", "Rest", "Fresh legs for Saturday."],
      ["Sat", "Long run", "The one run you never skip."],
      ["Sun", "Recovery run", "Slow distance on tired legs."]
    ],

    splits: {
      km: [5, 10, 15, 21.1, 25, 30, 35, 40, 42.195],
      // seconds against an even split at 6:24/km: 9 s/km slow for 5 km, 3 slow to 10, level by
      // halfway, 40 s in hand from 30, and 10 of those to lose at the end
      delta: [45, 60, 30, -3, -20, -40, -40, -40, -30], deltaPace: 384,
      note: "Start slower than feels right. Banking time in the first 10 km is the commonest way to lose the last 10."
    },

    rules: [
      ["Easy means easy", "If you can't talk in full sentences, slow down. Running easy days too fast is what makes the hard days fail."],
      ["Run by effort when it's hot", "Start long runs before 06:30. After 08:00 the same effort is 15–25 s/km slower, and that isn't lost fitness."],
      ["Never jump the long run", "Keep each long run within 10% of your longest in the past 30 days. In a study of 5,205 runners, bigger jumps came with clearly more injuries. The app warns you if a missed week has opened a gap."],
      ["Stop at 3 h 30 min", "No training run goes on longer than that, even if the distance isn't done. Beyond it, recovery eats into the next week. Log what you ran and count it."],
      ["Missed a run? Let it go", "Don't double up. If a week goes wrong, keep Saturday first, then Tuesday, then Thursday, then Sunday."],
      ["Missed more than a week?", "Go back to your last full week and rebuild from there. A test can move. The race can't."],
      ["Fuel from block 4", "Aim for a gel every 25–30 minutes and 400–500 ml of fluid an hour on every run over 20 km. That is eight to ten gels on race day."],
      ["Stop for pain, not for tiredness", "Heavy legs are normal. Sharp or one-sided pain that changes your stride means three days off, then a physio if it's still there."]
    ],

    family: { easy: "aerobic", long: "aerobic", steady: "aerobic", quality: "quality", mp: "quality", test: "quality", race: "quality", gym: "strength", mobility: "strength", rest: "rest" },
    kindLabel: { easy: "Easy", long: "Long", steady: "Steady", quality: "Quality", mp: "Goal pace", test: "Test", race: "Race", gym: "Gym", mobility: "Mobility", rest: "Rest" }
  };
})();

if (typeof module !== "undefined") module.exports = PLAN;
