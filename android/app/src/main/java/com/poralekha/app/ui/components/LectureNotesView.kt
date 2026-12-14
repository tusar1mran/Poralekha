package com.poralekha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.data.model.LectureBlock
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.ui.theme.LocalReadingScale

@Composable
fun LectureBlockView(block: LectureBlock, modifier: Modifier = Modifier) {
    val c = LocalPoralekhaColors.current
    val scale = LocalReadingScale.current
    val bodySp = (15f * scale).sp
    val bodyLine = (25f * scale).sp

    when (block.type) {
        "heading" -> {
            Column(modifier = modifier.fillMaxWidth().padding(top = 12.dp, bottom = 4.dp)) {
                Text(
                    text = block.title ?: block.content ?: "",
                    color = c.accentText,
                    fontSize = (18f * scale).sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = (26f * scale).sp
                )
                Spacer(Modifier.height(4.dp))
                HorizontalDivider(thickness = 1.5.dp, color = c.borderSubtle)
            }
        }

        "paragraph" -> {
            Column(modifier = modifier.fillMaxWidth()) {
                if (!block.title.isNullOrBlank()) {
                    Text(
                        text = block.title,
                        color = c.textPrimary,
                        fontSize = (16f * scale).sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(bottom = 4.dp)
                    )
                }
                if (!block.content.isNullOrBlank()) {
                    Text(
                        text = block.content,
                        color = c.textPrimary,
                        fontSize = bodySp,
                        lineHeight = bodyLine
                    )
                }
            }
        }

        "bullets" -> {
            Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (!block.title.isNullOrBlank()) {
                    Text(
                        text = block.title,
                        color = c.textPrimary,
                        fontSize = (16f * scale).sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                block.items.forEach { item ->
                    Row(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = "•",
                            color = c.accentText,
                            fontWeight = FontWeight.Bold,
                            fontSize = bodySp,
                            modifier = Modifier.padding(end = 8.dp)
                        )
                        Text(
                            text = item,
                            color = c.textPrimary,
                            fontSize = bodySp,
                            lineHeight = bodyLine,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        "table" -> {
            Column(modifier = modifier.fillMaxWidth()) {
                if (!block.title.isNullOrBlank()) {
                    Text(
                        text = block.title,
                        color = c.textPrimary,
                        fontSize = (15.5f * scale).sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(bottom = 6.dp)
                    )
                }
                val hScroll = rememberScrollState()
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, c.borderSubtle),
                    color = c.bgSurface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.horizontalScroll(hScroll)) {
                        if (block.headers.isNotEmpty()) {
                            Row(
                                modifier = Modifier
                                    .background(c.accentSoft)
                                    .padding(vertical = 8.dp)
                            ) {
                                block.headers.forEach { h ->
                                    Text(
                                        text = h,
                                        color = c.accentText,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = (13.5f * scale).sp,
                                        modifier = Modifier
                                            .width(140.dp)
                                            .padding(horizontal = 10.dp)
                                    )
                                }
                            }
                        }
                        block.rows.forEachIndexed { rIdx, row ->
                            val rowBg = if (rIdx % 2 == 1) c.zebraRow else c.bgSurface
                            Row(
                                modifier = Modifier
                                    .background(rowBg)
                                    .padding(vertical = 8.dp)
                            ) {
                                row.forEach { cell ->
                                    Text(
                                        text = cell,
                                        color = c.textPrimary,
                                        fontSize = (13.5f * scale).sp,
                                        lineHeight = (21f * scale).sp,
                                        modifier = Modifier
                                            .width(140.dp)
                                            .padding(horizontal = 10.dp)
                                    )
                                }
                            }
                            if (rIdx < block.rows.lastIndex) {
                                HorizontalDivider(color = c.borderSubtle, thickness = 0.5.dp)
                            }
                        }
                    }
                }
            }
        }

        "callout" -> {
            val (bg, border, fg, badge) = when (block.variant) {
                "shortcut" -> Quad(c.shortcutBg, c.shortcutBorder, c.shortcutText, "শর্টকাট টেকনিক")
                "highlight" -> Quad(c.highlightBg, c.highlightBorder, c.highlightText, "গুরুত্বপূর্ণ")
                "tip" -> Quad(c.tipBg, c.tipBorder, c.tipText, "টিপস")
                "mnemonic" -> Quad(c.mnemonicBg, c.mnemonicBorder, c.mnemonicText, "মনে রাখার ছন্দ")
                "trap" -> Quad(c.trapBg, c.trapBorder, c.trapText, "পরীক্ষার ফাঁদ")
                else -> Quad(c.ruleBg, c.ruleBorder, c.ruleText, "নিয়ম")
            }
            Row(
                modifier = modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min)
                    .clip(RoundedCornerShape(8.dp))
                    .background(bg)
            ) {
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .fillMaxHeight()
                        .background(border)
                )
                Column(modifier = Modifier.padding(12.dp).weight(1f)) {
                    Text(
                        text = block.title?.ifBlank { badge } ?: badge,
                        color = fg,
                        fontWeight = FontWeight.Bold,
                        fontSize = (14.5f * scale).sp
                    )
                    if (!block.content.isNullOrBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = block.content,
                            color = fg,
                            fontSize = (14.5f * scale).sp,
                            lineHeight = (23f * scale).sp
                        )
                    }
                    if (block.items.isNotEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        block.items.forEach { item ->
                            Text(
                                text = "• $item",
                                color = fg,
                                fontSize = (14f * scale).sp,
                                lineHeight = (22f * scale).sp
                            )
                        }
                    }
                }
            }
        }

        "qa" -> {
            PaperCard(
                modifier = modifier,
                padding = 12.dp,
                backgroundColor = c.bgSurfaceAlt
            ) {
                Text(
                    text = block.title?.ifBlank { "এক নজরে / তথ্যকণিকা" } ?: "এক নজরে / তথ্যকণিকা",
                    color = c.accentText,
                    fontWeight = FontWeight.Bold,
                    fontSize = (15f * scale).sp,
                    modifier = Modifier.padding(bottom = 8.dp)
                )
                block.pairs.forEachIndexed { idx, pair ->
                    Column(modifier = Modifier.padding(vertical = 4.dp)) {
                        Text(
                            text = "প্রশ্ন: ${pair.q}",
                            color = c.textPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = (14.5f * scale).sp,
                            lineHeight = (22f * scale).sp
                        )
                        Text(
                            text = "উত্তর: ${pair.a}",
                            color = c.answerText,
                            fontWeight = FontWeight.Medium,
                            fontSize = (14.5f * scale).sp,
                            lineHeight = (22f * scale).sp
                        )
                    }
                    if (idx < block.pairs.lastIndex) {
                        HorizontalDivider(color = c.borderSubtle, thickness = 0.5.dp)
                    }
                }
            }
        }

        "example" -> {
            PaperCard(
                modifier = modifier,
                padding = 12.dp,
                borderColor = c.shortcutBorder,
                backgroundColor = c.shortcutBg
            ) {
                Text(
                    text = block.title?.ifBlank { "উদাহরণ / সমাধান" } ?: "উদাহরণ / সমাধান",
                    color = c.shortcutText,
                    fontWeight = FontWeight.Bold,
                    fontSize = (15f * scale).sp
                )
                if (!block.content.isNullOrBlank()) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = block.content,
                        color = c.textPrimary,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = (14.5f * scale).sp,
                        lineHeight = (23f * scale).sp
                    )
                }
                if (block.items.isNotEmpty()) {
                    Spacer(Modifier.height(6.dp))
                    block.items.forEachIndexed { idx, step ->
                        Text(
                            text = "${idx + 1}. $step",
                            color = c.textSecondary,
                            fontSize = (14f * scale).sp,
                            lineHeight = (22f * scale).sp
                        )
                    }
                }
                if (!block.answer.isNullOrBlank()) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "উত্তর: ${block.answer}",
                        color = c.answerText,
                        fontWeight = FontWeight.Bold,
                        fontSize = (14.5f * scale).sp
                    )
                }
            }
        }
    }
}

private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
