package com.kasarisan.app.data

import java.text.NumberFormat
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.max

object ArisanEngine {

    private val rupiahFormatter = NumberFormat.getCurrencyInstance(Locale("id", "ID")).apply {
        maximumFractionDigits = 0
        minimumFractionDigits = 0
    }

    fun formatRupiah(amount: Long): String {
        return rupiahFormatter.format(amount).replace("Rp", "Rp ").replace("  ", " ").trim()
    }

    fun formatDateTimeID(isoStr: String?): String {
        if (isoStr.isNullOrBlank()) return "-"
        return try {
            val clean = isoStr.take(16)
            val dt = LocalDateTime.parse(clean, DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm"))
            dt.format(DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm", Locale("id", "ID")))
        } catch (_: Exception) {
            isoStr
        }
    }

    fun formatNomorSurat(inv: InvitationLetterData): String {
        val num = inv.nomorUrut.toString().padStart(2, '0')
        return "$num/${inv.kodeJenis}/${inv.kodeGrup}/${inv.kodeRomawi}/${inv.tahun}"
    }

    fun toRomanNumeral(num: Int): String {
        if (num <= 0) return "I"
        val map = listOf(
            1000 to "M", 900 to "CM", 500 to "D", 400 to "CD",
            100 to "C", 90 to "XC", 50 to "L", 40 to "XL",
            10 to "X", 9 to "IX", 5 to "V", 4 to "IV", 1 to "I"
        )
        var rem = num
        val sb = StringBuilder()
        for ((v, sym) in map) {
            while (rem >= v) {
                sb.append(sym)
                rem -= v
            }
        }
        return sb.toString()
    }

    fun normalizeWhatsapp(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        return if (digits.startsWith("0")) "62${digits.drop(1)}" else digits
    }

    fun initialMembers(): List<Member> = listOf(
        Member("m1", "Ibu Ratna Dewi", "6281234001001", 1, true),
        Member("m2", "Bapak Hendra Wijaya", "6281234001002", 2, true),
        Member("m3", "Ibu Siti Aminah", "6281234001003", 3, true),
        Member("m4", "Bapak Agus Santoso", "6281234001004", 4, true),
        Member("m5", "Ibu Maya Kusuma", "6281234001005", 5, true),
        Member("m6", "Bapak Rizky Pratama", "6281234001006", 6, true),
        Member("m7", "Ibu Lestari Putri", "6281234001007", 7, true),
        Member("m8", "Bapak Dimas Nugroho", "6281234001008", 8, true)
    )

    fun initialPeriods(): List<ArisanPeriod> = listOf(
        ArisanPeriod(
            id = "p1",
            periodeKe = 1,
            bulanLabel = "Agustus 2026",
            tuanRumahId = "m1",
            jatuhTempo = "2026-08-28T23:59",
            entries = mapOf(
                "m2" to PeriodMemberEntry(250_000L, true, "2026-08-21T14:20"),
                "m3" to PeriodMemberEntry(200_000L, true, "2026-08-22T09:00"),
                "m4" to PeriodMemberEntry(300_000L, true, "2026-08-23T16:45"),
                "m5" to PeriodMemberEntry(200_000L, true, "2026-08-24T11:10"),
                "m6" to PeriodMemberEntry(250_000L, true, "2026-08-25T13:30"),
                "m7" to PeriodMemberEntry(200_000L, true, "2026-08-26T15:00"),
                "m8" to PeriodMemberEntry(200_000L, true, "2026-08-27T09:40")
            )
        ),
        ArisanPeriod(
            id = "p2",
            periodeKe = 2,
            bulanLabel = "September 2026",
            tuanRumahId = "m2",
            jatuhTempo = "2026-09-28T23:59",
            entries = mapOf(
                "m1" to PeriodMemberEntry(paid = true, paidAt = "2026-09-20T10:00"),
                "m3" to PeriodMemberEntry(200_000L, true, "2026-09-21T12:15"),
                "m4" to PeriodMemberEntry(250_000L, true, "2026-09-22T17:00"),
                "m5" to PeriodMemberEntry(200_000L, true, "2026-09-23T08:45"),
                "m6" to PeriodMemberEntry(300_000L, true, "2026-09-24T19:10"),
                "m7" to PeriodMemberEntry(200_000L, true, "2026-09-25T14:20"),
                "m8" to PeriodMemberEntry(250_000L, true, "2026-09-26T16:05")
            )
        ),
        ArisanPeriod(
            id = "p3",
            periodeKe = 3,
            bulanLabel = "Oktober 2026",
            tuanRumahId = "m3",
            jatuhTempo = "2026-10-28T23:59",
            entries = mapOf(
                "m1" to PeriodMemberEntry(paid = true, paidAt = "2026-10-18T09:10"),
                "m2" to PeriodMemberEntry(paid = true, paidAt = "2026-10-19T14:00"),
                "m4" to PeriodMemberEntry(200_000L, true, "2026-10-20T11:45"),
                "m5" to PeriodMemberEntry(250_000L, true, "2026-10-21T13:20"),
                "m6" to PeriodMemberEntry(200_000L, true, "2026-10-22T16:10"),
                "m7" to PeriodMemberEntry(250_000L, true, "2026-10-24T10:05"),
                "m8" to PeriodMemberEntry(200_000L, true, "2026-10-25T18:30")
            )
        ),
        ArisanPeriod(
            id = "p4",
            periodeKe = 4,
            bulanLabel = "November 2026",
            tuanRumahId = "m4",
            jatuhTempo = "2026-11-29T23:59",
            entries = mapOf(
                "m1" to PeriodMemberEntry(paid = true, paidAt = "2026-11-22T09:15"),
                "m2" to PeriodMemberEntry(paid = true, paidAt = "2026-11-23T14:40"),
                "m3" to PeriodMemberEntry(paid = false, waLastSentAt = "2026-11-26T09:00"),
                "m5" to PeriodMemberEntry(250_000L, true, "2026-11-24T16:25"),
                "m6" to PeriodMemberEntry(200_000L, false),
                "m7" to PeriodMemberEntry(300_000L, false),
                "m8" to PeriodMemberEntry(200_000L, false)
            )
        )
    )

    fun computePeriodRows(
        period: ArisanPeriod,
        allPeriods: List<ArisanPeriod>,
        members: List<Member>,
        config: ArisanConfig,
        now: LocalDateTime = LocalDateTime.now()
    ): List<ComputedLedgerRow> {
        val sortedPeriods = allPeriods.sortedBy { it.periodeKe }
        val priorHostPeriod = sortedPeriods.firstOrNull {
            it.periodeKe < period.periodeKe && it.tuanRumahId == period.tuanRumahId
        }
        val memberMap = members.associateBy { it.id }

        val hoursToDue = try {
            val due = LocalDateTime.parse(period.jatuhTempo.take(16), DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm"))
            ChronoUnit.HOURS.between(now, due)
        } catch (_: Exception) {
            999L
        }

        return members
            .filter { it.id != period.tuanRumahId && (it.aktif || period.entries.containsKey(it.id)) }
            .sortedBy { it.urutan }
            .map { member ->
                val entry = period.entries[member.id] ?: PeriodMemberEntry()
                val priorHostedByMember = sortedPeriods.firstOrNull {
                    it.periodeKe < period.periodeKe && it.tuanRumahId == member.id
                }

                val mode: MulangNaroMode
                val modeLabel: String
                var originLabel: String? = null
                val nominalSetoran: Long

                if (priorHostedByMember != null) {
                    mode = MulangNaroMode.MULANG
                    val hostContributionAtMemberTurn =
                        priorHostedByMember.entries[period.tuanRumahId]?.naroNominal ?: config.setoranDasarNaro
                    nominalSetoran = hostContributionAtMemberTurn
                    originLabel = priorHostedByMember.bulanLabel
                    val hostName = memberMap[period.tuanRumahId]?.nama ?: "Tuan Rumah"
                    modeLabel = "Mulang (${priorHostedByMember.bulanLabel} · $hostName)"
                } else {
                    mode = MulangNaroMode.NARO
                    nominalSetoran = entry.naroNominal ?: config.setoranDasarNaro
                    modeLabel = if (priorHostPeriod != null) {
                        "Naro (Setoran Baru · Ulang)"
                    } else {
                        "Naro (Setoran Baru)"
                    }
                }

                val nominalKas = config.kasAnggota
                val totalTagihan = nominalSetoran + nominalKas
                val status = when {
                    entry.paid -> PaymentStatus.LUNAS
                    hoursToDue <= config.waReminderDaysBefore * 24L -> PaymentStatus.SEGERA_JATUH_TEMPO
                    else -> PaymentStatus.MENUNGGU
                }

                ComputedLedgerRow(
                    member = member,
                    mode = mode,
                    modeLabel = modeLabel,
                    originPeriodLabel = originLabel,
                    nominalSetoran = nominalSetoran,
                    nominalKas = nominalKas,
                    totalTagihan = totalTagihan,
                    paid = entry.paid,
                    paidAt = entry.paidAt,
                    waLastSentAt = entry.waLastSentAt,
                    statusPembayaran = status
                )
            }
    }

    fun computePeriodSettlement(
        rows: List<ComputedLedgerRow>,
        config: ArisanConfig
    ): PeriodSettlementSummary {
        val totalBrutoPaid = rows.filter { it.paid }.sumOf { it.nominalSetoran }
        val totalBrutoTarget = rows.sumOf { it.nominalSetoran }
        val kasAnggotaPaid = rows.filter { it.paid }.sumOf { it.nominalKas }
        val kasAnggotaTarget = rows.sumOf { it.nominalKas }
        val totalPotongan = config.kasTuanRumah + config.biayaAdminTuanRumah
        val danaBersihPaid = max(0L, totalBrutoPaid - totalPotongan)
        val danaBersihTarget = max(0L, totalBrutoTarget - totalPotongan)

        return PeriodSettlementSummary(
            totalSetoranBrutoPaid = totalBrutoPaid,
            totalSetoranBrutoTarget = totalBrutoTarget,
            kasAnggotaPaid = kasAnggotaPaid,
            kasAnggotaTarget = kasAnggotaTarget,
            kasTuanRumah = config.kasTuanRumah,
            biayaAdminTuanRumah = config.biayaAdminTuanRumah,
            totalPotonganTuanRumah = totalPotongan,
            danaBersihTuanRumahPaid = danaBersihPaid,
            danaBersihTuanRumahTarget = danaBersihTarget,
            totalKasMasukPeriode = kasAnggotaPaid + config.kasTuanRumah
        )
    }

    fun computeMulangNaroPairs(
        allPeriods: List<ArisanPeriod>,
        members: List<Member>,
        config: ArisanConfig
    ): Pair<List<MulangNaroPairSummary>, List<MemberDebtBalance>> {
        val sortedPeriods = allPeriods.sortedBy { it.periodeKe }
        val memberMap = members.associateBy { it.id }
        val hostedMap = mutableMapOf<String, String>()
        val activeDebts = mutableListOf<MulangNaroPairSummary>()

        for (period in sortedPeriods) {
            val hostId = period.tuanRumahId
            hostedMap[hostId] = period.bulanLabel

            for (m in members) {
                if (m.id == hostId) continue
                val entry = period.entries[m.id]
                val hasHostedBefore = sortedPeriods.any {
                    it.periodeKe < period.periodeKe && it.tuanRumahId == m.id
                }
                if (hasHostedBefore) {
                    if (entry?.paid == true) {
                        val idx = activeDebts.indexOfFirst { it.debtorId == m.id && it.creditorId == hostId }
                        if (idx != -1) activeDebts.removeAt(idx)
                    }
                } else {
                    val amount = entry?.naroNominal ?: config.setoranDasarNaro
                    activeDebts.add(
                        MulangNaroPairSummary(
                            debtorId = hostId,
                            debtorName = memberMap[hostId]?.nama ?: hostId,
                            creditorId = m.id,
                            creditorName = m.nama,
                            amount = amount,
                            originPeriodLabel = period.bulanLabel
                        )
                    )
                }
            }
        }

        val balances = members.sortedBy { it.urutan }.map { member ->
            val piutang = activeDebts.filter { it.creditorId == member.id }.sumOf { it.amount }
            val hutang = activeDebts.filter { it.debtorId == member.id }.sumOf { it.amount }
            MemberDebtBalance(
                member = member,
                totalPiutangNaro = piutang,
                totalHutangMulang = hutang,
                netBalance = piutang - hutang,
                alreadyHosted = hostedMap.containsKey(member.id),
                hostedPeriodLabel = hostedMap[member.id]
            )
        }

        return activeDebts to balances
    }

    fun buildWhatsAppMessage(
        row: ComputedLedgerRow,
        period: ArisanPeriod,
        hostName: String,
        config: ArisanConfig
    ): String {
        val modeText = if (row.mode == MulangNaroMode.MULANG) {
            "Mulang (Pengembalian naro dari $hostName${row.originPeriodLabel?.let { " periode $it" } ?: ""})"
        } else {
            "Naro (Setoran Arisan Baru)"
        }
        return config.waTemplate
            .replace("{nama}", row.member.nama)
            .replace("{grup}", config.namaGrup)
            .replace("{bulan}", period.bulanLabel)
            .replace("{tuan_rumah}", hostName)
            .replace("{jenis}", modeText)
            .replace("{setoran}", formatRupiah(row.nominalSetoran))
            .replace("{kas}", formatRupiah(row.nominalKas))
            .replace("{total}", formatRupiah(row.totalTagihan))
            .replace("{jatuh_tempo}", formatDateTimeID(period.jatuhTempo))
    }

    fun buildHostSettlementWhatsAppMessage(
        hostName: String,
        period: ArisanPeriod,
        config: ArisanConfig,
        settlement: PeriodSettlementSummary
    ): String {
        return listOf(
            "Halo *$hostName* (Tuan Rumah),",
            "",
            "Berikut ringkasan penerimaan *${config.namaGrup}* periode *${period.bulanLabel}*:",
            "• Setoran Terkumpul (Bruto): ${formatRupiah(settlement.totalSetoranBrutoPaid)} (Target: ${formatRupiah(settlement.totalSetoranBrutoTarget)})",
            "• Potongan Kas Tuan Rumah: -${formatRupiah(settlement.kasTuanRumah)}",
            "• Potongan Biaya Admin: -${formatRupiah(settlement.biayaAdminTuanRumah)}",
            "• *Dana Bersih Diterima: ${formatRupiah(settlement.danaBersihTuanRumahPaid)}*",
            "",
            "Catatan: Nama Tuan Rumah otomatis tidak masuk daftar setoran; Kas Tuan Rumah & Biaya Admin dipotong langsung dari dana yang dikumpulkan."
        ).joinToString("\n")
    }

    fun buildWhatsAppGroupBroadcast(
        rows: List<ComputedLedgerRow>,
        period: ArisanPeriod,
        hostName: String,
        config: ArisanConfig
    ): String {
        val settlement = computePeriodSettlement(rows, config)
        val paidCount = rows.count { it.paid }
        val lines = rows.mapIndexed { idx, r ->
            val badge = if (r.paid) "LUNAS" else "BELUM BAYAR"
            val jenis = if (r.mode == MulangNaroMode.MULANG) "Mulang" else "Naro"
            "${idx + 1}. ${r.member.nama} [$jenis] - ${formatRupiah(r.totalTagihan)} ($badge)"
        }
        return (listOf(
            "*REKAP ${config.namaGrup.uppercase()}*",
            "Periode: ${period.bulanLabel} | Tuan Rumah: $hostName",
            "Batas Pembayaran: ${formatDateTimeID(period.jatuhTempo)}",
            ""
        ) + lines + listOf(
            "",
            "Progres Setoran: $paidCount/${rows.size} anggota lunas",
            "Setoran Bruto Masuk: ${formatRupiah(settlement.totalSetoranBrutoPaid)}",
            "Potongan Kas Tuan Rumah (${formatRupiah(settlement.kasTuanRumah)}) + Admin (${formatRupiah(settlement.biayaAdminTuanRumah)}): -${formatRupiah(settlement.totalPotonganTuanRumah)}",
            "*Dana Bersih Tuan Rumah: ${formatRupiah(settlement.danaBersihTuanRumahPaid)}*",
            "Total Kas Terkumpul (Anggota + Tuan Rumah): ${formatRupiah(settlement.totalKasMasukPeriode)}"
        )).joinToString("\n")
    }
}
