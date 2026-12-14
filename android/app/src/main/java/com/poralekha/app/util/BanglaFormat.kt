package com.poralekha.app.util

import com.poralekha.app.data.model.ExamSet
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val BN_DIGITS = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')

fun toBanglaDigits(value: Any?): String {
    if (value == null) return ""
    val s = value.toString()
    val sb = StringBuilder(s.length)
    for (ch in s) {
        if (ch in '0'..'9') sb.append(BN_DIGITS[ch - '0']) else sb.append(ch)
    }
    return sb.toString()
}

fun toEnglishDigits(value: String): String {
    val sb = StringBuilder(value.length)
    for (ch in value) {
        val idx = BN_DIGITS.indexOf(ch)
        if (idx >= 0) sb.append(('0' + idx)) else sb.append(ch)
    }
    return sb.toString()
}

fun formatScore(score: Double): String {
    val rounded = kotlin.math.round(score * 100.0) / 100.0
    val raw = if (rounded % 1.0 == 0.0) rounded.toInt().toString() else String.format(Locale.US, "%.2f", rounded).trimEnd('0').trimEnd('.')
    return toBanglaDigits(raw)
}

fun formatClock(totalSeconds: Int): String {
    val safe = totalSeconds.coerceAtLeast(0)
    val mins = safe / 60
    val secs = safe % 60
    val raw = String.format(Locale.US, "%02d:%02d", mins, secs)
    return toBanglaDigits(raw)
}

fun formatDateTimeBn(epochMs: Long): String {
    if (epochMs <= 0L) return "কখনো সিঙ্ক হয়নি"
    val fmt = SimpleDateFormat("dd/MM/yyyy hh:mm a", Locale.US)
    return toBanglaDigits(fmt.format(Date(epochMs)))
}

fun todayIsoDate(): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    return fmt.format(Date())
}

fun nowIsoTimestamp(): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
    fmt.timeZone = java.util.TimeZone.getTimeZone("UTC")
    return fmt.format(Date())
}

fun getSubjectLabel(key: String): String = when (key) {
    "bangla" -> "বাংলা"
    "english" -> "ইংরেজি"
    "math" -> "গণিত"
    "gk_and_ict" -> "সাধারণ জ্ঞান ও আইসিটি"
    "gk" -> "সাধারণ জ্ঞান"
    "focus" -> "ফোকাস ও রিভিশন"
    "banking_economy" -> "ব্যাংকিং ও অর্থনীতি"
    "bank_math" -> "ব্যাংক গণিত"
    "bank_english" -> "ব্যাংক ইংরেজি"
    "analytical" -> "অ্যানালিটিক্যাল অ্যাবিলিটি"
    "bank_ict" -> "ব্যাংক আইসিটি"
    "bank_bangla" -> "ব্যাংক বাংলা"
    "written_viva" -> "লিখিত ও ভাইভা"
    else -> key
}

fun getSubjectShortLabel(key: String): String = when (key) {
    "bangla" -> "বাংলা"
    "english" -> "ইংরেজি"
    "math" -> "গণিত"
    "gk_and_ict" -> "GK ও ICT"
    "gk" -> "সাধারণ জ্ঞান"
    "focus" -> "ফোকাস"
    "banking_economy" -> "ব্যাংকিং"
    "bank_math" -> "ম্যাথ"
    "bank_english" -> "ইংলিশ"
    "analytical" -> "অ্যানালিটিক্যাল"
    "bank_ict" -> "আইসিটি"
    "bank_bangla" -> "বাংলা"
    "written_viva" -> "লিখিত"
    else -> key
}

fun examSetDisplayTitle(set: ExamSet): String {
    val year = set.year
    if (set.kind != "past" || year == null || year <= 0) return set.title
    val bnYear = toBanglaDigits(year)
    return if (set.title.contains(bnYear) || set.title.contains(year.toString())) {
        set.title
    } else {
        "${set.title} ($bnYear)"
    }
}
