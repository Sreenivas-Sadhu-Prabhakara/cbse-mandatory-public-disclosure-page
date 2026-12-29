"use strict";
/* A complete, made-up school built through the same set() and addRow() the page uses. Every value is fiction. */
const M = require("../assets/mpd.js");
const TODAY = "2026-12-29";

function school(edit) {
  let s = M.empty();
  const put = (p, v) => { s = M.set(s, p, v); };
  const rows = (list, items) => items.forEach((it) => { s = M.addRow(s, list); const i = M.get(s, list).length - 1; for (const [k, v] of Object.entries(it)) put(`${list}.${i}.${k}`, v); });
  put("a.name", "Example Public School"); put("a.affNo.value", "9999999"); put("a.schoolCode.value", "99999");
  put("a.address", "1 Example Road, Example Town"); put("a.pin", "560001");
  put("a.principalName", "R. Example"); put("a.principalQual", "M.Sc., B.Ed.");
  put("a.email", "office@example.org"); put("a.phone", "080-12345678");
  for (const k of M.DOC_KEYS) { put(`docs.${k}.link`, `https://example.org/mpd/${k}.pdf`); put(`docs.${k}.attested`, true); }
  for (const k of ["building", "fire", "water"]) put(`docs.${k}.validUntil`, "2027-12-31");
  put("acad.fees", "https://example.org/mpd/fees.pdf"); put("acad.calendar", "https://example.org/mpd/calendar.pdf");
  rows("acad.smc", [{ name: "S. One", role: "Chairperson" }]);
  rows("acad.pta", [{ name: "P. One", role: "President" }]);
  rows("results.X.rows", [{ year: "2026", registered: "28", passed: "27" }, { year: "2025", registered: "30", passed: "30" }, { year: "2024", registered: "25", passed: "24" }]);
  put("results.XII.na", true); put("results.XII.reason", "School is affiliated up to class X");
  rows("staff.teachers", [
    { name: "Teacher One", desig: "TGT", qual: "M.A., B.Ed." }, { name: "Teacher Two", desig: "TGT", qual: "B.Sc., B.Ed." },
    { name: "Teacher Three", desig: "PRT", qual: "B.A., D.El.Ed." }, { name: "Teacher Four", desig: "PRT", qual: "B.Com., B.Ed." },
    { name: "Teacher Five", desig: "PRT", qual: "B.A., B.Ed." }, { name: "Teacher Six", desig: "TGT", qual: "M.Sc., B.Ed." },
    { name: "Helper Seven", desig: "SPED", qual: "B.Ed. (Special Education)" }, { name: "Helper Eight", desig: "CNS", qual: "M.A. Psychology" },
  ]);
  put("staff.none.VP", true); put("staff.none.HM", true);
  rows("classes", [{ cls: "I", sections: "1", students: "30" }, { cls: "II", sections: "1", students: "28" }, { cls: "IX", sections: "1", students: "29" }, { cls: "X", sections: "1", students: "28" }, { cls: "LKG", sections: "1", students: "20" }]);
  put("infra.campus", "3,945"); rows("infra.rooms", [{ count: "4", size: "46" }]);
  rows("infra.labs", [{ name: "Science", size: "60" }, { name: "Computer", size: "55.5" }]); rows("infra.libs", [{ name: "Main library", size: "70" }]);
  put("infra.internet", "yes"); put("infra.girls", "4"); put("infra.boys", "4"); put("infra.cwsn", "1");
  put("infra.video", "https://www.youtube.com/watch?v=example");
  rows("tc.rows", [{ no: "TC/2026/001", date: "2026-04-10", cls: "V", link: "https://example.org/tc/001.pdf" }]);
  put("confirm.by", "R. Example, Principal"); put("confirm.checked", true);
  if (edit) s = edit(s, { put, rows, get s() { return s; } }) || s;
  return s;
}
/* apply set() edits in a row: with([["a.name",""], ...]) */
const withEdits = (edits) => school((s) => edits.reduce((acc, [p, v]) => M.set(acc, p, v), s));
const find = (rep, re) => rep.issues.filter((x) => re.test(x.msg) || re.test(x.path));
module.exports = { M, TODAY, school, withEdits, find };
