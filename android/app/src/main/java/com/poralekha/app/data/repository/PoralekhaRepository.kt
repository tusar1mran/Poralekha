package com.poralekha.app.data.repository

import com.poralekha.app.data.remote.FirebaseAuthException

import com.poralekha.app.data.local.BankModuleEntity
import com.poralekha.app.data.local.CachedDocumentEntity
import com.poralekha.app.data.local.ExamEntity
import com.poralekha.app.data.local.ExamSetEntity
import com.poralekha.app.data.local.ExamSetQuestionsEntity
import com.poralekha.app.data.local.PoralekhaDao
import com.poralekha.app.data.local.QuestionIndexEntity
import com.poralekha.app.data.local.SyncMetaEntity
import com.poralekha.app.data.local.WeekEntity
import com.poralekha.app.data.model.BankModelTest
import com.poralekha.app.data.model.BankModelTestAttempt
import com.poralekha.app.data.model.BankModelTestsWrapper
import com.poralekha.app.data.model.BankModule
import com.poralekha.app.data.model.BankOverviewData
import com.poralekha.app.data.model.ChangelogEntry
import com.poralekha.app.data.model.ChangelogWrapper
import com.poralekha.app.data.model.CustomTestAttempt
import com.poralekha.app.data.model.Exam
import com.poralekha.app.data.model.ExamSet
import com.poralekha.app.data.model.ExamSetQuestionsWrapper
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.ModelTestAttempt
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.model.StudyPlan
import com.poralekha.app.data.model.TopicAnalysisData
import com.poralekha.app.data.model.TopicProgressEntry
import com.poralekha.app.data.model.TypingLogEntry
import com.poralekha.app.data.model.UserSettings
import com.poralekha.app.data.model.WeekData
import com.poralekha.app.data.model.WeekProgressEntry
import com.poralekha.app.data.remote.AuthSession
import com.poralekha.app.data.remote.FirebaseAuthClient
import com.poralekha.app.data.remote.FirestoreRestClient
import com.poralekha.app.data.sync.NetworkMonitor
import com.poralekha.app.util.ContentSanitizer
import com.poralekha.app.util.hasMeaningfulProgress
import com.poralekha.app.util.mergeProgressData
import com.poralekha.app.util.nowIsoTimestamp
import com.poralekha.app.util.toEnglishDigits
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

data class SyncState(
    val isSyncing: Boolean = false,
    val message: String = "",
    val progress: Float = 0f,
    val lastError: String? = null
)

data class QuestionPageResult(
    val items: List<MCQQuestion>,
    val totalMatched: Int
)

@OptIn(ExperimentalCoroutinesApi::class)
class PoralekhaRepository(
    private val dao: PoralekhaDao,
    private val remote: FirestoreRestClient,
    private val authClient: FirebaseAuthClient,
    private val networkMonitor: NetworkMonitor
) {
    private val json: Json = remote.json
    private val syncMutex = Mutex()
    private val progressMutex = Mutex()
    private val cloudProgressMutex = Mutex()
    private val indexMutex = Mutex()

    private val _syncState = MutableStateFlow(SyncState())
    val syncState: StateFlow<SyncState> = _syncState.asStateFlow()

    private val _progressSyncStatus = MutableStateFlow("local")
    val progressSyncStatus: StateFlow<String> = _progressSyncStatus.asStateFlow()

    private val _hasUnsyncedLocalProgress = MutableStateFlow(false)
    val hasUnsyncedLocalProgress: StateFlow<Boolean> = _hasUnsyncedLocalProgress.asStateFlow()

    val isOnline: StateFlow<Boolean> = networkMonitor.isOnline

    private val _updateAvailable = MutableStateFlow(false)
    /** True when the cloud has new/changed content that this device has not synced yet. */
    val updateAvailable: StateFlow<Boolean> = _updateAvailable.asStateFlow()

    private suspend fun computeRemoteSignature(): String = coroutineScope {
        listOf("content", "weeks", "bankModules", "exams", "examSets", "examSetQuestions")
            .map { col -> async { "$col=" + remote.getCollectionSignature(col) } }
            .awaitAll()
            .joinToString(";")
    }

    private suspend fun storedRemoteSignature(): String? =
        withContext(Dispatchers.IO) { dao.getDocument(KEY_REMOTE_SIGNATURE)?.json }

    /**
     * Reads the admin-maintained flag document content/contentStatus (one tiny document).
     * Success(null) means the document does not exist yet (older admin app) -> use fingerprints.
     */
    private suspend fun cloudContentVersion(): Result<String?> = runCatching {
        remote.getDocument("content", "contentStatus")
            ?.get("contentVersion")?.jsonPrimitive?.content
    }

    private suspend fun storedContentVersion(): String? =
        withContext(Dispatchers.IO) { dao.getDocument(KEY_CONTENT_VERSION)?.json }

    /** Online-only, lightweight: sets [updateAvailable] if the cloud has content this device lacks. */
    suspend fun checkForUpdates() {
        if (!networkMonitor.checkCurrentConnectivity()) return
        val version = cloudContentVersion()
        val cloudVersion = version.getOrNull()
        if (version.isSuccess && cloudVersion != null) {
            _updateAvailable.value = storedContentVersion() != cloudVersion
            return
        }
        if (version.isFailure) return
        runCatching {
            val current = computeRemoteSignature()
            _updateAvailable.value = storedRemoteSignature() != current
        }
    }

    /**
     * Pull-to-refresh / manual sync: downloads content only when the cloud actually changed,
     * then syncs user progress. Returns false when offline or the sync failed.
     */
    suspend fun refreshFromCloud(): Boolean {
        val ok = syncIfChanged(manual = true)
        if (networkMonitor.checkCurrentConnectivity()) syncCloudProgress()
        return ok
    }

    private fun parseSignature(raw: String?): Map<String, String> =
        raw?.split(';')?.mapNotNull { part ->
            val i = part.indexOf('=')
            if (i > 0) part.substring(0, i) to part.substring(i + 1) else null
        }?.toMap().orEmpty()

    /**
     * The one entry point for content sync (startup, reconnect, background worker, pull-to-refresh).
     * It first asks the cloud for a tiny fingerprint and downloads NOTHING unless the cloud has
     * new/changed/removed documents since the last full sync.
     *
     * @param manual true when the user asked for it (pull-to-refresh / chip): shows feedback.
     */
    suspend fun syncIfChanged(manual: Boolean = false): Boolean {
        if (!networkMonitor.checkCurrentConnectivity()) {
            if (manual) _syncState.value = SyncState(isSyncing = false, message = "অফলাইন — ক্যাশ থেকে পড়া চলছে")
            return false
        }
        val meta = dao.getSyncMeta()
        val hasCache = meta != null && meta.weeksCount > 0
        if (!hasCache) {
            // First run: nothing cached yet, so a real download is needed.
            return syncAllFromCloud(force = false)
        }

        // Fast path: the admin app bumps content/contentStatus on every upload/edit/delete.
        val version = cloudContentVersion()
        val cloudVersion = version.getOrNull()
        if (version.isSuccess && cloudVersion != null) {
            if (storedContentVersion() == cloudVersion) {
                _updateAvailable.value = false
                if (manual) _syncState.value = SyncState(false, "সব কন্টেন্ট আপ-টু-ডেট আছে", 1f)
                ensureQuestionIndexBuilt()
                return true
            }
            // New content exists. Work out whether the big question sets changed too.
            val sig = runCatching { computeRemoteSignature() }.getOrNull()
            val questionsChanged = sig == null || storedRemoteSignature() == null ||
                parseSignature(storedRemoteSignature())["examSetQuestions"] != parseSignature(sig)["examSetQuestions"]
            return syncAllFromCloud(
                force = questionsChanged,
                ignoreThrottle = true,
                recordSignature = true,
                knownSignature = sig,
                knownVersion = cloudVersion
            )
        }

        // Fallback (flag document not created yet): compare collection fingerprints.
        val current = runCatching { computeRemoteSignature() }.getOrNull()
        if (current == null) {
            // Could not ask the cloud. Never download blindly in the background.
            return if (manual) syncAllFromCloud(force = true) else false
        }

        val storedRaw = storedRemoteSignature()
        if (storedRaw == current) {
            _updateAvailable.value = false
            if (manual) _syncState.value = SyncState(false, "সব কন্টেন্ট আপ-টু-ডেট আছে", 1f)
            ensureQuestionIndexBuilt()
            return true
        }

        // Something changed. Re-download the big question sets only if THEY changed.
        val questionsChanged = storedRaw == null ||
            parseSignature(storedRaw)["examSetQuestions"] != parseSignature(current)["examSetQuestions"]
        return syncAllFromCloud(
            force = questionsChanged,
            ignoreThrottle = true,
            recordSignature = true,
            knownSignature = current
        )
    }

    companion object {
        const val KEY_REMOTE_SIGNATURE = "local/remoteSignature"
        const val KEY_CONTENT_VERSION = "local/contentVersion"
        const val DOC_STUDY_PLAN = "content/studyPlan"
        const val DOC_TOPIC_ANALYSIS = "content/topicAnalysis"
        const val DOC_BANK_OVERVIEW = "content/bankOverview"
        const val DOC_BANK_MODEL_TESTS = "content/bankModelTests"
        const val DOC_CHANGELOG = "content/changelog"
        const val DOC_PROGRESS = "local/progress"
        const val DOC_AUTH_SESSION = "local/authSession"

        fun cloudProgressKey(uid: String) = "local/cloudProgress_$uid"
        fun dirtyKey(uid: String) = "local/dirtyProgress_$uid"
        fun importedKey(uid: String) = "local/imported_$uid"
    }

    // --- Observed Offline-First Flows (Single Source of Truth = Room) ---

    val studyPlan: Flow<StudyPlan?> = dao.observeDocument(DOC_STUDY_PLAN)
        .map { entity -> entity?.let { runCatching { json.decodeFromString<StudyPlan>(ContentSanitizer.clean(it.json)) }.getOrNull() } }
        .flowOn(Dispatchers.Default)

    val topicAnalysis: Flow<TopicAnalysisData?> = dao.observeDocument(DOC_TOPIC_ANALYSIS)
        .map { entity -> entity?.let { runCatching { json.decodeFromString<TopicAnalysisData>(ContentSanitizer.clean(it.json)) }.getOrNull() } }
        .flowOn(Dispatchers.Default)

    val bankOverview: Flow<BankOverviewData?> = dao.observeDocument(DOC_BANK_OVERVIEW)
        .map { entity -> entity?.let { runCatching { json.decodeFromString<BankOverviewData>(ContentSanitizer.clean(it.json)) }.getOrNull() } }
        .flowOn(Dispatchers.Default)

    val bankModelTests: Flow<List<BankModelTest>> = dao.observeDocument(DOC_BANK_MODEL_TESTS)
        .map { entity ->
            entity?.let {
                runCatching { json.decodeFromString<BankModelTestsWrapper>(ContentSanitizer.clean(it.json)).modelTests }.getOrNull()
            } ?: emptyList()
        }
        .flowOn(Dispatchers.Default)

    val changelog: Flow<List<ChangelogEntry>> = dao.observeDocument(DOC_CHANGELOG)
        .map { entity ->
            entity?.let {
                runCatching { json.decodeFromString<ChangelogWrapper>(ContentSanitizer.clean(it.json)).entries }.getOrNull()
            } ?: emptyList()
        }
        .flowOn(Dispatchers.Default)

    val weeks: Flow<List<WeekData>> = dao.observeAllWeeks()
        .conflate()
        .map { list ->
            list.mapNotNull { runCatching { json.decodeFromString<WeekData>(ContentSanitizer.clean(it.json)) }.getOrNull() }
        }
        .flowOn(Dispatchers.Default)

    fun observeWeek(weekNumber: Int): Flow<WeekData?> = dao.observeWeek(weekNumber)
        .map { entity -> entity?.let { runCatching { json.decodeFromString<WeekData>(ContentSanitizer.clean(it.json)) }.getOrNull() } }
        .flowOn(Dispatchers.Default)

    val bankModules: Flow<List<BankModule>> = dao.observeBankModules()
        .conflate()
        .map { list ->
            list.mapNotNull { runCatching { json.decodeFromString<BankModule>(ContentSanitizer.clean(it.json)) }.getOrNull() }
        }
        .flowOn(Dispatchers.Default)

    fun observeBankModule(slug: String): Flow<BankModule?> = dao.observeBankModule(slug)
        .map { entity -> entity?.let { runCatching { json.decodeFromString<BankModule>(ContentSanitizer.clean(it.json)) }.getOrNull() } }
        .flowOn(Dispatchers.Default)

    val exams: Flow<List<Exam>> = dao.observeExams()
        .conflate()
        .map { list ->
            list.mapNotNull { runCatching { json.decodeFromString<Exam>(it.json) }.getOrNull() }
        }
        .flowOn(Dispatchers.Default)

    val allExamSets: Flow<List<ExamSet>> = dao.observeAllExamSets()
        .conflate()
        .map { list ->
            list.mapNotNull { runCatching { json.decodeFromString<ExamSet>(it.json) }.getOrNull() }
        }
        .flowOn(Dispatchers.Default)

    fun observeExamSetQuestions(setId: String): Flow<List<MCQQuestion>> =
        dao.observeExamSetQuestions(setId)
            .map { entity ->
                entity?.let {
                    runCatching { json.decodeFromString<ExamSetQuestionsWrapper>(it.json).questions }.getOrNull()
                } ?: emptyList()
            }
            .flowOn(Dispatchers.Default)

    /** All cached questions of the given papers, each tagged with its paper id. Used for the preparation tips. */
    suspend fun loadExamQuestions(setIds: List<String>): List<MCQQuestion> = withContext(Dispatchers.IO) {
        setIds.flatMap { id ->
            val entity = dao.getExamSetQuestions(id) ?: return@flatMap emptyList()
            runCatching { json.decodeFromString<ExamSetQuestionsWrapper>(entity.json).questions }
                .getOrDefault(emptyList())
                .map { it.copy(examSetId = it.examSetId ?: id) }
        }
    }

    val totalQuestionCount: Flow<Int> = dao.observeTotalQuestionCount()

    val authSession: Flow<AuthSession?> = dao.observeDocument(DOC_AUTH_SESSION)
        .map { entity ->
            entity?.let { runCatching { json.decodeFromString<AuthSession>(it.json) }.getOrNull() }
        }
        .flowOn(Dispatchers.Default)

    val syncMeta: Flow<SyncMetaEntity?> = dao.observeSyncMeta()

    val progress: Flow<ProgressData> = authSession.flatMapLatest { session ->
        val key = if (session != null) cloudProgressKey(session.uid) else DOC_PROGRESS
        dao.observeDocument(key).map { entity ->
            entity?.let { runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull() }
                ?: ProgressData()
        }
    }.flowOn(Dispatchers.Default)

    // --- Fast, Low-Memory SQLite Queries for Question Bank & Custom Exam ---

    suspend fun ensureQuestionIndexBuilt() = withContext(Dispatchers.IO) {
        indexMutex.withLock {
            if (dao.countAllIndexedQuestions() > 0) return@withLock

            // Backfill from existing cached weeks, bankModules, bankModelTests, and examSetQuestions one-by-one
            val weeksList = dao.getAllWeeks()
            for (we in weeksList) {
                runCatching {
                    val w = json.decodeFromString<WeekData>(ContentSanitizer.clean(we.json))
                    indexWeekQuestions(w)
                }
            }

            val modsList = dao.getAllBankModules()
            for (me in modsList) {
                runCatching {
                    val m = json.decodeFromString<BankModule>(ContentSanitizer.clean(me.json))
                    indexBankModuleQuestions(m)
                }
            }

            dao.getDocument(DOC_BANK_MODEL_TESTS)?.let { doc ->
                runCatching {
                    val tests = json.decodeFromString<BankModelTestsWrapper>(ContentSanitizer.clean(doc.json)).modelTests
                    indexBankModelTests(tests)
                }
            }

            val setIds = dao.getCachedExamSetIds()
            for (setId in setIds) {
                dao.getExamSetQuestions(setId)?.let { entity ->
                    runCatching {
                        val qs = json.decodeFromString<ExamSetQuestionsWrapper>(entity.json).questions
                        indexExamSetQuestions(setId, qs)
                    }
                }
            }
        }
    }

    private suspend fun indexWeekQuestions(w: WeekData) {
        val rows = ArrayList<QuestionIndexEntity>()
        for (s in w.sections) {
            for (q in s.mcqs) {
                if (q.id.isNotBlank()) rows.add(QuestionIndexEntity.fromMcq(q.copy(week = w.week), "govt"))
            }
        }
        for (q in w.modelTest.questions) {
            if (q.id.isNotBlank()) rows.add(QuestionIndexEntity.fromMcq(q.copy(week = w.week, isModelTest = true), "govt"))
        }
        if (rows.isNotEmpty()) {
            rows.chunked(250).forEach { dao.upsertQuestions(it) }
        }
    }

    private suspend fun indexBankModuleQuestions(m: BankModule) {
        val rows = m.mcqs
            .filter { it.id.isNotBlank() }
            .map { QuestionIndexEntity.fromMcq(it.copy(moduleSlug = it.moduleSlug ?: m.slug), "bank") }
        if (rows.isNotEmpty()) {
            rows.chunked(250).forEach { dao.upsertQuestions(it) }
        }
    }

    private suspend fun indexBankModelTests(tests: List<BankModelTest>) {
        val rows = tests.flatMap { t ->
            t.questions.filter { it.id.isNotBlank() }.map {
                QuestionIndexEntity.fromMcq(it.copy(isModelTest = true), "bank")
            }
        }
        if (rows.isNotEmpty()) {
            rows.chunked(250).forEach { dao.upsertQuestions(it) }
        }
    }

    private suspend fun indexExamSetQuestions(setId: String, qs: List<MCQQuestion>) {
        val rows = qs
            .filter { it.id.isNotBlank() }
            .map { QuestionIndexEntity.fromMcq(it.copy(examSetId = it.examSetId ?: setId), "govt") }
        if (rows.isNotEmpty()) {
            rows.chunked(250).forEach { dao.upsertQuestions(it) }
        }
    }

    suspend fun getAvailableYears(): List<Int> = withContext(Dispatchers.IO) {
        dao.getAvailableYears()
    }

    suspend fun searchQuestions(
        subject: String,
        year: Int,
        query: String,
        bookmarkedOnly: Boolean,
        bookmarkIds: List<String>,
        limit: Int
    ): QuestionPageResult = withContext(Dispatchers.IO) {
        val qTrim = query.trim()
        val qEn = toEnglishDigits(qTrim)

        if (bookmarkedOnly) {
            if (bookmarkIds.isEmpty()) return@withContext QuestionPageResult(emptyList(), 0)
            // SQLite has a 999 bind parameter limit, so cap safely
            val safeIds = bookmarkIds.take(500)
            val rows = dao.queryBookmarkedQuestions(safeIds, subject, year, qTrim, limit)
            QuestionPageResult(rows.map { it.toMcq() }, rows.size)
        } else {
            val total = dao.countMatchingQuestions(subject, year, qTrim, qEn)
            val rows = dao.queryQuestions(subject, year, qTrim, qEn, limit)
            QuestionPageResult(rows.map { it.toMcq() }, total)
        }
    }

    suspend fun getSubjectCounts(
        source: String,
        bookmarkedOnly: Boolean,
        bookmarkIds: List<String>
    ): Map<String, Int> = withContext(Dispatchers.IO) {
        val rows = if (bookmarkedOnly) {
            if (bookmarkIds.isEmpty()) emptyList()
            else dao.getBookmarkedSubjectCounts(source, bookmarkIds.take(500))
        } else {
            dao.getSubjectCounts(source)
        }
        rows.associate { it.subject to it.cnt }
    }

    suspend fun pickCustomExamQuestions(
        source: String,
        countsBySubject: Map<String, Int>,
        bookmarkedOnly: Boolean,
        bookmarkIds: List<String>
    ): List<MCQQuestion> = withContext(Dispatchers.IO) {
        val picked = ArrayList<MCQQuestion>()
        val safeIds = bookmarkIds.take(500)
        for ((subject, count) in countsBySubject) {
            if (count <= 0) continue
            val rows = if (bookmarkedOnly) {
                if (safeIds.isEmpty()) emptyList()
                else dao.getRandomBookmarkedQuestions(source, subject, safeIds, count)
            } else {
                dao.getRandomQuestions(source, subject, count)
            }
            picked.addAll(rows.map { it.toMcq() })
        }
        picked.shuffled()
    }

    // --- Offline-First Sync Engine ---

    /**
     * Downloads content from the cloud. Prefer [syncIfChanged]; this always downloads.
     * @param force also re-download every cached question set.
     * @param ignoreThrottle skip the 30-minute "synced recently" shortcut.
     * @param recordSignature mark this device as matching the cloud afterwards.
     * @param knownSignature cloud fingerprint already fetched by the caller.
     */
    suspend fun syncAllFromCloud(
        force: Boolean = false,
        ignoreThrottle: Boolean = force,
        recordSignature: Boolean = force,
        knownSignature: String? = null,
        knownVersion: String? = null
    ): Boolean {
        if (!networkMonitor.checkCurrentConnectivity()) {
            _syncState.value = SyncState(isSyncing = false, message = "অফলাইন — ক্যাশ থেকে পড়া চলছে")
            return false
        }

        if (!ignoreThrottle) {
            val meta = dao.getSyncMeta()
            val thirtyMinMs = 30L * 60L * 1000L
            if (meta != null && meta.weeksCount > 0 && (System.currentTimeMillis() - meta.lastSyncedAt) < thirtyMinMs) {
                ensureQuestionIndexBuilt()
                return true
            }
        }

        return syncMutex.withLock {
            withContext(Dispatchers.IO) {
                try {
                    val now = System.currentTimeMillis()
                    // Taken before downloading so edits made during the sync show up as "new" next time.
                    val signatureBefore = knownSignature ?: runCatching { computeRemoteSignature() }.getOrNull()
                    val versionBefore = knownVersion ?: cloudContentVersion().getOrNull()
                    _syncState.value = SyncState(true, "স্টাডি প্ল্যান ও কন্টেন্ট সিঙ্ক হচ্ছে...", 0.1f)

                    // 1. Singleton content docs
                    val contentJobs = listOf(
                        "studyPlan" to DOC_STUDY_PLAN,
                        "topicAnalysis" to DOC_TOPIC_ANALYSIS,
                        "bankOverview" to DOC_BANK_OVERVIEW,
                        "bankModelTests" to DOC_BANK_MODEL_TESTS,
                        "changelog" to DOC_CHANGELOG
                    )
                    coroutineScope {
                        contentJobs.map { (docId, cacheKey) ->
                            async {
                                runCatching {
                                    val obj = remote.getDocument("content", docId)
                                    if (obj != null) {
                                        dao.upsertDocument(CachedDocumentEntity(cacheKey, obj.toString(), now))
                                        if (docId == "bankModelTests") {
                                            runCatching {
                                                val wrapper = json.decodeFromJsonElement<BankModelTestsWrapper>(obj)
                                                indexBankModelTests(wrapper.modelTests)
                                            }
                                        }
                                    }
                                }
                            }
                        }.awaitAll()
                    }

                    // 2. Weeks (24 weeks)
                    _syncState.value = SyncState(true, "২৪ সপ্তাহের লেকচার ও প্রশ্ন সিঙ্ক হচ্ছে...", 0.25f)
                    val weekDocs = remote.getCollection("weeks")
                    val weekEntities = ArrayList<WeekEntity>(weekDocs.size)
                    for ((id, obj) in weekDocs) {
                        runCatching {
                            val w = json.decodeFromJsonElement<WeekData>(obj)
                            val wkNum = if (w.week > 0) w.week else id.toIntOrNull() ?: return@runCatching
                            weekEntities.add(WeekEntity(wkNum, json.encodeToString(w), now))
                            indexWeekQuestions(w)
                        }
                    }
                    if (weekEntities.isNotEmpty()) {
                        dao.upsertWeeks(weekEntities)
                    }

                    // 3. Bank modules
                    _syncState.value = SyncState(true, "ব্যাংক মডিউল সিঙ্ক হচ্ছে...", 0.45f)
                    val bankDocs = remote.getCollection("bankModules")
                    val bankEntities = ArrayList<BankModuleEntity>(bankDocs.size)
                    for ((id, obj) in bankDocs) {
                        runCatching {
                            val m = json.decodeFromJsonElement<BankModule>(obj)
                            val slug = m.slug.ifBlank { id }
                            val fixed = m.copy(slug = slug)
                            bankEntities.add(BankModuleEntity(slug, fixed.order, json.encodeToString(fixed), now))
                            indexBankModuleQuestions(fixed)
                        }
                    }
                    if (bankEntities.isNotEmpty()) {
                        dao.upsertBankModules(bankEntities)
                    }

                    // 4. Exams & Exam Sets
                    _syncState.value = SyncState(true, "পরীক্ষাভিত্তিক প্রশ্নব্যাংক সিঙ্ক হচ্ছে...", 0.60f)
                    val examDocs = remote.getCollection("exams")
                    val examEntities = examDocs.mapNotNull { (id, obj) ->
                        runCatching {
                            val e = json.decodeFromJsonElement<Exam>(obj)
                            val eid = e.id.ifBlank { id }
                            ExamEntity(eid, e.order, json.encodeToString(e.copy(id = eid)), now)
                        }.getOrNull()
                    }
                    if (examEntities.isNotEmpty()) {
                        dao.upsertExams(examEntities)
                    }

                    val setDocs = remote.getCollection("examSets")
                    val setEntities = setDocs.mapNotNull { (id, obj) ->
                        runCatching {
                            val s = json.decodeFromJsonElement<ExamSet>(obj)
                            val sid = s.id.ifBlank { id }
                            ExamSetEntity(
                                id = sid,
                                examId = s.examId,
                                kind = s.kind,
                                year = s.year ?: 0,
                                sortOrder = s.order,
                                json = json.encodeToString(s.copy(id = sid)),
                                updatedAt = now
                            )
                        }.getOrNull()
                    }
                    if (setEntities.isNotEmpty()) {
                        dao.upsertExamSets(setEntities)
                    }

                    // 5. Gently cache examSetQuestions in small batches & index directly into SQLite
                    val existingSetIds = if (!force) dao.getCachedExamSetIds().toSet() else emptySet()
                    val setIdsToFetch = setEntities.map { it.id }.filterNot { it in existingSetIds }
                    var doneSets = 0

                    for (batch in setIdsToFetch.chunked(3)) {
                        val frac = 0.65f + (0.33f * (doneSets.toFloat() / setIdsToFetch.size.coerceAtLeast(1)))
                        _syncState.value = SyncState(
                            true,
                            "বিগত বছরের প্রশ্ন অফলাইনে সেভ হচ্ছে (${doneSets}/${setIdsToFetch.size})...",
                            frac
                        )
                        val fetched = coroutineScope {
                            batch.map { setId ->
                                async {
                                    runCatching {
                                        val obj = remote.getDocument("examSetQuestions", setId)
                                        if (obj != null) {
                                            val wrapper = json.decodeFromJsonElement<ExamSetQuestionsWrapper>(obj)
                                            setId to wrapper
                                        } else null
                                    }.getOrNull()
                                }
                            }.awaitAll().filterNotNull()
                        }
                        for ((setId, wrapper) in fetched) {
                            dao.upsertExamSetQuestions(
                                ExamSetQuestionsEntity(setId, json.encodeToString(wrapper), now)
                            )
                            indexExamSetQuestions(setId, wrapper.questions)
                        }
                        doneSets += batch.size
                        delay(120)
                    }

                    val cachedSetCount = dao.countCachedExamSetQuestions()
                    dao.upsertSyncMeta(
                        SyncMetaEntity(
                            id = "main",
                            lastSyncedAt = System.currentTimeMillis(),
                            weeksCount = weekEntities.size,
                            bankModulesCount = bankEntities.size,
                            examsCount = examEntities.size,
                            examSetsCount = setEntities.size,
                            cachedQuestionSetsCount = cachedSetCount
                        )
                    )

                    // A non-forced sync skips already-cached question sets, so only a full sync
                    // (force, or nothing cached yet) proves the device matches the cloud.
                    if (recordSignature || existingSetIds.isEmpty()) {
                        if (signatureBefore != null) {
                            dao.upsertDocument(
                                CachedDocumentEntity(KEY_REMOTE_SIGNATURE, signatureBefore, System.currentTimeMillis())
                            )
                        }
                        if (versionBefore != null) {
                            dao.upsertDocument(
                                CachedDocumentEntity(KEY_CONTENT_VERSION, versionBefore, System.currentTimeMillis())
                            )
                        }
                        if (signatureBefore != null || versionBefore != null) _updateAvailable.value = false
                    }

                    _syncState.value = SyncState(false, "সব ডেটা অফলাইনে সংরক্ষিত হয়েছে", 1f)
                    true
                } catch (e: Exception) {
                    _syncState.value = SyncState(
                        isSyncing = false,
                        message = "সিঙ্ক আংশিক বা ব্যর্থ হয়েছে",
                        lastError = e.localizedMessage ?: "নেটওয়ার্ক সমস্যা"
                    )
                    false
                }
            }
        }
    }

    suspend fun ensureExamSetQuestionsCached(setId: String) {
        if (!networkMonitor.checkCurrentConnectivity()) return
        withContext(Dispatchers.IO) {
            runCatching {
                val obj = remote.getDocument("examSetQuestions", setId)
                if (obj != null) {
                    val wrapper = json.decodeFromJsonElement<ExamSetQuestionsWrapper>(obj)
                    dao.upsertExamSetQuestions(
                        ExamSetQuestionsEntity(
                            setId = setId,
                            json = json.encodeToString(wrapper),
                            updatedAt = System.currentTimeMillis()
                        )
                    )
                    indexExamSetQuestions(setId, wrapper.questions)
                }
            }
        }
    }

    // --- Firebase Auth & Cloud Progress Sync (Web App Compatible) ---

    private suspend fun getStoredSession(): AuthSession? = withContext(Dispatchers.IO) {
        dao.getDocument(DOC_AUTH_SESSION)?.let {
            runCatching { json.decodeFromString<AuthSession>(it.json) }.getOrNull()
        }
    }

    private suspend fun saveSession(session: AuthSession) = withContext(Dispatchers.IO) {
        dao.upsertDocument(
            CachedDocumentEntity(
                key = DOC_AUTH_SESSION,
                json = json.encodeToString(session),
                updatedAt = System.currentTimeMillis()
            )
        )
    }

    private suspend fun ensureFreshSession(): AuthSession? {
        val current = getStoredSession() ?: return null
        if (!current.isExpired() || current.refreshToken.isBlank()) return current
        return runCatching {
            val refreshed = authClient.refreshSession(current)
            saveSession(refreshed)
            refreshed
        }.getOrElse { current }
    }

    private suspend fun upsertUserProfileDoc(session: AuthSession) {
        runCatching {
            val profile = buildJsonObject {
                put("uid", session.uid)
                put("email", session.email)
                if (session.displayName.isNotBlank()) put("displayName", session.displayName)
                if (session.photoUrl.isNotBlank()) put("photoURL", session.photoUrl)
                put("providerId", session.providerId.ifBlank { "password" })
                put("updatedAt", nowIsoTimestamp())
            }
            remote.patchDocumentAtPath("users/${session.uid}", profile, session.idToken)
        }
    }

    private suspend fun checkUnsyncedGuestProgress(uid: String) = withContext(Dispatchers.IO) {
        val alreadyImported = dao.getDocument(importedKey(uid))?.json == "1"
        if (alreadyImported) {
            _hasUnsyncedLocalProgress.value = false
            return@withContext
        }
        val guest = dao.getDocument(DOC_PROGRESS)?.let {
            runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull()
        }
        _hasUnsyncedLocalProgress.value = guest != null && hasMeaningfulProgress(guest)
    }

    suspend fun signInWithEmail(email: String, password: String) {
        val session = authClient.signInWithEmail(email, password)
        saveSession(session)
        upsertUserProfileDoc(session)
        checkUnsyncedGuestProgress(session.uid)
        syncCloudProgress()
    }

    suspend fun signUpWithEmail(name: String, email: String, password: String) {
        val session = authClient.signUpWithEmail(name, email, password)
        saveSession(session)
        upsertUserProfileDoc(session)
        checkUnsyncedGuestProgress(session.uid)
        syncCloudProgress()
    }

    /** Re-reads name/photo/provider from Firebase so the account UI knows how the user signed in. */
    suspend fun refreshAccountProfile() {
        val session = ensureFreshSession() ?: return
        val updated = authClient.fetchAccountProfile(session)
        if (updated != session) saveSession(updated)
    }

    suspend fun updateProfile(name: String, photoUrl: String) {
        val session = ensureFreshSession()
            ?: throw FirebaseAuthException("NO_SESSION", "আগে লগইন করুন।")
        val updated = authClient.updateProfile(session, name, photoUrl)
        saveSession(updated)
        upsertUserProfileDoc(updated)
    }

    suspend fun signInWithGoogle(googleIdToken: String) {
        val session = authClient.signInWithGoogleIdToken(googleIdToken)
        saveSession(session)
        upsertUserProfileDoc(session)
        checkUnsyncedGuestProgress(session.uid)
        syncCloudProgress()
    }

    suspend fun sendPasswordReset(email: String) {
        authClient.sendPasswordReset(email)
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        dao.deleteDocument(DOC_AUTH_SESSION)
        _hasUnsyncedLocalProgress.value = false
        _progressSyncStatus.value = "local"
    }

    suspend fun refreshSessionAndSyncOnStartup() {
        val session = getStoredSession()
        if (session == null) {
            _progressSyncStatus.value = "local"
            _hasUnsyncedLocalProgress.value = false
            return
        }
        checkUnsyncedGuestProgress(session.uid)
        syncCloudProgress()
    }

    suspend fun syncCloudProgress(): Boolean = cloudProgressMutex.withLock {
        val session = ensureFreshSession() ?: run {
            _progressSyncStatus.value = "local"
            return@withLock false
        }
        if (!networkMonitor.checkCurrentConnectivity()) {
            _progressSyncStatus.value = "offline"
            return@withLock false
        }

        return@withLock withContext(Dispatchers.IO) {
            try {
                _progressSyncStatus.value = "saving"
                val docPath = "users/${session.uid}/study/progress"
                val cloudObj = remote.getDocumentAtPath(docPath, session.idToken)
                val cloudProgress = cloudObj?.let {
                    runCatching { json.decodeFromJsonElement<ProgressData>(it) }.getOrNull()
                }
                val localProgress = dao.getDocument(cloudProgressKey(session.uid))?.let {
                    runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull()
                }
                val isDirty = dao.getDocument(dirtyKey(session.uid))?.json == "1"

                when {
                    isDirty && localProgress != null -> {
                        val merged = if (cloudProgress != null) {
                            mergeProgressData(cloudProgress, localProgress)
                        } else {
                            localProgress
                        }
                        saveCloudCache(session.uid, merged)
                        pushProgressToFirestore(session, merged)
                        dao.deleteDocument(dirtyKey(session.uid))
                    }
                    cloudProgress != null -> {
                        saveCloudCache(session.uid, cloudProgress)
                    }
                    localProgress != null -> {
                        pushProgressToFirestore(session, localProgress)
                    }
                }
                _progressSyncStatus.value = "saved"
                true
            } catch (_: Exception) {
                _progressSyncStatus.value = if (networkMonitor.checkCurrentConnectivity()) "error" else "offline"
                false
            }
        }
    }

    suspend fun syncLocalProgressToCloud(): Boolean = cloudProgressMutex.withLock {
        val session = ensureFreshSession() ?: return@withLock false
        return@withLock withContext(Dispatchers.IO) {
            try {
                val guest = dao.getDocument(DOC_PROGRESS)?.let {
                    runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull()
                } ?: ProgressData()
                val currentCloud = dao.getDocument(cloudProgressKey(session.uid))?.let {
                    runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull()
                } ?: ProgressData()

                val merged = mergeProgressData(currentCloud, guest)
                saveCloudCache(session.uid, merged)
                dao.upsertDocument(CachedDocumentEntity(importedKey(session.uid), "1", System.currentTimeMillis()))
                _hasUnsyncedLocalProgress.value = false

                if (networkMonitor.checkCurrentConnectivity()) {
                    _progressSyncStatus.value = "saving"
                    pushProgressToFirestore(session, merged)
                    dao.deleteDocument(dirtyKey(session.uid))
                    _progressSyncStatus.value = "saved"
                } else {
                    dao.upsertDocument(CachedDocumentEntity(dirtyKey(session.uid), "1", System.currentTimeMillis()))
                    _progressSyncStatus.value = "offline"
                }
                true
            } catch (_: Exception) {
                _progressSyncStatus.value = "error"
                false
            }
        }
    }

    suspend fun dismissLocalSyncPrompt() = withContext(Dispatchers.IO) {
        val session = getStoredSession() ?: return@withContext
        dao.upsertDocument(CachedDocumentEntity(importedKey(session.uid), "1", System.currentTimeMillis()))
        _hasUnsyncedLocalProgress.value = false
    }

    private suspend fun saveCloudCache(uid: String, data: ProgressData) {
        dao.upsertDocument(
            CachedDocumentEntity(
                key = cloudProgressKey(uid),
                json = json.encodeToString(data),
                updatedAt = System.currentTimeMillis()
            )
        )
    }

    private suspend fun pushProgressToFirestore(session: AuthSession, data: ProgressData) {
        val jsonObj = json.encodeToJsonElement(ProgressData.serializer(), data).jsonObject
        val withTimestamp = JsonObject(jsonObj + ("updatedAt" to kotlinx.serialization.json.JsonPrimitive(nowIsoTimestamp())))
        remote.patchDocumentAtPath("users/${session.uid}/study/progress", withTimestamp, session.idToken)
    }

    // --- Local & Cloud Progress Mutations (100% offline safe) ---

    private suspend fun updateProgress(transform: (ProgressData) -> ProgressData) {
        var updatedSnapshot: ProgressData? = null
        var activeUid: String? = null

        progressMutex.withLock {
            withContext(Dispatchers.IO) {
                val session = getStoredSession()
                activeUid = session?.uid
                val key = if (session != null) cloudProgressKey(session.uid) else DOC_PROGRESS
                val existing = dao.getDocument(key)?.let {
                    runCatching { json.decodeFromString<ProgressData>(it.json) }.getOrNull()
                } ?: ProgressData()
                val updated = transform(existing)
                updatedSnapshot = updated
                dao.upsertDocument(
                    CachedDocumentEntity(
                        key = key,
                        json = json.encodeToString(updated),
                        updatedAt = System.currentTimeMillis()
                    )
                )
            }
        }

        val uid = activeUid ?: run {
            _progressSyncStatus.value = "local"
            return
        }
        val snapshot = updatedSnapshot ?: return

        withContext(Dispatchers.IO) {
            if (!networkMonitor.checkCurrentConnectivity()) {
                dao.upsertDocument(CachedDocumentEntity(dirtyKey(uid), "1", System.currentTimeMillis()))
                _progressSyncStatus.value = "offline"
                return@withContext
            }
            try {
                _progressSyncStatus.value = "saving"
                val session = ensureFreshSession() ?: return@withContext
                pushProgressToFirestore(session, snapshot)
                dao.deleteDocument(dirtyKey(uid))
                _progressSyncStatus.value = "saved"
            } catch (_: Exception) {
                dao.upsertDocument(CachedDocumentEntity(dirtyKey(uid), "1", System.currentTimeMillis()))
                _progressSyncStatus.value = if (networkMonitor.checkCurrentConnectivity()) "error" else "offline"
            }
        }
    }

    suspend fun setTopicStatus(topicKey: String, completed: Boolean, autoMarked: Boolean = false) {
        updateProgress { p ->
            val entry = TopicProgressEntry(
                completed = completed,
                completedAt = if (completed) nowIsoTimestamp() else null,
                autoMarked = autoMarked,
                manuallyUnmarked = !completed
            )
            p.copy(topics = p.topics + (topicKey to entry))
        }
    }

    suspend fun setWeekStatus(week: Int, completed: Boolean) {
        updateProgress { p ->
            val entry = WeekProgressEntry(
                completed = completed,
                completedAt = if (completed) nowIsoTimestamp() else null
            )
            p.copy(weeks = p.weeks + (week.toString() to entry))
        }
    }

    suspend fun toggleBookmark(questionId: String) {
        updateProgress { p ->
            val next = if (questionId in p.bookmarks) {
                p.bookmarks.filterNot { it == questionId }
            } else {
                p.bookmarks + questionId
            }
            p.copy(bookmarks = next)
        }
    }

    suspend fun logTyping(entry: TypingLogEntry) {
        updateProgress { p ->
            val filtered = p.typingLogs.filterNot { it.date == entry.date }
            p.copy(typingLogs = (listOf(entry) + filtered).take(90))
        }
    }

    suspend fun updateSettings(transform: (UserSettings) -> UserSettings) {
        updateProgress { p -> p.copy(settings = transform(p.settings)) }
    }

    suspend fun setBankModuleStatus(slug: String, completed: Boolean) {
        updateProgress { p ->
            val entry = TopicProgressEntry(
                completed = completed,
                completedAt = if (completed) nowIsoTimestamp() else null
            )
            p.copy(bankModules = p.bankModules + (slug to entry))
        }
    }

    suspend fun toggleBankChecklist(itemId: String, completed: Boolean) {
        updateProgress { p ->
            p.copy(bankChecklist = p.bankChecklist + (itemId to completed))
        }
    }

    suspend fun toggleAnalysisTopic(topicId: String, completed: Boolean) {
        updateProgress { p ->
            p.copy(analysisCompleted = p.analysisCompleted + (topicId to completed))
        }
    }

    suspend fun saveModelTestAttempt(attempt: ModelTestAttempt) {
        updateProgress { p ->
            val next = (listOf(attempt) + p.modelTestAttempts.filterNot { it.id == attempt.id }).take(50)
            p.copy(modelTestAttempts = next)
        }
    }

    suspend fun saveBankTestAttempt(attempt: BankModelTestAttempt) {
        updateProgress { p ->
            val next = (listOf(attempt) + p.bankTestAttempts.filterNot { it.id == attempt.id }).take(50)
            p.copy(bankTestAttempts = next)
        }
    }

    suspend fun saveCustomTestAttempt(attempt: CustomTestAttempt) {
        updateProgress { p ->
            val next = (listOf(attempt) + p.customTestAttempts.filterNot { it.id == attempt.id }).take(50)
            p.copy(customTestAttempts = next)
        }
    }

    /** Cached questions for the given ids (used to review the mistakes of a past test). */
    suspend fun questionsByIds(ids: List<String>): List<MCQQuestion> = withContext(Dispatchers.IO) {
        if (ids.isEmpty()) return@withContext emptyList()
        val byId = ids.distinct().chunked(400)
            .flatMap { chunk -> dao.queryBookmarkedQuestions(chunk, "", 0, "", chunk.size) }
            .associateBy { it.id }
        ids.mapNotNull { byId[it]?.toMcq() }
    }

    /** kind: "week" | "bank" (paper, bank model test, practice) | "custom". */
    suspend fun deleteTestAttempt(kind: String, id: String) {
        updateProgress { p ->
            when (kind) {
                "week" -> p.copy(modelTestAttempts = p.modelTestAttempts.filterNot { it.id == id })
                "bank" -> p.copy(bankTestAttempts = p.bankTestAttempts.filterNot { it.id == id })
                else -> p.copy(customTestAttempts = p.customTestAttempts.filterNot { it.id == id })
            }
        }
    }

    suspend fun clearTestAttempts() {
        updateProgress { p ->
            p.copy(
                modelTestAttempts = emptyList(),
                bankTestAttempts = emptyList(),
                customTestAttempts = emptyList()
            )
        }
    }
}
