package com.poralekha.app.ui.screens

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
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.runtime.DisposableEffect
import com.poralekha.app.ui.components.ExamLeaveDialog
import com.poralekha.app.ui.components.QuestionJumpDialog
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.ModelTestAttempt
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.model.WeekData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.CardListSkeleton
import com.poralekha.app.ui.components.LectureBlockView
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.PillBadge
import com.poralekha.app.ui.components.QuestionCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.formatClock
import com.poralekha.app.util.getSubjectShortLabel
import com.poralekha.app.util.nowIsoTimestamp
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun WeekViewerScreen(
    weekNumber: Int,
    weekData: WeekData?,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onOpenResults: () -> Unit,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()

    // While the weekly model test runs, leaving the screen or switching tab asks first.
    var testRunning by remember(weekNumber) { mutableStateOf(false) }
    var pendingLeave by remember { mutableStateOf<(() -> Unit)?>(null) }
    fun guarded(action: () -> Unit) { if (testRunning) pendingLeave = action else action() }
    BackHandler(enabled = testRunning) { pendingLeave = onBack }
    ExamLeaveDialog(pending = pendingLeave, onDismiss = { pendingLeave = null })

    var selectedTab by remember(weekNumber) { mutableIntStateOf(0) }
    var guideMode by remember(progress.settings.showAnswersByDefault) {
        mutableStateOf(progress.settings.showAnswersByDefault)
    }

    Column(modifier = Modifier.fillMaxSize().background(c.bgPage)) {
        // Header bar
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
                        text = weekData?.title?.ifBlank { "সপ্তাহ ${toBanglaDigits(weekNumber)}" }
                            ?: "সপ্তাহ ${toBanglaDigits(weekNumber)}",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.5.sp,
                        maxLines = 1
                    )
                    if (!weekData?.theme.isNullOrBlank()) {
                        Text(
                            text = weekData!!.theme,
                            color = c.textMuted,
                            fontSize = 11.5.sp,
                            maxLines = 1
                        )
                    }
                }
                FilterChip(
                    selected = guideMode,
                    onClick = { guideMode = !guideMode },
                    label = { Text(if (guideMode) "গাইড" else "প্র্যাকটিস", fontSize = 11.5.sp) }
                )
            }
        }

        var settled by remember(weekNumber) { mutableStateOf(false) }
        LaunchedEffect(weekNumber) {
            delay(800)
            settled = true
        }

        if (weekData == null) {
            if (!settled) {
                CardListSkeleton()
            } else {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("এই সপ্তাহের ডেটা এখনো ক্যাশে নেই।", color = c.textMuted)
                }
            }
            return
        }

        val hasModelTest = weekData.modelTest.questions.isNotEmpty()
        val tabTitles = remember(weekData) {
            weekData.sections.map { getSubjectShortLabel(it.key) } +
                if (hasModelTest) listOf("মডেল টেস্ট") else emptyList()
        }

        if (tabTitles.isNotEmpty()) {
            ScrollableTabRow(
                selectedTabIndex = selectedTab.coerceIn(0, tabTitles.lastIndex),
                containerColor = c.bgSurface,
                contentColor = c.accentText,
                edgePadding = 12.dp
            ) {
                tabTitles.forEachIndexed { idx, title ->
                    val isSecDone = idx < weekData.sections.size &&
                        progress.topics["${weekData.week}:${weekData.sections[idx].key}"]?.completed == true
                    Tab(
                        selected = selectedTab == idx,
                        onClick = { guarded { selectedTab = idx } },
                        text = {
                            Text(
                                text = if (isSecDone) "✓ $title" else title,
                                fontWeight = if (selectedTab == idx) FontWeight.Bold else FontWeight.Medium,
                                fontSize = 13.sp
                            )
                        }
                    )
                }
            }
        }

        if (selectedTab < weekData.sections.size) {
            val section = weekData.sections[selectedTab]
            val topicKey = "${weekData.week}:${section.key}"
            val isCompleted = progress.topics[topicKey]?.completed == true

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Section header card
                item {
                    PaperCard(padding = 14.dp) {
                        Row(
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                PillBadge(text = section.title)
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = section.topic,
                                    color = c.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 17.sp
                                )
                            }
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = if (isCompleted) c.answerBg else c.bgSurfaceAlt,
                                border = BorderStroke(1.dp, if (isCompleted) c.answerBorder else c.borderSubtle),
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable {
                                        scope.launch { repository.setTopicStatus(topicKey, !isCompleted) }
                                    }
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Icon(
                                        imageVector = if (isCompleted) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonUnchecked,
                                        contentDescription = null,
                                        tint = if (isCompleted) c.answerBorder else c.textMuted,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = if (isCompleted) "পড়া শেষ" else "মার্ক করুন",
                                        color = if (isCompleted) c.answerText else c.textSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }

                        if (!section.summary.isNullOrBlank()) {
                            Spacer(Modifier.height(8.dp))
                            Text(section.summary, color = c.textSecondary, fontSize = 13.5.sp, lineHeight = 22.sp)
                        }
                        if (!section.examTrend.isNullOrBlank()) {
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = "পরীক্ষার প্রবণতা: ${section.examTrend}",
                                color = c.accentText,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                }

                // Lecture Notes: each block is its own lazy item for smooth 60/120fps scrolling
                if (section.notes.isNotEmpty()) {
                    itemsIndexed(
                        items = section.notes,
                        key = { idx, b -> "note_${section.key}_${b.id}_$idx" },
                        contentType = { _, b -> "lecture_${b.type}" }
                    ) { _, block ->
                        PaperCard(padding = 14.dp) {
                            LectureBlockView(block = block)
                        }
                    }
                }

                // Quick Revision
                if (section.revision.isNotEmpty()) {
                    item {
                        PaperCard(
                            padding = 14.dp,
                            backgroundColor = c.tipBg,
                            borderColor = c.tipBorder.copy(alpha = 0.5f)
                        ) {
                            Text(
                                text = "এক নজরে রিভিশন পয়েন্ট",
                                color = c.tipText,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                            Spacer(Modifier.height(6.dp))
                            section.revision.forEach { rev ->
                                Text(
                                    text = "• $rev",
                                    color = c.tipText,
                                    fontSize = 13.5.sp,
                                    lineHeight = 21.sp,
                                    modifier = Modifier.padding(vertical = 2.dp)
                                )
                            }
                        }
                    }
                }

                // References
                if (section.references.isNotEmpty()) {
                    item {
                        PaperCard(padding = 14.dp, backgroundColor = c.bgSurfaceAlt) {
                            Text("সহায়ক বই ও সূত্র", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(Modifier.height(4.dp))
                            section.references.forEach { ref ->
                                Text("• $ref", color = c.textSecondary, fontSize = 13.sp)
                            }
                        }
                    }
                }

                // Practice MCQs
                if (section.mcqs.isNotEmpty()) {
                    item {
                        Text(
                            text = "অনুশীলনী প্রশ্ন (${toBanglaDigits(section.mcqs.size)}টি)",
                            color = c.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }
                    itemsIndexed(
                        items = section.mcqs,
                        key = { idx, q -> "mcq_${q.id}_$idx" },
                        contentType = { _, _ -> "question_card" }
                    ) { idx, q ->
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
        } else {
            // Weekly Model Test tab
            WeeklyModelTestTab(
                weekData = weekData,
                progress = progress,
                repository = repository,
                onRunningChange = { testRunning = it },
                onOpenResults = onOpenResults
            )
        }
    }
}

@Composable
private fun WeeklyModelTestTab(
    weekData: WeekData,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onRunningChange: (Boolean) -> Unit,
    onOpenResults: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val test = weekData.modelTest
    var showJump by remember(weekData.week) { mutableStateOf(false) }

    var started by remember(weekData.week) { mutableStateOf(false) }
    var submitted by remember(weekData.week) { mutableStateOf(false) }
    var remainingSeconds by remember(weekData.week) { mutableIntStateOf((test.durationMinutes.coerceAtLeast(5)) * 60) }
    val answers = remember(weekData.week) { mutableStateMapOf<String, String>() }
    var confirmSubmit by remember(weekData.week) { mutableStateOf(false) }
    val listState = rememberLazyListState()
    // The result card is the first list item; jump to it when the test is submitted.
    LaunchedEffect(submitted) { if (submitted) listState.scrollToItem(0) }
    LaunchedEffect(started, submitted) { onRunningChange(started && !submitted) }
    DisposableEffect(Unit) { onDispose { onRunningChange(false) } }

    fun submitNow() {
        if (submitted) return
        submitted = true
        val correct = test.questions.count { answers[it.id] == it.correctAnswer }
        val total = test.questions.size
        val pct = if (total > 0) (correct * 100) / total else 0
        scope.launch {
            repository.saveModelTestAttempt(
                ModelTestAttempt(
                    id = "wk-${weekData.week}-${System.currentTimeMillis()}",
                    week = weekData.week,
                    score = correct,
                    total = total,
                    percentage = pct,
                    takenAt = nowIsoTimestamp(),
                    wrong = (answers.size - correct).coerceAtLeast(0),
                    unanswered = (total - answers.size).coerceAtLeast(0),
                    mistakeIds = test.questions.filter { answers[it.id] != it.correctAnswer }.map { it.id }
                )
            )
        }
    }

    LaunchedEffect(started, submitted) {
        while (started && !submitted && remainingSeconds > 0) {
            delay(1000)
            remainingSeconds--
            if (remainingSeconds <= 0) submitNow()
        }
    }

    if (!started) {
        Box(modifier = Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.TopCenter) {
            PaperCard(padding = 20.dp) {
                Text(
                    text = test.title.ifBlank { "সপ্তাহ ${toBanglaDigits(weekData.week)} মডেল টেস্ট" },
                    color = c.textPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "মোট প্রশ্ন: ${toBanglaDigits(test.questions.size)}টি • সময়: ${toBanglaDigits(test.durationMinutes)} মিনিট",
                    color = c.textSecondary,
                    fontSize = 14.sp
                )
                Spacer(Modifier.height(14.dp))
                Button(
                    onClick = {
                        answers.clear()
                        remainingSeconds = (test.durationMinutes.coerceAtLeast(5)) * 60
                        submitted = false
                        started = true
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("মডেল টেস্ট শুরু করুন")
                }
            }
        }
        return
    }

    if (confirmSubmit) {
        val unanswered = test.questions.size - answers.size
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
                TextButton(onClick = { confirmSubmit = false; submitNow() }) { Text("জমা দিন") }
            },
            dismissButton = {
                TextButton(onClick = { confirmSubmit = false }) { Text("ফিরে যান") }
            }
        )
    }

    if (showJump) {
        QuestionJumpDialog(
            total = test.questions.size,
            isAnswered = { answers.containsKey(test.questions[it].id) },
            onJump = { idx -> scope.launch { listState.animateScrollToItem(idx) } },
            onDismiss = { showJump = false }
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Sticky timer bar
        Surface(color = c.accentSoft, border = BorderStroke(1.dp, c.borderSubtle)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Timer, contentDescription = null, tint = c.accentText, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (submitted) "সমাপ্ত" else formatClock(remainingSeconds),
                        color = c.accentText,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }
                Text(
                    text = "উত্তর: ${toBanglaDigits(answers.size)}/${toBanglaDigits(test.questions.size)}",
                    color = c.textSecondary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
                if (!submitted) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { showJump = true }, modifier = Modifier.size(36.dp)) {
                            Icon(Icons.Outlined.GridView, contentDescription = "প্রশ্ন তালিকা", tint = c.accentText)
                        }
                        Button(
                            onClick = { confirmSubmit = true },
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                        ) {
                            Text("সাবমিট", fontSize = 12.5.sp)
                        }
                    }
                } else {
                    Button(
                        onClick = { started = false },
                        colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                    ) {
                        Text("পুনরায়", fontSize = 12.5.sp)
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
                val correct = test.questions.count { answers[it.id] == it.correctAnswer }
                val total = test.questions.size
                val pct = if (total > 0) (correct * 100) / total else 0
                item {
                    PaperCard(padding = 16.dp, backgroundColor = c.answerBg, borderColor = c.answerBorder) {
                        Text("মডেল টেস্টের ফলাফল", color = c.answerText, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "স্কোর: ${toBanglaDigits(correct)} / ${toBanglaDigits(total)} (${toBanglaDigits(pct)}%)",
                            color = c.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp
                        )
                        Spacer(Modifier.height(4.dp))
                        val answeredCount = answers.size
                        val wrongCount = (answeredCount - correct).coerceAtLeast(0)
                        Text(
                            text = "সঠিক: ${toBanglaDigits(correct)} • ভুল: ${toBanglaDigits(wrongCount)} • বাদ: ${toBanglaDigits((total - answeredCount).coerceAtLeast(0))}",
                            color = c.textSecondary,
                            fontSize = 13.5.sp
                        )
                        TextButton(onClick = onOpenResults) { Text("সব ফলাফল দেখুন", fontSize = 12.5.sp) }
                    }
                }
            }

            itemsIndexed(test.questions, key = { _, q -> q.id }) { idx, q ->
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
                        Text(
                            text = "${toBanglaDigits(idx + 1)}. ${q.question}",
                            color = c.textPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 15.sp,
                            lineHeight = 23.sp
                        )
                        Spacer(Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            q.options.entries().forEach { (key, text) ->
                                val picked = answers[q.id] == key
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (picked) c.accentSoft else c.bgSurfaceAlt,
                                    border = BorderStroke(if (picked) 1.5.dp else 1.dp, if (picked) c.accent else c.borderSubtle),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .clickable { answers[q.id] = key }
                                ) {
                                    Text(
                                        text = "($key) $text",
                                        color = if (picked) c.accentText else c.textPrimary,
                                        fontWeight = if (picked) FontWeight.Bold else FontWeight.Normal,
                                        fontSize = 14.sp,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
