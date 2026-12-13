package com.kasarisan.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val EmeraldPrimary = Color(0xFF0F766E)
val EmeraldDark = Color(0xFF115E59)
val EmeraldLightBg = Color(0xFFECFDF5)
val SlateBg = Color(0xFFF8FAFC)
val SlateText = Color(0xFF0F172A)
val SlateMuted = Color(0xFF64748B)
val SlateBorder = Color(0xFFE2E8F0)
val AmberText = Color(0xFFB45309)
val AmberBg = Color(0xFFFFFBEB)
val RedDanger = Color(0xFFB91C1C)

private val LightColors = lightColorScheme(
    primary = EmeraldPrimary,
    onPrimary = Color.White,
    primaryContainer = EmeraldLightBg,
    onPrimaryContainer = EmeraldDark,
    secondary = Color(0xFF334155),
    background = SlateBg,
    surface = Color.White,
    onBackground = SlateText,
    onSurface = SlateText,
    outline = SlateBorder,
    error = RedDanger
)

private val AppTypography = Typography(
    titleLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 20.sp),
    titleMedium = TextStyle(fontWeight = FontWeight.Bold, fontSize = 16.sp),
    bodyMedium = TextStyle(fontSize = 14.sp),
    bodySmall = TextStyle(fontSize = 12.sp),
    labelMedium = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 12.sp, fontFamily = FontFamily.Default)
)

@Composable
fun KasArisanTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColors,
        typography = AppTypography,
        content = content
    )
}
