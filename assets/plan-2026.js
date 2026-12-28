/* The 2026 block, kept as run: 12 weeks to a 4:30 marathon on 6 December 2026.
   The log is keyed by date, so these sessions are what give the 2026 entries their
   titles, XP and achievements. Nothing here is scheduled any more. */

const PLAN_2026 = {
  goalSeconds: 16200,
  startDate: "2026-09-16",
  raceDate: "2026-12-06",
  weeks: [
    { n: 1, phase: "Re-entry", km: 26, s: [
      { d: "2026-09-16", kind: "easy", t: "Easy shakeout", km: 6, p: "7:30" },
      { d: "2026-09-17", kind: "gym", t: "Gym — Block A" },
      { d: "2026-09-19", kind: "long", t: "Long run", km: 14, p: "7:20" },
      { d: "2026-09-20", kind: "easy", t: "Recovery run", km: 6, p: "7:45" }
    ] },
    { n: 2, phase: "Base", km: 50, s: [
      { d: "2026-09-22", kind: "quality", t: "Intervals — 6 × 800 m", km: 10, p: "5:30" },
      { d: "2026-09-23", kind: "gym", t: "Gym — Block A" },
      { d: "2026-09-24", kind: "easy", t: "Medium-long run", km: 12, p: "7:15" },
      { d: "2026-09-26", kind: "long", t: "Long run", km: 18, p: "7:20" },
      { d: "2026-09-27", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 3, phase: "Base", km: 55, s: [
      { d: "2026-09-29", kind: "quality", t: "Tempo — 5 km", km: 8, p: "6:00" },
      { d: "2026-09-30", kind: "gym", t: "Gym — Block A" },
      { d: "2026-10-01", kind: "mp", t: "MP finish — 13 km", km: 13, p: "6:24" },
      { d: "2026-10-03", kind: "long", t: "Long run", km: 22, p: "7:20" },
      { d: "2026-10-04", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 4, phase: "Base", km: 61, s: [
      { d: "2026-10-06", kind: "quality", t: "Intervals — 8 × 800 m", km: 12, p: "5:25" },
      { d: "2026-10-07", kind: "gym", t: "Gym — Block A" },
      { d: "2026-10-08", kind: "mp", t: "MP blocks — 14 km", km: 14, p: "6:24" },
      { d: "2026-10-10", kind: "long", t: "Long run", km: 25, p: "7:20" },
      { d: "2026-10-11", kind: "easy", t: "Recovery run", km: 9, p: "7:45" }
    ] },
    { n: 5, phase: "First build", km: 67, s: [
      { d: "2026-10-13", kind: "quality", t: "Tempo — 8 km", km: 11, p: "6:00" },
      { d: "2026-10-14", kind: "gym", t: "Gym — Block B" },
      { d: "2026-10-15", kind: "mp", t: "MP finish — 15 km", km: 15, p: "6:24" },
      { d: "2026-10-17", kind: "long", t: "Long run", km: 28, p: "7:20" },
      { d: "2026-10-18", kind: "easy", t: "Recovery run", km: 9, p: "7:45" }
    ] },
    { n: 6, phase: "First build", km: 49, s: [
      { d: "2026-10-20", kind: "quality", t: "Intervals — 6 × 600 m", km: 8, p: "5:20" },
      { d: "2026-10-21", kind: "gym", t: "Gym — Block B" },
      { d: "2026-10-22", kind: "easy", t: "Medium-long run", km: 12, p: "7:15" },
      { d: "2026-10-24", kind: "long", t: "Long run", km: 18, p: "7:25" },
      { d: "2026-10-25", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 7, phase: "Second build", km: 71, s: [
      { d: "2026-10-27", kind: "quality", t: "Threshold — 3 × 3 km", km: 13, p: "6:05" },
      { d: "2026-10-28", kind: "gym", t: "Gym — Block B" },
      { d: "2026-10-29", kind: "mp", t: "MP blocks — 16 km", km: 16, p: "6:24" },
      { d: "2026-10-31", kind: "long", t: "Long run — 30 km", km: 30, p: "7:20 → 6:24" },
      { d: "2026-11-01", kind: "easy", t: "Recovery run", km: 10, p: "7:45" }
    ] },
    { n: 8, phase: "Second build", km: 57, s: [
      { d: "2026-11-03", kind: "quality", t: "Threshold — 2 × 4 km", km: 12, p: "6:00" },
      { d: "2026-11-04", kind: "gym", t: "Gym — Block B" },
      { d: "2026-11-05", kind: "mp", t: "MP finish — 13 km", km: 13, p: "6:24" },
      { d: "2026-11-07", kind: "long", t: "Long run", km: 22, p: "7:20" },
      { d: "2026-11-08", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 9, phase: "Peak", km: 68, s: [
      { d: "2026-11-10", kind: "quality", t: "Threshold — 4 × 2 km", km: 12, p: "6:00" },
      { d: "2026-11-11", kind: "gym", t: "Gym — Block C" },
      { d: "2026-11-12", kind: "mp", t: "MP blocks — 14 km", km: 14, p: "6:24" },
      { d: "2026-11-14", kind: "long", t: "Peak long run — 32 km", km: 32, p: "7:20 → 6:24" },
      { d: "2026-11-15", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 10, phase: "Taper", km: 56, s: [
      { d: "2026-11-17", kind: "quality", t: "Threshold — 6 km", km: 9, p: "6:05" },
      { d: "2026-11-18", kind: "gym", t: "Gym — Block C" },
      { d: "2026-11-19", kind: "mp", t: "MP finish — 12 km", km: 12, p: "6:24" },
      { d: "2026-11-21", kind: "long", t: "Long run — 24 km", km: 24, p: "7:20 → 6:24" },
      { d: "2026-11-22", kind: "easy", t: "Recovery run", km: 8, p: "7:45" }
    ] },
    { n: 11, phase: "Taper", km: 43, s: [
      { d: "2026-11-24", kind: "quality", t: "Sharpener — 4 × 1 km", km: 8, p: "5:45" },
      { d: "2026-11-25", kind: "gym", t: "Gym — Block C" },
      { d: "2026-11-26", kind: "mp", t: "MP finish — 10 km", km: 10, p: "6:24" },
      { d: "2026-11-28", kind: "long", t: "Long run", km: 16, p: "7:20" },
      { d: "2026-11-29", kind: "easy", t: "Recovery run", km: 6, p: "7:45" }
    ] },
    { n: 12, phase: "Race week", km: 57, s: [
      { d: "2026-12-01", kind: "quality", t: "Race-pace primer — 3 km", km: 6, p: "6:24" },
      { d: "2026-12-02", kind: "mobility", t: "Mobility / foam roll" },
      { d: "2026-12-03", kind: "easy", t: "Easy + strides", km: 6, p: "7:30" },
      { d: "2026-12-05", kind: "easy", t: "Shakeout + strides", km: 3, p: "7:30" },
      { d: "2026-12-06", kind: "race", t: "MARATHON", km: 42.195, p: "6:24" }
    ] }
  ]
};
