package com.poralekha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.ui.theme.LocalReadingScale
import com.poralekha.app.util.getSubjectShortLabel
import com.poralekha.app.util.toBanglaDigits

@Composable
fun QuestionCard(
    question: MCQQuestion,
    indexNumber: Int? = null,
    guideMode: Boolean = true,
    optionColumns: Int = 1,
    isBookmarked: Boolean = false,
    onToggleBookmark: () -> Unit = {},
    // When onOptionSelected is given the selection is owned by the caller (so it survives
    // LazyColumn recycling and can be counted); otherwise the card keeps it locally.
    selectedOptionState: String? = null,
    onOptionSelected: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    val scale = LocalReadingScale.current
    var localSelected by remember(question.id) { mutableStateOf<String?>(null) }
    val selectedOption = if (onOptionSelected != null) selectedOptionState else localSelected
    val selectOption: (String) -> Unit = { key ->
        if (onOptionSelected != null) onOptionSelected(key) else localSelected = key
    }
    var revealAnswer by remember(question.id, guideMode) { mutableStateOf(guideMode) }

    val showAnswer = guideMode || revealAnswer || selectedOption != null

    PaperCard(modifier = modifier, padding = 14.dp) {
        // Header row: question number + tags + bookmark
        Row(
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.weight(1f)
            ) {
                if (indexNumber != null) {
                    Text(
                        text = "${toBanglaDigits(indexNumber)}.",
                        color = c.accentText,
                        fontWeight = FontWeight.Bold,
                        fontSize = (15f * scale).sp
                    )
                }
                if (question.subject.isNotBlank()) {
                    PillBadge(text = getSubjectShortLabel(question.subject))
                }
                if (question.examOrg.isNotBlank()) {
                    val tag = if (question.year > 0) {
                        "[${question.examOrg} - ${toBanglaDigits(question.year)}]"
                    } else {
                        "[${question.examOrg}]"
                    }
                    Text(
                        text = tag,
                        color = c.textMuted,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
            IconButton(
                onClick = onToggleBookmark,
                modifier = Modifier.size(32.dp)
            ) {
                Icon(
                    imageVector = if (isBookmarked) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                    contentDescription = "বুকমার্ক",
                    tint = if (isBookmarked) c.accent else c.textMuted,
                    modifier = Modifier.size(20.dp)
                )
            }
        }

        Spacer(Modifier.height(6.dp))

        // Question text
        Text(
            text = question.question,
            color = c.textPrimary,
            fontWeight = FontWeight.SemiBold,
            fontSize = (15.5f * scale).sp,
            lineHeight = (24.5f * scale).sp
        )

        Spacer(Modifier.height(10.dp))

        // Options (1 or 2 columns)
        val entries = question.options.entries()
        if (optionColumns == 2) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                entries.chunked(2).forEach { pair ->
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        pair.forEach { (key, value) ->
                            OptionItem(
                                key = key,
                                text = value,
                                isCorrect = key == question.correctAnswer,
                                isSelected = selectedOption == key,
                                showResult = showAnswer,
                                onClick = { selectOption(key) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                entries.forEach { (key, value) ->
                    OptionItem(
                        key = key,
                        text = value,
                        isCorrect = key == question.correctAnswer,
                        isSelected = selectedOption == key,
                        showResult = showAnswer,
                        onClick = { selectOption(key) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // Practice mode reveal toggle
        if (!guideMode) {
            Spacer(Modifier.height(8.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .clickable { revealAnswer = !revealAnswer }
                    .padding(vertical = 4.dp, horizontal = 4.dp)
            ) {
                Icon(
                    imageVector = if (showAnswer) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                    contentDescription = null,
                    tint = c.accentText,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = if (showAnswer) "উত্তর লুকান" else "উত্তর ও ব্যাখ্যা দেখুন",
                    color = c.accentText,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }

        // Answer & explanation box
        if (showAnswer && question.explanation.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = c.answerBg,
                border = BorderStroke(1.dp, c.answerBorder.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Text(
                        text = "সঠিক উত্তর: (${question.correctAnswer}) ${question.options.get(question.correctAnswer)}",
                        color = c.answerText,
                        fontWeight = FontWeight.Bold,
                        fontSize = (13.5f * scale).sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = question.explanation,
                        color = c.textPrimary,
                        fontSize = (13.5f * scale).sp,
                        lineHeight = (21.5f * scale).sp
                    )
                }
            }
        }
    }
}

@Composable
private fun OptionItem(
    key: String,
    text: String,
    isCorrect: Boolean,
    isSelected: Boolean,
    showResult: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val c = LocalPoralekhaColors.current
    val scale = LocalReadingScale.current

    val bgColor: Color
    val borderColor: Color
    val textColor: Color
    val badgeBg: Color
    val badgeFg: Color

    when {
        showResult && isCorrect -> {
            bgColor = c.answerBg
            borderColor = c.answerBorder
            textColor = c.answerText
            badgeBg = c.answerBorder
            badgeFg = Color.White
        }
        showResult && isSelected && !isCorrect -> {
            bgColor = c.highlightBg
            borderColor = c.highlightBorder
            textColor = c.highlightText
            badgeBg = c.highlightBorder
            badgeFg = Color.White
        }
        isSelected -> {
            bgColor = c.accentSoft
            borderColor = c.accent
            textColor = c.accentText
            badgeBg = c.accent
            badgeFg = Color.White
        }
        else -> {
            bgColor = c.bgSurfaceAlt
            borderColor = c.borderSubtle
            textColor = c.textPrimary
            badgeBg = c.bgSurface
            badgeFg = c.textSecondary
        }
    }

    Surface(
        shape = RoundedCornerShape(8.dp),
        color = bgColor,
        border = BorderStroke(if (showResult && (isCorrect || isSelected)) 1.5.dp else 1.dp, borderColor),
        modifier = modifier.clip(RoundedCornerShape(8.dp)).clickable(onClick = onClick)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp)
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(24.dp)
                    .clip(CircleShape)
                    .background(badgeBg)
            ) {
                Text(
                    text = key,
                    color = badgeFg,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
            }
            Spacer(Modifier.width(8.dp))
            Text(
                text = text,
                color = textColor,
                fontSize = (14f * scale).sp,
                lineHeight = (20f * scale).sp,
                fontWeight = if (showResult && isCorrect) FontWeight.SemiBold else FontWeight.Normal,
                modifier = Modifier.weight(1f)
            )
        }
    }
}
