/* What a race result is worth, and the training paces that follow from it.

   Equivalent performances use the published Daniels–Gilbert equations (Oxygen
   Power, 1979): oxygen cost of a speed, and the share of maximum that can be held
   for a given time. Recreational runners slow down more over the marathon than
   those equations allow — in Vickers & Vertosick (2016, n = 2,303) the standard
   formula was at least 10 minutes too fast for half of them — so marathon
   predictions here are the half-marathon equivalent × 2.15, not × 2.09. */

const FIT = (function () {
  "use strict";

  const HALF = 21.0975, FULL = 42.195;
  const FADE = 2.15;

  const cost = (v) => -4.60 + 0.182258 * v + 0.000104 * v * v;            // v in m/min
  const share = (t) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  const speed = (vo2) => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (vo2 + 4.60))) / (2 * 0.000104);

  // Fitness level behind a time over 1.5–21.1 km.
  function raw(km, sec) { const t = sec / 60; return cost((km * 1000) / t) / share(t); }

  // Time in seconds for a distance at a level, by bisection (time falls as level rises).
  function time(level, km) {
    if (km > 30) return time(level, HALF) * FADE;
    let lo = km * 120, hi = km * 900;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (raw(km, mid) > level) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Marathons go through the half-marathon equivalent, so a 4:30 reads back as 4:30.
  function level(km, sec) { return km > 30 ? raw(HALF, sec / FADE) : raw(km, sec); }

  // Seconds per km at a share of maximum.
  function pace(lv, pct) { return 60000 / speed(lv * pct); }

  // [quickest, slowest] per zone, as shares of maximum.
  const ZONES = { R: [0.635, 0.60], E: [0.70, 0.645], S: [0.795, 0.75], T: [0.88, 0.86], I: [0.99, 0.955] };

  function zone(lv, z) { return ZONES[z].map((p) => pace(lv, p)); }

  return { HALF, FULL, level, time, pace, zone, ZONES };
})();

if (typeof module !== "undefined") module.exports = FIT;
