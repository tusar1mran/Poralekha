package com.poralekha.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.BankModelTest
import com.poralekha.app.data.model.BankModelTestAttempt
import com.poralekha.app.data.model.BankModule
import com.poralekha.app.data.model.BankOverviewData
import com.poralekha.app.data.model.Exam
import com.poralekha.app.data.model.ExamSet
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.data.repository.SyncState
import com.poralekha.app.ui.components.CardListSkeleton
import com.poralekha.app.ui.components.EmptyCacheState
import com.poralekha.app.ui.components.LectureBlockView
import com.poralekha.app.ui.components.ExamLeaveDialog
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.QuestionJumpDialog
import com.poralekha.app.ui.components.PillBadge
import com.poralekha.app.ui.components.QuestionCard
import com.poralekha.app.ui.components.QuestionListSkeleton
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.examSetDisplayTitle
import com.poralekha.app.util.formatClock
import com.poralekha.app.util.formatScore
import com.poralekha.app.util.nowIsoTimestamp
import com.poralekha.app.util.toBanglaDigits
import com.poralekha.app.util.PrepareInsights
import com.poralekha.app.util.computeInsights
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.launch

@Composable
fun PrepareHubScreen(
    exams: List<Exam>,
    examSets: List<ExamSet>,
    isOnline: Boolean,
    syncState: SyncState,
    onOpenBank: () -> Unit,
    onOpenExam: (String) -> Unit,
    onSyncNow: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    var settled by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(1800)
        settled = true
    }

    if (exams.isEmpty()) {
        if (!settled || syncState.isSyncing || (isOnline && syncState.lastError == null)) {
            CardListSkeleton()
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                EmptyCacheState(
                    title = "পরীক্ষার তালিকা পাওয়া যায়নি",
                    subtitle = "ইন্টারনেট চালু করে সিঙ্ক করলে সব পরীক্ষা অফলাইনে সংরক্ষিত হবে।",
                    isOnline = isOnline,
                    isSyncing = syncState.isSyncing,
                    onSyncNow = onSyncNow
                )
            }
        }
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            PaperCard(padding = 16.dp) {
                Text(
                    text = "পরীক্ষাভিত্তিক প্রস্তুতি",
                    color = c.textPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "যে পরীক্ষার জন্য প্রস্তুতি নিচ্ছেন সেটি বেছে নিন। বিগত বছরের প্রশ্ন, মডিউল ও মডেল টেস্ট অফলাইনেই পড়তে পারবেন।",
                    color = c.textSecondary,
                    fontSize = 13.sp,
                    lineHeight = 20.sp
                )
            }
        }

        items(exams, key = { it.id }) { exam ->
            val mine = examSets.filter { it.examId == exam.id }
            val qCount = mine.sumOf { it.questionCount }

            PaperCard(
                padding = 14.dp,
                onClick = { if (exam.id == "bank") onOpenBank() else onOpenExam(exam.id) }
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(exam.name, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.5.sp)
                        if (exam.id == "bank") {
                            Text(
                                text = "মডিউল, নোট, লিখিত, ভাইভা ও মডেল টেস্টসহ বিস্তারিত প্রস্তুতি",
                                color = c.accentText,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(top = 2.dp)
                            )
                        } else if (exam.description.isNotBlank()) {
                            Text(
                                text = exam.description,
                                color = c.textSecondary,
                                fontSize = 12.sp,
                                maxLines = 2,
                                modifier = Modifier.padding(top = 2.dp)
                            )
                        }
                        Text(
                            text = "${toBanglaDigits(mine.size)}টি প্রশ্নপত্র • ${toBanglaDigits(qCount)}টি প্রশ্ন",
                            color = c.textMuted,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                    }
                    Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = c.textMuted)
                }
            }
        }
    }
}

@Composable
fun ExamDetailScreen(
    exam: Exam?,
    sets: List<ExamSet>,
    repository: PoralekhaRepository,
    showTips: Boolean,
    onOpenSet: (String) -> Unit,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val pastSets = remember(sets) { sets.filter { it.kind == "past" } }
    // Tips are computed from the past-paper questions cached on the device (প্রস্তুতি only).
    val pastIds = remember(pastSets) { pastSets.map { it.id } }
    val insights by produceState<PrepareInsights?>(initialValue = null, pastIds, showTips) {
        value = if (!showTips) null else withContext(Dispatchers.Default) {
            computeInsights(repository.loadExamQuestions(pastIds), pastSets)
        }
    }
    val modelSets = remember(sets) { sets.filter { it.kind != "past" } }

    Column(modifier = Modifier.fillMaxSize().background(c.bgPage)) {
        Surface(color = c.bgSurface, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "ফিরে যান", tint = c.textPrimary)
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = exam?.name ?: "পরীক্ষার প্রশ্নপত্র",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "${toBanglaDigits(sets.size)}টি সেট • নেগেটিভ মার্ক: ${formatScore(exam?.negativeMark ?: 0.5)}",
                        color = c.textMuted,
                        fontSize = 11.5.sp
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            insights?.takeIf { it.total > 0 }?.let { ins ->
                item(key = "prepare-tips") {
                    PrepareTipsCard(examName = exam?.name ?: "", negativeMark = exam?.negativeMark ?: 0.5, insights = ins)
                }
            }
            if (pastSets.isNotEmpty()) {
                item {
                    Text(
                        text = "বিগত বছরের প্রশ্নপত্র (${toBanglaDigits(pastSets.size)}টি)",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.5.sp
                    )
                }
                items(pastSets, key = { it.id }) { set ->
                    ExamSetRow(set = set, onClick = { onOpenSet(set.id) })
                }
            }

            if (modelSets.isNotEmpty()) {
                item {
                    Text(
                        text = "মডেল টেস্ট (${toBanglaDigits(modelSets.size)}টি)",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.5.sp,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                }
                items(modelSets, key = { it.id }) { set ->
                    ExamSetRow(set = set, onClick = { onOpenSet(set.id) })
                }
            }
        }
    }
}

@Composable
private fun ExamSetRow(set: ExamSet, onClick: () -> Unit) {
    val c = LocalPoralekhaColors.current
    PaperCard(padding = 14.dp, onClick = onClick) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = examSetDisplayTitle(set),
                    color = c.textPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.5.sp
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    text = "${toBanglaDigits(set.questionCount)}টি প্রশ্ন • ${toBanglaDigits(set.durationMinutes)} মিনিট • নেগেটিভ ${formatScore(set.negativeMark)}",
                    color = c.textMuted,
                    fontSize = 12.sp
                )
            }
            Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = c.textMuted)
        }
    }
}

@Composable
fun ExamSetScreen(
    setId: String,
    examSet: ExamSet?,
    questions: List<MCQQuestion>,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onOpenResults: () -> Unit,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    // A timed paper is running: leaving the screen or the exam tab needs a confirmation.
    var examRunning by remember(setId) { mutableStateOf(false) }
    var pendingLeave by remember { mutableStateOf<(() -> Unit)?>(null) }
    fun guarded(action: () -> Unit) { if (examRunning) pendingLeave = action else action() }
    BackHandler(enabled = examRunning) { pendingLeave = onBack }
    ExamLeaveDialog(pending = pendingLeave, onDismiss = { pendingLeave = null })
    var practiceSaved by remember(setId) { mutableStateOf(false) }
    // read (answers shown) | practice (answers hidden) | exam (timed test)
    var mode by remember(progress.settings.showAnswersByDefault) {
        mutableStateOf(if (progress.settings.showAnswersByDefault) "read" else "practice")
    }
    val guideMode = mode == "read"

    // Practice mode: option picked per question id, used for the live correct/wrong tally.
    val practiceAnswers = remember(setId) { mutableStateMapOf<String, String>() }
    var summaryVisible by remember { mutableStateOf(true) }

    var fetching by remember(setId) { mutableStateOf(questions.isEmpty()) }

    LaunchedEffect(setId) {
        if (questions.isEmpty()) {
            fetching = true
            repository.ensureExamSetQuestionsCached(setId)
            delay(400)
        }
        fetching = false
    }

    Column(modifier = Modifier.fillMaxSize().background(c.bgPage)) {
        Surface(color = c.bgSurface, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                IconButton(onClick = { guarded(onBack) }) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "ফিরে যান", tint = c.textPrimary)
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = examSet?.let { examSetDisplayTitle(it) } ?: "প্রশ্নপত্র",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${toBanglaDigits(questions.size)}টি প্রশ্ন",
                        color = c.textMuted,
                        fontSize = 11.5.sp
                    )
                }
            }
        }

        // Read / Practice / Exam switcher (same three tabs as the web exam set page)
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            FilterChip(
                selected = mode == "read",
                onClick = { guarded { mode = "read" } },
                label = { Text("পড়ুন (উত্তরসহ)", fontSize = 12.sp) }
            )
            FilterChip(
                selected = mode == "practice",
                onClick = { guarded { mode = "practice" } },
                label = { Text("প্র্যাকটিস", fontSize = 12.sp) }
            )
            FilterChip(
                selected = mode == "exam",
                onClick = { mode = "exam" },
                label = { Text("পরীক্ষা দিন", fontSize = 12.sp) }
            )
            if (mode == "practice") {
                // Collapse / expand the correct-wrong summary bar
                IconButton(
                    onClick = { summaryVisible = !summaryVisible },
                    modifier = Modifier.size(40.dp).align(Alignment.CenterVertically)
                ) {
                    Icon(
                        imageVector = if (summaryVisible) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore,
                        contentDescription = if (summaryVisible) "সারাংশ লুকান" else "সারাংশ দেখান",
                        tint = c.textSecondary
                    )
                }
            }
        }

        if (questions.isEmpty()) {
            if (fetching) {
                QuestionListSkeleton()
            } else {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("এই প্রশ্নপত্রের প্রশ্ন এখনো ক্যাশে নেই। অনলাইনে এসে সিঙ্ক করুন।", color = c.textMuted)
                }
            }
            return
        }

        if (mode == "practice" && summaryVisible) {
            PracticeSummaryBar(
                total = questions.size,
                answered = questions.count { practiceAnswers.containsKey(it.id) },
                correct = questions.count { practiceAnswers[it.id] == it.correctAnswer },
                saved = practiceSaved,
                onSave = {
                    val answeredQs = questions.count { practiceAnswers.containsKey(it.id) }
                    val correctQs = questions.count { practiceAnswers[it.id] == it.correctAnswer }
                    val wrongQs = answeredQs - correctQs
                    val mistakes = questions.filter { practiceAnswers[it.id] != null && practiceAnswers[it.id] != it.correctAnswer }.map { it.id }
                    val label = examSet?.let { examSetDisplayTitle(it) } ?: "প্রশ্নপত্র"
                    practiceSaved = true
                    scope.launch {
                        repository.saveBankTestAttempt(
                            BankModelTestAttempt(
                                id = "practice-${System.currentTimeMillis()}",
                                testId = setId,
                                title = label,
                                correct = correctQs,
                                wrong = wrongQs,
                                unanswered = questions.size - answeredQs,
                                negativeMark = 0.0,
                                finalScore = correctQs.toDouble(),
                                total = questions.size,
                                percentage = if (questions.isNotEmpty()) correctQs * 100 / questions.size else 0,
                                takenAt = nowIsoTimestamp(),
                                mistakeIds = mistakes
                            )
                        )
                    }
                },
                onReset = { practiceAnswers.clear(); practiceSaved = false }
            )
        }

        if (mode != "exam") {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                itemsIndexed(
                    items = questions,
                    key = { idx, q -> "${mode}_${q.id}_$idx" },
                    contentType = { _, _ -> "question_card" }
                ) { idx, q ->
                    QuestionCard(
                        question = q,
                        indexNumber = idx + 1,
                        guideMode = guideMode,
                        optionColumns = progress.settings.optionColumns,
                        isBookmarked = q.id in progress.bookmarks,
                        onToggleBookmark = { scope.launch { repository.toggleBookmark(q.id) } },
                        selectedOptionState = if (mode == "practice") practiceAnswers[q.id] else null,
                        onOptionSelected = if (mode == "practice") { key -> practiceAnswers[q.id] = key } else null
                    )
                }
            }
        } else {
            TimedPaperRunner(
                title = examSet?.let { examSetDisplayTitle(it) } ?: "মডেল টেস্ট",
                questions = questions,
                durationMinutes = examSet?.durationMinutes?.coerceAtLeast(5) ?: 60,
                negativeMark = examSet?.negativeMark ?: 0.5,
                progress = progress,
                repository = repository,
                onRunningChange = { examRunning = it },
                onOpenResults = onOpenResults
            )
        }
    }
}

/** Live tally for practice mode: how many answered, how many right and how many wrong. */
@Composable
private fun PracticeSummaryBar(
    total: Int,
    answered: Int,
    correct: Int,
    saved: Boolean,
    onSave: () -> Unit,
    onReset: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val wrong = answered - correct
    Surface(color = c.accentSoft, border = BorderStroke(1.dp, c.borderSubtle)) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "উত্তর দিয়েছেন: ${toBanglaDigits(answered)}/${toBanglaDigits(total)}",
                    color = c.textPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Text(
                        text = "সঠিক: ${toBanglaDigits(correct)}",
                        color = c.answerText,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                    Text(
                        text = "ভুল: ${toBanglaDigits(wrong)}",
                        color = c.highlightText,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                }
            }
            if (answered > 0) {
                TextButton(onClick = onSave, enabled = !saved) {
                    Text(if (saved) "সংরক্ষিত" else "ফলাফল সংরক্ষণ", fontSize = 12.sp)
                }
                TextButton(onClick = onReset) { Text("রিসেট", fontSize = 12.sp) }
            }
        }
    }
}

@Composable
private fun TimedPaperRunner(
    title: String,
    questions: List<MCQQuestion>,
    durationMinutes: Int,
    negativeMark: Double,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onRunningChange: (Boolean) -> Unit,
    onOpenResults: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var showJump by remember(title) { mutableStateOf(false) }
    var remaining by remember(title) { mutableIntStateOf(durationMinutes * 60) }
    var submitted by remember(title) { mutableStateOf(false) }
    val answers = remember(title) { mutableStateMapOf<String, String>() }
    var confirmSubmit by remember(title) { mutableStateOf(false) }
    val listState = rememberLazyListState()
    // Jump to the result card when the paper is submitted (it is the first list item).
    LaunchedEffect(submitted) { if (submitted) listState.scrollToItem(0) }
    LaunchedEffect(submitted) { onRunningChange(!submitted) }
    DisposableEffect(Unit) { onDispose { onRunningChange(false) } }

    fun finish() {
        if (submitted) return
        submitted = true
        val correct = questions.count { answers[it.id] == it.correctAnswer }
        val wrong = questions.count { answers[it.id] != null && answers[it.id] != it.correctAnswer }
        val unanswered = questions.size - correct - wrong
        val finalScore = (correct - wrong * negativeMark).coerceAtLeast(0.0)
        val pct = if (questions.isNotEmpty()) ((finalScore / questions.size) * 100).toInt() else 0
        scope.launch {
            repository.saveBankTestAttempt(
                BankModelTestAttempt(
                    id = "set-${System.currentTimeMillis()}",
                    testId = title,
                    title = title,
                    correct = correct,
                    wrong = wrong,
                    unanswered = unanswered,
                    negativeMark = negativeMark,
                    finalScore = finalScore,
                    total = questions.size,
                    percentage = pct,
                    takenAt = nowIsoTimestamp(),
                    mistakeIds = questions.filter { answers[it.id] != it.correctAnswer }.map { it.id }
                )
            )
        }
    }

    LaunchedEffect(submitted) {
        while (!submitted && remaining > 0) {
            delay(1000)
            remaining--
            if (remaining <= 0) finish()
        }
    }

    if (confirmSubmit) {
        val unanswered = questions.size - answers.size
        AlertDialog(
            onDismissRequest = { confirmSubmit = false },
            title = { Text("পরীক্ষা জমা দেবেন?") },
            text = {
                Text(
                    if (unanswered > 0) {
                        "${toBanglaDigits(unanswered)}টি প্রশ্নের উত্তর দেওয়া হয়নি। জমা দিলে আর বদলানো যাবে না।"
                    } else {
                        "সব প্রশ্নের উত্তর দেওয়া হয়েছে। জমা দিলে আর বদলানো যাবে না।"
                    }
                )
            },
            confirmButton = {
                TextButton(onClick = { confirmSubmit = false; finish() }) { Text("জমা দিন") }
            },
            dismissButton = {
                TextButton(onClick = { confirmSubmit = false }) { Text("ফিরে যান") }
            }
        )
    }

    if (showJump) {
        QuestionJumpDialog(
            total = questions.size,
            isAnswered = { answers.containsKey(questions[it].id) },
            onJump = { idx -> scope.launch { listState.animateScrollToItem(idx) } },
            onDismiss = { showJump = false }
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Surface(color = c.accentSoft, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Timer, contentDescription = null, tint = c.accentText, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (submitted) "\u09B8\u09AE\u09BE\u09AA\u09CD\u09A4" else formatClock(remaining), color = if (!submitted && remaining <= 300) c.highlightText else c.accentText, fontWeight = FontWeight.Bold)
                }
                Text("উত্তর: ${toBanglaDigits(answers.size)}/${toBanglaDigits(questions.size)}", color = c.textSecondary, fontSize = 13.sp)
                if (!submitted) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { showJump = true }, modifier = Modifier.size(36.dp)) {
                            Icon(Icons.Outlined.GridView, contentDescription = "প্রশ্ন তালিকা", tint = c.accentText)
                        }
                        Button(onClick = { confirmSubmit = true }, colors = ButtonDefaults.buttonColors(containerColor = c.accent)) {
                            Text("সাবমিট", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (submitted) {
                val correct = questions.count { answers[it.id] == it.correctAnswer }
                val wrong = questions.count { answers[it.id] != null && answers[it.id] != it.correctAnswer }
                val finalScore = (correct - wrong * negativeMark).coerceAtLeast(0.0)
                item {
                    PaperCard(padding = 16.dp, backgroundColor = c.answerBg, borderColor = c.answerBorder) {
                        Text("ফলাফল", color = c.answerText, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "চূড়ান্ত স্কোর: ${formatScore(finalScore)} / ${toBanglaDigits(questions.size)}",
                            color = c.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp
                        )
                        Text(
                            text = "সঠিক: ${toBanglaDigits(correct)} • ভুল: ${toBanglaDigits(wrong)} • বাদ: ${toBanglaDigits(questions.size - correct - wrong)}",
                            color = c.textSecondary,
                            fontSize = 13.sp
                        )
                        TextButton(onClick = onOpenResults) { Text("সব ফলাফল দেখুন", fontSize = 12.5.sp) }
                    }
                }
            }

            itemsIndexed(questions, key = { idx, q -> "${q.id}_$idx" }) { idx, q ->
                if (submitted) {
                    QuestionCard(
                        question = q,
                        indexNumber = idx + 1,
                        guideMode = true,
                        optionColumns = progress.settings.optionColumns,
                        isBookmarked = q.id in progress.bookmarks,
                        onToggleBookmark = { scope.launch { repository.toggleBookmark(q.id) } }
                    )
                } else {
                    PaperCard(padding = 14.dp) {
                        Text("${toBanglaDigits(idx + 1)}. ${q.question}", color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        Spacer(Modifier.height(8.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            q.options.entries().forEach { (key, text) ->
                                val picked = answers[q.id] == key
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (picked) c.accentSoft else c.bgSurfaceAlt,
                                    border = BorderStroke(if (picked) 1.5.dp else 1.dp, if (picked) c.accent else c.borderSubtle),
                                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable { answers[q.id] = key }
                                ) {
                                    Text("($key) $text", color = if (picked) c.accentText else c.textPrimary, fontSize = 14.sp, modifier = Modifier.padding(10.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun BankHubScreen(
    overview: BankOverviewData?,
    modules: List<BankModule>,
    modelTests: List<BankModelTest>,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onOpenModule: (String) -> Unit,
    onOpenResults: () -> Unit,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var testRunning by remember { mutableStateOf(false) }
    var pendingLeave by remember { mutableStateOf<(() -> Unit)?>(null) }
    var tab by remember { mutableIntStateOf(0) }
    var glossaryQuery by remember { mutableStateOf("") }
    var activeModelTest by remember { mutableStateOf<BankModelTest?>(null) }

    fun closeTestOrLeave() { if (activeModelTest != null) activeModelTest = null else onBack() }
    BackHandler(enabled = activeModelTest != null) {
        if (testRunning) pendingLeave = { activeModelTest = null } else activeModelTest = null
    }
    ExamLeaveDialog(pending = pendingLeave, onDismiss = { pendingLeave = null })

    Column(modifier = Modifier.fillMaxSize().background(c.bgPage)) {
        Surface(color = c.bgSurface, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                IconButton(onClick = {
                    if (testRunning && activeModelTest != null) pendingLeave = { closeTestOrLeave() } else closeTestOrLeave()
                }) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "ফিরে যান", tint = c.textPrimary)
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = activeModelTest?.title ?: overview?.title ?: "ব্যাংক জব প্রস্তুতি",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.5.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (activeModelTest == null && !overview?.subtitle.isNullOrBlank()) {
                        Text(overview!!.subtitle, color = c.textMuted, fontSize = 11.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }

        if (activeModelTest != null) {
            val t = activeModelTest!!
            TimedPaperRunner(
                title = t.title,
                questions = t.questions,
                durationMinutes = t.durationMinutes,
                negativeMark = t.negativeMark,
                progress = progress,
                repository = repository,
                onRunningChange = { testRunning = it },
                onOpenResults = onOpenResults
            )
            return
        }

        val tabs = listOf("মডিউল", "মডেল টেস্ট", "পরিভাষা", "চেকলিস্ট", "রোডম্যাপ")
        ScrollableTabRow(selectedTabIndex = tab, containerColor = c.bgSurface, contentColor = c.accentText, edgePadding = 12.dp) {
            tabs.forEachIndexed { idx, label ->
                Tab(selected = tab == idx, onClick = { tab = idx }, text = { Text(label, fontSize = 13.sp) })
            }
        }

        when (tab) {
            0 -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(modules, key = { it.slug }) { mod ->
                    val done = progress.bankModules[mod.slug]?.completed == true
                    PaperCard(
                        padding = 14.dp,
                        backgroundColor = if (done) c.answerBg else c.bgSurface,
                        onClick = { onOpenModule(mod.slug) }
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            Icon(
                                imageVector = if (done) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonUnchecked,
                                contentDescription = null,
                                tint = if (done) c.answerBorder else c.textMuted,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(mod.title, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                if (mod.subtitle.isNotBlank()) {
                                    Text(mod.subtitle, color = c.textSecondary, fontSize = 12.5.sp, maxLines = 2)
                                }
                                Text(
                                    text = "${toBanglaDigits(mod.mcqs.size)}টি MCQ • ${toBanglaDigits(mod.writtenItems.size)}টি লিখিত",
                                    color = c.textMuted,
                                    fontSize = 11.5.sp,
                                    modifier = Modifier.padding(top = 3.dp)
                                )
                            }
                            Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = c.textMuted)
                        }
                    }
                }
            }

            1 -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(modelTests, key = { it.id }) { test ->
                    PaperCard(padding = 14.dp, onClick = { activeModelTest = test }) {
                        PillBadge(text = test.examType.ifBlank { "ব্যাংক মডেল টেস্ট" })
                        Spacer(Modifier.height(6.dp))
                        Text(test.title, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.5.sp)
                        if (test.description.isNotBlank()) {
                            Text(test.description, color = c.textSecondary, fontSize = 12.5.sp, modifier = Modifier.padding(top = 2.dp))
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "${toBanglaDigits(test.questions.size)}টি প্রশ্ন • ${toBanglaDigits(test.durationMinutes)} মিনিট • নেগেটিভ ${formatScore(test.negativeMark)}",
                            color = c.accentText,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            2 -> {
                val glossary = overview?.glossary ?: emptyList()
                val filtered = glossary.filter {
                    glossaryQuery.isBlank() ||
                        it.term.contains(glossaryQuery, ignoreCase = true) ||
                        it.fullForm.contains(glossaryQuery, ignoreCase = true) ||
                        it.explanation.contains(glossaryQuery, ignoreCase = true)
                }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item {
                        OutlinedTextField(
                            value = glossaryQuery,
                            onValueChange = { glossaryQuery = it },
                            placeholder = { Text("ব্যাংকিং পরিভাষা খুঁজুন (যেমন: CRR, SLR, Repo)...") },
                            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    items(filtered) { item ->
                        PaperCard(padding = 12.dp) {
                            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Text(item.term, color = c.accentText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                if (item.category.isNotBlank()) PillBadge(text = item.category)
                            }
                            if (item.fullForm.isNotBlank()) {
                                Text(item.fullForm, color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(item.explanation, color = c.textSecondary, fontSize = 13.sp, lineHeight = 20.sp)
                        }
                    }
                }
            }

            3 -> {
                val checklist = overview?.checklist ?: emptyList()
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(checklist, key = { it.id }) { item ->
                        val checked = progress.bankChecklist[item.id] == true
                        PaperCard(padding = 10.dp, backgroundColor = if (checked) c.answerBg else c.bgSurface) {
                            Row(verticalAlignment = Alignment.Top) {
                                Checkbox(
                                    checked = checked,
                                    onCheckedChange = { v -> scope.launch { repository.toggleBankChecklist(item.id, v) } }
                                )
                                Column(modifier = Modifier.weight(1f).padding(top = 6.dp)) {
                                    Text(item.label, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                    if (item.detail.isNotBlank()) {
                                        Text(item.detail, color = c.textSecondary, fontSize = 12.5.sp)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            else -> {
                val phases = overview?.roadmap ?: emptyList()
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(phases) { phase ->
                        PaperCard(padding = 14.dp) {
                            PillBadge(text = "ধাপ ${toBanglaDigits(phase.phase)} • ${phase.weeks}")
                            Spacer(Modifier.height(6.dp))
                            Text(phase.title, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.5.sp)
                            Text(phase.goal, color = c.textSecondary, fontSize = 13.sp, modifier = Modifier.padding(top = 2.dp))
                            Spacer(Modifier.height(6.dp))
                            phase.tasks.forEach { task ->
                                Text("• $task", color = c.textPrimary, fontSize = 13.sp, modifier = Modifier.padding(vertical = 2.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun BankModuleScreen(
    module: BankModule?,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var guideMode by remember(progress.settings.showAnswersByDefault) {
        mutableStateOf(progress.settings.showAnswersByDefault)
    }

    Column(modifier = Modifier.fillMaxSize().background(c.bgPage)) {
        Surface(color = c.bgSurface, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "ফিরে যান", tint = c.textPrimary)
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(module?.title ?: "ব্যাংক মডিউল", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.5.sp, maxLines = 1)
                    if (!module?.examWeight.isNullOrBlank()) {
                        Text(module!!.examWeight, color = c.textMuted, fontSize = 11.5.sp)
                    }
                }
                FilterChip(
                    selected = guideMode,
                    onClick = { guideMode = !guideMode },
                    label = { Text(if (guideMode) "গাইড" else "প্র্যাকটিস", fontSize = 11.sp) }
                )
            }
        }

        var settled by remember(module?.slug) { mutableStateOf(false) }
        LaunchedEffect(module?.slug) {
            delay(800)
            settled = true
        }

        if (module == null) {
            if (!settled) {
                CardListSkeleton()
            } else {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("মডিউল ডেটা পাওয়া যায়নি।", color = c.textMuted)
                }
            }
            return
        }

        val done = progress.bankModules[module.slug]?.completed == true

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                PaperCard(padding = 14.dp) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(module.shortTitle.ifBlank { module.title }, color = c.accentText, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.weight(1f))
                        Button(
                            onClick = { scope.launch { repository.setBankModuleStatus(module.slug, !done) } },
                            colors = ButtonDefaults.buttonColors(containerColor = if (done) c.answerBorder else c.accent),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Text(if (done) "সম্পন্ন ✓" else "সম্পন্ন করুন", fontSize = 12.sp)
                        }
                    }
                    if (module.summary.isNotBlank()) {
                        Spacer(Modifier.height(6.dp))
                        Text(module.summary, color = c.textSecondary, fontSize = 13.5.sp, lineHeight = 22.sp)
                    }
                }
            }

            if (module.notes.isNotEmpty()) {
                itemsIndexed(
                    items = module.notes,
                    key = { idx, b -> "bank_note_${b.id}_$idx" },
                    contentType = { _, b -> "lecture_${b.type}" }
                ) { _, block ->
                    PaperCard(padding = 14.dp) {
                        LectureBlockView(block = block)
                    }
                }
            }

            if (module.writtenItems.isNotEmpty()) {
                item {
                    Text(
                        text = "লিখিত ও ভাইভা নমুনা উত্তর (${toBanglaDigits(module.writtenItems.size)}টি)",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                }
                items(module.writtenItems, key = { it.id }) { w ->
                    PaperCard(padding = 14.dp) {
                        Text(w.title, color = c.accentText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Spacer(Modifier.height(4.dp))
                        Text(w.prompt, color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Spacer(Modifier.height(8.dp))
                        Text(w.modelAnswer, color = c.textSecondary, fontSize = 13.5.sp, lineHeight = 22.sp)
                    }
                }
            }

            if (module.mcqs.isNotEmpty()) {
                item {
                    Text(
                        text = "ব্যাংক অনুশীলনী প্রশ্ন (${toBanglaDigits(module.mcqs.size)}টি)",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                }
                itemsIndexed(module.mcqs, key = { idx, q -> "${q.id}_$idx" }) { idx, q ->
                    QuestionCard(
                        question = q,
                        indexNumber = idx + 1,
                        guideMode = guideMode,
                        optionColumns = progress.settings.optionColumns,
                        isBookmarked = q.id in progress.bookmarks,
                        onToggleBookmark = { scope.launch { repository.toggleBookmark(q.id) } }
                    )
                }
            }
        }
    }
}
