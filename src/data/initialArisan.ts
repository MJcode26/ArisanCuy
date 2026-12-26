import {
  ArisanConfig,
  ArisanPeriod,
  ComputedLedgerRow,
  Member,
  MemberDebtBalance,
  MulangNaroPairSummary,
  PaymentStatus,
  PeriodSettlementSummary,
} from '../types/arisan';

export const INITIAL_CONFIG: ArisanConfig = {
  namaGrup: 'Arisan Paguyuban Harmoni',
  kasAnggota: 20000,
  kasTuanRumah: 50000,
  biayaAdminTuanRumah: 25000,
  setoranDasarNaro: 200000,
  waReminderDaysBefore: 3,
  waTemplate:
    'Halo *{nama}*,\n\nPengingat pembayaran *{grup}* periode *{bulan}* (Tuan Rumah: *{tuan_rumah}*).\n\n• Jenis: {jenis}\n• Nominal Setoran: {setoran}\n• Kas Anggota: {kas}\n• *Total Tagihan: {total}*\n\nMohon diselesaikan sebelum batas waktu pada *{jatuh_tempo}*. Terima kasih!',
};

export const INITIAL_MEMBERS: Member[] = [
  { id: 'm1', nama: 'Ibu Ratna Dewi', whatsapp: '6281234001001', urutan: 1, aktif: true },
  { id: 'm2', nama: 'Bapak Hendra Wijaya', whatsapp: '6281234001002', urutan: 2, aktif: true },
  { id: 'm3', nama: 'Ibu Siti Aminah', whatsapp: '6281234001003', urutan: 3, aktif: true },
  { id: 'm4', nama: 'Bapak Agus Santoso', whatsapp: '6281234001004', urutan: 4, aktif: true },
  { id: 'm5', nama: 'Ibu Maya Kusuma', whatsapp: '6281234001005', urutan: 5, aktif: true },
  { id: 'm6', nama: 'Bapak Rizky Pratama', whatsapp: '6281234001006', urutan: 6, aktif: true },
  { id: 'm7', nama: 'Ibu Lestari Putri', whatsapp: '6281234001007', urutan: 7, aktif: true },
  { id: 'm8', nama: 'Bapak Dimas Nugroho', whatsapp: '6281234001008', urutan: 8, aktif: true },
];

export const INITIAL_PERIODS: ArisanPeriod[] = [
  {
    id: 'p1',
    periodeKe: 1,
    bulanLabel: 'Agustus 2026',
    tuanRumahId: 'm1',
    jatuhTempo: '2026-08-28T23:59',
    entries: {
      m2: { naroNominal: 250000, paid: true, paidAt: '2026-08-21T14:20:00' },
      m3: { naroNominal: 200000, paid: true, paidAt: '2026-08-22T09:00:00' },
      m4: { naroNominal: 300000, paid: true, paidAt: '2026-08-23T16:45:00' },
      m5: { naroNominal: 200000, paid: true, paidAt: '2026-08-24T11:10:00' },
      m6: { naroNominal: 250000, paid: true, paidAt: '2026-08-25T13:30:00' },
      m7: { naroNominal: 200000, paid: true, paidAt: '2026-08-26T15:00:00' },
      m8: { naroNominal: 200000, paid: true, paidAt: '2026-08-27T09:40:00' },
    },
  },
  {
    id: 'p2',
    periodeKe: 2,
    bulanLabel: 'September 2026',
    tuanRumahId: 'm2',
    jatuhTempo: '2026-09-28T23:59',
    entries: {
      m1: { paid: true, paidAt: '2026-09-20T10:00:00' },
      m3: { naroNominal: 200000, paid: true, paidAt: '2026-09-21T12:15:00' },
      m4: { naroNominal: 250000, paid: true, paidAt: '2026-09-22T17:00:00' },
      m5: { naroNominal: 200000, paid: true, paidAt: '2026-09-23T08:45:00' },
      m6: { naroNominal: 300000, paid: true, paidAt: '2026-09-24T19:10:00' },
      m7: { naroNominal: 200000, paid: true, paidAt: '2026-09-25T14:20:00' },
      m8: { naroNominal: 250000, paid: true, paidAt: '2026-09-26T16:05:00' },
    },
  },
  {
    id: 'p3',
    periodeKe: 3,
    bulanLabel: 'Oktober 2026',
    tuanRumahId: 'm3',
    jatuhTempo: '2026-10-28T23:59',
    entries: {
      m1: { paid: true, paidAt: '2026-10-18T09:10:00' },
      m2: { paid: true, paidAt: '2026-10-19T14:00:00' },
      m4: { naroNominal: 200000, paid: true, paidAt: '2026-10-20T11:45:00' },
      m5: { naroNominal: 250000, paid: true, paidAt: '2026-10-21T13:20:00' },
      m6: { naroNominal: 200000, paid: true, paidAt: '2026-10-22T16:10:00' },
      m7: { naroNominal: 250000, paid: true, paidAt: '2026-10-24T10:05:00' },
      m8: { naroNominal: 200000, paid: true, paidAt: '2026-10-25T18:30:00' },
    },
  },
  {
    id: 'p4',
    periodeKe: 4,
    bulanLabel: 'November 2026',
    tuanRumahId: 'm4',
    jatuhTempo: '2026-11-29T23:59',
    entries: {
      m1: { paid: true, paidAt: '2026-11-22T09:15:00' },
      m2: { paid: true, paidAt: '2026-11-23T14:40:00' },
      m3: { paid: false, waLastSentAt: '2026-11-26T09:00:00' },
      m5: { naroNominal: 250000, paid: true, paidAt: '2026-11-24T16:25:00' },
      m6: { naroNominal: 200000, paid: false },
      m7: { naroNominal: 300000, paid: false },
      m8: { naroNominal: 200000, paid: false },
    },
  },
];

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTimeID(isoStr?: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Menentukan apakah batas waktu (jatuhTempo) suatu periode sudah terlewati.
 * Periode yang masih aktif / belum melewati jatuhTempo tidak langsung masuk ke Uang Kas
 * sampai waktu yang ditentukan terlewati.
 */
export function isPeriodDeadlinePassed(
  jatuhTempo: string | undefined,
  now: Date = new Date()
): boolean {
  if (!jatuhTempo) return false;
  const dueMs = new Date(jatuhTempo).getTime();
  if (Number.isNaN(dueMs)) return false;
  return now.getTime() >= dueMs;
}

interface BilateralEntry {
  amount: number;
  originPeriodLabel: string;
}

/**
 * Replays all periods strictly before `targetPeriodIndex` in chronological order
 * to compute exact Mulang-Naro bilateral obligations:
 * bilateral[debtorId][creditorId] = { amount, originPeriodLabel }
 */
export function computeBilateralObligationsBefore(
  periods: ArisanPeriod[],
  members: Member[],
  config: ArisanConfig,
  targetPeriodIndex?: number
): Record<string, Record<string, BilateralEntry>> {
  const sorted = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);
  const bilateral: Record<string, Record<string, BilateralEntry>> = {};

  for (const m of members) {
    bilateral[m.id] = {};
  }

  for (const period of sorted) {
    if (targetPeriodIndex !== undefined && period.periodeKe >= targetPeriodIndex) {
      break;
    }

    const hostId = period.tuanRumahId;
    if (!bilateral[hostId]) bilateral[hostId] = {};

    for (const member of members) {
      if (!member.aktif && !period.entries[member.id]) continue;
      if (member.id === hostId) continue;

      if (!bilateral[member.id]) bilateral[member.id] = {};
      const entry = period.entries[member.id];
      const existingDebt = bilateral[member.id][hostId];

      if (existingDebt && existingDebt.amount > 0) {
        if (entry?.paid) {
          delete bilateral[member.id][hostId];
        }
      } else {
        const naroAmt = entry?.naroNominal ?? config.setoranDasarNaro;
        if (entry?.paid && naroAmt > 0) {
          const prev = bilateral[hostId][member.id]?.amount ?? 0;
          bilateral[hostId][member.id] = {
            amount: prev + naroAmt,
            originPeriodLabel: period.bulanLabel,
          };
        }
      }
    }
  }

  return bilateral;
}

/**
 * Menghasilkan daftar setoran anggota untuk periode tertentu.
 * Saat Tuan Rumah dipilih, namanya OTOMATIS DIHILANGKAN dari daftar setoran.
 */
export function computePeriodRows(
  period: ArisanPeriod,
  allPeriods: ArisanPeriod[],
  members: Member[],
  config: ArisanConfig,
  now: Date = new Date()
): ComputedLedgerRow[] {
  const bilateral = computeBilateralObligationsBefore(
    allPeriods,
    members,
    config,
    period.periodeKe
  );
  const hostMember = members.find((m) => m.id === period.tuanRumahId);
  const hostName = hostMember?.nama ?? 'Tuan Rumah';

  const dueTime = new Date(period.jatuhTempo).getTime();
  const hoursUntilDue = (dueTime - now.getTime()) / (1000 * 60 * 60);

  return members
    .filter(
      (m) =>
        m.id !== period.tuanRumahId &&
        (m.aktif || Boolean(period.entries[m.id]))
    )
    .map((member) => {
      const entry = period.entries[member.id] ?? { paid: false };
      const debtToHost = bilateral[member.id]?.[period.tuanRumahId];

      let mode: ComputedLedgerRow['mode'] = 'NARO';
      let modeLabel = 'Naro (Setoran Baru)';
      let nominalSetoran = entry.naroNominal ?? config.setoranDasarNaro;
      const kasEnabled = entry.kasEnabled !== false;
      const nominalKas = kasEnabled ? config.kasAnggota : 0;
      let originPeriodLabel: string | undefined;

      if (debtToHost && debtToHost.amount > 0) {
        mode = 'MULANG';
        modeLabel = `Mulang ke ${hostName.split(' ').slice(0, 2).join(' ')}`;
        nominalSetoran = debtToHost.amount;
        originPeriodLabel = debtToHost.originPeriodLabel;
      }

      const totalTagihan = nominalSetoran + nominalKas;

      let statusPembayaran: PaymentStatus;
      if (entry.paid) {
        statusPembayaran = 'Lunas';
      } else if (hoursUntilDue <= config.waReminderDaysBefore * 24) {
        statusPembayaran = 'Segera Jatuh Tempo';
      } else {
        statusPembayaran = 'Menunggu Pembayaran';
      }

      return {
        member,
        mode,
        modeLabel,
        originPeriodLabel,
        nominalSetoran,
        nominalKas,
        kasEnabled,
        totalTagihan,
        paid: entry.paid,
        paidAt: entry.paidAt,
        waLastSentAt: entry.waLastSentAt,
        statusPembayaran,
        catatan: entry.catatan,
      };
    });
}

export function computePeriodSettlement(
  rows: ComputedLedgerRow[],
  config: ArisanConfig
): PeriodSettlementSummary {
  const totalSetoranBrutoPaid = rows.reduce(
    (s, r) => s + (r.paid ? r.nominalSetoran : 0),
    0
  );
  const totalSetoranBrutoTarget = rows.reduce(
    (s, r) => s + r.nominalSetoran,
    0
  );
  const kasAnggotaPaid = rows.reduce(
    (s, r) => s + (r.paid ? r.nominalKas : 0),
    0
  );
  const kasAnggotaTarget = rows.reduce((s, r) => s + r.nominalKas, 0);

  const kasTuanRumah = config.kasTuanRumah;
  const biayaAdminTuanRumah = config.biayaAdminTuanRumah;
  const totalPotonganTuanRumah = kasTuanRumah + biayaAdminTuanRumah;

  const danaBersihTuanRumahPaid = Math.max(
    0,
    totalSetoranBrutoPaid - totalPotonganTuanRumah
  );
  const danaBersihTuanRumahTarget = Math.max(
    0,
    totalSetoranBrutoTarget - totalPotonganTuanRumah
  );
  const totalKasMasukPeriode = kasAnggotaPaid + kasTuanRumah;

  return {
    totalSetoranBrutoPaid,
    totalSetoranBrutoTarget,
    kasAnggotaPaid,
    kasAnggotaTarget,
    kasTuanRumah,
    biayaAdminTuanRumah,
    totalPotonganTuanRumah,
    danaBersihTuanRumahPaid,
    danaBersihTuanRumahTarget,
    totalKasMasukPeriode,
  };
}

export function computeMulangNaroPairs(
  periods: ArisanPeriod[],
  members: Member[],
  config: ArisanConfig
): {
  pairs: MulangNaroPairSummary[];
  balances: MemberDebtBalance[];
} {
  const sorted = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);
  const bilateral: Record<string, Record<string, BilateralEntry>> = {};
  const hostedMap: Record<string, string> = {};

  for (const m of members) {
    bilateral[m.id] = {};
  }

  for (const period of sorted) {
    const hostId = period.tuanRumahId;
    hostedMap[hostId] = period.bulanLabel;
    if (!bilateral[hostId]) bilateral[hostId] = {};

    for (const member of members) {
      if (member.id === hostId) continue;
      if (!bilateral[member.id]) bilateral[member.id] = {};

      const entry = period.entries[member.id];
      const existingDebt = bilateral[member.id][hostId];

      if (existingDebt && existingDebt.amount > 0) {
        if (entry?.paid) {
          delete bilateral[member.id][hostId];
        }
      } else if (entry?.paid) {
        const naroAmt = entry.naroNominal ?? config.setoranDasarNaro;
        if (naroAmt > 0) {
          const prev = bilateral[hostId][member.id]?.amount ?? 0;
          bilateral[hostId][member.id] = {
            amount: prev + naroAmt,
            originPeriodLabel: period.bulanLabel,
          };
        }
      }
    }
  }

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
  const pairs: MulangNaroPairSummary[] = [];

  for (const debtorId of Object.keys(bilateral)) {
    for (const creditorId of Object.keys(bilateral[debtorId])) {
      const item = bilateral[debtorId][creditorId];
      if (item.amount > 0 && memberMap[debtorId] && memberMap[creditorId]) {
        pairs.push({
          debtorId,
          debtorName: memberMap[debtorId].nama,
          creditorId,
          creditorName: memberMap[creditorId].nama,
          amount: item.amount,
          originPeriodLabel: item.originPeriodLabel,
        });
      }
    }
  }

  const balances: MemberDebtBalance[] = members.map((member) => {
    const totalHutangMulang = Object.values(bilateral[member.id] ?? {}).reduce(
      (sum, item) => sum + item.amount,
      0
    );
    let totalPiutangNaro = 0;
    for (const otherId of Object.keys(bilateral)) {
      if (bilateral[otherId]?.[member.id]) {
        totalPiutangNaro += bilateral[otherId][member.id].amount;
      }
    }

    return {
      member,
      totalPiutangNaro,
      totalHutangMulang,
      netBalance: totalPiutangNaro - totalHutangMulang,
      alreadyHosted: Boolean(hostedMap[member.id]),
      hostedPeriodLabel: hostedMap[member.id],
    };
  });

  return { pairs, balances };
}

export function buildHostSettlementWhatsAppMessage(
  hostName: string,
  period: ArisanPeriod,
  config: ArisanConfig,
  settlement: PeriodSettlementSummary
): string {
  return [
    `Halo *${hostName}* (Tuan Rumah),`,
    '',
    `Berikut ringkasan penerimaan *${config.namaGrup}* periode *${period.bulanLabel}*:`,
    `• Setoran Terkumpul (Bruto): ${formatRupiah(settlement.totalSetoranBrutoPaid)} (Target: ${formatRupiah(settlement.totalSetoranBrutoTarget)})`,
    `• Potongan Kas Tuan Rumah: -${formatRupiah(settlement.kasTuanRumah)}`,
    `• Potongan Biaya Admin: -${formatRupiah(settlement.biayaAdminTuanRumah)}`,
    `• *Dana Bersih Diterima: ${formatRupiah(settlement.danaBersihTuanRumahPaid)}*`,
    '',
    `Catatan: Nama Tuan Rumah otomatis tidak masuk daftar setoran; Kas Tuan Rumah & Biaya Admin dipotong langsung dari dana yang dikumpulkan.`,
  ].join('\n');
}

export function buildWhatsAppMessage(
  row: ComputedLedgerRow,
  period: ArisanPeriod,
  hostName: string,
  config: ArisanConfig
): string {
  const modeText =
    row.mode === 'MULANG'
      ? `Mulang (Pengembalian naro dari ${hostName}${row.originPeriodLabel ? ` periode ${row.originPeriodLabel}` : ''})`
      : 'Naro (Setoran Arisan Baru)';

  return config.waTemplate
    .replaceAll('{nama}', row.member.nama)
    .replaceAll('{grup}', config.namaGrup)
    .replaceAll('{bulan}', period.bulanLabel)
    .replaceAll('{tuan_rumah}', hostName)
    .replaceAll('{jenis}', modeText)
    .replaceAll('{setoran}', formatRupiah(row.nominalSetoran))
    .replaceAll('{kas}', formatRupiah(row.nominalKas))
    .replaceAll('{admin}', formatRupiah(0))
    .replaceAll('{total}', formatRupiah(row.totalTagihan))
    .replaceAll('{jatuh_tempo}', formatDateTimeID(period.jatuhTempo));
}

export function buildWhatsAppGroupBroadcast(
  rows: ComputedLedgerRow[],
  period: ArisanPeriod,
  hostName: string,
  config: ArisanConfig
): string {
  const settlement = computePeriodSettlement(rows, config);
  const paidCount = rows.filter((r) => r.paid).length;

  const lines = rows.map((r, idx) => {
    const badge = r.paid ? 'LUNAS' : 'BELUM BAYAR';
    const jenis = r.mode === 'MULANG' ? 'Mulang' : 'Naro';
    return `${idx + 1}. ${r.member.nama} [${jenis}] - ${formatRupiah(r.totalTagihan)} (${badge})`;
  });

  return [
    `*REKAP ${config.namaGrup.toUpperCase()}*`,
    `Periode: ${period.bulanLabel} | Tuan Rumah: ${hostName}`,
    `Batas Pembayaran: ${formatDateTimeID(period.jatuhTempo)}`,
    '',
    ...lines,
    '',
    `Progres Setoran: ${paidCount}/${rows.length} anggota lunas`,
    `Setoran Bruto Masuk: ${formatRupiah(settlement.totalSetoranBrutoPaid)}`,
    `Potongan Kas Tuan Rumah (${formatRupiah(settlement.kasTuanRumah)}) + Admin (${formatRupiah(settlement.biayaAdminTuanRumah)}): -${formatRupiah(settlement.totalPotonganTuanRumah)}`,
    `*Dana Bersih Tuan Rumah: ${formatRupiah(settlement.danaBersihTuanRumahPaid)}*`,
    `Total Kas Terkumpul (Anggota + Tuan Rumah): ${formatRupiah(settlement.totalKasMasukPeriode)}`,
  ].join('\n');
}
