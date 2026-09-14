/* The progression layer: XP, rank, derived stats and achievements.
   Every number here is computed from sessions actually logged — nothing is
   awarded for opening the app. */

(function () {
  "use strict";

  var MB;
  var XP_PER_LEVEL = 100;
  var RANKS = [
    { min: 26, r: "S" }, { min: 20, r: "A" }, { min: 15, r: "B" },
    { min: 10, r: "C" }, { min: 5, r: "D" }, { min: 1, r: "E" }
  ];

  /* ---------- xp ---------- */

  var BONUS = { long: 15, quality: 10, mp: 12, gym: 8, mobility: 5, easy: 4, race: 200 };

  function sessionXp(s, e) {
    return 10 + Math.round((e.km || 0) * 2) + (BONUS[s.kind] || 0);
  }

  function cleared() {
    var log = MB.log();
    return MB.sessions
      .filter(function (s) { return log[s.d] && log[s.d].done; })
      .map(function (s) { return { s: s, e: log[s.d] }; });
  }

  function totals() {
    var done = cleared();
    var xp = done.reduce(function (a, r) { return a + sessionXp(r.s, r.e); }, 0);
    xp += achievements().filter(function (a) { return a.got; })
      .reduce(function (a, b) { return a + b.xp; }, 0);
    var level = Math.floor(xp / XP_PER_LEVEL) + 1;
    var rank = "E";
    for (var i = 0; i < RANKS.length; i++) {
      if (level >= RANKS[i].min) { rank = RANKS[i].r; break; }
    }
    return {
      xp: xp,
      level: level,
      rank: rank,
      into: xp % XP_PER_LEVEL,
      need: XP_PER_LEVEL,
      done: done.length,
      km: done.reduce(function (a, r) { return a + (r.e.km || 0); }, 0)
    };
  }

  /* ---------- stats ---------- */

  function pct(v, max) { return Math.max(0, Math.min(100, Math.round((v / max) * 100))); }

  function stats() {
    var done = cleared();
    var log = MB.log();
    var t = MB.today();

    var longest = done.reduce(function (a, r) { return Math.max(a, r.e.km || 0); }, 0);

    var since = new Date();
    since.setDate(since.getDate() - 27);
    var sinceIso = since.getFullYear() + "-" + String(since.getMonth() + 1).padStart(2, "0") +
                   "-" + String(since.getDate()).padStart(2, "0");
    var month = done.reduce(function (a, r) {
      return a + (r.s.d >= sinceIso && r.s.d <= t ? (r.e.km || 0) : 0);
    }, 0);

    // Speed reads the marathon-pace blocks: at or under target is full marks.
    var mp = done.filter(function (r) { return r.e.mp > 0; });
    var bestMp = mp.length ? Math.min.apply(null, mp.map(function (r) { return r.e.mp; })) : 0;
    var speed = bestMp ? pct(Math.max(0, 60 - (bestMp - MB.mp())), 60) : 0;

    var gymTotal = MB.all.filter(function (s) { return s.kind === "gym" || s.kind === "mobility"; }).length;
    var gymDone = done.filter(function (r) { return r.s.kind === "gym" || r.s.kind === "mobility"; }).length;

    var due = MB.sessions.filter(function (s) { return s.d <= t; });
    var hit = due.filter(function (s) { return log[s.d] && log[s.d].done; });

    // Recovery is the plan's real test: are easy days actually run easy?
    var easy = done.filter(function (r) {
      return (r.s.kind === "easy" || r.s.kind === "long") && !MB.hasMp(r.s) &&
             r.e.km > 0 && r.e.time > 0 && MB.plannedPace(r.s);
    });
    var inBand = easy.filter(function (r) {
      return (r.e.time / r.e.km) - MB.plannedPace(r.s) > -20;
    });

    return [
      { name: "Endurance", val: pct(longest, 32), raw: longest ? longest.toFixed(1) + " km longest" : "no long run logged" },
      { name: "Stamina",   val: pct(month, 250),  raw: month ? Math.round(month) + " km in 28 days" : "no volume yet" },
      { name: "Speed",     val: speed,            raw: bestMp ? "best MP block " + MB.fmtPace(bestMp) + "/km" : "no MP block logged" },
      { name: "Strength",  val: pct(gymDone, gymTotal), raw: gymDone + " of " + gymTotal + " gym sessions" },
      { name: "Discipline", val: due.length ? pct(hit.length, due.length) : 0,
        raw: due.length ? hit.length + " of " + due.length + " sessions cleared" : "block starts 16 Sep" },
      { name: "Recovery",  val: easy.length ? pct(inBand.length, easy.length) : 0,
        raw: easy.length ? inBand.length + " of " + easy.length + " easy runs kept easy" : "no easy runs logged" }
    ];
  }

  /* ---------- achievements ---------- */

  function longestRun(done) { return done.reduce(function (a, r) { return Math.max(a, r.e.km || 0); }, 0); }

  function weekFull(w, log) {
    var due = w.s.filter(function (s) { return s.kind !== "rest"; });
    return due.length > 0 && due.every(function (s) { return log[s.d] && log[s.d].done; });
  }

  function weekKm(w, log) {
    return w.s.reduce(function (a, s) { return a + (log[s.d] && log[s.d].done && log[s.d].km ? log[s.d].km : 0); }, 0);
  }

  var LIST = [
    { id: "first",   rank: "E", xp: 20,  name: "First Steps",       need: "Clear your first session",
      test: function (c) { return c.done.length >= 1; } },
    { id: "ten",     rank: "E", xp: 25,  name: "Double Digits",     need: "Log a run of 10 km or more",
      test: function (c) { return longestRun(c.done) >= 10; } },
    { id: "week1",   rank: "E", xp: 40,  name: "Clean Sweep",       need: "Clear every session in one week",
      test: function (c) { return PLAN.weeks.some(function (w) { return weekFull(w, c.log); }); } },
    { id: "gym5",    rank: "D", xp: 35,  name: "Iron Discipline",   need: "Clear 5 gym sessions",
      test: function (c) { return c.done.filter(function (r) { return r.s.kind === "gym"; }).length >= 5; } },
    { id: "half",    rank: "D", xp: 50,  name: "Halfway Mark",      need: "Log a run of 21.1 km or more",
      test: function (c) { return longestRun(c.done) >= 21.1; } },
    { id: "ten_s",   rank: "D", xp: 40,  name: "Ten Down",          need: "Clear 10 sessions",
      test: function (c) { return c.done.length >= 10; } },
    { id: "band3",   rank: "C", xp: 60,  name: "Pace Keeper",       need: "Keep 3 easy runs within 20 s/km of plan",
      test: function (c) {
        return c.done.filter(function (r) {
          return (r.s.kind === "easy" || r.s.kind === "long") && !MB.hasMp(r.s) && r.e.km > 0 && r.e.time > 0 &&
            MB.plannedPace(r.s) && (r.e.time / r.e.km) - MB.plannedPace(r.s) > -20;
        }).length >= 3;
      } },
    { id: "heavy",   rank: "C", xp: 70,  name: "Heavy Week",        need: "Log 60 km in a single week",
      test: function (c) { return PLAN.weeks.some(function (w) { return weekKm(w, c.log) >= 60; }); } },
    { id: "mp_hit",  rank: "C", xp: 65,  name: "On The Number",     need: "Hit an MP block at or under target pace",
      test: function (c) { return c.done.some(function (r) { return r.e.mp > 0 && r.e.mp <= MB.mp(); }); } },
    { id: "s25",     rank: "C", xp: 60,  name: "Quarter Century",   need: "Clear 25 sessions",
      test: function (c) { return c.done.length >= 25; } },
    { id: "thirty",  rank: "B", xp: 90,  name: "Thirty",            need: "Complete the 30 km long run",
      test: function (c) { return c.log["2026-10-31"] && c.log["2026-10-31"].done; } },
    { id: "peak71",  rank: "B", xp: 90,  name: "Peak Week",         need: "Log 70 km in week 7",
      test: function (c) { return weekKm(PLAN.weeks[6], c.log) >= 70; } },
    { id: "s50",     rank: "B", xp: 85,  name: "Fifty Cleared",     need: "Clear 50 sessions",
      test: function (c) { return c.done.length >= 50; } },
    { id: "reh",     rank: "A", xp: 140, name: "Dress Rehearsal",   need: "Complete the 32 km peak long run",
      test: function (c) { return c.log["2026-11-14"] && c.log["2026-11-14"].done; } },
    { id: "km500",   rank: "A", xp: 130, name: "Five Hundred",      need: "Log 500 km across the block",
      test: function (c) { return c.done.reduce(function (a, r) { return a + (r.e.km || 0); }, 0) >= 500; } },
    { id: "taper",   rank: "A", xp: 110, name: "Held The Taper",    need: "Clear every session in weeks 11 and 12",
      test: function (c) { return weekFull(PLAN.weeks[10], c.log) && weekFull(PLAN.weeks[11], c.log); } },
    { id: "race",    rank: "S", xp: 300, name: "Marathon",          need: "Finish on 6 December",
      test: function (c) { return c.log["2026-12-06"] && c.log["2026-12-06"].done; } }
  ];

  var cache = null, cacheKey = "";

  function achievements() {
    var log = MB.log();
    var key = JSON.stringify(Object.keys(log).sort()) + "|" + MB.goal();
    if (cache && key === cacheKey) return cache;

    var ctx = { log: log, done: cleared() };
    cache = LIST.map(function (a) {
      var got = false;
      try { got = !!a.test(ctx); } catch (e) { got = false; }
      return { id: a.id, rank: a.rank, xp: a.xp, name: a.name, need: a.need, got: got };
    });
    cacheKey = key;
    return cache;
  }

  /* ---------- rendering ---------- */

  function renderStatus() {
    var t = totals();
    var el = document.getElementById("status-extra");
    if (!el) return;
    el.innerHTML =
      '<div class="meter">' +
        '<div class="bar"><i style="width:' + Math.round((t.into / t.need) * 100) + '%"></i></div>' +
        '<div class="legend-row">' +
          '<span>XP <b>' + t.xp + '</b> · next level in <b>' + (t.need - t.into) + '</b></span>' +
          '<span><b>' + t.done + '</b> cleared · <b>' + Math.round(t.km) + '</b> km</span>' +
        '</div>' +
      '</div>';

    var badge = document.getElementById("rank-badge");
    if (badge) {
      badge.className = "rank" + (t.rank === "S" || t.rank === "A" ? " gold" : "");
      badge.innerHTML = "<b>" + t.rank + "</b>";
    }
    var lv = document.getElementById("level-line");
    if (lv) lv.innerHTML = 'Level <i>' + t.level + '</i>';
  }

  function renderStats() {
    document.getElementById("stats-body").innerHTML =
      '<div class="stats">' + stats().map(function (s) {
        return '<div class="stat' + (s.val === 0 ? " zero" : "") + '">' +
          '<span class="name">' + s.name + '</span>' +
          '<span class="bar' + (s.val >= 100 ? " max" : "") + '"><i style="width:' + Math.max(s.val, 2) + '%"></i></span>' +
          '<span class="val">' + s.val + '</span>' +
        '</div>';
      }).join("") + '</div>' +
      '<p class="perf-note">' + stats().map(function (s) { return s.name + ": " + s.raw; }).join(" · ") + '</p>';
  }

  function renderAch() {
    var list = achievements();
    var got = list.filter(function (a) { return a.got; }).length;
    document.getElementById("ach-count").textContent = got + " / " + list.length;
    document.getElementById("ach-body").innerHTML =
      '<div class="ach-grid">' + list.map(function (a) {
        return '<div class="ach' + (a.got ? " got" : "") + '">' +
          '<span class="rank-chip">' + a.rank + '</span>' +
          '<b>' + (a.got ? a.name : "? ? ?") + '</b>' +
          '<span>' + a.need + '</span>' +
          '<span class="xp">' + (a.got ? "+" + a.xp + " XP" : "locked") + '</span>' +
        '</div>';
      }).join("") + '</div>' +
      '<p class="ach-note">Unlocked by logged work only. Names reveal themselves when the condition is met.</p>';
  }

  /* ---------- the notification ---------- */

  function checkNew() {
    var seen = MB.seen();
    var fresh = achievements().filter(function (a) { return a.got && seen.indexOf(a.id) < 0; });
    if (!fresh.length) return;

    document.getElementById("notify-list").innerHTML = fresh.map(function (a) {
      return '<div class="notify-item"><b>' + a.name + '</b>' +
        '<span>' + a.need + '</span>' +
        '<span class="xp">Rank ' + a.rank + ' · +' + a.xp + ' XP</span></div>';
    }).join('<div class="rule"></div>');
    document.getElementById("notify-title").textContent =
      fresh.length > 1 ? "Achievements unlocked" : "Achievement unlocked";
    document.getElementById("notify").hidden = false;
  }

  /* ---------- wiring ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    MB = window.MB;
    if (!MB) return;

    document.getElementById("notify-ok").addEventListener("click", function () {
      MB.markSeen(achievements().filter(function (a) { return a.got; }).map(function (a) { return a.id; }));
      document.getElementById("notify").hidden = true;
    });

    MB.onRender(function () {
      cache = null;
      renderStatus();
      renderStats();
      renderAch();
      checkNew();
    });

    renderStatus();
    renderStats();
    renderAch();
    checkNew();
  });
})();
