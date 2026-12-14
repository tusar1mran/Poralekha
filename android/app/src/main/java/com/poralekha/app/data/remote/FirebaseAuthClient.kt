package com.poralekha.app.data.remote

import com.poralekha.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

@Serializable
data class AuthSession(
    val uid: String,
    val email: String = "",
    val displayName: String = "",
    val photoUrl: String = "",
    val idToken: String = "",
    val refreshToken: String = "",
    val expiresAtMs: Long = 0L,
    /** "password" for email/password accounts, "google.com" for Google, "" if not yet known. */
    val providerId: String = ""
) {
    fun isExpired(): Boolean = System.currentTimeMillis() >= (expiresAtMs - 60_000L)
}

class FirebaseAuthException(val code: String, override val message: String) : Exception(message)

class FirebaseAuthClient {
    private val apiKey = BuildConfig.FIREBASE_API_KEY
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }

    private val client = OkHttpClient.Builder()
        .addInterceptor(AndroidApiKeyHeaders.interceptor)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .build()

    suspend fun signInWithEmail(email: String, password: String): AuthSession = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("email", email.trim())
            put("password", password)
            put("returnSecureToken", true)
        }
        val root = postJson(
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$apiKey",
            payload
        )
        parseAuthSession(root).copy(providerId = "password")
    }

    suspend fun signUpWithEmail(name: String, email: String, password: String): AuthSession = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("email", email.trim())
            put("password", password)
            put("returnSecureToken", true)
        }
        val root = postJson(
            "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$apiKey",
            payload
        )
        val session = parseAuthSession(root).copy(providerId = "password")
        val cleanName = name.trim()
        if (cleanName.isNotEmpty()) {
            runCatching {
                val upd = buildJsonObject {
                    put("idToken", session.idToken)
                    put("displayName", cleanName)
                    put("returnSecureToken", false)
                }
                postJson("https://identitytoolkit.googleapis.com/v1/accounts:update?key=$apiKey", upd)
            }
            session.copy(displayName = cleanName)
        } else {
            session
        }
    }

    suspend fun signInWithGoogleIdToken(googleIdToken: String): AuthSession = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("postBody", "id_token=$googleIdToken&providerId=google.com")
            put("requestUri", "http://localhost")
            put("returnIdpCredential", true)
            put("returnSecureToken", true)
        }
        val root = postJson(
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=$apiKey",
            payload
        )
        val base = parseAuthSession(root).copy(providerId = "google.com")
        base.copy(
            displayName = root["displayName"]?.jsonPrimitive?.content ?: base.displayName,
            photoUrl = root["photoUrl"]?.jsonPrimitive?.content ?: base.photoUrl
        )
    }

    /** Updates display name and photo URL (blank photo URL removes the photo). */
    suspend fun updateProfile(session: AuthSession, name: String, photoUrl: String): AuthSession =
        withContext(Dispatchers.IO) {
            val cleanName = name.trim()
            val cleanPhoto = photoUrl.trim()
            val payload = buildJsonObject {
                put("idToken", session.idToken)
                put("displayName", cleanName)
                if (cleanPhoto.isNotEmpty()) {
                    put("photoUrl", cleanPhoto)
                } else {
                    put("deleteAttribute", kotlinx.serialization.json.buildJsonArray {
                        add(kotlinx.serialization.json.JsonPrimitive("PHOTO_URL"))
                    })
                }
                put("returnSecureToken", false)
            }
            postJson("https://identitytoolkit.googleapis.com/v1/accounts:update?key=$apiKey", payload)
            session.copy(displayName = cleanName, photoUrl = cleanPhoto)
        }

    suspend fun sendPasswordReset(email: String) = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("requestType", "PASSWORD_RESET")
            put("email", email.trim())
        }
        postJson("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=$apiKey", payload)
    }

    suspend fun refreshSession(session: AuthSession): AuthSession = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("grant_type", "refresh_token")
            put("refresh_token", session.refreshToken)
        }
        val root = postJson("https://securetoken.googleapis.com/v1/token?key=$apiKey", payload)
        val newIdToken = root["id_token"]?.jsonPrimitive?.content
            ?: throw FirebaseAuthException("TOKEN_REFRESH_FAILED", "সেশন রিফ্রেশ করা যায়নি।")
        val newRefresh = root["refresh_token"]?.jsonPrimitive?.content ?: session.refreshToken
        val expiresInSec = root["expires_in"]?.jsonPrimitive?.content?.toLongOrNull() ?: 3600L
        session.copy(
            idToken = newIdToken,
            refreshToken = newRefresh,
            expiresAtMs = System.currentTimeMillis() + expiresInSec * 1000L
        )
    }

    suspend fun fetchAccountProfile(session: AuthSession): AuthSession = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("idToken", session.idToken)
        }
        val root = postJson("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=$apiKey", payload)
        val userObj = root["users"]?.jsonArray?.firstOrNull()?.jsonObject ?: return@withContext session
        val providers = userObj["providerUserInfo"]?.jsonArray
            ?.mapNotNull { it.jsonObject["providerId"]?.jsonPrimitive?.content }
            .orEmpty()
        val provider = when {
            "password" in providers -> "password"
            providers.isNotEmpty() -> providers.first()
            else -> session.providerId
        }
        session.copy(
            providerId = provider,
            email = userObj["email"]?.jsonPrimitive?.content ?: session.email,
            displayName = userObj["displayName"]?.jsonPrimitive?.content ?: session.displayName,
            photoUrl = userObj["photoUrl"]?.jsonPrimitive?.content ?: session.photoUrl
        )
    }

    private fun parseAuthSession(root: JsonObject): AuthSession {
        val uid = root["localId"]?.jsonPrimitive?.content ?: ""
        val email = root["email"]?.jsonPrimitive?.content ?: ""
        val displayName = root["displayName"]?.jsonPrimitive?.content ?: ""
        val photoUrl = root["profilePicture"]?.jsonPrimitive?.content ?: ""
        val idToken = root["idToken"]?.jsonPrimitive?.content ?: ""
        val refreshToken = root["refreshToken"]?.jsonPrimitive?.content ?: ""
        val expiresIn = root["expiresIn"]?.jsonPrimitive?.content?.toLongOrNull() ?: 3600L
        return AuthSession(
            uid = uid,
            email = email,
            displayName = displayName,
            photoUrl = photoUrl,
            idToken = idToken,
            refreshToken = refreshToken,
            expiresAtMs = System.currentTimeMillis() + expiresIn * 1000L
        )
    }

    private fun postJson(url: String, bodyObj: JsonObject): JsonObject {
        val req = Request.Builder()
            .url(url)
            .post(bodyObj.toString().toRequestBody(jsonMedia))
            .build()
        try {
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string() ?: "{}"
                val parsed = runCatching { json.parseToJsonElement(text).jsonObject }
                    .getOrElse { JsonObject(emptyMap()) }
                if (!resp.isSuccessful) {
                    val code = parsed["error"]?.jsonObject?.get("message")?.jsonPrimitive?.content
                        ?: "HTTP_${resp.code}"
                    throw FirebaseAuthException(code, mapAuthErrorBn(code))
                }
                return parsed
            }
        } catch (e: FirebaseAuthException) {
            throw e
        } catch (_: IOException) {
            throw FirebaseAuthException(
                "NETWORK",
                "ইন্টারনেট সংযোগে সমস্যা হয়েছে। নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।"
            )
        }
    }

    private fun mapAuthErrorBn(code: String): String = when {
        code.startsWith("INVALID_LOGIN_CREDENTIALS") ||
            code.startsWith("EMAIL_NOT_FOUND") ||
            code.startsWith("INVALID_PASSWORD") ->
            "ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।"
        code.startsWith("EMAIL_EXISTS") ->
            "এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট খোলা আছে।"
        code.startsWith("WEAK_PASSWORD") ->
            "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।"
        code.startsWith("INVALID_EMAIL") ->
            "সঠিক ইমেইল ঠিকানা লিখুন।"
        code.startsWith("TOO_MANY_ATTEMPTS") ->
            "অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।"
        code.startsWith("OPERATION_NOT_ALLOWED") ->
            "Firebase Console-এ ইমেইল লগইন চালু নেই।"
        else -> "অথেনটিকেশন সম্পন্ন করা যায়নি ($code)।"
    }
}
