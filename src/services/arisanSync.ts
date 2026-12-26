import { User } from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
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
  isPeriodDeadlinePassed,
} from '../data/initialArisan';
import { db } from './googleAuth';
import {
  AllowedUserRecord,
  DOC_ID_PATTERN,
  OperationType,
  handleFirestoreError,
  isValidUsername,
  normalizeUsername,
  normalizeWhatsappNumber,
} from './accessControl';

export interface AdminArisanSnapshot {
  config: ArisanConfig;
  members: Member[];
  periods: ArisanPeriod[];
  activePeriodId: string;
  invitation: InvitationLetterData;
}

export interface SyncHashCache {
  adminHash: string;
  directoryHash: string;
  ledgerHashes: Map<string, string>;
}

export function createEmptySyncHashCache(): SyncHashCache {
  return {
    adminHash: '',
    directoryHash: '',
    ledgerHashes: new Map<string, string>(),
  };
}

/**
 * Deterministic JSON serializer that sorts object keys recursively.
 * Prevents Firestore's alphabetical map key ordering from causing false hash
 * mismatches against JavaScript insertion-order objects.
 */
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

function sanitizeMembersForFirestore(members: Member[]): Member[] {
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

function sanitizePeriodsForFirestore(periods: ArisanPeriod[]): ArisanPeriod[] {
  return periods.slice(0, 120).map((p) => {
    const cleanEntries: ArisanPeriod['entries'] = {};
    for (const [memberId, entry] of Object.entries(p.entries || {})) {
      if (!entry) continue;
      cleanEntries[memberId] = {
        paid: Boolean(entry.paid),
        ...(entry.naroNominal !== undefined ? { naroNominal: Number(entry.naroNominal) } : {}),
        ...(entry.kasEnabled !== undefined ? { kasEnabled: Boolean(entry.kasEnabled) } : {}),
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
    members: sanitizeMembersForFirestore(snapshot.members),
    periods: sanitizePeriodsForFirestore(snapshot.periods),
    activePeriodId: String(snapshot.activePeriodId || ''),
    invitation: snapshot.invitation,
  });
}

export function populateSyncHashCache(
  snapshot: AdminArisanSnapshot,
  allowedUsers: AllowedUserRecord[],
  syncCache: SyncHashCache,
  now: Date = new Date()
): void {
  const cleanMembers = sanitizeMembersForFirestore(snapshot.members);
  const cleanPeriods = sanitizePeriodsForFirestore(snapshot.periods);
  syncCache.adminHash = stableStringify({
    config: snapshot.config,
    members: cleanMembers,
    periods: cleanPeriods,
    activePeriodId: String(snapshot.activePeriodId || ''),
    invitation: snapshot.invitation,
  });

  const directoryPayload = buildPublicDirectoryPayload(
    snapshot.config,
    cleanMembers,
    cleanPeriods,
    snapshot.activePeriodId,
    now
  );
  syncCache.directoryHash = stableStringify(directoryPayload);

  syncCache.ledgerHashes.clear();
  for (const account of allowedUsers) {
    if (
      !account.aktif ||
      account.role === 'admin' ||
      !DOC_ID_PATTERN.test(account.uid) ||
      !isValidUsername(account.username)
    ) {
      continue;
    }
    const matchedMember = findMemberForAllowedAccount(account, cleanMembers);
    const personalPayload = buildPersonalLedgerForMember(
      account.uid,
      account.username,
      matchedMember,
      snapshot.config,
      cleanMembers,
      cleanPeriods
    );
    syncCache.ledgerHashes.set(account.uid, stableStringify(personalPayload));
  }
}

export function buildPublicDirectoryPayload(
  config: ArisanConfig,
  members: Member[],
  periods: ArisanPeriod[],
  activePeriodId: string,
  now: Date = new Date()
): ArisanPublicDirectoryData {
  const sortedMembers = [...members].sort((a, b) => a.urutan - b.urutan);
  const memberMap = Object.fromEntries(sortedMembers.map((m) => [m.id, m.nama]));
  const sortedPeriods = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);
  const settledPeriods = sortedPeriods.filter((p) =>
    isPeriodDeadlinePassed(p.jatuhTempo, now)
  );

  const monthlyKas: MonthlyKasSummary[] = settledPeriods.map((p) => {
    const rows = computePeriodRows(p, sortedPeriods, sortedMembers, config, now);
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

export async function syncArisanDataToFirestore(
  adminUser: User,
  snapshot: AdminArisanSnapshot,
  allowedUsers: AllowedUserRecord[],
  syncCache?: SyncHashCache,
  now: Date = new Date()
): Promise<boolean> {
  if (!adminUser.uid || !adminUser.email) return false;

  const cleanMembers = sanitizeMembersForFirestore(snapshot.members);
  const cleanPeriods = sanitizePeriodsForFirestore(snapshot.periods);
  const adminDocData = {
    config: snapshot.config,
    members: cleanMembers,
    periods: cleanPeriods,
    activePeriodId: snapshot.activePeriodId,
    invitation: snapshot.invitation,
  };
  const nextAdminHash = stableStringify(adminDocData);

  const directoryPayload = buildPublicDirectoryPayload(
    snapshot.config,
    cleanMembers,
    cleanPeriods,
    snapshot.activePeriodId,
    now
  );
  const nextDirectoryHash = stableStringify(directoryPayload);

  const batch = writeBatch(db);
  let pendingWrites = 0;

  if (!syncCache || syncCache.adminHash !== nextAdminHash) {
    batch.set(doc(db, 'arisan_admin', 'state'), {
      ...adminDocData,
      updatedByUid: adminUser.uid,
      updatedAt: serverTimestamp(),
    });
    pendingWrites += 1;
  }

  if (!syncCache || syncCache.directoryHash !== nextDirectoryHash) {
    batch.set(doc(db, 'arisan_public', 'directory'), {
      ...directoryPayload,
      updatedByUid: adminUser.uid,
      updatedAt: serverTimestamp(),
    });
    pendingWrites += 1;
  }

  const nextLedgerHashes = new Map<string, string>();
  for (const account of allowedUsers) {
    if (
      !account.aktif ||
      account.role === 'admin' ||
      !DOC_ID_PATTERN.test(account.uid) ||
      !isValidUsername(account.username)
    ) {
      continue;
    }
    const matchedMember = findMemberForAllowedAccount(account, cleanMembers);
    const personalPayload = buildPersonalLedgerForMember(
      account.uid,
      account.username,
      matchedMember,
      snapshot.config,
      cleanMembers,
      cleanPeriods
    );
    const ledgerHash = stableStringify(personalPayload);
    nextLedgerHashes.set(account.uid, ledgerHash);

    if (!syncCache || syncCache.ledgerHashes.get(account.uid) !== ledgerHash) {
      batch.set(doc(db, 'member_ledgers', account.uid), {
        ...personalPayload,
        updatedByUid: adminUser.uid,
        updatedAt: serverTimestamp(),
      });
      pendingWrites += 1;
    }
  }

  if (pendingWrites === 0) {
    return false;
  }

  try {
    await batch.commit();
    if (syncCache) {
      syncCache.adminHash = nextAdminHash;
      syncCache.directoryHash = nextDirectoryHash;
      for (const [uid, hash] of nextLedgerHashes.entries()) {
        syncCache.ledgerHashes.set(uid, hash);
      }
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'arisan_admin/state');
  }
}

export function subscribeAdminArisanState(
  onLoaded: (state: AdminArisanSnapshot | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'arisan_admin/state';
  return onSnapshot(
    doc(db, 'arisan_admin', 'state'),
    (snap) => {
      if (!snap.exists()) {
        onLoaded(null);
        return;
      }
      const data = snap.data();
      onLoaded({
        config: data.config as ArisanConfig,
        members: (data.members || []) as Member[],
        periods: (data.periods || []) as ArisanPeriod[],
        activePeriodId: String(data.activePeriodId || ''),
        invitation: data.invitation as InvitationLetterData,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribePublicDirectory(
  onLoaded: (data: ArisanPublicDirectoryData | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'arisan_public/directory';
  return onSnapshot(
    doc(db, 'arisan_public', 'directory'),
    (snap) => {
      if (!snap.exists()) {
        onLoaded(null);
        return;
      }
      const data = snap.data();
      onLoaded({
        namaGrup: String(data.namaGrup || 'KasArisan'),
        totalMembers: Number(data.totalMembers || 0),
        activeMembersCount: Number(data.activeMembersCount || 0),
        members: (data.members || []) as ArisanPublicDirectoryData['members'],
        kasSummary: data.kasSummary as ArisanPublicDirectoryData['kasSummary'],
        periodsHostInfo: (data.periodsHostInfo || []) as ArisanPublicDirectoryData['periodsHostInfo'],
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeMyPersonalLedger(
  uid: string,
  onLoaded: (data: MemberPersonalLedgerData | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = `member_ledgers/${uid}`;
  return onSnapshot(
    doc(db, 'member_ledgers', uid),
    (snap) => {
      if (!snap.exists()) {
        onLoaded(null);
        return;
      }
      const data = snap.data();
      onLoaded({
        uid: String(data.uid || uid),
        username: String(data.username || ''),
        memberId: String(data.memberId || ''),
        memberNama: String(data.memberNama || ''),
        whatsapp: String(data.whatsapp || ''),
        totalPiutangNaro: Number(data.totalPiutangNaro || 0),
        totalHutangMulang: Number(data.totalHutangMulang || 0),
        netBalance: Number(data.netBalance || 0),
        alreadyHosted: Boolean(data.alreadyHosted),
        hostedPeriodLabel: String(data.hostedPeriodLabel || ''),
        personalPairs: (data.personalPairs || []) as MemberPersonalLedgerData['personalPairs'],
        periodHistory: (data.periodHistory || []) as MemberPersonalLedgerData['periodHistory'],
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
