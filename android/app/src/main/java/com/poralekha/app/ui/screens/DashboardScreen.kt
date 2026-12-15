package com.poralekha.app.ui.screens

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccountBalance
import androidx.compose.material.icons.outlined.Analytics
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Keyboard
import androidx.compose.material.icons.outlined.LocalFireDepartment
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.model.StudyPlan
import com.poralekha.app.data.model.TypingLogEntry
import com.poralekha.app.data.model.WeekData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.data.repository.SyncState
import com.poralekha.app.ui.components.DashboardSkeleton
import com.poralekha.app.ui.components.EmptyCacheState
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.PillBadge
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.toBanglaDigits
import com.poralekha.app.util.todayIsoDate
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun DashboardScreen(
    studyPlan: StudyPlan?,
    weeks: List<WeekData>,
    progress: ProgressData,
    isOnline: Boolean,
    syncState: SyncState,
    repository: PoralekhaRepository,
    onOpenWeek: (Int) -> Unit,
    onOpenAnalysis: () -> Unit,
    onOpenBank: () -> Unit,
    onOpenBookmarks: () -> Unit,
    onOpenExam: () -> Unit,
    onOpenResults: () -> Unit,
    onOpenSyllabus: () -> Unit,
    onSyncNow: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    var settled by remember { mutableStateOf(false) }
    androidx.compose.runtime.LaunchedEffect(Unit) {
        delay(1800)
        settled = true
    }

    if (studyPlan == null && weeks.isEmpty()) {
        if (!settled || syncState.isSyncing || (isOnline && syncState.lastError == null)) {
            DashboardSkeleton()
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                EmptyCacheState(
                    title = "স্টাডি প্ল্যান লোড হয়নি",
                    subtitle = if (isOnline) "প্রথমবার ডেটা ডাউনলোড হলে অফলাইনেও সব পড়তে পারবেন।" else "প্রথমবার ইন্টারনেট চালু করে ডেটা ডাউনলোড করে নিন।",
                    isOnline = isOnline,
                    isSyncing = syncState.isSyncing,
                    onSyncNow = onSyncNow
                )
            }
        }
        return
    }

    val weekMap = remember(weeks) { weeks.associateBy { it.week } }

    // Stats calculation
    val stats = remember(weeks, progress, studyPlan) {
        var totalTopics = 0
        var completedTopics = 0
        var completedWeeks = 0
        var totalMcqs = 0

        for (w in weeks) {
            totalMcqs += w.sections.sumOf { it.mcqs.size } + w.modelTest.questions.size
            var weekDone = 0
            for (s in w.sections) {
                totalTopics++
                if (progress.topics["${w.week}:${s.key}"]?.completed == true) {
                    completedTopics++
                    weekDone++
                }
            }
            val manuallyDone = progress.weeks[w.week.toString()]?.completed == true
            if (manuallyDone || (w.sections.isNotEmpty() && weekDone == w.sections.size)) {
                completedWeeks++
            }
        }
        val pct = if (totalTopics > 0) (completedTopics * 100) / totalTopics else 0
        val totalTests = progress.modelTestAttempts.size + progress.bankTestAttempts.size + progress.customTestAttempts.size
        DashboardStats(totalTopics, completedTopics, completedWeeks, studyPlan?.totalWeeks ?: 24, totalMcqs, pct, totalTests)
    }

    // Next incomplete week to continue
    val nextWeek = remember(weeks, progress) {
        weeks.firstOrNull { w ->
            val manual = progress.weeks[w.week.toString()]?.completed == true
            val allSecDone = w.sections.isNotEmpty() && w.sections.all { s ->
                progress.topics["${w.week}:${s.key}"]?.completed == true
            }
            !manual && !allSecDone
        }
    }

    // Typing habit state
    val today = remember { todayIsoDate() }
    val todayLog = progress.typingLogs.find { it.date == today }
    var bnWpm by remember(todayLog) { mutableStateOf(todayLog?.banglaWpm?.toString() ?: "") }
    var enWpm by remember(todayLog) { mutableStateOf(todayLog?.englishWpm?.toString() ?: "") }

    val expandedMonths = remember {
        mutableStateMapOf<Int, Boolean>().apply {
            put(nextWeek?.month ?: 1, true)
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Hero Progress Card
        item {
            PaperCard(padding = 16.dp) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = studyPlan?.examTarget ?: "সরকারি চাকরি ও ব্যাংক প্রস্তুতি",
                            color = c.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = "${toBanglaDigits(stats.completedWeeks)}/${toBanglaDigits(stats.totalWeeks)} সপ্তাহ • ${toBanglaDigits(stats.completedTopics)}/${toBanglaDigits(stats.totalTopics)} টপিক সম্পন্ন",
                            color = c.textMuted,
                            fontSize = 12.5.sp
                        )
                    }
                    PillBadge(text = "${toBanglaDigits(stats.overallPct)}%")
                }

                Spacer(Modifier.height(10.dp))
                LinearProgressIndicator(
                    progress = { (stats.overallPct / 100f).coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(8.dp)),
                    color = c.accent,
                    trackColor = c.accentSoft
                )

                Spacer(Modifier.height(12.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    StatMiniTile("মোট প্রশ্ন", toBanglaDigits(stats.totalMcqs), Modifier.weight(1f))
                    StatMiniTile("বুকমার্ক", toBanglaDigits(progress.bookmarks.size), Modifier.weight(1f))
                    StatMiniTile("মডেল টেস্ট", toBanglaDigits(stats.totalTests), Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).clickable(onClick = onOpenResults), tappable = true)
                }
                TextButton(onClick = onOpenResults, modifier = Modifier.fillMaxWidth()) {
                    Text("পরীক্ষার ফলাফল ও ইতিহাস দেখুন", fontSize = 12.5.sp)
                }
            }
        }

        // 2. Continue where you left off
        if (nextWeek != null) {
            item {
                val nextSection = nextWeek.sections.firstOrNull { s ->
                    progress.topics["${nextWeek.week}:${s.key}"]?.completed != true
                } ?: nextWeek.sections.firstOrNull()

                PaperCard(
                    padding = 14.dp,
                    borderColor = c.accent.copy(alpha = 0.5f),
                    backgroundColor = c.accentSoft,
                    onClick = { onOpenWeek(nextWeek.week) }
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "পড়া চালিয়ে যান • সপ্তাহ ${toBanglaDigits(nextWeek.week)}",
                                color = c.accentText,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.5.sp
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = nextSection?.let { "${it.title}: ${it.topic}" } ?: nextWeek.title,
                                color = c.textSecondary,
                                fontSize = 13.sp,
                                maxLines = 2
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(c.accent)
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.PlayArrow,
                                contentDescription = "শুরু করুন",
                                tint = Color.White
                            )
                        }
                    }
                }
            }
        }

        // 3. Quick Shortcuts Grid (2x2)
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    QuickActionCard(
                        title = "টপিক বিশ্লেষণ",
                        subtitle = "গুরুত্ব ও নম্বর বণ্টন",
                        icon = Icons.Outlined.Analytics,
                        onClick = onOpenAnalysis,
                        modifier = Modifier.weight(1f)
                    )
                    QuickActionCard(
                        title = "ব্যাংক প্রস্তুতি",
                        subtitle = "মডিউল, লিখিত ও ভাইভা",
                        icon = Icons.Outlined.AccountBalance,
                        onClick = onOpenBank,
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    QuickActionCard(
                        title = "বুকমার্ক প্রশ্ন",
                        subtitle = if (progress.bookmarks.isEmpty()) "এখনো কিছু নেই" else "${toBanglaDigits(progress.bookmarks.size)}টি সংরক্ষিত",
                        icon = Icons.Outlined.Bookmark,
                        onClick = onOpenBookmarks,
                        modifier = Modifier.weight(1f)
                    )
                    QuickActionCard(
                        title = "কাস্টম পরীক্ষা",
                        subtitle = "নিজের মতো মডেল টেস্ট",
                        icon = Icons.Outlined.Quiz,
                        onClick = onOpenExam,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // BCS syllabus tracker
        item {
            val syllabusTotal = com.poralekha.app.data.BcsSyllabus.allTopicIds.size
            val syllabusDone = bcsSyllabusDone(progress)
            QuickActionCard(
                title = "বিসিএস সিলেবাস ট্র্যাকার",
                subtitle = "${toBanglaDigits(syllabusDone)}/${toBanglaDigits(syllabusTotal)} টপিক সম্পন্ন • ২০০ নম্বরের সিলেবাস",
                icon = Icons.Outlined.CheckCircle,
                onClick = onOpenSyllabus,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // 4. Daily Typing Habit Card
        item {
            val isDoneToday = todayLog?.completed == true
            val streakCount = progress.typingLogs.count { it.completed }
            PaperCard(padding = 14.dp) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Keyboard,
                            contentDescription = null,
                            tint = c.accentText,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "দৈনিক টাইপিং অনুশীলন",
                            color = c.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.5.sp
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.LocalFireDepartment,
                            contentDescription = null,
                            tint = c.trapBorder,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(3.dp))
                        Text(
                            text = "${toBanglaDigits(streakCount)} দিন",
                            color = c.trapText,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedTextField(
                        value = bnWpm,
                        onValueChange = { bnWpm = it.filter { ch -> ch.isDigit() } },
                        label = { Text("বাংলা WPM", fontSize = 11.sp) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = enWpm,
                        onValueChange = { enWpm = it.filter { ch -> ch.isDigit() } },
                        label = { Text("ইংরেজি WPM", fontSize = 11.sp) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            scope.launch {
                                repository.logTyping(
                                    TypingLogEntry(
                                        date = today,
                                        completed = !isDoneToday,
                                        banglaWpm = bnWpm.toIntOrNull(),
                                        englishWpm = enWpm.toIntOrNull()
                                    )
                                )
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isDoneToday) c.answerBorder else c.accent
                        ),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp)
                    ) {
                        Text(if (isDoneToday) "সম্পন্ন" else "সেভ", fontSize = 12.sp)
                    }
                }
            }
        }

        // 5. 24-Week Study Plan grouped by Month
        item {
            Text(
                text = "২৪ সপ্তাহের স্টাডি প্ল্যান",
                color = c.textPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        val months = studyPlan?.studyPlan ?: emptyList()
        months.forEach { month ->
            val isExpanded = expandedMonths[month.month] ?: false
            val monthWeeks = month.weeks
            val doneWeeksInMonth = monthWeeks.count { wItem ->
                val wd = weekMap[wItem.week]
                progress.weeks[wItem.week.toString()]?.completed == true ||
                    (wd != null && wd.sections.isNotEmpty() && wd.sections.all { s ->
                        progress.topics["${wd.week}:${s.key}"]?.completed == true
                    })
            }

            item(key = "month_hdr_${month.month}", contentType = "month_header") {
                PaperCard(
                    padding = 14.dp,
                    onClick = { expandedMonths[month.month] = !isExpanded }
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "মাস ${toBanglaDigits(month.month)}: ${month.theme}",
                                color = c.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp
                            )
                            Text(
                                text = "${toBanglaDigits(doneWeeksInMonth)}/${toBanglaDigits(monthWeeks.size)} সপ্তাহ সম্পন্ন",
                                color = c.textMuted,
                                fontSize = 12.sp
                            )
                        }
                        Icon(
                            imageVector = if (isExpanded) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore,
                            contentDescription = null,
                            tint = c.textSecondary
                        )
                    }
                }
            }

            if (isExpanded) {
                items(
                    count = monthWeeks.size,
                    key = { idx -> "week_card_${monthWeeks[idx].week}" },
                    contentType = { "week_card" }
                ) { idx ->
                    val wItem = monthWeeks[idx]
                    val wd = weekMap[wItem.week]
                    val secTotal = wd?.sections?.size ?: 0
                    val secDone = wd?.sections?.count { s ->
                        progress.topics["${wd.week}:${s.key}"]?.completed == true
                    } ?: 0
                    val isComplete = progress.weeks[wItem.week.toString()]?.completed == true ||
                        (secTotal > 0 && secDone == secTotal)

                    PaperCard(
                        padding = 12.dp,
                        backgroundColor = if (isComplete) c.answerBg else c.bgSurfaceAlt,
                        borderColor = if (isComplete) c.answerBorder.copy(alpha = 0.5f) else c.borderSubtle,
                        onClick = { onOpenWeek(wItem.week) }
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(
                                    imageVector = if (isComplete) Icons.Outlined.CheckCircle else Icons.Outlined.RadioButtonUnchecked,
                                    contentDescription = null,
                                    tint = if (isComplete) c.answerBorder else c.textMuted,
                                    modifier = Modifier
                                        .size(20.dp)
                                        .clickable {
                                            scope.launch {
                                                repository.setWeekStatus(wItem.week, !isComplete)
                                            }
                                        }
                                )
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = wd?.title?.ifBlank { "সপ্তাহ ${toBanglaDigits(wItem.week)}" }
                                            ?: "সপ্তাহ ${toBanglaDigits(wItem.week)}",
                                        color = c.textPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp
                                    )
                                    val subtitle = wItem.focus ?: wItem.subjects?.let {
                                        listOf(it.bangla, it.english, it.math).filter { s -> s.isNotBlank() }.joinToString(" • ")
                                    } ?: ""
                                    if (subtitle.isNotBlank()) {
                                        Text(
                                            text = subtitle,
                                            color = c.textMuted,
                                            fontSize = 12.sp,
                                            maxLines = 2
                                        )
                                    }
                                    if (secTotal > 0) {
                                        Text(
                                            text = "${toBanglaDigits(secDone)}/${toBanglaDigits(secTotal)} বিষয় সম্পন্ন",
                                            color = c.accentText,
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(top = 2.dp)
                                        )
                                    }
                                }
                            }
                            Icon(
                                imageVector = Icons.Outlined.ChevronRight,
                                contentDescription = null,
                                tint = c.textMuted
                            )
                        }
                    }
                }
            }
        }
    }
}

private data class DashboardStats(
    val totalTopics: Int,
    val completedTopics: Int,
    val completedWeeks: Int,
    val totalWeeks: Int,
    val totalMcqs: Int,
    val overallPct: Int,
    val totalTests: Int
)

@Composable
private fun StatMiniTile(label: String, value: String, modifier: Modifier = Modifier, tappable: Boolean = false) {
    val c = LocalPoralekhaColors.current
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(c.bgSurfaceAlt)
            .padding(vertical = 8.dp, horizontal = 6.dp)
    ) {
        Text(
            text = value,
            color = c.accentText,
            fontWeight = FontWeight.Bold,
            fontSize = 15.sp
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = label,
                color = c.textMuted,
                fontSize = 11.sp
            )
            if (tappable) {
                Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = c.textMuted, modifier = Modifier.size(14.dp))
            }
        }
    }
}

@Composable
private fun QuickActionCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    PaperCard(modifier = modifier, padding = 12.dp, onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(34.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(c.accentSoft)
            ) {
                Icon(icon, contentDescription = null, tint = c.accentText, modifier = Modifier.size(18.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(title, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 13.5.sp, maxLines = 1)
                Text(subtitle, color = c.textMuted, fontSize = 11.sp, maxLines = 1)
            }
        }
    }
}
