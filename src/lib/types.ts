export type SubjectKey = "bangla" | "english" | "math" | "gk_and_ict" | "focus";

export type BankSubjectKey =
  | "banking_economy"
  | "bank_math"
  | "bank_english"
  | "analytical"
  | "bank_ict"
  | "bank_bangla"
  | "written_viva";

export type AnySubjectKey = SubjectKey | BankSubjectKey;

export type OptionKey = "ক" | "খ" | "গ" | "ঘ";

/**
 * Lecture sheet building blocks (book-style, modelled on job-guide books):
 * - heading:   chapter/sub-topic heading (feeds the in-page table of contents)
 * - paragraph: concept explanation
 * - bullets:   rule list / fact list
 * - table:     comparison chart (ছক)
 * - callout:   boxed note; variant decides colour and label
 * - qa:        "এক নজরে / তথ্যকণিকা" one-line question → answer facts
 * - example:   worked example / solved problem (content = problem, items = steps, answer)
 */
export interface LectureBlock {
  id: string;
  type: "heading" | "paragraph" | "bullets" | "table" | "callout" | "qa" | "example";
  title?: string;
  content?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
  variant?: "rule" | "shortcut" | "highlight" | "tip" | "mnemonic" | "trap";
  /** For type "qa": one-line facts */
  pairs?: { q: string; a: string }[];
  /** For type "example": final answer line */
  answer?: string;
}

export type CalloutVariant = NonNullable<LectureBlock["variant"]>;

export interface MCQQuestion {
  id: string;
  week: number;
  subject: SubjectKey;
  topic: string;
  question: string;
  options: {
    ক: string;
    খ: string;
    গ: string;
    ঘ: string;
  };
  correctAnswer: OptionKey;
  explanation: string;
  examOrg: string;
  examCategory: string;
  year: number;
  isModelTest?: boolean;
  /** Sub-topic inside the section, used to group MCQs the way guide books do */
  subtopic?: string;
  /** Where the question and its exam tag were checked (URL or book name) */
  source?: string;
  /** Set when the question belongs to an exam-wise paper (collection examSetQuestions). */
  examSetId?: string;
}

export interface SubjectSection {
  key: SubjectKey;
  title: string;
  topic: string;
  summary?: string;
  /** How often / how many marks this topic usually gets in exams */
  examTrend?: string;
  notes: LectureBlock[];
  /** Last-minute revision points shown in quick-revision mode */
  revision?: string[];
  /** Reference books / chapters for further reading */
  references?: string[];
  mcqs: MCQQuestion[];
}

export interface ModelTest {
  title: string;
  totalMarks: number;
  durationMinutes: number;
  questions: MCQQuestion[];
}

export interface WeekData {
  week: number;
  month: number;
  theme: string;
  title: string;
  status: "complete" | "draft";
  focus?: string;
  sections: SubjectSection[];
  modelTest: ModelTest;
}

export interface StudyPlanWeekItem {
  week: number;
  subjects?: {
    bangla: string;
    english: string;
    math: string;
    gk_and_ict: string;
  };
  focus?: string;
}

export interface StudyPlanMonth {
  month: number;
  theme: string;
  weeks: StudyPlanWeekItem[];
}

export interface SubjectMeta {
  key: SubjectKey;
  label: string;
  shortLabel: string;
  color: string;
}

export interface StudyPlan {
  exam_target: string;
  duration_months: number;
  total_weeks: number;
  daily_mandatory_habit: {
    typing_practice_minutes: number;
    typing_target: {
      bangla_bijoy_wpm: string;
      english_wpm: string;
    };
    weekly_revision_and_exam_day: string;
  };
  subjectMeta: Record<SubjectKey, SubjectMeta>;
  examCategories: string[];
  study_plan: StudyPlanMonth[];
}

export interface PromptTemplateData {
  lecturePromptTemplate: string;
  jsonImportPromptInstruction: string;
}

export interface TopicProgressEntry {
  completed: boolean;
  completedAt?: string;
  autoMarked?: boolean;
  manuallyUnmarked?: boolean;
}

export interface WeekProgressEntry {
  completed: boolean;
  completedAt?: string;
}

export interface ModelTestAttempt {
  id: string;
  week: number;
  score: number;
  total: number;
  percentage: number;
  takenAt: string;
  answers?: Record<string, OptionKey>;
  /** Wrong answers (answered, not correct). Missing on older attempts. */
  wrong?: number;
  /** Questions left unanswered. Missing on older attempts. */
  unanswered?: number;
  /** Ids of questions answered wrongly or skipped, for the mistake review. */
  mistakeIds?: string[];
}

export interface TypingLogEntry {
  date: string; // YYYY-MM-DD
  completed: boolean;
  banglaWpm?: number;
  englishWpm?: number;
}

export type ThemeMode = "light" | "sepia" | "dark";
export type FontSizeOption = "sm" | "md" | "lg" | "xl";
export type FontFamilyOption =
  | "noto-serif"
  | "tiro-bangla"
  | "noto-sans"
  | "anek-bangla"
  | "system-book";
export type LayoutWidthOption = "book" | "comfortable" | "wide";
export type DashboardLayoutOption = "grid" | "list";
export type OptionColumnsOption = 1 | 2;

export interface UserSettings {
  theme: ThemeMode;
  fontSize: FontSizeOption;
  fontFamily: FontFamilyOption;
  layoutWidth: LayoutWidthOption;
  dashboardLayout: DashboardLayoutOption;
  optionColumns: OptionColumnsOption;
  showAnswersByDefault: boolean;
  autoMarkAsRead: boolean;
}

export interface ProgressData {
  topics: Record<string, TopicProgressEntry>; // key: "{week}:{subjectKey}"
  weeks: Record<string, WeekProgressEntry>; // key: String(week)
  bookmarks: string[];
  modelTestAttempts: ModelTestAttempt[];
  typingLogs: TypingLogEntry[];
  settings: UserSettings;
  bankModules: Record<string, TopicProgressEntry>;
  bankChecklist: Record<string, boolean>;
  bankTestAttempts: BankModelTestAttempt[];
  customTestAttempts: CustomTestAttempt[];
  analysisCompleted: Record<string, boolean>;
}

export type AnalysisSubjectKey = "bangla" | "english" | "math" | "gk";
export type TopicPriority = "must" | "important" | "moderate" | "skip";

export interface AnalysisTopicItem {
  id: string;
  subject: AnalysisSubjectKey;
  title: string;
  priority: TopicPriority;
  expectedMarks: string;
  frequency: string;
  focusNote: string;
  weekRefs?: number[];
}

export interface AnalysisSubjectMeta {
  key: AnalysisSubjectKey;
  label: string;
  shortLabel: string;
  examMarksHint: string;
  strategyTip: string;
}

export interface TopicAnalysisData {
  title: string;
  subtitle: string;
  subjects: AnalysisSubjectMeta[];
  topics: AnalysisTopicItem[];
}

export interface BankMCQQuestion extends Omit<MCQQuestion, "subject"> {
  subject: BankSubjectKey;
  moduleSlug?: string;
}

export interface BankWrittenItem {
  id: string;
  category: "focus_en" | "focus_bn" | "translation" | "letter" | "viva";
  title: string;
  prompt: string;
  keyPoints?: string[];
  modelAnswer: string;
  tips?: string;
}

export interface BankModule {
  slug: string;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  examWeight: string;
  iconName: "map" | "landmark" | "calculator" | "languages" | "brain" | "cpu" | "pen";
  summary: string;
  examTrend?: string;
  notes: LectureBlock[];
  revision?: string[];
  references?: string[];
  mcqs: BankMCQQuestion[];
  writtenItems?: BankWrittenItem[];
}

export interface BankModuleSummary {
  slug: string;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  examWeight: string;
  iconName: BankModule["iconName"];
  summary: string;
  mcqCount: number;
  writtenItemCount: number;
}

export interface BankExamPattern {
  id: string;
  name: string;
  shortName: string;
  exams: string[];
  prelim: {
    totalMarks: number;
    durationMinutes: number;
    negativeMark: number;
    cutoffHint: string;
    breakdown: { subject: string; marks: string; focus: string }[];
  };
  written: {
    totalMarks: number;
    durationMinutes: number;
    breakdown: { part: string; marks: string; details: string }[];
  };
  viva: {
    marks: string;
    focus: string[];
  };
  books: { subject: string; recommendations: string }[];
}

export interface BankRoadmapPhase {
  phase: number;
  title: string;
  weeks: string;
  goal: string;
  tasks: string[];
}

export interface BankGlossaryItem {
  term: string;
  fullForm: string;
  category: string;
  explanation: string;
}

export interface BankChecklistItem {
  id: string;
  group: "focus_writing" | "translation_written" | "viva";
  label: string;
  detail: string;
}

export interface BankOverviewData {
  title: string;
  subtitle: string;
  negativeMarkInfo: string;
  examPatterns: BankExamPattern[];
  roadmap: BankRoadmapPhase[];
  glossary: BankGlossaryItem[];
  checklist: BankChecklistItem[];
}

export interface BankModelTest {
  id: string;
  title: string;
  examType: string;
  description: string;
  totalMarks: number;
  durationMinutes: number;
  negativeMark: number;
  questions: BankMCQQuestion[];
}

export interface BankModelTestAttempt {
  id: string;
  testId: string;
  title: string;
  correct: number;
  wrong: number;
  unanswered: number;
  negativeMark: number;
  finalScore: number;
  total: number;
  percentage: number;
  takenAt: string;
  answers?: Record<string, OptionKey>;
  /** Ids of questions answered wrongly or skipped, for the mistake review. */
  mistakeIds?: string[];
}

export interface CustomTestSubjectResult {
  subject: AnySubjectKey;
  total: number;
  correct: number;
  wrong: number;
}

/** A self-built exam from /exam: any mix of subjects and any number of questions. */
export interface CustomTestAttempt {
  id: string;
  title: string;
  correct: number;
  wrong: number;
  unanswered: number;
  negativeMark: number;
  finalScore: number;
  total: number;
  percentage: number;
  takenAt: string;
  durationSeconds: number;
  /** Time allowed in seconds; null when the exam had no timer. */
  timeLimitSeconds: number | null;
  breakdown: CustomTestSubjectResult[];
  /** Ids of questions answered wrongly or skipped, for the mistake review. */
  mistakeIds?: string[];
}

export interface WeekSummary {
  week: number;
  month: number;
  theme: string;
  title: string;
  status: "complete" | "draft";
  focus?: string;
  sectionCount: number;
  mcqCount: number;
  modelTestCount: number;
  sections: {
    key: SubjectKey;
    title: string;
    topic: string;
    mcqCount: number;
  }[];
}

export interface FilterFacets {
  subjects: { key: SubjectKey; label: string }[];
  topics: { topic: string; subject: SubjectKey }[];
  years: number[];
  examCategories: string[];
  examOrgs: string[];
  weeks: number[];
}

export interface AggregatedQuestionResponse {
  questions: MCQQuestion[];
  total: number;
  facets: FilterFacets;
}

export type ReportReason =
  | "wrong_answer"
  | "wrong_question"
  | "wrong_option"
  | "wrong_explanation"
  | "duplicate"
  | "other";

export type ReportStatus = "open" | "resolved" | "dismissed";

export interface QuestionReport {
  id: string;
  questionId: string;
  week: number;
  moduleSlug: string | null;
  questionText: string;
  reason: ReportReason;
  note: string;
  reporterUid: string;
  reporterName: string;
  status: ReportStatus;
  adminNote?: string;
  /** epoch millis; 0 while the server timestamp is pending */
  createdAt: number;
}

/** An exam family in the exam-wise question bank, e.g. BCS, Primary, NSI. */
export interface Exam {
  id: string;
  name: string;
  shortName: string;
  description: string;
  order: number;
  /** Default marks deducted per wrong answer for tests built from this exam. */
  negativeMark: number;
}

/**
 * One paper of an exam: a past paper for a year ("past") or an authored model test ("model").
 * Its questions live in `examSetQuestions/{id}`; `questionCount` is kept in step by the admin tools.
 */
export interface ExamSet {
  id: string;
  examId: string;
  title: string;
  year: number | null;
  kind: "past" | "model";
  durationMinutes: number;
  totalMarks: number;
  negativeMark: number;
  questionCount: number;
  order: number;
}

export type ChangelogType = "feature" | "questions" | "module" | "improvement" | "fix";

/** One release note shown on Settings > আপডেট. Stored in Firestore doc content/changelog. */
export interface ChangelogEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  type: ChangelogType;
  title: string;
  items: string[];
}
