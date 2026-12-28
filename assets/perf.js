/* Analysis: rolling distance, whether easy runs are staying easy, goal-pace sessions,
   and recent weeks against the plan. Reports what was logged and changes nothing. */

(function () {
  "use strict";

  const C = CORE, A = APP, $ = A.$;
  const BAND = 15;            // s/km either side of the middle of the easy range
  const LIMIT = 20;           // this much faster than planned stops being an easy run
  const SHOWN = 24;           // most recent easy runs on the chart

  const empty = (msg) => '<p class="perf-empty">' + msg + '</p>';
  const tile = (value, unit, label, tone) => '<div class="tile ' + (tone || "") + '"><b>' + value + (unit === "%" ? "%" : unit ? '<i>' + unit + '</i>' : "") + '</b><span>' + label + '</span></div>';

  function rolling(days) {
    const t = C.today();
    return C.doneList(C.past.concat(C.current)).reduce((a, r) => {
      const g = C.daysBetween(r.s.d, t);
      return a + (g >= 0 && g < days ? r.e.km || 0 : 0);
    }, 0);
  }

  function tiles() {
    const week = Math.round(rolling(7)), month = Math.round(rolling(28));
    const due = C.current.filter((s) => C.isRun(s) && s.d <= C.today()), hit = due.filter((s) => C.isDone(s.d)).length, p = due.length ? hit / due.length : 0;
    return '<div class="tiles">' + tile(week, "km", "last 7 days") + tile(month, "km", "last 28 days") +
      (due.length ? tile(Math.round(p * 100), "%", hit + " of " + due.length + " runs done", p >= 0.85 ? "good" : p >= 0.6 ? "" : "warn")
        : tile(C.daysBetween(C.today(), PLAN.meta.startDate), "", "days to block 1")) + '</div>';
  }

  /* ---------- easy runs ---------- */

  function chart(runs) {
    const box = $("perf-body"), W = Math.max(260, box.clientWidth || 328), H = 150, left = 34, top = 18, base = H - 10;
    const span = Math.max(45, Math.min(90, Math.ceil(Math.max.apply(null, runs.map((r) => Math.abs(r.drift))) / 15) * 15));
    const y = (v) => (top + base) / 2 - (v / span) * ((base - top) / 2);
    const out = ['<rect class="c-band" x="' + left + '" y="' + y(BAND) + '" width="' + (W - left) + '" height="' + (y(-BAND) - y(BAND)) + '"/>'];
    [span, 0, -span].forEach((v) => {
      out.push('<line class="' + (v ? "c-grid" : "c-axis") + '" x1="' + left + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/>');
      out.push('<text class="c-lbl" x="' + (left - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + '</text>');
    });
    out.push('<text class="c-lbl" x="' + (left + 4) + '" y="' + (top + 12) + '">slower</text><text class="c-lbl" x="' + (left + 4) + '" y="' + (base - 5) + '">faster</text>');
    const room = W - left - 60, step = runs.length > 1 ? room / (runs.length - 1) : 0;
    runs.forEach((r, i) => {
      const x = left + 50 + (runs.length > 1 ? step * i : room / 2), v = Math.max(-span, Math.min(span, r.drift));
      out.push('<circle class="c-dot' + (r.drift < -LIMIT ? " hot" : "") + '" cx="' + x.toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="5"/>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="12" fill="transparent"><title>' + A.fmtDate(r.d) + ", " + r.t + ": " +
        C.fmtPace(r.pace) + "/km, planned " + C.fmtPace(r.plan) + "/km</title></circle>");
    });
    return '<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Pace of the last ' + runs.length +
      ' easy runs against plan, in seconds per kilometre.">' + out.join("") + '</svg>';
  }

  function easyRuns() {
    const runs = C.doneList(C.current).filter((r) => C.isPlain(r.s) && r.e.km > 0 && r.e.time > 0).map((r) => {
      const pace = r.e.time / r.e.km, plan = C.plannedPace(r.s);
      return { d: r.s.d, t: r.s.t, pace: pace, plan: plan, drift: pace - plan };
    }).slice(-SHOWN);
    const head = '<h3>Are easy runs easy?</h3>';
    if (!runs.length) return head + empty("Log an easy or long run with its time and it appears here as a dot, against the pace it was meant to be.");

    const last = runs.slice(-5), avg = last.reduce((a, r) => a + r.drift, 0) / last.length;
    const which = last.length === 1 ? "Your last easy run was" : "Your last " + last.length + " easy runs average";
    const text = avg < -BAND ? [" warn", which + " <b>" + Math.round(-avg) + " s/km faster</b> than planned. Slow down, or Tuesdays and Saturdays will suffer."]
      : avg > BAND ? ["", which + " <b>" + Math.round(avg) + " s/km slower</b> than planned. In the heat that's normal, so judge these by effort."]
      : [" good", which + " <b>within " + Math.max(1, Math.round(Math.abs(avg))) + " s/km</b> of plan. Keep them there."];
    return head + chart(runs) + '<p class="perf-note' + text[0] + '">' + text[1] + '</p>' +
      '<p class="perf-note">Seconds per km against plan, oldest first. The shaded band is the easy range.</p>';
  }

  /* ---------- goal pace ---------- */

  function goalPace() {
    const runs = C.doneList(C.current).filter((r) => C.hasMp(r.s) && r.s.kind !== "race" && r.e.mp > 0).slice(-6);
    const first = C.current.filter((s) => s.gp)[0], head = '<h3>Goal-pace runs</h3>';
    if (!runs.length) {
      return C.today() < C.addDays(first.d, -14) ? "" : head + empty("The first one is " + A.fmtLong(first.d) + ". The log form asks for the pace of the goal-pace kilometres alone, and they line up here against " + C.fmtPace(C.goalPace()) + "/km.");
    }
    return head + '<div class="scroll"><table><thead><tr><th>Session</th><th class="n">Pace</th><th class="n">vs ' + C.fmtPace(C.goalPace()) + '</th></tr></thead><tbody>' +
      runs.map((r) => {
        const diff = Math.round(r.e.mp - C.goalPace());
        return '<tr><td>' + r.s.t + '<small>' + A.fmtDate(r.s.d) + '</small></td><td class="n">' + C.fmtPace(r.e.mp) + '</td><td class="n ' +
          (diff <= 3 ? "good" : diff > 12 ? "warn" : "") + '">' + (diff > 0 ? "+" : diff < 0 ? "−" : "") + Math.abs(diff) + ' s</td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  /* ---------- weeks ---------- */

  function weeks() {
    const t = C.today(), list = PLAN.weeks.filter((w) => w.from <= t).slice(-4);
    if (!list.length) return "";
    return '<h3>Week by week</h3><div class="scroll"><table><thead><tr><th>Week</th><th class="n">Planned</th><th class="n">Done</th><th class="n">Runs</th></tr></thead><tbody>' +
      list.map((w) => {
        const got = C.weekKm(w), h = C.weekHit(w), over = w.to < t;
        return '<tr><td>' + w.n + '<small>' + A.fmtDate(w.from) + '</small></td><td class="n">' + w.km + ' km</td><td class="n">' + Math.round(got) + ' km</td><td class="n ' +
          (h.hit === h.due ? "good" : over && h.hit < 3 ? "warn" : "") + '">' + h.hit + "/" + h.due + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  A.onRender(() => { $("perf-body").innerHTML = tiles() + easyRuns() + goalPace() + weeks(); });
})();
