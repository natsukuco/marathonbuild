/* Marathon 4:30 console — state, rendering, and the weekly volume chart. */

(function () {
  "use strict";

  var KEY = "marathon430.v1";
  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var s = JSON.parse(raw); s.log = s.log || {}; return s; }
    } catch (e) { /* private mode, blocked storage */ }
    return { log: {}, theme: "auto", week: null, goal: 16200, seenAch: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  /* ---------- dates ---------- */

  var DAY = 86400000;
  function today() { var d = new Date(); return iso(d); }
  function iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / DAY); }
  function fmtDay(s) { return parse(s).toLocaleDateString("en-GB", { weekday: "short" }); }
  function fmtDate(s) { return parse(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); }
  function fmtLong(s) { return parse(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); }

  /* ---------- derived ---------- */

  var ALL = [];
  PLAN.weeks.forEach(function (w) { w.s.forEach(function (s) { s.week = w.n; ALL.push(s); }); });
  var RUNS = ALL.filter(function (s) { return s.kind !== "rest"; });

  /* ---------- goal ---------- */

  var PLAN_GOAL = 16200;                 // 4:30:00, the target the plan was written for
  var PLAN_MP = 384;                     // 6:24/km
  var SPLIT_KM = [5, 10, 15, 21.1, 25, 30, 35, 40, PLAN.meta.distance];
  // The plan's recommended profile, as seconds against an even split: out 9 s/km
  // slower for 5 km, level by 10 km, then spending the last 7 km.
  var REC_DELTA = [45, 60, 30, -3, -20, -40, -40, -40, -30];

  function goalSec() { return state.goal || PLAN_GOAL; }
  function mpSec() { return goalSec() / PLAN.meta.distance; }
  function retargeted() { return Math.abs(goalSec() - PLAN_GOAL) > 1; }

  function fmtPace(sec) {
    sec = Math.round(sec);
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }
  function fmtClock(sec) {
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(x).padStart(2, "0");
  }
  // Marathon pace is pinned to the target, so it moves when the target moves.
  // Easy and recovery paces are anchored to effort and stay exactly as written.
  function subMp(text) {
    if (!text || !retargeted()) return text;
    return String(text).replace(/6:24/g, fmtPace(mpSec()));
  }
  function splitRows() {
    var g = goalSec(), scale = mpSec() / PLAN_MP;
    return SPLIT_KM.map(function (d, i) {
      var even = g * d / PLAN.meta.distance;
      return { km: d, even: even, rec: even + REC_DELTA[i] * scale };
    });
  }

  function fam(s) { return PLAN.family[s.kind]; }
  // Sessions that hold a marathon-pace block: their average pace says nothing
  // about MP, so the block pace is asked for separately.
  function hasMp(s) { return s.kind === "mp" || (!!s.p && s.p.indexOf("\u2192") > -1); }
  function famColor(f) {
    return f === "aerobic" ? "var(--aerobic)" : f === "quality" ? "var(--quality)" : f === "strength" ? "var(--strength)" : "var(--rest)";
  }
  function entry(d) { return state.log[d] || null; }

  function hhmm(sec) {
    if (!sec) return "";
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0")
             : m + ":" + String(x).padStart(2, "0");
  }
  function secs(str) {
    var m = String(str).trim().match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
    if (!m) { var n = parseFloat(str); return isFinite(n) && n > 0 ? n * 60 : undefined; }
    return m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2];
  }
  function paceOf(km, sec) {
    if (!km || !sec) return "";
    var p = Math.round(sec / km);
    return Math.floor(p / 60) + ":" + String(p % 60).padStart(2, "0") + "/km";
  }
  function logLine(e) {
    if (!e || !e.done) return "";
    var bits = [];
    if (e.km) bits.push(e.km + " km");
    if (e.time) bits.push(hhmm(e.time));
    var p = paceOf(e.km, e.time);
    if (p) bits.push(p);
    if (e.mp) bits.push("MP " + fmtPace(e.mp) + "/km");
    if (e.rpe) bits.push("RPE " + e.rpe);
    if (!bits.length) bits.push("done");
    if (e.act) bits.push(escapeHtml(e.act));
    if (e.note) bits.push(escapeHtml(e.note));
    return bits.join(" · ");
  }
  function isDone(d) { var e = entry(d); return !!(e && e.done); }

  function weekOf(dateStr) {
    for (var i = 0; i < PLAN.weeks.length; i++) {
      var w = PLAN.weeks[i];
      if (dateStr >= w.s[0].d && dateStr <= w.s[w.s.length - 1].d) return w.n;
    }
    return dateStr < PLAN.meta.startDate ? 1 : 12;
  }

  function currentSession() {
    var t = today();
    var exact = ALL.filter(function (s) { return s.d === t; })[0];
    if (exact) return { s: exact, when: "today" };
    var next = RUNS.filter(function (s) { return s.d > t; })[0];
    if (next) return { s: next, when: "next" };
    return { s: null, when: "done" };
  }

  function loggedKm() {
    var k = 0;
    Object.keys(state.log).forEach(function (d) {
      var e = state.log[d];
      if (e && e.done && typeof e.km === "number") k += e.km;
    });
    return k;
  }
  function weekLogged(w) {
    return w.s.reduce(function (a, s) { var e = entry(s.d); return a + (e && e.done && e.km ? e.km : 0); }, 0);
  }
  function weekDone(w) {
    var due = w.s.filter(function (s) { return s.kind !== "rest"; });
    var hit = due.filter(function (s) { return isDone(s.d); });
    return { hit: hit.length, due: due.length };
  }

  /* ---------- import hook (assets/import.js) ---------- */

  var hooks = [];

  window.MB = {
    onRender: function (fn) { hooks.push(fn); },
    log: function () { return state.log; },
    sessions: RUNS,
    all: ALL,
    entry: entry,
    fam: fam,
    famColor: famColor,
    hasMp: hasMp,
    plannedPace: plannedPace,
    paceOf: paceOf,
    hhmm: hhmm,
    fmtPace: fmtPace,
    fmtClock: fmtClock,
    fmtDate: fmtDate,
    today: today,
    goal: goalSec,
    mp: mpSec,
    retargeted: retargeted,
    planGoal: PLAN_GOAL,
    setGoal: function (sec) {
      state.goal = sec;
      save();
      renderAll();
    },
    seen: function () { return state.seenAch || (state.seenAch = []); },
    markSeen: function (ids) {
      state.seenAch = ids.slice();
      save();
    },
    rehearsalDate: "2026-11-14",
    rehearsalRpe: function () { return state.rehearsalRpe; },
    setRehearsalRpe: function (v) {
      state.rehearsalRpe = v || undefined;
      save();
      renderAll();
    },
    sessionOn: function (d) {
      return ALL.filter(function (x) { return x.d === d && x.kind !== "rest"; })[0];
    },
    applyImport: function (list) {
      list.forEach(function (a) {
        var prev = state.log[a.d] || {};
        state.log[a.d] = {
          done: true,
          km: a.km,
          time: a.time,
          rpe: a.rpe != null ? a.rpe : prev.rpe,
          note: a.note || prev.note,
          act: a.name || prev.act,
          src: a.src
        };
      });
      save();
      renderAll();
      buildSessionSelect();
    },
    openLog: openLog,
    closeLog: function () { document.getElementById("log").close(); }
  };

  /* ---------- theme ---------- */

  /* ---------- render: race strip ---------- */

  function renderStrip() {
    var t = today(), m = PLAN.meta;
    var left = daysBetween(t, m.raceDate);
    var total = daysBetween(m.startDate, m.raceDate);
    var elapsed = Math.min(Math.max(daysBetween(m.startDate, t), 0), total);
    var pct = Math.round((elapsed / total) * 100);
    var wk = weekOf(t);

    document.getElementById("strip").innerHTML =
      '<div class="wtitle">Status</div>' +
      '<div class="status-top">' +
        '<div class="rank" id="rank-badge"><b>E</b></div>' +
        '<div class="status-id">' +
          '<span class="lv" id="level-line">Level <i>1</i></span>' +
          '<span class="who">Target ' + fmtClock(goalSec()) + ' · ' + fmtPace(mpSec()) + '/km · ' +
            PLAN.meta.city + '</span>' +
        '</div>' +
        '<div class="status-clock"><b class="num">' + (left > 0 ? left : 0) + '</b><span>' +
          (left > 1 ? "days left" : left === 1 ? "day left" : left === 0 ? "race day" : "cleared") +
        '</span></div>' +
      '</div>' +
      '<div id="status-extra"></div>' +
      '<div class="meter">' +
        '<div class="bar gold"><i style="width:' + pct + '%"></i></div>' +
        '<div class="legend-row"><span>Week <b>' + wk + '</b> of 12 · ' + PLAN.weeks[wk - 1].phase + '</span>' +
        '<span><b>' + pct + '%</b> of the block elapsed</span></div>' +
      '</div>';

    var sub = document.getElementById("week-sub");
    if (sub) sub.textContent = "Week " + (state.week || wk);
  }

  /* ---------- render: today ---------- */

  function renderToday() {
    var cur = currentSession();
    var el = document.getElementById("today");
    var t = today();

    if (!cur.s) {
      el.className = "today cleared";
      el.innerHTML = '<div class="wtitle">Raid Complete</div>' +
        '<div class="quest-head"><h2>The block is cleared</h2></div>' +
        '<p class="brief">' + Math.round(loggedKm()) + ' km logged across 12 weeks. ' +
        'Whatever the clock said on the day, the work is banked.</p>';
      return;
    }

    var s = cur.s;
    var f = fam(s);
    var done = isDone(s.d);
    el.className = "today" + (done ? " cleared" : "");
    el.style.setProperty("--fam", famColor(f));

    var lead = cur.when === "today"
      ? (s.kind === "rest" ? "Rest day" : "Today")
      : "Unlocks in " + daysBetween(t, s.d) + " day" + (daysBetween(t, s.d) === 1 ? "" : "s");

    var obj = [];
    if (s.km) obj.push(["Distance", (s.est ? "≈" : "") + s.km + " km"]);
    if (s.p) obj.push(["Pace", subMp(s.p) + " /km"]);
    obj.push(["Type", PLAN.kindLabel[s.kind] + " · week " + s.week + ", " + PLAN.weeks[s.week - 1].phase]);

    var e = entry(s.d);
    var title = s.kind === "rest" ? "Rest Day" : (s.kind === "race" ? "Final Objective" : "Daily Quest");

    var actions = s.kind === "rest"
      ? '<p class="penalty">Non-negotiable. Legs rebuild on the days you do nothing.</p>'
      : '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn ' + (done ? "cleared" : "primary") + '" data-act="toggle" data-d="' + s.d + '">' +
            (done ? "Cleared" : "Clear quest") + '</button>' +
          '<button class="btn ghost" data-act="log" data-d="' + s.d + '">' + (e && e.done ? "Edit log" : "Log result") + '</button>' +
        '</div>';

    el.innerHTML =
      '<div class="wtitle">' + title + (done ? ' <span class="sub">complete</span>' : "") + '</div>' +
      '<div class="quest-head"><h2>' + s.t + '</h2>' +
        '<span class="when"><b>' + lead + '</b><br>' + fmtLong(s.d) + '</span></div>' +
      (s.x ? '<p class="brief">' + subMp(s.x) + '</p>' : "") +
      '<ul class="objectives">' + obj.map(function (o) {
        return '<li><span>' + o[0] + '</span><b>' + o[1] + '</b></li>';
      }).join("") + '</ul>' +
      (e && e.done ? '<p class="penalty">Logged: ' + logLine(e) + '</p>' : "") +
      actions;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- render: week rail + days ---------- */

  function renderRail() {
    var sel = state.week || weekOf(today());
    document.getElementById("rail").innerHTML = PLAN.weeks.map(function (w) {
      var p = weekDone(w);
      var cls = p.due && p.hit === p.due ? " complete" : "";
      return '<button class="' + cls.trim() + '" role="tab" aria-pressed="' + (w.n === sel) + '" data-week="' + w.n + '">' +
        '<b>' + w.n + '</b><small>' + (w.race ? "RACE" : w.km + "k") + '</small></button>';
    }).join("");
  }

  function renderWeek() {
    var sel = state.week || weekOf(today());
    var subEl = document.getElementById("week-sub");
    if (subEl) subEl.textContent = "Week " + sel + " of 12";
    var w = PLAN.weeks[sel - 1];
    var t = today();
    var p = weekDone(w);
    var lg = weekLogged(w);

    var tags = "";
    if (w.cutback) tags += '<span class="tag cut">Cutback</span>';
    if (w.n === 9) tags += '<span class="tag peak">Peak</span>';
    if (w.race) tags += '<span class="tag peak">Race week</span>';

    document.getElementById("weekhead").innerHTML =
      '<h2>Week ' + w.n + '</h2>' +
      '<span class="eyebrow">' + w.phase + '</span>' + tags +
      '<span class="km" style="margin-left:auto">' + w.dates + ' · ' + w.km + ' km planned' +
      (lg ? ' · <span style="color:var(--done)">' + Math.round(lg) + ' km done</span>' : "") +
      ' · ' + p.hit + '/' + p.due + ' sessions</span>';

    document.getElementById("weeknote").innerHTML = w.note ? escapeHtml(w.note) : "";
    document.getElementById("weeknote").style.display = w.note ? "" : "none";

    document.getElementById("days").innerHTML = w.s.map(function (s) {
      var f = fam(s);
      var e = entry(s.d);
      var done = isDone(s.d);
      var rest = s.kind === "rest";
      return '<div class="day' + (done ? " done" : "") + (s.d === t ? " is-today" : "") + (rest ? " is-rest" : "") +
          '" style="--fam:' + famColor(f) + '">' +
        '<div class="when"><b>' + fmtDay(s.d) + '</b>' + fmtDate(s.d) + '</div>' +
        '<div class="what"><strong>' + s.t + '</strong>' +
          (s.x ? '<span>' + subMp(s.x) + '</span>' : "") +
          (s.km || s.p ? '<div class="pacing">' +
            (s.km ? (s.est ? "≈" : "") + s.km + " km" : "") + (s.km && s.p ? " · " : "") +
            (s.p ? subMp(s.p) + "/km" : "") +
          '</div>' : "") +
          (e && e.done ? '<div class="logged">' + logLine(e) + '</div>' : "") +
        '</div>' +
        (rest
          ? '<button class="tick" disabled aria-hidden="true"><span>–</span></button>'
          : '<button class="tick" data-act="toggle" data-d="' + s.d + '" aria-pressed="' + done + '" ' +
            'aria-label="' + (done ? "Undo" : "Clear") + ': ' + escapeHtml(s.t) + ' on ' + fmtDate(s.d) + '">' +
            '<span>' + (done ? "✓" : "◇") + '</span></button>') +
      '</div>';
    }).join("");
  }

  /* ---------- render: weekly volume chart ---------- */

  function renderChart() {
    var W = 360, H = 150, padL = 26, padR = 8, padT = 18, padB = 26;
    var iw = W - padL - padR, ih = H - padT - padB;
    var max = 78, ticks = [0, 25, 50];
    var n = PLAN.weeks.length;
    var slot = iw / n, bw = Math.min(18, slot - 6);
    var sel = state.week || weekOf(today());
    var y = function (v) { return padT + ih - (v / max) * ih; };

    var parts = [];

    ticks.forEach(function (tk) {
      parts.push('<line class="c-grid" x1="' + padL + '" y1="' + y(tk) + '" x2="' + (W - padR) + '" y2="' + y(tk) + '"/>');
      parts.push('<text class="c-lbl" x="' + (padL - 6) + '" y="' + (y(tk) + 3.2) + '" text-anchor="end">' + tk + '</text>');
    });

    PLAN.weeks.forEach(function (w, i) {
      var cx = padL + slot * i + slot / 2;
      var x = cx - bw / 2;
      var top = y(w.km), h = padT + ih - top;
      var lg = Math.min(weekLogged(w), max);
      var lh = (lg / max) * ih;
      var isSel = w.n === sel;

      parts.push('<rect class="c-track" x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="3"/>');
      if (lh > 0) {
        parts.push('<rect class="c-done" x="' + x.toFixed(1) + '" y="' + (padT + ih - lh).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + lh.toFixed(1) + '" rx="3"/>');
      }
      if (isSel) {
        parts.push('<rect class="c-sel" x="' + (x - 2).toFixed(1) + '" y="' + (top - 2).toFixed(1) + '" width="' + (bw + 4).toFixed(1) +
          '" height="' + (h + 2).toFixed(1) + '" rx="4"/>');
        parts.push('<text class="c-val" x="' + cx.toFixed(1) + '" y="' + (top - 6).toFixed(1) + '" text-anchor="middle">' + w.km + '</text>');
      } else if (w.n === 7) {
        parts.push('<text class="c-lbl" x="' + cx.toFixed(1) + '" y="' + (top - 6).toFixed(1) + '" text-anchor="middle">71</text>');
      }
      parts.push('<text class="c-lbl' + (isSel ? ' on' : '') + '" x="' + cx.toFixed(1) + '" y="' + (H - padB + 12) +
        '" text-anchor="middle">' + w.n + '</text>');
      parts.push('<rect x="' + (padL + slot * i).toFixed(1) + '" y="' + padT + '" width="' + slot.toFixed(1) +
        '" height="' + ih + '" fill="transparent" data-week="' + w.n + '" style="cursor:pointer"><title>Week ' + w.n +
        ' \u2014 ' + w.phase + ': ' + w.km + ' km planned' + (lg ? ', ' + Math.round(lg) + ' km logged' : "") + '</title></rect>');
    });

    parts.push('<line class="c-axis" x1="' + padL + '" y1="' + y(0) + '" x2="' + (W - padR) + '" y2="' + y(0) + '"/>');
    parts.push('<text class="c-lbl" x="' + (padL - 6) + '" y="' + (padT - 6) + '" text-anchor="end">km</text>');

    document.getElementById("chart").innerHTML =
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
      'aria-label="Planned weekly volume by week: 26, 50, 55, 61, 67, 49, 71, 57, 68, 56 and 43 km, then race week. Peak is 71 km in week 7.">' +
      parts.join("") + '</svg>';
  }

  /* ---------- render: reference tabs ---------- */

  function renderRef() {
    var tab = document.querySelector('#tabs button[aria-selected="true"]').dataset.tab;
    var el = document.getElementById("ref");
    var t = today();

    if (tab === "zones") {
      el.innerHTML = '<div class="scroll"><table><thead><tr><th>Zone</th><th>Pace /km</th><th>Feel</th></tr></thead><tbody>' +
        PLAN.zones.map(function (z) {
          return '<tr><td><span class="swatch" style="background:' + famColor(z.fam) + '"></span>' + z.name +
            '<span style="display:block;color:var(--muted);font-size:12px;padding-left:11px">' + z.use + '</span></td>' +
            '<td class="n" style="text-align:left;padding-right:10px">' + subMp(z.pace) + '</td><td style="color:var(--muted)">' + z.feel + '</td></tr>';
        }).join("") + '</tbody></table></div>' +
        '<p style="margin:0;font-size:13px;color:var(--muted)">' + fmtClock(goalSec()) + ' over 42.195 km is ' +
        fmtPace(mpSec()) + '/km. You hold ~6:00/km, so goal pace sits inside your current speed — durability past 30 km and heat are the limiters, not leg speed.</p>';
      return;
    }

    if (tab === "splits") {
      var rows = splitRows();
      el.innerHTML = '<div class="scroll"><table><thead><tr><th>Split</th>' +
        '<th class="n">Even ' + fmtPace(mpSec()) + '</th><th class="n">Recommended</th></tr></thead><tbody>' +
        rows.map(function (r, i) {
          var last = i === rows.length - 1;
          return '<tr' + (last ? ' style="font-weight:600"' : "") + '><td>' +
            (last ? "Finish" : (r.km + " km")) + '</td>' +
            '<td class="n" style="color:var(--muted)">' + fmtClock(r.even) + '</td>' +
            '<td class="n" style="color:' + (last ? "var(--quality)" : "var(--ink)") + '">' + fmtClock(r.rec) + '</td></tr>';
        }).join("") + '</tbody></table></div>' +
        '<p style="margin:0;font-size:13px;color:var(--muted)">' + PLAN.splits.note +
        (retargeted() ? ' These are recomputed for a ' + fmtClock(goalSec()) +
          ' target, keeping the plan\'s own pacing shape.' : "") + '</p>';
      return;
    }

    if (tab === "gym") {
      var wk = weekOf(t);
      var active = wk <= 4 ? "A" : wk <= 8 ? "B" : "C";
      el.innerHTML = PLAN.gym.map(function (b) {
        var on = b.id === active;
        return '<div style="border-left:3px solid ' + (on ? "var(--strength)" : "var(--line)") + ';padding-left:12px;opacity:' + (on ? 1 : .62) + '">' +
          '<div class="weekhead" style="margin-bottom:6px"><h3 style="font-size:18px">' + b.label + ' — ' + b.sub + '</h3>' +
          '<span class="eyebrow">' + b.weeks + '</span>' + (on ? '<span class="tag peak">Current</span>' : "") +
          '<span class="km" style="margin-left:auto">' + b.time + '</span></div>' +
          '<ul class="lifts">' + b.lifts.map(function (l) { return '<li><span>' + l + '</span></li>'; }).join("") + '</ul>' +
          '<p style="margin:6px 0 0;font-size:13px;color:var(--muted)">' + b.note + '</p></div>';
      }).join('<div style="height:14px"></div>') +
      '<p style="margin:0;font-size:13px;color:var(--muted)">Never lift to failure, and never lift the day before a long run.</p>';
      return;
    }

    if (tab === "shape") {
      el.innerHTML = '<div class="scroll"><table><thead><tr><th>Day</th><th>Session</th><th>Why</th></tr></thead><tbody>' +
        PLAN.weekShape.map(function (r) {
          return '<tr><td style="white-space:nowrap">' + r[0] + '</td><td>' + r[1] + '</td>' +
            '<td style="color:var(--muted)">' + r[2] + '</td></tr>';
        }).join("") + '</tbody></table></div>' +
        '<p style="margin:0;font-size:13px;color:var(--muted)">All bike and brick sessions were removed. With five slots a week, every hour on the bike is an hour not spent building specific marathon durability. The Friday spin is optional and is never a substitute for a run.</p>';
      return;
    }

    el.innerHTML = '<ol class="rules">' + PLAN.rules.map(function (r) {
      return '<li><div><strong>' + r[0] + '</strong><p>' + r[1] + '</p></div></li>';
    }).join("") + '</ol>';
  }

  /* ---------- questionnaire ---------- */

  var qDate = null;

  function plannedPace(sess) {
    if (!sess || !sess.p) return null;
    var m = String(sess.p).match(/(\d{1,2}):([0-5]\d)/);
    return m ? +m[1] * 60 + +m[2] : null;
  }

  function nextUnlogged() {
    var t = today();
    var past = RUNS.filter(function (s) { return s.d <= t && !isDone(s.d); });
    if (past.length) return past[past.length - 1].d;
    var ahead = RUNS.filter(function (s) { return !isDone(s.d); });
    return ahead.length ? ahead[0].d : RUNS[RUNS.length - 1].d;
  }

  function buildSessionSelect() {
    var sel = document.getElementById("q-session");
    sel.innerHTML = PLAN.weeks.map(function (w) {
      var opts = w.s.filter(function (x) { return x.kind !== "rest"; }).map(function (x) {
        var bits = [];
        if (x.km) bits.push((x.est ? "≈" : "") + x.km + " km");
        if (x.p) bits.push(x.p + "/km");
        return '<option value="' + x.d + '">' + (isDone(x.d) ? "✓ " : "") +
          fmtDay(x.d) + " " + fmtDate(x.d) + " — " + escapeHtml(x.t) +
          (bits.length ? " · " + bits.join(", ") : "") + '</option>';
      }).join("");
      return '<optgroup label="Week ' + w.n + " · " + w.phase + '">' + opts + "</optgroup>";
    }).join("");
  }

  function buildRpe() {
    var box = document.getElementById("q-rpe");
    var out = "";
    for (var i = 1; i <= 10; i++) {
      out += '<button type="button" role="radio" aria-checked="false" data-rpe="' + i + '">' + i + "</button>";
    }
    box.innerHTML = out;
  }

  function setRpe(v) {
    Array.prototype.forEach.call(document.getElementById("q-rpe").children, function (b) {
      b.setAttribute("aria-checked", String(+b.dataset.rpe === v));
    });
  }
  function getRpe() {
    var on = document.querySelector('#q-rpe [aria-checked="true"]');
    return on ? +on.dataset.rpe : undefined;
  }

  function fillQuestions(d) {
    qDate = d;
    var sess = ALL.filter(function (x) { return x.d === d; })[0];
    var e = entry(d) || {};
    document.getElementById("q-session").value = d;

    var planned = [];
    if (sess.km) planned.push((sess.est ? "≈" : "") + sess.km + " km");
    if (sess.p) planned.push(sess.p + "/km");
    document.getElementById("q-planned").innerHTML =
      "<b>Plan:</b> " + escapeHtml(sess.x || sess.t) + (planned.length ? " (" + planned.join(", ") + ")" : "");

    document.getElementById("q-km").value = e.km != null ? e.km : (sess.km || "");
    document.getElementById("q-time").value = e.time ? hhmm(e.time) : "";
    document.getElementById("q-note").value = e.note || "";
    setRpe(e.rpe);

    var mpLi = document.getElementById("q-mp-item");
    mpLi.hidden = !hasMp(sess);
    document.getElementById("q-mp").value = e.mp ? fmtPace(e.mp) : "";
    document.getElementById("q-mp-hint").innerHTML =
      "Just the marathon-pace kilometres, not the whole run. Target is <b>" + fmtPace(mpSec()) + "</b>/km.";

    updatePace();
  }

  function updatePace() {
    var km = parseFloat(document.getElementById("q-km").value);
    var sec = secs(document.getElementById("q-time").value);
    var out = document.getElementById("q-pace");
    if (!isFinite(km) || km <= 0 || !sec) {
      out.innerHTML = "Your pace appears here once distance and time are in.";
      out.className = "hint";
      return;
    }
    var actual = sec / km;
    var sess = ALL.filter(function (x) { return x.d === qDate; })[0];
    var goal = plannedPace(sess);
    var txt = "<b>" + paceOf(km, sec) + "</b>";
    if (goal) {
      var diff = Math.round(actual - goal);
      txt += diff === 0 ? " — exactly on plan"
        : " — " + Math.abs(diff) + " s/km " + (diff < 0 ? "faster" : "slower") + " than planned";
      out.className = "hint" + (Math.abs(diff) > 25 ? " warn" : " good");
    } else {
      out.className = "hint";
    }
    out.innerHTML = txt;
  }

  function saveQuestions() {
    var km = parseFloat(document.getElementById("q-km").value);
    var prev = state.log[qDate] || {};
    var sess = ALL.filter(function (x) { return x.d === qDate; })[0];
    var mpRaw = document.getElementById("q-mp").value.trim();
    var mpVal = hasMp(sess) && mpRaw ? secs(mpRaw) : undefined;
    state.log[qDate] = {
      done: true,
      km: isFinite(km) && km > 0 ? Math.round(km * 100) / 100 : undefined,
      time: secs(document.getElementById("q-time").value),
      rpe: getRpe(),
      mp: mpVal,
      note: document.getElementById("q-note").value.trim() || undefined,
      act: prev.act,
      src: "manual"
    };
    save();

    var justSaved = ALL.filter(function (x) { return x.d === qDate; })[0];
    var msg = document.getElementById("q-saved");
    msg.innerHTML = "Logged <b>" + escapeHtml(justSaved.t) + "</b> on " + fmtDate(qDate) +
      ". Next one is loaded below — or close when you are done.";
    msg.hidden = false;

    renderAll();
    buildSessionSelect();
    fillQuestions(nextUnlogged());
  }

  function openLog(d) {
    buildSessionSelect();
    document.getElementById("q-saved").hidden = true;
    showPane("ask");
    fillQuestions(d || nextUnlogged());
    document.getElementById("log").showModal();
  }

  function showPane(which) {
    document.getElementById("pane-ask").hidden = which !== "ask";
    document.getElementById("pane-file").hidden = which !== "file";
    Array.prototype.forEach.call(document.getElementById("log-tabs").children, function (b) {
      b.setAttribute("aria-selected", String(b.dataset.pane === which));
    });
  }

  function toggle(d) {
    if (isDone(d)) {
      delete state.log[d];
    } else {
      var s = ALL.filter(function (x) { return x.d === d; })[0];
      state.log[d] = { done: true, km: s && s.km ? s.km : undefined };
    }
    save();
    renderAll();
  }

  /* ---------- wiring ---------- */

  function renderAll() {
    renderStrip();
    renderToday();
    renderRail();
    renderWeek();
    renderChart();
    renderRef();
    hooks.forEach(function (fn) { try { fn(); } catch (e) { /* a panel must not break the page */ } });
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act], [data-week], #tabs button, #jump-btn");

    if (!t) return;

    if (t.id === "jump-btn") {
      state.week = weekOf(today()); save(); renderAll();
      document.getElementById("weekpanel").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (t.dataset.act === "toggle") { toggle(t.dataset.d); return; }
    if (t.dataset.act === "log") { openLog(t.dataset.d); return; }
    if (t.dataset.week) { state.week = +t.dataset.week; save(); renderAll(); return; }
    if (t.parentElement && t.parentElement.id === "tabs") {
      Array.prototype.forEach.call(t.parentElement.children, function (b) { b.setAttribute("aria-selected", b === t); });
      renderRef();
      return;
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    renderAll();

    buildRpe();

    document.getElementById("import-btn").addEventListener("click", function () { openLog(null); });
    document.getElementById("log-close").addEventListener("click", function () {
      document.getElementById("log").close();
    });

    document.getElementById("log-tabs").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-pane]");
      if (b) showPane(b.dataset.pane);
    });

    document.getElementById("q-session").addEventListener("change", function (ev) {
      document.getElementById("q-saved").hidden = true;
      fillQuestions(ev.target.value);
    });
    document.getElementById("q-km").addEventListener("input", updatePace);
    document.getElementById("q-time").addEventListener("input", updatePace);
    document.getElementById("q-rpe").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-rpe]");
      if (b) setRpe(getRpe() === +b.dataset.rpe ? 0 : +b.dataset.rpe);
    });
    document.getElementById("q-save").addEventListener("click", saveQuestions);
    document.getElementById("q-clear").addEventListener("click", function () {
      delete state.log[qDate];
      save();
      renderAll();
      buildSessionSelect();
      document.getElementById("q-saved").hidden = true;
      fillQuestions(qDate);
    });

    document.getElementById("data-btn").addEventListener("click", function () {
      var box = document.getElementById("data-io");
      box.hidden = !box.hidden;
      if (!box.hidden) document.getElementById("f-data").value = JSON.stringify(state.log);
    });
    document.getElementById("data-import").addEventListener("click", function () {
      try {
        var parsed = JSON.parse(document.getElementById("f-data").value);
        if (parsed && typeof parsed === "object") {
          state.log = parsed; save(); renderAll();
          document.getElementById("data-msg").textContent = "Training log restored.";
        }
      } catch (e) {
        document.getElementById("data-msg").textContent = "That is not valid JSON — paste the whole line, including the braces.";
      }
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline cache unavailable */ });
    }
  });
})();
