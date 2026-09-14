/* Bring real sessions in from Strava or Suunto.
   Reads Strava's bulk-export activities.csv, or GPX / TCX files exported from
   either app, or a pasted line per session. Everything is parsed in the browser —
   no upload, no account, no API key. */

(function () {
  "use strict";

  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  var pending = [];

  /* ---------- helpers ---------- */

  function iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function hhmm(sec) {
    if (!sec) return "";
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0")
             : m + ":" + String(s).padStart(2, "0");
  }
  function pace(km, sec) {
    if (!km || !sec) return "";
    var p = Math.round(sec / km);
    return Math.floor(p / 60) + ":" + String(p % 60).padStart(2, "0");
  }

  /* ---------- parsers ---------- */

  // Minimal RFC-4180 reader: handles quoted fields containing commas and newlines.
  function readCsv(text) {
    var rows = [], row = [], val = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { val += '"'; i++; } else q = false; }
        else val += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(val); val = ""; }
      else if (c === "\n") { row.push(val); rows.push(row); row = []; val = ""; }
      else if (c !== "\r") val += c;
    }
    if (val.length || row.length) { row.push(val); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1; });
  }

  function findCol(head, names) {
    for (var n = 0; n < names.length; n++) {
      for (var i = 0; i < head.length; i++) {
        if (head[i].trim().toLowerCase() === names[n]) return i;
      }
    }
    for (var n2 = 0; n2 < names.length; n2++) {
      for (var j = 0; j < head.length; j++) {
        if (head[j].trim().toLowerCase().indexOf(names[n2]) === 0) return j;
      }
    }
    return -1;
  }

  function parseCsv(text, src) {
    var rows = readCsv(text);
    if (rows.length < 2) return [];
    var head = rows[0];
    var cDate = findCol(head, ["activity date", "date", "start time", "datum"]);
    var cName = findCol(head, ["activity name", "name", "title"]);
    var cDist = findCol(head, ["distance", "distance (km)", "distanz"]);
    var cMove = findCol(head, ["moving time", "duration", "elapsed time", "time"]);
    var cType = findCol(head, ["activity type", "type", "sport"]);
    if (cDate < 0 || cDist < 0) return [];

    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      var when = new Date(String(row[cDate]).replace(/,/g, " "));
      if (isNaN(when)) continue;
      var km = parseFloat(String(row[cDist]).replace(/[^\d.\-]/g, ""));
      if (!isFinite(km) || km < 0) continue;
      if (km > 200) km = km / 1000;               // some exports use metres
      var sec = cMove > -1 ? parseFloat(String(row[cMove]).replace(/[^\d.\-]/g, "")) : NaN;
      if (km === 0 && !(isFinite(sec) && sec > 0)) continue;   // nothing to log
      out.push({
        d: iso(when),
        km: Math.round(km * 10) / 10,
        time: isFinite(sec) && sec > 0 ? sec : undefined,
        name: cName > -1 ? row[cName] : "",
        type: cType > -1 ? row[cType] : "",
        src: src
      });
    }
    return out;
  }

  function haversine(a, b) {
    var R = 6371000, toRad = Math.PI / 180;
    var dLat = (b[0] - a[0]) * toRad, dLon = (b[1] - a[1]) * toRad;
    var la1 = a[0] * toRad, la2 = b[0] * toRad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function parseXml(text, filename) {
    var doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) return [];

    // TCX carries distance and duration outright — trust it over the track.
    var laps = doc.getElementsByTagName("Lap");
    if (laps.length) {
      var metres = 0, secs = 0, start = null;
      for (var i = 0; i < laps.length; i++) {
        var dm = laps[i].getElementsByTagName("DistanceMeters")[0];
        var ts = laps[i].getElementsByTagName("TotalTimeSeconds")[0];
        if (dm) metres += parseFloat(dm.textContent) || 0;
        if (ts) secs += parseFloat(ts.textContent) || 0;
        if (!start && laps[i].getAttribute("StartTime")) start = new Date(laps[i].getAttribute("StartTime"));
      }
      var id = doc.getElementsByTagName("Id")[0];
      if (!start && id) start = new Date(id.textContent);
      if (start && !isNaN(start) && metres > 0) {
        return [{ d: iso(start), km: Math.round(metres / 100) / 10, time: secs || undefined,
                  name: filename.replace(/\.[^.]+$/, ""), type: "TCX", src: "tcx" }];
      }
      return [];
    }

    // GPX: measure the track.
    var pts = doc.getElementsByTagName("trkpt");
    if (!pts.length) pts = doc.getElementsByTagName("rtept");
    if (pts.length < 2) return [];

    var metres2 = 0, prev = null, first = null, last = null;
    for (var j = 0; j < pts.length; j++) {
      var lat = parseFloat(pts[j].getAttribute("lat")), lon = parseFloat(pts[j].getAttribute("lon"));
      if (!isFinite(lat) || !isFinite(lon)) continue;
      if (prev) metres2 += haversine(prev, [lat, lon]);
      prev = [lat, lon];
      var tEl = pts[j].getElementsByTagName("time")[0];
      if (tEl) {
        var when2 = new Date(tEl.textContent);
        if (!isNaN(when2)) { if (!first) first = when2; last = when2; }
      }
    }
    if (!first || metres2 <= 0) return [];
    var nameEl = doc.getElementsByTagName("name")[0];
    return [{
      d: iso(first),
      km: Math.round(metres2 / 100) / 10,
      time: last && last > first ? (last - first) / 1000 : undefined,
      name: nameEl ? nameEl.textContent : filename.replace(/\.[^.]+$/, ""),
      type: "GPX",
      src: "gpx"
    }];
  }

  // One session per line: "2026-09-16 6.2 km 42:10 rpe 4 hot, felt fine"
  function parseText(text) {
    var out = [];
    text.split(/\n+/).forEach(function (line) {
      var raw = line.trim();
      if (!raw) return;
      var rest = raw, when = null;

      var mIso = rest.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (mIso) {
        when = new Date(+mIso[1], +mIso[2] - 1, +mIso[3]);
        rest = rest.replace(mIso[0], " ");
      } else {
        var mTxt = rest.match(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i);
        if (mTxt) {
          when = new Date(2026, MONTHS[mTxt[2].toLowerCase()], +mTxt[1]);
          rest = rest.replace(mTxt[0], " ");
        }
      }
      if (!when || isNaN(when)) return;

      var mRpe = rest.match(/rpe\s*:?\s*(\d{1,2})/i);
      var rpe;
      if (mRpe) { rpe = +mRpe[1]; rest = rest.replace(mRpe[0], " "); }

      var mTime = rest.match(/\b(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\b/);
      var sec;
      if (mTime) {
        sec = mTime[3] ? (+mTime[1] * 3600 + +mTime[2] * 60 + +mTime[3]) : (+mTime[1] * 60 + +mTime[2]);
        rest = rest.replace(mTime[0], " ");
      }

      var mKm = rest.match(/(\d+(?:\.\d+)?)\s*k?m\b/i) || rest.match(/(\d+(?:\.\d+)?)/);
      var km;
      if (mKm) { km = parseFloat(mKm[1]); rest = rest.replace(mKm[0], " "); }
      if (!isFinite(km)) return;

      out.push({
        d: iso(when), km: Math.round(km * 10) / 10, time: sec, rpe: rpe,
        name: "",
        note: rest.replace(/[,;·|]+/g, " ").replace(/\s+/g, " ").trim() || undefined,
        type: "typed", src: "manual"
      });
    });
    return out;
  }

  /* ---------- preview ---------- */

  function merge(list) {
    // Several activities on one day (double session, warm-up logged apart) add up.
    var byDay = {};
    list.forEach(function (a) {
      if (!byDay[a.d]) { byDay[a.d] = Object.assign({}, a); return; }
      var m = byDay[a.d];
      m.km = Math.round((m.km + a.km) * 10) / 10;
      m.time = (m.time || 0) + (a.time || 0) || undefined;
      if (a.name && m.name.indexOf(a.name) < 0) m.name = (m.name ? m.name + " + " : "") + a.name;
      if (a.note && (!m.note || m.note.indexOf(a.note) < 0)) m.note = (m.note ? m.note + " · " : "") + a.note;
    });
    return Object.keys(byDay).sort().map(function (d) { return byDay[d]; });
  }

  function preview(list) {
    pending = merge(list);
    var box = document.getElementById("import-preview");
    var apply = document.getElementById("import-apply");

    if (!pending.length) {
      box.innerHTML = '<p class="imp-msg">Nothing readable in that. Strava\'s <b>activities.csv</b>, a <b>.gpx</b> or <b>.tcx</b> file, ' +
        'or one line per session like <code>2026-09-16 6.2km 42:10 rpe 4</code>.</p>';
      apply.hidden = true;
      return;
    }

    var matched = 0;
    var rows = pending.map(function (a, i) {
      var s = window.MB.sessionOn(a.d);
      var strength = s && (s.kind === "gym" || s.kind === "mobility");
      a.match = !!s;
      a.take = !!s && (a.km > 0 || strength);
      if (a.take) matched++;
      return '<label class="imp-row' + (s ? "" : " off") + '">' +
        '<input type="checkbox" data-i="' + i + '"' + (a.take ? " checked" : "") + (s ? "" : " disabled") + '>' +
        '<span class="imp-when">' + new Date(a.d + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) + '</span>' +
        '<span class="imp-what">' +
          (s ? '<b>' + esc(s.t) + '</b>' : '<b>No session that day</b>') +
          '<span>' + esc(a.name || a.note || (a.src === "manual" ? "typed in" : a.type)) + '</span>' +
        '</span>' +
        '<span class="imp-num">' +
          (a.km > 0 ? a.km + ' km' : hhmm(a.time) || 'no distance') +
          (a.km > 0 && a.time
            ? '<span>' + hhmm(a.time) + (pace(a.km, a.time) ? ' · ' + pace(a.km, a.time) + '/km' : "") + '</span>'
            : "") +
        '</span>' +
      '</label>';
    }).join("");

    box.innerHTML = rows + '<p class="imp-msg">' + matched + ' of ' + pending.length +
      ' matched a session in the plan. Days with no session are skipped, and anything with no distance ' +
      'is left unticked unless it lands on a gym day — tick it yourself if it belongs.</p>';
    apply.hidden = matched === 0;
    apply.textContent = "Log " + matched + " session" + (matched === 1 ? "" : "s");
  }

  /* ---------- wiring ---------- */

  function readFiles(files) {
    var jobs = Array.prototype.map.call(files, function (f) {
      return new Promise(function (res) {
        var fr = new FileReader();
        fr.onload = function () {
          var text = String(fr.result);
          var name = f.name.toLowerCase();
          try {
            if (name.endsWith(".csv")) res(parseCsv(text, "strava"));
            else if (name.endsWith(".gpx") || name.endsWith(".tcx") || name.endsWith(".xml")) res(parseXml(text, f.name));
            else if (name.endsWith(".fit")) res([]);
            else res(text.indexOf(",") > -1 && text.indexOf("\n") > -1 ? parseCsv(text, "strava") : parseText(text));
          } catch (e) { res([]); }
        };
        fr.onerror = function () { res([]); };
        fr.readAsText(f);
      });
    });

    Promise.all(jobs).then(function (lists) {
      var all = [].concat.apply([], lists);
      var fit = Array.prototype.filter.call(files, function (f) { return /\.fit$/i.test(f.name); }).length;
      preview(all);
      if (fit) {
        document.getElementById("import-preview").insertAdjacentHTML("beforeend",
          '<p class="imp-msg">' + fit + ' .fit file' + (fit === 1 ? "" : "s") +
          ' skipped — Suunto can export the same activity as GPX or TCX, which this reads.</p>');
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var file = document.getElementById("import-file");
    var text = document.getElementById("import-text");

    document.getElementById("import-preview").innerHTML =
      '<p class="imp-msg">Choose a file or paste your sessions, and every activity that lands on a ' +
      'plan day is listed here for you to confirm before anything is logged.</p>';

    file.addEventListener("change", function () { if (file.files.length) readFiles(file.files); });

    var drop = document.getElementById("import-drop");
    ["dragover", "dragenter"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); });
    });
    drop.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files.length) readFiles(e.dataTransfer.files);
    });

    document.getElementById("import-read").addEventListener("click", function () {
      preview(parseText(text.value));
    });

    document.getElementById("import-preview").addEventListener("change", function (e) {
      var cb = e.target.closest("input[type=checkbox]");
      if (!cb) return;
      pending[+cb.dataset.i].take = cb.checked;
      var n = pending.filter(function (a) { return a.take; }).length;
      var apply = document.getElementById("import-apply");
      apply.hidden = n === 0;
      apply.textContent = "Log " + n + " session" + (n === 1 ? "" : "s");
    });

    document.getElementById("import-apply").addEventListener("click", function () {
      var take = pending.filter(function (a) { return a.take; });
      window.MB.applyImport(take);
      document.getElementById("import-preview").innerHTML =
        '<p class="imp-msg">Logged ' + take.length + ' session' + (take.length === 1 ? "" : "s") +
        '. Add more, or close when you are done.</p>';
      document.getElementById("import-apply").hidden = true;
      pending = [];
      text.value = "";
      file.value = "";
    });
  });
})();
