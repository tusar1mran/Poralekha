package com.poralekha.app.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.poralekha.app.data.model.MCQQuestion
import com.poralekha.app.data.model.McqOptions
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "cached_documents")
data class CachedDocumentEntity(
    @PrimaryKey val key: String,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "weeks")
data class WeekEntity(
    @PrimaryKey val weekNumber: Int,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "bank_modules")
data class BankModuleEntity(
    @PrimaryKey val slug: String,
    val sortOrder: Int,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "exams")
data class ExamEntity(
    @PrimaryKey val id: String,
    val sortOrder: Int,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "exam_sets")
data class ExamSetEntity(
    @PrimaryKey val id: String,
    val examId: String,
    val kind: String,
    val year: Int,
    val sortOrder: Int,
    val json: String,
    val updatedAt: Long
)

@Entity(tableName = "exam_set_questions")
data class ExamSetQuestionsEntity(
    @PrimaryKey val setId: String,
    val json: String,
    val updatedAt: Long
)

@Entity(
    tableName = "questions",
    indices = [
        Index(value = ["subject"]),
        Index(value = ["year"]),
        Index(value = ["source"])
    ]
)
data class QuestionIndexEntity(
    @PrimaryKey val id: String,
    val source: String, // "govt" or "bank"
    val week: Int,
    val subject: String,
    val topic: String,
    val question: String,
    val optionA: String,
    val optionB: String,
    val optionC: String,
    val optionD: String,
    val correctAnswer: String,
    val explanation: String,
    val examOrg: String,
    val examCategory: String,
    val year: Int,
    val isModelTest: Boolean,
    val examSetId: String?,
    val moduleSlug: String?
) {
    fun toMcq(): MCQQuestion = MCQQuestion(
        id = id,
        week = week,
        subject = subject,
        topic = topic,
        question = question,
        options = McqOptions(a = optionA, b = optionB, c = optionC, d = optionD),
        correctAnswer = correctAnswer,
        explanation = explanation,
        examOrg = examOrg,
        examCategory = examCategory,
        year = year,
        isModelTest = isModelTest,
        examSetId = examSetId,
        moduleSlug = moduleSlug
    )

    companion object {
        fun fromMcq(q: MCQQuestion, source: String): QuestionIndexEntity = QuestionIndexEntity(
            id = q.id,
            source = source,
            week = q.week,
            subject = q.subject,
            topic = q.topic,
            question = q.question,
            optionA = q.options.a,
            optionB = q.options.b,
            optionC = q.options.c,
            optionD = q.options.d,
            correctAnswer = q.correctAnswer,
            explanation = q.explanation,
            examOrg = q.examOrg,
            examCategory = q.examCategory,
            year = q.year,
            isModelTest = q.isModelTest,
            examSetId = q.examSetId,
            moduleSlug = q.moduleSlug
        )
    }
}

data class SubjectCountRow(
    val subject: String,
    val cnt: Int
)

@Entity(tableName = "sync_meta")
data class SyncMetaEntity(
    @PrimaryKey val id: String = "main",
    val lastSyncedAt: Long = 0L,
    val weeksCount: Int = 0,
    val bankModulesCount: Int = 0,
    val examsCount: Int = 0,
    val examSetsCount: Int = 0,
    val cachedQuestionSetsCount: Int = 0
)

@Dao
interface PoralekhaDao {
    // Singleton documents
    @Query("SELECT * FROM cached_documents WHERE `key` = :key LIMIT 1")
    fun observeDocument(key: String): Flow<CachedDocumentEntity?>

    @Query("SELECT * FROM cached_documents WHERE `key` = :key LIMIT 1")
    suspend fun getDocument(key: String): CachedDocumentEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDocument(doc: CachedDocumentEntity)

    @Query("DELETE FROM cached_documents WHERE `key` = :key")
    suspend fun deleteDocument(key: String)

    // Weeks
    @Query("SELECT * FROM weeks ORDER BY weekNumber ASC")
    fun observeAllWeeks(): Flow<List<WeekEntity>>

    @Query("SELECT * FROM weeks WHERE weekNumber = :week LIMIT 1")
    fun observeWeek(week: Int): Flow<WeekEntity?>

    @Query("SELECT * FROM weeks ORDER BY weekNumber ASC")
    suspend fun getAllWeeks(): List<WeekEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertWeeks(weeks: List<WeekEntity>)

    // Bank Modules
    @Query("SELECT * FROM bank_modules ORDER BY sortOrder ASC")
    fun observeBankModules(): Flow<List<BankModuleEntity>>

    @Query("SELECT * FROM bank_modules WHERE slug = :slug LIMIT 1")
    fun observeBankModule(slug: String): Flow<BankModuleEntity?>

    @Query("SELECT * FROM bank_modules ORDER BY sortOrder ASC")
    suspend fun getAllBankModules(): List<BankModuleEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBankModules(modules: List<BankModuleEntity>)

    // Exams
    @Query("SELECT * FROM exams ORDER BY sortOrder ASC")
    fun observeExams(): Flow<List<ExamEntity>>

    @Query("SELECT * FROM exams WHERE id = :id LIMIT 1")
    fun observeExam(id: String): Flow<ExamEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertExams(exams: List<ExamEntity>)

    // Exam Sets
    @Query("SELECT * FROM exam_sets ORDER BY CASE WHEN kind = 'past' THEN 0 ELSE 1 END, year DESC, sortOrder ASC")
    fun observeAllExamSets(): Flow<List<ExamSetEntity>>

    @Query("SELECT * FROM exam_sets WHERE examId = :examId ORDER BY CASE WHEN kind = 'past' THEN 0 ELSE 1 END, year DESC, sortOrder ASC")
    fun observeExamSetsByExam(examId: String): Flow<List<ExamSetEntity>>

    @Query("SELECT * FROM exam_sets WHERE id = :setId LIMIT 1")
    fun observeExamSet(setId: String): Flow<ExamSetEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertExamSets(sets: List<ExamSetEntity>)

    // Exam Set Questions (per-paper storage, never loaded all at once!)
    @Query("SELECT * FROM exam_set_questions WHERE setId = :setId LIMIT 1")
    fun observeExamSetQuestions(setId: String): Flow<ExamSetQuestionsEntity?>

    @Query("SELECT * FROM exam_set_questions WHERE setId = :setId LIMIT 1")
    suspend fun getExamSetQuestions(setId: String): ExamSetQuestionsEntity?

    @Query("SELECT COUNT(*) FROM exam_set_questions")
    suspend fun countCachedExamSetQuestions(): Int

    @Query("SELECT setId FROM exam_set_questions")
    suspend fun getCachedExamSetIds(): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertExamSetQuestions(item: ExamSetQuestionsEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertExamSetQuestionsList(items: List<ExamSetQuestionsEntity>)

    // Indexed Questions table (fast, low-memory SQLite search & custom exam)
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertQuestions(items: List<QuestionIndexEntity>)

    @Query("SELECT COUNT(*) FROM questions")
    suspend fun countAllIndexedQuestions(): Int

    @Query("SELECT COUNT(*) FROM questions")
    fun observeTotalQuestionCount(): Flow<Int>

    @Query("SELECT DISTINCT year FROM questions WHERE year > 1990 ORDER BY year DESC LIMIT 12")
    suspend fun getAvailableYears(): List<Int>

    @Query(
        """
        SELECT * FROM questions
        WHERE (:subject = '' OR subject = :subject)
          AND (:year = 0 OR year = :year)
          AND (
            :q = '' OR
            question LIKE '%' || :q || '%' OR
            topic LIKE '%' || :q || '%' OR
            examOrg LIKE '%' || :q || '%' OR
            explanation LIKE '%' || :q || '%' OR
            optionA LIKE '%' || :q || '%' OR
            optionB LIKE '%' || :q || '%' OR
            optionC LIKE '%' || :q || '%' OR
            optionD LIKE '%' || :q || '%' OR
            CAST(year AS TEXT) LIKE '%' || :qEn || '%'
          )
        ORDER BY year DESC, id ASC
        LIMIT :limit
        """
    )
    suspend fun queryQuestions(
        subject: String,
        year: Int,
        q: String,
        qEn: String,
        limit: Int
    ): List<QuestionIndexEntity>

    @Query(
        """
        SELECT COUNT(*) FROM questions
        WHERE (:subject = '' OR subject = :subject)
          AND (:year = 0 OR year = :year)
          AND (
            :q = '' OR
            question LIKE '%' || :q || '%' OR
            topic LIKE '%' || :q || '%' OR
            examOrg LIKE '%' || :q || '%' OR
            explanation LIKE '%' || :q || '%' OR
            optionA LIKE '%' || :q || '%' OR
            optionB LIKE '%' || :q || '%' OR
            optionC LIKE '%' || :q || '%' OR
            optionD LIKE '%' || :q || '%' OR
            CAST(year AS TEXT) LIKE '%' || :qEn || '%'
          )
        """
    )
    suspend fun countMatchingQuestions(
        subject: String,
        year: Int,
        q: String,
        qEn: String
    ): Int

    @Query(
        """
        SELECT * FROM questions
        WHERE id IN (:ids)
          AND (:subject = '' OR subject = :subject)
          AND (:year = 0 OR year = :year)
          AND (
            :q = '' OR
            question LIKE '%' || :q || '%' OR
            topic LIKE '%' || :q || '%' OR
            examOrg LIKE '%' || :q || '%' OR
            explanation LIKE '%' || :q || '%'
          )
        ORDER BY year DESC, id ASC
        LIMIT :limit
        """
    )
    suspend fun queryBookmarkedQuestions(
        ids: List<String>,
        subject: String,
        year: Int,
        q: String,
        limit: Int
    ): List<QuestionIndexEntity>

    @Query(
        """
        SELECT subject, COUNT(*) AS cnt FROM questions
        WHERE (:source = 'both' OR source = :source)
        GROUP BY subject
        """
    )
    suspend fun getSubjectCounts(source: String): List<SubjectCountRow>

    @Query(
        """
        SELECT subject, COUNT(*) AS cnt FROM questions
        WHERE id IN (:ids) AND (:source = 'both' OR source = :source)
        GROUP BY subject
        """
    )
    suspend fun getBookmarkedSubjectCounts(source: String, ids: List<String>): List<SubjectCountRow>

    @Query(
        """
        SELECT * FROM questions
        WHERE subject = :subject AND (:source = 'both' OR source = :source)
        ORDER BY RANDOM()
        LIMIT :limit
        """
    )
    suspend fun getRandomQuestions(source: String, subject: String, limit: Int): List<QuestionIndexEntity>

    @Query(
        """
        SELECT * FROM questions
        WHERE id IN (:ids) AND subject = :subject AND (:source = 'both' OR source = :source)
        ORDER BY RANDOM()
        LIMIT :limit
        """
    )
    suspend fun getRandomBookmarkedQuestions(
        source: String,
        subject: String,
        ids: List<String>,
        limit: Int
    ): List<QuestionIndexEntity>

    // Sync metadata
    @Query("SELECT * FROM sync_meta WHERE id = 'main' LIMIT 1")
    fun observeSyncMeta(): Flow<SyncMetaEntity?>

    @Query("SELECT * FROM sync_meta WHERE id = 'main' LIMIT 1")
    suspend fun getSyncMeta(): SyncMetaEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSyncMeta(meta: SyncMetaEntity)
}

val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS `questions` (
                `id` TEXT NOT NULL,
                `source` TEXT NOT NULL,
                `week` INTEGER NOT NULL,
                `subject` TEXT NOT NULL,
                `topic` TEXT NOT NULL,
                `question` TEXT NOT NULL,
                `optionA` TEXT NOT NULL,
                `optionB` TEXT NOT NULL,
                `optionC` TEXT NOT NULL,
                `optionD` TEXT NOT NULL,
                `correctAnswer` TEXT NOT NULL,
                `explanation` TEXT NOT NULL,
                `examOrg` TEXT NOT NULL,
                `examCategory` TEXT NOT NULL,
                `year` INTEGER NOT NULL,
                `isModelTest` INTEGER NOT NULL,
                `examSetId` TEXT,
                `moduleSlug` TEXT,
                PRIMARY KEY(`id`)
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_questions_subject` ON `questions` (`subject`)")
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_questions_year` ON `questions` (`year`)")
        db.execSQL("CREATE INDEX IF NOT EXISTS `index_questions_source` ON `questions` (`source`)")
    }
}

@Database(
    entities = [
        CachedDocumentEntity::class,
        WeekEntity::class,
        BankModuleEntity::class,
        ExamEntity::class,
        ExamSetEntity::class,
        ExamSetQuestionsEntity::class,
        QuestionIndexEntity::class,
        SyncMetaEntity::class
    ],
    version = 2,
    exportSchema = false
)
abstract class PoralekhaDatabase : RoomDatabase() {
    abstract fun dao(): PoralekhaDao

    companion object {
        @Volatile
        private var INSTANCE: PoralekhaDatabase? = null

        fun getInstance(context: Context): PoralekhaDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    PoralekhaDatabase::class.java,
                    "poralekha_offline.db"
                )
                    .addMigrations(MIGRATION_1_2)
                    .fallbackToDestructiveMigration()
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
