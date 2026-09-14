/* Marathon Plan — Target 4:30:00 — Race Sunday 6 December 2026
   Data transcribed from the 12-week plan (start Wed 16 Sep 2026).
   kind: rest | easy | long | quality | mp | gym | mobility | race
   km on quality sessions is an estimate including warm-up, recoveries and cool-down. */

const PLAN = {
  meta: {
    goalTime: "4:30:00",
    goalSeconds: 4 * 3600 + 30 * 60,
    distance: 42.195,
    goalPace: "6:24",
    raceDate: "2026-12-06",
    raceName: "Marathon",
    startDate: "2026-09-16",
    city: "Singapore"
  },

  zones: [
    { name: "Recovery",      pace: "7:40 – 8:00", feel: "Conversational, almost too slow", use: "Sunday runs, cool-downs",      fam: "aerobic" },
    { name: "Easy / Long",   pace: "7:10 – 7:30", feel: "Full sentences, nose-breathing",  use: "Bulk of long-run volume",      fam: "aerobic" },
    { name: "Marathon pace", pace: "6:24",        feel: "Controlled, 'comfortably hard'",  use: "Thursday blocks, long-run finishes", fam: "quality" },
    { name: "Tempo",         pace: "5:55 – 6:05", feel: "Short phrases only",              use: "Tuesday tempo sessions",       fam: "quality" },
    { name: "Interval (5K)", pace: "5:20 – 5:35", feel: "Hard, 1–2 words",                 use: "Tuesday reps",                 fam: "quality" },
    { name: "Strides",       pace: "~4:30, 100 m", feel: "Fast but relaxed, not sprinting", use: "Taper weeks, race week",      fam: "quality" }
  ],

  weekShape: [
    ["Monday",    "Rest",                              "Full recovery after the weekend's long run. Non-negotiable."],
    ["Tuesday",   "Quality run — intervals or tempo",  "Keeps 6:00/km feeling easy so 6:24 feels like cruising."],
    ["Wednesday", "Gym — conditioning, 40–50 min",     "Injury-proofing and late-race form. Legs, hips, core."],
    ["Thursday",  "Medium-long with MP blocks",        "The most specific session of the week. Teaches 6:24 on tired legs."],
    ["Friday",    "Rest",                              "Pre-loads the long run. Optional 30–45 min easy spin."],
    ["Saturday",  "Long run",                          "The engine of the plan. Everything else supports this."],
    ["Sunday",    "Easy recovery run",                 "Flushes the long run and adds cheap aerobic volume."]
  ],

  splits: {
    marks: ["5 km", "10 km", "15 km", "21.1 km", "25 km", "30 km", "35 km", "40 km", "Finish"],
    even:        ["32:00", "1:04:00", "1:36:00", "2:15:03", "2:40:00", "3:12:00", "3:44:00", "4:16:00", "4:30:00"],
    recommended: ["32:45", "1:05:00", "1:36:30", "2:15:00", "2:39:40", "3:11:20", "3:43:20", "4:15:20", "4:29:30"],
    note: "Recommended means starting the first 5 km about 9 s/km slower than goal pace, settling into 6:24 by 10 km, and keeping the option to spend the last 7 km. The single most common way a 4:30 becomes a 4:55 is banking time in the first 10 km."
  },

  gym: [
    { id: "A", label: "Block A", weeks: "Weeks 1–4", sub: "Re-build", time: "~50 min",
      note: "Rebuild movement patterns after the duathlon block. Moderate load, clean reps.",
      lifts: ["Back Squat — 4 × 6 @ RPE 7", "Romanian Deadlift — 3 × 8", "Walking Lunge — 3 × 10/leg", "Standing Calf Raise — 3 × 15", "Plank — 3 × 45 s", "Pallof Press — 3 × 10/side"] },
    { id: "B", label: "Block B", weeks: "Weeks 5–8", sub: "Load", time: "~50 min",
      note: "Heaviest block. Single-leg work is the priority — it is what fails late in a marathon.",
      lifts: ["Trap-Bar or Conventional Deadlift — 4 × 5 @ RPE 8", "Bulgarian Split Squat — 3 × 8/leg", "Barbell Hip Thrust — 3 × 8", "Single-Leg Calf Raise — 3 × 12/leg", "Side Plank — 3 × 40 s/side", "Dead Bug — 3 × 10/side"] },
    { id: "C", label: "Block C", weeks: "Weeks 9–12", sub: "Maintain", time: "25–35 min",
      note: "No new loads, no new exercises, no soreness. Week 12 is mobility only — no lifting.",
      lifts: ["Goblet Squat — 3 × 8 @ RPE 6", "Step-Up — 2 × 10/leg", "Hip Thrust — 2 × 10, light", "Calf Raise — 2 × 15", "Core circuit — 8 min", "Hip mobility — 10 min"] }
  ],

  rules: [
    ["Heat is your real competitor", "You are training in Singapore. Run long on Saturday before 06:30, and accept that any run after 08:00 will be 15–25 s/km slower at the same effort — that is not lost fitness. Judge marathon-pace sessions on effort first, watch second."],
    ["Easy days must actually be easy", "7:20 feels insultingly slow when you can run 6:00. Run it anyway. Drifting easy runs to 6:45 is what turns a 71 km week into an injury instead of an adaptation."],
    ["Practise fuelling from Week 5", "One gel every 35–40 minutes plus 400–500 ml of fluid per hour, starting at 45 minutes. On race day that is roughly 7 gels. A stomach that has never done this will not do it for the first time at kilometre 30."],
    ["Never move a session forward, only backward", "If life eats Tuesday, push it to Wednesday and do the gym on Thursday. If a whole week collapses, resume where the calendar is — do not compress two weeks into one."],
    ["Stop for pain, not for fatigue", "Heavy legs are the job. Sharp or one-sided pain in the shin, knee or Achilles that changes your gait means take 3 days off and see a physio. Three days costs you nothing; three weeks costs you the race."]
  ],

  weeks: [
    { n: 1, phase: "Re-entry", km: 26, cutback: false, dates: "16 – 20 Sep",
      note: "You raced a duathlon on Sunday, so Week 1 is deliberately tiny. Your legs carry race damage even if they feel fine by Wednesday. The 14 km on Saturday is the whole week, and it should feel almost too easy.",
      s: [
        { d: "2026-09-16", kind: "easy",  t: "Easy shakeout",    x: "6 km @ 7:30. Moved from Thursday. If anything is still sore, skip it and start with the gym.", km: 6, p: "7:30" },
        { d: "2026-09-17", kind: "gym",   t: "Gym — Block A",    x: "Light re-entry, 40 min. Moderate load, clean reps." },
        { d: "2026-09-18", kind: "rest",  t: "Rest",             x: "" },
        { d: "2026-09-19", kind: "long",  t: "Long run",         x: "14 km Easy @ 7:20. The point of the week — it should feel almost too easy.", km: 14, p: "7:20" },
        { d: "2026-09-20", kind: "easy",  t: "Recovery run",     x: "6 km @ 7:45", km: 6, p: "7:45" }
      ] },

    { n: 2, phase: "Base", km: 50, cutback: false, dates: "21 – 27 Sep", note: "",
      s: [
        { d: "2026-09-21", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-09-22", kind: "quality", t: "Intervals — 6 × 800 m", x: "15 min WU + 6 × 800 m @ 5:30 (90 s jog) + 10 min CD", km: 10, p: "5:30", est: true },
        { d: "2026-09-23", kind: "gym",     t: "Gym — Block A", x: "50 min" },
        { d: "2026-09-24", kind: "easy",    t: "Medium-long run", x: "12 km Easy @ 7:15", km: 12, p: "7:15" },
        { d: "2026-09-25", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-09-26", kind: "long",    t: "Long run", x: "18 km Easy @ 7:20", km: 18, p: "7:20" },
        { d: "2026-09-27", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 3, phase: "Base", km: 55, cutback: false, dates: "28 Sep – 4 Oct", note: "",
      s: [
        { d: "2026-09-28", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-09-29", kind: "quality", t: "Tempo — 5 km", x: "15 min WU + 5 km @ 6:00 + 10 min CD", km: 8, p: "6:00", est: true },
        { d: "2026-09-30", kind: "gym",     t: "Gym — Block A", x: "50 min" },
        { d: "2026-10-01", kind: "mp",      t: "MP finish — 13 km", x: "9 km easy + last 4 km @ 6:24", km: 13, p: "6:24" },
        { d: "2026-10-02", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-03", kind: "long",    t: "Long run", x: "22 km Easy @ 7:20", km: 22, p: "7:20" },
        { d: "2026-10-04", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 4, phase: "Base", km: 61, cutback: false, dates: "5 – 11 Oct", note: "",
      s: [
        { d: "2026-10-05", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-06", kind: "quality", t: "Intervals — 8 × 800 m", x: "15 min WU + 8 × 800 m @ 5:25 (90 s jog) + 10 min CD", km: 12, p: "5:25", est: true },
        { d: "2026-10-07", kind: "gym",     t: "Gym — Block A", x: "50 min" },
        { d: "2026-10-08", kind: "mp",      t: "MP blocks — 14 km", x: "2 × 3 km @ 6:24 with 3 min easy float", km: 14, p: "6:24" },
        { d: "2026-10-09", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-10", kind: "long",    t: "Long run", x: "25 km Easy @ 7:20", km: 25, p: "7:20" },
        { d: "2026-10-11", kind: "easy",    t: "Recovery run", x: "9 km @ 7:45", km: 9, p: "7:45" }
      ] },

    { n: 5, phase: "First build", km: 67, cutback: false, dates: "12 – 18 Oct",
      note: "Fuelling practice starts here: one gel every 35–40 min plus 400–500 ml fluid per hour on every long run.",
      s: [
        { d: "2026-10-12", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-13", kind: "quality", t: "Tempo — 8 km", x: "15 min WU + 8 km @ 6:00 + 10 min CD", km: 11, p: "6:00", est: true },
        { d: "2026-10-14", kind: "gym",     t: "Gym — Block B", x: "50 min. Heaviest block begins." },
        { d: "2026-10-15", kind: "mp",      t: "MP finish — 15 km", x: "9 km easy + last 6 km @ 6:24", km: 15, p: "6:24" },
        { d: "2026-10-16", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-17", kind: "long",    t: "Long run", x: "28 km Easy @ 7:20. First fuelled long run.", km: 28, p: "7:20" },
        { d: "2026-10-18", kind: "easy",    t: "Recovery run", x: "9 km @ 7:45", km: 9, p: "7:45" }
      ] },

    { n: 6, phase: "First build", km: 49, cutback: true, dates: "19 – 25 Oct",
      note: "Deliberate cutback week. Do not 'make it up'.",
      s: [
        { d: "2026-10-19", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-20", kind: "quality", t: "Intervals — 6 × 600 m", x: "15 min WU + 6 × 600 m @ 5:20 (90 s jog) + 10 min CD", km: 8, p: "5:20", est: true },
        { d: "2026-10-21", kind: "gym",     t: "Gym — Block B", x: "Drop one set per exercise." },
        { d: "2026-10-22", kind: "easy",    t: "Medium-long run", x: "12 km Easy @ 7:15", km: 12, p: "7:15" },
        { d: "2026-10-23", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-24", kind: "long",    t: "Long run", x: "18 km Easy @ 7:25", km: 18, p: "7:25" },
        { d: "2026-10-25", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 7, phase: "Second build", km: 71, cutback: false, dates: "26 Oct – 1 Nov",
      note: "Highest-volume week of the plan.",
      s: [
        { d: "2026-10-26", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-27", kind: "quality", t: "Threshold — 3 × 3 km", x: "15 min WU + 3 × 3 km @ 6:05 (3 min jog) + 10 min CD", km: 13, p: "6:05", est: true },
        { d: "2026-10-28", kind: "gym",     t: "Gym — Block B", x: "50 min" },
        { d: "2026-10-29", kind: "mp",      t: "MP blocks — 16 km", x: "3 × 3 km @ 6:24 with 2 min easy float", km: 16, p: "6:24" },
        { d: "2026-10-30", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-10-31", kind: "long",    t: "Long run — 30 km", x: "22 km @ 7:20 + last 8 km @ 6:24", km: 30, p: "7:20 → 6:24" },
        { d: "2026-11-01", kind: "easy",    t: "Recovery run", x: "10 km @ 7:45", km: 10, p: "7:45" }
      ] },

    { n: 8, phase: "Second build", km: 57, cutback: false, dates: "2 – 8 Nov", note: "",
      s: [
        { d: "2026-11-02", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-03", kind: "quality", t: "Threshold — 2 × 4 km", x: "15 min WU + 2 × 4 km @ 6:00 (3 min jog) + 10 min CD", km: 12, p: "6:00", est: true },
        { d: "2026-11-04", kind: "gym",     t: "Gym — Block B", x: "50 min" },
        { d: "2026-11-05", kind: "mp",      t: "MP finish — 13 km", x: "5 km easy + last 8 km @ 6:24", km: 13, p: "6:24" },
        { d: "2026-11-06", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-07", kind: "long",    t: "Long run", x: "22 km Easy @ 7:20 — or race a half marathon @ 6:10–6:15", km: 22, p: "7:20" },
        { d: "2026-11-08", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 9, phase: "Peak", km: 68, cutback: false, dates: "9 – 15 Nov",
      note: "Dress rehearsal and honesty check. Run Saturday in race kit, race shoes and race fuelling. If the final 10 km at 6:24 comes in at RPE 7 or below, 4:30 is safe and 4:25 is on the table. If it is RPE 9 and you are grinding, re-target 4:40–4:45 on the day — that is a data-driven adjustment, not a failure.",
      s: [
        { d: "2026-11-09", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-10", kind: "quality", t: "Threshold — 4 × 2 km", x: "15 min WU + 4 × 2 km @ 6:00 (2 min jog) + 10 min CD", km: 12, p: "6:00", est: true },
        { d: "2026-11-11", kind: "gym",     t: "Gym — Block C", x: "35 min maintenance. No new loads." },
        { d: "2026-11-12", kind: "mp",      t: "MP blocks — 14 km", x: "2 × 5 km @ 6:24 with 3 min easy float", km: 14, p: "6:24" },
        { d: "2026-11-13", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-14", kind: "long",    t: "Peak long run — 32 km", x: "22 km @ 7:20 + last 10 km @ 6:24. Race kit, race shoes, race fuelling.", km: 32, p: "7:20 → 6:24" },
        { d: "2026-11-15", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 10, phase: "Taper", km: 56, cutback: false, dates: "16 – 22 Nov",
      note: "Taper starts — 21 days out. Volume comes down, intensity does not.",
      s: [
        { d: "2026-11-16", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-17", kind: "quality", t: "Threshold — 6 km", x: "15 min WU + 6 km @ 6:05 + 10 min CD", km: 9, p: "6:05", est: true },
        { d: "2026-11-18", kind: "gym",     t: "Gym — Block C", x: "35 min maintenance" },
        { d: "2026-11-19", kind: "mp",      t: "MP finish — 12 km", x: "7 km easy + last 5 km @ 6:24", km: 12, p: "6:24" },
        { d: "2026-11-20", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-21", kind: "long",    t: "Long run — 24 km", x: "16 km @ 7:20 + last 8 km @ 6:24", km: 24, p: "7:20 → 6:24" },
        { d: "2026-11-22", kind: "easy",    t: "Recovery run", x: "8 km @ 7:45", km: 8, p: "7:45" }
      ] },

    { n: 11, phase: "Taper", km: 43, cutback: true, dates: "23 – 29 Nov", note: "Deliberate cutback. Legs should start feeling springy and impatient.",
      s: [
        { d: "2026-11-23", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-24", kind: "quality", t: "Sharpener — 4 × 1 km", x: "15 min WU + 4 × 1 km @ 5:45 (2 min jog) + 10 min CD", km: 8, p: "5:45", est: true },
        { d: "2026-11-25", kind: "gym",     t: "Gym — Block C", x: "25 min, bodyweight + mobility only" },
        { d: "2026-11-26", kind: "mp",      t: "MP finish — 10 km", x: "7 km easy + last 3 km @ 6:24", km: 10, p: "6:24" },
        { d: "2026-11-27", kind: "rest",    t: "Rest", x: "" },
        { d: "2026-11-28", kind: "long",    t: "Long run", x: "16 km Easy @ 7:20", km: 16, p: "7:20" },
        { d: "2026-11-29", kind: "easy",    t: "Recovery run", x: "6 km @ 7:45", km: 6, p: "7:45" }
      ] },

    { n: 12, phase: "Race week", km: 57, cutback: false, dates: "30 Nov – 6 Dec", race: true,
      note: "Nothing you do this week makes you fitter. Sleep, hydrate, salt your food, and keep the legs turning over.",
      s: [
        { d: "2026-11-30", kind: "rest",     t: "Rest", x: "" },
        { d: "2026-12-01", kind: "quality",  t: "Race-pace primer — 3 km", x: "15 min WU + 3 km @ 6:24 + 10 min CD", km: 6, p: "6:24", est: true },
        { d: "2026-12-02", kind: "mobility", t: "Mobility / foam roll", x: "20 min. No lifting." },
        { d: "2026-12-03", kind: "easy",     t: "Easy + strides", x: "6 km @ 7:30 + 4 × 100 m strides", km: 6, p: "7:30" },
        { d: "2026-12-04", kind: "rest",     t: "Rest", x: "" },
        { d: "2026-12-05", kind: "easy",     t: "Shakeout + strides", x: "3 km @ 7:30 + 3 × 100 m strides", km: 3, p: "7:30" },
        { d: "2026-12-06", kind: "race",     t: "MARATHON", x: "42.195 km — target 4:30:00 at 6:24/km. Start the first 5 km about 9 s/km slower than goal pace.", km: 42.195, p: "6:24" }
      ] }
  ]
};

PLAN.family = { easy: "aerobic", long: "aerobic", quality: "quality", mp: "quality", race: "quality", gym: "strength", mobility: "strength", rest: "rest" };
PLAN.kindLabel = { easy: "Easy", long: "Long", quality: "Quality", mp: "MP", race: "Race", gym: "Gym", mobility: "Mobility", rest: "Rest" };
