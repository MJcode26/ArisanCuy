package com.kasarisan.app.util

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.core.content.FileProvider
import com.kasarisan.app.data.ArisanConfig
import com.kasarisan.app.data.ArisanEngine
import com.kasarisan.app.data.ArisanPeriod
import com.kasarisan.app.data.ComputedLedgerRow
import com.kasarisan.app.data.InvitationLetterData
import com.kasarisan.app.data.MulangNaroMode
import java.io.File
import java.io.FileOutputStream
import java.net.URLEncoder

object ReportGenerator {

    fun openWhatsAppChat(context: Context, phone: String, message: String) {
        val cleanPhone = ArisanEngine.normalizeWhatsapp(phone)
        val encoded = URLEncoder.encode(message, "UTF-8")
        val url = if (cleanPhone.isNotBlank()) {
            "https://wa.me/$cleanPhone?text=$encoded"
        } else {
            "https://wa.me/?text=$encoded"
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        context.startActivity(intent)
    }

    fun shareFileToWhatsApp(
        context: Context,
        file: File,
        mimeType: String,
        caption: String? = null
    ) {
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            if (!caption.isNullOrBlank()) {
                putExtra(Intent.EXTRA_TEXT, caption)
            }
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            `package` = "com.whatsapp"
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            // Fallback to system share sheet if WhatsApp package is absent or WhatsApp Business is used
            intent.`package` = null
            context.startActivity(Intent.createChooser(intent, "Bagikan Rekap Arisan"))
        }
    }

    fun renderReportBitmap(
        config: ArisanConfig,
        period: ArisanPeriod,
        rows: List<ComputedLedgerRow>,
        hostName: String,
        cumulativeKas: Long
    ): Bitmap {
        val settlement = ArisanEngine.computePeriodSettlement(rows, config)
        val width = 1440
        val rowHeight = 52
        val headerHeight = 160
        val kpiHeight = 110
        val tableHeaderH = 50
        val tableTop = 44 + headerHeight + 24 + kpiHeight + 24
        val tableHeight = tableHeaderH + rows.size * rowHeight + 52
        val totalHeight = tableTop + tableHeight + 130

        val bitmap = Bitmap.createBitmap(width, totalHeight, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.parseColor("#F8FAFC"))

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val marginX = 44f
        val contentW = width - marginX * 2

        // Header banner
        paint.color = Color.parseColor("#0F766E")
        canvas.drawRoundRect(RectF(marginX, 44f, marginX + contentW, 44f + headerHeight), 16f, 16f, paint)

        paint.color = Color.parseColor("#CCFBF1")
        paint.textSize = 18f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText("REKAP LAPORAN KEUANGAN ARISAN MULANG-NARO", marginX + 28f, 88f, paint)

        paint.color = Color.WHITE
        paint.textSize = 34f
        canvas.drawText(config.namaGrup, marginX + 28f, 134f, paint)

        paint.color = Color.parseColor("#E2E8F0")
        paint.textSize = 20f
        paint.typeface = Typeface.DEFAULT
        canvas.drawText(
            "Periode: ${period.bulanLabel} (Bulan ke-${period.periodeKe})  ·  Tuan Rumah: $hostName",
            marginX + 28f,
            174f,
            paint
        )

        // 4 KPI Cards
        val kpiTop = 44f + headerHeight + 24f
        val gap = 16f
        val cardW = (contentW - gap * 3) / 4f
        val kpis = listOf(
            Triple("Setoran Bruto", ArisanEngine.formatRupiah(settlement.totalSetoranBrutoPaid), "#0F172A"),
            Triple("Potongan Host", "-${ArisanEngine.formatRupiah(settlement.totalPotonganTuanRumah)}", "#B45309"),
            Triple("Dana Bersih Host", ArisanEngine.formatRupiah(settlement.danaBersihTuanRumahPaid), "#0F766E"),
            Triple("Saldo Kas Total", ArisanEngine.formatRupiah(cumulativeKas), "#0F172A")
        )
        kpis.forEachIndexed { idx, (title, value, hex) ->
            val cx = marginX + idx * (cardW + gap)
            paint.color = Color.WHITE
            canvas.drawRoundRect(RectF(cx, kpiTop, cx + cardW, kpiTop + kpiHeight), 12f, 12f, paint)
            paint.style = Paint.Style.STROKE
            paint.color = Color.parseColor("#E2E8F0")
            paint.strokeWidth = 2f
            canvas.drawRoundRect(RectF(cx, kpiTop, cx + cardW, kpiTop + kpiHeight), 12f, 12f, paint)
            paint.style = Paint.Style.FILL

            paint.color = Color.parseColor("#64748B")
            paint.textSize = 18f
            paint.typeface = Typeface.DEFAULT
            canvas.drawText(title, cx + 18f, kpiTop + 34f, paint)

            paint.color = Color.parseColor(hex)
            paint.textSize = 26f
            paint.typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
            canvas.drawText(value, cx + 18f, kpiTop + 78f, paint)
        }

        // Table Header
        paint.color = Color.parseColor("#0F172A")
        canvas.drawRoundRect(RectF(marginX, tableTop.toFloat(), marginX + contentW, (tableTop + tableHeaderH).toFloat()), 10f, 10f, paint)
        paint.color = Color.WHITE
        paint.textSize = 18f
        paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        canvas.drawText("No", marginX + 18f, tableTop + 32f, paint)
        canvas.drawText("Nama Penyetor", marginX + 70f, tableTop + 32f, paint)
        canvas.drawText("Metode", marginX + 430f, tableTop + 32f, paint)
        canvas.drawText("Setoran", marginX + 760f, tableTop + 32f, paint)
        canvas.drawText("Kas", marginX + 940f, tableTop + 32f, paint)
        canvas.drawText("Total", marginX + 1090f, tableTop + 32f, paint)
        canvas.drawText("Status", marginX + 1250f, tableTop + 32f, paint)

        rows.forEachIndexed { idx, row ->
            val ry = tableTop + tableHeaderH + idx * rowHeight
            paint.color = if (idx % 2 == 0) Color.WHITE else Color.parseColor("#F8FAFC")
            canvas.drawRect(marginX, ry.toFloat(), marginX + contentW, (ry + rowHeight).toFloat(), paint)

            val ty = ry + 34f
            paint.typeface = Typeface.MONOSPACE
            paint.textSize = 17f
            paint.color = Color.parseColor("#64748B")
            canvas.drawText("${idx + 1}".padStart(2, '0'), marginX + 18f, ty, paint)

            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.color = Color.parseColor("#0F172A")
            canvas.drawText(row.member.nama.take(24), marginX + 70f, ty, paint)

            paint.typeface = Typeface.DEFAULT
            paint.color = if (row.mode == MulangNaroMode.MULANG) Color.parseColor("#B45309") else Color.parseColor("#334155")
            canvas.drawText(if (row.mode == MulangNaroMode.MULANG) "Mulang" else "Naro", marginX + 430f, ty, paint)

            paint.typeface = Typeface.MONOSPACE
            paint.color = Color.parseColor("#0F172A")
            canvas.drawText(ArisanEngine.formatRupiah(row.nominalSetoran), marginX + 760f, ty, paint)
            canvas.drawText(ArisanEngine.formatRupiah(row.nominalKas), marginX + 940f, ty, paint)
            canvas.drawText(ArisanEngine.formatRupiah(row.totalTagihan), marginX + 1090f, ty, paint)

            paint.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            paint.color = if (row.paid) Color.parseColor("#15803D") else Color.parseColor("#D97706")
            canvas.drawText(if (row.paid) "LUNAS" else "BELUM", marginX + 1250f, ty, paint)
        }

        val noteY = tableTop + tableHeight + 24f
        paint.typeface = Typeface.DEFAULT
        paint.textSize = 17f
        paint.color = Color.parseColor("#475569")
        canvas.drawText(
            "Catatan: Tuan Rumah ($hostName) otomatis tidak masuk daftar setoran. Kas Tuan Rumah (${ArisanEngine.formatRupiah(config.kasTuanRumah)}) + Admin (${ArisanEngine.formatRupiah(config.biayaAdminTuanRumah)}) dipotong dari setoran terkumpul.",
            marginX,
            noteY,
            paint
        )

        return bitmap
    }

    fun renderInvitationBitmap(inv: InvitationLetterData): Bitmap {
        val width = 1240
        val height = 1600
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.WHITE)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = Color.BLACK
        paint.typeface = Typeface.SERIF

        // Centered Kop Surat
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = 36f
        paint.typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        canvas.drawText(inv.kopJudul, width / 2f, 110f, paint)
        canvas.drawText(inv.kopSubJudul, width / 2f, 155f, paint)

        paint.typeface = Typeface.SERIF
        paint.textSize = 24f
        canvas.drawText(inv.kopAlamat, width / 2f, 198f, paint)
        canvas.drawText("Tlp : ${inv.kopTelepon}", width / 2f, 232f, paint)

        paint.strokeWidth = 6f
        canvas.drawLine(90f, 256f, width - 90f, 256f, paint)

        paint.textAlign = Paint.Align.LEFT
        paint.textSize = 26f
        canvas.drawText("Nomor : ${ArisanEngine.formatNomorSurat(inv)}", 95f, 330f, paint)
        canvas.drawText("Hal       : ${inv.hal}", 95f, 380f, paint)

        canvas.drawText("Yang Terhormat,", 780f, 330f, paint)
        paint.typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        canvas.drawText(inv.kepada, 720f, 380f, paint)
        paint.typeface = Typeface.SERIF
        canvas.drawText(inv.lokasiTujuan, 810f, 425f, paint)

        paint.typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
        canvas.drawText("Assalamu'alaikum Wr. Wb.", 95f, 520f, paint)
        paint.typeface = Typeface.SERIF
        canvas.drawText("Dengan adanya surat ini kami mengundang seluruh anggota agar hadir pada :", 140f, 580f, paint)

        val details = listOf(
            "Hari" to inv.hari,
            "Tanggal" to inv.tanggal,
            "Pukul" to inv.pukul,
            "Tempat" to inv.tempat,
            "Acara" to inv.acara
        )
        details.forEachIndexed { idx, (label, value) ->
            val y = 670f + idx * 52f
            paint.typeface = Typeface.SERIF
            canvas.drawText(label, 95f, y, paint)
            paint.typeface = if (label == "Acara") Typeface.create(Typeface.SERIF, Typeface.BOLD) else Typeface.SERIF
            canvas.drawText(": $value", 280f, y, paint)
        }

        paint.typeface = Typeface.SERIF
        canvas.drawText("Kami mengharapkan kepada seluruh anggota untuk menghadiri acara tersebut tepat waktu.", 95f, 990f, paint)
        canvas.drawText("Atas perhatian dan kehadirannya kami ucapkan terima kasih.", 95f, 1035f, paint)

        paint.typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
        canvas.drawText("Wassalamu'alaikum Wr. Wb.", 95f, 1110f, paint)

        paint.typeface = Typeface.SERIF
        paint.textAlign = Paint.Align.CENTER
        canvas.drawText("Hormat Kami,", width / 2f, 1210f, paint)
        canvas.drawText(inv.namaPengurusLabel, width / 2f, 1252f, paint)

        paint.textAlign = Paint.Align.LEFT
        canvas.drawText(inv.ketuaJabatan, 130f, 1360f, paint)
        canvas.drawText(inv.ketuaNama, 110f, 1500f, paint)

        paint.textAlign = Paint.Align.RIGHT
        canvas.drawText(inv.sekretarisJabatan, width - 130f, 1360f, paint)
        canvas.drawText(inv.sekretarisNama, width - 110f, 1500f, paint)

        return bitmap
    }

    fun saveBitmapAsJpg(context: Context, bitmap: Bitmap, filename: String): File {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, filename)
        FileOutputStream(file).use { out ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 95, out)
        }
        return file
    }

    fun saveBitmapAsPdf(context: Context, bitmap: Bitmap, filename: String, landscape: Boolean): File {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, filename)
        val doc = PdfDocument()
        val pageW = if (landscape) 842 else 595
        val pageH = if (landscape) 595 else 842
        val pageInfo = PdfDocument.PageInfo.Builder(pageW, pageH, 1).create()
        val page = doc.startPage(pageInfo)

        val scale = minOf((pageW - 32f) / bitmap.width, (pageH - 32f) / bitmap.height)
        val drawW = bitmap.width * scale
        val drawH = bitmap.height * scale
        val left = (pageW - drawW) / 2f
        val top = (pageH - drawH) / 2f
        page.canvas.drawBitmap(bitmap, null, RectF(left, top, left + drawW, top + drawH), null)

        doc.finishPage(page)
        FileOutputStream(file).use { out ->
            doc.writeTo(out)
        }
        doc.close()
        return file
    }
}
