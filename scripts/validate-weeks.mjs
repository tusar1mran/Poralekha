// Validates data/weeks/week-XX.json files against the lecture-sheet schema.
// Usage: node scripts/validate-weeks.mjs [weekNumber ...]   (no args = all weeks)
import fs from "node:fs";
import path from "node:path";

const WEEKS_DIR = path.join(process.cwd(), "data", "weeks");
const BLOCK_TYPES = new Set(["heading", "paragraph", "bullets", "table", "callout", "qa", "example"]);
const VARIANTS = new Set(["rule", "shortcut", "highlight", "tip", "mnemonic", "trap"]);
const SUBJECTS = new Set(["bangla", "english", "math", "gk_and_ict", "focus"]);
const OPTION_KEYS = ["ক", "খ", "গ", "ঘ"];

const args = process.argv.slice(2).map(Number).filter(Boolean);
const files = fs
  .readdirSync(WEEKS_DIR)
  .filter((f) => /^week-\d+\.json$/.test(f))
  .filter((f) => args.length === 0 || args.includes(Number(f.match(/\d+/)[0])))
  .sort();

let errorCount = 0;
const err = (file, msg) => {
  errorCount++;
  console.error(`✗ ${file}: ${msg}`);
};

function checkQuestion(file, q, ids, where) {
  const tag = `${where} ${q?.id ?? "(no id)"}`;
  if (!q || typeof q.id !== "string" || !q.id) return err(file, `${where}: question without id`);
  if (ids.has(q.id)) err(file, `${tag}: duplicate id`);
  ids.add(q.id);
  if (!SUBJECTS.has(q.subject)) err(file, `${tag}: bad subject '${q.subject}'`);
  if (!q.question || typeof q.question !== "string") err(file, `${tag}: missing question text`);
  for (const k of OPTION_KEYS) {
    if (!q.options || typeof q.options[k] !== "string" || !q.options[k].trim())
      err(file, `${tag}: missing option ${k}`);
  }
  if (q.options) {
    const vals = OPTION_KEYS.map((k) => (q.options[k] ?? "").trim());
    if (new Set(vals).size !== 4) err(file, `${tag}: duplicate option text`);
  }
  if (!OPTION_KEYS.includes(q.correctAnswer)) err(file, `${tag}: bad correctAnswer '${q.correctAnswer}'`);
  if (typeof q.explanation !== "string" || !q.explanation.trim()) err(file, `${tag}: missing explanation`);
  if (typeof q.examOrg !== "string" || !q.examOrg.trim()) err(file, `${tag}: missing examOrg`);
  if (typeof q.year !== "number" || !Number.isInteger(q.year)) err(file, `${tag}: year must be an integer (0 = practice)`);
  if (q.year > 0 && (q.year < 1980 || q.year > 2026)) err(file, `${tag}: implausible year ${q.year}`);
  // New questions (id contains "-new") with a real exam tag must say where they were verified
  if (q.id.includes("-new") && q.year > 0 && !q.source) err(file, `${tag}: new exam-tagged question needs source`);
}

for (const file of files) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(WEEKS_DIR, file), "utf8"));
  } catch (e) {
    err(file, `invalid JSON: ${e.message}`);
    continue;
  }
  const ids = new Set();
  const blockIds = new Set();
  if (!Array.isArray(data.sections) || data.sections.length === 0) err(file, "no sections");
  for (const s of data.sections ?? []) {
    if (!SUBJECTS.has(s.key)) err(file, `section bad key '${s.key}'`);
    if (s.revision && !Array.isArray(s.revision)) err(file, `${s.key}: revision must be array`);
    if (s.references && !Array.isArray(s.references)) err(file, `${s.key}: references must be array`);
    for (const b of s.notes ?? []) {
      if (!b.id) err(file, `${s.key}: block without id`);
      else if (blockIds.has(b.id)) err(file, `${s.key}: duplicate block id ${b.id}`);
      blockIds.add(b.id);
      if (!BLOCK_TYPES.has(b.type)) err(file, `${b.id}: bad block type '${b.type}'`);
      if (b.variant && !VARIANTS.has(b.variant)) err(file, `${b.id}: bad variant '${b.variant}'`);
      if (b.type === "heading" && !b.content) err(file, `${b.id}: heading without content`);
      if (b.type === "bullets" && !(b.items?.length > 0)) err(file, `${b.id}: bullets without items`);
      if (b.type === "table") {
        if (!(b.headers?.length > 0) || !(b.rows?.length > 0)) err(file, `${b.id}: table needs headers and rows`);
        else
          b.rows.forEach((r, i) => {
            if (r.length !== b.headers.length) err(file, `${b.id}: row ${i} has ${r.length} cells, expected ${b.headers.length}`);
          });
      }
      if (b.type === "qa" && !(b.pairs?.length > 0 && b.pairs.every((p) => p.q && p.a)))
        err(file, `${b.id}: qa needs pairs[{q,a}]`);
      if (b.type === "example" && !b.content) err(file, `${b.id}: example needs content (the problem)`);
      if (b.type === "callout" && !b.content && !b.items) err(file, `${b.id}: callout without content`);
    }
    for (const q of s.mcqs ?? []) checkQuestion(file, q, ids, s.key);
  }
  if (!data.modelTest || !Array.isArray(data.modelTest.questions)) err(file, "missing modelTest.questions");
  for (const q of data.modelTest?.questions ?? []) checkQuestion(file, q, ids, "modelTest");
}

if (errorCount === 0) console.log(`✓ ${files.length} week file(s) valid`);
process.exit(errorCount === 0 ? 0 : 1);
