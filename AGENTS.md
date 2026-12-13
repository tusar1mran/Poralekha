# Poralekha Project Rules

## Exam Question Bank & Bundles (`exam-bundles/`, `src/lib/content-admin.ts`, `scripts/validate-exam-bundles.mjs`)

1. **Exam Paper Titles Must Include Bangla Year:**
   - Every past exam paper (`ExamSet` with `kind: "past"`) MUST have a verified 4-digit `year` AND its `title` string MUST explicitly contain that year in Bangla digits (`toBanglaDigits(year)`, e.g. `৪৫তম বিসিএস প্রিলিমিনারি (২০২৩)`, `প্রাথমিক সহকারী শিক্ষক ২০২৪ (৩য় ধাপ)`).
   - Never rely solely on UI formatting to append the year — the stored `title` in JSON bundles and Firestore must itself contain the Bangla year.
2. **Distinguishing Paper Qualifiers:**
   - Sibling papers of the same organisation and year MUST include their phase, division, level, or set/code in `title` (e.g. `(৩য় ধাপ)`, `(ঢাকা বিভাগ)`, `(কলেজ পর্যায়)`, `(পদ্মা)`, `(কোড ৭২৭৭)`).
   - Paper titles must never end with a truncated/dangling word like `পরীক্ষার`.
3. **Question-Level Year & Org Sync:**
   - Every question in a past paper must carry `year: set.year` (`> 0`) and `examOrg` so `QuestionCard` renders `[প্রতিষ্ঠান - সাল]`. Re-importing a set must also sync `year` on existing questions.
4. **Mandatory Validation:**
   - Always run `node scripts/validate-exam-bundles.mjs exam-bundles` after creating or modifying any bundle. **0 errors** are required before importing or finishing.
   - Never import `_example.json` or any `_*.json` template file into production Firestore.
5. **Bundles Are Not Live Until Re-imported (Stale Firestore):**
   - Editing a bundle file does NOT change the live site. Firestore keeps the old `title`/`year` until the bundle is re-imported via the admin "JSON ইমপোর্ট" modal. After any title/year/id change, re-import every affected bundle.
   - Keep set `id`s stable. Changing an `id` makes the import create a second copy next to the old set; if an id must change, delete the old set in the admin UI after importing.
   - After re-import, verify in the browser (`/questions/exam/<examId>`) that: every past paper title shows its Bangla year and qualifier, there are no duplicate papers, and a sample question shows `[প্রতিষ্ঠান - সাল]`.
   - A past set stored with `year: null`/`0` is a bug: the display helper `examSetDisplayTitle` cannot add the year, so the list shows no year. Fix the data, not just the UI.
6. **Never Skip the Checklist:** before finishing any exam-bundle task confirm (a) validator 0 errors, (b) re-imported to live, (c) browser-verified, (d) changelog entry added (see memory: changelog on every release).
