package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.QuestionCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.formatScore
import com.poralekha.app.util.getSubjectLabel
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private data class ResultRow(
    val key: String,
    val type: String, // week | paper | practice | custom
    val repoKind: String, // week | bank | custom (which list the attempt lives in)
    val id: String,
    val title: String,
    val takenAt: String,
    val score: String,
    val percentage: Int,
    val detail: String,
    val mistakeIds: List<String>
)

private val TYPE_LABELS = linkedMapOf(
    "all" to "সব",
    "week" to "সাপ্তাহিক",
    "paper" to "প্রশ্নপত্র",
    "practice" to "প্র্যাকটিস",
    "custom" to "কাস্টম"
)

private fun typeLabel(type: String) = when (type) {
    "week" -> "সাপ্তাহিক মডেল টেস্ট"
    "paper" -> "প্রশ্নপত্র / ব্যাংক মডেল টেস্ট"
    "practice" -> "প্র্যাকটিস"
    else -> "কাস্টম পরীক্ষা"
}

/** Every finished model test, paper exam, practice and custom exam in one list, newest first. */
@Composable
fun TestHistoryScreen(progress: ProgressData, repository: PoralekhaRepository, onBack: () -> Unit) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()

    var filter by remember { mutableStateOf("all") }
    var deleteTarget by remember { mutableStateOf<ResultRow?>(null) }
    var confirmClear by remember { mutableStateOf(false) }
    var expandedKey by remember { mutableStateOf<String?>(null) }
    var reviewQuestions by remember { mutableStateOf<List<MCQQuestion>>(emptyList()) }
    var reviewLoading by remember { mutableStateOf(false) }

    val allRows = remember(progress.modelTestAttempts, progress.bankTestAttempts, progress.customTestAttempts) {
        val list = mutableListOf<ResultRow>()
        progress.modelTestAttempts.forEach {
            val hasSplit = it.wrong > 0 || it.unanswered > 0
            list += ResultRow(
                key = "week_${it.id}", type = "week", repoKind = "week", id = it.id,
                title = "সপ্তাহ ${toBanglaDigits(it.week)} — মডেল টেস্ট",
                takenAt = it.takenAt,
                score = "${toBanglaDigits(it.score)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = if (hasSplit) {
                    "সঠিক: ${toBanglaDigits(it.score)} • ভুল: ${toBanglaDigits(it.wrong)} • বাদ: ${toBanglaDigits(it.unanswered)}"
                } else {
                    "সঠিক: ${toBanglaDigits(it.score)} • ভুল/বাদ: ${toBanglaDigits((it.total - it.score).coerceAtLeast(0))}"
                },
                mistakeIds = it.mistakeIds
            )
        }
        progress.bankTestAttempts.forEach {
            val practice = it.id.startsWith("practice-")
            list += ResultRow(
                key = "bank_${it.id}", type = if (practice) "practice" else "paper", repoKind = "bank", id = it.id,
                title = it.title.ifBlank { "মডেল টেস্ট" },
                takenAt = it.takenAt,
                score = "${formatScore(it.finalScore)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = "সঠিক: ${toBanglaDigits(it.correct)} • ভুল: ${toBanglaDigits(it.wrong)} • বাদ: ${toBanglaDigits(it.unanswered)}",
                mistakeIds = it.mistakeIds
            )
        }
        progress.customTestAttempts.forEach {
            list += ResultRow(
                key = "custom_${it.id}", type = "custom", repoKind = "custom", id = it.id,
                title = it.title.ifBlank { "কাস্টম পরীক্ষা" },
                takenAt = it.takenAt,
                score = "${formatScore(it.finalScore)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = "সঠিক: ${toBanglaDigits(it.correct)} • ভুল: ${toBanglaDigits(it.wrong)} • বাদ: ${toBanglaDigits(it.unanswered)}",
                mistakeIds = it.mistakeIds
            )
        }
        list.sortedByDescending { it.takenAt }
    }
    val rows = remember(allRows, filter) { if (filter == "all") allRows else allRows.filter { it.type == filter } }

    // Accuracy per subject, from custom exams (the only attempts that record a subject breakdown).
    val subjectStats = remember(progress.customTestAttempts) {
        val total = HashMap<String, Int>()
        val correct = HashMap<String, Int>()
        progress.customTestAttempts.forEach { att ->
            att.breakdown.forEach { b ->
                total[b.subject] = (total[b.subject] ?: 0) + b.total
                correct[b.subject] = (correct[b.subject] ?: 0) + b.correct
            }
        }
        total.filterValues { it > 0 }
            .map { (s, t) -> Triple(s, correct[s] ?: 0, t) }
            .sortedBy { (_, cor, t) -> cor.toFloat() / t }
    }

    // Load the mistakes of whichever attempt is expanded.
    LaunchedEffect(expandedKey) {
        val row = allRows.firstOrNull { it.key == expandedKey }
        if (row == null) {
            reviewQuestions = emptyList()
        } else {
            reviewLoading = true
            reviewQuestions = repository.questionsByIds(row.mistakeIds)
            reviewLoading = false
        }
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("এই ফলাফল মুছবেন?") },
            text = { Text("\"${target.title}\" ফলাফলটি তালিকা থেকে মুছে যাবে। এটি আর ফেরানো যাবে না।") },
            confirmButton = {
                TextButton(onClick = {
                    deleteTarget = null
                    if (expandedKey == target.key) expandedKey = null
                    scope.launch { repository.deleteTestAttempt(target.repoKind, target.id) }
                }) { Text("মুছুন") }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("বাতিল") } }
        )
    }
    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("সব ফলাফল মুছবেন?") },
            text = { Text("সব পরীক্ষার ইতিহাস মুছে যাবে। এটি আর ফেরানো যাবে না।") },
            confirmButton = {
                TextButton(onClick = {
                    confirmClear = false
                    expandedKey = null
                    scope.launch { repository.clearTestAttempts() }
                }) { Text("সব মুছুন") }
            },
            dismissButton = { TextButton(onClick = { confirmClear = false }) { Text("বাতিল") } }
        )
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
                    Text("পরীক্ষার ফলাফল", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(
                        text = "${toBanglaDigits(allRows.size)}টি পরীক্ষা দেওয়া হয়েছে",
                        color = c.textMuted,
                        fontSize = 11.5.sp
                    )
                }
                if (allRows.isNotEmpty()) {
                    TextButton(onClick = { confirmClear = true }) { Text("সব মুছুন", fontSize = 12.sp) }
                }
            }
        }

        if (allRows.isEmpty()) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
                modifier = Modifier.fillMaxSize().padding(32.dp)
            ) {
                Text("এখনো কোনো পরীক্ষা দেওয়া হয়নি", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "যেকোনো মডেল টেস্ট বা প্রশ্নপত্রের \"পরীক্ষা দিন\" ট্যাবে পরীক্ষা শেষ করলে ফলাফল এখানে জমা হবে।",
                    color = c.textSecondary,
                    fontSize = 13.sp,
                    lineHeight = 20.sp
                )
            }
            return@Column
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            TYPE_LABELS.forEach { (key, label) ->
                FilterChip(
                    selected = filter == key,
                    onClick = { filter = key; expandedKey = null },
                    label = { Text(label, fontSize = 12.sp) }
                )
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (rows.isEmpty()) {
                item(key = "none") {
                    Text("এই ধরনের কোনো ফলাফল নেই।", color = c.textMuted, fontSize = 13.sp, modifier = Modifier.padding(8.dp))
                }
            } else {
                item(key = "summary") {
                    val avg = rows.sumOf { it.percentage } / rows.size
                    val best = rows.maxOf { it.percentage }
                    PaperCard(padding = 14.dp) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            SummaryTile("মোট পরীক্ষা", toBanglaDigits(rows.size), Modifier.weight(1f))
                            SummaryTile("গড় স্কোর", "${toBanglaDigits(avg)}%", Modifier.weight(1f))
                            SummaryTile("সর্বোচ্চ", "${toBanglaDigits(best)}%", Modifier.weight(1f))
                        }
                    }
                }
            }

            if (filter == "all" || filter == "custom") {
                if (subjectStats.isNotEmpty()) {
                    item(key = "subjects") {
                        PaperCard(padding = 14.dp) {
                            Text("বিষয়ভিত্তিক সঠিকতা (কাস্টম পরীক্ষা)", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text("কম সঠিকতার বিষয় আগে দেখানো হয়েছে, ওগুলোতে বেশি অনুশীলন করুন।", color = c.textMuted, fontSize = 11.5.sp)
                            Spacer(Modifier.height(8.dp))
                            subjectStats.take(6).forEach { (subject, cor, tot) ->
                                val pct = cor * 100 / tot
                                Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                    Text(getSubjectLabel(subject), color = c.textPrimary, fontSize = 13.sp)
                                    Text(
                                        text = "${toBanglaDigits(pct)}% (${toBanglaDigits(cor)}/${toBanglaDigits(tot)})",
                                        color = percentColor(pct),
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 13.sp
                                    )
                                }
                                LinearProgressIndicator(
                                    progress = { pct / 100f },
                                    color = percentColor(pct),
                                    trackColor = c.accentSoft,
                                    modifier = Modifier.fillMaxWidth().padding(top = 3.dp, bottom = 8.dp)
                                )
                            }
                        }
                    }
                }
            }

            items(rows, key = { it.key }) { r ->
                val expanded = expandedKey == r.key
                PaperCard(padding = 12.dp) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(typeLabel(r.type), color = c.accentText, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                            Text(r.title, color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            Text(r.detail, color = c.textSecondary, fontSize = 12.sp)
                            Text(formatTaken(r.takenAt), color = c.textMuted, fontSize = 11.sp)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(
                                text = "${toBanglaDigits(r.percentage)}%",
                                color = percentColor(r.percentage),
                                fontWeight = FontWeight.Bold,
                                fontSize = 18.sp
                            )
                            Text(r.score, color = c.textMuted, fontSize = 11.5.sp)
                            IconButton(onClick = { deleteTarget = r }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Outlined.DeleteOutline, contentDescription = "মুছুন", tint = c.textMuted, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                    if (r.mistakeIds.isNotEmpty()) {
                        TextButton(onClick = { expandedKey = if (expanded) null else r.key }) {
                            Text(
                                text = if (expanded) "ভুল/বাদ প্রশ্ন লুকান" else "ভুল/বাদ ${toBanglaDigits(r.mistakeIds.size)}টি প্রশ্ন দেখুন",
                                fontSize = 12.5.sp
                            )
                        }
                    }
                }
                if (expanded) {
                    if (reviewLoading) {
                        Text("প্রশ্ন লোড হচ্ছে...", color = c.textMuted, fontSize = 12.sp, modifier = Modifier.padding(8.dp))
                    } else if (reviewQuestions.isEmpty()) {
                        Text("এই প্রশ্নগুলো এখন ক্যাশে পাওয়া যায়নি।", color = c.textMuted, fontSize = 12.sp, modifier = Modifier.padding(8.dp))
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(top = 10.dp)) {
                            reviewQuestions.forEachIndexed { i, q ->
                                QuestionCard(
                                    question = q,
                                    indexNumber = i + 1,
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
        }
    }
}

@Composable
private fun SummaryTile(label: String, value: String, modifier: Modifier = Modifier) {
    val c = LocalPoralekhaColors.current
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
            .background(c.bgSurfaceAlt, RoundedCornerShape(8.dp))
            .padding(vertical = 10.dp, horizontal = 6.dp)
    ) {
        Text(value, color = c.accentText, fontWeight = FontWeight.Bold, fontSize = 17.sp)
        Text(label, color = c.textMuted, fontSize = 11.sp)
    }
}

@Composable
private fun percentColor(pct: Int): Color {
    val c = LocalPoralekhaColors.current
    return when {
        pct >= 70 -> c.answerText
        pct >= 40 -> c.accentText
        else -> c.highlightText
    }
}

/** Attempts store "yyyy-MM-dd'T'HH:mm:ss'Z'" (UTC); show it in the device's local time. */
private fun formatTaken(iso: String): String {
    val parsed = runCatching {
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.parse(iso)
    }.getOrNull() ?: return iso
    return toBanglaDigits(SimpleDateFormat("dd/MM/yyyy hh:mm a", Locale.US).format(Date(parsed.time)))
}
