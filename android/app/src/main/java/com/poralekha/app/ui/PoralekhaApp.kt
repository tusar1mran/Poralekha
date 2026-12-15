package com.poralekha.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Login
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.AssignmentTurnedIn
import androidx.compose.material.icons.outlined.AutoStories
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.CloudDone
import androidx.compose.material.icons.outlined.CloudDownload
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudUpload
import androidx.compose.material.icons.outlined.FilterList
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.material.icons.outlined.TrackChanges
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.remote.AuthSession
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.components.AuthDialog
import com.poralekha.app.ui.components.EditProfileDialog
import com.poralekha.app.ui.components.ProfileAvatar
import com.poralekha.app.ui.components.SyncBanner
import com.poralekha.app.ui.screens.BankHubScreen
import com.poralekha.app.ui.screens.BankModuleScreen
import com.poralekha.app.ui.screens.CustomExamScreen
import com.poralekha.app.ui.screens.DashboardScreen
import com.poralekha.app.ui.screens.ExamDetailScreen
import com.poralekha.app.ui.screens.ExamSetScreen
import com.poralekha.app.ui.screens.BcsSyllabusScreen
import com.poralekha.app.ui.screens.TestHistoryScreen
import com.poralekha.app.ui.screens.PrepareHubScreen
import com.poralekha.app.ui.screens.QuestionBankScreen
import com.poralekha.app.ui.screens.SettingsScreen
import com.poralekha.app.ui.screens.TopicAnalysisScreen
import com.poralekha.app.ui.screens.WeekViewerScreen
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.ui.theme.PoralekhaTheme
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import android.widget.Toast
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle

private data class BottomTab(
    val route: String,
    val label: String,
    val icon: ImageVector,
    val matchPrefixes: List<String>
)

private val BOTTOM_TABS = listOf(
    BottomTab("dashboard", "ড্যাশবোর্ড", Icons.Outlined.AutoStories, listOf("dashboard", "week", "analysis", "results", "syllabus")),
    BottomTab("prepare", "প্রস্তুতি", Icons.Outlined.TrackChanges, listOf("prepare", "bank", "examDetail", "examSet")),
    BottomTab("questions?bookmarked=false", "প্রশ্নব্যাংক", Icons.Outlined.FilterList, listOf("questions")),
    BottomTab("exam", "পরীক্ষা", Icons.Outlined.AssignmentTurnedIn, listOf("exam")),
    BottomTab("settings", "সেটিংস", Icons.Outlined.Settings, listOf("settings"))
)

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun PoralekhaApp(repository: PoralekhaRepository) {
    val scope = rememberCoroutineScope()
    val progress by repository.progress.collectAsState(initial = ProgressData())
    val studyPlan by repository.studyPlan.collectAsState(initial = null)
    val topicAnalysis by repository.topicAnalysis.collectAsState(initial = null)
    val bankOverview by repository.bankOverview.collectAsState(initial = null)
    val bankModelTests by repository.bankModelTests.collectAsState(initial = emptyList())
    val changelog by repository.changelog.collectAsState(initial = emptyList())
    val weeks by repository.weeks.collectAsState(initial = emptyList())
    val bankModules by repository.bankModules.collectAsState(initial = emptyList())
    val exams by repository.exams.collectAsState(initial = emptyList())
    val allExamSets by repository.allExamSets.collectAsState(initial = emptyList())
    val syncMeta by repository.syncMeta.collectAsState(initial = null)

    val triggerSync: () -> Unit = {
        scope.launch { repository.refreshFromCloud() }
    }

    // Pull-to-refresh state
    val appContext = LocalContext.current
    var pullRefreshing by remember { mutableStateOf(false) }
    val onPullRefresh: () -> Unit = {
        if (!pullRefreshing) {
            scope.launch {
                pullRefreshing = true
                try {
                    val ok = repository.refreshFromCloud()
                    if (!ok && !repository.isOnline.value) {
                        Toast.makeText(appContext, "অফলাইন — ইন্টারনেট এলে সিঙ্ক করুন", Toast.LENGTH_SHORT).show()
                    }
                } finally {
                    pullRefreshing = false
                }
            }
        }
    }

    // While the app is on screen and online, periodically check whether the cloud has new content.
    val lifecycleOwner = LocalLifecycleOwner.current
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                repository.checkForUpdates()
                delay(5 * 60 * 1000L)
            }
        }
    }
    // Also re-check right when connectivity returns.
    val onlineNow by repository.isOnline.collectAsState()
    LaunchedEffect(onlineNow) { if (onlineNow) repository.checkForUpdates() }

    var authDialogOpen by remember { mutableStateOf(false) }
    var accountDialogOpen by remember { mutableStateOf(false) }

    PoralekhaTheme(settings = progress.settings) {
        val c = LocalPoralekhaColors.current
        val navController = rememberNavController()
        val navBackStack by navController.currentBackStackEntryAsState()
        val currentRoute = navBackStack?.destination?.route ?: "dashboard"

        val isTopLevel = currentRoute in setOf("dashboard", "prepare", "questions?bookmarked={bookmarked}", "exam", "settings")

        Scaffold(
            containerColor = c.bgPage,
            topBar = {
                if (isTopLevel) {
                    Column(modifier = Modifier.background(c.bgSurface).statusBarsPadding()) {
                        Surface(color = c.bgSurface, border = BorderStroke(1.dp, c.borderSubtle)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 10.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(
                                        text = "পড়ালেখা",
                                        color = c.accentText,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 20.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "সরকারি চাকরি ও ব্যাংক প্রস্তুতি",
                                        color = c.textMuted,
                                        fontSize = 11.5.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    TopBarBookmarkButton(
                                        count = progress.bookmarks.size,
                                        onClick = {
                                            navController.navigate("questions?bookmarked=true") {
                                                launchSingleTop = true
                                            }
                                        }
                                    )
                                    TopBarSyncChip(repository = repository, onSyncNow = triggerSync)
                                    TopBarAuthChip(
                                        repository = repository,
                                        onOpenAuth = { authDialogOpen = true },
                                        onOpenAccount = { accountDialogOpen = true }
                                    )
                                }
                            }
                        }
                        TopBarSyncBanner(repository = repository, onSyncNow = triggerSync)
                        LocalProgressSyncPromptBanner(repository = repository)
                    }
                }
            },
            bottomBar = {
                // Material 3 rounded-top bottom bar matching Poralekha web AppShell
                Surface(
                    shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
                    color = c.bgSurface,
                    border = BorderStroke(1.dp, c.borderSubtle),
                    shadowElevation = 8.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 6.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceAround,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        BOTTOM_TABS.forEach { tab ->
                            // Compare the route's first segment exactly: a plain startsWith("exam")
                            // also matched "examDetail/…" and "examSet/…", lighting up the
                            // পরীক্ষা tab together with প্রস্তুতি.
                            var routeBase = currentRoute.substringBefore('/').substringBefore('?')
                            // examDetail/examSet are shared: opened from the question bank they
                            // belong to the প্রশ্নব্যাংক tab, otherwise to প্রস্তুতি.
                            if ((routeBase == "examDetail" || routeBase == "examSet") &&
                                navBackStack?.arguments?.getString("from") == "questions"
                            ) {
                                routeBase = "questions"
                            }
                            val active = routeBase in tab.matchPrefixes
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(14.dp))
                                    .clickable {
                                        navController.navigate(tab.route) {
                                            popUpTo("dashboard") { saveState = true }
                                            launchSingleTop = true
                                            restoreState = true
                                        }
                                    }
                                    .padding(vertical = 4.dp)
                            ) {
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .width(56.dp)
                                        .height(30.dp)
                                        .clip(RoundedCornerShape(50))
                                        .background(if (active) c.accentSoft else androidx.compose.ui.graphics.Color.Transparent)
                                ) {
                                    Icon(
                                        imageVector = tab.icon,
                                        contentDescription = tab.label,
                                        tint = if (active) c.accentText else c.textSecondary,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Spacer(Modifier.height(3.dp))
                                Text(
                                    text = tab.label,
                                    color = if (active) c.accentText else c.textSecondary,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                    fontSize = 11.sp,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }
        ) { innerPadding ->
            PullToRefreshBox(
                isRefreshing = pullRefreshing,
                onRefresh = onPullRefresh,
                modifier = Modifier
                    .fillMaxSize()
                    // Scaffold already adds the status-bar inset to innerPadding when there is no topBar.
                    .padding(innerPadding)
            ) {
                NavHost(navController = navController, startDestination = "dashboard") {
                    composable("dashboard") {
                        val isOnline by repository.isOnline.collectAsState()
                        val syncState by repository.syncState.collectAsState()
                        DashboardScreen(
                            studyPlan = studyPlan,
                            weeks = weeks,
                            progress = progress,
                            isOnline = isOnline,
                            syncState = syncState,
                            repository = repository,
                            onOpenWeek = { wk -> navController.navigate("week/$wk") },
                            onOpenAnalysis = { navController.navigate("analysis") },
                            onOpenBank = { navController.navigate("bank") },
                            onOpenBookmarks = { navController.navigate("questions?bookmarked=true") },
                            onOpenExam = { navController.navigate("exam") },
                            onOpenResults = { navController.navigate("results") },
                            onOpenSyllabus = { navController.navigate("syllabus") },
                            onSyncNow = triggerSync
                        )
                    }

                    composable(
                        route = "week/{week}",
                        arguments = listOf(navArgument("week") { type = NavType.IntType })
                    ) { entry ->
                        val wk = entry.arguments?.getInt("week") ?: 1
                        val weekData by repository.observeWeek(wk).collectAsState(initial = weeks.find { it.week == wk })
                        WeekViewerScreen(
                            weekNumber = wk,
                            weekData = weekData,
                            progress = progress,
                            repository = repository,
                            onOpenResults = { navController.navigate("results") },
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable("analysis") {
                        TopicAnalysisScreen(
                            analysis = topicAnalysis,
                            progress = progress,
                            repository = repository,
                            onOpenWeek = { wk -> navController.navigate("week/$wk") },
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable("prepare") {
                        val isOnline by repository.isOnline.collectAsState()
                        val syncState by repository.syncState.collectAsState()
                        PrepareHubScreen(
                            exams = exams,
                            examSets = allExamSets,
                            isOnline = isOnline,
                            syncState = syncState,
                            onOpenBank = { navController.navigate("bank") },
                            onOpenExam = { id -> navController.navigate("examDetail/$id?from=prepare") },
                            onSyncNow = triggerSync
                        )
                    }

                    composable(
                        route = "examDetail/{examId}?from={from}",
                        arguments = listOf(
                            navArgument("examId") { type = NavType.StringType },
                            navArgument("from") { type = NavType.StringType; defaultValue = "prepare" }
                        )
                    ) { entry ->
                        val examId = entry.arguments?.getString("examId") ?: ""
                        val from = entry.arguments?.getString("from") ?: "prepare"
                        val exam = exams.find { it.id == examId }
                        val sets = allExamSets.filter { it.examId == examId }
                        ExamDetailScreen(
                            exam = exam,
                            sets = sets,
                            repository = repository,
                            // Preparation tips belong to the প্রস্তুতি flow only, not the question bank.
                            showTips = from != "questions",
                            onOpenSet = { setId -> navController.navigate("examSet/$setId?from=$from") },
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable(
                        route = "examSet/{setId}?from={from}",
                        arguments = listOf(
                            navArgument("setId") { type = NavType.StringType },
                            navArgument("from") { type = NavType.StringType; defaultValue = "prepare" }
                        )
                    ) { entry ->
                        val setId = entry.arguments?.getString("setId") ?: ""
                        val set = allExamSets.find { it.id == setId }
                        val qs by repository.observeExamSetQuestions(setId).collectAsState(initial = emptyList())
                        ExamSetScreen(
                            setId = setId,
                            examSet = set,
                            questions = qs,
                            progress = progress,
                            repository = repository,
                            onOpenResults = { navController.navigate("results") },
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable("bank") {
                        BankHubScreen(
                            overview = bankOverview,
                            modules = bankModules,
                            modelTests = bankModelTests,
                            progress = progress,
                            repository = repository,
                            onOpenModule = { slug -> navController.navigate("bankModule/$slug") },
                            onOpenResults = { navController.navigate("results") },
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable(
                        route = "bankModule/{slug}",
                        arguments = listOf(navArgument("slug") { type = NavType.StringType })
                    ) { entry ->
                        val slug = entry.arguments?.getString("slug") ?: ""
                        val mod = bankModules.find { it.slug == slug }
                        BankModuleScreen(
                            module = mod,
                            progress = progress,
                            repository = repository,
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable(
                        route = "questions?bookmarked={bookmarked}",
                        arguments = listOf(navArgument("bookmarked") {
                            type = NavType.BoolType
                            defaultValue = false
                        })
                    ) { entry ->
                        val bookmarked = entry.arguments?.getBoolean("bookmarked") ?: false
                        QuestionBankScreen(
                            exams = exams,
                            examSets = allExamSets,
                            progress = progress,
                            initialBookmarkedOnly = bookmarked,
                            repository = repository,
                            onOpenExam = { id -> navController.navigate("examDetail/$id?from=questions") },
                            onSyncNow = triggerSync
                        )
                    }

                    composable("syllabus") {
                        BcsSyllabusScreen(
                            progress = progress,
                            repository = repository,
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable("results") {
                        TestHistoryScreen(
                            progress = progress,
                            repository = repository,
                            onBack = { navController.popBackStack() }
                        )
                    }

                    composable("exam") {
                        CustomExamScreen(
                            progress = progress,
                            repository = repository,
                            onSyncNow = triggerSync,
                            onOpenResults = { navController.navigate("results") }
                        )
                    }

                    composable("settings") {
                        val isOnline by repository.isOnline.collectAsState()
                        val syncState by repository.syncState.collectAsState()
                        SettingsScreen(
                            progress = progress,
                            syncMeta = syncMeta,
                            changelog = changelog,
                            isOnline = isOnline,
                            syncState = syncState,
                            repository = repository,
                            onSyncNow = triggerSync,
                            onOpenAuth = { authDialogOpen = true }
                        )
                    }
                }
            }
        }

        if (authDialogOpen) {
            AuthDialog(
                repository = repository,
                onDismiss = { authDialogOpen = false }
            )
        }

        if (accountDialogOpen) {
            AccountSummaryDialog(
                repository = repository,
                progress = progress,
                onDismiss = { accountDialogOpen = false }
            )
        }
    }
}

@Composable
private fun TopBarAuthChip(
    repository: PoralekhaRepository,
    onOpenAuth: () -> Unit,
    onOpenAccount: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val session by repository.authSession.collectAsState(initial = null)
    val syncStatus by repository.progressSyncStatus.collectAsState()

    if (session == null) {
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = c.accent,
            modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .clickable(onClick = onOpenAuth)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Login,
                    contentDescription = "লগইন",
                    tint = Color.White,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(Modifier.width(4.dp))
                Text("লগইন", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
            }
        }
    } else {
        val display = session!!.displayName.ifBlank { session!!.email.substringBefore('@') }.ifBlank { "শিক্ষার্থী" }
        val initial = display.take(1).uppercase()
        Surface(
            shape = RoundedCornerShape(50),
            color = c.bgSurfaceAlt,
            border = BorderStroke(1.dp, c.borderSubtle),
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .clickable(onClick = onOpenAccount)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 4.dp, end = 8.dp, top = 4.dp, bottom = 4.dp)
            ) {
                ProfileAvatar(photoUrl = session!!.photoUrl, initial = initial, size = 22.dp, fontSize = 11.sp)
                Spacer(Modifier.width(5.dp))
                Icon(
                    imageVector = when (syncStatus) {
                        "offline", "error" -> Icons.Outlined.CloudOff
                        else -> Icons.Outlined.CloudDone
                    },
                    contentDescription = null,
                    tint = when (syncStatus) {
                        "offline", "error" -> c.highlightText
                        else -> c.answerText
                    },
                    modifier = Modifier.size(14.dp)
                )
            }
        }
    }
}

@Composable
private fun LocalProgressSyncPromptBanner(repository: PoralekhaRepository) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val session by repository.authSession.collectAsState(initial = null)
    val hasUnsynced by repository.hasUnsyncedLocalProgress.collectAsState()
    if (session == null || !hasUnsynced) return

    Surface(
        color = c.accentSoft,
        border = BorderStroke(1.dp, c.accent.copy(alpha = 0.5f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.CloudUpload, contentDescription = null, tint = c.accentText, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "লগইন করার আগের কিছু লোকাল প্রগ্রেস পাওয়া গেছে। Firebase-এ যোগ করতে চান?",
                    color = c.textPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { scope.launch { repository.syncLocalProgressToCloud() } },
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent)
                ) {
                    Text("ক্লাউডে সিঙ্ক করুন", fontSize = 11.5.sp)
                }
                OutlinedButton(
                    onClick = { scope.launch { repository.dismissLocalSyncPrompt() } }
                ) {
                    Text("বাদ দিন", fontSize = 11.5.sp, color = c.textSecondary)
                }
            }
        }
    }
}

@Composable
private fun AccountSummaryDialog(
    repository: PoralekhaRepository,
    progress: ProgressData,
    onDismiss: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val session by repository.authSession.collectAsState(initial = null)
    val syncStatus by repository.progressSyncStatus.collectAsState()
    val hasUnsynced by repository.hasUnsyncedLocalProgress.collectAsState()
    val s: AuthSession = session ?: return

    // Learn how the user signed in (password vs Google) and refresh name/photo from Firebase.
    LaunchedEffect(s.uid) { runCatching { repository.refreshAccountProfile() } }
    var showEditProfile by remember { mutableStateOf(false) }
    if (showEditProfile) {
        EditProfileDialog(repository = repository, session = s, onDismiss = { showEditProfile = false })
    }

    val displayName = s.displayName.ifBlank { s.email.substringBefore('@') }.ifBlank { "শিক্ষার্থী" }
    val completedTopics = progress.topics.values.count { it.completed }
    val completedBank = progress.bankModules.values.count { it.completed }
    val bookmarks = progress.bookmarks.size

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = c.bgElevated,
            border = BorderStroke(1.dp, c.borderStrong),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    ProfileAvatar(
                        photoUrl = s.photoUrl,
                        initial = displayName.take(1).uppercase(),
                        size = 48.dp,
                        fontSize = 20.sp
                    )
                    Column {
                        Text(displayName, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                        if (s.email.isNotBlank()) {
                            Text(s.email, color = c.textMuted, fontSize = 12.5.sp)
                        }
                    }
                }

                val statusLabel = when (syncStatus) {
                    "saving" -> "সেভ হচ্ছে..."
                    "offline" -> "অফলাইন — অনলাইন হলে সিঙ্ক হবে"
                    "error" -> "সিঙ্ক এরর"
                    else -> "ক্লাউড সিঙ্কড (Firebase)"
                }
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (syncStatus == "offline" || syncStatus == "error") c.highlightBg else c.answerBg
                ) {
                    Text(
                        text = statusLabel,
                        color = if (syncStatus == "offline" || syncStatus == "error") c.highlightText else c.answerText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    listOf(
                        toBanglaDigits(completedTopics) to "টপিক",
                        toBanglaDigits(completedBank) to "ব্যাংক",
                        toBanglaDigits(bookmarks) to "বুকমার্ক"
                    ).forEach { (valStr, lbl) ->
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = c.bgSurfaceAlt,
                            border = BorderStroke(1.dp, c.borderSubtle),
                            modifier = Modifier.weight(1f)
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(vertical = 8.dp)
                            ) {
                                Text(valStr, color = c.accentText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                Text(lbl, color = c.textMuted, fontSize = 11.sp)
                            }
                        }
                    }
                }

                if (hasUnsynced) {
                    Button(
                        onClick = { scope.launch { repository.syncLocalProgressToCloud() } },
                        colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Outlined.CloudUpload, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করুন", fontSize = 12.5.sp)
                    }
                }

                OutlinedButton(
                    onClick = { scope.launch { repository.syncCloudProgress() } },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Outlined.Sync, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("প্রগ্রেস সিঙ্ক করুন", fontSize = 12.5.sp)
                }

                if (s.providerId == "password") {
                    OutlinedButton(
                        onClick = { showEditProfile = true },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("প্রোফাইল আপডেট করুন", fontSize = 12.5.sp)
                    }
                }

                Button(
                    onClick = {
                        scope.launch {
                            repository.logout()
                            onDismiss()
                        }
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = c.highlightBg,
                        contentColor = c.highlightText
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("লগআউট", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
        }
    }
}

/** Always-visible shortcut to the saved (bookmarked) questions, with a count badge. */
@Composable
private fun TopBarBookmarkButton(count: Int, onClick: () -> Unit) {
    val c = LocalPoralekhaColors.current
    Box {
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = if (count > 0) c.accentSoft else c.bgSurfaceAlt,
            border = BorderStroke(1.dp, if (count > 0) c.accent else c.borderSubtle),
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(10.dp))
                .clickable(onClick = onClick)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = Icons.Outlined.Bookmark,
                    contentDescription = "বুকমার্ক করা প্রশ্ন দেখুন",
                    tint = if (count > 0) c.accentText else c.textMuted,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
        if (count > 0) {
            Surface(
                shape = CircleShape,
                color = c.accent,
                modifier = Modifier.align(Alignment.TopEnd)
            ) {
                Text(
                    text = if (count > 99) "৯৯+" else toBanglaDigits(count),
                    color = Color.White,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                )
            }
        }
    }
}

@Composable
private fun TopBarSyncChip(
    repository: PoralekhaRepository,
    onSyncNow: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val isOnline by repository.isOnline.collectAsState()
    val syncState by repository.syncState.collectAsState()
    val updateAvailable by repository.updateAvailable.collectAsState()
    val showUpdate = isOnline && updateAvailable && !syncState.isSyncing

    Box {
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = when {
                syncState.isSyncing -> c.accentSoft
                showUpdate -> c.accentSoft
                isOnline -> c.answerBg
                else -> c.trapBg
            },
            border = BorderStroke(
                1.dp,
                when {
                    syncState.isSyncing -> c.accent
                    showUpdate -> c.accent
                    isOnline -> c.answerBorder.copy(alpha = 0.5f)
                    else -> c.trapBorder.copy(alpha = 0.5f)
                }
            ),
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(10.dp))
                .clickable { if (isOnline && !syncState.isSyncing) onSyncNow() }
        ) {
            Box(contentAlignment = Alignment.Center) {
                if (syncState.isSyncing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = c.accentText
                    )
                } else if (showUpdate) {
                    Icon(
                        imageVector = Icons.Outlined.CloudDownload,
                        contentDescription = "নতুন কন্টেন্ট সিঙ্ক করার জন্য প্রস্তুত",
                        tint = c.accentText,
                        modifier = Modifier.size(18.dp)
                    )
                } else {
                    Icon(
                        imageVector = if (isOnline) Icons.Outlined.CloudDone else Icons.Outlined.CloudOff,
                        contentDescription = if (isOnline) "সিঙ্ক করুন" else "অফলাইন",
                        tint = if (isOnline) c.answerText else c.trapText,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
        if (showUpdate) {
            // Small dot: new content is available to sync
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .size(10.dp)
                    .clip(CircleShape)
                    .background(c.accent)
            )
        }
    }
}

@Composable
private fun TopBarSyncBanner(
    repository: PoralekhaRepository,
    onSyncNow: () -> Unit
) {
    val isOnline by repository.isOnline.collectAsState()
    val syncState by repository.syncState.collectAsState()
    SyncBanner(
        isOnline = isOnline,
        syncState = syncState,
        onSyncNow = onSyncNow
    )
}
