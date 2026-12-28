/* Bring sessions in from Strava or Suunto: Strava's activities.csv, GPX or TCX files
   from either app, or one pasted line per session. Everything is read in the browser. */

(function () {
  "use strict";

  const C = CORE, A = APP, $ = A.$, esc = A.esc;
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  let read = [], rows = [], asUtc = false;

  const valid = (d) => !isNaN(d);
  const round1 = (v) => Math.round(v * 10) / 10;
  const message = (html) => '<p class="imp-msg">' + html + '</p>';

  /* ---------- readers ---------- */

  // Minimal RFC 4180: quoted fields may hold commas, quotes and line breaks.
  function csvRows(text) {
    const out = [];
    let row = [], val = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { val += '"'; i++; } else q = false; } else val += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(val); val = ""; }
      else if (c === "\n") { row.push(val); out.push(row); row = []; val = ""; }
      else if (c !== "\r") val += c;
    }
    if (val.length || row.length) { row.push(val); out.push(row); }
    return out.filter((r) => r.length > 1);
  }

  function column(head, names) {
    const h = head.map((x) => x.replace(/^\uFEFF/, "").trim().toLowerCase());
    for (const n of names) { const i = h.indexOf(n); if (i > -1) return i; }
    for (const n of names) { const i = h.findIndex((x) => x.indexOf(n) === 0); if (i > -1) return i; }
    return -1;
  }

  function fromCsv(text) {
    const table = csvRows(text);
    if (table.length < 2) return [];
    const at = {
      date: column(table[0], ["activity date", "date", "start time", "datum"]),
      name: column(table[0], ["activity name", "name", "title"]),
      dist: column(table[0], ["distance", "distance (km)", "distanz"]),
      time: column(table[0], ["moving time", "duration", "elapsed time", "time"]),
      type: column(table[0], ["activity type", "type", "sport"])
    };
    if (at.date < 0 || at.dist < 0) return [];
    const num = (v) => parseFloat(String(v).replace(/[^\d.\-]/g, ""));
    return table.slice(1).map((r) => {
      const stamp = String(r[at.date]).replace(/,/g, " ").trim(), local = new Date(stamp);
      if (!valid(local)) return null;
      // Strava doesn't say whether these times are local or UTC, so keep both readings.
      const utc = /z$|gmt|utc|[+-]\d\d:?\d\d$/i.test(stamp) ? local : new Date(stamp + " UTC");
      let km = num(r[at.dist]);
      const sec = at.time > -1 ? num(r[at.time]) : NaN;
      if (!(km >= 0)) return null;
      if (km > 200) km /= 1000;                                       // some exports use metres
      if (km === 0 && !(sec > 0)) return null;
      return { d: C.iso(local), u: C.iso(valid(utc) ? utc : local), km: round1(km), time: sec > 0 ? sec : undefined, name: at.name > -1 ? r[at.name] : "", type: at.type > -1 ? r[at.type] : "" };
    }).filter(Boolean);
  }

  function metresBetween(a, b) {
    const rad = Math.PI / 180, dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function fromXml(text, filename) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) return [];
    const all = (el, tag) => Array.prototype.slice.call(el.getElementsByTagName(tag));
    const own = filename.replace(/\.[^.]+$/, "");
    const done = (start, metres, sec, name) => (start && valid(start) && metres > 0
      ? [{ d: C.iso(start), km: round1(metres / 1000), time: sec > 0 ? sec : undefined, name: name, type: "Run" }] : []);

    const laps = all(doc, "Lap");                                     // TCX states distance and time outright
    if (laps.length) {
      const total = (tag) => laps.reduce((a, l) => { const x = l.getElementsByTagName(tag)[0]; return a + (x ? parseFloat(x.textContent) || 0 : 0); }, 0);
      const id = all(doc, "Id")[0];
      return done(new Date(laps[0].getAttribute("StartTime") || (id && id.textContent)), total("DistanceMeters"), total("TotalTimeSeconds"), own);
    }

    let pts = all(doc, "trkpt");                                      // GPX: measure the track
    if (!pts.length) pts = all(doc, "rtept");
    let metres = 0, prev = null, first = null, last = null;
    pts.forEach((p) => {
      const here = [parseFloat(p.getAttribute("lat")), parseFloat(p.getAttribute("lon"))];
      if (!isFinite(here[0]) || !isFinite(here[1])) return;
      if (prev) metres += metresBetween(prev, here);
      prev = here;
      const stamp = p.getElementsByTagName("time")[0], when = stamp ? new Date(stamp.textContent) : null;
      if (when && valid(when)) { first = first || when; last = when; }
    });
    const name = all(doc, "name")[0];
    return done(first, metres, first ? (last - first) / 1000 : 0, name ? name.textContent : own);
  }

  // "2027-01-05 6.2 km 42:10 rpe 4 hot, felt fine", or "5 jan 6.2 42:10"
  function fromText(text) {
    return text.split(/\n+/).map((line) => {
      let rest = line.trim(), when = null, m;
      const take = (re) => { const x = rest.match(re); if (x) rest = rest.replace(x[0], " "); return x; };
      if ((m = take(/(\d{4})-(\d{2})-(\d{2})/))) when = new Date(+m[1], +m[2] - 1, +m[3]);
      else if ((m = take(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+(20\d\d))?/i))) {
        const now = new Date();
        when = new Date(m[3] ? +m[3] : now.getFullYear(), MONTHS[m[2].toLowerCase()], +m[1]);
        if (!m[3] && when - now > 7 * 86400000) when.setFullYear(when.getFullYear() - 1);   // no year: the last time that date came round
      }
      if (!when || !valid(when)) return null;
      const rpe = take(/rpe\s*:?\s*(\d{1,2})/i);
      const time = take(/\b\d{1,2}:[0-5]\d(?::[0-5]\d)?\b/);
      const dist = take(/(\d+(?:\.\d+)?)\s*km?\b/i) || take(/(\d+(?:\.\d+)?)/);
      if (!dist && !time) return null;
      const km = dist ? +dist[1] : 0;
      return { d: C.iso(when), km: round1(km), time: time ? C.parseTime(time[0], km) : undefined, rpe: rpe ? Math.min(10, +rpe[1]) : undefined,
        name: "", note: rest.replace(/[,;·|]+/g, " ").replace(/\s+/g, " ").trim() || undefined, type: "" };
    }).filter(Boolean);
  }

  /* ---------- matching to the plan ---------- */

  const sort = (a) => (/run|jog|track|trail/i.test(a.type) || !a.type ? "run"
    : /weight|strength|workout|gym|crossfit|yoga|pilates|mobility|stretch/i.test(a.type) ? "gym" : "other");
  const dateOf = (a) => (asUtc && a.u ? a.u : a.d);

  function fits(a, d) {
    const s = C.byDate[d], k = sort(a);
    if (!s || s.kind === "rest") return null;
    if (C.isGym(s)) return k === "gym" || (k === "run" && !a.km) ? s : null;
    return k === "run" && a.km > 0 ? s : null;
  }

  // Several files for one session (warm-up, race, cool-down) add up to one entry.
  function match() {
    const byDay = {};
    rows = [];
    read.forEach((a) => {
      const d = dateOf(a), s = fits(a, d), key = s ? d : d + "/" + rows.length;
      if (!s && !C.byDate[d]) return;                                 // outside both plans
      const have = byDay[key];
      if (have) {
        have.km = round1(have.km + a.km);
        have.time = (have.time || 0) + (a.time || 0) || undefined;
        if (a.name && have.name.indexOf(a.name) < 0) have.name += (have.name ? " + " : "") + a.name;
        if (a.note) have.note = (have.note ? have.note + " · " : "") + a.note;
        return;
      }
      byDay[key] = Object.assign({}, a, { d: d, s: s, take: !!s });
      rows.push(byDay[key]);
    });
    rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }

  function load(list) {
    read = list;
    const score = (utc) => read.filter((a) => fits(a, utc && a.u ? a.u : a.d)).length;
    asUtc = score(true) >= score(false);                              // whichever reading lands on more planned days
    match();
    draw();
  }

  /* ---------- the list ---------- */

  const count = () => rows.filter((r) => r.take).length;
  function button() {
    const n = count();
    $("import-apply").hidden = !n;
    $("import-apply").textContent = "Log " + A.plural(n, "session");
  }

  function draw() {
    const box = $("import-preview"), on = rows.filter((r) => r.s), off = rows.length - on.length;
    const shifts = read.some((a) => a.u && a.u !== a.d);
    if (!on.length) {
      box.innerHTML = message(!read.length
        ? "Nothing readable in that. It takes Strava's <code>activities.csv</code>, a <code>.gpx</code> or <code>.tcx</code> file, or a line like <code>2027-01-05 6.2 km 42:10 rpe 4</code>."
        : "None of the " + A.plural(read.length, "activity", "activities") + " in that fall on a planned day. If you ran a day early or late, log it by hand against the session it replaced.");
      button();
      return;
    }
    box.innerHTML = on.map((r) => {
      const i = rows.indexOf(r), have = C.isDone(r.d);
      return '<label class="imp-row"><input type="checkbox" data-i="' + i + '"' + (r.take ? " checked" : "") + '>' +
        '<span class="imp-when">' + A.fmtDayDate(r.d) + '</span>' +
        '<span class="imp-what"><b>' + esc(r.s.t) + '</b><span>' + (have ? "Replaces your entry. " : "") + esc(r.name || r.note || r.type || "typed in") + '</span></span>' +
        '<span class="imp-num">' + (r.km ? r.km + " km" : C.fmtClock(r.time || 0)) + (r.km && r.time ? '<span>' + C.fmtPace(r.time / r.km) + '/km</span>' : "") + '</span></label>';
    }).join("") +
      (shifts ? message("Dates a day out? <button type=\"button\" class=\"btn sm ghost\" id=\"import-flip\">Shift the dates</button>") : "") +
      (off ? message(A.plural(off, "other activity", "other activities") + " left out: a different sport, or no session planned that day.") : "") +
      (on.some((r) => r.s.test) ? message("A test day is in here. Open it afterwards and add your time for the test itself.") : "");
    button();
  }

  function apply() {
    const take = rows.filter((r) => r.take);
    take.forEach((r) => {
      const prev = C.entry(r.d) || {};
      C.state.log[r.d] = { done: true, km: r.km || undefined, time: r.time, test: prev.test, mp: prev.mp,
        rpe: r.rpe != null ? r.rpe : prev.rpe, note: r.note || prev.note, act: r.name || prev.act, src: "import" };
    });
    C.save();
    read = []; rows = [];
    $("import-text").value = "";
    $("import-file").value = "";
    $("import-preview").innerHTML = message("Logged " + A.plural(take.length, "session") + ". Add more, or close this.");
    $("import-apply").hidden = true;
    A.renderAll();
  }

  /* ---------- wiring ---------- */

  function readFiles(files) {
    const list = Array.prototype.slice.call(files), fit = list.filter((f) => /\.fit(\.gz)?$/i.test(f.name)).length;
    Promise.all(list.map((f) => f.text().then((text) => {
      if (/\.fit(\.gz)?$/i.test(f.name)) return [];
      if (/\.(gpx|tcx|xml)$/i.test(f.name) || /^\s*<\?xml/.test(text)) return fromXml(text, f.name);
      const table = fromCsv(text);
      return table.length ? table : fromText(text);
    }).catch(() => []))).then((lists) => {
      load([].concat.apply([], lists));
      if (fit) $("import-preview").insertAdjacentHTML("beforeend", message(A.plural(fit, ".fit file") + " skipped. Export the same activity from Suunto as GPX or TCX."));
    });
  }

  A.onStart(() => {
    const drop = $("import-drop");
    $("import-preview").innerHTML = message("Every activity that lands on a planned day is listed here first. Nothing is saved until you confirm.");
    $("import-file").addEventListener("change", (ev) => { if (ev.target.files.length) readFiles(ev.target.files); });
    ["dragover", "dragenter"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => { if (e.dataTransfer && e.dataTransfer.files.length) readFiles(e.dataTransfer.files); });
    $("import-read").addEventListener("click", () => load(fromText($("import-text").value)));
    $("import-preview").addEventListener("change", (e) => {
      if (e.target.dataset.i) { rows[+e.target.dataset.i].take = e.target.checked; button(); }
    });
    $("import-preview").addEventListener("click", (e) => {
      if (e.target.id === "import-flip") { asUtc = !asUtc; match(); draw(); }
    });
    $("import-apply").addEventListener("click", apply);
  });
})();
