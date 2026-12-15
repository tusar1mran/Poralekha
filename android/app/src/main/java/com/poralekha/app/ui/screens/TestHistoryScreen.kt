package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.formatScore
import com.poralekha.app.util.getSubjectLabel
import com.poralekha.app.util.toBanglaDigits
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private data class ResultRow(
    val kind: String,
    val title: String,
    val takenAt: String,
    val score: String,
    val percentage: Int,
    val detail: String
)

/** Every finished model test / paper exam / custom exam in one list, newest first. */
@Composable
fun TestHistoryScreen(progress: ProgressData, onBack: () -> Unit) {
    val c = LocalPoralekhaColors.current

    val rows = remember(progress.modelTestAttempts, progress.bankTestAttempts, progress.customTestAttempts) {
        val list = mutableListOf<ResultRow>()
        progress.modelTestAttempts.forEach {
            list += ResultRow(
                kind = "সাপ্তাহিক মডেল টেস্ট",
                title = "সপ্তাহ ${toBanglaDigits(it.week)} — মডেল টেস্ট",
                takenAt = it.takenAt,
                score = "${toBanglaDigits(it.score)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = "সঠিক: ${toBanglaDigits(it.score)} • ভুল/বাদ: ${toBanglaDigits((it.total - it.score).coerceAtLeast(0))}"
            )
        }
        progress.bankTestAttempts.forEach {
            list += ResultRow(
                kind = "প্রশ্নপত্র / ব্যাংক মডেল টেস্ট",
                title = it.title.ifBlank { "মডেল টেস্ট" },
                takenAt = it.takenAt,
                score = "${formatScore(it.finalScore)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = "সঠিক: ${toBanglaDigits(it.correct)} • ভুল: ${toBanglaDigits(it.wrong)} • বাদ: ${toBanglaDigits(it.unanswered)}"
            )
        }
        progress.customTestAttempts.forEach {
            list += ResultRow(
                kind = "কাস্টম পরীক্ষা",
                title = it.title.ifBlank { "কাস্টম পরীক্ষা" },
                takenAt = it.takenAt,
                score = "${formatScore(it.finalScore)}/${toBanglaDigits(it.total)}",
                percentage = it.percentage,
                detail = "সঠিক: ${toBanglaDigits(it.correct)} • ভুল: ${toBanglaDigits(it.wrong)} • বাদ: ${toBanglaDigits(it.unanswered)}"
            )
        }
        list.sortedByDescending { it.takenAt }
    }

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
                        text = "${toBanglaDigits(rows.size)}টি পরীক্ষা দেওয়া হয়েছে",
                        color = c.textMuted,
                        fontSize = 11.5.sp
                    )
                }
            }
        }

        if (rows.isEmpty()) {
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

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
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

            if (subjectStats.isNotEmpty()) {
                item(key = "subjects") {
                    PaperCard(padding = 14.dp) {
                        Text("বিষয়ভিত্তিক সঠিকতা (কাস্টম পরীক্ষা)", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text("কম সঠিকতার বিষয় আগে দেখানো হয়েছে, ওগুলোতে বেশি অনুশীলন করুন।", color = c.textMuted, fontSize = 11.5.sp)
                        Spacer(Modifier.height(8.dp))
                        subjectStats.take(6).forEach { (subject, cor, tot) ->
                            val pct = cor * 100 / tot
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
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

            items(rows, key = { "${it.kind}_${it.takenAt}_${it.title}_${it.score}" }) { r ->
                PaperCard(padding = 12.dp) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(r.kind, color = c.accentText, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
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
            .background(c.bgSurfaceAlt, androidx.compose.foundation.shape.RoundedCornerShape(8.dp))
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
