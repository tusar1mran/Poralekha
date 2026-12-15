package com.poralekha.app.util

/**
 * Removes the old "Grade 11-20" audience label from cloud content at read time.
 *
 * The text still exists in the Firestore documents (weeks, study plan, topic analysis), so it is
 * stripped when cached JSON is decoded, without touching production data. Only the specific
 * "11-20 grade" phrases are matched; plain number ranges such as "১১–২০: ৪টি" and unrelated pay-grade
 * mentions such as "১০ম গ্রেড" are left alone.
 *
 * Patterns use \u escapes so they match regardless of how the source text was typed:
 *   ১১ = ১১, ২০ = ২০, তম = তম, গ্রেড = গ্রেড,
 *   ের = ের, ে = ে, ও = ও, এর = এর, বনাম = বনাম
 */
object ContentSanitizer {
    private const val GRADE = "গ্রেড"
    private const val RANGE = "১১[–−—\\-]২০"
    private const val TOM = "(?:তম)?"
    private const val GRADE_SUFFIX = "(?:ের|ে)?"

    // Cheap pre-check so unrelated documents skip the regexes entirely.
    private val MARKERS = listOf(GRADE, "Grade 11")

    private val RULES: List<Pair<Regex, String>> = listOf(
        // "... (১১–২০তম গ্রেড)" -> removed together with the leading space
        Regex("\\s*\\(\\s*$RANGE$TOM\\s*$GRADE\\s*\\)") to "",
        // "১১ থেকে ২০তম গ্রেডের " -> removed
        Regex("১১ থেকে ২০তম $GRADE(?:ের)?\\s*") to "",
        // "১১–২০তম গ্রেড বনাম ব্যাংক" -> "সরকারি চাকরি বনাম ব্যাংক"
        Regex("$RANGE$TOM\\s*$GRADE\\s+বনাম") to "সরকারি চাকরি বনাম",
        // "গ্রেড ১১–২০ পরীক্ষায়" / "গ্রেড ১১–২০-এর লিখিত" -> "সরকারি চাকরির ..."
        Regex("$GRADE\\s+$RANGE(?:-এর)?\\s+") to "সরকারি চাকরির ",
        // "১১–২০তম গ্রেডের ", "১১–২০তম গ্রেড ও ", "১১–২০তম গ্রেড, " -> removed
        Regex("$RANGE$TOM\\s*$GRADE$GRADE_SUFFIX\\s*(?:ও\\s+|,\\s*)?") to "",
        // English label
        Regex("(?i)\\s*\\(?\\s*Grade\\s*11\\s*[-–]\\s*20\\s*\\)?") to ""
    )

    fun clean(text: String): String {
        if (MARKERS.none { text.contains(it) }) return text
        var out = text
        for ((regex, replacement) in RULES) out = regex.replace(out, replacement)
        return out
    }
}
