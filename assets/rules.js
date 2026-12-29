/* The Appendix IX format and every rule the tool judges by. This is the ONE place the layout lives:
 * page.js renders these rows in this order and mpd.js checks these items. Labels follow the "REVISED FORMAT"
 * attached to CBSE Circular No. 1/2026 (12 January 2026); obvious spelling slips in that copy are corrected.
 * Anything marked source:"tool" is this tool's own assumption, not CBSE's, and the page says so. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.MPD_RULES = make();
})(this, function () {
  "use strict";

  const SOURCES = {
    circular: {
      name: "CBSE Circular No. 1/2026, CBSE/AFF/Circular-MPD/2026, dated 12.01.2026, with Appendix IX (revised format)",
      url: "https://psbbmillenniumschool.org/wp-content/uploads/2026/01/circular-1.pdf",
      note: "Copy hosted by a school; read in full on 29 December 2026. Check it against the CBSE affiliation website.",
    },
    saras: {
      name: "SARAS 6.0 Mandatory Disclosure page as printed by a school on 3 January 2026",
      url: "https://srinalandaglobal.com/wp-content/uploads/2026/01/Mandatory-Disclosure-Details-_-SRI-1.pdf",
      note: "Shows how the CBSE portal lays the same sections out. Read on 29 December 2026.",
    },
  };

  /* kind: text | na-text (may be marked not applicable, with a reason) | doc | link | derived | custom */
  const FORMAT = [
    { id: "A", title: "GENERAL INFORMATION", tab: "general", head: ["SL NO.", "INFORMATION", "DETAILS"], items: [
      { sl: 1, key: "name", label: "NAME OF THE SCHOOL" },
      { sl: 2, key: "affNo", label: "AFFILIATION NO. (IF APPLICABLE)", na: true },
      { sl: 3, key: "schoolCode", label: "SCHOOL CODE (IF APPLICABLE)", na: true },
      { sl: 4, key: "address", label: "COMPLETE ADDRESS WITH PIN CODE" },
      { sl: 5, key: "principal", label: "PRINCIPAL NAME & QUALIFICATION" },
      { sl: 6, key: "email", label: "SCHOOL EMAIL ID" },
      { sl: 7, key: "phone", label: "CONTACT DETAILS (LANDLINE/MOBILE)" },
    ] },
    { id: "B", title: "DOCUMENTS AND INFORMATION", tab: "docs", head: ["SL NO.", "DOCUMENTS/INFORMATION", "UPLOAD DOCUMENTS"],
      note: "The school needs to upload the self attested copies of the above listed documents by Chairman/Manager/Secretary and Principal. In case it is noticed at a later stage that uploaded documents are not genuine, the school shall be liable for action as per norms.",
      items: [
        { sl: 1, key: "affiliation", short: "Affiliation letter", label: "COPIES OF AFFILIATION/UPGRADATION LETTER AND RECENT EXTENSION OF AFFILIATION, IF ANY", na: true, validity: "optional" },
        { sl: 2, key: "society", short: "Society/trust/company registration", label: "COPIES OF SOCIETIES/TRUST/COMPANY REGISTRATION/RENEWAL CERTIFICATE, AS APPLICABLE" },
        { sl: 3, key: "noc", short: "State NOC", label: "COPY OF NO OBJECTION CERTIFICATE (NOC) ISSUED, IF APPLICABLE, BY THE STATE GOVT./UT", na: true },
        { sl: 4, key: "rte", short: "RTE recognition certificate", label: "COPIES OF RECOGNITION CERTIFICATE UNDER RTE ACT, 2009, AND ITS RENEWAL IF APPLICABLE", na: true },
        { sl: 5, key: "building", short: "Building safety certificate", label: "COPY OF VALID BUILDING SAFETY CERTIFICATE AS PER THE NATIONAL BUILDING CODE", validity: "required" },
        { sl: 6, key: "fire", short: "Fire safety certificate", label: "COPY OF VALID FIRE SAFETY CERTIFICATE ISSUED BY THE COMPETENT AUTHORITY", validity: "required" },
        { sl: 7, key: "deo", short: "DEO certificate or self-certification", label: "COPY OF THE DEO CERTIFICATE SUBMITTED BY THE SCHOOL FOR AFFILIATION/UPGRADATION/EXTENSION OF AFFILIATION OR SELF CERTIFICATION BY SCHOOL" },
        { sl: 8, key: "water", short: "Drinking water, health and sanitation certificates", label: "COPIES OF VALID DRINKING WATER, HEALTH AND SANITATION CERTIFICATES AND WATER TESTING REPORT", validity: "required" },
      ] },
    { id: "C", title: "RESULT AND ACADEMICS", tab: "results", head: ["S.NO.", "DOCUMENTS/INFORMATION", "UPLOAD DOCUMENTS"], items: [
      { sl: 1, key: "fees", label: "FEE STRUCTURE OF THE SCHOOL" },
      { sl: 2, key: "calendar", label: "ANNUAL ACADEMIC CALENDAR" },
      { sl: 3, key: "smc", label: "LIST OF SCHOOL MANAGEMENT COMMITTEE (SMC)" },
      { sl: 4, key: "pta", label: "LIST OF PARENTS TEACHERS ASSOCIATION (PTA) MEMBERS" },
      { sl: 5, key: "results", label: "LAST THREE-YEAR RESULT OF THE BOARD EXAMINATION (AS PER APPLICABILITY)" },
    ] },
    { id: "D", title: "STAFF (TEACHING)", tab: "staff", head: ["S. NO.", "INFORMATION", "NUMBER/STRENGTH", "NAME AND QUALIFICATIONS"], items: [
      { sl: 1, key: "principal", label: "PRINCIPAL" },
      { sl: 2, key: "VP", label: "VICE PRINCIPAL" },
      { sl: 3, key: "HM", label: "HEADMISTRESS/HEADMASTER" },
      { sl: 4, key: "teachers", label: "TOTAL NO. OF TEACHERS" },
      { sl: 5, key: "ratio", label: "TEACHERS SECTION RATIO" },
      { sl: 6, key: "SPED", label: "DETAILS OF SPECIAL EDUCATOR" },
      { sl: 7, key: "CNS", label: "DETAILS OF COUNSELLOR & WELLNESS TEACHER" },
    ] },
    { id: "E", title: "SCHOOL INFRASTRUCTURE", tab: "infra", head: ["S. NO.", "INFORMATION", "DETAILS"], items: [
      { sl: 1, key: "campus", label: "TOTAL CAMPUS AREA OF THE SCHOOL (IN SQ MTR)" },
      { sl: 2, key: "rooms", label: "NO. AND SIZE OF THE CLASSROOMS (IN SQ MTR)" },
      { sl: 3, key: "labs", label: "NO. AND SIZE OF LABORATORIES INCLUDING COMPUTER LABS (IN SQ MTR)" },
      { sl: 4, key: "libs", label: "NO. AND SIZE OF LIBRARY (IN SQ MTR)" },
      { sl: 5, key: "internet", label: "INTERNET FACILITY (YES/NO)" },
      { sl: 6, key: "girls", label: "NO. OF GIRLS TOILETS" },
      { sl: 7, key: "boys", label: "NO. OF BOYS TOILETS" },
      { sl: 8, key: "cwsn", label: "NO. OF CWSN TOILETS" },
      { sl: 9, key: "video", label: "LINK OF YOUTUBE VIDEO OF THE INSPECTION OF SCHOOL COVERING THE INFRASTRUCTURE OF THE SCHOOL" },
    ] },
  ];

  /* Staff designations. "core" = counted in D.4 "total no. of teachers" (the format breaks that total into
   * PGT, TGT and PRT) and in the teacher-section ratio. Everyone else is listed but not counted there. */
  const DESIGNATIONS = [
    { code: "PGT", label: "PGT (Post Graduate Teacher)", core: true },
    { code: "TGT", label: "TGT (Trained Graduate Teacher)", core: true },
    { code: "PRT", label: "PRT (Primary Teacher)", core: true },
    { code: "VP", label: "Vice Principal" },
    { code: "HM", label: "Headmistress / Headmaster" },
    { code: "SPED", label: "Special Educator" },
    { code: "CNS", label: "Counsellor & Wellness Teacher" },
    { code: "PET", label: "Physical Education Teacher" },
    { code: "NTT", label: "Pre-primary (NTT) Teacher" },
    { code: "LIB", label: "Librarian" },
    { code: "OTH", label: "Other teaching staff" },
  ];

  /* Rules the check tab prints, each with where it came from. */
  const RULES = [
    { id: "format", text: "Mandatory Public Disclosure in the Appendix IX revised format: parts A to E as laid out on the generated page.", source: "circular" },
    { id: "attest", text: "The documents in part B are self-attested copies, signed by the Chairman/Manager/Secretary and the Principal.", source: "circular" },
    { id: "valid", text: "Building safety, fire safety and drinking water/health/sanitation certificates must be valid (the format says \"valid\").", source: "circular" },
    { id: "results3", text: "Board results for the last three years, classes X and XII, as per applicability.", source: "circular" },
    { id: "website", text: "Clause 2.4.9: the website carries affiliation status, infrastructure, teachers with qualifications, number of students, postal and e-mail address, telephone numbers, copies of transfer certificates issued, and fees.", source: "circular" },
    { id: "ratio", text: "Clause 5.4: pupil-teacher ratio not above 30:1, and 1.5 teachers per section, excluding the principal, the physical education teacher and the counsellor.", source: "circular" },
    { id: "count", text: "This tool counts only PGT, TGT and PRT as teachers, and only sections of classes I to XII. The clause excludes only the principal, the PE teacher and the counsellor, so CBSE may count others too (a librarian or special educator, say). Check how your inspection counts them.", source: "tool" },
    { id: "resultsMonth", text: "Board results are taken to be declared by the end of May. From June, the tool expects that year's result on the page. It only warns, it never blocks.", source: "tool" },
    { id: "soon", text: "A certificate that runs out within 60 days is flagged so you can renew it. It does not block.", source: "tool" },
  ];

  const PARAMS = {
    teachersPerSection: { num: 3, den: 2 }, // 1.5, clause 5.4 as quoted in the circular; kept as a fraction so the compare is exact
    pupilsPerTeacher: 30, // clause 5.4 as quoted in the circular
    resultYears: 3, // Appendix IX part C item 5
    resultsDeclaredMonth: 5, // tool assumption: May
    expirySoonDays: 60, // tool assumption
  };

  return { SOURCES, FORMAT, DESIGNATIONS, RULES, PARAMS };
});
