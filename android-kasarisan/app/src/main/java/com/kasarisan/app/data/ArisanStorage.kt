package com.kasarisan.app.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class PersistedAppState(
    val config: ArisanConfig,
    val members: List<Member>,
    val periods: List<ArisanPeriod>,
    val activePeriodId: String,
    val invitation: InvitationLetterData,
    val sheetMeta: SheetSyncMeta
)

object ArisanStorage {
    private const val PREF_NAME = "kasarisan_android_v1"
    private const val KEY_STATE = "state_json"

    fun load(context: Context): PersistedAppState {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_STATE, null)
        if (!raw.isNullOrBlank()) {
            try {
                return decode(JSONObject(raw))
            } catch (_: Exception) {
                // Fall back to default sample state
            }
        }
        val periods = ArisanEngine.initialPeriods()
        return PersistedAppState(
            config = ArisanConfig(),
            members = ArisanEngine.initialMembers(),
            periods = periods,
            activePeriodId = periods.last().id,
            invitation = InvitationLetterData(),
            sheetMeta = SheetSyncMeta()
        )
    }

    fun save(context: Context, state: PersistedAppState) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_STATE, encode(state).toString()).apply()
    }

    fun reset(context: Context): PersistedAppState {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).edit().remove(KEY_STATE).apply()
        return load(context)
    }

    private fun encode(state: PersistedAppState): JSONObject {
        val root = JSONObject()
        root.put("activePeriodId", state.activePeriodId)

        val cfg = JSONObject().apply {
            put("namaGrup", state.config.namaGrup)
            put("kasAnggota", state.config.kasAnggota)
            put("kasTuanRumah", state.config.kasTuanRumah)
            put("biayaAdminTuanRumah", state.config.biayaAdminTuanRumah)
            put("setoranDasarNaro", state.config.setoranDasarNaro)
            put("waReminderDaysBefore", state.config.waReminderDaysBefore)
            put("waTemplate", state.config.waTemplate)
        }
        root.put("config", cfg)

        val membersArr = JSONArray()
        state.members.forEach { m ->
            membersArr.put(JSONObject().apply {
                put("id", m.id)
                put("nama", m.nama)
                put("whatsapp", m.whatsapp)
                put("urutan", m.urutan)
                put("aktif", m.aktif)
            })
        }
        root.put("members", membersArr)

        val periodsArr = JSONArray()
        state.periods.forEach { p ->
            val entriesObj = JSONObject()
            p.entries.forEach { (k, v) ->
                entriesObj.put(k, JSONObject().apply {
                    if (v.naroNominal != null) put("naroNominal", v.naroNominal)
                    put("paid", v.paid)
                    if (v.paidAt != null) put("paidAt", v.paidAt)
                    if (v.waLastSentAt != null) put("waLastSentAt", v.waLastSentAt)
                    if (v.catatan != null) put("catatan", v.catatan)
                })
            }
            periodsArr.put(JSONObject().apply {
                put("id", p.id)
                put("periodeKe", p.periodeKe)
                put("bulanLabel", p.bulanLabel)
                put("tuanRumahId", p.tuanRumahId)
                put("jatuhTempo", p.jatuhTempo)
                put("entries", entriesObj)
            })
        }
        root.put("periods", periodsArr)

        val inv = JSONObject().apply {
            put("kopJudul", state.invitation.kopJudul)
            put("kopSubJudul", state.invitation.kopSubJudul)
            put("kopAlamat", state.invitation.kopAlamat)
            put("kopTelepon", state.invitation.kopTelepon)
            put("nomorUrut", state.invitation.nomorUrut)
            put("kodeJenis", state.invitation.kodeJenis)
            put("kodeGrup", state.invitation.kodeGrup)
            put("kodeRomawi", state.invitation.kodeRomawi)
            put("tahun", state.invitation.tahun)
            put("hal", state.invitation.hal)
            put("kepada", state.invitation.kepada)
            put("lokasiTujuan", state.invitation.lokasiTujuan)
            put("namaTuanRumah", state.invitation.namaTuanRumah)
            put("hari", state.invitation.hari)
            put("tanggal", state.invitation.tanggal)
            put("pukul", state.invitation.pukul)
            put("tempat", state.invitation.tempat)
            put("acara", state.invitation.acara)
            put("namaPengurusLabel", state.invitation.namaPengurusLabel)
            put("ketuaJabatan", state.invitation.ketuaJabatan)
            put("ketuaNama", state.invitation.ketuaNama)
            put("sekretarisJabatan", state.invitation.sekretarisJabatan)
            put("sekretarisNama", state.invitation.sekretarisNama)
        }
        root.put("invitation", inv)

        val sheet = JSONObject().apply {
            put("spreadsheetId", state.sheetMeta.spreadsheetId)
            put("spreadsheetTitle", state.sheetMeta.spreadsheetTitle)
            put("spreadsheetUrl", state.sheetMeta.spreadsheetUrl)
            put("sheetTabName", state.sheetMeta.sheetTabName)
            put("lastSyncedAt", state.sheetMeta.lastSyncedAt)
        }
        root.put("sheetMeta", sheet)
        return root
    }

    private fun decode(root: JSONObject): PersistedAppState {
        val cObj = root.getJSONObject("config")
        val config = ArisanConfig(
            namaGrup = cObj.optString("namaGrup", "Arisan Paguyuban Harmoni"),
            kasAnggota = cObj.optLong("kasAnggota", 20_000L),
            kasTuanRumah = cObj.optLong("kasTuanRumah", 50_000L),
            biayaAdminTuanRumah = cObj.optLong("biayaAdminTuanRumah", 25_000L),
            setoranDasarNaro = cObj.optLong("setoranDasarNaro", 200_000L),
            waReminderDaysBefore = cObj.optInt("waReminderDaysBefore", 3),
            waTemplate = cObj.optString("waTemplate", ArisanConfig().waTemplate)
        )

        val membersArr = root.getJSONArray("members")
        val members = (0 until membersArr.length()).map { i ->
            val m = membersArr.getJSONObject(i)
            Member(
                id = m.getString("id"),
                nama = m.getString("nama"),
                whatsapp = m.getString("whatsapp"),
                urutan = m.optInt("urutan", i + 1),
                aktif = m.optBoolean("aktif", true)
            )
        }

        val periodsArr = root.getJSONArray("periods")
        val periods = (0 until periodsArr.length()).map { i ->
            val p = periodsArr.getJSONObject(i)
            val eObj = p.optJSONObject("entries") ?: JSONObject()
            val entries = mutableMapOf<String, PeriodMemberEntry>()
            eObj.keys().forEach { key ->
                val e = eObj.getJSONObject(key)
                entries[key] = PeriodMemberEntry(
                    naroNominal = if (e.has("naroNominal")) e.getLong("naroNominal") else null,
                    paid = e.optBoolean("paid", false),
                    paidAt = if (e.has("paidAt")) e.optString("paidAt") else null,
                    waLastSentAt = if (e.has("waLastSentAt")) e.optString("waLastSentAt") else null,
                    catatan = if (e.has("catatan")) e.optString("catatan") else null
                )
            }
            ArisanPeriod(
                id = p.getString("id"),
                periodeKe = p.getInt("periodeKe"),
                bulanLabel = p.getString("bulanLabel"),
                tuanRumahId = p.getString("tuanRumahId"),
                jatuhTempo = p.getString("jatuhTempo"),
                entries = entries
            )
        }.ifEmpty { ArisanEngine.initialPeriods() }

        val invObj = root.optJSONObject("invitation")
        val defInv = InvitationLetterData()
        val invitation = if (invObj != null) {
            InvitationLetterData(
                kopJudul = invObj.optString("kopJudul", defInv.kopJudul),
                kopSubJudul = invObj.optString("kopSubJudul", defInv.kopSubJudul),
                kopAlamat = invObj.optString("kopAlamat", defInv.kopAlamat),
                kopTelepon = invObj.optString("kopTelepon", defInv.kopTelepon),
                nomorUrut = invObj.optInt("nomorUrut", defInv.nomorUrut),
                kodeJenis = invObj.optString("kodeJenis", defInv.kodeJenis),
                kodeGrup = invObj.optString("kodeGrup", defInv.kodeGrup),
                kodeRomawi = invObj.optString("kodeRomawi", defInv.kodeRomawi),
                tahun = invObj.optInt("tahun", defInv.tahun),
                hal = invObj.optString("hal", defInv.hal),
                kepada = invObj.optString("kepada", defInv.kepada),
                lokasiTujuan = invObj.optString("lokasiTujuan", defInv.lokasiTujuan),
                namaTuanRumah = invObj.optString("namaTuanRumah", defInv.namaTuanRumah),
                hari = invObj.optString("hari", defInv.hari),
                tanggal = invObj.optString("tanggal", defInv.tanggal),
                pukul = invObj.optString("pukul", defInv.pukul),
                tempat = invObj.optString("tempat", defInv.tempat),
                acara = invObj.optString("acara", defInv.acara),
                namaPengurusLabel = invObj.optString("namaPengurusLabel", defInv.namaPengurusLabel),
                ketuaJabatan = invObj.optString("ketuaJabatan", defInv.ketuaJabatan),
                ketuaNama = invObj.optString("ketuaNama", defInv.ketuaNama),
                sekretarisJabatan = invObj.optString("sekretarisJabatan", defInv.sekretarisJabatan),
                sekretarisNama = invObj.optString("sekretarisNama", defInv.sekretarisNama)
            )
        } else defInv

        val sObj = root.optJSONObject("sheetMeta")
        val sheetMeta = if (sObj != null) {
            SheetSyncMeta(
                spreadsheetId = sObj.optString("spreadsheetId").ifBlank { null },
                spreadsheetTitle = sObj.optString("spreadsheetTitle").ifBlank { null },
                spreadsheetUrl = sObj.optString("spreadsheetUrl").ifBlank { null },
                sheetTabName = sObj.optString("sheetTabName").ifBlank { null },
                lastSyncedAt = sObj.optString("lastSyncedAt").ifBlank { null }
            )
        } else SheetSyncMeta()

        val activeId = root.optString("activePeriodId").takeIf { id -> periods.any { it.id == id } }
            ?: periods.last().id

        return PersistedAppState(config, members, periods, activeId, invitation, sheetMeta)
    }
}
