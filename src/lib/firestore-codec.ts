/**
 * Firestore does not allow arrays directly inside arrays (e.g. table `rows: string[][]`)
 * and rejects `undefined`. These helpers make the app's JSON documents safe to store and
 * restore them to their original shape when read.
 */
const NESTED = "__arr";

export function encodeForFirestore<T>(value: T): unknown {
  return encode(value, false);
}

function encode(value: unknown, insideArray: boolean): unknown {
  if (Array.isArray(value)) {
    const items = value.map((item) => encode(item, true));
    return insideArray ? { [NESTED]: items } : items;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = encode(v, false);
    }
    return out;
  }
  return value;
}

export function decodeFromFirestore<T>(value: unknown): T {
  return decode(value) as T;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length === 1 && keys[0] === NESTED && Array.isArray(obj[NESTED])) {
      return (obj[NESTED] as unknown[]).map(decode);
    }
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = decode(obj[k]);
    return out;
  }
  return value;
}

export const COLLECTIONS = {
  weeks: "weeks",
  bankModules: "bankModules",
  content: "content",
  reports: "questionReports",
  exams: "exams",
  examSets: "examSets",
  examSetQuestions: "examSetQuestions",
  admins: "admins",
} as const;

export const CONTENT_DOCS = {
  studyPlan: "studyPlan",
  promptTemplate: "promptTemplate",
  topicAnalysis: "topicAnalysis",
  bankOverview: "bankOverview",
  bankModelTests: "bankModelTests",
} as const;
