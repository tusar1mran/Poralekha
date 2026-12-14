package com.poralekha.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.poralekha.app.ui.theme.LocalPoralekhaColors

/** Circular avatar: shows the profile photo, falls back to the initial if missing or failed to load. */
@Composable
fun ProfileAvatar(
    photoUrl: String,
    initial: String,
    size: Dp = 22.dp,
    fontSize: TextUnit = 11.sp,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    val frame = modifier
        .size(size)
        .clip(CircleShape)
        .background(c.accent)

    @Composable
    fun Initial() {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(size)) {
            Text(initial, color = Color.White, fontSize = fontSize, fontWeight = FontWeight.Bold)
        }
    }

    Box(contentAlignment = Alignment.Center, modifier = frame) {
        if (photoUrl.isBlank()) {
            Initial()
        } else {
            SubcomposeAsyncImage(
                model = photoUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(size),
                loading = { Initial() },
                error = { Initial() }
            )
        }
    }
}
