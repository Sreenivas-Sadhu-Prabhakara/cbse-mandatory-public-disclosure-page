/* The data, the parsers and the completeness check. Pure functions, no DOM: node tests import this file.
 * The state keeps every field exactly as typed (strings), so what the form shows always reads back the same;
 * check() parses it and is the only place numbers are made. Counts are whole numbers; areas are exact
 * hundredths of a square metre (integers); percentages and ratios are integer arithmetic. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./rules.js"));
  else root.MPD = make(root.MPD_RULES);
})(this, function (R) {
  "use strict";

  const DOC_KEYS = R.FORMAT.find((s) => s.id === "B").items.map((i) => i.key);
  /* Lookups keyed by typed text have no prototype, so "toString" or "constructor" typed in a field is just unknown. */
  const dict = (o) => Object.assign(Object.create(null), o);
  const DESIG = dict(Object.fromEntries(R.DESIGNATIONS.map((d) => [d.code, d])));
  const ROWS = {
    teacher: { name: "", desig: "", qual: "" },
    klass: { cls: "", sections: "", students: "" },
    result: { year: "", registered: "", passed: "", remarks: "" },
    member: { name: "", role: "" },
    room: { count: "", size: "" },
    space: { name: "", size: "" },
    tc: { no: "", date: "", cls: "", link: "" },
  };
  const LIST_ROW = {
    "staff.teachers": "teacher", classes: "klass", "results.X.rows": "result", "results.XII.rows": "result",
    "acad.smc": "member", "acad.pta": "member", "infra.rooms": "room", "infra.labs": "space", "infra.libs": "space", "tc.rows": "tc",
  };

  const naText = () => ({ value: "", na: false, reason: "" });
  const docItem = () => ({ link: "", attested: false, validUntil: "", na: false, reason: "" });
  const resultSet = () => ({ na: false, reason: "", fewerReason: "", rows: [] });
  function empty() {
    return {
      v: 1,
      a: { name: "", affNo: naText(), schoolCode: naText(), address: "", pin: "", principalName: "", principalQual: "", email: "", phone: "" },
      docs: Object.fromEntries(DOC_KEYS.map((k) => [k, docItem()])),
      acad: { fees: "", calendar: "", smcLink: "", smc: [], ptaLink: "", pta: [] },
      results: { X: resultSet(), XII: resultSet() },
      staff: { teachers: [], none: { VP: false, HM: false, SPED: false, CNS: false } },
      classes: [],
      infra: { campus: "", rooms: [], labs: [], labsNone: false, libs: [], libsNone: false, internet: "", girls: "", boys: "", cwsn: "", video: "" },
      tc: { none: false, page: "", rows: [] },
      confirm: { by: "", checked: false },
      published: null,
    };
  }
  const blankRow = (listPath) => ({ ...ROWS[LIST_ROW[listPath]] });

  /* ---- paths: "a.affNo.value", "staff.teachers.3.qual" ---------------------------------------- */
  function get(obj, path) { return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function set(obj, path, value) {
    const keys = path.split("."), out = Array.isArray(obj) ? [...obj] : { ...obj };
    let src = obj, dst = out;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i], next = src[k];
      if (next == null || typeof next !== "object") throw new Error("no such field: " + path);
      dst[k] = Array.isArray(next) ? [...next] : { ...next };
      src = next; dst = dst[k];
    }
    const last = keys[keys.length - 1];
    if (!(last in src)) throw new Error("no such field: " + path);
    if (typeof src[last] !== typeof value) throw new Error("wrong kind of value for " + path);
    dst[last] = value;
    return out;
  }
  const addRow = (s, listPath) => set(s, listPath, [...get(s, listPath), blankRow(listPath)]);
  const removeRow = (s, listPath, i) => set(s, listPath, get(s, listPath).filter((_, j) => j !== i));

  /* ---- text ---------------------------------------------------------------------------------- */
  const clean = (s) => String(s == null ? "" : s).normalize("NFKC").replace(/\s+/g, " ").trim();
  /* For matching one thing typed two ways: case, spaces and punctuation removed. */
  const key = (s) => clean(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const PLACEHOLDER = new Set(["", "na", "nil", "none", "null", "xx", "xxx", "tbd", "tba", "test", "dummy", "notavailable", "notapplicable", "abc", "asdf"]);
  /* "NA", "-", "...", "N/A", "TBD" typed into a field are not an answer. */
  const isBlank = (s) => PLACEHOLDER.has(key(s));

  /* ---- numbers (trap: a comma is only a well-formed thousands separator) ----------------------- */
  const MAX = 1e12;
  function parseNumber(raw, dp) {
    const typed = String(raw == null ? "" : raw).trim();
    const s = typed.replace(/\s+/g, "");
    if (!s) return { empty: true };
    const m = /^(\d+(?:,\d+)*)(?:\.(\d+))?$/.exec(s);
    if (!m) return { err: `"${typed}" is not a number` + (/^\d+,\d{1,2}$/.test(s) ? " (use a point for decimals)" : "") };
    const whole = m[1], frac = m[2] || "";
    if (whole.includes(",")) {
      const g = whole.split(","), last = g[g.length - 1], first = g[0];
      const lead = first.length >= 1 && first[0] !== "0";
      const intl = lead && first.length <= 3 && g.slice(1).every((x) => x.length === 3);
      const indian = lead && first.length <= 2 && last.length === 3 && g.slice(1, -1).every((x) => x.length === 2);
      if (!intl && !indian) return { err: `"${typed}": the commas are not in thousands places. Write 1,00,000 or 100,000, or no commas, and use a point for decimals` };
    }
    if (frac.length > dp) return { err: dp === 0 ? `"${typed}" must be a whole number` : `"${typed}" has more than ${dp} decimal places` };
    const value = Number(whole.replace(/,/g, "") + frac.padEnd(dp, "0"));
    if (!Number.isSafeInteger(value) || value > MAX) return { err: `"${typed}" is too large` };
    return { value };
  }
  const parseCount = (raw) => parseNumber(raw, 0);
  const parseArea = (raw) => parseNumber(raw, 2); // hundredths of a sq m

  /* Indian digit grouping, for display only. */
  function group(n) {
    const s = String(n);
    if (s.length <= 3) return s;
    const head = s.slice(0, -3), tail = s.slice(-3);
    return head.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + tail;
  }
  /* hundredths -> "1,234.5" (trailing zeros dropped) */
  function areaText(h) {
    const w = Math.floor(h / 100), f = String(h % 100).padStart(2, "0").replace(/0+$/, "");
    return group(w) + (f ? "." + f : "");
  }

  /* Pass percentage to 2 decimals, rounded half up, in integers. Never shows 100.00 unless everyone passed and
   * never 0.00 when someone passed: rounding must not change the answer to "all" or "none". */
  function passPct(passed, registered) {
    if (!(registered > 0) || passed < 0 || passed > registered) return null;
    let h = Math.floor((passed * 20000 + registered) / (2 * registered));
    let note = "";
    if (h === 10000 && passed < registered) { h = 9999; note = "below 100 (rounded down so it does not read as everyone)"; }
    if (h === 0 && passed > 0) return { text: "under 0.01", hundredths: 0, note: "above 0 but under 0.01" };
    return { text: Math.floor(h / 100) + "." + String(h % 100).padStart(2, "0"), hundredths: h, note };
  }
  /* a / b to 2 decimals: half up, or with dir -1 / +1 rounded down / up, so a figure that fails a limit
   * cannot be shown on the passing side of it (1.4975 teachers per section is 1.49, not 1.50). */
  function ratioText(a, b, dir) {
    const n = a * 100, r = n % b;
    const h = dir < 0 ? (n - r) / b : dir > 0 ? (n - r) / b + (r ? 1 : 0) : Math.floor((a * 200 + b) / (2 * b));
    return Math.floor(h / 100) + "." + String(h % 100).padStart(2, "0");
  }

  /* ---- links ------------------------------------------------------------------------------------ */
  function parseLink(raw) {
    const s = clean(raw);
    if (!s || isBlank(s)) return { empty: true };
    if (/\s/.test(s)) return { err: "a link cannot contain spaces (the space must be written %20)" };
    if (/^https?:\/\//i.test(s)) {
      let u;
      try { u = new URL(s); } catch (e) { return { err: `"${s}" is not a working web address` }; }
      if (!/\./.test(u.hostname) || u.username || u.password) return { err: `"${s}" is not a working web address` };
      return { href: u.href, host: u.hostname.toLowerCase(), warn: u.protocol === "http:" ? "starts with http://, not https://" : "" };
    }
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s);
    if (scheme) return { err: `only web links (https://…) or a path on your own site are accepted, not "${scheme[1]}:"` };
    if (s.startsWith("//")) return { err: "write the full address, starting https://" };
    if (/^www\./i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(in|com|org|net|edu|ac\.in|co\.in|gov\.in|nic\.in)(\/|$)/i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\//i.test(s))
      return { err: `"${s}" looks like a web address without https:// in front; as written it would point inside your own site` };
    if (!/^[A-Za-z0-9._~\/%#?=&+-]+$/.test(s)) return { err: `"${s}" has characters a link cannot carry` };
    return { href: s, relative: true };
  }

  /* ---- classes -------------------------------------------------------------------------------- */
  const ROMAN = dict({ i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12 });
  const PRE = /^(nursery|lkg|ukg|kg|kg1|kg2|prekg|preprimary|preprimary1|preprimary2|prep|playgroup|balvatika|balvatika1|balvatika2|balvatika3)$/;
  function classOf(raw) {
    const s = key(raw).replace(/^(class|std|standard|grade)/, "");
    if (PRE.test(s)) return { pre: true, id: s };
    if (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 12) return { n: +s, id: "c" + +s };
    if (ROMAN[s]) return { n: ROMAN[s], id: "c" + ROMAN[s] };
    return null;
  }
  const ROMAN_OF = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  /* ---- dates ---------------------------------------------------------------------------------- */
  const isoOK = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
  const dayNo = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateText = (iso) => (isoOK(iso) ? `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : iso);
  function todayISO(d) {
    d = d || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /* ---- names that may be one person typed two ways -------------------------------------------- */
  function tokens(name) { return clean(name).toLowerCase().replace(/[^\p{L}\p{N}\s.]/gu, " ").split(/[\s.]+/).filter(Boolean); }
  /* "A. Rao" / "Asha Rao", "Rao Asha" / "Asha Rao": same surname and matching initials, not identical. */
  function lookAlike(x, y) {
    const a = tokens(x), b = tokens(y);
    if (!a.length || !b.length || key(x) === key(y)) return false;
    if ([...a].sort().join(" ") === [...b].sort().join(" ")) return true;
    if (a[a.length - 1] !== b[b.length - 1]) return false;
    const ia = a.slice(0, -1), ib = b.slice(0, -1);
    if (!ia.length || !ib.length || ia.length !== ib.length) return false;
    return ia.every((t, i) => t[0] === ib[i][0] && (t.length === 1 || ib[i].length === 1 || t === ib[i]));
  }

  /* ---- the check ------------------------------------------------------------------------------ */
  const TAB_OF = { a: "general", docs: "docs", acad: "results", results: "results", staff: "staff", classes: "staff", infra: "infra", tc: "tc", confirm: "publish", published: "publish" };

  function check(st, today) {
    if (!isoOK(today)) throw new Error("check() needs today's date as yyyy-mm-dd");
    const issues = [];
    const add = (level, path, sec, msg) => issues.push({ level, path, sec, tab: TAB_OF[path.split(".")[0]], msg });
    const block = (path, sec, msg) => add("block", path, sec, msg);
    const warn = (path, sec, msg) => add("warn", path, sec, msg);
    const T = today, now = dayNo(T);
    const d = { teachers: {}, linkUse: dict() };

    const needText = (path, sec, what) => { if (isBlank(get(st, path))) block(path, sec, `${what} is missing` + (clean(get(st, path)) ? ` ("${clean(get(st, path))}" is not an answer)` : "")); };
    const naField = (path, sec, what) => {
      const f = get(st, path), has = !isBlank(f.value);
      if (f.na && has) block(path + ".value", sec, `${what}: marked not applicable but a value is also entered. Keep one`);
      else if (f.na && isBlank(f.reason)) block(path + ".reason", sec, `${what}: say why it is not applicable`);
      else if (!f.na && !has) block(path + ".value", sec, `${what} is missing. If it does not apply to your school, tick "Not applicable" and say why`);
    };
    const link = (path, sec, what, required) => {
      const p = parseLink(get(st, path));
      if (p.empty) { if (required) block(path, sec, `${what}: no link entered`); return null; }
      if (p.err) { block(path, sec, `${what}: ${p.err}`); return null; }
      if (p.warn) warn(path, sec, `${what}: link ${p.warn}`);
      (d.linkUse[p.href] = d.linkUse[p.href] || []).push({ path, sec, what });
      return p;
    };

    /* A */
    needText("a.name", "A.1", "School name");
    naField("a.affNo", "A.2", "Affiliation number");
    naField("a.schoolCode", "A.3", "School code");
    needText("a.address", "A.4", "Address");
    const pin = clean(st.a.pin);
    if (!pin) block("a.pin", "A.4", "PIN code is missing");
    else if (!/^[1-9]\d{5}$/.test(pin)) block("a.pin", "A.4", `PIN code "${pin}" is not 6 digits`);
    needText("a.principalName", "A.5", "Principal's name");
    needText("a.principalQual", "A.5", "Principal's qualification");
    const email = clean(st.a.email);
    if (!email) block("a.email", "A.6", "School email is missing");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) block("a.email", "A.6", `"${email}" is not an email address`);
    const phone = clean(st.a.phone);
    if (!phone) block("a.phone", "A.7", "Contact number is missing");
    else if (phone.replace(/\D/g, "").length < 10) warn("a.phone", "A.7", `"${phone}" has fewer than 10 digits; include the STD code for a landline`);

    /* B */
    for (const it of R.FORMAT[1].items) {
      const p = "docs." + it.key, doc = st.docs[it.key], sec = "B." + it.sl, what = it.short;
      const hasLink = !parseLink(doc.link).empty;
      if (it.na && doc.na) {
        if (hasLink) block(p + ".link", sec, `${what}: marked not applicable but a link is also entered. Keep one`);
        else if (isBlank(doc.reason)) block(p + ".reason", sec, `${what}: say why it is not applicable`);
        continue;
      }
      const ok = link(p + ".link", sec, what, true);
      if (ok && !doc.attested) block(p + ".attested", sec, `${what}: confirm the uploaded copy is self-attested by the Chairman/Manager/Secretary and the Principal`);
      if (it.validity) {
        const v = doc.validUntil;
        if (!v) { if (it.validity === "required") block(p + ".validUntil", sec, `${what}: enter the date the certificate is valid until. The format asks for a valid one`); }
        else if (!isoOK(v)) block(p + ".validUntil", sec, `${what}: "${v}" is not a date`);
        else if (dayNo(v) < now) block(p + ".validUntil", sec, `${what}: ran out on ${dateText(v)}. Upload the renewed one`);
        else if (dayNo(v) - now <= R.PARAMS.expirySoonDays) warn(p + ".validUntil", sec, `${what}: runs out on ${dateText(v)}, in ${dayNo(v) - now} days`);
      }
    }

    /* C.1 to C.4 */
    link("acad.fees", "C.1", "Fee structure", true);
    link("acad.calendar", "C.2", "Academic calendar", true);
    for (const [k, sl, what] of [["smc", 3, "SMC"], ["pta", 4, "PTA"]]) {
      const lp = link(`acad.${k}Link`, "C." + sl, `${what} list`, false);
      const rows = st.acad[k];
      rows.forEach((m, i) => {
        if (isBlank(m.name)) block(`acad.${k}.${i}.name`, "C." + sl, `${what} member ${i + 1}: name is missing`);
        if (isBlank(m.role)) block(`acad.${k}.${i}.role`, "C." + sl, `${what} member ${i + 1}: position on the committee is missing`);
      });
      dupes(rows.map((m) => m.name), `acad.${k}`, "C." + sl, `${what} member`, "name");
      if (!lp && !rows.length) block(`acad.${k}Link`, "C." + sl, `${what}: add the members, or a link to the uploaded list`);
    }

    /* C.5 results */
    const [yNow, mNow] = [+T.slice(0, 4), +T.slice(5, 7)];
    const expected = mNow > R.PARAMS.resultsDeclaredMonth ? yNow : yNow - 1;
    d.results = {};
    for (const cls of ["X", "XII"]) {
      const r = st.results[cls], p = "results." + cls, out = [];
      d.results[cls] = out;
      if (r.na) {
        if (r.rows.length) block(p + ".na", "C.5", `Class ${cls} results: marked not applicable but result rows are entered. Keep one`);
        else if (isBlank(r.reason)) block(p + ".reason", "C.5", `Class ${cls} results: say why they are not applicable`);
        continue;
      }
      if (!r.rows.length) { block(p + ".rows", "C.5", `Class ${cls} results: add the last three years, or tick "Not applicable" and say why`); continue; }
      const seen = dict();
      r.rows.forEach((row, i) => {
        const rp = `${p}.rows.${i}`, at = `Class ${cls} result row ${i + 1}`;
        const y = clean(row.year);
        let year = null;
        if (!y) block(rp + ".year", "C.5", `${at}: year is missing`);
        else if (!/^\d{4}$/.test(y) || +y < 1990) block(rp + ".year", "C.5", `${at}: "${y}" is not a year`);
        else if (+y > yNow) block(rp + ".year", "C.5", `${at}: ${y} is in the future`);
        else if (seen[y] != null) block(rp + ".year", "C.5", `${at}: ${y} is entered twice (rows ${seen[y] + 1} and ${i + 1})`);
        else { year = +y; seen[y] = i; }
        const reg = parseCount(row.registered), pas = parseCount(row.passed);
        if (reg.empty) block(rp + ".registered", "C.5", `${at}: number registered is missing`);
        else if (reg.err) block(rp + ".registered", "C.5", `${at}: ${reg.err}`);
        else if (reg.value === 0) block(rp + ".registered", "C.5", `${at}: 0 registered. Leave the year out instead`);
        if (pas.empty) block(rp + ".passed", "C.5", `${at}: number passed is missing`);
        else if (pas.err) block(rp + ".passed", "C.5", `${at}: ${pas.err}`);
        let pct = null;
        if (reg.value > 0 && pas.value != null) {
          if (pas.value > reg.value) block(rp + ".passed", "C.5", `${at}: ${pas.value} passed is more than ${reg.value} registered`);
          else pct = passPct(pas.value, reg.value);
        }
        out.push({ i, year, registered: reg.value, passed: pas.value, pct, remarks: clean(row.remarks) });
      });
      const years = out.map((x) => x.year).filter((x) => x != null).sort((a, b) => b - a);
      if (r.rows.length < R.PARAMS.resultYears && isBlank(r.fewerReason))
        block(p + ".fewerReason", "C.5", `Class ${cls} results: ${r.rows.length} of the last ${R.PARAMS.resultYears} years entered. Add the rest, or say why there are fewer (for example, the first batch sat in ${expected})`);
      if (r.rows.length > R.PARAMS.resultYears) warn(p + ".rows", "C.5", `Class ${cls} results: ${r.rows.length} years entered; the format asks for the last ${R.PARAMS.resultYears}`);
      if (years.length && years[0] < expected)
        warn(p + ".rows", "C.5", `Class ${cls} results: the newest year is ${years[0]}. If the ${expected} result has been declared, add it and drop the oldest (the tool assumes results are out by the end of May)`);
      for (let k = 1; k < Math.min(years.length, R.PARAMS.resultYears); k++)
        if (years[k] !== years[k - 1] - 1) { warn(p + ".rows", "C.5", `Class ${cls} results: no row for ${years[k] + 1}, between ${years[k]} and ${years[k - 1]}`); break; }
    }

    /* D staff */
    const staff = st.staff.teachers;
    const by = Object.fromEntries(R.DESIGNATIONS.map((x) => [x.code, []]));
    staff.forEach((t, i) => {
      const tp = `staff.teachers.${i}`, at = `Staff member ${i + 1}` + (clean(t.name) ? ` (${clean(t.name)})` : "");
      if (isBlank(t.name)) block(tp + ".name", "D", `${at}: name is missing`);
      if (!DESIG[t.desig]) block(tp + ".desig", "D", `${at}: choose a designation`);
      else by[t.desig].push(i);
      if (isBlank(t.qual)) block(tp + ".qual", "D", `${at}: qualification is missing`);
    });
    dupes(staff.map((t) => t.name), "staff.teachers", "D", "Staff member", "name", true);
    for (let i = 0; i < staff.length; i++) for (let j = i + 1; j < staff.length; j++)
      if (lookAlike(staff[i].name, staff[j].name))
        warn(`staff.teachers.${j}.name`, "D", `"${clean(staff[j].name)}" (row ${j + 1}) and "${clean(staff[i].name)}" (row ${i + 1}) may be one person typed two ways. If so, remove one or the count is too high`);
    if (!isBlank(st.a.principalName)) staff.forEach((t, i) => {
      if (key(t.name) && key(t.name) === key(st.a.principalName)) warn(`staff.teachers.${i}.name`, "D", `"${clean(t.name)}" is also the principal. The principal is shown at D.1 and should not be counted as a teacher too, unless that is how CBSE counts your school`);
    });
    for (const [code, sl] of [["VP", 2], ["HM", 3], ["SPED", 6], ["CNS", 7]]) {
      const none = st.staff.none[code], n = by[code].length;
      if (none && n) block(`staff.none.${code}`, "D." + sl, `D.${sl}: "none" is ticked but ${n} ${DESIG[code].label} listed. Keep one`);
      else if (!none && !n) block(`staff.none.${code}`, "D." + sl, `D.${sl}: add the ${DESIG[code].label.toLowerCase()} to the staff list with that designation, or tick "none appointed"`);
      else if (none && (code === "SPED" || code === "CNS")) warn(`staff.none.${code}`, "D." + sl, `D.${sl}: the page will say no ${DESIG[code].label.toLowerCase()} is appointed. That is what parents and the inspection will read`);
    }
    const core = ["PGT", "TGT", "PRT"].reduce((a, c) => a + by[c].length, 0);
    d.teachers = { by, core, PGT: by.PGT.length, TGT: by.TGT.length, PRT: by.PRT.length, other: staff.length - core };
    if (!core) block("staff.teachers", "D.4", "D.4: no PGT, TGT or PRT teachers on the staff list");

    /* classes and enrolment (D.5 ratio, clause 2.4.9 number of students) */
    let sections = 0, pupils = 0, preSections = 0, prePupils = 0, classesOK = true;
    const cseen = dict();
    d.classes = [];
    st.classes.forEach((c, i) => {
      const cp = `classes.${i}`, at = `Class row ${i + 1}`;
      const k = classOf(c.cls);
      if (isBlank(c.cls)) { block(cp + ".cls", "D.5", `${at}: class is missing`); classesOK = false; }
      else if (!k) { block(cp + ".cls", "D.5", `${at}: "${clean(c.cls)}" is not a class the tool knows. Use 1 to 12, I to XII, or Nursery, LKG, UKG`); classesOK = false; }
      else if (cseen[k.id] != null) { block(cp + ".cls", "D.5", `${at}: class ${clean(c.cls)} is already in row ${cseen[k.id] + 1} (typed as "${clean(st.classes[cseen[k.id]].cls)}"). Put all its sections in one row`); classesOK = false; }
      else cseen[k.id] = i;
      const sc = parseCount(c.sections), pu = parseCount(c.students);
      if (sc.empty || sc.err || sc.value === 0) { block(cp + ".sections", "D.5", `${at}: ` + (sc.err || "number of sections is missing")); classesOK = false; }
      if (pu.empty || pu.err) { block(cp + ".students", "D.5", `${at}: ` + (pu.err || "number of students is missing")); classesOK = false; }
      if (k && sc.value > 0 && pu.value != null) {
        if (k.pre) { preSections += sc.value; prePupils += pu.value; } else { sections += sc.value; pupils += pu.value; }
        d.classes.push({ i, label: k.pre ? clean(c.cls) : ROMAN_OF[k.n], n: k.n || 0, pre: !!k.pre, sections: sc.value, students: pu.value });
      }
    });
    d.classes.sort((x, y) => x.n - y.n);
    d.enrol = { sections, pupils, preSections, prePupils };
    if (!st.classes.length) block("classes", "D.5", "D.5: enter the classes with their sections and students. The teacher-section ratio is worked out from them");
    else if (!sections && classesOK) block("classes", "D.5", "D.5: no sections in classes I to XII, so the teacher-section ratio cannot be worked out");
    if (classesOK && sections && core) {
      const { num, den } = R.PARAMS.teachersPerSection;
      const meets = core * den >= sections * num;
      d.ratio = { text: ratioText(core, sections, meets ? 0 : -1), core, sections, meets };
      if (!d.ratio.meets) warn("classes", "D.5", `Teacher-section ratio ${d.ratio.text} (${core} PGT/TGT/PRT ÷ ${sections} sections) is below the ${num / den} per section in clause 5.4. The page publishes the true figure`);
      const ptrOK = pupils <= R.PARAMS.pupilsPerTeacher * core;
      d.ptr = { text: ratioText(pupils, core, ptrOK ? 0 : 1), meets: ptrOK };
      if (!d.ptr.meets) warn("classes", "D.5", `Pupil-teacher ratio ${d.ptr.text} : 1 (${pupils} students in classes I–XII ÷ ${core} teachers) is above the 30 : 1 in clause 5.4`);
    }
    for (const cls of ["X", "XII"]) {
      const c = d.classes.find((x) => x.label === cls);
      if (st.results[cls].na && c && c.students > 0) warn(`results.${cls}.na`, "C.5", `Class ${cls} results are marked not applicable, but class ${cls} has ${c.students} students this year. Right if no batch has sat the board exam yet`);
    }

    /* E */
    const area = (path, sec, what) => {
      const a = parseArea(get(st, path));
      if (a.empty) block(path, sec, `${what} is missing`);
      else if (a.err) block(path, sec, `${what}: ${a.err}`);
      else if (a.value === 0) block(path, sec, `${what} cannot be 0`);
      else return a.value;
      return null;
    };
    d.campus = area("infra.campus", "E.1", "Campus area");
    d.rooms = [];
    if (!st.infra.rooms.length) block("infra.rooms", "E.2", "E.2: add the classrooms (how many, and the size of each)");
    st.infra.rooms.forEach((r, i) => {
      const c = parseCount(r.count), sz = area(`infra.rooms.${i}.size`, "E.2", `Classroom group ${i + 1}: size of each room`);
      if (c.empty || c.err || c.value === 0) block(`infra.rooms.${i}.count`, "E.2", `Classroom group ${i + 1}: ` + (c.err || "number of rooms is missing"));
      else if (sz != null) d.rooms.push({ count: c.value, size: sz });
    });
    for (const [k, sl, what] of [["labs", 3, "Laboratory"], ["libs", 4, "Library"]]) {
      const rows = st.infra[k], none = st.infra[k + "None"];
      d[k] = [];
      if (none && rows.length) block(`infra.${k}None`, "E." + sl, `E.${sl}: "none" is ticked but ${rows.length} listed. Keep one`);
      else if (!none && !rows.length) block(`infra.${k}`, "E." + sl, `E.${sl}: add each ${what.toLowerCase()} with its size, or tick "none"`);
      else if (none) warn(`infra.${k}None`, "E." + sl, `E.${sl}: the page will say the school has no ${what.toLowerCase()}`);
      rows.forEach((r, i) => {
        if (isBlank(r.name)) block(`infra.${k}.${i}.name`, "E." + sl, `${what} ${i + 1}: name is missing`);
        const sz = area(`infra.${k}.${i}.size`, "E." + sl, `${what} ${i + 1}: size`);
        if (sz != null) d[k].push({ name: clean(r.name), size: sz });
      });
      dupes(rows.map((r) => r.name), `infra.${k}`, "E." + sl, what, "name", true);
    }
    if (st.infra.internet !== "yes" && st.infra.internet !== "no") block("infra.internet", "E.5", "E.5: internet facility, yes or no, is not chosen");
    for (const [k, sl, what] of [["girls", 6, "Girls' toilets"], ["boys", 7, "Boys' toilets"], ["cwsn", 8, "CWSN toilets"]]) {
      const c = parseCount(st.infra[k]);
      if (c.empty) block("infra." + k, "E." + sl, `${what}: the number is missing (enter 0 if there are none)`);
      else if (c.err) block("infra." + k, "E." + sl, `${what}: ${c.err}`);
      else { d[k] = c.value; if (c.value === 0) warn("infra." + k, "E." + sl, `${what}: 0. The page will say so`); }
    }
    const v = link("infra.video", "E.9", "Inspection video", true);
    if (v && !(v.host && /(^|\.)(youtube\.com|youtu\.be)$/.test(v.host))) warn("infra.video", "E.9", "E.9: the format asks for a YouTube link, and this is not one");

    /* transfer certificates (clause 2.4.9) */
    const tc = st.tc, tcLink = link("tc.page", "TC", "Transfer certificate page", false);
    if (tc.none && (tc.rows.length || tcLink)) block("tc.none", "TC", `Transfer certificates: "none issued yet" is ticked but certificates or a link are entered. Keep one`);
    else if (!tc.none && !tc.rows.length && !tcLink) block("tc.rows", "TC", "Transfer certificates: clause 2.4.9 asks for copies of TCs issued. Add them, link the page where they are, or tick \"none issued yet\"");
    const tseen = dict();
    tc.rows.forEach((r, i) => {
      const p = `tc.rows.${i}`, at = `TC row ${i + 1}`, k = key(r.no);
      if (isBlank(r.no)) block(p + ".no", "TC", `${at}: TC number is missing`);
      else if (tseen[k] != null) block(p + ".no", "TC", `${at}: TC number ${clean(r.no)} is already in row ${tseen[k] + 1}`);
      else tseen[k] = i;
      if (!r.date) block(p + ".date", "TC", `${at}: date of issue is missing`);
      else if (!isoOK(r.date)) block(p + ".date", "TC", `${at}: "${r.date}" is not a date`);
      else if (dayNo(r.date) > now) block(p + ".date", "TC", `${at}: issued on ${dateText(r.date)}, which is after today`);
      link(p + ".link", "TC", `${at} copy`, true);
    });

    /* one link pasted for two different documents */
    for (const [href, uses] of Object.entries(d.linkUse)) if (uses.length > 1)
      for (const u of uses.slice(1)) warn(u.path, u.sec, `${u.what} has the same link as ${uses[0].what}. Each document needs its own copy`);

    /* confirmation, last */
    if (isBlank(st.confirm.by)) block("confirm.by", "Publish", "Enter the name of the person who checked this disclosure");
    if (!st.confirm.checked) block("confirm.checked", "Publish", "Confirm you have opened every link and each document is the current self-attested copy");

    const fp = fingerprint(st);
    if (st.published && st.published.sig !== fp) warn("published", "Publish", `The page downloaded on ${dateText(st.published.at)} no longer matches what is entered here. Download it again and replace the file on your website`);
    d.fingerprint = fp;

    function dupes(names, listPath, sec, what, field, isWarn) {
      const seen = dict();
      names.forEach((n, i) => {
        const k = key(n);
        if (!k) return;
        if (seen[k] != null) (isWarn ? warn : block)(`${listPath}.${i}.${field}`, sec, `${what} "${clean(n)}" (row ${i + 1}) is the same as row ${seen[k] + 1} ("${clean(names[seen[k]])}"). If it is one entry typed twice, remove one`);
        else seen[k] = i;
      });
    }

    const blocking = issues.filter((x) => x.level === "block"), warnings = issues.filter((x) => x.level === "warn");
    return { today: T, complete: blocking.length === 0, blocking, warnings, issues, d };
  }

  /* Stable short hash of what the page is built from (not the publish record itself). */
  function fingerprint(st) {
    const s = JSON.stringify({ ...st, published: null });
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }

  /* ---- saved data and backups: refuse anything damaged, never open it as empty ------------------ */
  function conform(tpl, val, path, listRow) {
    if (Array.isArray(tpl)) {
      if (!Array.isArray(val)) throw new Error(`${path} should be a list`);
      const row = ROWS[LIST_ROW[path]];
      return val.map((r, i) => conform(row, r, `${path}.${i}`));
    }
    if (tpl && typeof tpl === "object") {
      if (!val || typeof val !== "object" || Array.isArray(val)) throw new Error(`${path || "the file"} should be a group of fields`);
      const out = {};
      for (const k of Object.keys(tpl)) out[k] = k in val ? conform(tpl[k], val[k], path ? `${path}.${k}` : k) : tpl[k];
      return out;
    }
    if (typeof val !== typeof tpl) throw new Error(`${path} has the wrong kind of value`);
    return val;
  }
  function parseState(text) {
    if (text == null || !String(text).trim()) throw new Error("The file is empty. Nothing was loaded; your current data is unchanged");
    let raw;
    try { raw = JSON.parse(text); } catch (e) { throw new Error("The file is damaged or cut off (it is not complete JSON). Nothing was loaded; your current data is unchanged"); }
    if (!raw || typeof raw !== "object" || raw.v !== 1 || !raw.a || !raw.docs) throw new Error("This is not a backup from this tool (version 1). Nothing was loaded");
    const tpl = empty();
    const pub = raw.published;
    if (pub != null && !(typeof pub === "object" && typeof pub.at === "string" && typeof pub.sig === "string")) throw new Error("published has the wrong kind of value");
    const out = conform({ ...tpl, published: undefined }, { ...raw, published: undefined }, "");
    out.published = pub ? { at: pub.at, sig: pub.sig } : null;
    return out;
  }

  return {
    DOC_KEYS, LIST_ROW, empty, blankRow, get, set, addRow, removeRow, clean, key, isBlank,
    parseNumber, parseCount, parseArea, group, areaText, passPct, ratioText, parseLink, classOf,
    isoOK, dateText, todayISO, lookAlike, check, fingerprint, parseState,
  };
});
