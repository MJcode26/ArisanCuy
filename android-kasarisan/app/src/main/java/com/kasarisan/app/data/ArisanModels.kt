package com.kasarisan.app.data

enum class MulangNaroMode {
    MULANG,
    NARO
}

enum class PaymentStatus(val label: String) {
    LUNAS("Lunas"),
    MENUNGGU("Menunggu Pembayaran"),
    SEGERA_JATUH_TEMPO("Segera Jatuh Tempo")
}

data class Member(
    val id: String,
    val nama: String,
    val whatsapp: String,
    val urutan: Int,
    val aktif: Boolean = true
)

data class PeriodMemberEntry(
    val naroNominal: Long? = null,
    val paid: Boolean = false,
    val paidAt: String? = null,
    val waLastSentAt: String? = null,
    val catatan: String? = null
)

data class ArisanPeriod(
    val id: String,
    val periodeKe: Int,
    val bulanLabel: String,
    val tuanRumahId: String,
    val jatuhTempo: String, // YYYY-MM-DDTHH:mm
    val entries: Map<String, PeriodMemberEntry> = emptyMap()
)

data class ArisanConfig(
    val namaGrup: String = "Arisan Paguyuban Harmoni",
    val kasAnggota: Long = 20_000L,
    val kasTuanRumah: Long = 50_000L,
    val biayaAdminTuanRumah: Long = 25_000L,
    val setoranDasarNaro: Long = 200_000L,
    val waReminderDaysBefore: Int = 3,
    val waTemplate: String =
        "Halo *{nama}*,\n\nPengingat pembayaran *{grup}* periode *{bulan}* (Tuan Rumah: *{tuan_rumah}*).\n\n• Jenis: {jenis}\n• Nominal Setoran: {setoran}\n• Kas Anggota: {kas}\n• *Total Tagihan: {total}*\n\nMohon diselesaikan sebelum batas waktu pada *{jatuh_tempo}*. Terima kasih!"
)

data class PeriodSettlementSummary(
    val totalSetoranBrutoPaid: Long,
    val totalSetoranBrutoTarget: Long,
    val kasAnggotaPaid: Long,
    val kasAnggotaTarget: Long,
    val kasTuanRumah: Long,
    val biayaAdminTuanRumah: Long,
    val totalPotonganTuanRumah: Long,
    val danaBersihTuanRumahPaid: Long,
    val danaBersihTuanRumahTarget: Long,
    val totalKasMasukPeriode: Long
)

data class ComputedLedgerRow(
    val member: Member,
    val mode: MulangNaroMode,
    val modeLabel: String,
    val originPeriodLabel: String?,
    val nominalSetoran: Long,
    val nominalKas: Long,
    val totalTagihan: Long,
    val paid: Boolean,
    val paidAt: String?,
    val waLastSentAt: String?,
    val statusPembayaran: PaymentStatus
)

data class MulangNaroPairSummary(
    val debtorId: String,
    val debtorName: String,
    val creditorId: String,
    val creditorName: String,
    val amount: Long,
    val originPeriodLabel: String
)

data class MemberDebtBalance(
    val member: Member,
    val totalPiutangNaro: Long,
    val totalHutangMulang: Long,
    val netBalance: Long,
    val alreadyHosted: Boolean,
    val hostedPeriodLabel: String?
)

data class InvitationLetterData(
    val kopJudul: String = "ARISAN SILATURAHIM ALUMNI SARADAN IV",
    val kopSubJudul: String = "(ASAS IV)",
    val kopAlamat: String = "Sasak Panjang Kec. Tajurhalang Kab. Bogor, 16320",
    val kopTelepon: String = "0895372367110",
    val nomorUrut: Int = 55,
    val kodeJenis: String = "SU",
    val kodeGrup: String = "KA",
    val kodeRomawi: String = "XXIX",
    val tahun: Int = 2026,
    val hal: String = "Undangan",
    val kepada: String = "Anggota Arisan ASAS IV",
    val lokasiTujuan: String = "Di Tempat",
    val namaTuanRumah: String = "Sdr. Hendrian",
    val hari: String = "Minggu",
    val tanggal: String = "4 April 2026",
    val pukul: String = "17:30 s.d Selesai",
    val tempat: String = "Rumah Sdr. Hendrian",
    val acara: String = "Tarikan ke-24 (hendrian)",
    val namaPengurusLabel: String = "Pengurus Arisan ASAS IV",
    val ketuaJabatan: String = "Ketua",
    val ketuaNama: String = "Romliyadi",
    val sekretarisJabatan: String = "Sekretaris",
    val sekretarisNama: String = "Muktorib Jailani"
)

data class SheetSyncMeta(
    val spreadsheetId: String? = null,
    val spreadsheetTitle: String? = null,
    val spreadsheetUrl: String? = null,
    val sheetTabName: String? = null,
    val lastSyncedAt: String? = null
)
