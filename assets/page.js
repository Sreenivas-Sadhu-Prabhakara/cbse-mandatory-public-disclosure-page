/* Builds the disclosure page from the state and a check() report. Pure: returns strings, touches no DOM.
 * Rows come from rules.js FORMAT in its order. Every typed value goes through esc(); every link through
 * parseLink(), so a typed "javascript:" or "<script>" can never reach the page. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(require("./rules.js"), require("./mpd.js"));
  else root.MPD_PAGE = make(root.MPD_RULES, root.MPD);
})(this, function (R, M) {
  "use strict";

  /* Same text as assets/page.css (a test keeps the two equal). The app shows the preview with page.css; the
   * downloaded page carries this copy inline, so it is one self-contained file. */
  const PAGE_CSS = `.mpd,.mpd *{box-sizing:border-box}
.mpd{--ink:#16151a;--ink-2:#45434d;--line:#c9c6bd;--head:#eceae4;--bad:#a1140f;--link:#1d3f9a;color:var(--ink);background:#fff;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;max-width:960px;margin:0 auto;padding:20px 16px 40px;overflow-wrap:anywhere}
.mpd h1{font-size:1.45rem;margin:0 0 2px;text-align:center;letter-spacing:.02em}
.mpd .mpd-sub{text-align:center;margin:0 0 4px;color:var(--ink-2);font-size:.9rem}
.mpd .mpd-school{text-align:center;font-size:1.15rem;font-weight:700;margin:10px 0 2px}
.mpd h2{font-size:1.02rem;margin:26px 0 8px;padding:6px 0;border-bottom:2px solid var(--ink)}
.mpd h3{font-size:.95rem;margin:18px 0 6px}
.mpd table{width:100%;border-collapse:collapse;font-size:.9rem;margin:0 0 6px}
.mpd th,.mpd td{border:1px solid var(--line);padding:7px 8px;text-align:left;vertical-align:top}
.mpd th{background:var(--head);font-size:.8rem;letter-spacing:.02em}
.mpd td.n,.mpd th.n{text-align:right;font-variant-numeric:tabular-nums}.mpd td.n{white-space:nowrap}
.mpd td.sl{width:3.8em}
.mpd td:last-child{min-width:10em}
.mpd tr.mpd-subrow td{color:var(--ink-2)}
.mpd a{color:var(--link);text-decoration:underline;text-underline-offset:2px}
.mpd .mpd-missing{color:var(--bad);font-weight:700}
.mpd .mpd-meta{font-size:.82rem;color:var(--ink-2);display:block}
.mpd .mpd-note{font-size:.82rem;color:var(--ink-2);margin:6px 0 0}
.mpd .mpd-draft{border:3px solid var(--bad);color:var(--bad);padding:12px 14px;margin:0 0 18px;font-size:.9rem}
.mpd .mpd-draft strong{font-size:1.1rem;display:block}
.mpd .mpd-draft ul{margin:6px 0 0;padding-left:20px;color:var(--ink)}
.mpd ul.mpd-list{margin:0;padding-left:18px}
.mpd .mpd-foot{margin-top:28px;font-size:.8rem;color:var(--ink-2);border-top:1px solid var(--line);padding-top:10px}
@media (max-width:600px){.mpd table,.mpd tbody,.mpd tr,.mpd td{display:block}.mpd thead{display:none}.mpd tr{border:1px solid var(--line);margin:0 0 10px}.mpd td{border:0;border-bottom:1px solid var(--line)}.mpd td:last-child{border-bottom:0}.mpd td[data-label]::before{content:attr(data-label);display:block;font-size:.72rem;font-weight:700;color:var(--ink-2);letter-spacing:.03em}.mpd td.n{text-align:left}.mpd td.sl{width:auto;background:var(--head);padding:3px 8px;font-size:.8rem;font-weight:700}.mpd td.sl[data-label]::before{display:inline;margin-right:6px}.mpd td:empty{display:none}.mpd td:nth-child(2):not(.n){font-weight:600}.mpd td:nth-child(2):not(.n)::before{display:none}.mpd td:last-child{min-width:0}}
@media print{.mpd{max-width:none;padding:0;font-size:11pt}.mpd a[href]:not([href^="#"]):not([href^="mailto:"])::after{content:" (" attr(href) ")";font-size:8pt;color:var(--ink-2);word-break:break-all}.mpd tr,.mpd .mpd-draft{break-inside:avoid}.mpd h2{break-after:avoid}}
`;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MISSING = '<span class="mpd-missing">MISSING</span>';
  const txt = (s) => (M.isBlank(s) ? MISSING : esc(M.clean(s)));
  function a(raw, label) {
    const p = M.parseLink(raw);
    if (p.empty || p.err) return MISSING;
    return `<a href="${esc(p.href)}" rel="noopener">${esc(label)}</a>`;
  }
  const na = (reason) => "Not applicable" + (M.isBlank(reason) ? ": " + MISSING : ": " + esc(M.clean(reason)));
  const DES = Object.assign(Object.create(null), Object.fromEntries(R.DESIGNATIONS.map((d) => [d.code, d])));

  function table(head, rows) {
    return `<table><thead><tr>${head.map((h, i) => `<th${rows.numCols && rows.numCols.includes(i) ? ' class="n"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
  }
  /* one row: cells = [html], numeric column indexes get class n; labels come from head for phones */
  function row(head, cells, opt = {}) {
    return `<tr${opt.cls ? ` class="${opt.cls}"` : ""}>${cells.map((c, i) => `<td data-label="${esc(head[i])}"${i === 0 ? ' class="sl"' : (opt.num || []).includes(i) ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`;
  }
  const people = (st, code) => st.staff.teachers.filter((t) => t.desig === code);
  const nameQual = (t) => `${txt(t.name)}, ${txt(t.qual)}`;

  /* The page body (inside <main class="mpd">). opts: { asOf: "yyyy-mm-dd" } */
  function body(st, rep, opts) {
    const d = rep.d, out = [];
    const draft = !rep.complete;
    out.push(`<h1>MANDATORY PUBLIC DISCLOSURE</h1><p class="mpd-sub">Appendix IX, revised format, CBSE Affiliation Bye-Laws</p>`);
    out.push(`<p class="mpd-school">${txt(st.a.name)}</p><p class="mpd-sub">Information as on ${esc(M.dateText(opts.asOf))}${M.isBlank(st.confirm.by) ? "" : ". Checked by " + esc(M.clean(st.confirm.by))}</p>`);
    if (draft) {
      out.push(`<div class="mpd-draft" role="note"><strong>DRAFT: NOT COMPLETE. Do not publish this page.</strong>${rep.blocking.length} item${rep.blocking.length === 1 ? " is" : "s are"} missing or wrong:<ul>${rep.blocking.map((x) => `<li>${esc(x.sec)}: ${esc(x.msg)}</li>`).join("")}</ul></div>`);
    }
    const F = Object.fromEntries(R.FORMAT.map((s) => [s.id, s]));

    /* A */
    const A = F.A, aRows = A.items.map((it) => {
      const s = st.a;
      const v = {
        name: () => txt(s.name),
        affNo: () => (s.affNo.na ? na(s.affNo.reason) : txt(s.affNo.value)),
        schoolCode: () => (s.schoolCode.na ? na(s.schoolCode.reason) : txt(s.schoolCode.value)),
        address: () => `${txt(s.address)}, PIN ${/^[1-9]\d{5}$/.test(M.clean(s.pin)) ? esc(M.clean(s.pin)) : MISSING}`,
        principal: () => `${txt(s.principalName)}, ${txt(s.principalQual)}`,
        email: () => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(M.clean(s.email)) ? `<a href="mailto:${esc(M.clean(s.email))}">${esc(M.clean(s.email))}</a>` : MISSING),
        phone: () => txt(s.phone),
      }[it.key]();
      return row(A.head, [it.sl, esc(it.label), v]);
    });
    out.push(`<h2 id="part-a">A: ${A.title}</h2>` + table(A.head, aRows));

    /* B */
    const B = F.B, bRows = B.items.map((it) => {
      const doc = st.docs[it.key];
      let v;
      if (it.na && doc.na) v = na(doc.reason);
      else {
        v = a(doc.link, "Open document");
        const meta = [];
        if (doc.attested) meta.push("Self-attested copy");
        if (doc.validUntil && M.isoOK(doc.validUntil)) meta.push("Valid until " + M.dateText(doc.validUntil));
        if (meta.length) v += `<span class="mpd-meta">${esc(meta.join(". "))}</span>`;
      }
      return row(B.head, [it.sl, esc(it.label), v]);
    });
    out.push(`<h2 id="part-b">B: ${B.title}</h2>` + table(B.head, bRows) + `<p class="mpd-note">Note: ${esc(B.note)}</p>`);

    /* C */
    const C = F.C;
    const committee = (k, title, id) => {
      const rows = st.acad[k], lk = M.parseLink(st.acad[k + "Link"]);
      const bits = [];
      if (rows.length) bits.push(`<a href="#${id}">${title} below (${rows.length} member${rows.length === 1 ? "" : "s"})</a>`);
      if (!lk.empty) bits.push(a(st.acad[k + "Link"], "Open document"));
      return bits.length ? bits.join("<br>") : MISSING;
    };
    const cRows = C.items.map((it) => {
      const v = {
        fees: () => a(st.acad.fees, "Open document"),
        calendar: () => a(st.acad.calendar, "Open document"),
        smc: () => committee("smc", "List", "smc"),
        pta: () => committee("pta", "List", "pta"),
        results: () => ["X", "XII"].map((c) => (st.results[c].na ? `Class ${c}: ${na(st.results[c].reason)}` : `<a href="#result-${c}">Class ${c} result below</a>`)).join("<br>"),
      }[it.key]();
      return row(C.head, [it.sl, esc(it.label), v]);
    });
    out.push(`<h2 id="part-c">C: ${C.title}</h2>` + table(C.head, cRows));
    const RH = ["S.NO.", "YEAR", "NO. OF REGISTERED STUDENTS", "NO. OF STUDENTS PASSED", "PASS PERCENTAGE", "REMARKS"];
    for (const c of ["X", "XII"]) {
      if (st.results[c].na) continue;
      const rows = [...d.results[c]].sort((x, y) => (y.year || 0) - (x.year || 0)).map((r, i) =>
        row(RH, [i + 1, r.year == null ? MISSING : r.year, r.registered == null ? MISSING : M.group(r.registered), r.passed == null ? MISSING : M.group(r.passed),
          r.pct ? esc(r.pct.text) : MISSING, esc(r.remarks)], { num: [1, 2, 3, 4] }));
      rows.numCols = [1, 2, 3, 4];
      const fewer = M.isBlank(st.results[c].fewerReason) ? "" : `<p class="mpd-note">${esc(M.clean(st.results[c].fewerReason))}</p>`;
      out.push(`<h3 id="result-${c}">RESULT CLASS: ${c}</h3>` + (rows.length ? table(RH, rows) : `<p>${MISSING}</p>`) + fewer +
        (rows.length ? `<p class="mpd-note">Pass percentage = students passed ÷ students registered × 100, to 2 decimals.</p>` : ""));
    }

    /* D */
    const D = F.D, t = d.teachers;
    const list = (code) => {
      const ps = people(st, code);
      if (st.staff.none[code]) return ["0", "None appointed"];
      return [String(ps.length), ps.length ? `<ul class="mpd-list">${ps.map((p) => `<li>${nameQual(p)}</li>`).join("")}</ul>` : MISSING];
    };
    const dRows = [];
    for (const it of D.items) {
      if (it.key === "principal") dRows.push(row(D.head, [it.sl, esc(it.label), "1", `${txt(st.a.principalName)}, ${txt(st.a.principalQual)}`], { num: [2] }));
      else if (it.key === "teachers") {
        dRows.push(row(D.head, [it.sl, esc(it.label), String(t.core), `<a href="#teacher-details">Name, designation and qualification of every teacher below</a>`], { num: [2] }));
        for (const c of ["PGT", "TGT", "PRT"]) dRows.push(row(D.head, ["", c, String(t[c]), t[c] ? `<a href="#staff-${c}">List of ${c}s</a>` : "None"], { num: [2], cls: "mpd-subrow" }));
      } else if (it.key === "ratio") {
        dRows.push(row(D.head, [it.sl, esc(it.label), d.ratio ? esc(d.ratio.text) : MISSING,
          d.ratio ? esc(`${d.ratio.core} teachers (PGT, TGT and PRT) ÷ ${d.ratio.sections} sections of classes I to XII`) : MISSING], { num: [2] }));
      } else {
        const [n, who] = list(it.key);
        dRows.push(row(D.head, [it.sl, esc(it.label), n, who], { num: [2] }));
      }
    }
    dRows.numCols = [2];
    out.push(`<h2 id="part-d">D: ${D.title}</h2>` + table(D.head, dRows));

    /* E */
    const E = F.E, inf = st.infra;
    const sq = (h) => (h == null ? MISSING : M.areaText(h) + " sq m");
    const spaces = (k, word) => {
      if (inf[k + "None"]) return "None";
      const rows = d[k];
      if (!rows.length || rows.length !== inf[k].length) return MISSING;
      return `${rows.length} ${word}${rows.length === 1 ? "" : "s"}: ` + rows.map((r) => `${esc(r.name)}, ${sq(r.size)}`).join("; ");
    };
    const eRows = E.items.map((it) => {
      const v = {
        campus: () => sq(d.campus),
        rooms: () => {
          if (!d.rooms.length || d.rooms.length !== inf.rooms.length) return MISSING;
          const n = d.rooms.reduce((s, r) => s + r.count, 0), area = d.rooms.reduce((s, r) => s + r.count * r.size, 0);
          return `${n} classroom${n === 1 ? "" : "s"}: ` + d.rooms.map((r) => `${r.count} of ${sq(r.size)} each`).join("; ") + `. Total ${sq(area)}`;
        },
        labs: () => spaces("labs", "laboratory").replace("laboratorys", "laboratories"),
        libs: () => spaces("libs", "library").replace("librarys", "libraries"),
        internet: () => (inf.internet === "yes" ? "Yes" : inf.internet === "no" ? "No" : MISSING),
        girls: () => (d.girls == null ? MISSING : String(d.girls)),
        boys: () => (d.boys == null ? MISSING : String(d.boys)),
        cwsn: () => (d.cwsn == null ? MISSING : String(d.cwsn)),
        video: () => a(inf.video, "Watch the inspection video"),
      }[it.key]();
      return row(E.head, [it.sl, esc(it.label), v]);
    });
    out.push(`<h2 id="part-e">E: ${E.title}</h2>` + table(E.head, eRows));

    /* Teacher details, linked from D.4: grouped by designation in the rules.js order */
    const TH = ["SL NO.", "NAME", "DESIGNATION", "QUALIFICATION"];
    let n = 0;
    const tRows = [];
    for (const des of R.DESIGNATIONS) people(st, des.code).forEach((p, i) => {
      tRows.push(row(TH, [++n, (i === 0 ? `<span id="staff-${des.code}"></span>` : "") + txt(p.name), esc(des.label), txt(p.qual)]));
    });
    const unknown = st.staff.teachers.filter((p) => !DES[p.desig]);
    for (const p of unknown) tRows.push(row(TH, [++n, txt(p.name), MISSING, txt(p.qual)]));
    out.push(`<h2 id="teacher-details">TEACHER DETAILS</h2>` + (tRows.length ? table(TH, tRows) : `<p>${MISSING}</p>`) +
      `<p class="mpd-note">The principal is listed at D.1. Only PGT, TGT and PRT are counted in D.4 and D.5.</p>`);

    /* Clause 2.4.9 items that are not rows of the Appendix IX table */
    const SH = ["CLASS", "SECTIONS", "STUDENTS"];
    const sRows = d.classes.map((c) => row(SH, [esc(c.label), M.group(c.sections), M.group(c.students)], { num: [1, 2] }));
    const e = d.enrol;
    if (sRows.length) sRows.push(row(SH, ["<strong>Total</strong>", `<strong>${M.group(e.sections + e.preSections)}</strong>`, `<strong>${M.group(e.pupils + e.prePupils)}</strong>`], { num: [1, 2] }));
    sRows.numCols = [1, 2];
    // the first column here is the class, not a serial number: row() marks column 0 as "sl", which only sets its width
    out.push(`<h2 id="students">NUMBER OF STUDENTS (CLASS-WISE)</h2>` + (sRows.length ? table(SH, sRows) : `<p>${MISSING}</p>`) +
      `<p class="mpd-note">Clause 2.4.9 asks the website to show the number of students. This table is not part of the Appendix IX format.</p>`);

    for (const [k, title, id] of [["smc", "SCHOOL MANAGEMENT COMMITTEE (SMC)", "smc"], ["pta", "PARENTS TEACHERS ASSOCIATION (PTA) MEMBERS", "pta"]]) {
      const rows = st.acad[k];
      if (!rows.length) continue;
      const MH = ["SL NO.", "NAME", "POSITION"];
      out.push(`<h2 id="${id}">${title}</h2>` + table(MH, rows.map((m, i) => row(MH, [i + 1, txt(m.name), txt(m.role)]))));
    }

    const tc = st.tc, CH = ["SL NO.", "TC NUMBER", "DATE OF ISSUE", "CLASS LEFT", "COPY"];
    let tcHtml;
    if (tc.none) tcHtml = "<p>No transfer certificate has been issued yet.</p>";
    else {
      const parts = [];
      if (!M.parseLink(tc.page).empty) parts.push(`<p>${a(tc.page, "Transfer certificates issued by the school")}</p>`);
      if (tc.rows.length) parts.push(table(CH, [...tc.rows].map((r, i) => ({ r, i })).sort((x, y) => (y.r.date || "").localeCompare(x.r.date || "") || x.i - y.i)
        .map(({ r }, i) => row(CH, [i + 1, txt(r.no), M.isoOK(r.date) ? esc(M.dateText(r.date)) : MISSING, esc(M.clean(r.cls)), a(r.link, "Open copy")]))));
      tcHtml = parts.join("") || `<p>${MISSING}</p>`;
    }
    out.push(`<h2 id="tc">TRANSFER CERTIFICATES ISSUED</h2>${tcHtml}<p class="mpd-note">Clause 2.4.9 asks the website to carry copies of transfer certificates issued. This list is not part of the Appendix IX format.</p>`);

    out.push(`<p class="mpd-foot">Parts A to E follow the Appendix IX revised format attached to CBSE Circular No. 1/2026 of 12 January 2026. The school is responsible for every entry and every linked document.</p>`);
    return out.join("\n");
  }

  /* The whole page, one self-contained file to upload. Scripts are switched off by its own CSP. */
  function standalone(st, rep, opts) {
    const title = (rep.complete ? "" : "DRAFT - ") + "Mandatory Public Disclosure" + (M.isBlank(st.a.name) ? "" : " - " + M.clean(st.a.name));
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'">
${rep.complete ? "" : '<meta name="robots" content="noindex">\n'}<title>${esc(title)}</title>
<style>
body{margin:0;background:#fff}
${PAGE_CSS}</style>
</head>
<body>
<main class="mpd">
${body(st, rep, opts)}
</main>
</body>
</html>
`;
  }

  const fileName = (rep) => (rep.complete ? "mandatory-public-disclosure.html" : "mandatory-public-disclosure-DRAFT.html");

  return { PAGE_CSS, esc, body, standalone, fileName };
});
