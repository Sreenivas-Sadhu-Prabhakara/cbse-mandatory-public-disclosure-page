"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { M, TODAY, school, withEdits, find } = require("./helpers.cjs");

const run = (s, today = TODAY) => M.check(s, today);
const blocks = (s, re, today) => find(run(s, today), re).filter((x) => x.level === "block");
const warns = (s, re, today) => find(run(s, today), re).filter((x) => x.level === "warn");

test("the made-up complete school is complete, with nothing to look at, and its figures are right", () => {
  const r = run(school());
  assert.deepEqual(r.blocking.map((x) => x.msg), []);
  assert.deepEqual(r.warnings.map((x) => x.msg), []);
  assert.equal(r.complete, true);
  assert.equal(r.d.teachers.core, 6); // 3 TGT + 3 PRT; the special educator and counsellor are not counted
  assert.equal(r.d.teachers.other, 2);
  assert.deepEqual(r.d.ratio, { text: "1.50", core: 6, sections: 4, meets: true }); // LKG section left out
  assert.equal(r.d.ptr.text, "19.17"); // (30+28+29+28) / 6 = 19.1666…
  assert.deepEqual(r.d.results.X.map((x) => x.pct.text), ["96.43", "100.00", "96.00"]);
  assert.equal(r.d.campus, 394500);
});

/* ---- 1. a false "complete" -------------------------------------------------------------------- */
test("an empty disclosure is blocked in every part, A to E, TCs and the confirmation", () => {
  const r = run(M.empty());
  assert.equal(r.complete, false);
  const secs = new Set(r.blocking.map((x) => x.sec.split(".")[0]));
  for (const s of ["A", "B", "C", "D", "E", "TC", "Publish"]) assert.ok(secs.has(s), "nothing blocked in " + s);
  for (const k of M.DOC_KEYS) assert.ok(r.blocking.some((x) => x.path === `docs.${k}.link`), k);
});

test("placeholders such as NA, -, N/A or TBD are not answers", () => {
  for (const v of ["NA", "-", "N/A", "n.a.", "TBD", "...", "nil"]) {
    assert.equal(blocks(withEdits([["a.name", v]]), /^a\.name$/).length, 1, v);
    assert.equal(blocks(withEdits([["staff.teachers.0.qual", v]]), /staff\.teachers\.0\.qual/).length, 1, v);
    assert.equal(blocks(withEdits([["docs.fire.link", v]]), /docs\.fire\.link/).length, 1, v);
  }
});

test("'not applicable' needs a reason, and cannot sit beside a value", () => {
  assert.equal(blocks(withEdits([["a.affNo.value", ""], ["a.affNo.na", true]]), /a\.affNo\.reason/).length, 1);
  assert.equal(blocks(withEdits([["a.affNo.na", true], ["a.affNo.reason", "Applying for affiliation"]]), /a\.affNo/).length, 1); // value still there
  assert.equal(run(withEdits([["a.affNo.value", ""], ["a.affNo.na", true], ["a.affNo.reason", "Applying for affiliation"]])).complete, true);
  assert.equal(blocks(withEdits([["docs.noc.na", true], ["docs.noc.reason", "Not required in this state"]]), /docs\.noc/).length, 1); // link still there
  assert.equal(run(withEdits([["docs.noc.na", true], ["docs.noc.link", ""], ["docs.noc.reason", "Not required in this state"]])).complete, true);
  assert.equal(blocks(withEdits([["docs.fire.na", true], ["docs.fire.link", ""]]), /docs\.fire\.link/).length, 1, "fire safety cannot be marked not applicable");
});

test("a document is not counted until its self-attested copy is confirmed", () => {
  assert.equal(blocks(withEdits([["docs.society.attested", false]]), /docs\.society\.attested/).length, 1);
});

test("each 'none' tick must agree with the lists", () => {
  assert.equal(blocks(withEdits([["staff.none.SPED", true]]), /staff\.none\.SPED/).length, 1, "none ticked but one listed");
  assert.equal(blocks(withEdits([["staff.none.VP", false]]), /staff\.none\.VP/).length, 1, "neither listed nor ticked");
  assert.equal(blocks(withEdits([["infra.labsNone", true]]), /infra\.labsNone/).length, 1);
  assert.equal(blocks(withEdits([["tc.none", true]]), /tc\.none/).length, 1);
  const noTc = school((s) => M.set(M.set(s, "tc.rows", []), "tc.none", true));
  assert.equal(run(noTc).complete, true);
});

/* ---- 2. a stale page ---------------------------------------------------------------------------- */
test("an expired certificate blocks; one running out soon is flagged; both judged on the day given", () => {
  const s = withEdits([["docs.fire.validUntil", "2026-12-28"]]);
  assert.match(blocks(s, /docs\.fire\.validUntil/)[0].msg, /ran out on 28 Dec 2026/);
  assert.equal(blocks(s, /docs\.fire/, "2026-12-28").length, 0, "still valid on its last day");
  assert.match(warns(s, /docs\.fire/, "2026-12-28")[0].msg, /in 0 days/);
  assert.match(warns(withEdits([["docs.water.validUntil", "2027-01-28"]]), /docs\.water/)[0].msg, /in 30 days/);
  assert.equal(warns(withEdits([["docs.water.validUntil", "2027-03-01"]]), /docs\.water/).length, 0);
  assert.equal(blocks(withEdits([["docs.building.validUntil", ""]]), /docs\.building\.validUntil/).length, 1, "a valid-until date is required");
  assert.equal(blocks(withEdits([["docs.affiliation.validUntil", "2026-03-31"]]), /docs\.affiliation/).length, 1, "affiliation period over");
});

test("results: the newest year is expected from June, and gaps, repeats and future years are caught", () => {
  const old = school((s) => M.set(s, "results.X.rows", s.results.X.rows.map((r, i) => ({ ...r, year: String(2025 - i) }))));
  assert.match(warns(old, /results\.X\.rows$/)[0].msg, /newest year is 2025.*2026 result/);
  assert.equal(warns(old, /newest year/, "2026-05-20").length, 0, "in May the 2026 result is not expected yet");
  assert.equal(warns(old, /newest year/, "2026-06-01").length, 1);
  assert.equal(blocks(withEdits([["results.X.rows.1.year", "2026"]]), /entered twice/).length, 1);
  assert.equal(blocks(withEdits([["results.X.rows.0.year", "2027"]]), /in the future/).length, 1);
  assert.match(warns(withEdits([["results.X.rows.2.year", "2023"]]), /no row for/)[0].msg, /no row for 2024/);
});

test("fewer than three years of results needs a reason; with one it is complete", () => {
  const two = school((s) => M.set(s, "results.X.rows", s.results.X.rows.slice(0, 2)));
  assert.equal(blocks(two, /results\.X\.fewerReason/).length, 1);
  assert.equal(run(M.set(two, "results.X.fewerReason", "First board batch sat in 2025")).complete, true);
});

test("a transfer certificate dated after today is refused", () => {
  assert.equal(blocks(withEdits([["tc.rows.0.date", "2026-12-30"]]), /after today/).length, 1);
  assert.equal(blocks(withEdits([["tc.rows.0.date", "2026-12-29"]]), /after today/).length, 0);
});

test("a downloaded page that no longer matches the data is flagged until it is downloaded again", () => {
  const s = school();
  const pub = { ...s, published: { at: "2026-12-01", sig: M.fingerprint(s) } };
  assert.equal(warns(pub, /^published$/).length, 0);
  assert.match(warns(M.set(pub, "infra.girls", "5"), /^published$/)[0].msg, /downloaded on 1 Dec 2026 no longer matches/);
});

/* ---- 3. arithmetic shown as fact ---------------------------------------------------------------- */
test("pass percentage: half up to 2 decimals, never 100 unless all passed, never 0 when someone passed", () => {
  assert.equal(M.passPct(27, 28).text, "96.43");
  assert.equal(M.passPct(1, 8).text, "12.50");
  assert.equal(M.passPct(2, 3).text, "66.67");
  assert.equal(M.passPct(1, 3).text, "33.33");
  assert.equal(M.passPct(10, 10).text, "100.00");
  assert.equal(M.passPct(0, 10).text, "0.00");
  assert.equal(M.passPct(19999, 20000).text, "99.99"); // 99.995 would round to 100.00
  assert.equal(M.passPct(1, 30000).text, "under 0.01");
  assert.equal(M.passPct(11, 10), null);
});

test("more passed than registered, or nobody registered, is refused", () => {
  assert.match(blocks(withEdits([["results.X.rows.0.passed", "29"]]), /more than/)[0].msg, /29 passed is more than 28 registered/);
  assert.equal(blocks(withEdits([["results.X.rows.0.registered", "0"], ["results.X.rows.0.passed", "0"]]), /0 registered/).length, 1);
});

test("the teacher-section ratio is compared exactly, and 1.4975 is shown as 1.49, never as a passing 1.50", () => {
  assert.equal(M.ratioText(599, 400), "1.50"); // plain half up
  assert.equal(M.ratioText(599, 400, -1), "1.49");
  const s = school((st) => {
    const t = []; for (let i = 0; i < 599; i++) t.push({ name: "Teacher " + i, desig: "PRT", qual: "B.Ed." });
    t.push({ name: "Sp Ed", desig: "SPED", qual: "B.Ed." }, { name: "Coun Sel", desig: "CNS", qual: "M.A." });
    return M.set(M.set(st, "staff.teachers", t), "classes", [{ cls: "5", sections: "400", students: "12000" }]);
  });
  const r = run(s);
  assert.equal(r.d.ratio.text, "1.49");
  assert.equal(r.d.ratio.meets, false);
  assert.match(warns(s, /Teacher-section ratio/)[0].msg, /1\.49 \(599 PGT\/TGT\/PRT ÷ 400 sections\) is below/);
});

test("review: a pupil-teacher ratio just over 30 : 1 is not shown as 30.00, and passing figures keep half up", () => {
  assert.equal(M.ratioText(30001, 1000, 1), "30.01");
  assert.equal(M.ratioText(30000, 1000, 1), "30.00");
  assert.equal(M.ratioText(18, 12, -1), "1.50");
  const s = school((st) => M.set(st, "classes", [{ cls: "I", sections: "4", students: "181" }])); // 181 / 6 = 30.1666…
  const r = run(s);
  assert.equal(r.d.ptr.meets, false);
  assert.equal(r.d.ptr.text, "30.17");
  const t = school((st) => M.set(st, "classes", [{ cls: "I", sections: "4", students: "180" }])); // exactly 30
  assert.deepEqual([run(t).d.ptr.text, run(t).d.ptr.meets], ["30.00", true]);
});

test("review: text such as toString or constructor typed into a field or a backup is unknown, never a crash or a class", () => {
  const cls = school((st) => M.set(st, "classes", [...st.classes, { cls: "constructor", sections: "3", students: "90" }]));
  const r = run(cls);
  assert.equal(r.d.enrol.sections, 4, "the junk row adds no sections");
  assert.equal(blocks(cls, /classes\.5\.cls/).length, 1);
  for (const junk of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
    const des = withEdits([["staff.teachers.0.desig", junk]]);
    assert.equal(blocks(des, /staff\.teachers\.0\.desig/).length, 1, junk);
    assert.equal(run(withEdits([["acad.calendar", junk]])).complete, true, "a relative link named " + junk);
    assert.equal(blocks(withEdits([["tc.rows.0.no", junk]]), /tc\.rows\.0\.no/).length, 0, "TC number " + junk);
  }
  const backup = JSON.parse(JSON.stringify(school())); backup.staff.teachers[0].desig = "toString";
  assert.equal(run(M.parseState(JSON.stringify(backup))).complete, false);
});

test("D.4 counts only PGT, TGT and PRT from the list; other staff never change it", () => {
  const more = school((s) => M.set(s, "staff.teachers", [...s.staff.teachers, { name: "Lib Rarian", desig: "LIB", qual: "M.Lib." }, { name: "Pe Teacher", desig: "PET", qual: "B.P.Ed." }, { name: "Nt Teacher", desig: "NTT", qual: "NTT" }]));
  const r = run(more);
  assert.equal(r.d.teachers.core, 6);
  assert.equal(r.d.teachers.other, 5);
  assert.equal(blocks(withEdits([["staff.teachers.0.desig", "Teacher"]]), /choose a designation/).length, 1, "a designation not in the list is refused");
  assert.equal(warns(withEdits([["staff.teachers.0.name", "r example"]]), /also the principal/).length, 1);
});

/* ---- 4. one thing typed two ways ---------------------------------------------------------------- */
test("look-alike names are pointed out beside the second one", () => {
  assert.equal(M.lookAlike("A. Rao", "Asha Rao"), true);
  assert.equal(M.lookAlike("Rao Asha", "Asha Rao"), true);
  assert.equal(M.lookAlike("A.K. Sharma", "Anil Kumar Sharma"), true);
  assert.equal(M.lookAlike("Asha Rao", "Asha Rai"), false);
  assert.equal(M.lookAlike("A. Rao", "B. Rao"), false);
  assert.equal(M.lookAlike("Primary Teacher 1", "Primary Teacher 2"), false, "numbers are part of a name"); // found in the browser run
  assert.equal(M.lookAlike("Asha Rao", "asha  rao."), false, "identical after cleaning is a duplicate, not a look-alike");
  const w = warns(withEdits([["staff.teachers.1.name", "T. One"]]), /typed two ways/);
  assert.equal(w.length, 1);
  assert.equal(w[0].path, "staff.teachers.1.name");
  assert.equal(warns(withEdits([["staff.teachers.1.name", "teacher  one."]]), /is the same as row 1/).length, 1);
});

test("a class typed two ways, a repeated TC number or one link for two documents is caught", () => {
  assert.match(blocks(school((s) => M.set(s, "classes", [...s.classes, { cls: "Class 9", sections: "1", students: "5" }])), /already in row/)[0].msg, /already in row 3 \(typed as "IX"\)/);
  assert.equal(blocks(school((s) => M.set(s, "tc.rows", [...s.tc.rows, { no: "tc 2026 001", date: "2026-05-01", cls: "VI", link: "https://example.org/tc/002.pdf" }])), /TC number/).length, 1);
  assert.match(warns(withEdits([["docs.fire.link", "https://example.org/mpd/building.pdf"]]), /same link/)[0].msg, /Fire safety certificate has the same link as Building safety certificate/);
  assert.equal(blocks(withEdits([["classes.0.cls", "Grade One"]]), /not a class the tool knows/).length, 1);
});

/* ---- 5. numbers and links misread --------------------------------------------------------------- */
test("a comma is read only as a well-formed thousands separator, Indian or international", () => {
  const v = (s, dp = 0) => M.parseNumber(s, dp).value;
  assert.equal(v("1,00,000"), 100000);
  assert.equal(v("12,34,567"), 1234567);
  assert.equal(v("100,000"), 100000);
  assert.equal(v("1,234,567"), 1234567);
  assert.equal(v("3,945", 2), 394500);
  assert.equal(v("55.5", 2), 5550);
  for (const bad of ["1,5", "1,00,00", "80,50", "1,0000", ",100", "100,", "0,500", "1.2.3", "-5", "5e3", "1,5.5"]) assert.ok(M.parseNumber(bad, 2).err, bad);
  assert.match(M.parseNumber("80,50", 2).err, /point for decimals/);
  assert.match(M.parseNumber("2.5", 0).err, /whole number/);
  assert.match(M.parseNumber("1.234", 2).err, /more than 2 decimal/);
  assert.equal(M.parseNumber("  ", 0).empty, true);
  assert.match(blocks(withEdits([["infra.campus", "39,45"]]), /infra\.campus/)[0].msg, /"39,45"/);
  // what the tool displays reads back through the same parser
  for (const n of [0, 5, 999, 1000, 39450, 100000, 1234567]) assert.equal(M.parseNumber(M.group(n), 0).value, n);
  for (const h of [5550, 394500, 100, 1]) assert.equal(M.parseArea(M.areaText(h)).value, h);
});

test("links: only web addresses or paths on your own site; a bare domain or a script is refused", () => {
  assert.equal(M.parseLink("https://example.org/a.pdf").href, "https://example.org/a.pdf");
  assert.equal(M.parseLink("mpd/fire.pdf").relative, true);
  assert.equal(M.parseLink("/mpd/fire.pdf").relative, true);
  assert.match(M.parseLink("http://example.org/a.pdf").warn, /not https/);
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,hi", "file:///C:/a.pdf", "www.school.in/a.pdf", "school.co.in/a.pdf", "https://localhost/a", "https://x y.org", "//evil.org/x", "mpd/<b>.pdf", "sunrise.school/mpd/a.pdf", "example.info/a.pdf"])
    assert.ok(M.parseLink(bad).err, bad);
  assert.equal(warns(withEdits([["infra.video", "https://example.org/video"]]), /not one/).length, 1, "not a YouTube link");
  assert.equal(warns(withEdits([["infra.video", "https://youtu.be/abc"]]), /YouTube/).length, 0);
});

test("PIN, email and phone are checked for shape", () => {
  assert.equal(blocks(withEdits([["a.pin", "56001"]]), /a\.pin/).length, 1);
  assert.equal(blocks(withEdits([["a.pin", "060001"]]), /a\.pin/).length, 1);
  assert.equal(blocks(withEdits([["a.email", "office@example"]]), /a\.email/).length, 1);
  assert.equal(warns(withEdits([["a.phone", "12345"]]), /a\.phone/).length, 1);
});

/* ---- 6. damaged data must never open as empty --------------------------------------------------- */
test("a damaged, empty, cut-off or foreign backup is refused with a reason; a good one round-trips", () => {
  const s = school();
  const text = JSON.stringify(s);
  assert.deepEqual(M.parseState(text), s);
  assert.throws(() => M.parseState(""), /empty/);
  assert.throws(() => M.parseState("   "), /empty/);
  assert.throws(() => M.parseState(text.slice(0, text.length - 40)), /damaged or cut off/);
  assert.throws(() => M.parseState('{"hello":1}'), /not a backup from this tool/);
  assert.throws(() => M.parseState(JSON.stringify({ ...s, staff: { ...s.staff, teachers: "six" } })), /staff\.teachers should be a list/);
  assert.throws(() => M.parseState(JSON.stringify({ ...s, a: { ...s.a, name: 5 } })), /a\.name has the wrong kind/);
  assert.throws(() => M.parseState(JSON.stringify({ ...s, published: "yes" })), /published/);
  const older = JSON.parse(text); delete older.confirm; // a field added later fills in empty instead of failing
  assert.deepEqual(M.parseState(JSON.stringify(older)).confirm, { by: "", checked: false });
});

test("set() refuses a path or a kind of value the data does not have", () => {
  assert.throws(() => M.set(M.empty(), "a.nmae", "x"), /no such field/);
  assert.throws(() => M.set(M.empty(), "a.name", 5), /wrong kind/);
  assert.throws(() => M.check(M.empty(), "29/12/2026"), /yyyy-mm-dd/);
});

test("class names: I to XII, 1 to 12 and pre-primary are read; a lone X is class 10, not a placeholder", () => {
  assert.equal(M.isBlank("X"), false);
  assert.deepEqual(M.classOf("X"), { n: 10, id: "c10" });
  assert.deepEqual(M.classOf("Class 12"), { n: 12, id: "c12" });
  assert.deepEqual(M.classOf("std. viii"), { n: 8, id: "c8" });
  assert.equal(M.classOf("U.K.G.").pre, true);
  assert.equal(M.classOf("13"), null);
  assert.equal(M.classOf("XIII"), null);
});
