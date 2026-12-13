// Validates exam-wise question bundles before they are imported into Firestore.
// Usage: node scripts/validate-exam-bundles.mjs [directory]   (default: exam-bundles)
// The rules mirror the importer in src/lib/content-admin.ts and README-EXAM-QUESTIONS.md.
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.cwd(), process.argv[2] || "exam-bundles");
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ANSWERS = new Set(["ক", "খ", "গ", "ঘ"]);
const SUBJECTS = new Set(["bangla", "english", "math", "gk_and_ict", "focus"]);
const MAX_QUESTIONS_PER_SET = 300;
const WARN_BYTES = 700_000;
const MAX_BYTES = 900_000; // Firestore documents are limited to 1 MiB
const THIS_YEAR = new Date().getFullYear();

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const isStr = (v) => typeof v === "string" && v.trim().length > 0;
const isInt = (v) => Number.isInteger(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
const toBn = (n) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);

if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
  console.error(`Directory not found: ${dir}`);
  process.exit(2);
}

const files = fs
  .readdirSync(dir)
  .filter((f) => f.toLowerCase().endsWith(".json") && !f.startsWith("_"))
  .sort();

if (files.length === 0) {
  console.error(`No bundle files (*.json, not starting with "_") in ${dir}`);
  process.exit(2);
}

const seenSetIds = new Map();
const seenExamIds = new Map();
let setCount = 0;
let questionCount = 0;

for (const file of files) {
  const where = file;
  let bundle;
  try {
    bundle = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8").replace(/^﻿/, ""));
  } catch (e) {
    err(where, `invalid JSON (${e.message})`);
    continue;
  }
  if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) {
    err(where, "top level must be a single object { exam, sets }");
    continue;
  }

  // ---- exam
  const exam = bundle.exam;
  if (!exam || typeof exam !== "object") {
    err(where, 'missing "exam" object');
    continue;
  }
  if (!isStr(exam.id) || !SLUG.test(exam.id)) err(where, `exam.id must be a lowercase ASCII slug (got ${JSON.stringify(exam.id)})`);
  else {
    if (file !== `${exam.id}.json`) err(where, `file name must be "${exam.id}.json" to match exam.id`);
    if (seenExamIds.has(exam.id)) err(where, `exam.id "${exam.id}" is also used in ${seenExamIds.get(exam.id)}`);
    seenExamIds.set(exam.id, file);
  }
  for (const k of ["name", "shortName", "description"]) {
    if (!isStr(exam[k])) err(where, `exam.${k} is required (non-empty string)`);
  }
  if (!isInt(exam.order)) err(where, "exam.order must be an integer");
  if (!isNum(exam.negativeMark) || exam.negativeMark < 0 || exam.negativeMark > 5) {
    err(where, "exam.negativeMark must be a number between 0 and 5");
  }

  // ---- sets
  if (!Array.isArray(bundle.sets) || bundle.sets.length === 0) {
    err(where, '"sets" must be a non-empty array');
    continue;
  }
  const seenTitlesInExam = new Set();
  bundle.sets.forEach((set, si) => {
    const sw = `${file} > sets[${si}]${isStr(set?.id) ? ` (${set.id})` : ""}`;
    if (!set || typeof set !== "object") return err(sw, "must be an object");
    setCount += 1;

    if (!isStr(set.id) || !SLUG.test(set.id)) err(sw, "id must be a lowercase ASCII slug");
    else {
      if (isStr(exam.id) && !set.id.startsWith(`${exam.id}-`)) err(sw, `id must start with "${exam.id}-"`);
      if (seenSetIds.has(set.id)) err(sw, `id also used in ${seenSetIds.get(set.id)}`);
      seenSetIds.set(set.id, sw);
    }
    if (!isStr(set.title)) err(sw, "title is required");
    if (!isInt(set.year) || set.year < 1980 || set.year > THIS_YEAR + 1) err(sw, `year must be a 4-digit integer (got ${JSON.stringify(set.year)})`);
    else if (isStr(set.title)) {
      const bnYear = toBn(set.year);
      if (!set.title.includes(bnYear)) {
        err(sw, `title "${set.title}" must include the Bangla exam year ${bnYear}`);
      }
      if (/\sপরীক্ষার$/.test(set.title.trim())) {
        warn(sw, `title "${set.title}" ends with dangling "পরীক্ষার"`);
      }
      const normTitle = set.title.trim();
      if (seenTitlesInExam.has(normTitle)) {
        warn(sw, `duplicate set title "${normTitle}" in ${file}; add phase/division/set qualifier`);
      }
      seenTitlesInExam.add(normTitle);
    }
    if (set.kind !== "past") err(sw, 'kind must be "past"');
    if (!isInt(set.durationMinutes) || set.durationMinutes <= 0) err(sw, "durationMinutes must be a positive integer");
    if (!isInt(set.totalMarks) || set.totalMarks <= 0) err(sw, "totalMarks must be a positive integer");
    if (!isNum(set.negativeMark) || set.negativeMark < 0 || set.negativeMark > 5) err(sw, "negativeMark must be a number between 0 and 5");

    if (!Array.isArray(set.questions) || set.questions.length === 0) {
      err(sw, "questions must be a non-empty array");
      return;
    }
    if (set.questions.length > MAX_QUESTIONS_PER_SET) err(sw, `more than ${MAX_QUESTIONS_PER_SET} questions; split the paper`);
    if (isInt(set.totalMarks) && set.questions.length > set.totalMarks) {
      warn(sw, `${set.questions.length} questions but totalMarks is ${set.totalMarks}`);
    }

    const bytes = Buffer.byteLength(JSON.stringify(set.questions), "utf8");
    if (bytes > MAX_BYTES) err(sw, `questions are ${bytes} bytes; Firestore's limit is about 1 MiB per document`);
    else if (bytes > WARN_BYTES) warn(sw, `questions are ${bytes} bytes (close to the 1 MiB limit)`);

    const seenText = new Set();
    set.questions.forEach((q, qi) => {
      const qw = `${sw} > q${qi + 1}`;
      questionCount += 1;
      if (!q || typeof q !== "object") return err(qw, "must be an object");

      if (!isStr(q.question)) err(qw, "question is required");
      else {
        const text = q.question.trim();
        if (seenText.has(text)) err(qw, "duplicate question text in this set");
        seenText.add(text);
        if (/^\s*[\(\[]?(?:\d+|[০-৯]+)[.)\]]\s/.test(text)) warn(qw, "question text starts with a number label; remove it");
      }

      if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => !isStr(o))) {
        err(qw, "options must be an array of exactly 4 non-empty strings");
      } else {
        const trimmed = q.options.map((o) => o.trim());
        if (new Set(trimmed).size !== 4) warn(qw, "two options have identical text");
        trimmed.forEach((o) => {
          if (/^[\(\[]?(?:[কখগঘ]|[A-Da-d])[\)\].:]\s*\S/.test(o)) warn(qw, `option "${o.slice(0, 20)}" seems to include its label; remove ক)/(খ)/A. prefixes`);
        });
      }

      if (!ANSWERS.has(q.correctAnswer)) err(qw, `correctAnswer must be one of ক, খ, গ, ঘ (got ${JSON.stringify(q.correctAnswer)})`);
      if (typeof q.explanation !== "string") err(qw, 'explanation must be a string (use "" when none)');
      if (!SUBJECTS.has(q.subject)) err(qw, `subject must be one of ${[...SUBJECTS].join(", ")} (got ${JSON.stringify(q.subject)})`);
      if (!isStr(q.topic)) err(qw, "topic is required");
      if (!isStr(q.source)) err(qw, "source is required (URL or document name)");
      else if (/^(n\/?a|unknown|none|-)$/i.test(q.source.trim())) err(qw, "source must say where the question was verified");
    });
  });
}

console.log(`\nFiles: ${files.length}   Exams: ${seenExamIds.size}   Sets: ${setCount}   Questions: ${questionCount}`);
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  warnings.slice(0, 200).forEach((w) => console.log("  - " + w));
  if (warnings.length > 200) console.log(`  ... ${warnings.length - 200} more`);
}
if (errors.length) {
  console.log(`\nErrors (${errors.length}):`);
  errors.slice(0, 200).forEach((e) => console.log("  - " + e));
  if (errors.length > 200) console.log(`  ... ${errors.length - 200} more`);
  console.log("\nFAILED");
  process.exit(1);
}
console.log("\n0 errors. OK to import.");
