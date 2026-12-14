import type { ExamSet, MCQQuestion } from "./types";

/**
 * Study guidance for the "প্রস্তুতি" pages.
 * The numbers (share of each subject, repeated topics, repeated questions, recent trend) are computed from the
 * past-paper questions that are loaded on the page, so they stay current when papers are added in Firestore.
 * The advice text below is general study technique, not a claim about any official syllabus.
 */

/** How to study a topic. Keyed by the topic names used in the question bank. */
export const TOPIC_TIPS: Record<string, string> = {
  "বাংলা ব্যাকরণ":
    "বানান, সন্ধি, সমাস, প্রত্যয়-উপসর্গ, বাক্যশুদ্ধি ও এক কথায় প্রকাশ আলাদা তালিকা করে পড়ুন। নিয়ম মুখস্থ না করে প্রতিটি নিয়মের ৪-৫টি উদাহরণ মুখস্থ রাখুন। অনুশীলনে যে শব্দ ও নিয়মে ভুল হয় সেগুলোর একটি আলাদা খাতা রাখুন।",
  "বাংলা সাহিত্য":
    "যুগ অনুযায়ী (প্রাচীন, মধ্য, আধুনিক) সাহিত্যিক, তাঁদের উপাধি, ছদ্মনাম, প্রথম গ্রন্থ ও রচনার সাল ছক করে পড়ুন। প্রশ্নব্যাংকের বেশির ভাগ সাহিত্যের প্রশ্ন লেখক, কবি বা গ্রন্থ সম্পর্কিত, তাই লেখক-গ্রন্থ-ধরন জোড়া আকারে মনে রাখুন।",
  "বাংলা সাহিত্য ও ব্যাকরণ":
    "সাহিত্য অংশ লেখক-গ্রন্থ জোড়া করে, ব্যাকরণ অংশ নিয়ম ও উদাহরণ সহ পড়ুন। প্রতিদিন ১০টি করে বিগত বছরের প্রশ্ন সমাধান করুন।",
  Grammar:
    "Tense, Preposition, Article, Right form of verb, Narration ও Voice আগে শেষ করুন। প্রতিটি নিয়ম শেখার পরপরই ১০-১৫টি প্রশ্ন সমাধান করুন। প্রশ্নের ধরন চিনতে পারা নিয়ম জানার মতোই গুরুত্বপূর্ণ।",
  "English Grammar":
    "Tense, Preposition, Article, Right form of verb, Narration ও Voice আগে শেষ করুন। প্রতিটি নিয়ম শেখার পরপরই ১০-১৫টি প্রশ্ন সমাধান করুন।",
  "Grammar & Vocabulary":
    "ব্যাকরণের মূল নিয়মগুলো আগে শেষ করুন, তারপর প্রতিদিন ১০টি করে নতুন শব্দ শিখুন।",
  Vocabulary:
    "Synonym-Antonym, Idioms-Phrases ও One-word substitution তালিকা করে পড়ুন। প্রতিদিন ১০-১৫টি শব্দ বাক্যে ব্যবহার করে শিখুন। বিগত বছরে আসা শব্দ আবার আসার সম্ভাবনা বেশি, তাই আগে সেগুলো শিখুন।",
  "English Literature":
    "লেখক-গ্রন্থ-যুগ ও বিখ্যাত কাব্যাংশের উক্তি জোড়া করে মুখস্থ করুন। ইংরেজি সাহিত্যের যুগবিভাগ (Elizabethan, Victorian ইত্যাদি) ছক করে নিন।",
  "বাংলাদেশ বিষয়াবলি":
    "মুক্তিযুদ্ধ, সংবিধান, ভাষা আন্দোলন, ২০২৪ এর গণঅভ্যুত্থান, ভূগোল, অর্থনীতি ও জাতীয় প্রতিষ্ঠান আলাদা অধ্যায় করে পড়ুন। সংবিধানের অনুচ্ছেদ ও সংশোধনী, তারিখ ও সংখ্যাভিত্তিক তথ্য ছক বানিয়ে মুখস্থ করুন। সাম্প্রতিক ঘটনা মাসভিত্তিক নোটে রাখুন।",
  "আন্তর্জাতিক বিষয়াবলি":
    "জাতিসংঘ ও তার সংস্থা, আঞ্চলিক জোট (SAARC, BIMSTEC, ASEAN ইত্যাদি), বিভিন্ন দেশের রাজধানী-মুদ্রা, চলমান সংঘাত ও সম্মেলন পড়ুন। গত ১২ মাসের আন্তর্জাতিক ঘটনা ও সম্মেলন আলাদা করে দেখুন।",
  "সাধারণ জ্ঞান":
    "ইতিহাস, ভূগোল, বিখ্যাত ব্যক্তি, পুরস্কার ও সাম্প্রতিক ঘটনা বিষয়ভিত্তিক তালিকা করে পড়ুন। একই তথ্য অন্য বিষয়ে আবার আসে, তাই বিগত প্রশ্ন সমাধান করে ঘনঘন আসা তথ্য চিহ্নিত করুন।",
  "সাধারণ জ্ঞান ও বিজ্ঞান":
    "দৈনন্দিন বিজ্ঞান, আবিষ্কার ও আবিষ্কারক এবং সাধারণ জ্ঞান আলাদা অংশে পড়ুন। সংজ্ঞা ও একক ছক করে মুখস্থ করুন।",
  "সাধারণ বিজ্ঞান":
    "পদার্থ, রসায়ন, জীববিজ্ঞান ও দৈনন্দিন বিজ্ঞান থেকে আসে। সংজ্ঞা, একক, আবিষ্কার, রোগ-ভিটামিন-খনিজের তালিকা ও রাসায়নিক নাম আগে শেষ করুন। নবম-দশম শ্রেণির বইয়ের মূল অধ্যায় একবার পড়ে নিন।",
  "কম্পিউটার ও তথ্যপ্রযুক্তি":
    "কম্পিউটারের প্রজন্ম, হার্ডওয়্যার-সফটওয়্যার, সংখ্যা পদ্ধতি (বাইনারি, অক্টাল, হেক্সাডেসিমাল), ইন্টারনেট, নেটওয়ার্ক ও MS Office শর্টকাট পড়ুন। সংখ্যা রূপান্তরের অংক নিজে হাতে অনুশীলন করুন।",
  "ভূগোল ও পরিবেশ":
    "বাংলাদেশের নদী, বন্দর, জলবায়ু, দুর্যোগ ও জলবায়ু পরিবর্তন সম্মেলন ছক করে পড়ুন। মানচিত্র দেখে মনে রাখুন।",
  "নৈতিকতা ও সুশাসন":
    "সুশাসনের উপাদান, দুর্নীতি দমন কমিশন, তথ্য অধিকার আইন, ই-গভর্নেন্স ও জাতীয় শুদ্ধাচার কৌশল সংজ্ঞাসহ পড়ুন।",
  পাটিগণিত:
    "শতকরা, লাভ-ক্ষতি, অনুপাত-সমানুপাত, গড়, সময়-কাজ, সুদকষা ও ল.সা.গু-গ.সা.গু আগে শেষ করুন। প্রতিটি অধ্যায়ের ২-৩টি শর্টকাট সূত্র শিখে প্রতিদিন ২০টি অংক টাইম ধরে করুন।",
  জ্যামিতি:
    "ত্রিভুজ, বৃত্ত, চতুর্ভুজের ক্ষেত্রফল-পরিসীমা ও কোণের মৌলিক সূত্র একটি পাতায় লিখে রাখুন। চিত্র এঁকে সমাধান করার অভ্যাস করুন।",
  বীজগণিত:
    "সূচক, লগারিদম, উৎপাদক, সমীকরণ ও অভেদ (a+b)² জাতীয় সূত্র মুখস্থ করুন। উত্তর option থেকে মান বসিয়ে যাচাই করার কৌশলও শিখুন।",
  গণিত:
    "পাটিগণিত আগে, তারপর বীজগণিত ও জ্যামিতি পড়ুন। প্রতিটি অধ্যায়ের সূত্র একটি পাতায় লিখে রাখুন এবং সময় ধরে অংক করুন।",
  "মানসিক দক্ষতা":
    "দিক নির্ণয়, সংখ্যা ধারা, কোডিং-ডিকোডিং, রক্তের সম্পর্ক ও যুক্তি (সিলোজিজম) অনুশীলন করুন। প্রতিটি প্রশ্নে সময় ৪৫ সেকেন্ডের বেশি দেবেন না। কঠিন হলে পরে ফিরে আসার জন্য চিহ্ন দিয়ে এগিয়ে যান।",
};

/** Fallback advice for a whole subject when a topic has no specific tip. */
export const SUBJECT_TIPS: Record<string, string> = {
  bangla: "বাংলা ব্যাকরণ ও সাহিত্য দুটি আলাদা অংশ। ব্যাকরণে নিয়ম ও উদাহরণ, সাহিত্যে লেখক-গ্রন্থ-যুগ ছক করে পড়ুন।",
  english: "প্রতিদিন ১০টি করে Grammar প্রশ্ন ও ১০টি Vocabulary শব্দ শিখুন। ভুল উত্তরগুলো আলাদা খাতায় তুলে রাখুন।",
  math: "সূত্র একটি পাতায় লিখে রাখুন। প্রতিদিন সময় ধরে ২০টি অংক করুন এবং শর্টকাট পদ্ধতি শিখুন।",
  gk_and_ict: "বিগত প্রশ্ন সমাধান করে ঘনঘন আসা তথ্য চিহ্নিত করুন। সাম্প্রতিক ঘটনা মাসভিত্তিক নোটে রাখুন।",
  focus: "যুক্তি ও ধারার প্রশ্নে সময় বেঁধে অনুশীলন করুন। কঠিন প্রশ্ন পরে করার জন্য রেখে এগিয়ে যান।",
};

export interface TopicStat {
  topic: string;
  count: number;
  /** Share of this subject's questions, 0-100. */
  share: number;
}

export interface SubjectStat {
  subject: string;
  count: number;
  /** Share of all questions, 0-100. */
  share: number;
  topics: TopicStat[];
}

export interface TrendStat {
  topic: string;
  recentShare: number;
  overallShare: number;
}

export interface PrepareInsights {
  total: number;
  papers: number;
  avgPerPaper: number;
  subjects: SubjectStat[];
  /** Questions whose text appears in two or more different papers. */
  repeatedQuestions: number;
  repeatedShare: number;
  repeatedTopics: { topic: string; count: number }[];
  /** Topics that take a bigger share of recent papers than of all papers. */
  trend: TrendStat[];
  recentYears: number[];
}

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);

export function computeInsights(questions: MCQQuestion[], sets: ExamSet[]): PrepareInsights {
  const total = questions.length;
  const past = sets.filter((s) => s.kind === "past");

  const bySubject = new Map<string, MCQQuestion[]>();
  for (const q of questions) {
    const list = bySubject.get(q.subject) ?? [];
    list.push(q);
    bySubject.set(q.subject, list);
  }
  const subjects: SubjectStat[] = [...bySubject.entries()]
    .map(([subject, list]) => {
      const tc = new Map<string, number>();
      for (const q of list) tc.set(q.topic || "অন্যান্য", (tc.get(q.topic || "অন্যান্য") ?? 0) + 1);
      const topics = [...tc.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([topic, count]) => ({ topic, count, share: pct(count, list.length) }));
      return { subject, count: list.length, share: pct(list.length, total), topics };
    })
    .sort((a, b) => b.count - a.count);

  // Repeated questions: same text in two or more different papers.
  const seen = new Map<string, { sets: Set<string>; topic: string; n: number }>();
  for (const q of questions) {
    const key = normalise(q.question);
    if (key.length < 12) continue;
    const e = seen.get(key) ?? { sets: new Set<string>(), topic: q.topic || "অন্যান্য", n: 0 };
    e.sets.add(q.examSetId ?? "");
    e.n += 1;
    seen.set(key, e);
  }
  let repeatedQuestions = 0;
  let repeatedInstances = 0;
  const rt = new Map<string, number>();
  for (const e of seen.values()) {
    if (e.sets.size >= 2) {
      repeatedQuestions += 1;
      repeatedInstances += e.n;
      rt.set(e.topic, (rt.get(e.topic) ?? 0) + 1);
    }
  }
  const repeatedTopics = [...rt.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([topic, count]) => ({ topic, count }));

  // Recent trend: last three distinct years against everything.
  const years = [...new Set(questions.map((q) => Number(q.year)).filter(Boolean))].sort((a, b) => b - a);
  const recentYears = years.slice(0, 3);
  const recent = questions.filter((q) => recentYears.includes(Number(q.year)));
  const trend: TrendStat[] = [];
  if (recent.length >= 100 && total >= recent.length * 2) {
    const all = new Map<string, number>();
    const rec = new Map<string, number>();
    for (const q of questions) all.set(q.topic || "অন্যান্য", (all.get(q.topic || "অন্যান্য") ?? 0) + 1);
    for (const q of recent) rec.set(q.topic || "অন্যান্য", (rec.get(q.topic || "অন্যান্য") ?? 0) + 1);
    for (const [topic, n] of rec) {
      const recentShare = pct(n, recent.length);
      const overallShare = pct(all.get(topic) ?? 0, total);
      if (recentShare - overallShare >= 3 && n >= 15) trend.push({ topic, recentShare, overallShare });
    }
    trend.sort((a, b) => b.recentShare - b.overallShare - (a.recentShare - a.overallShare));
  }

  return {
    total,
    papers: past.length,
    avgPerPaper: past.length ? Math.round(total / past.length) : 0,
    subjects,
    repeatedQuestions,
    repeatedShare: pct(repeatedInstances, total),
    repeatedTopics,
    trend: trend.slice(0, 3),
    recentYears,
  };
}

/** Expected marks for one question when guessing among `remaining` options. */
export function expectedMarks(remaining: number, negativeMark: number): number {
  return 1 / remaining - ((remaining - 1) / remaining) * negativeMark;
}
