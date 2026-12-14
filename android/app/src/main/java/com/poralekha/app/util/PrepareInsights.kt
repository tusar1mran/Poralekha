package com.poralekha.app.util

import com.poralekha.app.data.model.ExamSet
import com.poralekha.app.data.model.MCQQuestion

/**
 * Port of computeInsights() in src/lib/prepare-tips.ts. The numbers are computed from the past-paper questions
 * stored on the device, so they stay current after a sync. Keep this in step with the web version.
 */
data class TopicStat(val topic: String, val count: Int, val share: Double)

data class SubjectStat(val subject: String, val count: Int, val share: Double, val topics: List<TopicStat>)

data class TrendStat(val topic: String, val recentShare: Double, val overallShare: Double)

data class PrepareInsights(
    val total: Int,
    val papers: Int,
    val avgPerPaper: Int,
    val subjects: List<SubjectStat>,
    val repeatedQuestions: Int,
    val repeatedShare: Double,
    val repeatedTopics: List<Pair<String, Int>>,
    val trend: List<TrendStat>,
    val recentYears: List<Int>
)

private const val OTHER_TOPIC = "অন্যান্য"

private fun normalise(s: String): String =
    buildString { s.lowercase().forEach { if (it.isLetterOrDigit() || Character.getType(it) == Character.NON_SPACING_MARK.toInt() || Character.getType(it) == Character.COMBINING_SPACING_MARK.toInt()) append(it) } }

private fun pct(n: Int, d: Int): Double = if (d > 0) n.toDouble() / d * 100.0 else 0.0

fun computeInsights(questions: List<MCQQuestion>, sets: List<ExamSet>): PrepareInsights {
    val total = questions.size
    val pastCount = sets.count { it.kind == "past" }

    val subjects = questions.groupBy { it.subject }.map { (subject, list) ->
        val topics = list.groupingBy { it.topic.ifBlank { OTHER_TOPIC } }.eachCount()
            .entries.sortedByDescending { it.value }
            .map { TopicStat(it.key, it.value, pct(it.value, list.size)) }
        SubjectStat(subject, list.size, pct(list.size, total), topics)
    }.sortedByDescending { it.count }

    // Repeated questions: same text in two or more different papers.
    class Seen(val topic: String) {
        val sets = HashSet<String>()
        var n = 0
    }
    val seen = HashMap<String, Seen>()
    for (q in questions) {
        val key = normalise(q.question)
        if (key.length < 12) continue
        val e = seen.getOrPut(key) { Seen(q.topic.ifBlank { OTHER_TOPIC }) }
        e.sets.add(q.examSetId ?: "")
        e.n += 1
    }
    var repeatedQuestions = 0
    var repeatedInstances = 0
    val rt = HashMap<String, Int>()
    for (e in seen.values) {
        if (e.sets.size >= 2) {
            repeatedQuestions += 1
            repeatedInstances += e.n
            rt[e.topic] = (rt[e.topic] ?: 0) + 1
        }
    }
    val repeatedTopics = rt.entries.sortedByDescending { it.value }.take(3).map { it.key to it.value }

    // Recent trend: last three distinct years against everything.
    val recentYears = questions.map { it.year }.filter { it > 0 }.distinct().sortedDescending().take(3)
    val recent = questions.filter { it.year in recentYears }
    val trend = ArrayList<TrendStat>()
    if (recent.size >= 100 && total >= recent.size * 2) {
        val all = questions.groupingBy { it.topic.ifBlank { OTHER_TOPIC } }.eachCount()
        val rec = recent.groupingBy { it.topic.ifBlank { OTHER_TOPIC } }.eachCount()
        for ((topic, n) in rec) {
            val recentShare = pct(n, recent.size)
            val overallShare = pct(all[topic] ?: 0, total)
            if (recentShare - overallShare >= 3 && n >= 15) trend.add(TrendStat(topic, recentShare, overallShare))
        }
        trend.sortByDescending { it.recentShare - it.overallShare }
    }

    return PrepareInsights(
        total = total,
        papers = pastCount,
        avgPerPaper = if (pastCount > 0) Math.round(total.toDouble() / pastCount).toInt() else 0,
        subjects = subjects,
        repeatedQuestions = repeatedQuestions,
        repeatedShare = pct(repeatedInstances, total),
        repeatedTopics = repeatedTopics,
        trend = trend.take(3),
        recentYears = recentYears
    )
}

/** Expected marks for one question when guessing among [remaining] options. */
fun expectedMarks(remaining: Int, negativeMark: Double): Double =
    1.0 / remaining - ((remaining - 1).toDouble() / remaining) * negativeMark
