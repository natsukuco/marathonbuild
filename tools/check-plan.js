/* Checks assets/plan.js after an edit:  node tools/check-plan.js
   Dates, four runs in every week, repetitions that fit inside their run, the two load
   limits the plan is built on (no run more than 10% longer than the longest of the 30
   days before it, no week more than 13% above the best of the last four), and how long
   the hardest sessions last for someone who starts at meta.startTime. */

const fs = require("fs"), path = require("path"), vm = require("vm");
const box = {};
const read = (f) => fs.readFileSync(path.join(__dirname, "../assets", f), "utf8");
vm.runInNewContext(read("plan.js") + read("fitness.js") + ";this.PLAN = PLAN; this.FIT = FIT;", box);
const PLAN = box.PLAN, FIT = box.FIT;

const at = (d) => Date.parse(d + "T00:00:00Z"), day = (d) => new Date(at(d)).getUTCDay();
const isRun = (s) => !["rest", "gym", "mobility"].includes(s.kind);
const pct = (x) => (x * 100).toFixed(1) + "%";
const problems = [];
const need = (ok, msg) => { if (!ok) problems.push(msg); };

const all = PLAN.weeks.flatMap((w) => w.s), race = all[all.length - 1];
need(day(PLAN.meta.startDate) === 1, "startDate is not a Monday");
need(race.d === PLAN.meta.raceDate && race.kind === "race", "the last session is " + race.d + ", not the race on " + PLAN.meta.raceDate);
all.forEach((s, i) => need(!i || at(s.d) - at(all[i - 1].d) === 86400000, "gap in the calendar at " + s.d));

PLAN.weeks.forEach((w) => {
  need(w.s.filter(isRun).length === 4, "week " + w.n + " has " + w.s.filter(isRun).length + " runs");
  w.s.filter(isRun).forEach((s) => need(s.km > 0 && !(s.set > s.km + 1e-9), s.d + ", " + s.t + ": the session needs " + s.set + " km and the run is " + s.km + " km"));
});

// The week before the start counts as one easy run of meta.leadIn km.
const runs = [{ d: new Date(at(PLAN.meta.startDate) - 2 * 86400000).toISOString().slice(0, 10), km: PLAN.meta.leadIn, t: "lead-in" }].concat(all.filter(isRun));
let longest = 0;
runs.forEach((s, i) => {
  const before = runs.slice(0, i).filter((p) => at(s.d) - at(p.d) <= 30 * 86400000).map((p) => p.km);
  if (!before.length || s.kind === "race") return;
  const up = s.km / Math.max(...before) - 1;
  longest = Math.max(longest, up);
  need(up <= 0.1 + 1e-9, s.d + ": " + s.km + " km is " + pct(up) + " over the longest run of the last 30 days");
});

let volume = 0;
PLAN.weeks.forEach((w, i) => {
  if (!i || w.race) return;
  const up = w.km / Math.max(...PLAN.weeks.slice(Math.max(0, i - 4), i).map((x) => x.km)) - 1;
  volume = Math.max(volume, up);
  need(up <= 0.13, "week " + w.n + " is " + pct(up) + " above the best of the last four weeks");
});

// Minutes, if every test lands on the climb from meta.startTime to the goal.
const from = FIT.level(FIT.FULL, PLAN.meta.startTime), to = FIT.level(FIT.FULL, PLAN.meta.goalSeconds);
const most = { rep: 0, threshold: 0, run: 0 };
PLAN.weeks.forEach((w) => {
  const last = PLAN.checks.filter((c) => c.km && c.week < w.n).pop(), lv = from + (to - from) * (last ? last.step : 0);
  const mid = (z) => FIT.zone(lv, z).reduce((a, p) => a + p / 120, 0), hard = (s) => s.hard || 0;
  w.s.forEach((s) => {
    const metres = /×\s(\d+)\sm$/.exec(s.t);
    if (metres) most.rep = Math.max(most.rep, (metres[1] / 1000) * mid("I"));
    if (s.p === "{T}") most.threshold = Math.max(most.threshold, s.hard * mid("T"));
    if (s.kind === "long") most.run = Math.max(most.run, (s.km - hard(s)) * mid("E") + hard(s) * (s.gp ? PLAN.meta.goalSeconds / FIT.FULL / 60 : mid("S")));
  });
});
need(most.rep <= 5, "an interval rep takes " + most.rep.toFixed(1) + " min");
need(most.threshold <= 40, "a session has " + Math.round(most.threshold) + " min at threshold");
need(most.run <= PLAN.meta.maxRun / 60, "a long run takes " + Math.round(most.run) + " min");

PLAN.blocks.forEach((b) => console.log(b.n + " " + b.name.padEnd(10) + " weeks " + (b.from + "–" + b.to).padEnd(6) + " " + b.start + " to " + b.end + "  " + b.minKm + "–" + b.maxKm + " km a week, longest " + b.longest + " km"));
console.log(PLAN.weeks.length + " weeks, " + all.filter(isRun).length + " runs, " + Math.round(all.reduce((a, s) => a + (s.km || 0), 0)) + " km. Biggest steps: " + pct(longest) + " for one run, " + pct(volume) + " for a week.");
console.log("From a " + PLAN.meta.startTime / 3600 + ":00 start: longest interval rep " + most.rep.toFixed(1) + " min, most threshold work " + Math.round(most.threshold) + " min, longest run " + Math.round(most.run) + " min.");
console.log(problems.length ? problems.map((p) => "✗ " + p).join("\n") : "All checks pass.");
process.exit(problems.length ? 1 : 0);
