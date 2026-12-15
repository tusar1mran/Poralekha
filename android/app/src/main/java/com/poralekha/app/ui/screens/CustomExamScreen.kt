package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import com.poralekha.app.ui.components.ExamLeaveDialog
import com.poralekha.app.ui.components.QuestionJumpDialog
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.CustomTestAttempt
import com.poralekha.app.data.model.CustomTestSubjectResult
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.CardListSkeleton
import com.poralekha.app.ui.components.EmptyCacheState
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.QuestionCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.formatClock
import com.poralekha.app.util.formatScore
import com.poralekha.app.util.getSubjectLabel
import com.poralekha.app.util.nowIsoTimestamp
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun CustomExamScreen(
    progress: ProgressData,
    repository: PoralekhaRepository,
    onSyncNow: () -> Unit,
    onOpenResults: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val totalIndexed by repository.totalQuestionCount.collectAsState(initial = 0)
    val isOnline by repository.isOnline.collectAsState()
    val syncState by repository.syncState.collectAsState()

    var phase by remember { mutableStateOf("setup") } // setup | running | result
    var source by remember { mutableStateOf("govt") } // govt | bank | both
    var negativeMark by remember { mutableDoubleStateOf(0.5) }
    var timed by remember { mutableStateOf(true) }
    var bookmarkedOnly by remember { mutableStateOf(false) }

    var availableBySubject by remember { mutableStateOf<Map<String, Int>>(emptyMap()) }
    val subjectCounts = remember { mutableStateMapOf<String, Int>() }
    var activeQuestions by remember { mutableStateOf<List<MCQQuestion>>(emptyList()) }
    val answers = remember { mutableStateMapOf<String, String>() }
    var remainingSeconds by remember { mutableIntStateOf(0) }
    var elapsedSeconds by remember { mutableIntStateOf(0) }
    var lastAttempt by remember { mutableStateOf<CustomTestAttempt?>(null) }
    var ready by remember { mutableStateOf(false) }
    var confirmSubmit by remember { mutableStateOf(false) }
    var showJump by remember { mutableStateOf(false) }
    var pendingLeave by remember { mutableStateOf<(() -> Unit)?>(null) }
    val runListState = rememberLazyListState()
    // Back during a running exam asks first; leaving drops the exam and returns to setup.
    BackHandler(enabled = phase == "running") { pendingLeave = { phase = "setup" } }
    ExamLeaveDialog(pending = pendingLeave, onDismiss = { pendingLeave = null })

    LaunchedEffect(Unit) {
        repository.ensureQuestionIndexBuilt()
        ready = true
    }

    LaunchedEffect(totalIndexed, source, bookmarkedOnly, progress.bookmarks) {
        availableBySubject = repository.getSubjectCounts(source, bookmarkedOnly, progress.bookmarks)
        if (subjectCounts.isEmpty() && availableBySubject.isNotEmpty()) {
            val keys = availableBySubject.keys.toList()
            val total = 20
            val per = total / keys.size
            var rem = total % keys.size
            for (k in keys) {
                val avail = availableBySubject[k] ?: 0
                val want = per + if (rem > 0) { rem--; 1 } else 0
                subjectCounts[k] = want.coerceAtMost(avail)
            }
        }
    }

    if (totalIndexed == 0) {
        if (!ready || syncState.isSyncing || (isOnline && syncState.lastError == null)) {
            CardListSkeleton()
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                EmptyCacheState(
                    title = "পরীক্ষার প্রশ্ন লোড হয়নি",
                    subtitle = "প্রশ্নব্যাংক সিঙ্ক হলে অফলাইনেও নিজের মতো কাস্টম পরীক্ষা দিতে পারবেন।",
                    isOnline = isOnline,
                    isSyncing = syncState.isSyncing,
                    onSyncNow = onSyncNow
                )
            }
        }
        return
    }

    val subjectKeys = remember(availableBySubject) { availableBySubject.keys.sorted() }

    fun applyQuickTotal(total: Int) {
        subjectCounts.clear()
        if (subjectKeys.isEmpty()) return
        val per = total / subjectKeys.size
        var rem = total % subjectKeys.size
        for (k in subjectKeys) {
            val avail = availableBySubject[k] ?: 0
            val want = per + if (rem > 0) { rem--; 1 } else 0
            subjectCounts[k] = want.coerceAtMost(avail)
        }
    }

    fun submitExam() {
        val qs = activeQuestions
        val correct = qs.count { answers[it.id] == it.correctAnswer }
        val wrong = qs.count { answers[it.id] != null && answers[it.id] != it.correctAnswer }
        val unanswered = qs.size - correct - wrong
        val finalScore = (correct - wrong * negativeMark).coerceAtLeast(0.0)
        val pct = if (qs.isNotEmpty()) ((finalScore / qs.size) * 100).toInt() else 0

        val breakdown = qs.groupBy { it.subject }.map { (subj, list) ->
            CustomTestSubjectResult(
                subject = subj,
                total = list.size,
                correct = list.count { answers[it.id] == it.correctAnswer },
                wrong = list.count { answers[it.id] != null && answers[it.id] != it.correctAnswer }
            )
        }

        val attempt = CustomTestAttempt(
            id = "custom-${System.currentTimeMillis()}",
            title = "কাস্টম পরীক্ষা (${toBanglaDigits(qs.size)} প্রশ্ন)",
            correct = correct,
            wrong = wrong,
            unanswered = unanswered,
            negativeMark = negativeMark,
            finalScore = finalScore,
            total = qs.size,
            percentage = pct,
            takenAt = nowIsoTimestamp(),
            durationSeconds = elapsedSeconds,
            timeLimitSeconds = if (timed) (qs.size * 48).coerceAtLeast(60) else null,
            breakdown = breakdown,
            mistakeIds = qs.filter { answers[it.id] != it.correctAnswer }.map { it.id }
        )
        lastAttempt = attempt
        phase = "result"
        scope.launch { repository.saveCustomTestAttempt(attempt) }
    }

    LaunchedEffect(phase) {
        while (phase == "running") {
            delay(1000)
            elapsedSeconds++
            if (timed) {
                remainingSeconds--
                if (remainingSeconds <= 0) {
                    submitExam()
                    break
                }
            }
        }
    }

    when (phase) {
        "setup" -> {
            val totalSelected = subjectKeys.sumOf { (subjectCounts[it] ?: 0).coerceAtMost(availableBySubject[it] ?: 0) }
            val estMinutes = ((totalSelected * 48) / 60).coerceAtLeast(1)

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item(key = "header") {
                    PaperCard(padding = 16.dp) {
                        Text("কাস্টম মডেল টেস্ট", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "নিজের পছন্দমতো বিষয়, প্রশ্নসংখ্যা ও নেগেটিভ মার্ক দিয়ে অফলাইনেই পরীক্ষা দিন।",
                            color = c.textSecondary,
                            fontSize = 13.sp
                        )
                    }
                }

                item(key = "source_quick") {
                    PaperCard(padding = 14.dp) {
                        Text("প্রশ্নের উৎস", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("govt" to "সরকারি চাকরি", "bank" to "ব্যাংক", "both" to "উভয়").forEach { (k, label) ->
                                FilterChip(
                                    selected = source == k,
                                    onClick = {
                                        source = k
                                        subjectCounts.clear()
                                    },
                                    label = { Text(label, fontSize = 12.sp) }
                                )
                            }
                        }

                        Spacer(Modifier.height(10.dp))
                        Text("দ্রুত প্রশ্নসংখ্যা বাছুন", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Spacer(Modifier.height(6.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.horizontalScroll(rememberScrollState())
                        ) {
                            listOf(10, 20, 30, 50, 100).forEach { n ->
                                FilterChip(
                                    selected = totalSelected == n,
                                    onClick = { applyQuickTotal(n) },
                                    label = { Text("${toBanglaDigits(n)}টি") }
                                )
                            }
                        }
                    }
                }

                item(key = "subject_steppers") {
                    PaperCard(padding = 14.dp) {
                        Text("বিষয়ভিত্তিক প্রশ্নসংখ্যা", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Spacer(Modifier.height(8.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            subjectKeys.forEach { key ->
                                val avail = availableBySubject[key] ?: 0
                                val count = (subjectCounts[key] ?: 0).coerceAtMost(avail)
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(getSubjectLabel(key), color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                        Text("উপলব্ধ: ${toBanglaDigits(avail)}টি", color = c.textMuted, fontSize = 11.5.sp)
                                    }
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        IconButton(onClick = { subjectCounts[key] = (count - 5).coerceAtLeast(0) }) {
                                            Icon(Icons.Outlined.Remove, contentDescription = null)
                                        }
                                        Text(
                                            text = toBanglaDigits(count),
                                            color = c.accentText,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 15.sp,
                                            modifier = Modifier.width(34.dp)
                                        )
                                        IconButton(onClick = { subjectCounts[key] = (count + 5).coerceAtMost(avail) }) {
                                            Icon(Icons.Outlined.Add, contentDescription = null)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                item(key = "options") {
                    PaperCard(padding = 14.dp) {
                        Text("নেগেটিভ মার্কিং", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(0.0, 0.25, 0.5, 1.0).forEach { nm ->
                                FilterChip(
                                    selected = negativeMark == nm,
                                    onClick = { negativeMark = nm },
                                    label = { Text(if (nm == 0.0) "নেই" else "-${formatScore(nm)}", fontSize = 12.sp) }
                                )
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("টাইমার চালু রাখুন (${toBanglaDigits(estMinutes)} মিনিট)", color = c.textPrimary, fontSize = 14.sp)
                            Switch(checked = timed, onCheckedChange = { timed = it })
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("শুধু বুকমার্ক করা প্রশ্ন", color = c.textPrimary, fontSize = 14.sp)
                            Switch(checked = bookmarkedOnly, onCheckedChange = { bookmarkedOnly = it })
                        }
                    }
                }

                item(key = "start_btn") {
                    Button(
                        enabled = totalSelected > 0,
                        onClick = {
                            scope.launch {
                                val countsMap = subjectKeys.associateWith {
                                    (subjectCounts[it] ?: 0).coerceAtMost(availableBySubject[it] ?: 0)
                                }
                                val picked = repository.pickCustomExamQuestions(
                                    source = source,
                                    countsBySubject = countsMap,
                                    bookmarkedOnly = bookmarkedOnly,
                                    bookmarkIds = progress.bookmarks
                                )
                                if (picked.isNotEmpty()) {
                                    activeQuestions = picked
                                    answers.clear()
                                    elapsedSeconds = 0
                                    remainingSeconds = (picked.size * 48).coerceAtLeast(60)
                                    phase = "running"
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.Outlined.PlayArrow, contentDescription = null)
                        Spacer(Modifier.width(6.dp))
                        Text("পরীক্ষা শুরু করুন (${toBanglaDigits(totalSelected)}টি প্রশ্ন)", fontWeight = FontWeight.Bold)
                    }
                }

                if (progress.customTestAttempts.isNotEmpty()) {
                    item(key = "history_title") {
                        Text("পূর্ববর্তী পরীক্ষার ফলাফল", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.5.sp)
                    }
                    itemsIndexed(progress.customTestAttempts.take(5), key = { _, att -> att.id }) { _, att ->
                        PaperCard(padding = 12.dp) {
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(att.title, color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                Text(
                                    text = "${formatScore(att.finalScore)}/${toBanglaDigits(att.total)} (${toBanglaDigits(att.percentage)}%)",
                                    color = c.accentText,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp
                                )
                            }
                            Text(
                                text = "সঠিক: ${toBanglaDigits(att.correct)} • ভুল: ${toBanglaDigits(att.wrong)} • বাদ: ${toBanglaDigits(att.unanswered)}",
                                color = c.textMuted,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }

        "running" -> {
            Column(modifier = Modifier.fillMaxSize()) {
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
                                text = if (timed) formatClock(remainingSeconds) else formatClock(elapsedSeconds),
                                color = c.accentText,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                        }
                        Text("উত্তর: ${toBanglaDigits(answers.size)}/${toBanglaDigits(activeQuestions.size)}", color = c.textSecondary, fontSize = 13.sp)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { showJump = true }, modifier = Modifier.size(36.dp)) {
                                Icon(Icons.Outlined.GridView, contentDescription = "প্রশ্ন তালিকা", tint = c.accentText)
                            }
                            Button(onClick = { confirmSubmit = true }, colors = ButtonDefaults.buttonColors(containerColor = c.accent)) {
                                Text("সাবমিট", fontSize = 12.5.sp)
                            }
                        }
                    }
                }

                if (confirmSubmit) {
                    val unanswered = activeQuestions.size - answers.size
                    AlertDialog(
                        onDismissRequest = { confirmSubmit = false },
                        title = { Text("পরীক্ষা জমা দেবেন?") },
                        text = {
                            Text(
                                if (unanswered > 0) "${toBanglaDigits(unanswered)}টি প্রশ্নের উত্তর দেওয়া হয়নি। জমা দিলে আর বদলানো যাবে না।"
                                else "সব প্রশ্নের উত্তর দেওয়া হয়েছে। জমা দিলে আর বদলানো যাবে না।"
                            )
                        },
                        confirmButton = { TextButton(onClick = { confirmSubmit = false; submitExam() }) { Text("জমা দিন") } },
                        dismissButton = { TextButton(onClick = { confirmSubmit = false }) { Text("ফিরে যান") } }
                    )
                }
                if (showJump) {
                    QuestionJumpDialog(
                        total = activeQuestions.size,
                        isAnswered = { answers.containsKey(activeQuestions[it].id) },
                        onJump = { idx -> scope.launch { runListState.animateScrollToItem(idx) } },
                        onDismiss = { showJump = false }
                    )
                }

                LazyColumn(
                    state = runListState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    itemsIndexed(activeQuestions, key = { _, q -> q.id }, contentType = { _, _ -> "exam_q" }) { idx, q ->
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

        else -> {
            val att = lastAttempt
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (att != null) {
                    item(key = "result_summary") {
                        PaperCard(padding = 16.dp, backgroundColor = c.answerBg, borderColor = c.answerBorder) {
                            Text("পরীক্ষার ফলাফল", color = c.answerText, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "স্কোর: ${formatScore(att.finalScore)} / ${toBanglaDigits(att.total)} (${toBanglaDigits(att.percentage)}%)",
                                color = c.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 20.sp
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "সঠিক: ${toBanglaDigits(att.correct)} • ভুল: ${toBanglaDigits(att.wrong)} • বাদ: ${toBanglaDigits(att.unanswered)}",
                                color = c.textSecondary,
                                fontSize = 13.5.sp
                            )
                            if (att.breakdown.isNotEmpty()) {
                                Spacer(Modifier.height(10.dp))
                                att.breakdown.forEach { b ->
                                    Text(
                                        text = "• ${getSubjectLabel(b.subject)}: সঠিক ${toBanglaDigits(b.correct)}/${toBanglaDigits(b.total)} (ভুল ${toBanglaDigits(b.wrong)})",
                                        color = c.textPrimary,
                                        fontSize = 13.sp
                                    )
                                }
                            }
                            TextButton(onClick = onOpenResults) { Text("সব ফলাফল দেখুন", fontSize = 12.5.sp) }
                            Spacer(Modifier.height(4.dp))
                            Button(
                                onClick = { phase = "setup" },
                                colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("নতুন পরীক্ষা দিন")
                            }
                        }
                    }
                }

                itemsIndexed(activeQuestions, key = { _, q -> q.id }, contentType = { _, _ -> "question_card" }) { idx, q ->
                    QuestionCard(
                        question = q,
                        indexNumber = idx + 1,
                        guideMode = true,
                        optionColumns = progress.settings.optionColumns,
                        isBookmarked = q.id in progress.bookmarks,
                        onToggleBookmark = { scope.launch { repository.toggleBookmark(q.id) } }
                    )
                }
            }
        }
    }
}
