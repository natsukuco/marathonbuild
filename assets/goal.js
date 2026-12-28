/* The objective and the way there: what the goal takes, where you are now, the target
   itself, the five blocks, and a review of the 2026 block read from your own log. */

(function () {
  "use strict";

  const C = CORE, A = APP, $ = A.$, esc = A.esc;
  const clock = C.fmtClock, hm = C.fmtHm;
  let adding = false, typed = null, problem = "";

  const levelTime = (lv) => FIT.time(lv, FIT.FULL);
  const tests = PLAN.checks.filter((c) => c.km);
  const marathonAt = (step) => { const a = C.startLevel(); return levelTime(a + (FIT.level(FIT.FULL, C.goal()) - a) * step); };
  const gapText = (sec) => (sec < 60 ? sec + "\u00a0s" : clock(sec));
  const latest = () => { const r = C.results(); return r[r.length - 1] || null; };

  /* ---------- the climb ---------- */

  function ladder() {
    const steps = [{ worth: marathonAt(0), top: "Start" }].concat(tests.map((c) => ({
      worth: marathonAt(c.step), top: c.km === FIT.HALF ? "Half" : c.km + " km", time: clock(C.checkTime(c)), d: c.d, st: C.checkState(c)
    })));
    const now = latest();
    let you = "";
    if (now) {
      const w = C.worth(now), last = steps.length - 1;
      let at = w >= steps[0].worth ? 0 : last;
      for (let i = 0; i < last; i++) {
        if (w < steps[i].worth && w >= steps[i + 1].worth) at = i + (steps[i].worth - w) / (steps[i].worth - steps[i + 1].worth);
      }
      you = '<div class="you" style="left:' + (10 + (at / last) * 80).toFixed(1) + '%"><span>You ' + hm(w) + '</span></div>';
    }
    return '<div class="ladder">' + you + '<ol>' + steps.map((s) =>
      '<li class="' + (s.st && s.st.hit ? "hit" : s.st && s.st.time ? "short" : "") + '"><b>' + hm(s.worth) + '</b><i></i>' +
      '<span>' + s.top + '</span>' + (s.time ? '<span class="t">' + s.time + '</span><small>' + A.fmtDate(s.d) + '</small>' : "") + '</li>').join("") +
      '</ol></div><p class="perf-note">Top row: the marathon you\'d be in shape for. Below it: the test that proves it.</p>';
  }

  /* ---------- what a result means ---------- */

  const minutes = (sec) => A.plural(Math.round(sec / 60), "minute");
  // The target on offer nearest to a time, and always slower than the one you have.
  const easier = (sec) => hm(Math.max(C.goal() + 600, C.targets().reduce((a, g) => (Math.abs(g - sec) < Math.abs(a - sec) ? g : a))));

  // A race or time trial outside the plan's own tests: how far is the goal from there?
  // The limits are for a whole year, so they shrink with the tests still to come.
  function openVerdict(r) {
    const w = C.worth(r), g = C.goal(), gap = w - g, name = hm(g);
    if (gap <= 0) return ["good", "You're already in " + hm(w) + " shape.", "Pick a faster target below, or treat " + name + " as a race you can run with something in hand."];
    const left = tests.filter((c) => c.d > r.d), whole = left.length === tests.length;
    const share = Math.max(left.length / tests.length, 0.125), year = gap / share;
    const goalRuns = C.all.filter((s) => s.gp)[0].d, before = left.filter((c) => c.d < goalRuns);
    const decider = before[1] || before[0] || left[0];
    const head = name + " is " + minutes(gap) + " faster. ";
    const next = whole ? "It splits into four tests" + (gap >= 240 ? ", about " + minutes(gap / 4) + " each." : ".")
      : left.length ? "The next checkpoint is a " + A.raceName(left[0].km) + " in " + clock(C.checkTime(left[0])) + " on " + A.fmtDate(left[0].d) + "."
      : "The dress rehearsal is the final check.";
    if (year <= 1200) return ["good", "Within reach this year.", head + next];
    if (year <= 2700) return ["", "Ambitious, but not out of reach.", head + next];
    const real = easier(w - 2400 * share);
    if (year <= 3900 && decider) return ["warn", whole ? "A big ask for one year." : "A big ask from here.", head + real + " is more realistic. " +
      (before.length ? "You don't have to choose yet: goal-pace runs start on " + A.fmtDate(goalRuns) + ", and the " + A.raceName(decider.km) + " on " + A.fmtDate(decider.d) + " will show which one you're on."
        : "Let the " + A.raceName(decider.km) + " on " + A.fmtDate(decider.d) + " decide.")];
    if (gap > 5400) return ["warn", "A goal for later.", head + real + " is a strong target for 2027. Build from there."];
    return ["warn", "Probably a two-year goal.", head + real + " in 2027 and " + name + " the year after is the safer way to get there."];
  }

  function raceVerdict(time) {
    const by = Math.abs(time - C.goal()), name = clock(C.goal());
    if (time <= C.goal()) return ["good", "Objective cleared.", by ? "That's " + gapText(by) + " inside " + name + "." : "Exactly " + name + "."];
    return ["", "Marathon finished.", "That's " + gapText(by) + " over " + name + ". Take two easy weeks before deciding what's next."];
  }

  // After a test: is the climb on schedule, and if not, where does this line end?
  function testVerdict(c, time) {
    const target = C.checkTime(c), over = time / target - 1, name = hm(C.goal());
    const diff = gapText(Math.abs(time - target));
    const lv = FIT.level(c.km, time), L0 = C.startLevel();
    const end = levelTime(L0 + (lv - L0) / c.step);
    const lastTest = c.step === 1;
    if (over <= 0) return ["good", lastTest ? "Race for " + name + "." : "On track for " + name + ".", (over < 0 ? "You beat the checkpoint by " + diff + "." : "You hit the checkpoint exactly.") + (lastTest ? " The dress rehearsal is the final check." : "")];
    if (over <= 0.025) return ["", "Close. Keep " + name + " for now.", "You were " + diff + " over the checkpoint. " + (lastTest ? "Let the dress rehearsal decide." : "One good block closes that.")];
    if (c === tests[0]) return ["warn", "Behind the line for " + name + ".", "You were " + diff + " over. Your paces now follow this result. One 5 km isn't enough to move a target, so wait for the 10 km on " + A.fmtDate(tests[1].d) + "."];
    return ["warn", lastTest ? "This is worth about " + hm(end) + "." : "Behind the line for " + name + ".",
      "You were " + diff + " over. " + (lastTest ? "" : "At this rate you'd race about " + hm(end) + ". ") + "Moving the target to " + easier(end) + " keeps the goal-pace runs honest."];
  }

  // After the dress rehearsal: how the last 14 km felt.
  function rehearsalVerdict(rpe) {
    const g = C.goal(), name = hm(g);
    if (rpe <= 7) return ["good", "Go for " + name + ".", "Controlled at goal pace on tired legs is the best sign there is."];
    if (rpe === 8) return ["", "Keep " + name + ", but start slower.", "Run the first 10 km at " + C.fmtPace(C.goalPace() + 10) + "/km and only speed up if it feels easy."];
    return ["warn", "Move the target to " + hm(g + 600) + ".", "Goal pace was too hard three weeks out. Ten minutes slower gives you a race you can finish strongly."];
  }

  const verdictBox = (v) => '<div class="verdict ' + v[0] + '"><b>' + v[1] + '</b><p>' + v[2] + '</p></div>';

  /* ---------- where you are ---------- */

  function whereYouAre() {
    const r = latest(), e = C.entry(PLAN.rehearsal), raced = r && r.d === PLAN.meta.raceDate;
    if (!r && !adding) {
      return '<div class="ask"><h3>What did you run on 6 December?</h3>' + form(FIT.FULL, PLAN_2026.raceDate) +
        '<p class="perf-note">This sets your starting paces. Until you add it, they assume a ' + hm(PLAN.meta.startTime) + ' marathon. If you didn\'t race, change the distance and date to any recent hard run.</p></div>';
    }
    const c = r && tests.filter((x) => x.d === r.d && x.km === r.km)[0];
    const line = r ? '<div class="result"><span>' + (r.km === FIT.FULL ? "Marathon" : r.km === FIT.HALF ? "Half marathon" : r.km + " km") + ", " + A.fmtDate(r.d) + '</span><b>' + clock(r.time) + '</b>' +
      (r.km > 30 ? "" : '<span>worth about a ' + hm(C.worth(r)) + ' marathon</span>') + '</div>' : "";
    let v = !r ? null : raced ? raceVerdict(r.time) : c ? testVerdict(c, r.time) : openVerdict(r), extra = "";
    if (e && e.done && !raced) {
      const rpe = C.state.rehearsalRpe;
      extra = '<div class="ask"><h3 id="reh-label">Dress rehearsal: how hard were the 14 km at goal pace?</h3><div class="rpe" id="reh-rpe" role="radiogroup" aria-labelledby="reh-label">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => '<button type="button" role="radio" aria-checked="' + (rpe === i) + '" data-reh="' + i + '">' + i + '</button>').join("") + '</div></div>';
      if (rpe) v = rehearsalVerdict(rpe);
    }
    return '<div class="ask"><h3>Where you are</h3>' + line + extra + (v ? verdictBox(v) : "") +
      (adding ? form(10, C.today()) + '<p class="perf-note">Your paces follow the latest result by date.</p>'
        : '<div class="actions">' + (raced ? "" : '<button type="button" class="btn sm ghost" id="add-result">Add a newer result</button>') +
          (r && r.typed ? '<button type="button" class="btn sm ghost" id="drop-result">Remove this one</button>' : r ? '<button type="button" class="btn sm ghost" data-log="' + r.d + '">Correct it</button>' : "") + '</div>') + '</div>';
  }

  function form(km, d) {
    const f = typed || { km: km, d: d, time: "" };
    return '<div class="fields">' +
      '<label for="res-km">Distance<select id="res-km">' + Object.keys(C.DISTANCES).sort((a, b) => b - a).map((k) =>
        '<option value="' + k + '"' + (+k === f.km ? " selected" : "") + '>' + C.DISTANCES[k] + '</option>').join("") + '</select></label>' +
      '<label for="res-d">Date<input type="date" id="res-d" value="' + esc(f.d) + '" max="' + C.today() + '"></label>' +
      '<label for="res-time">Time<input type="text" id="res-time" inputmode="text" autocomplete="off" placeholder="' + (f.km > 20 ? "h:mm:ss" : "mm:ss") + '" value="' + esc(f.time) + '"></label>' +
      '<button type="button" class="btn primary" id="res-save">Save result</button>' +
      (adding ? '<button type="button" class="btn ghost" id="res-cancel">Cancel</button>' : "") + '</div>' +
      '<p class="err" id="res-error" role="alert"' + (problem ? "" : " hidden") + '>' + esc(problem) + '</p>';
  }

  function saveResult() {
    const f = typed, sec = C.parseTime(f.time, f.km), pace = sec / f.km;
    problem = !sec ? "Type the time like 4:41:20 or 52:10." : pace < 150 || pace > 900 ? "That works out at " + C.fmtPace(pace) + "/km. Check the time and distance."
      : !/^\d{4}-\d\d-\d\d$/.test(f.d) || f.d > C.today() ? "Pick the date you ran it." : "";
    if (problem) { renderObjective(); $("res-time").focus(); return; }
    const s = C.byDate[f.d];
    if (f.d === PLAN_2026.raceDate && f.km === FIT.FULL) {
      const e = C.entry(f.d) || {};
      C.state.log[f.d] = Object.assign({ src: "manual" }, e, { done: true, km: e.km >= 40 ? e.km : 42.2, time: sec });
    } else if (s && s.test === f.km) {
      const e = C.entry(f.d) || {};
      C.state.log[f.d] = Object.assign({ src: "manual", km: s.km }, e, { done: true, test: sec });
    } else {
      C.state.results = C.state.results.filter((r) => !(r.d === f.d && r.km === f.km)).concat({ d: f.d, km: f.km, time: sec });
    }
    adding = false; typed = null;
    C.save();
    A.renderAll();
  }

  /* ---------- the panel ---------- */

  function renderObjective() {
    const g = C.goal(), r = latest(), raced = r && r.d === PLAN.meta.raceDate, on = C.targets();
    $("target-sub").textContent = A.fmtDayDate(PLAN.meta.raceDate);
    $("target-body").innerHTML =
      '<div class="goal-now"><b>' + clock(g) + '</b><span>' + C.fmtPace(C.goalPace()) + "/km for 42.2 km in " + PLAN.meta.city + '</span></div>' +
      ladder() + whereYouAre() +
      (raced ? "" : '<div class="ask"><h3>Target</h3><div class="opts" style="--n:' + (on.length > 6 ? Math.ceil(on.length / 2) : on.length) + '">' + on.map((o) =>
        '<button type="button" class="opt" aria-pressed="' + (o === g) + '" data-goal="' + o + '">' + hm(o) + '</button>').join("") + '</div>' +
      '<p class="perf-note">Changes goal pace, race splits and every checkpoint. Easy, threshold and interval paces come from your results.</p>' +
      '<p class="perf-note">' + PLAN.meta.raceDateNote + '</p></div>');
  }

  /* ---------- training blocks ---------- */

  function goalLine(c, label) {
    const st = c ? C.checkState(c) : { done: C.isDone(PLAN.meta.raceDate) };
    let text = label, tone = "";
    if (c && c.km) {
      text = A.raceName(c.km) + " in " + clock(st.target);
      if (st.time) {
        const by = Math.abs(st.time - st.target);
        text = A.raceName(c.km) + " in " + clock(st.time) + " (" + (by ? gapText(by) + (st.hit ? " inside" : " over") : "on target") + ")";
        tone = st.hit ? "good" : "warn";
      }
    } else if (st.done) tone = "good";
    const d = c ? c.d : PLAN.meta.raceDate;
    const need = c && c.km && !st.time && d <= C.today();
    return '<li class="' + tone + '"><span>' + text.charAt(0).toUpperCase() + text.slice(1) + '</span><b>' + A.fmtDate(d) + '</b>' +
      (need ? '<button type="button" class="btn sm" data-log="' + d + '">Add your time</button>' : "") + '</li>';
  }

  function renderBlocks() {
    const t = C.today();
    $("blocks-sub").textContent = "4 runs a week";
    $("blocks-body").innerHTML = PLAN.blocks.map((b) => {
      const st = C.blockState(b), weeks = PLAN.weeks.slice(b.from - 1, b.to);
      const hit = weeks.reduce((a, w) => a + C.weekHit(w).hit, 0), due = weeks.reduce((a, w) => a + C.weekHit(w).due, 0);
      const n = C.weekOf(t), here = t >= b.start && t <= b.end;
      const chip = st === "cleared" ? "Cleared" : here ? "Week " + (n - b.from + 1) + " of " + weeks.length : st === "open" ? "Not cleared" : b.n === 1 ? "Next" : "";
      const goals = PLAN.checks.filter((c) => c.block === b.n).map((c) => goalLine(c, c.done)).join("") +
        (b.n === 5 ? goalLine(null, "marathon in " + clock(C.goal())) : "");
      return '<article class="block ' + st + (here ? " here" : "") + '">' +
        '<header><h3><i>' + b.n + '</i>' + b.name + '</h3>' +
        '<button type="button" class="btn sm ghost" data-go="' + (here ? n : b.from) + '" aria-label="Show the weeks of block ' + b.n + ", " + b.name + '">Weeks ' + b.from + "–" + b.to + '</button></header>' +
        '<p class="facts">' + (chip ? '<span class="tag">' + chip + '</span>' : "") + '<span>' + A.fmtDate(b.start) + " – " + A.fmtDate(b.end) + '</span><span>' +
          b.minKm + "–" + b.maxKm + ' km a week</span><span>longest run ' + b.longest + ' km</span></p>' +
        '<p>' + b.focus + '</p><ul class="ends">' + goals + '</ul>' +
        (hit ? '<div class="bar" role="img" aria-label="' + hit + " of " + due + ' runs done"><i style="width:' + Math.round((hit / due) * 100) + '%"></i></div>' : "") + '</article>';
    }).join("");
  }

  /* ---------- the 2026 review ---------- */

  function renderReview() {
    const done = C.doneList(C.past), runs = done.filter((r) => C.isRun(r.s));
    const show = done.length > 0 && C.today() < PLAN.blocks[1].start;
    $("review").hidden = !show;
    if (!show) return;

    const due = C.past.filter(C.isRun), pct = Math.round((runs.length / due.length) * 100);
    const km = Math.round(runs.reduce((a, r) => a + (r.e.km || 0), 0)), planKm = Math.round(due.reduce((a, s) => a + (s.km || 0), 0));
    const longs = due.filter((s) => s.kind === "long" && s.km >= 25), longsDone = longs.filter((s) => C.kmOf(s.d) >= s.km * 0.9).length;
    const easy = runs.filter((r) => C.isPlain(r.s) && r.e.km > 0 && r.e.time > 0), kept = easy.filter(C.kept).length;
    const oldGoal = (C.state.before && C.state.before.goal) || PLAN_2026.goalSeconds;
    const blocks = runs.filter((r) => r.e.mp > 0), onPace = blocks.filter((r) => r.e.mp <= oldGoal / PLAN.meta.distance + 3).length;
    const tile = (v, unit, label, tone) => '<div class="tile ' + (tone || "") + '"><b>' + v + (unit === "%" ? "%" : unit ? '<i>' + unit + '</i>' : "") + '</b><span>' + label + '</span></div>';

    const say = [];
    const race = C.results().filter((r) => r.d === PLAN_2026.raceDate && r.km === FIT.FULL)[0];
    if (race) say.push("You ran <b>" + clock(race.time) + "</b> against a target of " + clock(oldGoal) + ".");
    if (runs.length < 10) say.push("Only " + A.plural(runs.length, "run") + " from 2026 " + (runs.length === 1 ? "is" : "are") + " logged here, so there isn't enough to judge the block by.");
    else {
      say.push(pct >= 85 ? "You did " + pct + "% of the planned runs. That consistency is what the new target is built on."
        : pct >= 60 ? "You did " + pct + "% of the planned runs. Getting that above 85% is worth more than any single session."
        : "You did " + pct + "% of the planned runs. In 2027 the first job is turning up four times a week, even if you cut a run short.");
      if (easy.length >= 5) {
        say.push(kept / easy.length >= 0.8 ? kept + " of " + easy.length + " easy runs were kept easy. Keep doing that."
          : (easy.length - kept) + " of " + easy.length + " easy runs were more than 20 s/km too fast. Slowing those down is the cheapest improvement you have.");
      }
      if (blocks.length >= 3) say.push(onPace + " of " + blocks.length + " goal-pace sessions were on target.");
    }
    $("review-body").innerHTML = '<div class="tiles">' +
      tile(pct, "%", runs.length + " of " + due.length + " runs done", pct >= 85 ? "good" : pct >= 60 ? "" : "warn") +
      tile(km, "km", "of " + planKm + " planned") +
      tile(longsDone + "/" + longs.length, "", "long runs of 25 km or more") + '</div>' +
      '<p class="perf-note">' + say.join(" ") + '</p>' +
      '<p class="perf-note">Your level, XP and achievements carry over. Rank restarts at E, because it now follows the five blocks.</p>';
  }

  /* ---------- wiring ---------- */

  function init() {
    // Keep what has been typed if something else on the page redraws this panel.
    const read = () => { typed = { km: +$("res-km").value, d: $("res-d").value, time: $("res-time").value.trim() }; };
    $("target-body").addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.goal) { C.state.goal = +b.dataset.goal; C.save(); A.renderAll(); }
      else if (b.dataset.reh) { const v = +b.dataset.reh; C.state.rehearsalRpe = C.state.rehearsalRpe === v ? undefined : v; C.save(); A.renderAll(); }
      else if (b.id === "add-result") { adding = true; typed = null; problem = ""; renderObjective(); $("res-time").focus(); }
      else if (b.id === "res-save") { read(); saveResult(); }
      else if (b.id === "res-cancel") { adding = false; typed = null; problem = ""; renderObjective(); }
      else if (b.id === "drop-result") {
        const r = latest();
        C.state.results = C.state.results.filter((x) => !(x.d === r.d && x.km === r.km));
        C.save();
        A.renderAll();
      }
    });
    $("target-body").addEventListener("input", (ev) => { if (/^res-/.test(ev.target.id)) read(); });
  }

  A.keep("result", { get: () => (typed ? { adding: adding, typed: typed } : null), set: (v) => { adding = v.adding; typed = v.typed; } });
  A.onStart(init);
  A.onRender(renderObjective);
  A.onRender(renderBlocks);
  A.onRender(renderReview);
})();
