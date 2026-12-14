package com.poralekha.app.ui.screens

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.poralekha.app.ui.components.PaperCard
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import com.poralekha.app.util.PrepareInsights
import com.poralekha.app.util.SUBJECT_TIPS
import com.poralekha.app.util.SubjectStat
import com.poralekha.app.util.TOPIC_TIPS
import com.poralekha.app.util.expectedMarks
import com.poralekha.app.util.formatScore
import com.poralekha.app.util.getSubjectLabel
import com.poralekha.app.util.toBanglaDigits

private fun bn(n: Double): String = toBanglaDigits(Math.round(n).toString())

/** Tips and tricks at the top of an exam's preparation screen, computed from its past papers on the device. */
@Composable
fun PrepareTipsCard(examName: String, negativeMark: Double, insights: PrepareInsights) {
    val c = LocalPoralekhaColors.current
    if (insights.total == 0) return

    PaperCard(padding = 16.dp, backgroundColor = c.tipBg, borderColor = c.tipBorder) {
        Text(
            text = "টিপস ও ট্রিকস: কোন টপিক থেকে কীভাবে প্রশ্ন আসে",
            color = c.textPrimary,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "সংখ্যাগুলো $examName-এর ${toBanglaDigits(insights.papers)}টি বিগত পরীক্ষার " +
                "${toBanglaDigits(insights.total)}টি প্রশ্ন থেকে হিসাব করা। এটি আমাদের প্রশ্নব্যাংকের বিশ্লেষণ, সরকারি সিলেবাস নয়।",
            color = c.textMuted,
            fontSize = 11.5.sp,
            lineHeight = 17.sp
        )
        Spacer(Modifier.height(10.dp))
        Text(
            text = "গড়ে প্রতি পরীক্ষায় ${toBanglaDigits(insights.avgPerPaper)}টি প্রশ্ন (আমাদের সংগ্রহে) • ভুল উত্তরে " +
                if (negativeMark > 0) "${formatScore(negativeMark)} নম্বর কাটা" else "নম্বর কাটা নেই",
            color = c.textPrimary,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium
        )

        Spacer(Modifier.height(12.dp))
        Text(
            text = "কোন বিষয় থেকে কত প্রশ্ন, কোন টপিক আগে পড়বেন",
            color = c.textPrimary,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp
        )
        Spacer(Modifier.height(6.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            insights.subjects.filter { it.count >= 5 }.forEach { SubjectBlock(it) }
        }

        if (insights.repeatedQuestions > 0) {
            Spacer(Modifier.height(12.dp))
            InfoBox(
                title = "বারবার আসা প্রশ্ন",
                body = "${toBanglaDigits(insights.repeatedQuestions)}টি প্রশ্ন একাধিক পরীক্ষায় হুবহু এসেছে " +
                    "(মোট প্রশ্নের প্রায় ${bn(insights.repeatedShare)}%)।" +
                    if (insights.repeatedTopics.isNotEmpty())
                        " সবচেয়ে বেশি পুনরাবৃত্তি: " +
                            insights.repeatedTopics.joinToString(", ") { "${it.first} (${toBanglaDigits(it.second)}টি)" } + "।"
                    else "",
                hint = "টিপস: বিগত বছরের প্রশ্ন আগে সমাধান করুন। একই প্রশ্ন আবার সামনে এলে উত্তর মনে থাকবে।"
            )
        }

        if (insights.trend.isNotEmpty() && insights.recentYears.isNotEmpty()) {
            Spacer(Modifier.height(8.dp))
            InfoBox(
                title = "সাম্প্রতিক প্রবণতা",
                body = "সাম্প্রতিক ${toBanglaDigits(insights.recentYears.size)} বছরে " +
                    "(${toBanglaDigits(insights.recentYears.min())}–${toBanglaDigits(insights.recentYears.max())}) " +
                    "এই টপিকের অংশ বেড়েছে: " +
                    insights.trend.joinToString(", ") { "${it.topic} (${bn(it.overallShare)}% থেকে ${bn(it.recentShare)}%)" } + "।",
                hint = null
            )
        }

        if (negativeMark > 0) {
            Spacer(Modifier.height(8.dp))
            val m = formatScore(negativeMark)
            val hint = when {
                expectedMarks(3, negativeMark) > 1e-9 -> "অন্তত একটি অপশন বাদ দিতে পারলে উত্তর দেওয়া লাভজনক।"
                expectedMarks(2, negativeMark) > 1e-9 -> "অন্তত দুটি অপশন বাদ দিতে না পারলে অনুমান না করাই ভালো।"
                else -> "অনুমান করে উত্তর দিলে নম্বর কমতে পারে, নিশ্চিত না হলে ফাঁকা রাখুন।"
            }
            InfoBox(
                title = "নেগেটিভ মার্কিং ট্রিক ($m কাটা)",
                body = "একটি প্রশ্নে অনুমান করলে গড়ে পাওয়া নম্বর: ৪টি অপশন থেকে ${formatScore(expectedMarks(4, negativeMark))}, " +
                    "৩টি বাকি থাকলে ${formatScore(expectedMarks(3, negativeMark))}, " +
                    "২টি বাকি থাকলে ${formatScore(expectedMarks(2, negativeMark))}।",
                hint = "$hint কঠিন প্রশ্নে বেশি সময় না দিয়ে পরে ফিরে আসুন।"
            )
        }
    }
}

@Composable
private fun InfoBox(title: String, body: String, hint: String?) {
    val c = LocalPoralekhaColors.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(c.bgSurface)
            .padding(12.dp)
    ) {
        Text(title, color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp)
        Spacer(Modifier.height(3.dp))
        Text(body, color = c.textPrimary, fontSize = 13.sp, lineHeight = 19.sp)
        if (hint != null) {
            Spacer(Modifier.height(3.dp))
            Text(hint, color = c.textSecondary, fontSize = 12.sp, lineHeight = 18.sp)
        }
    }
}

@Composable
private fun SubjectBlock(stat: SubjectStat) {
    val c = LocalPoralekhaColors.current
    var open by remember { mutableStateOf(false) }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(c.bgSurface)
            .clickable { open = !open }
            .padding(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.weight(1f)) {
                Text(getSubjectLabel(stat.subject), color = c.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                Text(
                    "প্রতি ১০০ প্রশ্নে প্রায় ${bn(stat.share)}টি • মোট ${toBanglaDigits(stat.count)}টি প্রশ্ন",
                    color = c.textMuted,
                    fontSize = 11.5.sp
                )
            }
            Text(if (open) "বন্ধ করুন" else "কীভাবে পড়বেন", color = c.accentText, fontSize = 12.sp)
        }
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(3.dp))
                .background(c.borderSubtle)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth((stat.share / 100.0).coerceIn(0.02, 1.0).toFloat())
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(c.accent)
            )
        }
        if (open) {
            Spacer(Modifier.height(8.dp))
            SUBJECT_TIPS[stat.subject]?.let {
                Text(it, color = c.textSecondary, fontSize = 12.sp, lineHeight = 18.sp)
                Spacer(Modifier.height(6.dp))
            }
            stat.topics.take(4).forEach { t ->
                Text(
                    "${t.topic} — ${toBanglaDigits(t.count)}টি প্রশ্ন, এই বিষয়ের ${bn(t.share)}%",
                    color = c.textPrimary,
                    fontWeight = FontWeight.Medium,
                    fontSize = 13.sp
                )
                TOPIC_TIPS[t.topic]?.let {
                    Text(it, color = c.textSecondary, fontSize = 12.sp, lineHeight = 18.sp)
                }
                Spacer(Modifier.height(6.dp))
            }
        }
    }
}
