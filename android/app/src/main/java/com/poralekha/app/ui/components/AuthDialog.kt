package com.poralekha.app.ui.components

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.poralekha.app.data.remote.FirebaseAuthException
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import kotlinx.coroutines.launch
import androidx.compose.ui.platform.LocalContext
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.OutlinedButton
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.poralekha.app.BuildConfig

@Composable
fun AuthDialog(
    repository: PoralekhaRepository,
    onDismiss: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    var mode by remember { mutableStateOf("login") } // login | signup | reset
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var infoMsg by remember { mutableStateOf<String?>(null) }

    val googleClient = remember {
        GoogleSignIn.getClient(
            context,
            GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(BuildConfig.GOOGLE_WEB_CLIENT_ID)
                .requestEmail()
                .build()
        )
    }
    val googleLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        try {
            val account = GoogleSignIn.getSignedInAccountFromIntent(result.data)
                .getResult(ApiException::class.java)
            val token = account.idToken
            if (token == null) {
                errorMsg = "Google টোকেন পাওয়া যায়নি।"
                busy = false
            } else {
                scope.launch {
                    try {
                        repository.signInWithGoogle(token)
                        onDismiss()
                    } catch (e: FirebaseAuthException) {
                        errorMsg = e.message
                    } catch (e: Exception) {
                        errorMsg = e.localizedMessage ?: "সমস্যা হয়েছে। আবার চেষ্টা করুন।"
                    } finally {
                        busy = false
                    }
                }
            }
        } catch (e: ApiException) {
            // 12501 = user cancelled
            if (e.statusCode != 12501) {
                errorMsg = "Google দিয়ে লগইন করা যায়নি (কোড ${e.statusCode})।"
            }
            busy = false
        }
    }

    Dialog(onDismissRequest = { if (!busy) onDismiss() }) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = c.bgElevated,
            border = BorderStroke(1.dp, c.borderStrong),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                // Header
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = when (mode) {
                            "signup" -> "নতুন অ্যাকাউন্ট খুলুন"
                            "reset" -> "পাসওয়ার্ড রিসেট"
                            else -> "লগইন করুন"
                        },
                        color = c.textPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp
                    )
                    IconButton(onClick = { if (!busy) onDismiss() }, modifier = Modifier.size(30.dp)) {
                        Icon(Icons.Outlined.Close, contentDescription = "বন্ধ করুন", tint = c.textMuted)
                    }
                }

                Spacer(Modifier.height(10.dp))

                // Tabs: লগইন / অ্যাকাউন্ট খুলুন
                if (mode != "reset") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(c.bgSurfaceAlt)
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        listOf("login" to "লগইন", "signup" to "অ্যাকাউন্ট খুলুন").forEach { (id, label) ->
                            val active = mode == id
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (active) c.bgSurface else Color.Transparent)
                                    .clickable {
                                        if (!busy) {
                                            mode = id
                                            errorMsg = null
                                            infoMsg = null
                                        }
                                    }
                                    .padding(vertical = 8.dp)
                            ) {
                                Text(
                                    text = label,
                                    color = if (active) c.accentText else c.textSecondary,
                                    fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                    fontSize = 13.sp
                                )
                            }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                }

                if (mode == "signup") {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("আপনার নাম") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                }

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("ইমেইল") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier.fillMaxWidth()
                )

                if (mode != "reset") {
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("পাসওয়ার্ড") },
                        singleLine = true,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                    contentDescription = null
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                if (errorMsg != null) {
                    Spacer(Modifier.height(10.dp))
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = c.highlightBg,
                        border = BorderStroke(1.dp, c.highlightBorder.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = errorMsg!!,
                            color = c.highlightText,
                            fontSize = 12.5.sp,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }

                if (infoMsg != null) {
                    Spacer(Modifier.height(10.dp))
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = c.answerBg,
                        border = BorderStroke(1.dp, c.answerBorder.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = infoMsg!!,
                            color = c.answerText,
                            fontSize = 12.5.sp,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))

                Button(
                    onClick = {
                        errorMsg = null
                        infoMsg = null
                        val cleanEmail = email.trim()
                        if (cleanEmail.isEmpty()) {
                            errorMsg = "অনুগ্রহ করে আপনার ইমেইল দিন।"
                            return@Button
                        }
                        if (mode != "reset" && password.length < 6) {
                            errorMsg = "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।"
                            return@Button
                        }
                        scope.launch {
                            busy = true
                            try {
                                when (mode) {
                                    "signup" -> {
                                        repository.signUpWithEmail(name, cleanEmail, password)
                                        onDismiss()
                                    }
                                    "reset" -> {
                                        repository.sendPasswordReset(cleanEmail)
                                        infoMsg = "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।"
                                    }
                                    else -> {
                                        repository.signInWithEmail(cleanEmail, password)
                                        onDismiss()
                                    }
                                }
                            } catch (e: FirebaseAuthException) {
                                errorMsg = e.message
                            } catch (e: Exception) {
                                errorMsg = e.localizedMessage ?: "সমস্যা হয়েছে। আবার চেষ্টা করুন।"
                            } finally {
                                busy = false
                            }
                        }
                    },
                    enabled = !busy,
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) {
                    if (busy) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = Color.White)
                    } else {
                        Text(
                            text = when (mode) {
                                "signup" -> "অ্যাকাউন্ট তৈরি করুন"
                                "reset" -> "রিসেট লিংক পাঠান"
                                else -> "লগইন করুন"
                            },
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                if (mode != "reset") {
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = {
                            errorMsg = null
                            infoMsg = null
                            busy = true
                            // signOut first so the account chooser is always shown
                            googleClient.signOut().addOnCompleteListener {
                                googleLauncher.launch(googleClient.signInIntent)
                            }
                        },
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Text("Google দিয়ে লগইন করুন", fontWeight = FontWeight.Bold, color = c.textPrimary)
                    }
                }

                Spacer(Modifier.height(6.dp))

                Row(
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    if (mode == "login") {
                        TextButton(onClick = {
                            if (!busy) {
                                mode = "reset"
                                errorMsg = null
                                infoMsg = null
                            }
                        }) {
                            Text("পাসওয়ার্ড ভুলে গেছেন?", color = c.accentText, fontSize = 12.5.sp)
                        }
                    } else if (mode == "reset") {
                        TextButton(onClick = {
                            if (!busy) {
                                mode = "login"
                                errorMsg = null
                                infoMsg = null
                            }
                        }) {
                            Text("লগইনে ফিরে যান", color = c.accentText, fontSize = 12.5.sp)
                        }
                    }
                }
            }
        }
    }
}
