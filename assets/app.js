/* The page: binds the form to the state, saves it in this browser, and redraws the check and the preview.
 * All judging is in mpd.js and all page-building in page.js; this file only moves values around. */
(function () {
  "use strict";
  const R = window.MPD_RULES, M = window.MPD, P = window.MPD_PAGE;
  const KEY = "omsme-cbse-mpd-v1";
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = P.esc;
  let state = M.empty(), rep = null;

  /* ---- list rows: which inputs each kind of row has ---------------------------------------------- */
  const DES_OPTS = `<option value="">Choose…</option>` + R.DESIGNATIONS.map((d) => `<option value="${d.code}">${esc(d.label)}</option>`).join("");
  const F = (name, label, extra) => ({ name, label, ...extra });
  const NUM = { mode: "numeric" }, DEC = { mode: "decimal" }, URL_ = { mode: "url" };
  const LISTS = {
    "staff.teachers": { title: "Staff member", fields: [F("name", "Name"), F("desig", "Designation", { select: DES_OPTS }), F("qual", "Qualification", { ph: "e.g. M.A., B.Ed." })] },
    classes: { title: "Class", fields: [F("cls", "Class", { ph: "e.g. IX, 9 or LKG" }), F("sections", "Sections", NUM), F("students", "Students", NUM)] },
    "results.X.rows": { title: "Year", fields: [F("year", "Year of exam", { mode: "numeric", ph: "e.g. 2026" }), F("registered", "Registered", NUM), F("passed", "Passed", NUM), F("remarks", "Remarks")], pct: true },
    "results.XII.rows": { title: "Year", fields: [F("year", "Year of exam", { mode: "numeric", ph: "e.g. 2026" }), F("registered", "Registered", NUM), F("passed", "Passed", NUM), F("remarks", "Remarks")], pct: true },
    "acad.smc": { title: "SMC member", fields: [F("name", "Name"), F("role", "Position", { ph: "e.g. Chairperson, Parent member" })] },
    "acad.pta": { title: "PTA member", fields: [F("name", "Name"), F("role", "Position", { ph: "e.g. President, Teacher member" })] },
    "infra.rooms": { title: "Classroom size", fields: [F("count", "Number of rooms", NUM), F("size", "Size of each room (sq m)", DEC)] },
    "infra.labs": { title: "Laboratory", fields: [F("name", "Laboratory", { ph: "e.g. Physics, Computer" }), F("size", "Size (sq m)", DEC)] },
    "infra.libs": { title: "Library", fields: [F("name", "Library", { ph: "e.g. Main library" }), F("size", "Size (sq m)", DEC)] },
    "tc.rows": { title: "Transfer certificate", fields: [F("no", "TC number"), F("date", "Date of issue", { date: true }), F("cls", "Class left", { ph: "e.g. VIII" }), F("link", "Link to the copy", URL_)] },
  };
  const idOf = (path) => "f-" + path.replace(/\./g, "-");

  function renderList(path) {
    const host = $(`[data-list="${path}"]`);
    if (!host) return;
    const def = LISTS[path], rows = M.get(state, path);
    host.innerHTML = rows.map((_, i) => {
      const rp = `${path}.${i}`;
      const cells = def.fields.map((f) => {
        const p = `${rp}.${f.name}`, id = idOf(p);
        const input = f.select ? `<select id="${id}" data-path="${p}">${f.select}</select>`
          : f.date ? `<input type="date" id="${id}" data-path="${p}" data-max-today>`
          : `<input type="text" id="${id}" data-path="${p}"${f.mode ? ` inputmode="${f.mode}"` : ""}${f.ph ? ` placeholder="${esc(f.ph)}"` : ""}>`;
        return `<div class="field"><label for="${id}">${esc(f.label)}</label>${input}</div>`;
      }).join("");
      const pct = def.pct ? `<p class="derived" data-pct="${rp}"></p>` : "";
      return `<fieldset class="rowcard"><legend>${esc(def.title)} ${i + 1}</legend><div class="rowgrid">${cells}</div>${pct}
        <p class="msg" data-msg="${rp}"></p><button class="btn ghost small" type="button" data-remove="${path}" data-i="${i}">Remove ${esc(def.title.toLowerCase())} ${i + 1}</button></fieldset>`;
    }).join("") || `<p class="empty">None added yet.</p>`;
  }

  function renderDocs() {
    $("#docs-list").innerHTML = R.FORMAT.find((s) => s.id === "B").items.map((it) => {
      const p = "docs." + it.key, id = idOf(p);
      const valid = it.validity ? `<div class="field"><label for="${id}-v">Valid until${it.validity === "optional" ? ' <span class="hint">if the letter gives a date</span>' : ""}</label><input type="date" id="${id}-v" data-path="${p}.validUntil"></div>` : "";
      const na = it.na ? `<label class="tick"><input type="checkbox" data-path="${p}.na"> Not applicable to this school</label>
        <div class="field"><label for="${id}-r">Why not applicable</label><input type="text" id="${id}-r" data-path="${p}.reason"></div>` : "";
      return `<fieldset class="rowcard"><legend>B.${it.sl}</legend><p class="doclabel">${esc(it.label)}</p>
        <div class="field"><label for="${id}-l">Link to the uploaded copy</label><input type="text" id="${id}-l" data-path="${p}.link" inputmode="url"></div>
        <label class="tick"><input type="checkbox" data-path="${p}.attested"> The uploaded copy is self-attested by the Chairman/Manager/Secretary and the Principal</label>
        ${valid}${na}<p class="msg" data-msg="${p}"></p></fieldset>`;
    }).join("");
  }

  function renderResults() {
    for (const c of ["X", "XII"]) {
      const p = "results." + c, id = idOf(p);
      $("#results-" + c).innerHTML = `<h3>Class ${c}</h3>
        <label class="tick"><input type="checkbox" data-path="${p}.na"> Not applicable (no class ${c} batch has sat the board exam yet)</label>
        <div class="field"><label for="${id}-r">Why not applicable</label><input type="text" id="${id}-r" data-path="${p}.reason"></div>
        <p class="msg" data-msg="${p}.na"></p><p class="msg" data-msg="${p}.reason"></p>
        <div data-list="${p}.rows"></div>
        <button class="btn ghost small" type="button" data-add="${p}.rows">Add class ${c} year</button>
        <p class="msg" data-msg="${p}.rows"></p>
        <div class="field"><label for="${id}-f">If fewer than three years: why <span class="hint">printed under the table</span></label><input type="text" id="${id}-f" data-path="${p}.fewerReason"></div>
        <p class="msg" data-msg="${p}.fewerReason"></p>`;
    }
  }

  /* ---- state <-> form ----------------------------------------------------------------------------- */
  function fill() {
    const today = M.todayISO();
    for (const el of $$("[data-path]")) {
      const v = M.get(state, el.dataset.path);
      if (el.type === "checkbox") el.checked = !!v;
      else if (el.value !== v) el.value = v == null ? "" : v;
      if (el.hasAttribute("data-max-today")) el.max = today;
    }
  }
  function renderAll() {
    renderDocs(); renderResults();
    Object.keys(LISTS).forEach(renderList);
    fill(); refresh();
  }

  function persist(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      const t = new Date();
      $("#save-state").textContent = `Saved in this browser at ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}. Nothing is sent anywhere.`;
      $("#save-state").classList.remove("bad");
      return true;
    } catch (e) {
      $("#save-state").textContent = "NOT SAVED: this browser refused to store the data (" + e.message + "). Download a backup before you close this page.";
      $("#save-state").classList.add("bad");
      return false;
    }
  }

  /* ---- the check, the messages, the preview -------------------------------------------------------- */
  function refresh() {
    const today = M.todayISO(); // taken now, so a page left open overnight judges against the new day
    rep = M.check(state, today);
    const nb = rep.blocking.length, nw = rep.warnings.length;
    const st = $("#status");
    st.dataset.level = nb ? "bad" : nw ? "warn" : "ok";
    $("#status-text").textContent = nb
      ? `DRAFT: ${nb} item${nb === 1 ? "" : "s"} missing or wrong${nw ? `, and ${nw} to look at` : ""}. The page is stamped DRAFT until they are fixed.`
      : nw ? `Complete against the Appendix IX checklist, with ${nw} point${nw === 1 ? "" : "s"} to look at before you publish.`
      : "Complete against the Appendix IX checklist. Nothing else to look at.";
    $("#status-go").textContent = nb || nw ? "See the list" : "Go to publish";

    /* each message goes to the nearest box for its field, row or list */
    const boxes = Object.fromEntries($$("[data-msg]").map((el) => [el.dataset.msg, el]));
    const bucket = new Map();
    for (const x of rep.issues) {
      let p = x.path;
      while (p && !boxes[p]) p = p.includes(".") ? p.slice(0, p.lastIndexOf(".")) : "";
      if (!p) continue;
      if (!bucket.has(p)) bucket.set(p, []);
      bucket.get(p).push(x);
    }
    for (const [p, el] of Object.entries(boxes)) {
      const xs = bucket.get(p) || [];
      el.innerHTML = xs.map((x) => `<span class="${x.level}">${x.level === "block" ? "Missing or wrong" : "Check"}: ${esc(x.msg)}</span>`).join("");
    }
    const bad = new Set(rep.blocking.map((x) => x.path));
    for (const el of $$("[data-path]")) el.setAttribute("aria-invalid", bad.has(el.dataset.path) ? "true" : "false");

    /* derived figures beside what they come from */
    for (const el of $$("[data-pct]")) {
      const [, cls, , i] = el.dataset.pct.split(".");
      const r = (rep.d.results[cls] || []).find((x) => x.i === +i);
      el.textContent = r && r.pct ? `Pass percentage: ${r.pct.text}%${r.pct.note ? " (" + r.pct.note + ")" : ""}` : "Pass percentage: worked out once registered and passed are filled in";
    }
    const t = rep.d.teachers, ratio = rep.d.ratio;
    $("#staff-sum").innerHTML = `<p><strong>D.4 total teachers: ${t.core}</strong> (PGT ${t.PGT}, TGT ${t.TGT}, PRT ${t.PRT}). Other staff on the list, not counted in D.4: ${t.other}.</p>` +
      `<p>${ratio ? `<strong>D.5 teacher-section ratio: ${esc(ratio.text)}</strong> = ${ratio.core} ÷ ${ratio.sections} sections of classes I to XII. Clause 5.4 asks for 1.5 per section: ${ratio.meets ? "this meets it" : "this is below it"}, on this tool's way of counting (see Check &amp; publish).` : "D.5 teacher-section ratio: needs the staff list and the classes below."}` +
      `${rep.d.ptr ? ` Pupil-teacher ratio: ${esc(rep.d.ptr.text)} : 1 (clause 5.4: not above 30 : 1).` : ""}</p>`;

    /* the list on the publish tab */
    const item = (x) => `<li class="${x.level}"><span class="lvl">${x.level === "block" ? "Missing or wrong" : "Check"}</span> <span class="sec">${esc(x.sec)}</span> ${esc(x.msg)} <button class="btn ghost small" type="button" data-go="${esc(x.path)}" data-gotab="${x.tab}">Go to it</button></li>`;
    $("#issues").innerHTML = (nb ? `<h3>Missing or wrong: ${nb}</h3><ul class="issues">${rep.blocking.map(item).join("")}</ul>` : `<p class="ok">Nothing missing. Every Appendix IX item has an answer.</p>`) +
      (nw ? `<h3>To look at: ${nw}</h3><ul class="issues">${rep.warnings.map(item).join("")}</ul>` : "");

    $("#download").textContent = rep.complete ? "Download page to upload" : "Download DRAFT (not for the website)";
    const pub = state.published;
    $("#publish-note").textContent = (rep.complete ? "The file is mandatory-public-disclosure.html. Upload it to your website with the documents it links to." : "The draft is stamped DRAFT on every page and lists what is missing.") +
      (pub ? ` Last page downloaded on ${M.dateText(pub.at)}.` : "");
    $("#preview").innerHTML = `<div class="mpd">${P.body(state, rep, { asOf: today })}</div>`;
  }

  /* ---- events ------------------------------------------------------------------------------------- */
  function onEdit(e) {
    const el = e.target, p = el.dataset && el.dataset.path;
    if (!p) return;
    const v = el.type === "checkbox" ? el.checked : el.value;
    if (M.get(state, p) === v) return;
    state = M.set(state, p, v);
    persist(state);
    refresh();
  }
  document.addEventListener("input", onEdit);
  document.addEventListener("change", onEdit);

  function showTab(name) {
    for (const b of $$("[data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === name));
    for (const s of $$(".panel")) s.hidden = s.id !== "panel-" + name;
  }
  function goTo(path, tab) {
    showTab(tab);
    let p = path, el = null;
    while (p && !el) {
      el = $(`[data-path="${p}"]`) || $(`[data-path^="${p}."]`) || $(`[data-add="${p}"]`) || $(`[data-msg="${p}"]`);
      p = p.includes(".") ? p.slice(0, p.lastIndexOf(".")) : "";
    }
    if (el) { el.scrollIntoView({ block: "center" }); if (el.focus) el.focus({ preventScroll: true }); }
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tab) return showTab(b.dataset.tab);
    if (b.dataset.add) {
      state = M.addRow(state, b.dataset.add); persist(state); renderList(b.dataset.add); fill(); refresh();
      const rows = $$(`[data-list="${b.dataset.add}"] .rowcard`);
      const first = rows.length && $("input, select", rows[rows.length - 1]);
      if (first) first.focus();
      return;
    }
    if (b.dataset.remove) {
      const path = b.dataset.remove, i = +b.dataset.i, row = M.get(state, path)[i];
      const filled = Object.values(row).some((v) => String(v).trim());
      if (filled && !confirm(`Remove ${LISTS[path].title.toLowerCase()} ${i + 1}?`)) return;
      state = M.removeRow(state, path, i); persist(state); renderList(path); fill(); refresh();
      return;
    }
    if (b.dataset.go) return goTo(b.dataset.go, b.dataset.gotab);
    if (b.id === "status-go") { showTab("publish"); $("#issues").scrollIntoView({ block: "start" }); return; }
    if (b.id === "download") return downloadPage();
    if (b.id === "print") { refresh(); showTab("publish"); window.print(); return; }
    if (b.id === "backup") return save(`mpd-backup-${M.todayISO()}.json`, JSON.stringify(state, null, 1), "application/json");
    if (b.id === "clear") {
      if (!confirm("Delete everything entered in this browser? Download a backup first if you may need it.")) return;
      const fresh = M.empty();
      if (persist(fresh)) { state = fresh; renderAll(); }
    }
  });

  function save(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function downloadPage() {
    refresh();
    const today = M.todayISO();
    save(P.fileName(rep), P.standalone(state, rep, { asOf: today }), "text/html");
    if (rep.complete) { state = { ...state, published: { at: today, sig: rep.d.fingerprint } }; persist(state); refresh(); }
  }

  $("#restore").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const err = $("#backup-error");
    err.textContent = "";
    const rd = new FileReader();
    rd.onerror = () => { err.textContent = "The file could not be read. Nothing was loaded; your current data is unchanged."; };
    rd.onload = () => {
      let next;
      try { next = M.parseState(rd.result); } catch (x) { err.textContent = x.message; return; }
      if (!confirm("Replace everything entered here with this backup?")) return;
      if (!persist(next)) { err.textContent = "The backup is fine, but this browser would not save it, so nothing was changed."; return; }
      state = next; renderAll();
    };
    rd.readAsText(f);
  });

  /* another tab of this browser saved: take its data (devices do not sync, only tabs of one browser) */
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || e.newValue == null) return;
    try { state = M.parseState(e.newValue); renderAll(); } catch (x) { /* the other tab wrote something unreadable: keep ours */ }
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

  /* ---- start -------------------------------------------------------------------------------------- */
  $("#rules").innerHTML = R.RULES.map((r) => {
    const s = R.SOURCES[r.source];
    return `<li><span class="${r.source === "tool" ? "tag-tool" : "tag-src"}">${r.source === "tool" ? "Tool's own assumption, check it" : "From the circular"}</span> ${esc(r.text)}` +
      (s ? ` <a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>. <span class="fine-i">${esc(s.note)}</span>` : "") + `</li>`;
  }).join("");

  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { $("#load-error").textContent = "This browser will not let the page keep data (" + e.message + "). Use Download backup before you close the page."; }
  if (raw != null) {
    try { state = M.parseState(raw); } catch (e) {
      const keep = KEY + ".unreadable-" + Date.now();
      try { localStorage.setItem(keep, raw); } catch (x) { /* nothing more we can do; the message says so */ }
      $("#load-error").textContent = `The data saved in this browser could not be read (${e.message}). It was set aside untouched under "${keep}". You are starting empty; load a backup if you have one.`;
      state = M.empty();
    }
  }
  renderAll();
})();
