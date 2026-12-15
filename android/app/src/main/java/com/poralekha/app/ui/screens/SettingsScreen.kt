package com.poralekha.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Login
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.CloudDone
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.CloudUpload
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.local.SyncMetaEntity
import com.poralekha.app.data.model.ChangelogEntry
import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.data.repository.SyncState
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.components.PillBadge
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.formatDateTimeBn
import com.poralekha.app.util.toBanglaDigits
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(
    progress: ProgressData,
    syncMeta: SyncMetaEntity?,
    changelog: List<ChangelogEntry>,
    isOnline: Boolean,
    syncState: SyncState,
    repository: PoralekhaRepository,
    onSyncNow: () -> Unit,
    onOpenAuth: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val settings = progress.settings
    val authSession by repository.authSession.collectAsState(initial = null)
    val progressSyncStatus by repository.progressSyncStatus.collectAsState()
    val hasUnsynced by repository.hasUnsyncedLocalProgress.collectAsState()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 0. Firebase Account & Cloud Progress Sync
        item {
            PaperCard(padding = 16.dp) {
                Text("অ্যাকাউন্ট ও ক্লাউড প্রগ্রেস সিঙ্ক", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(6.dp))
                if (authSession == null) {
                    Text(
                        text = "লগইন করলে আপনার পড়া, বুকমার্ক ও মডেল টেস্টের ফলাফল ওয়েব অ্যাপের সাথে একই Firebase অ্যাকাউন্টে সিঙ্ক থাকবে।",
                        color = c.textSecondary,
                        fontSize = 13.sp,
                        lineHeight = 20.sp
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = onOpenAuth,
                        colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Login, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("লগইন / অ্যাকাউন্ট খুলুন")
                    }
                } else {
                    val s = authSession!!
                    val displayName = s.displayName.ifBlank { s.email.substringBefore('@') }.ifBlank { "শিক্ষার্থী" }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        com.poralekha.app.ui.components.ProfileAvatar(
                            photoUrl = s.photoUrl,
                            initial = displayName.take(1).uppercase(),
                            size = 40.dp,
                            fontSize = 17.sp
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(displayName, color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            if (s.email.isNotBlank()) {
                                Text(s.email, color = c.textMuted, fontSize = 12.5.sp)
                            }
                        }
                        PillBadge(
                            text = when (progressSyncStatus) {
                                "saving" -> "সেভ হচ্ছে..."
                                "offline" -> "অফলাইন"
                                "error" -> "এরর"
                                else -> "ক্লাউড সিঙ্কড"
                            },
                            bgColor = if (progressSyncStatus == "offline" || progressSyncStatus == "error") c.highlightBg else c.answerBg,
                            textColor = if (progressSyncStatus == "offline" || progressSyncStatus == "error") c.highlightText else c.answerText
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    if (hasUnsynced) {
                        Button(
                            onClick = { scope.launch { repository.syncLocalProgressToCloud() } },
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Outlined.CloudUpload, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করুন")
                        }
                        Spacer(Modifier.height(6.dp))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = { scope.launch { repository.syncCloudProgress() } },
                            enabled = isOnline,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Outlined.Sync, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("প্রগ্রেস সিঙ্ক", fontSize = 12.5.sp)
                        }
                        Button(
                            onClick = { scope.launch { repository.logout() } },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = c.highlightBg,
                                contentColor = c.highlightText
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("লগআউট", fontSize = 12.5.sp)
                        }
                    }
                }
            }
        }
        // 1. Offline Cache & Sync Manager
        item {
            PaperCard(padding = 16.dp) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("অফলাইন ক্যাশ ও সিঙ্ক", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    PillBadge(
                        text = if (isOnline) "অনলাইন" else "অফলাইন",
                        bgColor = if (isOnline) c.answerBg else c.trapBg,
                        textColor = if (isOnline) c.answerText else c.trapText
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = if (isOnline) Icons.Outlined.CloudDone else Icons.Outlined.CloudOff,
                        contentDescription = null,
                        tint = if (isOnline) c.answerBorder else c.trapBorder,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "সর্বশেষ সিঙ্ক: ${formatDateTimeBn(syncMeta?.lastSyncedAt ?: 0L)}",
                        color = c.textSecondary,
                        fontSize = 13.sp
                    )
                }
                if (syncMeta != null) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "ক্যাশে সংরক্ষিত: ${toBanglaDigits(syncMeta.weeksCount)} সপ্তাহ • ${toBanglaDigits(syncMeta.bankModulesCount)} ব্যাংক মডিউল • ${toBanglaDigits(syncMeta.examsCount)} পরীক্ষা • ${toBanglaDigits(syncMeta.cachedQuestionSetsCount)}/${toBanglaDigits(syncMeta.examSetsCount)} প্রশ্নপত্র",
                        color = c.textMuted,
                        fontSize = 12.sp,
                        lineHeight = 18.sp
                    )
                }
                if (syncState.isSyncing) {
                    Spacer(Modifier.height(8.dp))
                    Text(syncState.message, color = c.accentText, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                    Spacer(Modifier.height(4.dp))
                    LinearProgressIndicator(
                        progress = { syncState.progress.coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(6.dp)),
                        color = c.accent,
                        trackColor = c.accentSoft
                    )
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = onSyncNow,
                    enabled = isOnline && !syncState.isSyncing,
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Outlined.Sync, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        when {
                            syncState.isSyncing -> "আপডেট ডাউনলোড হচ্ছে..."
                            !isOnline -> "অনলাইন হলে আপডেট সিঙ্ক হবে"
                            else -> "এখনই আপডেট সিঙ্ক করুন"
                        }
                    )
                }
            }
        }

        // 2. Theme Selector (Light / Sepia / Dark)
        item {
            PaperCard(padding = 16.dp) {
                Text("পড়ার থিম", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf(
                        Triple("light", "কাগজ", Color(0xFFFFFEFB)),
                        Triple("sepia", "সেপিয়া", Color(0xFFF7F0DF)),
                        Triple("dark", "ডার্ক", Color(0xFF1D1C19))
                    ).forEach { (id, title, swatch) ->
                        val active = settings.theme == id
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (active) c.accentSoft else c.bgSurfaceAlt,
                            border = BorderStroke(if (active) 2.dp else 1.dp, if (active) c.accent else c.borderSubtle),
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { scope.launch { repository.updateSettings { it.copy(theme = id) } } }
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(vertical = 12.dp, horizontal = 6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(26.dp)
                                        .clip(CircleShape)
                                        .background(swatch)
                                        .border(1.5.dp, c.borderStrong, CircleShape)
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = title,
                                    color = if (active) c.accentText else c.textPrimary,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                    fontSize = 13.sp
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. Font Size & Option Columns
        item {
            PaperCard(padding = 16.dp) {
                Text("অক্ষরের আকার", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("sm" to "A-", "md" to "A", "lg" to "A+", "xl" to "A++").forEach { (id, label) ->
                        FilterChip(
                            selected = settings.fontSize == id,
                            onClick = { scope.launch { repository.updateSettings { it.copy(fontSize = id) } } },
                            label = { Text(label, fontWeight = FontWeight.Bold) }
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))
                Text("MCQ অপশন কলাম", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = settings.optionColumns == 1,
                        onClick = { scope.launch { repository.updateSettings { it.copy(optionColumns = 1) } } },
                        label = { Text("১ কলাম (নিচে নিচে)") }
                    )
                    FilterChip(
                        selected = settings.optionColumns == 2,
                        onClick = { scope.launch { repository.updateSettings { it.copy(optionColumns = 2) } } },
                        label = { Text("২ কলাম (ক-খ / গ-ঘ)") }
                    )
                }
            }
        }

        // 4. Reading Toggles
        item {
            PaperCard(padding = 16.dp) {
                Text("পড়ার সুবিধা", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(8.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("ডিফল্ট গাইড মোড (উত্তর দেখাও)", color = c.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Text("প্রশ্নব্যাংক ও লেকচার শিটে শুরুতেই সঠিক উত্তর দেখাবে", color = c.textMuted, fontSize = 12.sp)
                    }
                    Switch(
                        checked = settings.showAnswersByDefault,
                        onCheckedChange = { v -> scope.launch { repository.updateSettings { it.copy(showAnswersByDefault = v) } } }
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("অটো মার্ক অ্যাজ রিড", color = c.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        Text("টপিক পড়া শেষ হলে স্বয়ংক্রিয়ভাবে সম্পন্ন দেখাবে", color = c.textMuted, fontSize = 12.sp)
                    }
                    Switch(
                        checked = settings.autoMarkAsRead,
                        onCheckedChange = { v -> scope.launch { repository.updateSettings { it.copy(autoMarkAsRead = v) } } }
                    )
                }
            }
        }

        // 5. Changelog
        if (changelog.isNotEmpty()) {
            item {
                PaperCard(padding = 16.dp) {
                    var changelogExpanded by remember { mutableStateOf(false) }
                    Text("সাম্প্রতিক আপডেট", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Spacer(Modifier.height(8.dp))
                    changelog.sortedByDescending { it.date }.take(if (changelogExpanded) 5 else 1).forEach { entry ->
                        Column(modifier = Modifier.padding(vertical = 6.dp)) {
                            Text(
                                text = "${entry.title} (${toBanglaDigits(entry.date)})",
                                color = c.accentText,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.5.sp
                            )
                            entry.items.forEach { line ->
                                Text("• $line", color = c.textSecondary, fontSize = 12.5.sp)
                            }
                        }
                    }
                    if (changelog.size > 1) {
                        TextButton(onClick = { changelogExpanded = !changelogExpanded }) {
                            Text(if (changelogExpanded) "কম দেখান" else "আগের আপডেটগুলো দেখুন", fontSize = 12.5.sp)
                        }
                    }
                }
            }
        }
    }
}
