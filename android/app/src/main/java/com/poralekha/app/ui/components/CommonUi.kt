package com.poralekha.app.ui.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudDone
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.repository.SyncState
import com.poralekha.app.ui.theme.LocalPoralekhaColors

@Composable
fun PaperCard(
    modifier: Modifier = Modifier,
    padding: Dp = 14.dp,
    borderColor: Color? = null,
    backgroundColor: Color? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val c = LocalPoralekhaColors.current
    val shape = RoundedCornerShape(12.dp)
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clip(shape).clickable(onClick = onClick) else Modifier),
        shape = shape,
        color = backgroundColor ?: c.bgSurface,
        border = BorderStroke(1.dp, borderColor ?: c.borderSubtle)
    ) {
        Column(modifier = Modifier.padding(padding), content = content)
    }
}

@Composable
fun PillBadge(
    text: String,
    bgColor: Color? = null,
    textColor: Color? = null,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(bgColor ?: c.accentSoft)
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(
            text = text,
            color = textColor ?: c.accentText,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            lineHeight = 14.sp
        )
    }
}

@Composable
fun SyncBanner(
    isOnline: Boolean,
    syncState: SyncState,
    onSyncNow: () -> Unit,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    if (!syncState.isSyncing && isOnline && syncState.lastError == null) return

    val bg = when {
        syncState.isSyncing -> c.accentSoft
        !isOnline -> c.trapBg
        else -> c.highlightBg
    }
    val fg = when {
        syncState.isSyncing -> c.accentText
        !isOnline -> c.trapText
        else -> c.highlightText
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(bg)
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                if (syncState.isSyncing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(14.dp),
                        strokeWidth = 2.dp,
                        color = fg
                    )
                } else {
                    Icon(
                        imageVector = if (!isOnline) Icons.Outlined.CloudOff else Icons.Outlined.Sync,
                        contentDescription = null,
                        tint = fg,
                        modifier = Modifier.size(16.dp)
                    )
                }
                Spacer(Modifier.width(8.dp))
                Text(
                    text = when {
                        syncState.isSyncing -> syncState.message.ifBlank { "ডেটা সিঙ্ক হচ্ছে..." }
                        !isOnline -> "অফলাইন মোড — সংরক্ষিত সব ডেটা পড়া যাচ্ছে"
                        else -> syncState.lastError ?: "সিঙ্ক ব্যর্থ হয়েছে"
                    },
                    color = fg,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
            }
            if (!syncState.isSyncing && isOnline && syncState.lastError != null) {
                Text(
                    text = "আবার চেষ্টা",
                    color = c.accentText,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .clickable { onSyncNow() }
                        .padding(start = 8.dp)
                )
            }
        }
        if (syncState.isSyncing && syncState.progress > 0f) {
            Spacer(Modifier.height(6.dp))
            LinearProgressIndicator(
                progress = { syncState.progress.coerceIn(0f, 1f) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(4.dp)
                    .clip(RoundedCornerShape(4.dp)),
                color = c.accent,
                trackColor = c.borderSubtle
            )
        }
    }
}

@Composable
fun EmptyCacheState(
    title: String,
    subtitle: String,
    isOnline: Boolean,
    isSyncing: Boolean,
    onSyncNow: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    PaperCard(modifier = Modifier.padding(16.dp), padding = 20.dp) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.fillMaxWidth()
        ) {
            Icon(
                imageVector = if (isOnline) Icons.Outlined.CloudDone else Icons.Outlined.CloudOff,
                contentDescription = null,
                tint = c.accentText,
                modifier = Modifier.size(36.dp)
            )
            Spacer(Modifier.height(10.dp))
            Text(
                text = title,
                color = c.textPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = subtitle,
                color = c.textMuted,
                fontSize = 13.sp
            )
            if (isOnline) {
                Spacer(Modifier.height(14.dp))
                Button(
                    onClick = onSyncNow,
                    enabled = !isSyncing,
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent)
                ) {
                    Text(if (isSyncing) "সিঙ্ক হচ্ছে..." else "এখনই ডেটা ডাউনলোড করুন")
                }
            }
        }
    }
}

@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 8.dp
) {
    val c = LocalPoralekhaColors.current
    val transition = rememberInfiniteTransition(label = "shimmer")
    val alpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 850),
            repeatMode = RepeatMode.Reverse
        ),
        label = "shimmer_alpha"
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(c.borderSubtle.copy(alpha = alpha))
    )
}

@Composable
fun DashboardSkeleton() {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        userScrollEnabled = false
    ) {
        // Hero card skeleton
        item {
            PaperCard(padding = 16.dp) {
                ShimmerBox(Modifier.fillMaxWidth(0.65f).height(20.dp))
                Spacer(Modifier.height(8.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.45f).height(14.dp))
                Spacer(Modifier.height(12.dp))
                ShimmerBox(Modifier.fillMaxWidth().height(8.dp), cornerRadius = 8.dp)
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    ShimmerBox(Modifier.weight(1f).height(46.dp))
                    ShimmerBox(Modifier.weight(1f).height(46.dp))
                    ShimmerBox(Modifier.weight(1f).height(46.dp))
                }
            }
        }
        // Continue card skeleton
        item {
            PaperCard(padding = 14.dp) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        ShimmerBox(Modifier.fillMaxWidth(0.5f).height(16.dp))
                        Spacer(Modifier.height(6.dp))
                        ShimmerBox(Modifier.fillMaxWidth(0.8f).height(13.dp))
                    }
                    Spacer(Modifier.width(10.dp))
                    ShimmerBox(Modifier.size(38.dp), cornerRadius = 10.dp)
                }
            }
        }
        // 2x2 quick actions skeleton
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                repeat(2) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        repeat(2) {
                            PaperCard(modifier = Modifier.weight(1f), padding = 12.dp) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    ShimmerBox(Modifier.size(34.dp))
                                    Spacer(Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        ShimmerBox(Modifier.fillMaxWidth(0.8f).height(14.dp))
                                        Spacer(Modifier.height(5.dp))
                                        ShimmerBox(Modifier.fillMaxWidth(0.6f).height(11.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        // 3 month cards
        items(3) {
            PaperCard(padding = 14.dp) {
                ShimmerBox(Modifier.fillMaxWidth(0.55f).height(16.dp))
                Spacer(Modifier.height(6.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.35f).height(12.dp))
            }
        }
    }
}

@Composable
fun CardListSkeleton(count: Int = 5) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        userScrollEnabled = false
    ) {
        item {
            PaperCard(padding = 16.dp) {
                ShimmerBox(Modifier.fillMaxWidth(0.55f).height(20.dp))
                Spacer(Modifier.height(8.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.9f).height(13.dp))
                Spacer(Modifier.height(5.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.7f).height(13.dp))
            }
        }
        items(count) {
            PaperCard(padding = 14.dp) {
                ShimmerBox(Modifier.fillMaxWidth(0.6f).height(16.dp))
                Spacer(Modifier.height(8.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.85f).height(12.dp))
                Spacer(Modifier.height(6.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.4f).height(12.dp))
            }
        }
    }
}

@Composable
fun QuestionListSkeleton(count: Int = 4) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        userScrollEnabled = false
    ) {
        item {
            ShimmerBox(Modifier.fillMaxWidth().height(48.dp), cornerRadius = 10.dp)
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ShimmerBox(Modifier.width(76.dp).height(32.dp), cornerRadius = 8.dp)
                ShimmerBox(Modifier.width(76.dp).height(32.dp), cornerRadius = 8.dp)
                ShimmerBox(Modifier.width(76.dp).height(32.dp), cornerRadius = 8.dp)
            }
        }
        items(count) {
            PaperCard(padding = 14.dp) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ShimmerBox(Modifier.width(52.dp).height(20.dp), cornerRadius = 50.dp)
                    ShimmerBox(Modifier.width(96.dp).height(20.dp), cornerRadius = 50.dp)
                }
                Spacer(Modifier.height(10.dp))
                ShimmerBox(Modifier.fillMaxWidth().height(16.dp))
                Spacer(Modifier.height(6.dp))
                ShimmerBox(Modifier.fillMaxWidth(0.75f).height(16.dp))
                Spacer(Modifier.height(12.dp))
                repeat(4) {
                    ShimmerBox(Modifier.fillMaxWidth().height(38.dp), cornerRadius = 8.dp)
                    Spacer(Modifier.height(6.dp))
                }
            }
        }
    }
}
