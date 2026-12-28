/* The compact card: today's session, the block, and the countdown. */

(function () {
  "use strict";

  const C = CORE, t = C.today(), cur = C.currentSession(), s = cur.s;
  const left = Math.max(0, C.daysBetween(t, PLAN.meta.raceDate));
  const day = (d) => C.parse(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const n = C.weekOf(t), b = C.blockOf(n), w = PLAN.weeks[n - 1], hit = C.weekHit(w);
  const pct = Math.round((Math.min(Math.max(C.daysBetween(PLAN.meta.startDate, t), 0), PLAN.weeks.length * 7) / (PLAN.weeks.length * 7)) * 100);

  let lead = "Plan finished", title = "Marathon done", meta = "", done = true;
  if (s) {
    const show = s.kind === "rest" ? C.nextRun(s.d) : s, away = C.daysBetween(t, show.d);
    done = C.isDone(show.d);
    lead = s.kind === "rest" ? "Rest day. Next: " + day(show.d) : away === 0 ? (done ? "Today, cleared" : "Today") : away === 1 ? "Tomorrow" : day(show.d);
    title = show.t;
    meta = [show.km ? Math.round(show.km * 10) / 10 + " km" : show.x.split(".")[0], show.p ? C.fill(show.p, show.week) + "/km" : show.z ? C.zonePace(show.z, show.week) + "/km" : ""].filter(Boolean).join(" · ");
  }

  document.getElementById("card").innerHTML =
    '<span class="top"><span class="rank"><b>' + C.rank() + '</b></span>' +
    '<span class="info"><span class="lead' + (done ? " done" : "") + '">' + lead + '</span><span class="sess">' + title + '</span><span class="meta">' + meta + '</span></span>' +
    '<span class="days"><b>' + left + '</b><span>' + (left === 1 ? "day" : "days") + '</span></span></span>' +
    '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
    '<span class="foot"><span>Block ' + b.n + " " + b.name + ", week " + n + '</span><span>' + (t < PLAN.meta.startDate ? "starts " + day(PLAN.meta.startDate) : hit.hit + " of " + hit.due + " runs this week") + '</span></span>';
})();
