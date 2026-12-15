package com.poralekha.app.data

/**
 * BCS preliminary syllabus used by the syllabus tracker.
 *
 * Source: secondary summaries of the Public Service Commission syllabus (a coaching site and a news report),
 * NOT the official circular. Marks follow the 200-mark scheme both sources agree on; the topic wording is a
 * Bangla rendering of the listed topics. Check against the official circular before relying on it.
 *
 * Progress is stored in ProgressData.bankChecklist under the topic id, so it syncs like other checklists.
 * IMPORTANT: topic ids are `bcs-<subjectKey>-<n>`. Never reorder or renumber existing topics; append new ones.
 */
data class SyllabusTopic(val id: String, val title: String, val detail: String? = null, val marks: Int? = null)

data class SyllabusSubject(
    val key: String,
    val title: String,
    val marks: Int,
    val note: String? = null,
    val topics: List<SyllabusTopic>
)

private fun topics(key: String, vararg rows: Triple<String, String?, Int?>): List<SyllabusTopic> =
    rows.mapIndexed { i, (title, detail, marks) -> SyllabusTopic("bcs-$key-${i + 1}", title, detail, marks) }

private fun t(title: String, detail: String? = null, marks: Int? = null) = Triple(title, detail, marks)

object BcsSyllabus {
    const val SOURCE_NOTE =
        "সূত্র: তৃতীয় পক্ষের (কোচিং সাইট ও সংবাদ) সিলেবাস সারাংশ, অফিসিয়াল সার্কুলার নয়। " +
            "পরীক্ষার আগে পিএসসির সর্বশেষ প্রজ্ঞাপনের সঙ্গে মিলিয়ে নিন।"

    val subjects: List<SyllabusSubject> = listOf(
        SyllabusSubject(
            key = "bangla", title = "বাংলা ভাষা ও সাহিত্য", marks = 30,
            topics = topics(
                "bangla",
                t("শুদ্ধ-অশুদ্ধ প্রয়োগ, বানান ও বাক্য শুদ্ধি", "ভাষা অংশ (১৫ নম্বর)"),
                t("পরিভাষা", "ভাষা অংশ"),
                t("সমার্থক ও বিপরীতার্থক শব্দ", "ভাষা অংশ"),
                t("ধ্বনি, বর্ণ, শব্দ ও পদ প্রকরণ", "ভাষা অংশ"),
                t("বাক্য প্রকরণ", "ভাষা অংশ"),
                t("উপসর্গ, প্রত্যয় ও প্রকৃতি", "ভাষা অংশ"),
                t("সন্ধি", "ভাষা অংশ"),
                t("সমাস", "ভাষা অংশ"),
                t("সাহিত্য: প্রাচীন ও মধ্যযুগ", "সাহিত্য অংশ", 5),
                t("সাহিত্য: আধুনিক যুগ (১৮০০ থেকে বর্তমান)", "সাহিত্য অংশ", 10)
            )
        ),
        SyllabusSubject(
            key = "english", title = "English Language & Literature", marks = 30,
            topics = topics(
                "english",
                t("Parts of Speech", "Noun, pronoun, verb (finite, non-finite, linking, phrasal, modals), adjective, adverb, preposition, conjunction"),
                t("Idioms and Phrases"),
                t("Clauses", "Principal, noun, adjective, adverbial"),
                t("Corrections", "Tense, verb, preposition, determiner, gender, number, subject-verb agreement"),
                t("Sentences and Transformations", "Simple, compound, complex; active-passive voice; degrees of comparison"),
                t("Words", "Meanings, synonyms, antonyms, spelling, prefixes and suffixes"),
                t("Composition", "Parts of a paragraph, letters and applications"),
                t("English Literature", "Elizabethan period to the 21st century; quotations from drama and poetry", 15)
            )
        ),
        SyllabusSubject(
            key = "bd", title = "বাংলাদেশ বিষয়াবলি", marks = 25,
            topics = topics(
                "bd",
                t("জাতীয় বিষয়াবলি", "প্রাচীন থেকে বর্তমান ইতিহাস ও সংস্কৃতি, ভাষা আন্দোলন, ১৯৫৪-র নির্বাচন, ১৯৬৯-এর গণঅভ্যুত্থান, মুক্তিযুদ্ধ, পাকিস্তানি বাহিনীর আত্মসমর্পণ", 6),
                t("কৃষি সম্পদ", "ফসল উৎপাদন ও বহুমুখীকরণ, খাদ্য উৎপাদন ও ব্যবস্থাপনা", 2),
                t("জনসংখ্যা, আদমশুমারি, নৃগোষ্ঠী ও ক্ষুদ্র জাতিগোষ্ঠী", null, 2),
                t("অর্থনীতি", "উন্নয়ন পরিকল্পনা, জাতীয় আয়-ব্যয়, এডিপি, দারিদ্র্য বিমোচন", 2),
                t("শিল্প ও বাণিজ্য", "শিল্প উৎপাদন, আমদানি-রপ্তানি, পোশাক শিল্প, বৈদেশিক লেনদেন, রেমিট্যান্স, ব্যাংক ও বিমা", 2),
                t("সংবিধান", "প্রস্তাবনা ও বৈশিষ্ট্য, মৌলিক অধিকার ও রাষ্ট্রীয় মূলনীতি, সংশোধনী", 3),
                t("রাজনৈতিক ব্যবস্থা", "দল গঠন ও ভূমিকা, সরকারি-বিরোধী দলের সম্পর্ক, সুশীল সমাজ ও চাপ সৃষ্টিকারী গোষ্ঠী", 3),
                t("সরকার ব্যবস্থা", "আইন, নির্বাহী ও বিচার বিভাগ, জাতীয় ও স্থানীয় প্রশাসন, প্রশাসনিক সংস্কার, স্থানীয় সরকার", 3),
                t("জাতীয় অর্জন", "বিশিষ্ট ব্যক্তি ও প্রতিষ্ঠান, জাতীয় পুরস্কার, খেলাধুলা, চলচ্চিত্র ও গণমাধ্যম", 2)
            )
        ),
        SyllabusSubject(
            key = "intl", title = "আন্তর্জাতিক বিষয়াবলি", marks = 25,
            topics = topics(
                "intl",
                t("বৈশ্বিক ইতিহাস, আঞ্চলিক ও আন্তর্জাতিক ব্যবস্থা, ভূ-রাজনীতি", null, 5),
                t("আন্তর্জাতিক নিরাপত্তা ও রাষ্ট্রসমূহের ক্ষমতার সম্পর্ক", null, 5),
                t("সাম্প্রতিক ও চলমান বিশ্ব ঘটনাবলি", null, 5),
                t("আন্তর্জাতিক পরিবেশ বিষয় ও কূটনীতি", null, 5),
                t("আন্তর্জাতিক সংস্থা ও বৈশ্বিক অর্থনৈতিক প্রতিষ্ঠান", null, 5)
            )
        ),
        SyllabusSubject(
            key = "geo", title = "ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা", marks = 10,
            topics = topics(
                "geo",
                t("বাংলাদেশ ও অঞ্চলসমূহের অবস্থান, সীমানা এবং পরিবেশগত, আর্থ-সামাজিক ও ভূ-রাজনৈতিক গুরুত্ব", null, 2),
                t("আঞ্চলিক ভৌত পরিবেশ; সম্পদের বণ্টন ও গুরুত্ব", null, 2),
                t("বাংলাদেশের পরিবেশ: প্রকৃতি, সম্পদ ও প্রধান চ্যালেঞ্জ", null, 2),
                t("জলবায়ু পরিবর্তন (বাংলাদেশ ও বিশ্ব)", "কৃষি, শিল্প, মৎস্য, অভিবাসন ইত্যাদি খাতে প্রভাব", 2),
                t("প্রাকৃতিক দুর্যোগ ও ব্যবস্থাপনা", "ধরন, প্রকৃতি ও ব্যবস্থাপনা", 2)
            )
        ),
        SyllabusSubject(
            key = "science", title = "সাধারণ বিজ্ঞান", marks = 15,
            note = "তিন অংশ: ভৌত বিজ্ঞান, জীববিজ্ঞান ও আধুনিক বিজ্ঞান (প্রতিটি ৫ নম্বর)",
            topics = topics(
                "science",
                t("ভৌত: পদার্থের অবস্থা, পরমাণুর গঠন, কার্বনের ব্যবহার"),
                t("ভৌত: অম্ল-ক্ষার-লবণ, ক্ষয়, সাবানের কার্যপ্রণালি"),
                t("ভৌত: ভৌত রাশি ও পরিমাপ, পদার্থবিজ্ঞানের বিকাশ"),
                t("ভৌত: চুম্বকত্ব, তরঙ্গ ও শব্দ"),
                t("ভৌত: তাপ ও তাপগতিবিদ্যা, আলোর প্রকৃতি, আলোক যন্ত্র"),
                t("ভৌত: স্থির ও চল তড়িৎ, ইলেকট্রনিক্স, তড়িৎচুম্বকত্ব, ট্রান্সফরমার"),
                t("ভৌত: আধুনিক পদার্থবিজ্ঞান, মৌলিক কণা, এক্স-রে, তেজস্ক্রিয়তা"),
                t("ভৌত: শক্তির উৎস ও রূপান্তর, নবায়নযোগ্য ও পারমাণবিক শক্তি, খনিজ সম্পদ"),
                t("ভৌত: ধাতু ও অধাতু, জারণ-বিজারণ, তড়িৎ রাসায়নিক কোষ, জৈব ও অজৈব যৌগ"),
                t("জীব: বস্তুর জৈব ধর্ম, কলা, অঙ্গ ও অঙ্গতন্ত্র"),
                t("জীব: বংশগতি, জীববৈচিত্র্য, প্রাণী ও উদ্ভিদ জগৎ, বৈজ্ঞানিক নামকরণ"),
                t("জীব: সালোকসংশ্লেষণ, উদ্ভিদের পুষ্টি, ফুল, ফল ও পরাগায়ন"),
                t("জীব: ভাইরাস, ব্যাকটেরিয়া ও অণুজীববিজ্ঞান"),
                t("জীব: রক্ত, রক্তসঞ্চালন, রক্তচাপ, হৃদ্‌রোগ, স্নায়ু ও স্নায়ুরোগ"),
                t("জীব: খাদ্য, পুষ্টি ও ভিটামিন"),
                t("আধুনিক: পৃথিবীর উৎপত্তি, মহাজাগতিক রশ্মি, ব্ল্যাকহোল, হিগস কণা, আপেক্ষিকতা, ফোটন"),
                t("আধুনিক: জলমণ্ডল, জোয়ার-ভাটা, বায়ুমণ্ডল, টেকটনিক প্লেট, ঘূর্ণিঝড়, সুনামি"),
                t("আধুনিক: বিবর্তন, সামুদ্রিক জীবন"),
                t("আধুনিক: মানবদেহ, রোগের কারণ ও প্রতিকার, সংক্রামক রোগ, মা ও শিশুর স্বাস্থ্য, টিকাদান, এইচআইভি/এইডস, যক্ষ্মা, পোলিও"),
                t("আধুনিক: মৌমাছি, রেশম, মৎস্য ও উদ্যান চাষ; ডায়োড, ট্রানজিস্টর, আইসি")
            )
        ),
        SyllabusSubject(
            key = "ict", title = "কম্পিউটার ও তথ্যপ্রযুক্তি", marks = 15,
            note = "দুই উৎসে নম্বর আলাদা (১৫ বনাম ১০); ১৫ ধরা হয়েছে। অফিসিয়াল সার্কুলারে দেখে নিন।",
            topics = topics(
                "ict",
                t("কম্পিউটার: ইনপুট-আউটপুট ডিভাইস (কিবোর্ড, মাউস, ওসিআর), আর্কিটেকচার (সিপিইউ, হার্ডডিস্ক, এএলইউ)"),
                t("কম্পিউটার: কর্মক্ষমতা ও ব্যবহারিক প্রয়োগ", "কৃষি, যোগাযোগ, শিক্ষা, স্বাস্থ্য, খেলাধুলা"),
                t("কম্পিউটার: সংখ্যা পদ্ধতি"),
                t("কম্পিউটার: অপারেটিং সিস্টেম ও এমবেডেড কম্পিউটার"),
                t("কম্পিউটার: ইতিহাস ও ধরন"),
                t("কম্পিউটার: ভাইরাস, ফায়ারওয়াল ও ডাটাবেস সিস্টেম"),
                t("আইসিটি: ই-কমার্স ও সেলুলার ডাটা নেটওয়ার্ক (২জি, ৩জি, ৪জি, ওয়াইম্যাক্স)"),
                t("আইসিটি: কম্পিউটার নেটওয়ার্ক (ল্যান, ম্যান, ওয়াই-ফাই), ক্লায়েন্ট-সার্ভার"),
                t("আইসিটি: দৈনন্দিন জীবনে আইসিটি, স্মার্টফোন, ওয়ার্ল্ড ওয়াইড ওয়েব, ইন্টারনেট, ই-মেইল, ফ্যাক্স"),
                t("আইসিটি: ক্লাউড কম্পিউটিং, সোশ্যাল নেটওয়ার্কিং, রোবোটিক্স, সাইবার অপরাধ, প্রযুক্তি প্রতিষ্ঠানের সেবা (গুগল, মাইক্রোসফট, আইবিএম)")
            )
        ),
        SyllabusSubject(
            key = "math", title = "গাণিতিক যুক্তি", marks = 20,
            topics = topics(
                "math",
                t("বাস্তব সংখ্যা, ল.সা.গু-গ.সা.গু, শতকরা, সরল ও চক্রবৃদ্ধি মুনাফা, অনুপাত-সমানুপাত, লাভ-ক্ষতি", null, 4),
                t("বীজগণিতীয় সূত্র, উৎপাদকে বিশ্লেষণ, সরল ও দ্বিঘাত সমীকরণ ও অসমতা, যুগপৎ সমীকরণ", null, 4),
                t("সূচক ও লগারিদম, সমান্তর ও গুণোত্তর ধারা", null, 4),
                t("জ্যামিতি: রেখা, কোণ, ত্রিভুজ, চতুর্ভুজ, পিথাগোরাস, বৃত্ত; পরিমিতি (তল ও ঘনবস্তু)", null, 4),
                t("সেট, বিন্যাস-সমাবেশ, পরিসংখ্যান ও সম্ভাবনা", null, 4)
            )
        ),
        SyllabusSubject(
            key = "mental", title = "মানসিক দক্ষতা", marks = 15,
            topics = topics(
                "mental",
                t("ভাষাগত যুক্তি (Verbal Reasoning)"),
                t("সমস্যা সমাধান (Problem Solving)"),
                t("বানান ও ভাষা"),
                t("যান্ত্রিক যুক্তি (Mechanical Reasoning)"),
                t("স্থানিক সম্পর্ক (Spatial Relations)"),
                t("সংখ্যাগত দক্ষতা (Numerical Ability)")
            )
        ),
        SyllabusSubject(
            key = "ethics", title = "নৈতিকতা, মূল্যবোধ ও সুশাসন", marks = 15,
            topics = topics(
                "ethics",
                t("মূল্যবোধ ও সুশাসনের সংজ্ঞা"),
                t("মূল্যবোধ ও সুশাসনের পারস্পরিক সম্পর্ক"),
                t("মূল্যবোধ ও সুশাসন সম্পর্কে সাধারণ ধারণা"),
                t("ব্যক্তি, নাগরিক, সমাজ ও জাতীয় আদর্শের জন্য এর গুরুত্ব"),
                t("জাতীয় উন্নয়নে মূল্যবোধ ও সুশাসনের প্রভাব"),
                t("নির্দিষ্ট সামাজিক প্রেক্ষাপটে এর উপাদান প্রতিষ্ঠার উপায়"),
                t("মূল্যবোধ ও সুশাসনের সুফল এবং এর অভাবে সমাজের ক্ষতি")
            )
        )
    )

    val allTopicIds: List<String> = subjects.flatMap { s -> s.topics.map { it.id } }
}
