"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = require("../assets/rules.js");
const P = require("../assets/page.js");
const { M, TODAY, school, withEdits } = require("./helpers.cjs");

const page = (s, today = TODAY) => P.standalone(s, M.check(s, today), { asOf: today });
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

test("the format has the 7, 8, 5, 7 and 9 items of parts A to E, and every one is on the page", () => {
  assert.deepEqual(R.FORMAT.map((s) => [s.id, s.items.length]), [["A", 7], ["B", 8], ["C", 5], ["D", 7], ["E", 9]]);
  const h = page(school());
  for (const s of R.FORMAT) {
    assert.ok(h.includes(`${s.id}: ${s.title}`), s.id);
    for (const it of s.items) assert.ok(h.includes(P.esc(it.label)), `${s.id}.${it.sl} ${it.label}`);
  }
  for (const id of ["teacher-details", "students", "smc", "pta", "tc", "result-X"]) assert.ok(h.includes(`id="${id}"`), id);
});

test("a complete page carries no DRAFT mark; an incomplete one is stamped, says why, and is not indexed", () => {
  const ok = page(school());
  assert.ok(!/DRAFT/.test(ok));
  assert.ok(!/MISSING/.test(ok));
  assert.equal(P.fileName(M.check(school(), TODAY)), "mandatory-public-disclosure.html");
  const s = withEdits([["docs.fire.validUntil", "2026-01-31"]]);
  const d = page(s);
  assert.match(d, /<title>DRAFT - /);
  assert.match(d, /DRAFT: NOT COMPLETE/);
  assert.match(text(d), /B\.6: Fire safety certificate: ran out on 31 Jan 2026/);
  assert.match(d, /name="robots" content="noindex"/);
  assert.equal(P.fileName(M.check(s, TODAY)), "mandatory-public-disclosure-DRAFT.html");
  const empty = page(M.empty());
  assert.ok((empty.match(/MISSING/g) || []).length > 30, "blanks show as MISSING, not as empty cells");
});

test("typed text cannot inject markup or script into the page, and the page switches scripts off itself", () => {
  const s = withEdits([["a.name", '<script>alert(1)</script> & "Co"'], ["staff.teachers.0.qual", "<img src=x onerror=alert(1)>"], ["docs.deo.link", "javascript:alert(1)"]]);
  const h = page(s);
  assert.ok(!/<script/i.test(h));
  assert.ok(!/<img/i.test(h));
  assert.ok(!/href="\s*javascript:/i.test(h));
  assert.match(text(h), /B\.7: DEO certificate or self-certification: only web links/); // the refused link is reported, not linked
  assert.ok(h.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Co&quot;"));
  assert.match(h, /Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'/);
});

test("figures on the page are the derived ones: pass %, counts, ratio, areas, newest result first", () => {
  const s = school((st) => M.set(st, "results.X.rows", [...st.results.X.rows].reverse())); // entered oldest first
  const t = text(page(s));
  assert.match(t, /1 2026 28 27 96\.43 2 2025 30 30 100\.00 3 2024 25 24 96\.00/);
  assert.match(t, /4 TOTAL NO\. OF TEACHERS 6 /);
  assert.match(t, /PGT 0 None TGT 3 List of TGTs PRT 3 List of PRTs/);
  assert.match(t, /TEACHERS SECTION RATIO 1\.50 6 teachers \(PGT, TGT and PRT\) ÷ 4 sections of classes I to XII/);
  assert.match(t, /3,945 sq m/);
  assert.match(t, /4 classrooms: 4 of 46 sq m each\. Total 184 sq m/);
  assert.match(t, /2 laboratories: Science, 60 sq m; Computer, 55\.5 sq m/);
  assert.match(t, /1 library: Main library, 70 sq m/);
  assert.match(t, /VICE PRINCIPAL 0 None appointed/);
  assert.match(t, /Class XII: Not applicable: School is affiliated up to class X/);
  assert.match(t, /LKG 1 20 I 1 30 II 1 28 IX 1 29 X 1 28 Total 5 135/);
});

test("teacher details list every staff member once, grouped by designation, with anchors D.4 links to", () => {
  const h = page(school());
  const t = text(h);
  assert.match(t, /TEACHER DETAILS SL NO\. NAME DESIGNATION QUALIFICATION 1 Teacher One TGT/);
  for (const n of ["One", "Two", "Three", "Four", "Five", "Six"]) assert.equal((t.match(new RegExp("Teacher " + n, "g")) || []).length, 1, n);
  assert.ok(h.includes('id="staff-TGT"') && h.includes('href="#staff-TGT"'));
  assert.ok(h.includes('id="staff-PRT"') && h.includes('href="#staff-PRT"'));
});

test("links on the page are exactly the checked ones; mailto only for a well-formed email", () => {
  const h = page(withEdits([["docs.noc.link", "mpd/noc.pdf"]]));
  assert.ok(h.includes('href="mpd/noc.pdf"'));
  assert.ok(h.includes('href="https://example.org/mpd/fire.pdf"'));
  assert.ok(h.includes('href="mailto:office@example.org"'));
  assert.ok(!page(withEdits([["a.email", "not an email"]])).includes(`href="mailto:`));
});

test("the preview stylesheet and the copy inside downloaded pages are the same text", () => {
  assert.equal(fs.readFileSync(path.join(__dirname, "../assets/page.css"), "utf8"), P.PAGE_CSS);
});

test("the app's own HTML gives every <option> a value and loads no outside resource", () => {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8") + fs.readFileSync(path.join(__dirname, "../assets/app.js"), "utf8");
  assert.ok(!/<option(?![^>]*\bvalue=)[^>]*>/i.test(html));
  assert.ok(!/\b(src|href)="(https?:)?\/\/(?!sreenivas-sadhu-prabhakara\.github\.io)/.test(html));
});

test("review: on a phone every number keeps its label (sections, year), and a year does not break across lines in print", () => {
  const h = page(school());
  assert.match(h, /<td data-label="SECTIONS" class="n">1<\/td>/);
  assert.match(h, /<td data-label="YEAR" class="n">2026<\/td>/);
  assert.ok(P.PAGE_CSS.includes(".mpd td:nth-child(2):not(.n)::before{display:none}"), "the label is hidden only on a title cell");
  assert.ok(!/td:nth-child\(2\)::before\{display:none\}/.test(P.PAGE_CSS));
});

test("review: a staff row with a designation the tool does not know still appears on the page, marked MISSING", () => {
  const h = page(withEdits([["staff.teachers.0.desig", "toString"]]));
  assert.match(text(h), /Teacher One MISSING M\.A\., B\.Ed\./);
});
