import {
  ArisanConfig,
  ArisanPeriod,
  ArisanPublicDirectoryData,
  InvitationLetterData,
  Member,
  MemberPersonalLedgerData,
  MonthlyKasSummary,
  PeriodHostInfo,
  PersonalPeriodHistoryItem,
} from '../types/arisan';
import {
  computeMulangNaroPairs,
  computePeriodRows,
  computePeriodSettlement,
} from '../data/initialArisan';
import {
  AllowedUserRecord,
  isValidUsername,
  normalizeUsername,
  normalizeWhatsappNumber,
} from './accessControl';
import { apiFetch } from './apiClient';

export interface AdminArisanSnapshot {
  config: ArisanConfig;
  members: Member[];
  periods: ArisanPeriod[];
  activePeriodId: string;
  invitation: InvitationLetterData;
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : stableStringify(item))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const entries = keys.map(
    (k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`
  );
  return `{${entries.join(',')}}`;
}

function sanitizeMembers(members: Member[]): Member[] {
  return members.slice(0, 200).map((m) => ({
    id: String(m.id),
    nama: String(m.nama || '').slice(0, 100),
    whatsapp: normalizeWhatsappNumber(m.whatsapp || ''),
    username: m.username ? normalizeUsername(m.username) : '',
    email: m.email ? String(m.email).trim().toLowerCase().slice(0, 120) : '',
    urutan: Number(m.urutan) || 1,
    aktif: Boolean(m.aktif),
  }));
}

function sanitizePeriods(periods: ArisanPeriod[]): ArisanPeriod[] {
  return periods.slice(0, 120).map((p) => {
    const cleanEntries: ArisanPeriod['entries'] = {};
    for (const [memberId, entry] of Object.entries(p.entries || {})) {
      if (!entry) continue;
      cleanEntries[memberId] = {
        paid: Boolean(entry.paid),
        ...(entry.naroNominal !== undefined ? { naroNominal: Number(entry.naroNominal) } : {}),
        ...(entry.paidAt ? { paidAt: String(entry.paidAt) } : {}),
        ...(entry.waLastSentAt ? { waLastSentAt: String(entry.waLastSentAt) } : {}),
        ...(entry.catatan ? { catatan: String(entry.catatan) } : {}),
      };
    }
    return {
      id: String(p.id),
      periodeKe: Number(p.periodeKe) || 1,
      bulanLabel: String(p.bulanLabel || ''),
      tuanRumahId: String(p.tuanRumahId || ''),
      jatuhTempo: String(p.jatuhTempo || ''),
      entries: cleanEntries,
    };
  });
}

export function computeCanonicalAdminHash(snapshot: AdminArisanSnapshot): string {
  return stableStringify({
    config: snapshot.config,
    members: sanitizeMembers(snapshot.members),
    periods: sanitizePeriods(snapshot.periods),
    activePeriodId: String(snapshot.activePeriodId || ''),
    invitation: snapshot.invitation,
  });
}

export function buildPublicDirectoryPayload(
  config: ArisanConfig,
  members: Member[],
  periods: ArisanPeriod[],
  activePeriodId: string
): ArisanPublicDirectoryData {
  const sortedMembers = [...members].sort((a, b) => a.urutan - b.urutan);
  const memberMap = Object.fromEntries(sortedMembers.map((m) => [m.id, m.nama]));
  const sortedPeriods = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);

  const monthlyKas: MonthlyKasSummary[] = sortedPeriods.map((p) => {
    const rows = computePeriodRows(p, sortedPeriods, sortedMembers, config);
    const settlement = computePeriodSettlement(rows, config);
    return {
      periodId: p.id,
      periodeKe: p.periodeKe,
      bulanLabel: p.bulanLabel,
      tuanRumahNama: memberMap[p.tuanRumahId] || 'Tuan Rumah',
      kasAnggotaPaid: settlement.kasAnggotaPaid,
      kasTuanRumah: settlement.kasTuanRumah,
      totalKasMasuk: settlement.totalKasMasukPeriode,
    };
  });

  const cumulativeKas = monthlyKas.reduce((sum, item) => sum + item.totalKasMasuk, 0);

  const periodsHostInfo: PeriodHostInfo[] = sortedPeriods.map((p) => ({
    id: p.id,
    periodeKe: p.periodeKe,
    bulanLabel: p.bulanLabel,
    tuanRumahId: p.tuanRumahId,
    tuanRumahNama: memberMap[p.tuanRumahId] || 'Tuan Rumah',
    jatuhTempo: p.jatuhTempo,
    isActivePeriod: p.id === activePeriodId,
  }));

  return {
    namaGrup: (config.namaGrup || '').trim().slice(0, 120) || 'KasArisan',
    totalMembers: sortedMembers.length,
    activeMembersCount: sortedMembers.filter((m) => m.aktif).length,
    members: sortedMembers.slice(0, 200).map((m) => ({
      id: m.id,
      nama: m.nama.slice(0, 100),
      whatsapp: normalizeWhatsappNumber(m.whatsapp),
      urutan: m.urutan,
      aktif: m.aktif,
    })),
    kasSummary: {
      kasAnggota: config.kasAnggota,
      kasTuanRumah: config.kasTuanRumah,
      cumulativeKas,
      monthlyKas: monthlyKas.slice(0, 120),
    },
    periodsHostInfo: periodsHostInfo.slice(0, 120),
  };
}

export function buildPersonalLedgerForMember(
  uid: string,
  username: string,
  member: Member | undefined,
  config: ArisanConfig,
  members: Member[],
  periods: ArisanPeriod[]
): MemberPersonalLedgerData {
  const normUsername = normalizeUsername(username);
  if (!member) {
    return {
      uid,
      username: normUsername,
      memberId: '',
      memberNama: '',
      whatsapp: '',
      totalPiutangNaro: 0,
      totalHutangMulang: 0,
      netBalance: 0,
      alreadyHosted: false,
      hostedPeriodLabel: '',
      personalPairs: [],
      periodHistory: [],
    };
  }

  const { pairs, balances } = computeMulangNaroPairs(periods, members, config);
  const myBalance = balances.find((b) => b.member.id === member.id);
  const personalPairs = pairs
    .filter((p) => p.debtorId === member.id || p.creditorId === member.id)
    .slice(0, 200);

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m.nama]));
  const sortedPeriods = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);

  const periodHistory: PersonalPeriodHistoryItem[] = sortedPeriods
    .slice(0, 120)
    .map((p) => {
      const hostName = memberMap[p.tuanRumahId] || 'Tuan Rumah';
      if (p.tuanRumahId === member.id) {
        return {
          periodId: p.id,
          periodeKe: p.periodeKe,
          bulanLabel: p.bulanLabel,
          tuanRumahNama: hostName,
          jatuhTempo: p.jatuhTempo,
          isHost: true,
          mode: 'HOST',
          modeLabel: 'Tuan Rumah Bulan Ini',
          originPeriodLabel: '',
          nominalSetoran: 0,
          nominalKas: 0,
          totalTagihan: 0,
          paid: true,
          paidAt: '',
          statusPembayaran: 'Tuan Rumah',
        };
      }

      const rows = computePeriodRows(p, sortedPeriods, members, config);
      const myRow = rows.find((r) => r.member.id === member.id);
      if (!myRow) {
        return {
          periodId: p.id,
          periodeKe: p.periodeKe,
          bulanLabel: p.bulanLabel,
          tuanRumahNama: hostName,
          jatuhTempo: p.jatuhTempo,
          isHost: false,
          mode: 'NARO',
          modeLabel: 'Tidak Aktif pada Periode Ini',
          originPeriodLabel: '',
          nominalSetoran: 0,
          nominalKas: 0,
          totalTagihan: 0,
          paid: false,
          paidAt: '',
          statusPembayaran: 'Menunggu Pembayaran',
        };
      }

      return {
        periodId: p.id,
        periodeKe: p.periodeKe,
        bulanLabel: p.bulanLabel,
        tuanRumahNama: hostName,
        jatuhTempo: p.jatuhTempo,
        isHost: false,
        mode: myRow.mode,
        modeLabel: myRow.modeLabel,
        originPeriodLabel: myRow.originPeriodLabel || '',
        nominalSetoran: myRow.nominalSetoran,
        nominalKas: myRow.nominalKas,
        totalTagihan: myRow.totalTagihan,
        paid: myRow.paid,
        paidAt: myRow.paidAt || '',
        statusPembayaran: myRow.statusPembayaran,
      };
    });

  return {
    uid,
    username: normUsername,
    memberId: member.id,
    memberNama: member.nama.slice(0, 100),
    whatsapp: normalizeWhatsappNumber(member.whatsapp),
    totalPiutangNaro: myBalance?.totalPiutangNaro ?? 0,
    totalHutangMulang: myBalance?.totalHutangMulang ?? 0,
    netBalance: myBalance?.netBalance ?? 0,
    alreadyHosted: myBalance?.alreadyHosted ?? false,
    hostedPeriodLabel: (myBalance?.hostedPeriodLabel || '').slice(0, 100),
    personalPairs,
    periodHistory,
  };
}

export function findMemberForAllowedAccount(
  allowed: Pick<AllowedUserRecord, 'username' | 'whatsapp' | 'memberId'>,
  members: Member[]
): Member | undefined {
  if (allowed.memberId) {
    const byId = members.find((m) => m.id === allowed.memberId);
    if (byId) return byId;
  }
  const normUsername = normalizeUsername(allowed.username);
  if (normUsername) {
    const byUsername = members.find(
      (m) => m.username && normalizeUsername(m.username) === normUsername
    );
    if (byUsername) return byUsername;
  }
  const normWa = normalizeWhatsappNumber(allowed.whatsapp || '');
  if (normWa.length >= 9) {
    const byWa = members.find(
      (m) => normalizeWhatsappNumber(m.whatsapp) === normWa
    );
    if (byWa) return byWa;
  }
  return undefined;
}

export async function fetchAdminArisanState(): Promise<AdminArisanSnapshot | null> {
  const res = await apiFetch<{ adminState: AdminArisanSnapshot | null }>(
    '/api/arisan/state',
    { method: 'GET' }
  );
  return res.adminState;
}

export async function fetchMemberPortalState(): Promise<{
  publicDirectory: ArisanPublicDirectoryData | null;
  personalLedger: MemberPersonalLedgerData | null;
}> {
  return apiFetch<{
    publicDirectory: ArisanPublicDirectoryData | null;
    personalLedger: MemberPersonalLedgerData | null;
  }>('/api/arisan/state', { method: 'GET' });
}

export async function syncArisanDataToPostgres(
  snapshot: AdminArisanSnapshot,
  allowedUsers: AllowedUserRecord[]
): Promise<void> {
  const cleanMembers = sanitizeMembers(snapshot.members);
  const cleanPeriods = sanitizePeriods(snapshot.periods);
  const publicDirectory = buildPublicDirectoryPayload(
    snapshot.config,
    cleanMembers,
    cleanPeriods,
    snapshot.activePeriodId
  );

  const memberLedgers: Array<{ uid: string; payload: MemberPersonalLedgerData }> = [];
  for (const account of allowedUsers) {
    if (!account.aktif || account.role === 'admin' || !isValidUsername(account.username)) {
      continue;
    }
    const matchedMember = findMemberForAllowedAccount(account, cleanMembers);
    memberLedgers.push({
      uid: account.uid,
      payload: buildPersonalLedgerForMember(
        account.uid,
        account.username,
        matchedMember,
        snapshot.config,
        cleanMembers,
        cleanPeriods
      ),
    });
  }

  await apiFetch('/api/arisan/state', {
    method: 'PUT',
    body: JSON.stringify({
      config: snapshot.config,
      members: cleanMembers,
      periods: cleanPeriods,
      activePeriodId: snapshot.activePeriodId,
      invitation: snapshot.invitation,
      publicDirectory,
      memberLedgers,
    }),
  });
}
