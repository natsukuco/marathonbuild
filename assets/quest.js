/* Attributes, achievements and the unlock notification. The rules for XP, rank and
   what earns an achievement are in core.js. */

(function () {
  "use strict";

  const C = CORE, A = APP, $ = A.$;
  const pct = (v, max) => Math.max(0, Math.min(100, Math.round((v / max) * 100)));
  let showAll = false;

  // 100 is the plan's own peak: its longest run and its biggest four weeks.
  const PEAK = {
    run: Math.max.apply(null, PLAN.blocks.map((b) => b.longest)),
    month: Math.max.apply(null, PLAN.weeks.slice(3, -1).map((w) => PLAN.weeks.slice(w.n - 4, w.n).reduce((a, x) => a + x.km, 0)))
  };

  /* ---------- attributes ---------- */

  function attributes() {
    const t = C.today(), now = C.doneList(C.current), all = C.doneList(C.past).concat(now);
    const since = (days) => all.filter((r) => { const g = C.daysBetween(r.s.d, t); return g >= 0 && g < days; });
    const longest = since(56).reduce((a, r) => Math.max(a, r.e.km || 0), 0);
    const month = since(28).reduce((a, r) => a + (r.e.km || 0), 0);

    const from = C.startLevel(), goal = FIT.level(FIT.FULL, C.goal());
    const last = C.results().pop(), lv = last ? FIT.level(last.km, last.time) : 0;

    const due = C.current.filter((s) => s.d <= t), ran = due.filter(C.isRun), gym = due.filter(C.isGym);
    const hit = (list) => list.filter((s) => C.isDone(s.d)).length;
    const easy = now.filter((r) => C.isPlain(r.s) && r.e.km > 0 && r.e.time > 0), kept = easy.filter(C.kept).length;
    const start = "starts " + A.fmtDate(PLAN.meta.startDate);

    return [
      ["Endurance", pct(longest, PEAK.run), longest ? A.kmText(longest) + " longest in 8 weeks" : "no runs in 8 weeks"],
      ["Stamina", pct(month, PEAK.month), month ? Math.round(month) + " km in 28 days" : "no runs in 28 days"],
      ["Speed", !lv ? 0 : lv >= goal ? 100 : pct(lv - from, goal - from), lv ? C.fmtHm(C.worth(last)) + " shape, 100 is " + C.fmtHm(C.goal()) : "no result yet"],
      ["Strength", gym.length ? pct(hit(gym), gym.length) : 0, gym.length ? hit(gym) + " of " + gym.length + " gym sessions" : start],
      ["Discipline", ran.length ? pct(hit(ran), ran.length) : 0, ran.length ? hit(ran) + " of " + ran.length + " runs" : start],
      ["Recovery", easy.length ? pct(kept, easy.length) : 0, easy.length ? kept + " of " + easy.length + " easy runs kept easy" : "no easy runs timed"]
    ];
  }

  function renderStats() {
    $("stats-body").innerHTML = '<div class="stats">' + attributes().map((s) =>
      '<div class="stat' + (s[1] ? "" : " zero") + '"><span class="name">' + s[0] + '</span><span class="bar' + (s[1] >= 100 ? " max" : "") +
      '"><i style="width:' + s[1] + '%"></i></span><span class="val">' + s[1] + '</span><span class="raw">' + s[2] + '</span></div>').join("") + '</div>';
  }

  /* ---------- achievements ---------- */

  const card = (a) => '<div class="ach' + (a.got ? " got" : "") + '"><span class="rank-chip">' + a.rank + '</span><b>' + a.name + '</b><span>' + a.need +
    '</span><span class="xp">' + (a.got ? "+" : "") + a.xp + " XP</span></div>";

  function renderAch() {
    const list = C.achievements(), got = list.filter((a) => a.got), open = list.filter((a) => !a.got);
    const next = open.slice().sort((a, b) => "EDCBAS".indexOf(a.rank) - "EDCBAS".indexOf(b.rank)).slice(0, 4);
    $("ach-count").textContent = got.length + " of " + list.length;
    $("ach-body").innerHTML = (showAll
      ? (got.length ? '<h3>Earned</h3><div class="ach-grid">' + got.map(card).join("") + '</div>' : "") +
        (open.length ? '<h3>Still locked</h3><div class="ach-grid">' + open.map(card).join("") + '</div>' : "")
      : (next.length ? '<h3>Next up</h3><div class="ach-grid">' + next.map(card).join("") + '</div>' : "")) +
      '<div class="actions"><button type="button" class="btn sm ghost" id="ach-all" aria-expanded="' + showAll + '">' +
      (showAll ? "Show fewer" : "Show all " + list.length) + '</button></div>';
  }

  /* ---------- the notification ---------- */

  function announce() {
    const seen = C.state.seenAch, fresh = C.achievements().filter((a) => a.got && seen.indexOf(a.id) < 0);
    const box = $("notify");
    if (!fresh.length || A.dialog().open || box.open) return;      // waits until the log form is closed
    const shown = fresh.sort((a, b) => b.xp - a.xp).slice(0, 5);
    $("notify-title").textContent = fresh.length > 1 ? "Achievements unlocked" : "Achievement unlocked";
    $("notify-list").innerHTML = shown.map((a) => '<div class="notify-item"><b>' + a.name + '</b><span>' + a.need + '</span><span class="xp">Rank ' +
      a.rank + " · +" + a.xp + " XP</span></div>").join('<div class="rule"></div>') +
      (fresh.length > shown.length ? '<p class="perf-note">and ' + (fresh.length - shown.length) + " more in the list below.</p>" : "");
    box.showModal();
  }

  A.onStart(() => {
    $("notify").addEventListener("close", () => {
      C.state.seenAch = C.achievements().filter((a) => a.got).map((a) => a.id);
      C.save();
    });
    $("notify-ok").addEventListener("click", () => $("notify").close());
    A.dialog().addEventListener("close", announce);
    $("ach-body").addEventListener("click", (ev) => {
      if (ev.target.closest("#ach-all")) { showAll = !showAll; renderAch(); }
    });
  });
  A.onRender(renderStats);
  A.onRender(renderAch);
  A.onRender(announce);
})();
