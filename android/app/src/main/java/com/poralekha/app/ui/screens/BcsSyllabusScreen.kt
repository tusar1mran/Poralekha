package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.BcsSyllabus
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.launch

/** Number of syllabus topics ticked off, for the dashboard card. */
fun bcsSyllabusDone(progress: ProgressData): Int =
    BcsSyllabus.allTopicIds.count { progress.bankChecklist[it] == true }

/** BCS preliminary syllabus as a tickable checklist, grouped by subject. */
@Composable
fun BcsSyllabusScreen(progress: ProgressData, repository: PoralekhaRepository, onBack: () -> Unit) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var expandedKey by remember { mutableStateOf<String?>(null) }

    val total = BcsSyllabus.allTopicIds.size
    val done = bcsSyllabusDone(progress)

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
                    Text("বিসিএস প্রিলিমিনারি সিলেবাস", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("২০০ নম্বর • ${toBanglaDigits(BcsSyllabus.subjects.size)}টি বিষয়", color = c.textMuted, fontSize = 11.5.sp)
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item(key = "overall") {
                PaperCard(padding = 14.dp) {
                    Row(
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("মোট অগ্রগতি", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text(
                            "${toBanglaDigits(done)}/${toBanglaDigits(total)} টপিক",
                            color = c.accentText,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    LinearProgressIndicator(
                        progress = { if (total > 0) done / total.toFloat() else 0f },
                        color = c.accent,
                        trackColor = c.accentSoft,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(BcsSyllabus.SOURCE_NOTE, color = c.textMuted, fontSize = 11.5.sp, lineHeight = 17.sp)
                }
            }

            items(BcsSyllabus.subjects, key = { it.key }) { subject ->
                val expanded = expandedKey == subject.key
                val subjectDone = subject.topics.count { progress.bankChecklist[it.id] == true }
                PaperCard(padding = 0.dp) {
                    Column {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { expandedKey = if (expanded) null else subject.key }
                                .padding(14.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(subject.title, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                Text(
                                    "${toBanglaDigits(subject.marks)} নম্বর • ${toBanglaDigits(subjectDone)}/${toBanglaDigits(subject.topics.size)} টপিক",
                                    color = c.textSecondary,
                                    fontSize = 12.sp
                                )
                                Spacer(Modifier.height(6.dp))
                                LinearProgressIndicator(
                                    progress = { subjectDone / subject.topics.size.toFloat() },
                                    color = c.accent,
                                    trackColor = c.accentSoft,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                            Spacer(Modifier.width(8.dp))
                            Icon(
                                imageVector = if (expanded) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore,
                                contentDescription = if (expanded) "লুকান" else "দেখান",
                                tint = c.textSecondary
                            )
                        }
                        if (expanded) {
                            if (subject.note != null) {
                                Text(
                                    subject.note,
                                    color = c.textMuted,
                                    fontSize = 11.5.sp,
                                    lineHeight = 17.sp,
                                    modifier = Modifier.padding(start = 14.dp, end = 14.dp, bottom = 6.dp)
                                )
                            }
                            subject.topics.forEach { topic ->
                                val checked = progress.bankChecklist[topic.id] == true
                                Row(
                                    verticalAlignment = Alignment.Top,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { scope.launch { repository.toggleBankChecklist(topic.id, !checked) } }
                                        .padding(horizontal = 14.dp, vertical = 9.dp)
                                ) {
                                    Icon(
                                        imageVector = if (checked) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonUnchecked,
                                        contentDescription = if (checked) "সম্পন্ন" else "অসম্পন্ন",
                                        tint = if (checked) c.answerText else c.textMuted,
                                        modifier = Modifier.size(22.dp)
                                    )
                                    Spacer(Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = topic.title,
                                            color = if (checked) c.textMuted else c.textPrimary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.5.sp,
                                            lineHeight = 20.sp
                                        )
                                        val sub = listOfNotNull(
                                            topic.marks?.let { "${toBanglaDigits(it)} নম্বর" },
                                            topic.detail
                                        ).joinToString(" • ")
                                        if (sub.isNotBlank()) {
                                            Text(sub, color = c.textMuted, fontSize = 11.5.sp, lineHeight = 17.sp)
                                        }
                                    }
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                        }
                    }
                }
            }
        }
    }
}
