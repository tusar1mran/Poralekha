package com.poralekha.app.data.remote

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import okhttp3.Interceptor
import okhttp3.Response
import java.security.MessageDigest

/**
 * Google API keys restricted to "Android apps" only accept requests that identify the calling
 * app. For REST calls (not the Google Play services SDKs) that means sending the package name
 * and the SHA-1 of the signing certificate as X-Android-Package / X-Android-Cert headers.
 *
 * The certificate is read from the installed APK at runtime, so debug, release and any future
 * signing key work without code changes (the matching SHA-1 must be registered on the API key).
 */
object AndroidApiKeyHeaders {
    @Volatile private var packageName: String = ""
    @Volatile private var certSha1: String = ""

    fun init(context: Context) {
        packageName = context.packageName
        certSha1 = runCatching { signingCertSha1(context) }.getOrDefault("")
    }

    @Suppress("DEPRECATION")
    private fun signingCertSha1(context: Context): String {
        val pm = context.packageManager
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val info = pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
            val signing = info.signingInfo ?: return ""
            if (signing.hasMultipleSigners()) signing.apkContentsSigners else signing.signingCertificateHistory
        } else {
            pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES).signatures
        }
        val first = signatures?.firstOrNull() ?: return ""
        return MessageDigest.getInstance("SHA-1")
            .digest(first.toByteArray())
            .joinToString("") { "%02X".format(it) }
    }

    val interceptor = Interceptor { chain ->
        val builder = chain.request().newBuilder()
        if (packageName.isNotEmpty()) builder.header("X-Android-Package", packageName)
        if (certSha1.isNotEmpty()) builder.header("X-Android-Cert", certSha1)
        val response: Response = chain.proceed(builder.build())
        response
    }
}
