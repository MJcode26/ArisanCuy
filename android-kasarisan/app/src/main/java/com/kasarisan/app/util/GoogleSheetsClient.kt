package com.kasarisan.app.util

import com.kasarisan.app.data.ArisanConfig
import com.kasarisan.app.data.ArisanEngine
import com.kasarisan.app.data.ArisanPeriod
import com.kasarisan.app.data.ComputedLedgerRow
import com.kasarisan.app.data.MulangNaroMode
import com.kasarisan.app.data.SheetSyncMeta
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

object GoogleSheetsClient {
    private const val SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets"

    private fun request(
        urlStr: String,
        method: String,
        accessToken: String,
        body: JSONObject? = null
    ): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            setRequestProperty("Authorization", "Bearer $accessToken")
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            doInput = true
            if (body != null) {
                doOutput = true
                OutputStreamWriter(outputStream, Charsets.UTF_8).use { it.write(body.toString()) }
            }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        if (code !in 200..299) {
            throw IllegalStateException("Google Sheets API error ($code): $text")
        }
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }

    suspend fun createAndSyncSpreadsheet(
        accessToken: String,
        config: ArisanConfig,
        period: ArisanPeriod,
        rows: List<ComputedLedgerRow>,
        hostName: String
    ): SheetSyncMeta = withContext(Dispatchers.IO) {
        val tabName = "Laporan ${period.bulanLabel}"
        val createBody = JSONObject().apply {
            put("properties", JSONObject().put("title", "${config.namaGrup} — Pencatatan Arisan Mulang-Naro"))
            put("sheets", JSONArray().put(JSONObject().put("properties", JSONObject().put("title", tabName))))
        }
        val created = request(SHEETS_BASE, "POST", accessToken, createBody)
        val spreadsheetId = created.getString("spreadsheetId")
        val spreadsheetUrl = created.optString("spreadsheetUrl", "https://docs.google.com/spreadsheets/d/$spreadsheetId")
        val title = created.getJSONObject("properties").getString("title")

        syncToExistingSpreadsheet(accessToken, spreadsheetId, tabName, config, period, rows, hostName)

        SheetSyncMeta(
            spreadsheetId = spreadsheetId,
            spreadsheetTitle = title,
            spreadsheetUrl = spreadsheetUrl,
            sheetTabName = tabName,
            lastSyncedAt = java.time.LocalDateTime.now().toString()
        )
    }

    suspend fun syncToExistingSpreadsheet(
        accessToken: String,
        spreadsheetId: String,
        tabName: String,
        config: ArisanConfig,
        period: ArisanPeriod,
        rows: List<ComputedLedgerRow>,
        hostName: String
    ) = withContext(Dispatchers.IO) {
        val settlement = ArisanEngine.computePeriodSettlement(rows, config)
        val values = JSONArray().apply {
            put(JSONArray(listOf("${config.namaGrup} — Laporan ${period.bulanLabel}")))
            put(JSONArray(listOf("Tuan Rumah (Otomatis keluar dari daftar setoran):", hostName, "Jatuh Tempo:", period.jatuhTempo)))
            put(JSONArray(listOf("No", "Nama Penyetor", "Metode", "Nominal Setoran", "Kas Anggota", "Total Tagihan", "Status Pembayaran")))
            rows.forEachIndexed { idx, r ->
                put(JSONArray(listOf(
                    idx + 1,
                    r.member.nama,
                    if (r.mode == MulangNaroMode.MULANG) "Mulang" else "Naro",
                    r.nominalSetoran,
                    r.nominalKas,
                    r.totalTagihan,
                    if (r.paid) "Lunas" else "Menunggu Pembayaran"
                )))
            }
            put(JSONArray())
            put(JSONArray(listOf("Setoran Bruto Terkumpul", settlement.totalSetoranBrutoPaid)))
            put(JSONArray(listOf("Potongan Kas Tuan Rumah", -settlement.kasTuanRumah)))
            put(JSONArray(listOf("Potongan Biaya Admin Tuan Rumah", -settlement.biayaAdminTuanRumah)))
            put(JSONArray(listOf("Dana Bersih Diterima Tuan Rumah", settlement.danaBersihTuanRumahPaid)))
            put(JSONArray(listOf("Total Kas Periode (Anggota + Tuan Rumah)", settlement.totalKasMasukPeriode)))
        }

        val range = URLEncoder.encode("'$tabName'!A1", "UTF-8")
        val body = JSONObject().put("values", values)
        request(
            "$SHEETS_BASE/$spreadsheetId/values/$range?valueInputOption=USER_ENTERED",
            "PUT",
            accessToken,
            body
        )
    }
}
