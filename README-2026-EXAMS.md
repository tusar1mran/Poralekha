# Task brief: add every 2026 exam to the "সর্বশেষ প্রশ্ন" (Latest) folder

Give this file to the AI agent (Antigravity or similar) as-is.
Read `AGENTS.md` and `README-EXAM-QUESTIONS.md` first. Those rules still apply. This file adds the task-specific details.

---

## 1. Goal

Poralekha's question bank is a folder tree: Organisation (folder) -> exam (set) -> questions.
There is a folder called **সর্বশেষ প্রশ্ন** (`exam.id = "latest"`, file `exam-bundles/latest.json`). It must contain **every exam held in 2026**, each as one set, with the **full question list**, four options, the correct answer, and an explanation when the source has one.

Every set title must carry the organisation, the post, the year in Bangla digits, and the exam date where known. Examples already in the file:

- `৫১তম বিশেষ বিসিএস প্রিলিমিনারি – সাধারণ অংশ (১১ ডিসেম্বর ২০২৬)`
- `৫০তম বিসিএস প্রিলিমিনারি (৩০ জানুয়ারি ২০২৬)`

Only Firestore is updated, through the admin "JSON ইমপোর্ট" modal. No frontend deploy is needed. **You do not import. You only produce and validate the JSON.** The owner re-imports.

## 2. Current state (as of 14 December 2026)

`exam-bundles/latest.json` has 4 sets:

| Set id | Questions |
| --- | --- |
| `latest-bcs-51-general` | 93 |
| `latest-bcs-51-medical` | 99 |
| `latest-bcs-50` | 201 |
| `latest-primary-assistant-teacher-2026` | 89 (see warning below) |

Warning: `latest-primary-assistant-teacher-2026` was built from an aggregator page whose date is unclear. The real Primary Assistant Teacher written exam was on 9 January 2026 (some sources say 2 January; unresolved). Re-check this set against the real paper and fix or replace it.

Do not delete or rewrite the existing sets unless you are fixing a verified error. Add new sets to the same file.

## 3. What is to be collected

The checklist of 2026 exams is in `exam-bundles/_2026-exam-list.json` (326 entries: name + exam date + a listing URL). It covers 3 January 2026 to 11 December 2026. It is a **checklist only, not a question source**. Files starting with `_` are ignored by the validator and must never be imported.

Scope:
- Job recruitment exams (govt, bank, railway, post, PSC, ministries, BJSC, etc.). Include written MCQ exams.
- Skip admission tests and school scholarship exams. They are not in the list.
- Skip exams that are written/descriptive only (no MCQ). Say so in the report.
- The list may be incomplete. If you find another 2026 exam with a full paper, add it and report it.

## 4. Hard rules (non-negotiable)

1. **Never invent anything.** No question, option, answer, explanation, date or source from memory. Everything comes from a page or file you opened.
2. **Exactly four options per question**, all printed in the source. If the source prints only the question and the correct answer (no other options), **skip the question**. Do not write your own wrong options.
3. **Full sets only.** A set that has only the first 15 of 75 questions must not go into `latest.json`. Put it in the "partial" list in your report instead. If the owner later asks for partial sets, they must be titled with `(আংশিক)`.
4. **Answer must come from a published solution or answer key.** If two sources disagree, or the source says the question is faulty or has no correct option, skip the question and list it in the report. Prefer two independent sources for the answer. Mark single-source sets in the report.
5. **Titles:** Bangla year (`toBanglaDigits`) is mandatory, e.g. `(২০২৬)`. Include the exact date when a reliable source gives it, e.g. `(১৬ মে ২০২৬)`. If the date is disputed, use only the year and say why in the report. Sibling sets of one organisation must differ by post, phase, set/code or division. Never end a title with a dangling word like `পরীক্ষার`.
6. **Do not paraphrase or "fix" questions.** Copy the wording as printed. Fix only obvious typos. Use Bangla Unicode, not Bijoy/ANSI. Convert HTML entities (`&#8217;`, `&gt;`, `&rArr;`) to real characters.
7. Every question needs `source` (URL or document name). Use ` | ` between several URLs.
8. **Credentials and logins:** never guess, store, request, echo or reuse passwords, cookies, tokens or session data. If a source needs a login, stop and tell the owner. Do not bypass login walls, paywalls or CSRF-protected requests, and do not emulate private app APIs. Public pages and public PDFs only, unless the owner supplies files themselves.
9. Be polite to sites: one request at a time, a short pause between requests, no parallel hammering.
10. Do not commit, push or deploy. Do not touch Firestore.

## 5. What was already tried (do not repeat blindly)

| Source | Result |
| --- | --- |
| `sattacademy.com` exam pages (`.../all/mcq-questions`) | Page 1 shows only 15 questions with the correct option marked (`fa-check-circle sa-success`). Page 2 onwards redirects to a login page. Not usable for full sets without the owner's own export. |
| `ajkerbongo.com` numbered posts (`NN-...-2026-solution`) | Only 12 sample questions per post, often with broken OCR text. Some "2026" posts are really 2024 exams. The 51st BCS post is the exception and was used. |
| `teachers.gov.bd`, `banglanewsexpress.com`, `guidebangla.com`, `bdservicerules.com` | Question + correct answer only, no other options. Some are model tests. Unusable under rule 2. |
| `livemcq.com` blog | "Solution coming soon", no content. |
| `w3classroom.com` | Only one 2026 page. |
| `mcqwizard.com`, `educationbd.org`, `educatebd.com` | Full text for BCS only (50th, 51st). |
| Official bodies (BPSC, DPE, Bangladesh Bank, Railway) | No published answer keys found for most 2026 exams. |

Lesson: for most exams, free full 4-option sets are not easy to find. Search per exam with several wordings (Bangla and English, with the exam date and post name). Look for public question-paper PDFs and official notices. Test one exam end to end before scaling.

PDF text extraction: `pdftotext` is installed on the owner's machine (Git Bash). Use `pdftotext -layout file.pdf out.txt`. For scanned PDFs or images, read them visually and transcribe carefully; mark such sets as "OCR/visual" in the report because errors are likelier.

## 6. Output format

Add sets to `exam-bundles/latest.json`. Keep the `exam` object unchanged:

```json
{
  "exam": {
    "id": "latest",
    "name": "সর্বশেষ প্রশ্ন",
    "shortName": "Latest",
    "description": "২০২৬ সালে অনুষ্ঠিত সর্বশেষ পরীক্ষাগুলোর প্রশ্ন",
    "order": 0,
    "negativeMark": 0.5
  },
  "sets": [ ... ]
}
```

Each set:

```json
{
  "id": "latest-<org>-<post>-<yyyymmdd>",
  "title": "<সংস্থা> <পদ> (<তারিখ> ২০২৬)",
  "year": 2026,
  "kind": "past",
  "durationMinutes": 60,
  "totalMarks": 100,
  "negativeMark": 0.5,
  "questions": [
    {
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correctAnswer": "খ",
      "explanation": "",
      "subject": "bangla",
      "topic": "বাংলা ব্যাকরণ",
      "source": "https://..."
    }
  ]
}
```

Field rules:
- `id`: lowercase ASCII slug, must start with `latest-`, unique, and **stable**. Changing an id later creates a duplicate in Firestore.
- `correctAnswer`: one of `ক`, `খ`, `গ`, `ঘ`.
- `subject`: `bangla`, `english`, `math`, `gk_and_ict`, `focus`. Anything else is imported as `gk_and_ict`, so use `gk_and_ict` on purpose and set a clear `topic` (for example `মেডিকেল সায়েন্স`).
- `explanation`: string, `""` when the source has none.
- `durationMinutes`, `totalMarks`, `negativeMark`: use the official circular or paper values. If not found, use `60`, the number of questions, and `0.5`, and list the set under "unresolved values" in the report.
- Question text must be unique inside a set (the validator rejects duplicates). If two different questions share text (for example Bangla and English spelling questions), add a short disambiguator such as `(ইংরেজি)` and note it.
- The importer sets the question label `[প্রতিষ্ঠান - সাল]` from the folder name, so labels will read `[সর্বশেষ প্রশ্ন - ২০২৬]`. This is expected. The organisation and date live in the set title.
- Keep the file's line endings as they are (CRLF) and 2-space JSON indentation. A round trip through `JSON.stringify(obj, null, 2)` with CRLF reproduces the file byte for byte.
- One JSON file per exam folder is a hard rule of the validator, so all new sets go into the single `latest.json`. If the file grows too large for the admin import modal, tell the owner and propose a split plan. Do not create a second file with `exam.id = "latest"`.

## 7. Workflow

1. Pick one exam from `_2026-exam-list.json`. Search for its full paper using the exam name, post, date and Bangla/English variants.
2. Confirm the source shows the complete paper (question count matches the official count) with four options per question and an answer for each.
3. Cross-check answers against a second source if one exists. Drop disputed questions.
4. Convert to JSON (write a small script, for example in Node). Do not retype by hand if the source is machine-readable.
5. Append the set to `latest.json`.
6. Run `node scripts/validate-exam-bundles.mjs exam-bundles`. **0 errors are required.** Read the warnings too.
7. Repeat. Validate after every few sets, not only at the end.
8. At the end, write the report (section 8).

## 8. Report to the owner (required)

Create `exam-bundles/REPORT-2026.md` with:
- Sets added: id, title, question count, sources, whether the answers were cross-checked.
- Questions skipped, with the set and the reason (disputed answer, missing options, faulty question).
- Exams found but not added, with the reason (partial only, login wall, answer-only, no source).
- Exams from the checklist with no source found at all.
- Unresolved values (duration, marks, negative mark, date conflicts).
- Any question that looks wrong to you but that you kept (for example a classification you doubt).

Be honest and specific. A short list of 20 verified full sets is better than 300 sets with guessed answers.

## 9. Checklist before you finish

- [ ] `node scripts/validate-exam-bundles.mjs exam-bundles` shows 0 errors.
- [ ] Every new set title has the Bangla year, and the date when verified.
- [ ] Every set has the full question list and no partial sets.
- [ ] No invented options, answers or dates.
- [ ] No secrets, cookies or logins were used or stored.
- [ ] `exam-bundles/REPORT-2026.md` is written.
- [ ] Nothing was committed, pushed or imported.

After you finish, the owner does these steps:
1. Admin, "JSON ইমপোর্ট", import `exam-bundles/latest.json`.
2. Open `/questions/exam/latest` and check that every set title shows the Bangla year (and date), that there are no duplicate sets, and that the question counts match the report.
3. Add a changelog entry in the admin screen.
