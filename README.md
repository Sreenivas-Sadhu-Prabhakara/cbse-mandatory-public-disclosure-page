# CBSE Mandatory Public Disclosure page builder

A form for the Mandatory Public Disclosure that every CBSE-affiliated school must show on its website, in the
Appendix IX revised format (parts A to E). It checks the disclosure for gaps, stale certificates, contradictions and
arithmetic, then produces a mobile-friendly page to upload and a print copy for the inspection file. It is one static
web page with no server. Part of **Open MSME**, free tools for micro and small businesses in India and the
Philippines: <https://sreenivas-sadhu-prabhakara.github.io/openmsme/>.

## What it does

1. **Captures every Appendix IX item.** A: general information. B: links to the eight self-attested documents, with
   validity dates for the building, fire and water/sanitation certificates. C: fee structure, academic calendar,
   SMC and PTA members, and the last three years of Class X and XII board results. D: a staff list (name,
   designation, qualification), with class-wise sections and students. E: campus area, classrooms, laboratories,
   library, internet, toilets and the inspection video link. Plus the transfer certificates issued (clause 2.4.9).
2. **Checks completeness against the format.** It flags a blank, or a placeholder such as `NA`, `-` or `TBD`. It
   flags "not applicable" without a reason, a value typed next to a "not applicable" tick, a document not confirmed
   as self-attested, and an expired certificate. It also flags a TC dated after today, a repeated result year or TC
   number, and a class typed two ways (`IX` and `Class 9`). Each of these blocks publishing. Look-alike staff names
   (`A. Rao` / `Asha Rao`), one link pasted for two documents, a certificate running out within 60 days, a missing
   newer result year and a ratio below clause 5.4 are pointed out but do not block.
3. **Derives every number.** D.4 counts and the teacher-section ratio come from the staff list and the sections. The
   pass percentage comes from the numbers registered and passed. None of them can be typed, so they cannot disagree
   with the names and figures beneath them.
4. **Outputs the page.** `mandatory-public-disclosure.html` is one self-contained file. Its tables stack on a
   phone, and its own Content-Security-Policy switches scripts off. While anything is missing, the download is
   `mandatory-public-disclosure-DRAFT.html`: every page of it is stamped DRAFT, lists what is missing and is marked
   `noindex`. **Print copy** prints the same page, with each link's address printed after it.
5. **Notices a stale page.** After you download the final page, any later change makes the tool say the page on
   your website no longer matches. Expiry dates are judged against today's date, taken at the moment of checking.

## Who it's for

CBSE-affiliated private schools, and schools preparing for affiliation or its extension, that keep their own website.

## The rules it implements

The Appendix IX layout lives in one file, `assets/rules.js`, together with every rule below. The page renders the
format from that file.

| Rule | Where it comes from | How the tool uses it |
|------|--------------------|----------------------|
| Mandatory Public Disclosure in the Appendix IX revised format, parts A (7 items), B (8), C (5), D (7), E (9) | CBSE Circular No. 1/2026 (CBSE/AFF/Circular-MPD/2026), 12 Jan 2026, with Appendix IX revised format. [Copy hosted by a school](https://psbbmillenniumschool.org/wp-content/uploads/2026/01/circular-1.pdf), read 29 Dec 2026 | Every item is a field and a row of the page, in the circular's order and wording. Spelling slips in the circular are corrected. |
| Part B documents are self-attested by the Chairman/Manager/Secretary and the Principal | Same circular, note under part B | A document without the attestation tick blocks the page. |
| Building safety, fire safety and drinking water/health/sanitation certificates must be valid | Same circular, part B items 5, 6 and 8 ("valid") | A validity date is required, and a past date blocks. |
| Last three years of board results, classes X and XII, as per applicability | Same circular, part C item 5 | Fewer than 3 years needs a reason, which is printed. Not applicable needs a reason. |
| Website carries teachers with qualifications, number of students, copies of transfer certificates issued, fees | Clause 2.4.9 of the Affiliation Bye-Laws, as quoted in the same circular | A class-wise student table and a TC list are added after part E, each labelled as outside the Appendix IX table. |
| Pupil-teacher ratio not above 30:1; 1.5 teachers per section, excluding the principal, PE teacher and counsellor | Clause 5.4, as quoted in the same circular | Shown and warned about, never blocking. The comparison is exact, and a figure that misses a limit is rounded toward the miss (1.4975 teachers per section is shown as 1.49, not 1.50). |
| Teacher details in the revised format by 15 February 2026; non-compliance treated as a violation of clause 12.2.3 | Same circular, page 2 | Context only. The tool does not enforce dates. |
| How the CBSE portal lays the same sections out (principal name and qualification, a teacher-details list) | [SARAS 6.0 Mandatory Disclosure page as printed by a school](https://srinalandaglobal.com/wp-content/uploads/2026/01/Mandatory-Disclosure-Details-_-SRI-1.pdf), 3 Jan 2026, read 29 Dec 2026 | The page adds a "Teacher details" table that D.4 links to. |
| **Tool's own assumption:** only PGT, TGT and PRT count as teachers in D.4 and D.5, and only sections of classes I to XII | None, the tool's reading. Clause 5.4 excludes only the principal, PE teacher and counsellor | Labelled "check it" in the app. CBSE may count others (librarian, special educator, pre-primary). |
| **Tool's own assumption:** board results are declared by the end of May | None | From June, a missing result for that year is a warning, never a block. |
| **Tool's own assumption:** 60 days counts as "running out soon" | None | Warning only. |

Both sources are copies hosted by schools, not cbse.gov.in. Check them against the CBSE affiliation website before
relying on them.

## Install and run

Nothing to install. Serve the folder and open it:

```sh
python3 -m http.server 8718
```

Then visit <http://localhost:8718/>. Tests need Node 20 or later: `node --test`.

## Scope and accuracy (what it does not do)

- **It does not upload or host anything.** You upload the documents to your website and paste their links. The tool
  cannot open a link, so it cannot tell whether the document behind it exists, is the right one, or is legible.
  That is why the final page needs your "I have opened every link" confirmation.
- **It does not fill in SARAS.** The CBSE portal has its own Mandatory Disclosure entry. This page is for your own
  website and your inspection file.
- **"Complete" means filled in and consistent.** It does not mean the school meets the bye-laws, or that CBSE
  accepts the disclosure. The layout follows the circular above. If CBSE revises Appendix IX, `assets/rules.js` must be
  updated.
- **The count rules for D.4 and D.5 are the tool's reading** (see the table). Check how your inspection counts them.
- **Look-alike names are only pointed out.** Two different people may share a surname and initials.
- **Not checked:** the format of the affiliation number and school code (the tool knows no published pattern), qualification
  requirements for each post, fee amounts, the content of the fee or calendar documents, and the 15 September annual
  report under clause 14.5.
- **Transfer certificates carry children's personal details.** The tool keeps only the TC number, date, class and
  link. Publish only what the Board asks for.

### Where the data is

Everything you type is kept in this browser's local storage on this device, unencrypted. That includes staff names
and qualifications, committee member names and TC numbers. Anyone who can use this browser profile can read it, and
so can anyone you give a backup file. Two tabs of one browser stay in step. Another device does not see the data.
Clearing browser data deletes it, so download a backup. A damaged backup or damaged saved data is refused with a
reason, never opened as empty, and saved data that cannot be read is set aside untouched. The tool makes no network
requests.

MIT licensed.
