package com.poralekha.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import com.poralekha.app.data.model.UserSettings

@Immutable
data class PoralekhaColors(
    val isDark: Boolean,
    val bgPage: Color,
    val bgSurface: Color,
    val bgSurfaceAlt: Color,
    val bgElevated: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val borderSubtle: Color,
    val borderStrong: Color,
    val accent: Color,
    val accentSoft: Color,
    val accentText: Color,
    val ruleBg: Color,
    val ruleBorder: Color,
    val ruleText: Color,
    val shortcutBg: Color,
    val shortcutBorder: Color,
    val shortcutText: Color,
    val highlightBg: Color,
    val highlightBorder: Color,
    val highlightText: Color,
    val tipBg: Color,
    val tipBorder: Color,
    val tipText: Color,
    val answerBg: Color,
    val answerBorder: Color,
    val answerText: Color,
    val mnemonicBg: Color,
    val mnemonicBorder: Color,
    val mnemonicText: Color,
    val trapBg: Color,
    val trapBorder: Color,
    val trapText: Color,
    val zebraRow: Color
)

val LightPoralekhaColors = PoralekhaColors(
    isDark = false,
    bgPage = Color(0xFFF3EFE6),
    bgSurface = Color(0xFFFFFEFB),
    bgSurfaceAlt = Color(0xFFF6F2E9),
    bgElevated = Color(0xFFFFFEFB),
    textPrimary = Color(0xFF1A1816),
    textSecondary = Color(0xFF3B3732),
    textMuted = Color(0xFF666057),
    borderSubtle = Color(0xFFDCD5C6),
    borderStrong = Color(0xFFB8AF9D),
    accent = Color(0xFF1D3557),
    accentSoft = Color(0xFFEDF1F6),
    accentText = Color(0xFF1D3557),
    ruleBg = Color(0xFFF6F8FB),
    ruleBorder = Color(0xFF1D3557),
    ruleText = Color(0xFF1B2A44),
    shortcutBg = Color(0xFFF4F8F5),
    shortcutBorder = Color(0xFF2B593C),
    shortcutText = Color(0xFF1C3D28),
    highlightBg = Color(0xFFFBF6F5),
    highlightBorder = Color(0xFF8B2635),
    highlightText = Color(0xFF5E1924),
    tipBg = Color(0xFFF7F4EC),
    tipBorder = Color(0xFF6B5B45),
    tipText = Color(0xFF3D3224),
    answerBg = Color(0xFFF3F7F3),
    answerBorder = Color(0xFF2B593C),
    answerText = Color(0xFF193B25),
    mnemonicBg = Color(0xFFF6F3FA),
    mnemonicBorder = Color(0xFF5B3F86),
    mnemonicText = Color(0xFF3A2659),
    trapBg = Color(0xFFFDF7EC),
    trapBorder = Color(0xFFB26A00),
    trapText = Color(0xFF6B4000),
    zebraRow = Color(0xFFFAF8F3)
)

val SepiaPoralekhaColors = PoralekhaColors(
    isDark = false,
    bgPage = Color(0xFFE9DEC7),
    bgSurface = Color(0xFFF7F0DF),
    bgSurfaceAlt = Color(0xFFEEE4CC),
    bgElevated = Color(0xFFFAF4E6),
    textPrimary = Color(0xFF2A2118),
    textSecondary = Color(0xFF473A2C),
    textMuted = Color(0xFF6D5C4A),
    borderSubtle = Color(0xFFD3C4A6),
    borderStrong = Color(0xFFB5A280),
    accent = Color(0xFF5C3718),
    accentSoft = Color(0xFFEADCC2),
    accentText = Color(0xFF5C3718),
    ruleBg = Color(0xFFEFE8D6),
    ruleBorder = Color(0xFF5C3718),
    ruleText = Color(0xFF382716),
    shortcutBg = Color(0xFFEAF0DF),
    shortcutBorder = Color(0xFF3D5A2A),
    shortcutText = Color(0xFF243918),
    highlightBg = Color(0xFFF3E4D8),
    highlightBorder = Color(0xFF7D2D2D),
    highlightText = Color(0xFF4D1A1A),
    tipBg = Color(0xFFEDE3CE),
    tipBorder = Color(0xFF6C573C),
    tipText = Color(0xFF3F311F),
    answerBg = Color(0xFFEAF0E1),
    answerBorder = Color(0xFF3D5A2A),
    answerText = Color(0xFF223B16),
    mnemonicBg = Color(0xFFECE3E9),
    mnemonicBorder = Color(0xFF5E3F6E),
    mnemonicText = Color(0xFF3B2546),
    trapBg = Color(0xFFF3E6C8),
    trapBorder = Color(0xFF8F5A12),
    trapText = Color(0xFF5A3608),
    zebraRow = Color(0xFFF2EAD7)
)

val DarkPoralekhaColors = PoralekhaColors(
    isDark = true,
    bgPage = Color(0xFF141412),
    bgSurface = Color(0xFF1D1C19),
    bgSurfaceAlt = Color(0xFF262521),
    bgElevated = Color(0xFF22211D),
    textPrimary = Color(0xFFEAE4D6),
    textSecondary = Color(0xFFC8C1B2),
    textMuted = Color(0xFF968F80),
    borderSubtle = Color(0xFF33312B),
    borderStrong = Color(0xFF4D4A41),
    accent = Color(0xFF8FB3D9),
    accentSoft = Color(0x248FB3D9),
    accentText = Color(0xFFA7C5E4),
    ruleBg = Color(0x148FB3D9),
    ruleBorder = Color(0xFF7EA3CC),
    ruleText = Color(0xFFC9DDF2),
    shortcutBg = Color(0x1778AD86),
    shortcutBorder = Color(0xFF72A680),
    shortcutText = Color(0xFFB7DEC1),
    highlightBg = Color(0x17D17D7D),
    highlightBorder = Color(0xFFC97F7F),
    highlightText = Color(0xFFF0C2C2),
    tipBg = Color(0x17BAA580),
    tipBorder = Color(0xFFA6926F),
    tipText = Color(0xFFDFD2BC),
    answerBg = Color(0x1A78AD86),
    answerBorder = Color(0xFF72A680),
    answerText = Color(0xFFBCE0C5),
    mnemonicBg = Color(0x17AA92D6),
    mnemonicBorder = Color(0xFFA58FD0),
    mnemonicText = Color(0xFFD9CDF0),
    trapBg = Color(0x17DEAA5A),
    trapBorder = Color(0xFFD4A053),
    trapText = Color(0xFFF0D6AB),
    zebraRow = Color(0xFF201F1C)
)

val LocalPoralekhaColors = staticCompositionLocalOf { LightPoralekhaColors }
val LocalReadingScale = staticCompositionLocalOf { 1.0f }

@Composable
fun PoralekhaTheme(
    settings: UserSettings,
    content: @Composable () -> Unit
) {
    val palette = when (settings.theme) {
        "sepia" -> SepiaPoralekhaColors
        "dark" -> DarkPoralekhaColors
        else -> LightPoralekhaColors
    }

    val scale = when (settings.fontSize) {
        "sm" -> 0.90f
        "lg" -> 1.12f
        "xl" -> 1.24f
        else -> 1.0f
    }

    val colorScheme = if (palette.isDark) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = Color(0xFF101820),
            primaryContainer = palette.accentSoft,
            onPrimaryContainer = palette.accentText,
            background = palette.bgPage,
            onBackground = palette.textPrimary,
            surface = palette.bgSurface,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.bgSurfaceAlt,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.borderSubtle
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = Color.White,
            primaryContainer = palette.accentSoft,
            onPrimaryContainer = palette.accentText,
            background = palette.bgPage,
            onBackground = palette.textPrimary,
            surface = palette.bgSurface,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.bgSurfaceAlt,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.borderSubtle
        )
    }

    CompositionLocalProvider(
        LocalPoralekhaColors provides palette,
        LocalReadingScale provides scale
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content
        )
    }
}
