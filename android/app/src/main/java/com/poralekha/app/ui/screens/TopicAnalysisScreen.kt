package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.model.TopicAnalysisData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.CardListSkeleton
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.PillBadge
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun TopicAnalysisScreen(
    analysis: TopicAnalysisData?,
    progress: ProgressData,
    repository: PoralekhaRepository,
    onOpenWeek: (Int) -> Unit,
    onBack: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var selectedSubject by remember { mutableStateOf("") }
    var selectedPriority by remember { mutableStateOf("") }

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
                        text = analysis?.title ?: "গুরুত্বপূর্ণ টপিক বিশ্লেষণ",
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    if (!analysis?.subtitle.isNullOrBlank()) {
                        Text(analysis!!.subtitle, color = c.textMuted, fontSize = 11.5.sp, maxLines = 1)
                    }
                }
            }
        }

        var settled by remember { mutableStateOf(false) }
        androidx.compose.runtime.LaunchedEffect(Unit) {
            delay(800)
            settled = true
        }

        if (analysis == null) {
            if (!settled) {
                CardListSkeleton()
            } else {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("টপিক বিশ্লেষণ ডেটা এখনো ক্যাশে নেই।", color = c.textMuted)
                }
            }
            return
        }

        val filtered = remember(analysis, selectedSubject, selectedPriority) {
            analysis.topics.filter { item ->
                (selectedSubject.isEmpty() || item.subject == selectedSubject) &&
                    (selectedPriority.isEmpty() || item.priority == selectedPriority)
            }
        }
        val completedCount = filtered.count { progress.analysisCompleted[it.id] == true }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Subject filters
            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.horizontalScroll(rememberScrollState())
                ) {
                    FilterChip(
                        selected = selectedSubject.isEmpty(),
                        onClick = { selectedSubject = "" },
                        label = { Text("সব বিষয়") }
                    )
                    analysis.subjects.forEach { subj ->
                        FilterChip(
                            selected = selectedSubject == subj.key,
                            onClick = { selectedSubject = subj.key },
                            label = { Text(subj.shortLabel.ifBlank { subj.label }) }
                        )
                    }
                }
            }

            // Priority filters
            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.horizontalScroll(rememberScrollState())
                ) {
                    listOf(
                        "" to "সব গুরুত্ব",
                        "must" to "অবশ্যই পড়ুন",
                        "important" to "গুরুত্বপূর্ণ",
                        "moderate" to "মাঝারি",
                        "skip" to "কম গুরুত্বপূর্ণ"
                    ).forEach { (key, label) ->
                        FilterChip(
                            selected = selectedPriority == key,
                            onClick = { selectedPriority = key },
                            label = { Text(label, fontSize = 12.sp) }
                        )
                    }
                }
            }

            // Summary strip
            item {
                Text(
                    text = "সম্পন্ন: ${toBanglaDigits(completedCount)} / ${toBanglaDigits(filtered.size)}টি টপিক",
                    color = c.accentText,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
            }

            items(filtered, key = { it.id }) { topic ->
                val done = progress.analysisCompleted[topic.id] == true
                val (pLabel, pBg, pFg) = when (topic.priority) {
                    "must" -> Triple("অবশ্যই পড়ুন", c.highlightBg, c.highlightText)
                    "important" -> Triple("গুরুত্বপূর্ণ", c.trapBg, c.trapText)
                    "moderate" -> Triple("মাঝারি", c.ruleBg, c.ruleText)
                    else -> Triple("কম গুরুত্বপূর্ণ", c.bgSurfaceAlt, c.textMuted)
                }

                PaperCard(
                    padding = 12.dp,
                    backgroundColor = if (done) c.answerBg else c.bgSurface
                ) {
                    Row(verticalAlignment = Alignment.Top) {
                        Checkbox(
                            checked = done,
                            onCheckedChange = { checked ->
                                scope.launch { repository.toggleAnalysisTopic(topic.id, checked) }
                            }
                        )
                        Spacer(Modifier.width(4.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                PillBadge(text = pLabel, bgColor = pBg, textColor = pFg)
                                if (topic.expectedMarks.isNotBlank()) {
                                    Text(
                                        text = "নম্বর: ${topic.expectedMarks}",
                                        color = c.textMuted,
                                        fontSize = 11.5.sp
                                    )
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = topic.title,
                                color = c.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                            if (topic.focusNote.isNotBlank()) {
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = topic.focusNote,
                                    color = c.textSecondary,
                                    fontSize = 13.sp,
                                    lineHeight = 20.sp
                                )
                            }
                            if (topic.weekRefs.isNotEmpty()) {
                                Spacer(Modifier.height(8.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    topic.weekRefs.forEach { wk ->
                                        PillBadge(
                                            text = "সপ্তাহ ${toBanglaDigits(wk)}",
                                            modifier = Modifier.clickable { onOpenWeek(wk) }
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
}
