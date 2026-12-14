package com.poralekha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.poralekha.app.data.remote.AuthSession
import com.poralekha.app.data.remote.FirebaseAuthException
import com.poralekha.app.data.repository.PoralekhaRepository
import com.poralekha.app.ui.theme.LocalPoralekhaColors
import kotlinx.coroutines.launch

/** Lets an email/password user change their display name and profile photo URL. */
@Composable
fun EditProfileDialog(
    repository: PoralekhaRepository,
    session: AuthSession,
    onDismiss: () -> Unit
) {
    val c = LocalPoralekhaColors.current
    val scope = rememberCoroutineScope()

    var name by remember { mutableStateOf(session.displayName) }
    var photoUrl by remember { mutableStateOf(session.photoUrl) }
    var busy by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val trimmedPhoto = photoUrl.trim()
    val photoLooksValid = trimmedPhoto.isEmpty() ||
        trimmedPhoto.startsWith("https://") || trimmedPhoto.startsWith("http://")

    Dialog(onDismissRequest = { if (!busy) onDismiss() }) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = c.bgElevated,
            border = BorderStroke(1.dp, c.borderStrong),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("প্রোফাইল আপডেট", color = c.textPrimary, fontWeight = FontWeight.Bold, fontSize = 17.sp)

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    ProfileAvatar(
                        photoUrl = if (photoLooksValid) trimmedPhoto else "",
                        initial = name.ifBlank { session.email }.take(1).uppercase(),
                        size = 64.dp,
                        fontSize = 26.sp
                    )
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("আপনার নাম") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = photoUrl,
                    onValueChange = { photoUrl = it },
                    label = { Text("প্রোফাইল ছবির লিংক (ঐচ্ছিক)") },
                    singleLine = true,
                    isError = !photoLooksValid,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                    modifier = Modifier.fillMaxWidth()
                )
                Text(
                    "ছবির সরাসরি লিংক (https://...) দিন। খালি রাখলে ছবি সরে যাবে।",
                    color = c.textMuted,
                    fontSize = 11.5.sp
                )

                if (errorMsg != null) {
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

                Spacer(Modifier.height(2.dp))

                Button(
                    onClick = {
                        errorMsg = null
                        if (name.isBlank()) {
                            errorMsg = "অনুগ্রহ করে নাম দিন।"
                            return@Button
                        }
                        if (!photoLooksValid) {
                            errorMsg = "ছবির লিংক http:// বা https:// দিয়ে শুরু হতে হবে।"
                            return@Button
                        }
                        scope.launch {
                            busy = true
                            try {
                                repository.updateProfile(name, trimmedPhoto)
                                onDismiss()
                            } catch (e: FirebaseAuthException) {
                                errorMsg = e.message
                            } catch (e: Exception) {
                                errorMsg = e.localizedMessage ?: "সমস্যা হয়েছে। আবার চেষ্টা করুন।"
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
                        Text("সেভ করুন", fontWeight = FontWeight.Bold)
                    }
                }
                OutlinedButton(
                    onClick = { if (!busy) onDismiss() },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("বাতিল", color = c.textPrimary)
                }
            }
        }
    }
}
