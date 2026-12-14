package com.poralekha.app.data.remote

import com.poralekha.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Lightweight Firestore REST API client for reading Poralekha's public study content collections.
 * Decodes Firestore's typed wire format AND Poralekha's `__arr` nested-array codec automatically.
 */
class FirestoreRestClient {
    private val baseUrl =
        "https://firestore.googleapis.com/v1/projects/${BuildConfig.FIREBASE_PROJECT_ID}/databases/(default)/documents"
    private val apiKey = BuildConfig.FIREBASE_API_KEY

    private val client = OkHttpClient.Builder()
        .addInterceptor(AndroidApiKeyHeaders.interceptor)
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    suspend fun getDocumentAtPath(documentPath: String, idToken: String): JsonObject? =
        withContext(Dispatchers.IO) {
            val url = "$baseUrl/$documentPath?key=$apiKey"
            val req = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer $idToken")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (resp.code == 404) return@withContext null
                if (!resp.isSuccessful) throw IOException("HTTP ${resp.code} for $documentPath")
                val body = resp.body?.string() ?: return@withContext null
                val root = json.parseToJsonElement(body).jsonObject
                decodeDocumentFields(root)
            }
        }

    suspend fun patchDocumentAtPath(documentPath: String, data: JsonObject, idToken: String): Unit =
        withContext(Dispatchers.IO) {
            val url = "$baseUrl/$documentPath?key=$apiKey"
            val fieldsObj = JsonObject(data.mapValues { (_, v) -> encodeFirestoreValue(v) })
            val payload = JsonObject(mapOf("fields" to fieldsObj))
            val req = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer $idToken")
                .patch(payload.toString().toRequestBody(jsonMedia))
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    throw IOException("HTTP ${resp.code} writing $documentPath")
                }
            }
        }

    private fun encodeFirestoreValue(el: JsonElement): JsonObject = when (el) {
        is JsonNull -> buildJsonObject { put("nullValue", JsonNull) }
        is JsonPrimitive -> {
            if (el.isString) {
                buildJsonObject { put("stringValue", el.content) }
            } else {
                val b = el.booleanOrNull
                val l = el.longOrNull
                val d = el.doubleOrNull
                when {
                    b != null -> buildJsonObject { put("booleanValue", b) }
                    l != null -> buildJsonObject { put("integerValue", l.toString()) }
                    d != null -> buildJsonObject { put("doubleValue", d) }
                    else -> buildJsonObject { put("stringValue", el.content) }
                }
            }
        }
        is JsonArray -> buildJsonObject {
            put(
                "arrayValue",
                JsonObject(mapOf("values" to JsonArray(el.map { encodeFirestoreValue(it) })))
            )
        }
        is JsonObject -> buildJsonObject {
            put(
                "mapValue",
                JsonObject(mapOf("fields" to JsonObject(el.mapValues { (_, v) -> encodeFirestoreValue(v) })))
            )
        }
    }

    suspend fun getDocument(collection: String, docId: String): JsonObject? =
        withContext(Dispatchers.IO) {
            val url = "$baseUrl/$collection/$docId?key=$apiKey"
            val req = Request.Builder().url(url).get().build()
            client.newCall(req).execute().use { resp ->
                if (resp.code == 404) return@withContext null
                if (!resp.isSuccessful) throw IOException("HTTP ${resp.code} for $collection/$docId")
                val body = resp.body?.string() ?: return@withContext null
                val root = json.parseToJsonElement(body).jsonObject
                decodeDocumentFields(root)
            }
        }

    suspend fun getCollection(collection: String): List<Pair<String, JsonObject>> =
        withContext(Dispatchers.IO) {
            val results = mutableListOf<Pair<String, JsonObject>>()
            var pageToken: String? = null
            do {
                val urlBuilder = StringBuilder("$baseUrl/$collection?pageSize=200&key=$apiKey")
                if (!pageToken.isNullOrEmpty()) {
                    urlBuilder.append("&pageToken=").append(pageToken)
                }
                val req = Request.Builder().url(urlBuilder.toString()).get().build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) throw IOException("HTTP ${resp.code} for $collection")
                    val body = resp.body?.string() ?: return@withContext results
                    val root = json.parseToJsonElement(body).jsonObject
                    val docs = root["documents"]?.jsonArray ?: emptyList()
                    for (docEl in docs) {
                        val docObj = docEl.jsonObject
                        val name = docObj["name"]?.jsonPrimitive?.content ?: ""
                        val id = name.substringAfterLast('/')
                        val decoded = decodeDocumentFields(docObj)
                        results.add(id to decoded)
                    }
                    pageToken = root["nextPageToken"]?.jsonPrimitive?.content
                }
            } while (!pageToken.isNullOrEmpty())
            results
        }

    /**
     * Cheap change-detection fingerprint of a collection: lists only document names and their
     * server `updateTime` (field mask requests no real fields), so no content is downloaded.
     * Returns "<count>:<hash>"; any added, removed or edited document changes it.
     */
    suspend fun getCollectionSignature(collection: String): String =
        withContext(Dispatchers.IO) {
            val entries = mutableListOf<String>()
            var pageToken: String? = null
            do {
                val url = StringBuilder("$baseUrl/$collection?pageSize=300&mask.fieldPaths=updatedAt&key=$apiKey")
                if (!pageToken.isNullOrEmpty()) url.append("&pageToken=").append(pageToken)
                val req = Request.Builder().url(url.toString()).get().build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) throw IOException("HTTP ${resp.code} for $collection")
                    val body = resp.body?.string().orEmpty()
                    val root = json.parseToJsonElement(body).jsonObject
                    for (docEl in root["documents"]?.jsonArray ?: emptyList()) {
                        val d = docEl.jsonObject
                        val id = d["name"]?.jsonPrimitive?.content?.substringAfterLast('/') ?: ""
                        entries.add("$id@${d["updateTime"]?.jsonPrimitive?.content ?: ""}")
                    }
                    pageToken = root["nextPageToken"]?.jsonPrimitive?.content
                }
            } while (!pageToken.isNullOrEmpty())
            entries.sort()
            "${entries.size}:${entries.joinToString("|").hashCode()}"
        }

    private fun decodeDocumentFields(docObj: JsonObject): JsonObject {
        val fields = docObj["fields"]?.jsonObject ?: return JsonObject(emptyMap())
        val map = mutableMapOf<String, JsonElement>()
        for ((k, v) in fields) {
            map[k] = decodeFirestoreValue(v.jsonObject)
        }
        return JsonObject(map)
    }

    private fun decodeFirestoreValue(valueObj: JsonObject): JsonElement {
        valueObj["stringValue"]?.let { return JsonPrimitive(it.jsonPrimitive.content) }
        valueObj["booleanValue"]?.let { return JsonPrimitive(it.jsonPrimitive.booleanOrNull ?: false) }
        valueObj["integerValue"]?.let {
            val num = it.jsonPrimitive.content.toLongOrNull()
            return if (num != null) JsonPrimitive(num) else JsonPrimitive(it.jsonPrimitive.content)
        }
        valueObj["doubleValue"]?.let {
            val num = it.jsonPrimitive.doubleOrNull ?: it.jsonPrimitive.content.toDoubleOrNull()
            return if (num != null) JsonPrimitive(num) else JsonPrimitive(0.0)
        }
        valueObj["nullValue"]?.let { return JsonNull }
        valueObj["timestampValue"]?.let { return JsonPrimitive(it.jsonPrimitive.content) }

        valueObj["arrayValue"]?.let { arrObj ->
            val values = arrObj.jsonObject["values"]?.jsonArray ?: return JsonArray(emptyList())
            return JsonArray(values.map { decodeFirestoreValue(it.jsonObject) })
        }

        valueObj["mapValue"]?.let { mapObj ->
            val fields = mapObj.jsonObject["fields"]?.jsonObject ?: return JsonObject(emptyMap())
            // Decode Poralekha's nested array wrapper: { "__arr": [...] }
            if (fields.size == 1 && fields.containsKey("__arr")) {
                val inner = fields["__arr"]?.jsonObject
                if (inner != null && inner.containsKey("arrayValue")) {
                    return decodeFirestoreValue(inner)
                }
            }
            val out = mutableMapOf<String, JsonElement>()
            for ((k, v) in fields) {
                out[k] = decodeFirestoreValue(v.jsonObject)
            }
            return JsonObject(out)
        }

        return JsonNull
    }
}
