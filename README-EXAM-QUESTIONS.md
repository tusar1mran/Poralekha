# Exam-wise question collection: instructions for the AI agent

This file is the full brief. Give it to the AI agent (Antigravity or similar) as-is.
The output is a set of JSON files in `exam-bundles/` that are validated locally and then imported into the Poralekha question bank.

---

## 1. Your job

Collect **real, previously asked MCQ questions** for the organisations listed in section 3, and write them as JSON files in the exact format in section 4.

In the app, the question bank is a folder tree:

```
Organisation (folder)  ->  one exam / paper (file)  ->  full question list
BCS                    ->  ৪৫তম বিসিএস প্রিলিমিনারি ->  200 questions
```

- **Organisation** = one `exam` object (one JSON file per organisation).
- **Exam / paper** = one entry in `sets` (a specific exam year, circular or post).
- Users can read the paper with answers, practise it question by question, take it as a timed model test, or build random tests from several papers.

Collect as many papers per organisation as you can find, covering as many years as possible. More verified papers are better than more unverified questions.

## 2. Non-negotiable rules (accuracy)

1. **Never invent anything.** Do not write a question, option, answer, explanation, year, mark, duration or source from memory or by guessing. Everything must come from a source you actually opened.
2. **Prefer official sources:** the exam body's published question paper and answer key (BPSC, DPE, NTRCA, the organisation's own circular or result notice, official gazette). Newspaper solutions (Prothom Alo, etc.) are acceptable. Coaching sites are acceptable only for the question text and options, and only if you can verify the answer against a second source.
3. **A question is only included if all of these are true:** the full question text is available, there are exactly four options, and the correct answer is stated by a source (answer key or published solution) or is mathematically determinable and you show the working in `explanation`.
4. **If the options are not printed in the source, skip the question.** Do not write your own wrong options.
5. **If the answer is disputed or the source warns it may be wrong, skip the question** (or put the disputed question aside; do not guess).
6. **Do not paraphrase or "fix" the question.** Copy the wording as printed. Correct only obvious typos and keep Bangla Unicode (not Bijoy/ANSI text).
7. `negativeMark`, `durationMinutes`, `totalMarks` and `year` must come from the official circular or paper. If you cannot find a value, **omit the paper's value and add it to the "unresolved" report (section 7)**; do not guess.
8. Every question must carry a `source` (URL or document name) that a human can open to check it.
9. Report, do not hide, problems. See section 7.

## 3. Organisations (folders) to cover

These organisations already appear in the existing question data (about 2,400 questions across 295 exam labels). Create **one `exam` per row**. Put every year and every post of that organisation into its `sets`.

| `exam.id` | `exam.name` (Bangla) | `exam.shortName` | What to include as separate `sets` |
| --- | --- | --- | --- |
| `bcs` | বিসিএস | BCS | Every BCS preliminary you can find (e.g. 10th to 50th, plus special BCS such as the 49th special BCS education cadre). One set per BCS. |
| `primary` | প্রাথমিক সহকারী শিক্ষক | Primary | Primary assistant teacher recruitment exams by year and by phase / division (1st, 2nd, 3rd phase, divisional circulars). |
| `ntrca` | শিক্ষক নিবন্ধন (NTRCA) | NTRCA | Teacher registration exams (e.g. 8th, 15th to 18th), institution head, deputy head, lecturer, madrasa superintendent. |
| `food` | খাদ্য অধিদপ্তর | Food | Food Directorate: food inspector, sub-inspector, office assistant, computer typist, stenographer, computer operator. |
| `health` | স্বাস্থ্য অধিদপ্তর | Health | Health Directorate and related: health assistant (civil surgeon offices), medical technologist, store keeper, accountant, data entry, BSMMU / BPSC staff nurse, medical officer. |
| `railway` | বাংলাদেশ রেলওয়ে | Railway | Assistant station master, booking assistant, ticket collector, guard, pointsman, train examiner, train controller, trade apprentice, office assistant. |
| `lged` | স্থানীয় সরকার প্রকৌশল অধিদপ্তর (এলজিইডি) | LGED | Office assistant, office sohayok, work assistant, surveyor, computer operator, typist, electrician, other posts. |
| `ministry` | মন্ত্রণালয় | Ministry | Ministry recruitment exams: public administration, finance, home, foreign affairs, land, cabinet division, expatriates' welfare, etc. One set per ministry / post / year. |
| `post` | ডাক অধিদপ্তর | Post | Postman, runner, postal operator, mail guard, inspector of post offices, upazila postmaster, PLI accountant. |
| `nsi` | এনএসআই (NSI) | NSI | NSI assistant director, office assistant, and other NSI recruitment papers. |
| `dgfi` | ডিজিএফআই (DGFI) | DGFI | DGFI assistant director, security inspector (SI), other DGFI papers. |
| `power` | বিদ্যুৎ ও জ্বালানি | Power | PGCB, DPDC, DESCO, BREB / PBS, NESCO, WZPDCL, CPGCBL, Petrobangla, SGCL, etc. (sub-assistant engineer, meter reader, lineman, switch board attendant, etc.). |
| `bank` | ব্যাংক ও আর্থিক প্রতিষ্ঠান | Bank | Combined bank officer exams, IBBL, Grameen, Karmasangsthan Bank, Sonali / other state banks, Security Printing Corporation. |
| `armed` | সশস্ত্র বাহিনী ও নিরাপত্তা | Armed Forces | Navy (ISR, unskilled labourer, various posts), military land and cantonments, military engineer services, BNCC, fire service. |
| `bpsc` | বিপিএসসি (নন-ক্যাডার) | BPSC | BPSC non-cadre and specialised posts (assistant engineer, medical officer, protocol officer, personal officer, etc.) not already in another folder. |
| `others` | অন্যান্য সরকারি চাকরি | Others | Everything else: Supreme Court, Judicial Service Commission, BAEC, BEZA, CAAB, Biman, BIWTC, ports, Forest, Youth Development, Social Services, DPE, NBR, etc. One set per organisation, post and year. |

Rules for placing a paper:
- A paper goes in the folder of the **recruiting organisation**. If an organisation has its own row, use it; otherwise use `others` (or `ministry`, `power`, `bank`, `armed`, `bpsc` as appropriate).
- If an organisation clearly deserves its own folder (it has many papers across years), you may add a new `exam` with a new ASCII `id`. State this in the report (section 7).
- Past papers: `kind: "past"` with the exam `year`. Do not create `kind: "model"` sets unless explicitly asked.

## 4. Output format (exact)

Create **one file per organisation** at `exam-bundles/<exam.id>.json`, for example `exam-bundles/bcs.json`. Each file is **one JSON object** with the structure below. UTF-8, no BOM, no comments, no trailing commas.

```json
{
  "exam": {
    "id": "bcs",
    "name": "বিসিএস",
    "shortName": "BCS",
    "description": "বিসিএস প্রিলিমিনারি পরীক্ষার বিগত বছরের প্রশ্ন",
    "order": 1,
    "negativeMark": 0.5
  },
  "sets": [
    {
      "id": "bcs-45",
      "title": "৪৫তম বিসিএস প্রিলিমিনারি (২০২৩)",
      "year": 2023,
      "kind": "past",
      "durationMinutes": 120,
      "totalMarks": 200,
      "negativeMark": 0.5,
      "questions": [
        {
          "question": "প্রশ্নের পূর্ণ পাঠ, ছাপা অনুযায়ী",
          "options": ["ক-এর পাঠ", "খ-এর পাঠ", "গ-এর পাঠ", "ঘ-এর পাঠ"],
          "correctAnswer": "খ",
          "explanation": "",
          "subject": "bangla",
          "topic": "বাংলা সাহিত্য",
          "source": "https://example.com/where-this-was-verified"
        }
      ]
    }
  ]
}
```

### 4.1 Field reference

`exam` (one per file):

| Field | Required | Rule |
| --- | --- | --- |
| `id` | yes | Lowercase ASCII letters, digits and hyphens only, matching the `exam.id` in section 3 (e.g. `bcs`). |
| `name` | yes | Bangla display name, as in section 3. |
| `shortName` | yes | Short label, as in section 3. |
| `description` | yes | One plain sentence. No marketing language. |
| `order` | yes | Integer; use the row order from section 3 (bcs = 1, primary = 2, ...). |
| `negativeMark` | yes | Number: marks deducted per wrong answer for this organisation's typical paper (e.g. 0.5, 0.25, 0). Must come from an official source. Use `0` only if the exam has no negative marking. |

`sets[]` (one per paper):

| Field | Required | Rule |
| --- | --- | --- |
| `id` | yes | Unique, lowercase ASCII letters, digits and hyphens, starting with the exam id. Build it from the exam id + year (+ post or phase if needed): `bcs-45`, `primary-2022-phase-3`, `health-2023-health-assistant`. **Never use Bangla in ids.** |
| `title` | yes | Bangla title that identifies the paper and **MUST explicitly include the Bangla 4-digit `year`** plus any phase, division, level or set/code qualifier (and never end with a dangling `পরীক্ষার`): e.g. `৪৫তম বিসিএস প্রিলিমিনারি (২০২৩)`, `প্রাথমিক সহকারী শিক্ষক ২০২২ (৩য় ধাপ)`. |
| `year` | yes | Integer 4-digit year the exam was held (Gregorian). |
| `kind` | yes | `"past"`. |
| `durationMinutes` | yes | Integer minutes, from the circular. |
| `totalMarks` | yes | Integer, from the circular. |
| `negativeMark` | yes | Number, from the circular (same meaning as above). |
| `questions` | yes | Array of questions (at most 300 per set). |

`questions[]`:

| Field | Required | Rule |
| --- | --- | --- |
| `question` | yes | Full question text as printed. Do not number it ("১." or "Q1") and do not include the options in it. |
| `options` | yes | **Array of exactly 4 non-empty strings**, in the printed order (ক, খ, গ, ঘ). Do not include the option labels ("ক)", "(খ)", "A.") in the text. If the source has 5 options such as "কোনটিই নয়", keep all that are real choices only if you can still map to exactly four; otherwise skip the question. |
| `correctAnswer` | yes | One of `"ক"`, `"খ"`, `"গ"`, `"ঘ"` (the position of the correct option in `options`: first = ক, second = খ, third = গ, fourth = ঘ). |
| `explanation` | yes | A short explanation or the worked solution. Use `""` when you have no real explanation. Never write filler. For maths, show the working. |
| `subject` | yes | Exactly one of: `bangla`, `english`, `math`, `gk_and_ict`, `focus`. Use `gk_and_ict` for general knowledge, current affairs, science, ICT, geography, history, civics. Use `focus` only if the question does not fit the others (e.g. mental ability, analytical). |
| `topic` | yes | Short Bangla topic, e.g. `বাংলা সাহিত্য`, `ব্যাকরণ`, `বাংলাদেশ বিষয়াবলি`, `আন্তর্জাতিক`, `পাটিগণিত`, `Vocabulary`. |
| `subtopic` | no | Finer topic if obvious. |
| `source` | yes | URL (preferred) or document name (e.g. `BPSC 45th BCS question paper, answer key`). If the answer was worked out by you, say so: `"প্রশ্ন: <url>; উত্তর: গাণিতিক সমাধান"`. |

### 4.2 Formatting rules

- All text fields in Bangla Unicode where the source is Bangla; keep English questions in English.
- Keep Bangla and English digits the way the source prints them.
- No HTML, no Markdown, no line numbers, no trailing spaces. Use `\n` only if the question truly has line breaks (e.g. a poem).
- Do not put duplicate questions in the same set. Duplicates (identical `question` text in a set) are skipped on import.
- If a paper has fewer questions than the official count because you had to skip some, that is fine. Report the numbers (section 7).
- The top-level value of each file must be a single object (not an array).

## 5. Existing data (do not duplicate work blindly)

The app already contains three sample papers with these ids. They were seeded with partly unverified answers and will be **removed before the final import**, so you may produce these papers again from scratch and verify them properly:

- `bcs-50` (৫০তম বিসিএস প্রিলিমিনারি, 2026)
- `nsi-ad-2025` (NSI সহকারী পরিচালক ২০২৫)
- `primary-2022-math` (প্রাথমিক সহকারী শিক্ষক ২০২২, ৩য় ধাপ)

## 6. Validate before you hand over

Run this from the project root after each file is written (and fix every error):

```
node scripts/validate-exam-bundles.mjs exam-bundles
```

It checks structure, ids, option counts, answers, subject names, duplicates and set size. `0 errors` is required. Warnings should be explained in your report.

## 7. Report to hand back (also write it to `exam-bundles/REPORT.md`)

For every organisation file, report:

1. The number of papers (sets) and the number of questions per paper.
2. For each paper: the official question count vs the number you included, and **why any were skipped** (no options printed, answer disputed, etc.).
3. **Unresolved values:** any `negativeMark`, `durationMinutes`, `totalMarks` or `year` you could not confirm from an official source, and what you used instead (there should normally be none).
4. Any new `exam` folder you added beyond section 3.
5. Questions whose answer you derived yourself (maths) rather than from a published key.
6. The list of source sites used.

Do not claim a paper is "complete" unless you actually compared the count to the official total.

## 8. Quick checklist per paper

- [ ] Opened the real source; copied wording exactly.
- [ ] Exactly 4 options; `correctAnswer` is ক/খ/গ/ঘ and matches the source's answer.
- [ ] `subject` is one of the five allowed values.
- [ ] `source` filled for every question.
- [ ] `id`s are ASCII slugs and unique across all files.
- [ ] `year`, `durationMinutes`, `totalMarks`, `negativeMark` are from the official circular.
- [ ] `node scripts/validate-exam-bundles.mjs exam-bundles` shows 0 errors.

## 9. After you finish (for the project owner)

1. Run the validator (section 6).
2. Open the app as admin, go to `/questions`, click **পরীক্ষা / প্রশ্ন ইমপোর্ট**, select all files in `exam-bundles/` (multi-select), and click **ইমপোর্ট করুন**. Re-importing a file is safe: duplicate questions are skipped.
3. Check a few folders in the app and spot-check questions against their `source`.
