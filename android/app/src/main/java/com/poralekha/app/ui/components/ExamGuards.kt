package com.poralekha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.toBanglaDigits

/**
 * Asks before abandoning a running exam. [pending] is the action the user tried to do
 * (go back, switch tab...); it only runs if they confirm. Pass null to show nothing.
 */
@Composable
fun ExamLeaveDialog(pending: (() -> Unit)?, onDismiss: () -> Unit) {
    if (pending == null) return
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("পরীক্ষা ছেড়ে যাবেন?") },
        text = { Text("পরীক্ষা এখনো চলছে। এখন বেরিয়ে গেলে উত্তরগুলো সংরক্ষিত হবে না।") },
        confirmButton = {
            TextButton(onClick = { onDismiss(); pending() }) { Text("ছেড়ে যান") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("পরীক্ষা চালিয়ে যান") }
        }
    )
}

/** Numbered grid of every question: answered ones are filled, tapping one jumps to it. */
@Composable
fun QuestionJumpDialog(
    total: Int,
    isAnswered: (Int) -> Boolean,
    onJump: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("প্রশ্ন তালিকা") },
        text = {
            LazyVerticalGrid(
                columns = GridCells.Fixed(5),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.heightIn(max = 340.dp)
            ) {
                items((0 until total).toList()) { idx ->
                    val done = isAnswered(idx)
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = if (done) c.accent else c.bgSurfaceAlt,
                        border = BorderStroke(1.dp, if (done) c.accent else c.borderSubtle),
                        modifier = Modifier
                            .aspectRatio(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onJump(idx); onDismiss() }
                    ) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(2.dp)) {
                            Text(
                                text = toBanglaDigits(idx + 1),
                                color = if (done) c.bgSurface else c.textPrimary,
                                fontWeight = if (done) FontWeight.Bold else FontWeight.Normal,
                                fontSize = 13.sp
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("বন্ধ করুন") }
        }
    )
}
