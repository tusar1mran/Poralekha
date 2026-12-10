// Validates data/bank/* files against the Bank Preparation schema.
// Usage: node scripts/validate-bank.mjs
import fs from "node:fs";
import path from "node:path";

const BANK_DIR = path.join(process.cwd(), "data", "bank");
const MODULES_DIR = path.join(BANK_DIR, "modules");
const OVERVIEW_PATH = path.join(BANK_DIR, "overview.json");
const MODEL_TESTS_PATH = path.join(BANK_DIR, "model-tests.json");

const BLOCK_TYPES = new Set([
  "heading",
  "paragraph",
  "bullets",
  "table",
  "callout",
  "qa",
  "example",
]);
const VARIANTS = new Set(["rule", "shortcut", "highlight", "tip", "mnemonic", "trap"]);
const BANK_SUBJECTS = new Set([
  "banking_economy",
  "bank_math",
  "bank_english",
  "analytical",
  "bank_ict",
  "bank_bangla",
  "written_viva",
]);
const WRITTEN_CATEGORIES = new Set(["focus_en", "focus_bn", "translation", "letter", "viva"]);
const OPTION_KEYS = ["ক", "খ", "গ", "ঘ"];

let errorCount = 0;
const err = (file, msg) => {
  errorCount++;
  console.error(`✗ ${file}: ${msg}`);
};

function checkQuestion(file, q, globalIds, where) {
  const tag = `${where} ${q?.id ?? "(no id)"}`;
  if (!q || typeof q.id !== "string" || !q.id.trim()) {
    return err(file, `${where}: question without id`);
  }
  if (globalIds.has(q.id)) err(file, `${tag}: duplicate global question id`);
  globalIds.add(q.id);

  if (!BANK_SUBJECTS.has(q.subject)) err(file, `${tag}: invalid bank subject '${q.subject}'`);
  if (!q.question || typeof q.question !== "string" || !q.question.trim()) {
    err(file, `${tag}: missing question text`);
  }
  for (const k of OPTION_KEYS) {
    if (!q.options || typeof q.options[k] !== "string" || !q.options[k].trim()) {
      err(file, `${tag}: missing option ${k}`);
    }
  }
  if (q.options) {
    const vals = OPTION_KEYS.map((k) => (q.options[k] ?? "").trim());
    if (new Set(vals).size !== 4) err(file, `${tag}: duplicate option text`);
  }
  if (!OPTION_KEYS.includes(q.correctAnswer)) {
    err(file, `${tag}: invalid correctAnswer '${q.correctAnswer}'`);
  }
  if (typeof q.explanation !== "string" || !q.explanation.trim()) {
    err(file, `${tag}: missing explanation`);
  }
  if (typeof q.examOrg !== "string" || !q.examOrg.trim()) {
    err(file, `${tag}: missing examOrg`);
  }
  if (typeof q.year !== "number" || !Number.isInteger(q.year)) {
    err(file, `${tag}: year must be an integer (0 = practice)`);
  }
}

function checkLectureBlocks(file, notes, moduleSlug) {
  const blockIds = new Set();
  if (!Array.isArray(notes) || notes.length === 0) {
    err(file, `${moduleSlug}: notes must be non-empty array`);
    return;
  }
  for (const b of notes) {
    if (!b.id) err(file, `${moduleSlug}: block without id`);
    else if (blockIds.has(b.id)) err(file, `${moduleSlug}: duplicate block id '${b.id}'`);
    blockIds.add(b.id);

    if (!BLOCK_TYPES.has(b.type)) err(file, `${b.id}: bad block type '${b.type}'`);
    if (b.variant && !VARIANTS.has(b.variant)) err(file, `${b.id}: bad variant '${b.variant}'`);
    if (b.type === "heading" && !b.content) err(file, `${b.id}: heading without content`);
    if (b.type === "paragraph" && !b.content) err(file, `${b.id}: paragraph without content`);
    if (b.type === "bullets" && !(b.items?.length > 0)) err(file, `${b.id}: bullets without items`);
    if (b.type === "table") {
      if (!(b.headers?.length > 0) || !(b.rows?.length > 0)) {
        err(file, `${b.id}: table needs headers and rows`);
      } else {
        b.rows.forEach((r, i) => {
          if (!Array.isArray(r) || r.length !== b.headers.length) {
            err(file, `${b.id}: row ${i} has ${r?.length} cells, expected ${b.headers.length}`);
          }
        });
      }
    }
    if (b.type === "qa" && !(b.pairs?.length > 0 && b.pairs.every((p) => p.q && p.a))) {
      err(file, `${b.id}: qa needs pairs[{q,a}]`);
    }
    if (b.type === "example" && !b.content) {
      err(file, `${b.id}: example needs content`);
    }
    if (b.type === "callout" && !b.content && !(b.items?.length > 0)) {
      err(file, `${b.id}: callout without content or items`);
    }
  }
}

const globalQuestionIds = new Set();

// 1. Validate overview.json
try {
  const overview = JSON.parse(fs.readFileSync(OVERVIEW_PATH, "utf8"));
  if (!overview.title || !overview.subtitle) err("overview.json", "missing title or subtitle");
  if (!Array.isArray(overview.examPatterns) || overview.examPatterns.length < 3) {
    err("overview.json", "expected at least 3 examPatterns");
  }
  if (!Array.isArray(overview.roadmap) || overview.roadmap.length < 3) {
    err("overview.json", "expected at least 3 roadmap phases");
  }
  if (!Array.isArray(overview.glossary) || overview.glossary.length < 40) {
    err("overview.json", `expected at least 40 glossary items, got ${overview.glossary?.length ?? 0}`);
  }
  if (!Array.isArray(overview.checklist) || overview.checklist.length < 10) {
    err("overview.json", "expected at least 10 checklist items");
  }
} catch (e) {
  err("overview.json", `failed to read/parse: ${e.message}`);
}

// 2. Validate modules
let moduleFiles = [];
try {
  moduleFiles = fs
    .readdirSync(MODULES_DIR)
    .filter((f) => /\.json$/i.test(f))
    .sort();
} catch (e) {
  err("modules/", `cannot read modules directory: ${e.message}`);
}

const slugs = new Set();
const orders = new Set();

for (const file of moduleFiles) {
  let mod;
  try {
    mod = JSON.parse(fs.readFileSync(path.join(MODULES_DIR, file), "utf8"));
  } catch (e) {
    err(file, `invalid JSON: ${e.message}`);
    continue;
  }

  if (!mod.slug || typeof mod.slug !== "string") err(file, "missing slug");
  else if (slugs.has(mod.slug)) err(file, `duplicate slug '${mod.slug}'`);
  slugs.add(mod.slug);

  if (typeof mod.order !== "number") err(file, "missing order");
  else if (orders.has(mod.order)) err(file, `duplicate order ${mod.order}`);
  orders.add(mod.order);

  if (!mod.title || !mod.shortTitle || !mod.summary) err(file, "missing title/shortTitle/summary");

  checkLectureBlocks(file, mod.notes, mod.slug);

  if (!Array.isArray(mod.mcqs) || mod.mcqs.length === 0) {
    err(file, "module must have at least 1 MCQ");
  } else {
    for (const q of mod.mcqs) {
      checkQuestion(file, q, globalQuestionIds, mod.slug);
    }
  }

  if (mod.writtenItems) {
    if (!Array.isArray(mod.writtenItems)) {
      err(file, "writtenItems must be an array");
    } else {
      const wIds = new Set();
      for (const w of mod.writtenItems) {
        if (!w.id || wIds.has(w.id)) err(file, `writtenItem invalid/duplicate id '${w.id}'`);
        wIds.add(w.id);
        if (!WRITTEN_CATEGORIES.has(w.category)) err(file, `${w.id}: invalid category '${w.category}'`);
        if (!w.title || !w.prompt || !w.modelAnswer) {
          err(file, `${w.id}: missing title, prompt, or modelAnswer`);
        }
      }
    }
  }
}

// 3. Validate model-tests.json
let testCount = 0;
try {
  const mt = JSON.parse(fs.readFileSync(MODEL_TESTS_PATH, "utf8"));
  if (!Array.isArray(mt.modelTests) || mt.modelTests.length < 2) {
    err("model-tests.json", "expected at least 2 modelTests");
  } else {
    testCount = mt.modelTests.length;
    const testIds = new Set();
    for (const t of mt.modelTests) {
      if (!t.id || testIds.has(t.id)) err("model-tests.json", `duplicate/missing test id '${t.id}'`);
      testIds.add(t.id);
      if (!t.title || typeof t.durationMinutes !== "number" || typeof t.negativeMark !== "number") {
        err("model-tests.json", `${t.id}: missing metadata`);
      }
      if (!Array.isArray(t.questions) || t.questions.length < 20) {
        err("model-tests.json", `${t.id}: expected at least 20 questions`);
      } else {
        for (const q of t.questions) {
          checkQuestion("model-tests.json", q, globalQuestionIds, t.id);
        }
      }
    }
  }
} catch (e) {
  err("model-tests.json", `failed to read/parse: ${e.message}`);
}

if (errorCount === 0) {
  console.log(
    `✓ Bank data valid: overview.json, ${moduleFiles.length} modules, ${testCount} model tests, ${globalQuestionIds.size} total unique MCQs.`
  );
}
process.exit(errorCount === 0 ? 0 : 1);
