package com.poralekha.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class QaPair(
    val q: String = "",
    val a: String = ""
)

@Serializable
data class LectureBlock(
    val id: String = "",
    val type: String = "paragraph", // heading, paragraph, bullets, table, callout, qa, example
    val title: String? = null,
    val content: String? = null,
    val items: List<String> = emptyList(),
    val headers: List<String> = emptyList(),
    val rows: List<List<String>> = emptyList(),
    val variant: String? = null, // rule, shortcut, highlight, tip, mnemonic, trap
    val pairs: List<QaPair> = emptyList(),
    val answer: String? = null
)

@Serializable
data class McqOptions(
    @SerialName("ক") val a: String = "",
    @SerialName("খ") val b: String = "",
    @SerialName("গ") val c: String = "",
    @SerialName("ঘ") val d: String = ""
) {
    fun get(key: String): String = when (key) {
        "ক" -> a
        "খ" -> b
        "গ" -> c
        "ঘ" -> d
        else -> ""
    }

    fun entries(): List<Pair<String, String>> = listOf(
        "ক" to a,
        "খ" to b,
        "গ" to c,
        "ঘ" to d
    )
}

@Serializable
data class MCQQuestion(
    val id: String = "",
    val week: Int = 0,
    val subject: String = "bangla",
    val topic: String = "",
    val question: String = "",
    val options: McqOptions = McqOptions(),
    val correctAnswer: String = "ক",
    val explanation: String = "",
    val examOrg: String = "",
    val examCategory: String = "",
    val year: Int = 0,
    val isModelTest: Boolean = false,
    val subtopic: String? = null,
    val source: String? = null,
    val examSetId: String? = null,
    val moduleSlug: String? = null
)

@Serializable
data class SubjectSection(
    val key: String = "bangla",
    val title: String = "",
    val topic: String = "",
    val summary: String? = null,
    val examTrend: String? = null,
    val notes: List<LectureBlock> = emptyList(),
    val revision: List<String> = emptyList(),
    val references: List<String> = emptyList(),
    val mcqs: List<MCQQuestion> = emptyList()
)

@Serializable
data class ModelTest(
    val title: String = "",
    val totalMarks: Int = 0,
    val durationMinutes: Int = 20,
    val questions: List<MCQQuestion> = emptyList()
)

@Serializable
data class WeekData(
    val week: Int = 1,
    val month: Int = 1,
    val theme: String = "",
    val title: String = "",
    val status: String = "complete",
    val focus: String? = null,
    val sections: List<SubjectSection> = emptyList(),
    val modelTest: ModelTest = ModelTest()
)

@Serializable
data class StudyPlanSubjects(
    val bangla: String = "",
    val english: String = "",
    val math: String = "",
    @SerialName("gk_and_ict") val gkAndIct: String = ""
)

@Serializable
data class StudyPlanWeekItem(
    val week: Int = 1,
    val subjects: StudyPlanSubjects? = null,
    val focus: String? = null
)

@Serializable
data class StudyPlanMonth(
    val month: Int = 1,
    val theme: String = "",
    val weeks: List<StudyPlanWeekItem> = emptyList()
)

@Serializable
data class SubjectMeta(
    val key: String = "",
    val label: String = "",
    val shortLabel: String = "",
    val color: String = "#1d3557"
)

@Serializable
data class TypingTarget(
    @SerialName("bangla_bijoy_wpm") val banglaBijoyWpm: String = "20+",
    @SerialName("english_wpm") val englishWpm: String = "20+"
)

@Serializable
data class DailyMandatoryHabit(
    @SerialName("typing_practice_minutes") val typingPracticeMinutes: Int = 30,
    @SerialName("typing_target") val typingTarget: TypingTarget = TypingTarget(),
    @SerialName("weekly_revision_and_exam_day") val weeklyRevisionAndExamDay: String = "শুক্রবার"
)

@Serializable
data class StudyPlan(
    @SerialName("exam_target") val examTarget: String = "সরকারি চাকরি ও ব্যাংক প্রস্তুতি",
    @SerialName("duration_months") val durationMonths: Int = 6,
    @SerialName("total_weeks") val totalWeeks: Int = 24,
    @SerialName("daily_mandatory_habit") val dailyMandatoryHabit: DailyMandatoryHabit = DailyMandatoryHabit(),
    val subjectMeta: Map<String, SubjectMeta> = emptyMap(),
    val examCategories: List<String> = emptyList(),
    @SerialName("study_plan") val studyPlan: List<StudyPlanMonth> = emptyList()
)

@Serializable
data class AnalysisTopicItem(
    val id: String = "",
    val subject: String = "bangla",
    val title: String = "",
    val priority: String = "important", // must, important, moderate, skip
    val expectedMarks: String = "",
    val frequency: String = "",
    val focusNote: String = "",
    val weekRefs: List<Int> = emptyList()
)

@Serializable
data class AnalysisSubjectMeta(
    val key: String = "",
    val label: String = "",
    val shortLabel: String = "",
    val examMarksHint: String = "",
    val strategyTip: String = ""
)

@Serializable
data class TopicAnalysisData(
    val title: String = "গুরুত্বপূর্ণ টপিক বিশ্লেষণ",
    val subtitle: String = "",
    val subjects: List<AnalysisSubjectMeta> = emptyList(),
    val topics: List<AnalysisTopicItem> = emptyList()
)

@Serializable
data class BankWrittenItem(
    val id: String = "",
    val category: String = "focus_en",
    val title: String = "",
    val prompt: String = "",
    val keyPoints: List<String> = emptyList(),
    val modelAnswer: String = "",
    val tips: String? = null
)

@Serializable
data class BankModule(
    val slug: String = "",
    val order: Int = 0,
    val title: String = "",
    val shortTitle: String = "",
    val subtitle: String = "",
    val examWeight: String = "",
    val iconName: String = "landmark",
    val summary: String = "",
    val examTrend: String? = null,
    val notes: List<LectureBlock> = emptyList(),
    val revision: List<String> = emptyList(),
    val references: List<String> = emptyList(),
    val mcqs: List<MCQQuestion> = emptyList(),
    val writtenItems: List<BankWrittenItem> = emptyList()
)

@Serializable
data class BankExamBreakdown(
    val subject: String = "",
    val marks: String = "",
    val focus: String = ""
)

@Serializable
data class BankPrelimPattern(
    val totalMarks: Int = 100,
    val durationMinutes: Int = 60,
    val negativeMark: Double = 0.25,
    val cutoffHint: String = "",
    val breakdown: List<BankExamBreakdown> = emptyList()
)

@Serializable
data class BankWrittenPart(
    val part: String = "",
    val marks: String = "",
    val details: String = ""
)

@Serializable
data class BankWrittenPattern(
    val totalMarks: Int = 200,
    val durationMinutes: Int = 120,
    val breakdown: List<BankWrittenPart> = emptyList()
)

@Serializable
data class BankVivaPattern(
    val marks: String = "",
    val focus: List<String> = emptyList()
)

@Serializable
data class BankBookRecommendation(
    val subject: String = "",
    val recommendations: String = ""
)

@Serializable
data class BankExamPattern(
    val id: String = "",
    val name: String = "",
    val shortName: String = "",
    val exams: List<String> = emptyList(),
    val prelim: BankPrelimPattern = BankPrelimPattern(),
    val written: BankWrittenPattern = BankWrittenPattern(),
    val viva: BankVivaPattern = BankVivaPattern(),
    val books: List<BankBookRecommendation> = emptyList()
)

@Serializable
data class BankRoadmapPhase(
    val phase: Int = 1,
    val title: String = "",
    val weeks: String = "",
    val goal: String = "",
    val tasks: List<String> = emptyList()
)

@Serializable
data class BankGlossaryItem(
    val term: String = "",
    val fullForm: String = "",
    val category: String = "",
    val explanation: String = ""
)

@Serializable
data class BankChecklistItem(
    val id: String = "",
    val group: String = "focus_writing",
    val label: String = "",
    val detail: String = ""
)

@Serializable
data class BankOverviewData(
    val title: String = "ব্যাংক জব প্রস্তুতি",
    val subtitle: String = "",
    val negativeMarkInfo: String = "",
    val examPatterns: List<BankExamPattern> = emptyList(),
    val roadmap: List<BankRoadmapPhase> = emptyList(),
    val glossary: List<BankGlossaryItem> = emptyList(),
    val checklist: List<BankChecklistItem> = emptyList()
)

@Serializable
data class BankModelTest(
    val id: String = "",
    val title: String = "",
    val examType: String = "",
    val description: String = "",
    val totalMarks: Int = 100,
    val durationMinutes: Int = 60,
    val negativeMark: Double = 0.25,
    val questions: List<MCQQuestion> = emptyList()
)

@Serializable
data class BankModelTestsWrapper(
    val modelTests: List<BankModelTest> = emptyList()
)

@Serializable
data class Exam(
    val id: String = "",
    val name: String = "",
    val shortName: String = "",
    val description: String = "",
    val order: Int = 0,
    val negativeMark: Double = 0.5
)

@Serializable
data class ExamSet(
    val id: String = "",
    val examId: String = "",
    val title: String = "",
    val year: Int? = null,
    val kind: String = "past", // past, model
    val durationMinutes: Int = 60,
    val totalMarks: Int = 100,
    val negativeMark: Double = 0.5,
    val questionCount: Int = 0,
    val order: Int = 0
)

@Serializable
data class ExamSetQuestionsWrapper(
    val questions: List<MCQQuestion> = emptyList()
)

@Serializable
data class ChangelogEntry(
    val id: String = "",
    val date: String = "",
    val type: String = "feature",
    val title: String = "",
    val items: List<String> = emptyList()
)

@Serializable
data class ChangelogWrapper(
    val entries: List<ChangelogEntry> = emptyList()
)

// --- User Progress & Settings ---

@Serializable
data class TopicProgressEntry(
    val completed: Boolean = false,
    val completedAt: String? = null,
    val autoMarked: Boolean = false,
    val manuallyUnmarked: Boolean = false
)

@Serializable
data class WeekProgressEntry(
    val completed: Boolean = false,
    val completedAt: String? = null
)

@Serializable
data class ModelTestAttempt(
    val id: String = "",
    val week: Int = 0,
    val score: Int = 0,
    val total: Int = 0,
    val percentage: Int = 0,
    val takenAt: String = "",
    val wrong: Int = 0,
    val unanswered: Int = 0,
    /** Ids of questions answered wrongly or left blank, so they can be reviewed later. */
    val mistakeIds: List<String> = emptyList()
)

@Serializable
data class BankModelTestAttempt(
    val id: String = "",
    val testId: String = "",
    val title: String = "",
    val correct: Int = 0,
    val wrong: Int = 0,
    val unanswered: Int = 0,
    val negativeMark: Double = 0.25,
    val finalScore: Double = 0.0,
    val total: Int = 0,
    val percentage: Int = 0,
    val takenAt: String = "",
    val mistakeIds: List<String> = emptyList()
)

@Serializable
data class CustomTestSubjectResult(
    val subject: String = "",
    val total: Int = 0,
    val correct: Int = 0,
    val wrong: Int = 0
)

@Serializable
data class CustomTestAttempt(
    val id: String = "",
    val title: String = "",
    val correct: Int = 0,
    val wrong: Int = 0,
    val unanswered: Int = 0,
    val negativeMark: Double = 0.5,
    val finalScore: Double = 0.0,
    val total: Int = 0,
    val percentage: Int = 0,
    val takenAt: String = "",
    val durationSeconds: Int = 0,
    val timeLimitSeconds: Int? = null,
    val breakdown: List<CustomTestSubjectResult> = emptyList(),
    val mistakeIds: List<String> = emptyList()
)

@Serializable
data class TypingLogEntry(
    val date: String = "", // YYYY-MM-DD
    val completed: Boolean = false,
    val banglaWpm: Int? = null,
    val englishWpm: Int? = null
)

@Serializable
data class UserSettings(
    val theme: String = "light", // light, sepia, dark
    val fontSize: String = "md", // sm, md, lg, xl
    val optionColumns: Int = 1, // 1 or 2
    val showAnswersByDefault: Boolean = true,
    val autoMarkAsRead: Boolean = true
)

@Serializable
data class ProgressData(
    val topics: Map<String, TopicProgressEntry> = emptyMap(),
    val weeks: Map<String, WeekProgressEntry> = emptyMap(),
    val bookmarks: List<String> = emptyList(),
    val modelTestAttempts: List<ModelTestAttempt> = emptyList(),
    val typingLogs: List<TypingLogEntry> = emptyList(),
    val settings: UserSettings = UserSettings(),
    val bankModules: Map<String, TopicProgressEntry> = emptyMap(),
    val bankChecklist: Map<String, Boolean> = emptyMap(),
    val bankTestAttempts: List<BankModelTestAttempt> = emptyList(),
    val customTestAttempts: List<CustomTestAttempt> = emptyList(),
    val analysisCompleted: Map<String, Boolean> = emptyMap()
)
