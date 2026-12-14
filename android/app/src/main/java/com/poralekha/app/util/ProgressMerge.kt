package com.poralekha.app.util

import com.poralekha.app.data.model.ProgressData
import com.poralekha.app.data.model.TopicProgressEntry
import com.poralekha.app.data.model.WeekProgressEntry

fun hasMeaningfulProgress(p: ProgressData): Boolean {
    if (p.topics.values.any { it.completed }) return true
    if (p.weeks.values.any { it.completed }) return true
    if (p.bankModules.values.any { it.completed }) return true
    if (p.bankChecklist.values.any { it }) return true
    if (p.analysisCompleted.values.any { it }) return true
    if (p.bookmarks.isNotEmpty()) return true
    if (p.modelTestAttempts.isNotEmpty()) return true
    if (p.bankTestAttempts.isNotEmpty()) return true
    if (p.customTestAttempts.isNotEmpty()) return true
    if (p.typingLogs.isNotEmpty()) return true
    return false
}

private fun mergeTopicMap(
    cloud: Map<String, TopicProgressEntry>,
    local: Map<String, TopicProgressEntry>
): Map<String, TopicProgressEntry> {
    val keys = (cloud.keys + local.keys)
    val out = LinkedHashMap<String, TopicProgressEntry>(keys.size)
    for (k in keys) {
        val c = cloud[k]
        val l = local[k]
        out[k] = when {
            c != null && l == null -> c
            c == null && l != null -> l
            c != null && l != null -> when {
                c.completed && !l.completed -> c
                !c.completed && l.completed -> l
                c.completed && l.completed -> {
                    val cTime = c.completedAt ?: ""
                    val lTime = l.completedAt ?: ""
                    if (lTime > cTime) l else c
                }
                else -> c
            }
            else -> continue
        }
    }
    return out
}

private fun mergeWeekMap(
    cloud: Map<String, WeekProgressEntry>,
    local: Map<String, WeekProgressEntry>
): Map<String, WeekProgressEntry> {
    val keys = (cloud.keys + local.keys)
    val out = LinkedHashMap<String, WeekProgressEntry>(keys.size)
    for (k in keys) {
        val c = cloud[k]
        val l = local[k]
        out[k] = when {
            c != null && l == null -> c
            c == null && l != null -> l
            c != null && l != null -> when {
                c.completed && !l.completed -> c
                !c.completed && l.completed -> l
                c.completed && l.completed -> {
                    val cTime = c.completedAt ?: ""
                    val lTime = l.completedAt ?: ""
                    if (lTime > cTime) l else c
                }
                else -> c
            }
            else -> continue
        }
    }
    return out
}

fun mergeProgressData(cloud: ProgressData, local: ProgressData): ProgressData {
    val topics = mergeTopicMap(cloud.topics, local.topics)
    val weeks = mergeWeekMap(cloud.weeks, local.weeks)
    val bankModules = mergeTopicMap(cloud.bankModules, local.bankModules)

    val bankChecklist = (cloud.bankChecklist.keys + local.bankChecklist.keys).associateWith { k ->
        (cloud.bankChecklist[k] == true) || (local.bankChecklist[k] == true)
    }

    val analysisCompleted = (cloud.analysisCompleted.keys + local.analysisCompleted.keys).associateWith { k ->
        (cloud.analysisCompleted[k] == true) || (local.analysisCompleted[k] == true)
    }

    val bookmarks = (cloud.bookmarks + local.bookmarks).distinct()

    val modelTestAttempts = (cloud.modelTestAttempts + local.modelTestAttempts)
        .distinctBy { it.id }
        .sortedByDescending { it.takenAt }
        .take(50)

    val bankTestAttempts = (cloud.bankTestAttempts + local.bankTestAttempts)
        .distinctBy { it.id }
        .sortedByDescending { it.takenAt }
        .take(50)

    val customTestAttempts = (cloud.customTestAttempts + local.customTestAttempts)
        .distinctBy { it.id }
        .sortedByDescending { it.takenAt }
        .take(50)

    val typingMap = LinkedHashMap<String, com.poralekha.app.data.model.TypingLogEntry>()
    for (item in local.typingLogs) {
        typingMap[item.date] = item
    }
    for (item in cloud.typingLogs) {
        val existing = typingMap[item.date]
        if (existing == null || item.completed || !existing.completed) {
            typingMap[item.date] = item
        }
    }
    val typingLogs = typingMap.values.sortedByDescending { it.date }.take(90)

    return ProgressData(
        topics = topics,
        weeks = weeks,
        bookmarks = bookmarks,
        modelTestAttempts = modelTestAttempts,
        typingLogs = typingLogs,
        settings = cloud.settings,
        bankModules = bankModules,
        bankChecklist = bankChecklist,
        bankTestAttempts = bankTestAttempts,
        customTestAttempts = customTestAttempts,
        analysisCompleted = analysisCompleted
    )
}
