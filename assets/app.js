/* The page itself: status, today's session, the quest log, the volume chart, the
   reference tables, the log dialog and backup. The objective and the blocks are in
   goal.js, attributes and achievements in quest.js, analysis in perf.js, files in import.js. */

const APP = (function () {
  "use strict";

  const C = CORE, META = PLAN.meta, WEEKS = PLAN.weeks;
  const $ = (id) => document.getElementById(id);
  const hooks = [], starters = [];

  /* ---------- text ---------- */

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dateAs = (d, o) => C.parse(d).toLocaleDateString("en-GB", o);
  const fmtDay = (d) => dateAs(d, { weekday: "short" });
  const fmtDate = (d) => dateAs(d, { day: "numeric", month: "short" });
  const fmtDayDate = (d) => fmtDay(d) + " " + fmtDate(d);
  const fmtLong = (d) => dateAs(d, { weekday: "long", day: "numeric", month: "long" });
  const fmtRange = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? C.parse(a).getDate() + "–" + fmtDate(b) : fmtDate(a) + " – " + fmtDate(b));
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
  const kmText = (km) => (Math.round(km * 10) / 10) + "\u00a0km";
  // To the nearest five minutes: "3 h 20 min".
  const hoursText = (sec) => { const m = Math.round(sec / 300) * 5; return Math.floor(m / 60) + "\u00a0h" + (m % 60 ? "\u00a0" + (m % 60) + "\u00a0min" : ""); };
  const raceName = (km) => (km === FIT.HALF ? "half marathon" : km === FIT.FULL ? "marathon" : km + " km");

  function paceText(s) {
    if (s.season === 2026) return s.p ? s.p + "/km" : "";
    if (s.p) return C.fill(s.p, s.week) + "/km";
    return s.z ? C.zonePace(s.z, s.week) + "/km" : "";
  }
  const how = (s) => (s.season === 2026 ? "" : C.fill(s.x, s.week) + (C.tooLong(s) ? (s.x ? " " : "") + "Stop at " + hoursText(META.maxRun) + ", even if you're short of the distance." : ""));
  const longText = (s) => (C.tooLong(s) ? hoursText(META.maxRun) + " at most" : C.longTime(s) ? "about " + hoursText(C.longTime(s)) : "");
  const checkOf = (s) => PLAN.checks.filter((c) => c.d === s.d && c.km)[0];

  function logLine(s, e) {
    const bits = [];
    if (e.km) bits.push(kmText(e.km));
    if (e.time) bits.push(C.fmtClock(e.time));
    if (e.km && e.time) bits.push(C.fmtPace(e.time / e.km) + "/km");
    if (e.test && s.test) bits.push(raceName(s.test) + " in " + C.fmtClock(e.test));
    if (e.mp) bits.push("goal pace " + C.fmtPace(e.mp) + "/km");
    if (e.rpe) bits.push("RPE " + e.rpe);
    if (e.act) bits.push(esc(e.act));
    if (e.note) bits.push(esc(e.note));
    return bits.join(" · ") || "done";
  }

  /* ---------- status ---------- */

  function renderStatus() {
    const t = C.today(), n = C.weekOf(t), b = C.blockOf(n), x = C.totals(), r = C.rank();
    const left = C.daysBetween(t, META.raceDate), toStart = C.daysBetween(t, META.startDate);
    const total = WEEKS.length * 7;
    const pct = Math.round((Math.min(Math.max(-toStart, 0), total) / total) * 100);

    $("strip").innerHTML =
      '<div class="wtitle">Status</div>' +
      '<div class="status-top">' +
        '<div class="rank' + (r === "S" || r === "A" ? " gold" : "") + '" role="img" aria-label="Rank ' + r + '"><b>' + r + '</b></div>' +
        '<div class="status-id"><span class="lv">Level <i>' + x.level + '</i></span>' +
          '<span class="who">Goal ' + C.fmtHm(C.goal()) + " at " + C.fmtPace(C.goalPace()) + '/km</span></div>' +
        '<div class="status-clock"><b>' + Math.max(left, 0) + '</b><span>' +
          (left > 0 ? (left === 1 ? "day left" : "days left") : left === 0 ? "race day" : "race done") + '</span></div>' +
      '</div>' +
      '<div class="meter"><div class="bar"><i style="width:' + x.into + '%"></i></div>' +
        '<div class="legend-row"><span><b>' + x.xp.toLocaleString("en-GB") + '</b> XP, ' + (x.need - x.into) + ' to level ' + (x.level + 1) + '</span>' +
        '<span><b>' + Math.round(x.km).toLocaleString("en-GB") + '</b> km logged</span></div></div>' +
      '<div class="meter"><div class="bar gold"><i style="width:' + pct + '%"></i></div>' +
        '<div class="legend-row">' + (toStart > 0
          ? '<span>Block 1 starts <b>' + fmtDayDate(META.startDate) + '</b></span><span><b>' + WEEKS.length + '</b> weeks</span>'
          : '<span>Block <b>' + b.n + '</b> ' + b.name + '</span><span>week <b>' + n + '</b> of ' + WEEKS.length + '</span>') +
        '</div></div>' +
      '<nav class="tabs" aria-label="Jump to">' + [["weekpanel", "Week"], ["target", "Goal"], ["blocks", "Blocks"], ["stats", "Stats"], ["archive", "Paces"]].map((x) =>
        '<button type="button" data-jump="' + x[0] + '">' + x[1] + '</button>').join("") + '</nav>';
  }

  /* ---------- today ---------- */

  const li = (label, value) => '<li><span>' + label + '</span><b>' + value + '</b></li>';
  const brief = (s) => fmtDayDate(s.d) + " · " + esc(s.t) + (s.km ? ", " + kmText(s.km) : "");

  function targetText(s) {
    const c = checkOf(s);
    if (!c) return "";
    const t = C.checkTime(c);
    return raceName(c.km) + " in " + C.fmtClock(t) + " (" + C.fmtPace(t / c.km) + "/km)";
  }

  function renderToday() {
    const el = $("today"), t = C.today(), cur = C.currentSession(), s = cur.s;
    el.className = "today";

    if (t < META.startDate) {
      const days = C.daysBetween(t, META.startDate);
      el.innerHTML = '<div class="wtitle">Daily Quest</div>' +
        '<div class="quest-head"><h2>Before block 1</h2><span class="when"><b>Starts in ' + plural(days, "day") + '</b><br>' + fmtLong(META.startDate) + '</span></div>' +
        '<p class="brief">Until then, run easy two or three times a week and build to about ' + META.leadIn +
        ' km at the weekend. That way the first long run isn\'t a jump.</p>' +
        '<ul class="objectives">' + li("First run", brief(C.current[0])) + li("First long run", brief(WEEKS[0].s[5])) + '</ul>' +
        (C.results().length ? "" : '<div class="actions"><button type="button" class="btn primary" data-jump="target">Add your 6 December result</button></div>');
      return;
    }

    if (!s) {
      const e = C.entry(META.raceDate);
      const km = C.current.reduce((a, x) => a + C.kmOf(x.d), 0);
      el.classList.add("cleared");
      el.innerHTML = '<div class="wtitle">Raid Complete</div><div class="quest-head"><h2>' +
        (e && e.time ? "Marathon in " + C.fmtClock(e.time) : "The plan is finished") + '</h2></div>' +
        '<p class="brief">' + Math.round(km).toLocaleString("en-GB") + ' km logged since January.</p>' +
        (e && e.time ? "" : '<div class="actions"><button type="button" class="btn primary" data-log="' + META.raceDate + '">Log your race</button></div>');
      return;
    }

    const w = WEEKS[s.week - 1], e = C.entry(s.d), done = C.isDone(s.d);
    const away = C.daysBetween(t, s.d);
    const when = '<span class="when"><b>' + (cur.when === "today" ? "Today" : away === 1 ? "Tomorrow" : "In " + plural(away, "day")) +
      '</b><br>' + fmtLong(s.d) + '</span>';
    const block = w.block + " " + w.phase + ", week " + s.week + " of " + WEEKS.length;
    const next = C.nextRun(s.d);

    if (s.kind === "rest") {
      el.innerHTML = '<div class="wtitle">Rest Day</div><div class="quest-head"><h2>Rest</h2>' + when + '</div>' +
        '<p class="brief">Legs rebuild on the days you do nothing.</p>' +
        '<ul class="objectives">' + (next ? li("Next run", brief(next)) : "") + li("Block", block) + '</ul>';
      return;
    }

    const items = [];
    if (s.km) items.push(li("Distance", kmText(s.km)));
    if (longText(s)) items.push(li("Time", longText(s)));
    if (s.test) items.push(li("Target", targetText(s)));
    else if (paceText(s)) items.push(li(s.kind === "quality" || s.kind === "mp" ? "Fast part" : "Pace", paceText(s)));
    if (s.kind === "gym") gymPhase(s.week).lifts.forEach((l) => { const p = l.split(": "); items.push(li(esc(p[0]), esc(p[1]))); });
    items.push(li("Block", block));

    const cap = !done && C.cap(s);
    const timed = s.test || s.kind === "race";
    if (done) el.classList.add("cleared");
    el.innerHTML =
      '<div class="wtitle">' + (s.kind === "race" ? "Final Objective" : s.test ? "Checkpoint" : "Daily Quest") + (done ? ' <span class="sub">cleared</span>' : "") + '</div>' +
      '<div class="quest-head"><h2>' + esc(s.t) + '</h2>' + when + '</div>' +
      (how(s) ? '<p class="brief">' + how(s) + '</p>' : "") +
      '<ul class="objectives">' + items.join("") + '</ul>' +
      (cap ? '<p class="penalty">Your longest logged run in the last 30 days is ' + kmText(cap.longest) + ". Keep this one to about " +
        cap.max + " km, then build back up.</p>" : "") +
      (done ? '<p class="logged">' + logLine(s, e) + '</p>' : "") +
      '<div class="actions">' +
        (done || timed ? "" : '<button type="button" class="btn primary" data-toggle="' + s.d + '">Clear quest</button>') +
        '<button type="button" class="btn ' + (timed && !done ? "primary" : "ghost") + '" data-log="' + s.d + '">' +
          (done ? "Edit log" : timed ? "Log your time" : "Log details") + '</button>' +
      '</div>';
  }

  const gymPhase = (n) => PLAN.gym.filter((g) => n >= g.from && n <= g.to)[0] || PLAN.gym[PLAN.gym.length - 1];

  /* ---------- quest log ---------- */

  const noResult = "These paces assume a " + C.fmtHm(META.startTime) + " marathon until you add a result.";

  const selected = () => (C.state.week >= 1 && C.state.week <= WEEKS.length ? C.state.week : C.weekOf(C.today()));
  let railAt = 0;

  function renderRail() {
    const rail = $("rail"), sel = selected(), keep = rail.scrollLeft;
    rail.innerHTML = PLAN.blocks.map((b) =>
      '<div class="rail-block" role="group" aria-label="Block ' + b.n + ", " + b.name + '"><span>' + b.n + " " + b.name + '</span><div>' +
      WEEKS.slice(b.from - 1, b.to).map((w) =>
        '<button type="button"' + (C.weekFull(w) ? ' class="complete"' : "") + ' data-week="' + w.n + '" aria-pressed="' + (w.n === sel) +
        '" aria-label="Week ' + w.n + ", " + (w.race ? "race week" : w.km + " km") + (C.weekFull(w) ? ", complete" : "") + '"><b>' + w.n + '</b><small>' +
        (w.race ? "RACE" : w.test ? "TEST" : w.km + "k") + '</small></button>').join("") + '</div></div>').join("");
    if (railAt === sel) { rail.scrollLeft = keep; return; }
    const b = rail.querySelector('[aria-pressed="true"]');
    rail.scrollLeft = b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2;
    railAt = sel;
  }

  function dayRow(s, t) {
    const e = C.entry(s.d), done = C.isDone(s.d), rest = s.kind === "rest";
    const facts = [s.km ? kmText(s.km) : "", s.test ? "target " + C.fmtClock(C.checkTime(checkOf(s)))
      : (s.kind === "quality" || s.kind === "mp") && s.p ? "fast part " + paceText(s) : paceText(s),
      longText(s)].filter(Boolean).join(" · ");
    return '<div class="day fam-' + PLAN.family[s.kind] + (done ? " done" : "") + (s.d === t ? " is-today" : "") + '">' +
      '<div class="when"><b>' + fmtDay(s.d) + '</b>' + fmtDate(s.d) + '</div>' +
      '<div class="what">' + (rest ? '<strong>Rest</strong>'
        : '<button type="button" class="open" data-log="' + s.d + '" aria-label="' + (done ? "Edit" : "Log") + " " + esc(s.t) + ", " + fmtDate(s.d) + '"><strong>' + esc(s.t) + '</strong></button>') +
        (how(s) ? '<span>' + how(s) + '</span>' : "") +
        (facts ? '<div class="pacing">' + facts + '</div>' : "") +
        (done ? '<div class="logged">' + logLine(s, e) + '</div>' : "") + '</div>' +
      (rest ? "" : '<button type="button" class="tick" data-toggle="' + s.d + '" aria-pressed="' + done + '" aria-label="' +
        (done ? "Done" : "Mark done") + ": " + esc(s.t) + ", " + fmtDate(s.d) + '"><span>' + (done ? "✓" : "◇") + '</span></button>') +
      '</div>';
  }

  function renderWeek() {
    const n = selected(), w = WEEKS[n - 1], t = C.today(), hit = C.weekHit(w), km = C.weekKm(w), lv = C.levelFor(n);
    $("week-sub").textContent = "Week " + n + " of " + WEEKS.length;
    const tag = w.race ? "Race week" : w.test ? "Test week" : w.taper ? "Taper" : w.cutback ? "Easier week" : "";
    $("weekhead").innerHTML = '<h2>Week ' + n + '</h2><span class="eyebrow">' + w.phase + '</span>' +
      (tag ? '<span class="tag' + (w.race || w.test ? " peak" : "") + '">' + tag + '</span>' : "") +
      '<span class="km"><span>' + fmtRange(w.from, w.to) + '</span><span>' + w.km + ' km planned</span>' +
      (km ? '<i>' + Math.round(km) + ' km done</i>' : "") + '<span>' + hit.hit + "/" + hit.due + ' runs</span></span>';
    const notes = [];
    if (w.note) notes.push(esc(w.note));
    if (lv.test) notes.push("These paces assume the " + raceName(lv.test.km) + " in " + C.fmtClock(C.checkTime(lv.test)) + " on " +
      fmtDate(lv.test.d) + ". They will follow your real result.");
    else if (!lv.from) notes.push(noResult);
    $("weeknote").innerHTML = notes.join("<br>");
    $("weeknote").hidden = !notes.length;
    $("days").innerHTML = w.s.map((s) => dayRow(s, t)).join("");
    $("jump-btn").hidden = n === C.weekOf(t);
  }

  /* ---------- weekly volume ---------- */

  function renderChart() {
    const box = $("chart"), W = Math.max(260, box.clientWidth || 328), H = 178;
    const left = 24, top = 20, base = H - 34, max = 70, sel = selected();
    const slot = (W - left) / WEEKS.length, bw = Math.min(24, slot - 2), r = Math.min(4, bw / 2);
    const y = (v) => base - (v / max) * (base - top);
    const at = (n) => left + slot * (n - 1);
    // rounded at the top, square on the baseline
    const bar = (cls, n, v) => {
      const x = at(n) + (slot - bw) / 2, h = base - y(v), c = Math.min(r, h);
      return '<path class="' + cls + '" d="M' + x.toFixed(2) + " " + base + "v" + (c - h).toFixed(2) + "q0 " + (-c) + " " + c + " " + (-c) +
        "h" + (bw - 2 * c).toFixed(2) + "q" + c + " 0 " + c + " " + c + "v" + (h - c).toFixed(2) + 'z"/>';
    };
    const text = (cls, x, yy, anchor, v) => '<text class="' + cls + '" x="' + x.toFixed(1) + '" y="' + yy.toFixed(1) + '" text-anchor="' + anchor + '">' + v + '</text>';
    const out = [];

    [0, 20, 40, 60].forEach((v) => {
      out.push('<line class="' + (v ? "c-grid" : "c-axis") + '" x1="' + left + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/>');
      out.push(text("c-lbl", left - 6, y(v) + 3.5, "end", v));
    });
    out.push(text("c-lbl", left - 6, y(60) - 11, "end", "km"));

    const peak = WEEKS.reduce((a, w) => (!w.race && w.km > a.km ? w : a), { km: 0 });
    WEEKS.forEach((w) => {
      const done = Math.min(C.weekKm(w), max);
      out.push(bar("c-track" + (w.n === sel ? " sel" : ""), w.n, w.km));
      if (done > 0) out.push(bar("c-done", w.n, done));
    });
    if (Math.abs(peak.n - sel) > 3) out.push(text("c-lbl", at(peak.n) + slot / 2, y(peak.km) - 6, "middle", peak.km));
    // the label clears the bars either side of it, not only its own
    const cur = WEEKS[sel - 1], x = at(sel) + slot / 2;
    const near = WEEKS.filter((w) => Math.abs(w.n - sel) * slot < 11).reduce((a, w) => Math.max(a, w.km, Math.min(C.weekKm(w), max)), 0);
    out.push(text("c-val", Math.max(left + 8, Math.min(W - 8, x)), y(near) - 6, "middle", cur.km));

    PLAN.blocks.forEach((b) => {
      const a = at(b.from), z = at(b.to) + slot;
      if (b.n > 1) out.push('<line class="c-grid" x1="' + a + '" x2="' + a + '" y1="' + base + '" y2="' + (H - 4) + '"/>');
      out.push(text("c-lbl" + (b.n === cur.block ? " on" : ""), (a + z) / 2, base + 14, "middle", b.n));
      out.push(text("c-lbl" + (b.n === cur.block ? " on" : ""), (a + z) / 2, base + 27, "middle", b.name.length * 5.9 > z - a ? b.name.slice(0, 5) + "." : b.name));
    });

    WEEKS.forEach((w) => out.push('<rect x="' + at(w.n).toFixed(2) + '" y="0" width="' + slot.toFixed(2) + '" height="' + H +
      '" fill="transparent" data-week="' + w.n + '"><title>Week ' + w.n + ": " + w.km + " km planned" +
      (C.weekKm(w) ? ", " + Math.round(C.weekKm(w)) + " km done" : "") + '</title></rect>'));

    box.innerHTML = '<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Planned and logged distance for each of the ' +
      WEEKS.length + ' weeks. The biggest is week ' + peak.n + " at " + peak.km + ' km. The same numbers are in the quest log.">' + out.join("") + '</svg>';
    const got = C.weekKm(cur);
    $("chart-now").innerHTML = "Week " + sel + ", " + fmtRange(cur.from, cur.to) + ": <b>" + cur.km + " km</b> planned" +
      (got ? ", <b>" + Math.round(got) + " km</b> done" : "") + ".";
  }

  /* ---------- reference ---------- */

  let tab = "zones";

  function pacesFrom(n) {
    const lv = C.levelFor(n);
    if (lv.test) return "This week's paces assume the " + raceName(lv.test.km) + " in " + C.fmtClock(C.checkTime(lv.test)) + " on " + fmtDate(lv.test.d) + ".";
    if (lv.from) return "Your paces come from your latest result, a " + raceName(lv.from.km) + " in " + C.fmtClock(lv.from.time) + " on " + fmtDate(lv.from.d) + ".";
    return noResult;
  }

  const REF = {
    zones() {
      const n = C.weekOf(C.today()), last = WEEKS.length, ahead = !!C.levelFor(last).test;    // is there a test still to come?
      return '<div class="scroll"><table><thead><tr><th>Pace per km</th><th class="n">Now</th>' + (ahead ? '<th class="n">October</th>' : "") + '</tr></thead><tbody>' +
        PLAN.zones.map((z) => '<tr><td class="fam-' + z.fam + '"><span class="swatch"></span>' + z.name + '<small>' + z.feel + ". " + z.use + '.</small></td>' +
          '<td class="n">' + C.zonePace(z.z, n) + '</td>' + (ahead ? '<td class="n dim">' + C.zonePace(z.z, last) + '</td>' : "") + '</tr>').join("") + '</tbody></table></div>' +
        '<p class="perf-note">' + pacesFrom(n) + (ahead ? " October is where they should be after the last half-marathon test." : "") + ' In the heat, run the feel and let the pace drift.</p>';
    },
    splits() {
      const g = C.goal(), scale = (g / META.distance) / PLAN.splits.deltaPace, end = PLAN.splits.km.length - 1;
      return '<div class="scroll"><table><thead><tr><th>Split</th><th class="n">Even pace</th><th class="n">Do this</th></tr></thead><tbody>' +
        PLAN.splits.km.map((km, i) => {
          const even = (g * km) / META.distance;
          return '<tr' + (i === end ? ' class="total"' : "") + '><td>' + (i === end ? "Finish" : km + " km") + '</td><td class="n dim">' + C.fmtClock(even) +
            '</td><td class="n">' + C.fmtClock(even + PLAN.splits.delta[i] * scale) + '</td></tr>';
        }).join("") + '</tbody></table></div>' +
        '<p class="perf-note">' + PLAN.splits.note + " Watches usually measure a marathon a few hundred metres long, so hold about <b>" +
        C.fmtPace(Math.floor(g / 42.5)) + "/km</b> on the watch to finish in " + C.fmtClock(g) + ".</p>";
    },
    gym() {
      const now = gymPhase(C.weekOf(C.today()));
      return PLAN.gym.map((g) => '<div class="phase' + (g === now ? " on" : "") + '"><div class="weekhead"><h3>' + g.label + '</h3>' +
        '<span class="km"><span>Weeks ' + g.from + "–" + g.to + '</span><span>' + g.time + '</span></span></div><ul class="lifts">' +
        g.lifts.map((l) => '<li><span>' + esc(l) + '</span></li>').join("") + '</ul><p class="perf-note">' + g.note + '</p></div>').join("") +
        '<p class="perf-note">Never lift to failure. If a week gets tight, the gym session goes before any run does.</p>';
    },
    shape() {
      return '<div class="scroll"><table><thead><tr><th>Day</th><th>Session</th><th>Why</th></tr></thead><tbody>' +
        PLAN.weekShape.map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="dim">' + r[2] + '</td></tr>').join("") + '</tbody></table></div>';
    },
    rules() {
      return '<ol class="rules">' + PLAN.rules.map((r) => '<li><div><strong>' + r[0] + '</strong><p>' + r[1] + '</p></div></li>').join("") + '</ol>';
    }
  };

  function renderRef() {
    Array.prototype.forEach.call($("tabs").children, (b) => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
    $("ref").innerHTML = REF[tab]();
  }

  /* ---------- the log dialog ---------- */

  let qDate = null, armed = false;
  const dialog = () => $("log");

  function nextUnlogged() {
    const t = C.today();
    const behind = C.current.filter((s) => s.d <= t && !C.isDone(s.d));
    if (behind.length) return behind[behind.length - 1].d;
    const ahead = C.current.filter((s) => s.d > t && !C.isDone(s.d))[0];
    return ahead ? ahead.d : META.raceDate;
  }

  // Everything up to the end of next week, plus the 2026 sessions, plus the one being edited.
  function buildSessions(d) {
    const last = Math.max(C.weekOf(C.today()) + 1, (C.byDate[d] && C.byDate[d].season !== 2026 && C.byDate[d].week) || 0);
    const group = (label, list) => '<optgroup label="' + label + '">' + list.filter((s) => s.kind !== "rest").map((s) =>
      '<option value="' + s.d + '">' + (C.isDone(s.d) ? "✓ " : "") + fmtDayDate(s.d) + " · " + esc(s.t) + (s.km ? ", " + kmText(s.km) : "") + '</option>').join("") + '</optgroup>';
    $("q-session").innerHTML = PLAN_2026.weeks.map((w) => group("2026, week " + w.n, w.s)).join("") +
      WEEKS.slice(0, last).map((w) => group("2027, week " + w.n + " · " + w.phase, w.s)).join("");
  }

  const setRpe = (v) => Array.prototype.forEach.call($("q-rpe").children, (b) => b.setAttribute("aria-checked", String(+b.dataset.rpe === v)));
  const getRpe = () => { const on = $("q-rpe").querySelector('[aria-checked="true"]'); return on ? +on.dataset.rpe : undefined; };

  function fillQuestions(d) {
    const s = C.byDate[d], e = C.entry(d) || {}, gym = C.isGym(s);
    qDate = d;
    disarm();
    $("q-session").value = d;
    const facts = [s.km ? kmText(s.km) : "", s.test ? "" : paceText(s)].filter(Boolean).join(", ");
    $("q-planned").innerHTML = "<b>Plan:</b> " + (how(s) || esc(s.t) + ".") + (facts ? " " + facts + "." : "");

    $("q-test-item").hidden = !s.test;
    if (s.test) {
      $("q-test-label").textContent = "How long did the " + raceName(s.test) + " take?";
      $("q-test-hint").innerHTML = "Only the " + raceName(s.test) + ", without the warm-up. Checkpoint: <b>" + C.fmtClock(C.checkTime(checkOf(s))) + "</b>. This sets your next training paces.";
    }
    $("q-test").value = e.test ? C.fmtClock(e.test) : "";
    $("q-km-item").hidden = gym;
    $("q-km-label").textContent = s.test ? "How far in total, warm-up included?" : "How far did you go?";
    $("q-km").value = e.km != null ? e.km : s.km ? Math.round(s.km * 10) / 10 : "";
    $("q-time-label").textContent = s.test ? "How long in total?" : "How long did it take?";
    $("q-time").value = e.time ? C.fmtClock(e.time) : "";
    $("q-mp-item").hidden = !(C.hasMp(s) && s.kind !== "race");
    $("q-mp").value = e.mp ? C.fmtPace(e.mp) : "";
    $("q-mp-hint").innerHTML = "Only the goal-pace kilometres, not the whole run." + (s.season === 2026 ? "" : " Target: <b>" + C.fmtPace(C.goalPace()) + "/km</b>.");
    $("q-note").value = e.note || "";
    setRpe(e.rpe);
    $("q-delete").hidden = !C.isDone(d);
    $("q-error").hidden = true;
    updatePace();
  }

  function updatePace() {
    const s = C.byDate[qDate], out = $("q-pace"), km = parseFloat($("q-km").value), raw = $("q-time").value.trim();
    const sec = C.parseTime(raw, km);
    out.className = "hint";
    if (raw && !sec) { out.textContent = "Type it like 1:40:50 or 42:10."; return; }
    if (C.isGym(s)) { out.textContent = sec ? "That is " + C.fmtClock(sec) + "." : "Optional."; return; }
    if (!(km > 0) || !sec) { out.textContent = "Your pace appears here once distance and time are in."; return; }
    const pace = sec / km, plan = C.plannedPace(s);
    let text = "<b>" + C.fmtPace(pace) + "/km</b>";
    if (plan) {
      const diff = Math.round(pace - plan), off = Math.abs(diff);
      text += off <= 15 ? ", right where it should be" : ", " + off + " s/km " + (diff < 0 ? "faster" : "slower") + " than planned";
      out.classList.add(diff < -15 ? "warn" : "good");
    } else if (s.hard && s.kind !== "race") text += " across the whole run, warm-up and jogs included";
    out.innerHTML = text + ".";
  }

  function saveQuestions() {
    const s = C.byDate[qDate], prev = C.entry(qDate) || {}, gym = C.isGym(s);
    const km = gym ? NaN : parseFloat($("q-km").value);
    const read = (id, dist, on) => { const v = $(id).value.trim(); return { raw: on ? v : "", sec: on ? C.parseTime(v, dist) : undefined, id: id }; };
    const time = read("q-time", km, true), test = read("q-test", s.test, !!s.test), mp = read("q-mp", 0, !$("q-mp-item").hidden);
    const bad = [test, time, mp].filter((f) => f.raw && !f.sec)[0];
    if (bad) {
      $("q-error").textContent = 'I can\'t read "' + bad.raw + '" as a time. Type it like ' + (bad === mp ? "5:41." : "1:40:50 or 42:10.");
      $("q-error").hidden = false;
      $(bad.id).focus();
      return;
    }
    C.state.log[qDate] = {
      done: true,
      km: km > 0 ? Math.round(km * 100) / 100 : undefined,
      time: time.sec, test: test.sec, mp: mp.sec, rpe: getRpe(),
      note: $("q-note").value.trim() || undefined, act: prev.act, src: "manual"
    };
    C.save();
    renderAll();

    const left = C.current.filter((x) => x.d <= C.today() && !C.isDone(x.d));
    if (!left.length || s.season === 2026) { dialog().close(); return; }
    $("q-saved").innerHTML = "Saved <b>" + esc(s.t) + "</b>, " + fmtDate(s.d) + ". " + plural(left.length, "earlier session") + " still open. This is the latest one.";
    $("q-saved").hidden = false;
    openAt(left[left.length - 1].d);
    $("pane-ask").scrollIntoView({ block: "start" });
  }

  function disarm() { armed = false; $("q-delete").textContent = "Delete entry"; }
  function deleteEntry() {
    if (!armed) { armed = true; $("q-delete").textContent = "Tap again to delete"; return; }
    delete C.state.log[qDate];
    C.save();
    renderAll();
    dialog().close();
  }

  function openAt(d) { buildSessions(d); fillQuestions(d); }
  function openLog(d) {
    $("q-saved").hidden = true;
    showPane("ask");
    openAt(d || nextUnlogged());
    if (!dialog().open) dialog().showModal();
  }
  function showPane(which) {
    $("pane-ask").hidden = which !== "ask";
    $("pane-file").hidden = which !== "file";
    Array.prototype.forEach.call($("log-tabs").children, (b) => b.setAttribute("aria-pressed", String(b.dataset.pane === which)));
  }

  // A tick on its own can be undone with a tap. Anything you typed in can't: that opens the entry.
  function toggle(d) {
    const e = C.entry(d), s = C.byDate[d];
    if (e && e.done) {
      if (e.time || e.test || e.mp || e.rpe || e.note || e.act) { openLog(d); return; }
      delete C.state.log[d];
    } else C.state.log[d] = { done: true, km: s.km ? Math.round(s.km * 10) / 10 : undefined };
    C.save();
    renderAll();
  }

  function goToWeek(n) {
    C.state.week = n === C.weekOf(C.today()) ? null : n;
    C.save();
    renderAll();
  }
  function showWeek(n) {
    goToWeek(n);
    $("weekpanel").scrollIntoView({ block: "start" });
  }

  /* ---------- backup ---------- */

  function backupText() {
    const s = C.state;
    return JSON.stringify({ season: s.season, goal: s.goal, results: s.results, rehearsalRpe: s.rehearsalRpe, before: s.before, seenAch: s.seenAch, log: s.log });
  }
  function restore(text) {
    let v = null;
    try { v = JSON.parse(text); } catch (e) { return "That isn't a complete backup. Paste the whole line, from the first { to the last }."; }
    const full = v && typeof v === "object" && v.log && typeof v.log === "object";
    const log = full ? v.log : v;                       // the 2026 version backed up the log alone
    const days = log && typeof log === "object" ? Object.keys(log).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)) : [];
    if (!days.length) return "There are no sessions in that, so nothing was changed.";
    C.replace(full ? v : Object.assign({}, C.state, { log: log }));
    renderAll();
    return "Restored " + plural(days.length, "session") + ".";
  }

  /* ---------- wiring ---------- */

  function renderAll() {
    [renderStatus, renderToday, renderRail, renderWeek, renderChart, renderRef].concat(hooks).forEach((f) => {
      try { f(); } catch (e) { console.error(e); }      // one broken panel must not take the page down
    });
  }

  function wire() {
    document.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-toggle], [data-log], [data-week], [data-go], [data-jump], [data-tab]");
      if (!b) return;
      if (b.dataset.toggle) toggle(b.dataset.toggle);
      else if (b.dataset.log) openLog(b.dataset.log);
      else if (b.dataset.week) goToWeek(+b.dataset.week);
      else if (b.dataset.go) showWeek(+b.dataset.go);
      else if (b.dataset.jump) $(b.dataset.jump).scrollIntoView({ block: "start" });
      else { tab = b.dataset.tab; renderRef(); }
    });
    $("jump-btn").addEventListener("click", () => goToWeek(C.weekOf(C.today())));

    $("q-rpe").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) =>
      '<button type="button" role="radio" aria-checked="false" data-rpe="' + i + '">' + i + '</button>').join("");
    $("q-rpe").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-rpe]");
      if (b) setRpe(getRpe() === +b.dataset.rpe ? 0 : +b.dataset.rpe);
    });
    $("q-session").addEventListener("change", (ev) => { $("q-saved").hidden = true; fillQuestions(ev.target.value); });
    $("q-km").addEventListener("input", updatePace);
    $("q-time").addEventListener("input", updatePace);
    $("q-save").addEventListener("click", saveQuestions);
    $("q-delete").addEventListener("click", deleteEntry);
    $("log-tabs").addEventListener("click", (ev) => { const b = ev.target.closest("[data-pane]"); if (b) showPane(b.dataset.pane); });
    $("log-close").addEventListener("click", () => dialog().close());
    $("log-form").addEventListener("submit", (ev) => ev.preventDefault());
    $("import-btn").addEventListener("click", () => openLog(null));

    $("data-btn").addEventListener("click", () => {
      $("data-io").hidden = !$("data-io").hidden;
      $("f-data").value = backupText();
      $("data-msg").textContent = "";
    });
    $("data-copy").addEventListener("click", () => {
      const done = () => { $("data-msg").textContent = "Copied. Paste it somewhere you'll find it, such as a message to yourself."; };
      const byHand = () => { $("f-data").select(); $("data-msg").textContent = "Select all of the text above and copy it."; };
      try { navigator.clipboard.writeText($("f-data").value).then(done, byHand); } catch (e) { byHand(); }
    });
    $("data-import").addEventListener("click", () => { $("data-msg").textContent = restore($("f-data").value); });

    let width = window.innerWidth;
    window.addEventListener("resize", () => { if (window.innerWidth !== width) { width = window.innerWidth; renderAll(); } });
    // A page left open overnight should not still say yesterday.
    let day = C.today();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && C.today() !== day) { day = C.today(); renderAll(); } });
  }

  // Half-typed answers survive the page being replaced by a newer version.
  const FIELDS = ["q-test", "q-km", "q-time", "q-mp", "q-note", "import-text"];
  const keepers = {};                         // panels with their own fields register here
  function snapshot() {
    const out = { panels: {} };
    Object.keys(keepers).forEach((k) => { out.panels[k] = keepers[k].get(); });
    if (dialog().open) {
      out.log = { d: qDate, rpe: getRpe(), pane: $("pane-ask").hidden ? "file" : "ask", v: {} };
      FIELDS.forEach((id) => { out.log.v[id] = $(id).value; });
    }
    if (!$("data-io").hidden) out.backup = $("f-data").value;
    return out;
  }

  function start(kept) {
    kept = kept || {};
    Object.keys(keepers).forEach((k) => { if (kept.panels && kept.panels[k]) keepers[k].set(kept.panels[k]); });
    wire();
    starters.forEach((f) => f());
    renderAll();
    if (kept.backup) { $("data-io").hidden = false; $("f-data").value = kept.backup; }
    const q = kept.log;
    if (q && C.byDate[q.d]) {
      openLog(q.d);
      showPane(q.pane);
      FIELDS.forEach((id) => { $(id).value = (q.v && q.v[id]) || ""; });
      setRpe(q.rpe);
      updatePace();
    }
    try {                                       // some hosts refuse this, and a locked-down frame throws
      navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => { $("offline").hidden = false; }).catch(() => {});
    } catch (e) { /* the page works without it */ }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(snapshot);
    if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
  });

  return {
    $, esc, fmtDay, fmtDate, fmtDayDate, fmtLong, fmtRange, plural, kmText, raceName, renderAll, openLog, showWeek, dialog,
    onRender: (f) => hooks.push(f), onStart: (f) => starters.push(f), keep: (name, k) => { keepers[name] = k; }
  };
})();
