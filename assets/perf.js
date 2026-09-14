/* Performance readouts and the race-target decision.
   Everything here reports what you logged — nothing rewrites the plan.
   The one exception is the target itself, which the plan explicitly puts up
   for review after the week 9 dress rehearsal. */

(function () {
  "use strict";

  var MB;
  var BAND = 15;            // s/km either side of plan that counts as on-plan
  var DRIFT_LIMIT = 20;     // running easy days this much faster than plan is the failure mode

  /* ---------- gathering ---------- */

  function logs() {
    var log = MB.log();
    return MB.sessions
      .filter(function (s) { return log[s.d] && log[s.d].done; })
      .map(function (s) { return { s: s, e: log[s.d] }; });
  }

  function daysAgo(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function kmBetween(from, to) {
    return logs().reduce(function (a, r) {
      return a + (r.s.d >= from && r.s.d <= to && r.e.km ? r.e.km : 0);
    }, 0);
  }

  // Easy and recovery runs only: a session with an MP block averages out to
  // something that means nothing, so those are excluded here.
  function easyRuns() {
    return logs().filter(function (r) {
      return (r.s.kind === "easy" || r.s.kind === "long") && !MB.hasMp(r.s) &&
             r.e.km > 0 && r.e.time > 0 && MB.plannedPace(r.s);
    }).map(function (r) {
      return {
        d: r.s.d,
        title: r.s.t,
        actual: r.e.time / r.e.km,
        planned: MB.plannedPace(r.s),
        drift: r.e.time / r.e.km - MB.plannedPace(r.s)
      };
    });
  }

  function mpRuns() {
    return logs().filter(function (r) { return MB.hasMp(r.s) && r.e.mp > 0; })
      .map(function (r) { return { d: r.s.d, title: r.s.t, mp: r.e.mp }; });
  }

  function adherence() {
    var t = MB.today();
    var due = MB.sessions.filter(function (s) { return s.d <= t; });
    var log = MB.log();
    var hit = due.filter(function (s) { return log[s.d] && log[s.d].done; });
    return { due: due.length, hit: hit.length };
  }

  /* ---------- small pieces ---------- */

  function tile(value, unit, label, tone) {
    return '<div class="tile' + (tone ? " " + tone : "") + '">' +
      '<b>' + value + (unit ? '<i>' + unit + '</i>' : "") + '</b>' +
      '<span>' + label + '</span></div>';
  }

  function empty(msg) {
    return '<p class="perf-empty">' + msg + '</p>';
  }

  /* ---------- easy-pace drift chart ---------- */

  function driftChart(runs) {
    var W = 360, H = 130, padL = 34, padR = 10, padT = 14, padB = 22;
    var iw = W - padL - padR, ih = H - padT - padB;
    var span = Math.max(45, Math.ceil(Math.max.apply(null,
      runs.map(function (r) { return Math.abs(r.drift); }).concat([30])) / 15) * 15);
    var y = function (v) { return padT + ih / 2 - (v / span) * (ih / 2); };
    var parts = [];

    // the on-plan band, drawn first so marks sit on top
    parts.push('<rect class="c-band" x="' + padL + '" y="' + y(BAND) + '" width="' + iw +
      '" height="' + (y(-BAND) - y(BAND)) + '" rx="2"/>');

    [span, BAND, 0, -BAND, -span].forEach(function (v) {
      parts.push('<line class="' + (v === 0 ? "c-axis" : "c-grid") + '" x1="' + padL + '" y1="' + y(v).toFixed(1) +
        '" x2="' + (W - padR) + '" y2="' + y(v).toFixed(1) + '"/>');
      parts.push('<text class="c-lbl" x="' + (padL - 6) + '" y="' + (y(v) + 3.2).toFixed(1) +
        '" text-anchor="end">' + (v > 0 ? "+" : "") + v + '</text>');
    });

    var inset = 8, plot = iw - inset * 2;
    var step = runs.length > 1 ? plot / (runs.length - 1) : 0;
    runs.forEach(function (r, i) {
      var cx = runs.length > 1 ? padL + inset + step * i : padL + iw / 2;
      var cy = y(Math.max(-span, Math.min(span, r.drift)));
      var tooFast = r.drift < -DRIFT_LIMIT;
      parts.push('<circle class="c-dot' + (tooFast ? " hot" : "") + '" cx="' + cx.toFixed(1) +
        '" cy="' + cy.toFixed(1) + '" r="4.5"><title>' + MB.fmtDate(r.d) + " — " + r.title + ": " +
        MB.fmtPace(r.actual) + "/km against " + MB.fmtPace(r.planned) + "/km planned</title></circle>");
    });

    parts.push('<text class="c-lbl" x="' + padL + '" y="' + (H - 4) + '">slower than plan above the line · faster below</text>');

    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Easy-run pace against plan, ' +
      'in seconds per kilometre. ' + runs.length + ' runs logged.">' + parts.join("") + '</svg>';
  }

  function renderDrift() {
    var runs = easyRuns();
    if (!runs.length) {
      return '<h3>Easy-run pace against plan</h3>' +
        empty('Nothing here yet. Log an easy or long run with its time and each one appears as a dot: ' +
          'above the line is slower than the plan asks, below is faster. The shaded band is ±' + BAND + ' s/km — ' +
          'inside it you are running the plan as written.');
    }

    var recent = runs.slice(-5);
    var avg = recent.reduce(function (a, r) { return a + r.drift; }, 0) / recent.length;
    var tone = avg < -DRIFT_LIMIT ? "warn" : "good";
    var verdict = avg < -DRIFT_LIMIT
      ? "Your last " + recent.length + " easy runs average <b>" + Math.round(-avg) + " s/km faster</b> than planned. " +
        "That is the drift the plan warns about — easy days run hard are what turn a 71 km week into an injury."
      : avg > BAND
        ? "Your last " + recent.length + " easy runs average <b>" + Math.round(avg) + " s/km slower</b> than planned. " +
          "In Singapore heat that is expected, not lost fitness — judge these on effort."
        : "Your last " + recent.length + " easy runs sit within <b>" + Math.round(Math.abs(avg)) +
          " s/km</b> of plan. That is exactly where easy days belong.";

    return '<h3>Easy-run pace against plan</h3>' +
      driftChart(runs) +
      '<p class="perf-note ' + tone + '">' + verdict + '</p>';
  }

  /* ---------- marathon-pace blocks ---------- */

  function renderMp() {
    var runs = mpRuns();
    var target = MB.mp();

    if (!runs.length) {
      return '<h3>Marathon-pace blocks</h3>' +
        empty('When you log a session with an MP block, the questionnaire asks for the pace of those ' +
          'kilometres alone. They land here against the <b>' + MB.fmtPace(target) + '/km</b> target — ' +
          'the average pace of the whole session would not tell you anything.');
    }

    var rows = runs.slice(-6).map(function (r) {
      var diff = Math.round(r.mp - target);
      var tone = diff <= 3 ? "good" : diff <= 12 ? "" : "warn";
      return '<tr><td>' + MB.fmtDate(r.d) + '</td><td>' + r.title + '</td>' +
        '<td class="n">' + MB.fmtPace(r.mp) + '</td>' +
        '<td class="n ' + tone + '">' + (diff > 0 ? "+" : "") + diff + ' s</td></tr>';
    }).join("");

    var last = runs[runs.length - 1];
    return '<h3>Marathon-pace blocks</h3>' +
      '<div class="scroll"><table><thead><tr><th>Date</th><th>Session</th>' +
      '<th class="n">MP</th><th class="n">vs ' + MB.fmtPace(target) + '</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>' +
      '<p class="perf-note">Most recent: <b>' + MB.fmtPace(last.mp) + '/km</b> on ' + MB.fmtDate(last.d) + '.</p>';
  }

  /* ---------- weeks ---------- */

  function renderWeeks() {
    var log = MB.log(), t = MB.today();
    var rows = PLAN.weeks.filter(function (w) { return w.s[0].d <= t; }).slice(-4);
    if (!rows.length) {
      return '<h3>Volume, planned against actual</h3>' +
        empty('Fills in once the block starts on 16 September.');
    }
    return '<h3>Volume, planned against actual</h3>' +
      '<div class="scroll"><table><thead><tr><th>Week</th><th class="n">Planned</th>' +
      '<th class="n">Logged</th><th class="n">Hit</th></tr></thead><tbody>' +
      rows.map(function (w) {
        var got = w.s.reduce(function (a, s) { return a + (log[s.d] && log[s.d].done && log[s.d].km ? log[s.d].km : 0); }, 0);
        var pct = Math.round((got / w.km) * 100);
        var tone = pct >= 90 ? "good" : pct >= 70 ? "" : "warn";
        return '<tr><td>' + w.n + ' · ' + w.phase + '</td><td class="n">' + w.km + '</td>' +
          '<td class="n">' + (got ? Math.round(got) : "—") + '</td>' +
          '<td class="n ' + tone + '">' + (got ? pct + "%" : "—") + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  /* ---------- the panel ---------- */

  function renderPerf() {
    var t = MB.today();
    var seven = kmBetween(daysAgo(6), t);
    var four = kmBetween(daysAgo(27), t);
    var a = adherence();

    var tiles = '<div class="tiles">' +
      tile(seven ? Math.round(seven) : "—", seven ? "km" : "", "last 7 days") +
      tile(four ? Math.round(four) : "—", four ? "km" : "", "last 28 days") +
      (a.due
        ? tile(Math.round((a.hit / a.due) * 100), "%", a.hit + " of " + a.due + " sessions done",
            a.hit / a.due >= 0.85 ? "good" : a.hit / a.due >= 0.6 ? "" : "warn")
        : tile("—", "", "plan starts 16 Sep")) +
      '</div>';

    document.getElementById("perf-body").innerHTML =
      tiles + renderDrift() + renderMp() + renderWeeks();
  }

  /* ---------- race target ---------- */

  var OPTIONS = [
    { sec: 15900, label: "4:25" },
    { sec: 16200, label: "4:30" },
    { sec: 16800, label: "4:40" },
    { sec: 17100, label: "4:45" }
  ];

  function verdictFor(rpe) {
    if (rpe == null) return null;
    if (rpe <= 7) {
      return { tone: "good", head: "4:30 is safe.",
        body: "The plan's rule: a final 10 km at RPE 7 or below means the target holds, and <b>4:25 is on the table</b>. " +
              "Take it below, or leave the target where it is." };
    }
    if (rpe === 8) {
      return { tone: "", head: "Hold 4:30.",
        body: "Right at the edge of comfortable. The plan backs 4:30 here — it does not back going faster." };
    }
    return { tone: "warn", head: "Re-target 4:40–4:45.",
      body: "A final 10 km at RPE 9 and grinding is the plan's own signal to move the target. " +
            "Pick 4:40 or 4:45 below — that is a data-driven adjustment on the evidence of your own " +
            "dress rehearsal, not a failure." };
  }

  function renderTarget() {
    var rehearsal = MB.rehearsalDate;
    var e = MB.entry(rehearsal);
    var rpe = MB.rehearsalRpe();
    var goal = MB.goal();
    var body = [];

    document.getElementById("target-eyebrow").textContent =
      MB.retargeted() ? "moved from 4:30:00" : "as written";

    body.push('<div class="goal-now"><b>' + MB.fmtClock(goal) + '</b>' +
      '<span>' + MB.fmtPace(MB.mp()) + '/km · every marathon-pace session and the split table follow this</span></div>');

    if (!e || !e.done) {
      body.push('<p class="perf-note">The week 9 dress rehearsal — <b>32 km on Saturday 14 November</b>, ' +
        'race kit, race shoes, race fuelling — decides whether this number holds. ' +
        'Log it and this panel asks the one question that settles it.</p>');
    } else {
      body.push('<div class="ask"><span class="qlabel" id="reh-label">How did the final 10 km at marathon pace feel?</span>' +
        '<div class="rpe" id="reh-rpe" role="radiogroup" aria-labelledby="reh-label">' +
        [1,2,3,4,5,6,7,8,9,10].map(function (i) {
          return '<button type="button" role="radio" aria-checked="' + (rpe === i) + '" data-rpe="' + i + '">' + i + '</button>';
        }).join("") + '</div></div>');

      var v = verdictFor(rpe);
      if (v) {
        body.push('<div class="verdict ' + v.tone + '"><b>' + v.head + '</b><p>' + v.body + '</p></div>');
      }
    }

    body.push('<div class="goal-set"><span class="eyebrow">Set target</span><div class="opts">' +
      OPTIONS.map(function (o) {
        return '<button type="button" class="opt" aria-pressed="' + (Math.abs(goal - o.sec) < 1) +
          '" data-goal="' + o.sec + '">' + o.label + '</button>';
      }).join("") + '</div></div>');

    if (MB.retargeted()) {
      body.push('<p class="perf-note">Marathon-pace sessions now read <b>' + MB.fmtPace(MB.mp()) +
        '/km</b>. Easy and recovery paces are unchanged — those are anchored to effort, not to the target.</p>');
    }

    document.getElementById("target-body").innerHTML = body.join("");
  }

  /* ---------- wiring ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    MB = window.MB;
    if (!MB) return;

    document.getElementById("target-body").addEventListener("click", function (ev) {
      var goalBtn = ev.target.closest("[data-goal]");
      if (goalBtn) { MB.setGoal(+goalBtn.dataset.goal); return; }
      var rpeBtn = ev.target.closest("#reh-rpe [data-rpe]");
      if (rpeBtn) {
        var v = +rpeBtn.dataset.rpe;
        MB.setRehearsalRpe(MB.rehearsalRpe() === v ? 0 : v);
      }
    });

    MB.onRender(function () { renderPerf(); renderTarget(); });
    renderPerf();
    renderTarget();
  });
})();
