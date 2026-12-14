package com.poralekha.app.ui.screens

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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.Exam
import com.poralekha.app.data.model.ExamSet
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.EmptyCacheState
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.QuestionCard
import com.poralekha.app.ui.components.QuestionListSkeleton
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun QuestionBankScreen(
    exams: List<Exam>,
    examSets: List<ExamSet>,
    progress: ProgressData,
    initialBookmarkedOnly: Boolean,
    repository: PoralekhaRepository,
    onOpenExam: (String) -> Unit,
    onSyncNow: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val totalIndexed by repository.totalQuestionCount.collectAsState(initial = 0)
    val isOnline by repository.isOnline.collectAsState()
    val syncState by repository.syncState.collectAsState()

    var query by remember { mutableStateOf("") }
    var selectedSubject by remember { mutableStateOf("") }
    var selectedYear by remember { mutableIntStateOf(0) }
    var bookmarkedOnly by remember(initialBookmarkedOnly) { mutableStateOf(initialBookmarkedOnly) }
    var guideMode by remember(progress.settings.showAnswersByDefault) {
        mutableStateOf(progress.settings.showAnswersByDefault)
    }
    var visibleLimit by remember { mutableIntStateOf(25) }

    var availableYears by remember { mutableStateOf<List<Int>>(emptyList()) }
    var shownQuestions by remember { mutableStateOf<List<MCQQuestion>>(emptyList()) }
    var totalMatched by remember { mutableIntStateOf(0) }
    var isLoading by remember { mutableStateOf(true) }
    var indexReady by remember { mutableStateOf(false) }

    // Ensure SQLite question index is built on background thread
    LaunchedEffect(Unit) {
        repository.ensureQuestionIndexBuilt()
        availableYears = repository.getAvailableYears()
        indexReady = true
    }

    LaunchedEffect(totalIndexed) {
        if (totalIndexed > 0 && availableYears.isEmpty()) {
            availableYears = repository.getAvailableYears()
        }
    }

    // Debounced SQLite query off Main thread -> 0 OOM, 0 CursorWindow crash, 0 UI lag!
    LaunchedEffect(totalIndexed, query, selectedSubject, selectedYear, bookmarkedOnly, progress.bookmarks, visibleLimit) {
        if (query.isNotEmpty()) delay(220)
        isLoading = true
        val res = repository.searchQuestions(
            subject = selectedSubject,
            year = selectedYear,
            query = query,
            bookmarkedOnly = bookmarkedOnly,
            bookmarkIds = progress.bookmarks,
            limit = visibleLimit
        )
        shownQuestions = res.items
        totalMatched = res.totalMatched
        isLoading = false
    }

    if (totalIndexed == 0) {
        if (!indexReady || isLoading || syncState.isSyncing || (isOnline && syncState.lastError == null)) {
            QuestionListSkeleton()
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                EmptyCacheState(
                    title = "প্রশ্নব্যাংক এখনো খালি",
                    subtitle = "একবার অনলাইনে সিঙ্ক করলেই হাজার হাজার প্রশ্ন অফলাইনে সেভ হয়ে যাবে।",
                    isOnline = isOnline,
                    isSyncing = syncState.isSyncing,
                    onSyncNow = onSyncNow
                )
            }
        }
        return
    }

    val bookmarkSet = remember(progress.bookmarks) { progress.bookmarks.toSet() }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Exam-wise past paper quick strip
        if (exams.isNotEmpty()) {
            item(key = "exam_strip", contentType = "strip") {
                Column {
                    Text("পরীক্ষাভিত্তিক প্রশ্নব্যাংক", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Spacer(Modifier.height(6.dp))
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.horizontalScroll(rememberScrollState())
                    ) {
                        exams.forEach { exam ->
                            val cnt = examSets.count { it.examId == exam.id }
                            PaperCard(
                                padding = 10.dp,
                                modifier = Modifier.width(150.dp),
                                onClick = { onOpenExam(exam.id) }
                            ) {
                                Text(
                                    exam.shortName.ifBlank { exam.name },
                                    color = c.accentText,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.5.sp,
                                    maxLines = 1
                                )
                                Text("${toBanglaDigits(cnt)}টি প্রশ্নপত্র", color = c.textMuted, fontSize = 11.5.sp)
                            }
                        }
                    }
                }
            }
        }

        // Search box
        item(key = "search_bar", contentType = "search") {
            OutlinedTextField(
                value = query,
                onValueChange = {
                    query = it
                    visibleLimit = 25
                },
                placeholder = { Text("প্রশ্ন, টপিক, সাল বা প্রতিষ্ঠান খুঁজুন...") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                trailingIcon = {
                    if (query.isNotEmpty()) {
                        IconButton(onClick = { query = "" }) {
                            Icon(Icons.Outlined.Clear, contentDescription = "মুছুন")
                        }
                    }
                },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Subject filter chips
        item(key = "subject_chips", contentType = "chips") {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.horizontalScroll(rememberScrollState())
            ) {
                listOf(
                    "" to "সব বিষয়",
                    "bangla" to "বাংলা",
                    "english" to "ইংরেজি",
                    "math" to "গণিত",
                    "gk_and_ict" to "GK ও ICT",
                    "banking_economy" to "ব্যাংকিং"
                ).forEach { (key, label) ->
                    FilterChip(
                        selected = selectedSubject == key,
                        onClick = {
                            selectedSubject = key
                            visibleLimit = 25
                        },
                        label = { Text(label, fontSize = 12.sp) }
                    )
                }
            }
        }

        // Mode + Bookmarks + Year chips
        item(key = "meta_chips", contentType = "chips") {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.horizontalScroll(rememberScrollState())
            ) {
                FilterChip(
                    selected = bookmarkedOnly,
                    onClick = {
                        bookmarkedOnly = !bookmarkedOnly
                        visibleLimit = 25
                    },
                    leadingIcon = { Icon(Icons.Outlined.Bookmark, contentDescription = null) },
                    label = { Text("বুকমার্ক (${toBanglaDigits(bookmarkSet.size)})", fontSize = 12.sp) }
                )
                FilterChip(
                    selected = guideMode,
                    onClick = { guideMode = !guideMode },
                    label = { Text(if (guideMode) "গাইড মোড" else "প্র্যাকটিস মোড", fontSize = 12.sp) }
                )
                availableYears.forEach { yr ->
                    FilterChip(
                        selected = selectedYear == yr,
                        onClick = {
                            selectedYear = if (selectedYear == yr) 0 else yr
                            visibleLimit = 25
                        },
                        label = { Text(toBanglaDigits(yr), fontSize = 12.sp) }
                    )
                }
            }
        }

        // Count & Reset
        item(key = "count_row", contentType = "meta") {
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "মোট ${toBanglaDigits(totalMatched)}টি প্রশ্ন পাওয়া গেছে",
                    color = c.textMuted,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium
                )
                if (query.isNotEmpty() || selectedSubject.isNotEmpty() || selectedYear > 0 || bookmarkedOnly) {
                    Text(
                        text = "ফিল্টার রিসেট",
                        color = c.accentText,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable {
                            query = ""
                            selectedSubject = ""
                            selectedYear = 0
                            bookmarkedOnly = false
                            visibleLimit = 25
                        }
                    )
                }
            }
        }

        if (isLoading && shownQuestions.isEmpty()) {
            item(key = "loading") {
                Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = c.accent)
                }
            }
        } else {
            itemsIndexed(
                items = shownQuestions,
                key = { _, q -> q.id },
                contentType = { _, _ -> "question_card" }
            ) { idx, q ->
                QuestionCard(
                    question = q,
                    indexNumber = idx + 1,
                    guideMode = guideMode,
                    optionColumns = progress.settings.optionColumns,
                    isBookmarked = q.id in bookmarkSet,
                    onToggleBookmark = { scope.launch { repository.toggleBookmark(q.id) } }
                )
            }

            if (shownQuestions.size < totalMatched) {
                item(key = "load_more", contentType = "button") {
                    OutlinedButton(
                        onClick = { visibleLimit += 25 },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("আরও প্রশ্ন লোড করুন (${toBanglaDigits(shownQuestions.size)}/${toBanglaDigits(totalMatched)})")
                    }
                }
            }
        }
    }
}
