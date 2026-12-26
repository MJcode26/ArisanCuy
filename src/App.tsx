import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Home,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ActivityLogAction,
  ActivityLogRecord,
  ArisanConfig,
  ArisanPeriod,
  ArisanPublicDirectoryData,
  ComputedLedgerRow,
  ConfirmDialogState,
  InvitationLetterData,
  KasExpenseRecord,
  Member,
  MemberPersonalLedgerData,
  MonthlyKasSummary,
  SheetSyncState,
} from './types/arisan';
import {
  INITIAL_CONFIG,
  INITIAL_MEMBERS,
  INITIAL_PERIODS,
  computeMulangNaroPairs,
  computePeriodRows,
  computePeriodSettlement,
  formatDateTimeID,
  formatRupiah,
  isPeriodDeadlinePassed,
} from './data/initialArisan';
import {
  authEmailToUsername,
  createMemberAuthAccountAsAdmin,
  formatFirebaseAuthError,
  logout,
  signInWithUsernamePassword,
  subscribeAuthSession,
} from './services/googleAuth';
import {
  AccessRequestRecord,
  AccessRole,
  AllowedUserRecord,
  FIRESTORE_QUOTA_UPGRADE_URL,
  UserAccessState,
  addOrUpdateAllowedUser,
  claimFirstAdminAccount,
  formatFirestoreUserError,
  isQuotaExceededError,
  normalizeUsername,
  normalizeWhatsappNumber,
  registerPendingAccount,
  resolveAccessRequest,
  subscribeAdminAccessCollections,
  subscribeUserAccessState,
} from './services/accessControl';
import {
  SyncHashCache,
  computeCanonicalAdminHash,
  createEmptySyncHashCache,
  populateSyncHashCache,
  stableStringify,
  subscribeAdminArisanState,
  subscribeMyPersonalLedger,
  subscribePublicDirectory,
  syncArisanDataToFirestore,
} from './services/arisanSync';
import { ConfirmModal } from './components/ConfirmModal';
import { LedgerTable } from './components/LedgerTable';
import { MulangNaroMatrix } from './components/MulangNaroMatrix';
import { WhatsAppCenter } from './components/WhatsAppCenter';
import { ReportPreviewPanel } from './components/ReportPreviewModal';
import { InvitationLetterPanel } from './components/InvitationLetterPanel';
import { MembersCrudPanel } from './components/MembersCrudPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { LoginWall } from './components/LoginWall';
import { AdminAccessPanel } from './components/AdminAccessPanel';
import { KasPanel } from './components/KasPanel';
import { MemberPortalPanel, MemberPortalTab } from './components/MemberPortalPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { toRomanNumeral } from './services/invitationExport';
import { clearAllKasExpenses, subscribeKasExpenses } from './services/kasService';
import {
  clearSessionLoginLogged,
  hasSessionLoginLogged,
  markSessionLoginLogged,
  safeRecordActivityLog,
  subscribeActivityLogs,
} from './services/activityLog';

type ActiveTab =
  | 'ledger'
  | 'kas'
  | 'members'
  | 'matrix'
  | 'whatsapp'
  | 'invitation'
  | 'report'
  | 'admin';

const STORAGE_KEY = 'kasarisan_state_v3';

const INITIAL_INVITATION: InvitationLetterData = {
  kopJudul: 'ARISAN SILATURAHIM ALUMNI SARADAN IV',
  kopSubJudul: '(ASAS IV)',
  kopAlamat: 'Sasak Panjang Kec. Tajurhalang Kab. Bogor, 16320',
  kopTelepon: '0895372367110',
  nomorUrut: 55,
  kodeJenis: 'SU',
  kodeGrup: 'KA',
  kodeRomawi: 'XXIX',
  tahun: 2026,
  hal: 'Undangan',
  kepada: 'Anggota Arisan ASAS IV',
  lokasiTujuan: 'Di Tempat',
  namaTuanRumah: 'Sdr. Hendrian',
  hari: 'Minggu',
  tanggal: '4 April 2026',
  pukul: '17:30 s.d Selesai',
  tempat: 'Rumah Sdr. Hendrian',
  acara: 'Tarikan ke-24 (hendrian)',
  namaPengurusLabel: 'Pengurus Arisan ASAS IV',
  ketuaJabatan: 'Ketua',
  ketuaNama: 'Romliyadi',
  sekretarisJabatan: 'Sekretaris',
  sekretarisNama: 'Muktorib Jailani',
};

interface PersistedData {
  config: ArisanConfig;
  members: Member[];
  periods: ArisanPeriod[];
  activePeriodId: string;
  syncMeta: SheetSyncState;
  invitation: InvitationLetterData;
}

function loadInitialState(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (parsed.config && parsed.members && parsed.periods && parsed.periods.length > 0) {
        return {
          config: { ...INITIAL_CONFIG, ...parsed.config },
          members: parsed.members,
          periods: parsed.periods,
          activePeriodId: parsed.activePeriodId || parsed.periods[parsed.periods.length - 1].id,
          syncMeta: parsed.syncMeta || {
            spreadsheetId: null,
            spreadsheetTitle: null,
            spreadsheetUrl: null,
            sheetTabName: null,
            lastSyncedAt: null,
          },
          invitation: { ...INITIAL_INVITATION, ...(parsed.invitation || {}) },
        };
      }
    }
  } catch {
    // Fallback to initial data
  }
  return {
    config: INITIAL_CONFIG,
    members: INITIAL_MEMBERS,
    periods: INITIAL_PERIODS,
    activePeriodId: INITIAL_PERIODS[INITIAL_PERIODS.length - 1].id,
    syncMeta: {
      spreadsheetId: null,
      spreadsheetTitle: null,
      spreadsheetUrl: null,
      sheetTabName: null,
      lastSyncedAt: null,
    },
    invitation: INITIAL_INVITATION,
  };
}

export function KasArisanApp() {
  const initial = useMemo(() => loadInitialState(), []);

  const [config, setConfig] = useState<ArisanConfig>(initial.config);
  const [members, setMembers] = useState<Member[]>(initial.members);
  const [periods, setPeriods] = useState<ArisanPeriod[]>(initial.periods);
  const [activePeriodId, setActivePeriodId] = useState<string>(initial.activePeriodId);
  const [syncState, setSyncState] = useState<SheetSyncState>(initial.syncMeta);
  const [invitationData, setInvitationData] = useState<InvitationLetterData>(initial.invitation);

  const [activeTab, setActiveTab] = useState<ActiveTab>('ledger');
  const [memberTab, setMemberTab] = useState<MemberPortalTab>('kas');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showGroupNameModal, setShowGroupNameModal] = useState(false);
  const [draftGroupName, setDraftGroupName] = useState(initial.config.namaGrup);
  const [syncKopSurat, setSyncKopSurat] = useState(true);
  const [showNewPeriodModal, setShowNewPeriodModal] = useState(false);
  const [newPeriodMonth, setNewPeriodMonth] = useState('Desember 2026');
  const [newPeriodDue, setNewPeriodDue] = useState('2026-12-28T23:59');
  const [newPeriodHostId, setNewPeriodHostId] = useState(members[4]?.id || members[0]?.id || '');

  // Auth, Login Wall, Admin Allowlist & Member Portal state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<UserAccessState>({
    status: 'checking',
    role: null,
    allowedRecord: null,
    requestRecord: null,
    bootstrapClaimed: null,
    primaryAdminUid: null,
  });
  const [allowedUsers, setAllowedUsers] = useState<AllowedUserRecord[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequestRecord[]>([]);
  const [publicDirectory, setPublicDirectory] = useState<ArisanPublicDirectoryData | null>(null);
  const [personalLedger, setPersonalLedger] = useState<MemberPersonalLedgerData | null>(null);
  const [kasExpenses, setKasExpenses] = useState<KasExpenseRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [adminStateReady, setAdminStateReady] = useState(false);
  const [allowedUsersReady, setAllowedUsersReady] = useState(false);
  const syncCacheRef = useRef<SyncHashCache>(createEmptySyncHashCache());
  const lastLoadedCoreHashRef = useRef<string>('');
  const lastSeenAllowedHashRef = useRef<string>('');
  const lastSyncedSettledKasKeyRef = useRef<string>('');
  const hasRemoteAdminDocRef = useRef<boolean>(false);
  const syncPausedByQuotaRef = useRef<boolean>(false);
  const [quotaExceededBanner, setQuotaExceededBanner] = useState(false);
  const [manualSyncTrigger, setManualSyncTrigger] = useState(0);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  // Clock tick for due-date proximity indicator (H-2 / melewati jatuh tempo)
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const settledKasPeriodIdsKey = useMemo(
    () =>
      periods
        .filter((p) => isPeriodDeadlinePassed(p.jatuhTempo, now))
        .map((p) => p.id)
        .sort()
        .join(','),
    [periods, now]
  );

  const settledKasPeriodIdSet = useMemo(
    () => new Set(settledKasPeriodIdsKey ? settledKasPeriodIdsKey.split(',') : []),
    [settledKasPeriodIdsKey]
  );

  const settledKasPeriods = useMemo(
    () =>
      [...periods]
        .filter((p) => settledKasPeriodIdSet.has(p.id))
        .sort((a, b) => a.periodeKe - b.periodeKe),
    [periods, settledKasPeriodIdSet]
  );

  const pendingKasPeriods = useMemo(
    () =>
      [...periods]
        .filter((p) => !settledKasPeriodIdSet.has(p.id))
        .sort((a, b) => a.periodeKe - b.periodeKe),
    [periods, settledKasPeriodIdSet]
  );

  // Persist local arisan data (excluding any OAuth tokens)
  useEffect(() => {
    try {
      const payload: PersistedData = {
        config,
        members,
        periods,
        activePeriodId,
        syncMeta: syncState,
        invitation: invitationData,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [config, members, periods, activePeriodId, syncState, invitationData]);

  // Initialize Username+Password Auth session listener
  useEffect(() => {
    const unsubPrimary = subscribeAuthSession((authedUser) => {
      setUser(authedUser);
      setAuthReady(true);
      if (!authedUser) {
        setAccessState({
          status: 'unauthenticated',
          role: null,
          allowedRecord: null,
          requestRecord: null,
          bootstrapClaimed: null,
          primaryAdminUid: null,
        });
        setAllowedUsers([]);
        setAccessRequests([]);
      } else {
        setAccessState((prev) => ({
          ...prev,
          status: 'checking',
        }));
      }
    });

    return () => {
      unsubPrimary();
    };
  }, []);

  const handleFirestoreException = (err: unknown) => {
    if (isQuotaExceededError(err)) {
      syncPausedByQuotaRef.current = true;
      setQuotaExceededBanner(true);
      return;
    }
    setFirestoreError(err instanceof Error ? err : new Error(String(err)));
  };

  // Subscribe to current user's allowlist, bootstrap lock & registration status in Firestore
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    const unsub = subscribeUserAccessState(
      user,
      (nextState) => {
        if (active) setAccessState(nextState);
      },
      (err) => {
        if (active) handleFirestoreException(err);
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [authReady, user]);

  // Subscribe to admin allowlist, access_requests & full arisan state ONLY when approved admin
  useEffect(() => {
    if (accessState.status !== 'approved' || accessState.role !== 'admin') {
      setAllowedUsers([]);
      setAccessRequests([]);
      setAdminStateReady(false);
      setAllowedUsersReady(false);
      syncCacheRef.current = createEmptySyncHashCache();
      lastLoadedCoreHashRef.current = '';
      lastSeenAllowedHashRef.current = '';
      lastSyncedSettledKasKeyRef.current = '';
      hasRemoteAdminDocRef.current = false;
      return;
    }

    const unsubAccess = subscribeAdminAccessCollections(
      (items) => {
        setAllowedUsers(items);
        setAllowedUsersReady(true);
      },
      (reqs) => setAccessRequests(reqs),
      (err) => handleFirestoreException(err)
    );

    const unsubState = subscribeAdminArisanState(
      (remote) => {
        if (remote) {
          hasRemoteAdminDocRef.current = true;
          const mergedConfig = { ...INITIAL_CONFIG, ...remote.config };
          const mergedInvitation = { ...INITIAL_INVITATION, ...remote.invitation };
          const mergedMembers = Array.isArray(remote.members) ? remote.members : [];
          const mergedPeriods = Array.isArray(remote.periods) ? remote.periods : [];
          const mergedActiveId =
            remote.activePeriodId || mergedPeriods[mergedPeriods.length - 1]?.id || '';

          const remoteHash = computeCanonicalAdminHash({
            config: mergedConfig,
            members: mergedMembers,
            periods: mergedPeriods,
            activePeriodId: mergedActiveId,
            invitation: mergedInvitation,
          });

          syncCacheRef.current.adminHash = remoteHash;

          if (remoteHash !== lastLoadedCoreHashRef.current) {
            lastLoadedCoreHashRef.current = remoteHash;
            setConfig(mergedConfig);
            if (mergedMembers.length > 0) {
              setMembers(mergedMembers);
            }
            if (mergedPeriods.length > 0) {
              setPeriods(mergedPeriods);
              setActivePeriodId(mergedActiveId);
            }
            if (remote.invitation) {
              setInvitationData(mergedInvitation);
            }
          }
        } else {
          hasRemoteAdminDocRef.current = false;
        }
        setAdminStateReady(true);
      },
      (err) => handleFirestoreException(err)
    );

    return () => {
      unsubAccess();
      unsubState();
    };
  }, [accessState.status, accessState.role]);

  // Sync admin edits + allowlist updates to Firestore with canonical diffing & 1.5s debounce
  useEffect(() => {
    if (
      !user ||
      accessState.status !== 'approved' ||
      accessState.role !== 'admin' ||
      !adminStateReady ||
      !allowedUsersReady ||
      syncPausedByQuotaRef.current
    ) {
      return;
    }

    const snapshot = {
      config,
      members,
      periods,
      activePeriodId,
      invitation: invitationData,
    };
    const coreHash = computeCanonicalAdminHash(snapshot);

    const allowHash = stableStringify(
      allowedUsers
        .filter((a) => a.role !== 'admin' && a.aktif)
        .map((a) => ({
          u: a.uid,
          n: a.username,
          w: a.whatsapp,
          m: a.memberId,
        }))
        .sort((a, b) => a.u.localeCompare(b.u))
    );

    // On initial load when remote state already exists, record baseline hashes without triggering a write storm
    if (hasRemoteAdminDocRef.current && lastSeenAllowedHashRef.current === '') {
      lastSeenAllowedHashRef.current = allowHash;
      lastSyncedSettledKasKeyRef.current = settledKasPeriodIdsKey;
      populateSyncHashCache(snapshot, allowedUsers, syncCacheRef.current, new Date());
      if (manualSyncTrigger === 0) {
        return;
      }
    }

    const coreChanged = coreHash !== lastLoadedCoreHashRef.current;
    const allowChanged =
      lastSeenAllowedHashRef.current !== '' &&
      allowHash !== lastSeenAllowedHashRef.current;
    const settledKasChanged =
      lastSyncedSettledKasKeyRef.current !== '' &&
      settledKasPeriodIdsKey !== lastSyncedSettledKasKeyRef.current;
    const needsInitialSeed = !hasRemoteAdminDocRef.current;

    if (
      !needsInitialSeed &&
      !coreChanged &&
      !allowChanged &&
      !settledKasChanged &&
      manualSyncTrigger === 0
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void syncArisanDataToFirestore(
        user,
        snapshot,
        allowedUsers,
        syncCacheRef.current,
        new Date()
      )
        .then(() => {
          hasRemoteAdminDocRef.current = true;
          lastLoadedCoreHashRef.current = coreHash;
          lastSeenAllowedHashRef.current = allowHash;
          lastSyncedSettledKasKeyRef.current = settledKasPeriodIdsKey;
          setQuotaExceededBanner(false);
        })
        .catch((err) => {
          handleFirestoreException(err);
        });
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    user,
    accessState.status,
    accessState.role,
    adminStateReady,
    allowedUsersReady,
    config,
    members,
    periods,
    activePeriodId,
    invitationData,
    allowedUsers,
    settledKasPeriodIdsKey,
    manualSyncTrigger,
  ]);

  // Subscribe to Member-only read collections when approved as non-admin member
  useEffect(() => {
    if (
      !user?.uid ||
      accessState.status !== 'approved' ||
      accessState.role !== 'member'
    ) {
      setPublicDirectory(null);
      setPersonalLedger(null);
      return;
    }

    const unsubDir = subscribePublicDirectory(
      (dir) => setPublicDirectory(dir),
      (err) => handleFirestoreException(err)
    );
    const unsubPersonal = subscribeMyPersonalLedger(
      user.uid,
      (ledger) => setPersonalLedger(ledger),
      (err) => handleFirestoreException(err)
    );

    return () => {
      unsubDir();
      unsubPersonal();
    };
  }, [user?.uid, accessState.status, accessState.role]);

  // Subscribe to kas_expenses for all approved users (Admin & Member read transparency)
  useEffect(() => {
    if (!authReady || !user?.uid || accessState.status !== 'approved') {
      setKasExpenses([]);
      return;
    }

    const unsubKas = subscribeKasExpenses(
      (items) => setKasExpenses(items),
      (err) => handleFirestoreException(err)
    );

    return () => {
      unsubKas();
    };
  }, [authReady, user?.uid, accessState.status]);

  // Record one login audit log per authenticated session once accessState is approved
  useEffect(() => {
    if (
      !authReady ||
      !user?.uid ||
      accessState.status !== 'approved' ||
      !accessState.role ||
      accessState.allowedRecord?.uid !== user.uid ||
      syncPausedByQuotaRef.current
    ) {
      return;
    }
    if (hasSessionLoginLogged(user.uid)) {
      return;
    }
    markSessionLoginLogged(user.uid);
    const actorRole = accessState.role;
    const actorName =
      accessState.allowedRecord.displayName ||
      authEmailToUsername(user.email) ||
      'Pengguna';
    void safeRecordActivityLog(
      user,
      {
        action: 'login',
        targetType: 'auth',
        summary: `Login ke aplikasi sebagai ${actorRole === 'admin' ? 'Admin' : 'Anggota'}`,
        actorName,
        actorRole,
      },
      () => {
        syncPausedByQuotaRef.current = true;
        setQuotaExceededBanner(true);
      }
    );
  }, [
    authReady,
    user,
    accessState.status,
    accessState.role,
    accessState.allowedRecord,
  ]);

  // Subscribe to activity_logs only when Admin views the Admin Akses tab (quota-efficient)
  useEffect(() => {
    if (
      !authReady ||
      !user?.uid ||
      accessState.status !== 'approved' ||
      accessState.role !== 'admin' ||
      activeTab !== 'admin'
    ) {
      setActivityLogs([]);
      return;
    }

    const unsubLogs = subscribeActivityLogs(
      (items) => setActivityLogs(items),
      (err) => handleFirestoreException(err)
    );

    return () => {
      unsubLogs();
    };
  }, [authReady, user?.uid, accessState.status, accessState.role, activeTab]);

  // Guard admin tab if role changes
  useEffect(() => {
    if (activeTab === 'admin' && accessState.role !== 'admin') {
      setActiveTab('ledger');
    }
  }, [activeTab, accessState.role]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const activePeriod = useMemo(
    () => periods.find((p) => p.id === activePeriodId) || periods[periods.length - 1],
    [periods, activePeriodId]
  );

  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m.nama])),
    [members]
  );

  const activeHostName = memberMap[activePeriod.tuanRumahId] || 'Tuan Rumah';

  const activeRows = useMemo(
    () => computePeriodRows(activePeriod, periods, members, config, now),
    [activePeriod, periods, members, config, now]
  );

  const allRowsByPeriod = useMemo(() => {
    const map: Record<string, ComputedLedgerRow[]> = {};
    for (const p of periods) {
      map[p.id] = computePeriodRows(p, periods, members, config, now);
    }
    return map;
  }, [periods, members, config, now]);

  const cumulativeKas = useMemo(() => {
    return settledKasPeriods.reduce((total, p) => {
      const pRows = allRowsByPeriod[p.id] || [];
      return total + computePeriodSettlement(pRows, config).totalKasMasukPeriode;
    }, 0);
  }, [settledKasPeriods, allRowsByPeriod, config]);

  const monthlyKasList = useMemo<MonthlyKasSummary[]>(() => {
    return settledKasPeriods.map((p) => {
      const pRows = allRowsByPeriod[p.id] || [];
      const pSettlement = computePeriodSettlement(pRows, config);
      return {
        periodId: p.id,
        periodeKe: p.periodeKe,
        bulanLabel: p.bulanLabel,
        tuanRumahNama: memberMap[p.tuanRumahId] || 'Tuan Rumah',
        kasAnggotaPaid: pSettlement.kasAnggotaPaid,
        kasTuanRumah: pSettlement.kasTuanRumah,
        totalKasMasuk: pSettlement.totalKasMasukPeriode,
      };
    });
  }, [settledKasPeriods, allRowsByPeriod, config, memberMap]);

  const totalKasKeluar = useMemo(
    () => kasExpenses.reduce((sum, item) => sum + item.nominal, 0),
    [kasExpenses]
  );
  const sisaSaldoKas = cumulativeKas - totalKasKeluar;

  const { pairs, balances } = useMemo(
    () => computeMulangNaroPairs(periods, members, config),
    [periods, members, config]
  );

  const settlement = useMemo(
    () => computePeriodSettlement(activeRows, config),
    [activeRows, config]
  );

  // Period KPI totals
  const paidCount = activeRows.filter((r) => r.paid).length;

  const logAdminAction = (
    action: Exclude<ActivityLogAction, 'login'>,
    targetType: string,
    summary: string
  ) => {
    if (
      !user ||
      accessState.status !== 'approved' ||
      accessState.role !== 'admin' ||
      syncPausedByQuotaRef.current
    ) {
      return;
    }
    const actorName =
      accessState.allowedRecord?.displayName ||
      authEmailToUsername(user.email) ||
      'Admin';
    void safeRecordActivityLog(
      user,
      {
        action,
        targetType,
        summary,
        actorName,
        actorRole: 'admin',
      },
      () => {
        syncPausedByQuotaRef.current = true;
        setQuotaExceededBanner(true);
      }
    );
  };

  // Auth handlers
  const handleUsernameLogin = async (username: string, password: string) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const signedUser = await signInWithUsernamePassword(username, password);
      clearSessionLoginLogged(signedUser.uid);
      setUser(signedUser);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      throw err;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRegisterAccount = async (payload: {
    username: string;
    password: string;
    memberName: string;
    whatsapp: string;
    note: string;
  }) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      return await registerPendingAccount(payload);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      throw err;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleClaimFirstAdmin = async (payload: {
    displayName: string;
    whatsapp?: string;
  }) => {
    if (!user) return;
    clearSessionLoginLogged(user.uid);
    await claimFirstAdminAccount(user, payload);
    showToast('Akun Anda berhasil ditetapkan sebagai Admin Utama!');
  };

  const handleLogout = async () => {
    clearSessionLoginLogged(user?.uid);
    await logout();
    setUser(null);
    setAuthError(null);
    setActiveTab('ledger');
    showToast('Sesi akun telah ditutup.');
  };

  // Ledger mutations
  const handleTogglePaid = (memberId: string) => {
    const currentEntry = activePeriod.entries[memberId] ?? { paid: false };
    const nextPaid = !currentEntry.paid;
    const memberLabel = memberMap[memberId] || 'Anggota';

    setPeriods((prev) =>
      prev.map((p) => {
        if (p.id !== activePeriod.id) return p;
        const current = p.entries[memberId] ?? { paid: false };
        const toggledPaid = !current.paid;
        return {
          ...p,
          entries: {
            ...p.entries,
            [memberId]: {
              ...current,
              paid: toggledPaid,
              paidAt: toggledPaid ? new Date().toISOString() : undefined,
            },
          },
        };
      })
    );

    logAdminAction(
      'edit',
      'setoran',
      `${nextPaid ? 'Menandai LUNAS' : 'Membatalkan status lunas'} setoran ${memberLabel} pada periode ${activePeriod.bulanLabel}`
    );
  };

  const handleUpdateNaroNominal = (memberId: string, newAmount: number) => {
    const memberLabel = memberMap[memberId] || 'Anggota';
    setPeriods((prev) =>
      prev.map((p) => {
        if (p.id !== activePeriod.id) return p;
        const current = p.entries[memberId] ?? { paid: false };
        return {
          ...p,
          entries: {
            ...p.entries,
            [memberId]: {
              ...current,
              naroNominal: newAmount,
            },
          },
        };
      })
    );
    logAdminAction(
      'edit',
      'setoran',
      `Mengubah nominal Naro ${memberLabel} menjadi ${formatRupiah(newAmount)} (${activePeriod.bulanLabel})`
    );
    showToast(`Nominal Naro diperbarui ke ${formatRupiah(newAmount)}`);
  };

  const handleToggleKasEnabled = (memberId: string) => {
    const currentEntry = activePeriod.entries[memberId] ?? { paid: false };
    const nextEnabled = currentEntry.kasEnabled === false;
    const memberLabel = memberMap[memberId] || 'Anggota';

    setPeriods((prev) =>
      prev.map((p) => {
        if (p.id !== activePeriod.id) return p;
        const current = p.entries[memberId] ?? { paid: false };
        const toggledEnabled = current.kasEnabled === false;
        return {
          ...p,
          entries: {
            ...p.entries,
            [memberId]: {
              ...current,
              kasEnabled: toggledEnabled,
            },
          },
        };
      })
    );

    logAdminAction(
      'edit',
      'setoran',
      `${nextEnabled ? 'Mengaktifkan' : 'Menonaktifkan'} nominal kas ${memberLabel} (${activePeriod.bulanLabel})`
    );
    showToast(
      nextEnabled
        ? `Kas ${memberLabel} diaktifkan (${formatRupiah(config.kasAnggota)}).`
        : `Kas ${memberLabel} dinonaktifkan (tidak masuk ke jumlah uang kas).`
    );
  };

  const handleMarkWaSent = (memberId: string) => {
    setPeriods((prev) =>
      prev.map((p) => {
        if (p.id !== activePeriod.id) return p;
        const current = p.entries[memberId] ?? { paid: false };
        return {
          ...p,
          entries: {
            ...p.entries,
            [memberId]: {
              ...current,
              waLastSentAt: new Date().toISOString(),
            },
          },
        };
      })
    );
  };

  const handleChangeHost = (newHostId: string) => {
    const newHostLabel = memberMap[newHostId] || 'Anggota';
    setPeriods((prev) =>
      prev.map((p) => (p.id === activePeriod.id ? { ...p, tuanRumahId: newHostId } : p))
    );
    logAdminAction(
      'edit',
      'periode',
      `Mengubah Tuan Rumah periode ${activePeriod.bulanLabel} menjadi ${newHostLabel}`
    );
    showToast(
      `Tuan Rumah diubah ke ${newHostLabel}. Namanya otomatis dikeluarkan dari daftar setoran.`
    );
  };

  const handleChangeDueDate = (newDue: string) => {
    setPeriods((prev) =>
      prev.map((p) =>
        p.id === activePeriod.id
          ? {
              ...p,
              jatuhTempo: newDue,
            }
          : p
      )
    );
    logAdminAction(
      'edit',
      'periode',
      `Mengubah batas jatuh tempo periode ${activePeriod.bulanLabel} ke ${formatDateTimeID(newDue)}`
    );
  };

  // Members CRUD handlers
  const handleCreateMember = (payload: {
    nama: string;
    whatsapp: string;
    urutan: number;
    aktif: boolean;
  }) => {
    const newId = `m_${Date.now()}`;
    const newMember: Member = {
      id: newId,
      nama: payload.nama,
      whatsapp: payload.whatsapp,
      urutan: payload.urutan,
      aktif: payload.aktif,
    };
    setMembers((prev) => [...prev, newMember].sort((a, b) => a.urutan - b.urutan));
    logAdminAction(
      'create',
      'anggota',
      `Menambah anggota baru "${payload.nama}" (+${payload.whatsapp})`
    );
    showToast(`Anggota "${payload.nama}" berhasil ditambahkan.`);
  };

  const handleUpdateMember = (
    memberId: string,
    payload: {
      nama: string;
      whatsapp: string;
      urutan: number;
      aktif: boolean;
    }
  ) => {
    setMembers((prev) =>
      prev
        .map((m) =>
          m.id === memberId
            ? {
                ...m,
                nama: payload.nama,
                whatsapp: payload.whatsapp,
                urutan: payload.urutan,
                aktif: payload.aktif,
              }
            : m
        )
        .sort((a, b) => a.urutan - b.urutan)
    );
    logAdminAction(
      'edit',
      'anggota',
      `Mengedit data anggota "${payload.nama}" (+${payload.whatsapp})`
    );
    showToast(`Data anggota "${payload.nama}" berhasil diperbarui.`);
  };

  const handleToggleActiveMember = (memberId: string) => {
    const target = members.find((m) => m.id === memberId);
    if (!target) return;
    const nextAktif = !target.aktif;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, aktif: nextAktif } : m))
    );
    logAdminAction(
      'edit',
      'anggota',
      `Mengubah status anggota "${target.nama}" menjadi ${nextAktif ? 'Aktif' : 'Nonaktif'}`
    );
    showToast(
      `${target.nama} sekarang berstatus ${nextAktif ? 'Aktif' : 'Nonaktif'}.`
    );
  };

  const handleDeleteMember = (memberId: string) => {
    const target = members.find((m) => m.id === memberId);
    if (!target) return;
    setConfirmDialog({
      open: true,
      title: `Hapus ${target.nama} Secara Permanen?`,
      description:
        'Anggota akan dihapus dari daftar arisan dan tidak lagi muncul pada pencatatan atau pengingat WhatsApp.',
      details: [
        `Nama: ${target.nama}`,
        `No. WhatsApp: +${target.whatsapp}`,
        'Tips: Gunakan tombol Nonaktifkan jika ingin menyimpan riwayat anggota tanpa menghapus.',
      ],
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      onConfirm: () => {
        setMembers((prev) => prev.filter((m) => m.id !== memberId));
        setConfirmDialog(null);
        logAdminAction(
          'delete',
          'anggota',
          `Menghapus permanen anggota "${target.nama}" (+${target.whatsapp})`
        );
        showToast(`${target.nama} telah dihapus dari daftar anggota.`);
      },
    });
  };

  // Create New Period
  const handleCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    const nextKe = Math.max(...periods.map((p) => p.periodeKe)) + 1;
    const newId = `p_${Date.now()}`;
    const created: ArisanPeriod = {
      id: newId,
      periodeKe: nextKe,
      bulanLabel: newPeriodMonth.trim() || `Periode ${nextKe}`,
      tuanRumahId: newPeriodHostId,
      jatuhTempo: newPeriodDue,
      entries: {},
    };
    setPeriods((prev) => [...prev, created].sort((a, b) => a.periodeKe - b.periodeKe));
    setActivePeriodId(newId);
    const hostLabel = memberMap[newPeriodHostId] || 'Tuan Rumah';
    const shortHost = hostLabel.replace(/^(Ibu|Bapak|Sdr\.?|Sdri\.?)\s+/i, '').trim();
    setInvitationData((prev) => ({
      ...prev,
      nomorUrut: prev.nomorUrut + 1,
      kodeRomawi: toRomanNumeral(nextKe),
      namaTuanRumah: hostLabel,
      tempat: `Rumah ${hostLabel}`,
      acara: `Tarikan ke-${nextKe} (${shortHost || hostLabel})`,
    }));
    setShowNewPeriodModal(false);
    logAdminAction(
      'create',
      'periode',
      `Membuat periode baru Bulan ke-${nextKe} (${created.bulanLabel}) · Tuan Rumah: ${hostLabel}`
    );
    showToast(`Periode ${created.bulanLabel} berhasil dibuat & nomor surat otomatis diperbarui.`);
  };

  const handleUpdatePeriod = (
    periodId: string,
    payload: {
      periodeKe: number;
      bulanLabel: string;
      tuanRumahId: string;
      jatuhTempo: string;
    }
  ) => {
    setPeriods((prev) =>
      prev
        .map((p) =>
          p.id === periodId
            ? {
                ...p,
                periodeKe: payload.periodeKe,
                bulanLabel: payload.bulanLabel,
                tuanRumahId: payload.tuanRumahId,
                jatuhTempo: payload.jatuhTempo,
              }
            : p
        )
        .sort((a, b) => a.periodeKe - b.periodeKe)
    );
    logAdminAction(
      'edit',
      'periode',
      `Mengedit periode Bulan ke-${payload.periodeKe} (${payload.bulanLabel})`
    );
    showToast(`Periode "${payload.bulanLabel}" berhasil diperbarui.`);
  };

  const handleDeletePeriod = (periodId: string) => {
    if (periods.length <= 1) return;
    const target = periods.find((p) => p.id === periodId);
    if (!target) return;
    const targetRows = allRowsByPeriod[periodId] || [];
    const targetPaid = targetRows.filter((r) => r.paid).length;
    const targetHost = memberMap[target.tuanRumahId] || 'Tuan Rumah';

    setConfirmDialog({
      open: true,
      title: `Hapus Periode ${target.bulanLabel}?`,
      description:
        'Seluruh catatan setoran dan status pembayaran pada periode ini akan dihapus permanen.',
      details: [
        `Periode: Bulan ke-${target.periodeKe} — ${target.bulanLabel}`,
        `Tuan Rumah: ${targetHost}`,
        `Catatan pembayaran: ${targetPaid}/${targetRows.length} penyetor lunas`,
      ],
      confirmLabel: 'Hapus Periode',
      variant: 'danger',
      onConfirm: () => {
        const remaining = periods.filter((p) => p.id !== periodId);
        setPeriods(remaining);
        if (activePeriodId === periodId && remaining.length > 0) {
          setActivePeriodId(remaining[remaining.length - 1].id);
        }
        setConfirmDialog(null);
        logAdminAction(
          'delete',
          'periode',
          `Menghapus periode Bulan ke-${target.periodeKe} (${target.bulanLabel})`
        );
        showToast(`Periode "${target.bulanLabel}" telah dihapus.`);
      },
    });
  };

  const handleResetDemo = () => {
    if (!isAdmin) return;
    setConfirmDialog({
      open: true,
      title: 'Kembalikan Data Awal Contoh?',
      description:
        'Semua perubahan lokal pada anggota, nominal, dan status pembayaran akan dikembalikan ke contoh awal.',
      confirmLabel: 'Reset Data Contoh',
      variant: 'danger',
      onConfirm: () => {
        if (!isAdmin) return;
        localStorage.removeItem(STORAGE_KEY);
        setConfig(INITIAL_CONFIG);
        setMembers(INITIAL_MEMBERS);
        setPeriods(INITIAL_PERIODS);
        setActivePeriodId(INITIAL_PERIODS[INITIAL_PERIODS.length - 1].id);
        setConfirmDialog(null);
        setShowConfigModal(false);
        logAdminAction(
          'edit',
          'pengaturan',
          'Mengembalikan data ke pengaturan contoh awal'
        );
        showToast('Data dikembalikan ke pengaturan contoh awal.');
      },
    });
  };

  const handleRequestResetArisan = () => {
    if (!isAdmin) return;

    const firstHost = members.find((m) => m.aktif) || members[0];
    const hostLabel = firstHost?.nama || 'Tuan Rumah';
    const shortHost = hostLabel.replace(/^(Ibu|Bapak|Sdr\.?|Sdri\.?)\s+/i, '').trim();

    setConfirmDialog({
      open: true,
      title: 'Reset & Ulang Arisan dari Awal?',
      description:
        'Seluruh riwayat periode bulanan, status setoran lunas, uang kas masuk, dan catatan utang-piutang Mulang-Naro akan dihapus lalu arisan dimulai ulang dari Bulan ke-1.',
      details: [
        `${periods.length} periode arisan beserta seluruh catatan pembayaran akan dihapus`,
        `Saldo kas tercatat (${formatRupiah(sisaSaldoKas)}) dan ${kasExpenses.length} catatan pengeluaran kas akan dihapus`,
        `Daftar ${members.length} anggota & aturan tarif tetap dipertahankan`,
        'Perubahan ini hanya dapat dilakukan oleh Admin dan langsung tersinkron ke semua anggota.',
      ],
      confirmLabel: 'Ya, Reset & Ulang Arisan',
      cancelLabel: 'Batal',
      variant: 'danger',
      onConfirm: async () => {
        if (!isAdmin) return;

        const nowDate = new Date();
        const rawMonth = new Intl.DateTimeFormat('id-ID', {
          month: 'long',
          year: 'numeric',
        }).format(nowDate);
        const bulanLabel = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
        const endOfMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0);
        const pad = (n: number) => String(n).padStart(2, '0');
        const jatuhTempo = `${endOfMonth.getFullYear()}-${pad(endOfMonth.getMonth() + 1)}-${pad(endOfMonth.getDate())}T23:59`;

        const freshId = `p_reset_${Date.now()}`;
        const freshPeriod: ArisanPeriod = {
          id: freshId,
          periodeKe: 1,
          bulanLabel,
          tuanRumahId: firstHost?.id || '',
          jatuhTempo,
          entries: {},
        };

        await clearAllKasExpenses().catch(() => undefined);
        localStorage.removeItem(STORAGE_KEY);
        setPeriods([freshPeriod]);
        setActivePeriodId(freshId);
        setSyncState({
          spreadsheetId: null,
          spreadsheetTitle: null,
          spreadsheetUrl: null,
          sheetTabName: null,
          lastSyncedAt: null,
        });
        setInvitationData((prev) => ({
          ...prev,
          nomorUrut: 1,
          kodeRomawi: 'I',
          tahun: nowDate.getFullYear(),
          namaTuanRumah: hostLabel,
          tempat: firstHost ? `Rumah ${hostLabel}` : 'Rumah Tuan Rumah',
          acara: `Tarikan ke-1 (${shortHost || hostLabel})`,
        }));
        setConfirmDialog(null);
        setShowConfigModal(false);
        setActiveTab('ledger');
        logAdminAction(
          'delete',
          'periode',
          `Mereset putaran arisan & menghapus ${kasExpenses.length} catatan kas (mulai ulang dari Bulan ke-1 ${bulanLabel})`
        );
        showToast(`Arisan berhasil direset dan dimulai ulang dari Bulan ke-1 (${bulanLabel}).`);
      },
    });
  };

  const openGroupNameModal = () => {
    setDraftGroupName(config.namaGrup);
    setShowGroupNameModal(true);
    setMobileNavOpen(false);
  };

  const handleSaveGroupName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftGroupName.trim();
    if (!trimmed) return;
    setConfig((prev) => ({ ...prev, namaGrup: trimmed }));
    if (syncKopSurat) {
      setInvitationData((prev) => ({
        ...prev,
        kopJudul: trimmed.toUpperCase(),
      }));
    }
    setShowGroupNameModal(false);
    logAdminAction(
      'edit',
      'pengaturan',
      `Mengubah nama grup arisan menjadi "${trimmed}"`
    );
    showToast(`Nama grup arisan diperbarui menjadi "${trimmed}".`);
  };

  const handleExportOfflineBackup = () => {
    const payload: PersistedData = {
      config,
      members,
      periods,
      activePeriodId,
      syncMeta: syncState,
      invitation: invitationData,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `kasarisan-backup-${dateSlug}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('File cadangan offline (.json) berhasil diunduh.');
  };

  const handleImportOfflineBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PersistedData>;
      if (!parsed.config || !Array.isArray(parsed.members) || !Array.isArray(parsed.periods) || parsed.periods.length === 0) {
        showToast('Format file cadangan tidak valid.');
        return;
      }
      setConfig({ ...INITIAL_CONFIG, ...parsed.config });
      setMembers(parsed.members);
      setPeriods(parsed.periods);
      setActivePeriodId(parsed.activePeriodId || parsed.periods[parsed.periods.length - 1].id);
      if (parsed.invitation) {
        setInvitationData({ ...INITIAL_INVITATION, ...parsed.invitation });
      }
      setShowConfigModal(false);
      logAdminAction(
        'edit',
        'pengaturan',
        `Memulihkan cadangan JSON (${parsed.members.length} anggota, ${parsed.periods.length} periode)`
      );
      showToast('Data arisan offline berhasil dipulihkan.');
    } catch {
      showToast('Gagal membaca file cadangan JSON.');
    }
  };

  // Auto-register / link member in Menu Anggota when admin approves a user or creates a member account
  const upsertMemberFromAccount = (payload: {
    username: string;
    displayName: string;
    whatsapp: string;
    preferredId?: string;
  }): string => {
    const normUsername = normalizeUsername(payload.username);
    const normWa = normalizeWhatsappNumber(payload.whatsapp);
    const cleanName = payload.displayName.trim() || normUsername;

    const existing = members.find(
      (m) =>
        (m.username && normalizeUsername(m.username) === normUsername) ||
        (normWa.length >= 9 && normalizeWhatsappNumber(m.whatsapp) === normWa)
    );

    if (existing) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === existing.id
            ? {
                ...m,
                nama: cleanName || m.nama,
                whatsapp: normWa || m.whatsapp,
                username: normUsername,
                aktif: true,
              }
            : m
        )
      );
      return existing.id;
    }

    const maxUrutan = members.reduce((max, m) => Math.max(max, m.urutan), 0);
    const newId = payload.preferredId || `m_${Date.now()}`;
    const newMember: Member = {
      id: newId,
      nama: cleanName,
      whatsapp: normWa,
      username: normUsername,
      urutan: maxUrutan + 1,
      aktif: true,
    };
    setMembers((prev) => [...prev, newMember].sort((a, b) => a.urutan - b.urutan));
    return newId;
  };

  const resolveCandidateMemberId = (
    username: string,
    whatsapp: string,
    preferredId: string
  ): string => {
    const normUsername = normalizeUsername(username);
    const normWa = normalizeWhatsappNumber(whatsapp);
    const existing = members.find(
      (m) =>
        (m.username && normalizeUsername(m.username) === normUsername) ||
        (normWa.length >= 9 && normalizeWhatsappNumber(m.whatsapp) === normWa)
    );
    return existing ? existing.id : preferredId;
  };

  const handleApproveAccessRequest = async (
    req: AccessRequestRecord,
    role: AccessRole
  ) => {
    if (!user) return;
    const preferredId = `m_${req.uid.slice(0, 12)}`;
    const candidateMemberId = resolveCandidateMemberId(
      req.username,
      req.whatsapp,
      preferredId
    );
    try {
      await resolveAccessRequest(
        user,
        req,
        'approved',
        role,
        `Disetujui sebagai ${role === 'admin' ? 'Admin' : 'Anggota'}`,
        candidateMemberId,
        accessState.primaryAdminUid
      );
    } catch (err) {
      if (isQuotaExceededError(err)) {
        syncPausedByQuotaRef.current = true;
        setQuotaExceededBanner(true);
      }
      throw new Error(
        formatFirestoreUserError(err, 'Gagal menyetujui pendaftaran akun.')
      );
    }
    upsertMemberFromAccount({
      username: req.username,
      displayName: req.memberName,
      whatsapp: req.whatsapp,
      preferredId: candidateMemberId,
    });
    showToast(
      `${req.memberName || `@${req.username}`} disetujui & otomatis tersimpan di Menu Anggota.`
    );
  };

  const handleRejectAccessRequest = async (req: AccessRequestRecord) => {
    if (!user) return;
    try {
      await resolveAccessRequest(
        user,
        req,
        'rejected',
        'member',
        req.note,
        '',
        accessState.primaryAdminUid
      );
    } catch (err) {
      if (isQuotaExceededError(err)) {
        syncPausedByQuotaRef.current = true;
        setQuotaExceededBanner(true);
      }
      throw new Error(
        formatFirestoreUserError(err, 'Gagal menolak pendaftaran akun.')
      );
    }
    showToast(`Pendaftaran @${req.username} ditolak.`);
  };

  const handleCreateUserAccountAsAdmin = async (payload: {
    username: string;
    password: string;
    displayName: string;
    whatsapp: string;
    role: AccessRole;
    note: string;
  }) => {
    if (!user) return;
    let created: { uid: string; username: string };
    try {
      created = await createMemberAuthAccountAsAdmin(payload.username, payload.password);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }

    const preferredId = `m_${created.uid.slice(0, 12)}`;
    const candidateMemberId = resolveCandidateMemberId(
      created.username,
      payload.whatsapp,
      preferredId
    );

    try {
      await addOrUpdateAllowedUser(user, {
        uid: created.uid,
        username: created.username,
        displayName: payload.displayName,
        whatsapp: payload.whatsapp,
        memberId: candidateMemberId,
        role: payload.role,
        aktif: true,
        note: payload.note,
        primaryAdminUid: accessState.primaryAdminUid,
      });
    } catch (err) {
      if (isQuotaExceededError(err)) {
        syncPausedByQuotaRef.current = true;
        setQuotaExceededBanner(true);
      }
      throw new Error(
        formatFirestoreUserError(err, 'Gagal menyimpan akun pengguna ke daftar akses.')
      );
    }

    upsertMemberFromAccount({
      username: created.username,
      displayName: payload.displayName,
      whatsapp: payload.whatsapp,
      preferredId: candidateMemberId,
    });

    showToast(
      `Akun "@${created.username}" berhasil dibuat & langsung aktif di Menu Anggota.`
    );
  };

  const isAdmin = accessState.status === 'approved' && accessState.role === 'admin';
  const isMemberOnly = accessState.status === 'approved' && accessState.role === 'member';
  const pendingAccessRequestsCount = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending').length,
    [accessRequests]
  );

  if (firestoreError) {
    throw firestoreError;
  }

  const adminNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'ledger', label: 'Pencatatan Bulanan', icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'kas', label: 'Uang Kas', icon: <Wallet className="h-4 w-4" /> },
    { id: 'members', label: 'Anggota', icon: <Users className="h-4 w-4" /> },
    { id: 'matrix', label: 'Mulang-Naro', icon: <ArrowRightLeft className="h-4 w-4" /> },
    { id: 'whatsapp', label: 'Pengingat WhatsApp', icon: <MessageCircle className="h-4 w-4" /> },
    { id: 'invitation', label: 'Surat Undangan', icon: <Mail className="h-4 w-4" /> },
    { id: 'report', label: 'Rekap PDF & JPG', icon: <FileText className="h-4 w-4" /> },
    {
      id: 'admin',
      label: 'Admin Akses',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: pendingAccessRequestsCount > 0 ? pendingAccessRequestsCount : undefined,
    },
  ];

  const memberNavItems: Array<{
    id: MemberPortalTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'kas', label: 'Uang Kas', icon: <Wallet className="h-4 w-4" /> },
    { id: 'members', label: 'Daftar Anggota', icon: <Users className="h-4 w-4" /> },
    { id: 'mulang_naro', label: 'Mulang-Naro Saya', icon: <ArrowRightLeft className="h-4 w-4" /> },
    { id: 'hosts', label: 'Info Tuan Rumah', icon: <Home className="h-4 w-4" /> },
  ];

  // Countdown text
  const dueDiffMs = new Date(activePeriod.jatuhTempo).getTime() - now.getTime();
  const countdownText =
    dueDiffMs <= 0
      ? 'Melewati Batas'
      : dueDiffMs < 86400000
        ? `${Math.ceil(dueDiffMs / 3600000)} jam tersisa`
        : `${Math.floor(dueDiffMs / 86400000)} hari ${Math.floor((dueDiffMs % 86400000) / 3600000)} jam lagi`;

  // Login Wall Gate: block unauthenticated or unapproved accounts
  if (!authReady || !user || accessState.status !== 'approved') {
    return (
      <LoginWall
        authReady={authReady}
        user={user}
        accessState={accessState}
        isSigningIn={isLoggingIn}
        authError={authError}
        onClearAuthError={() => setAuthError(null)}
        onLogin={handleUsernameLogin}
        onRegister={handleRegisterAccount}
        onClaimFirstAdmin={handleClaimFirstAdmin}
        onSignOut={handleLogout}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            KasArisan
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {isMemberOnly ? (
            memberNavItems.map((item) => {
              const active = memberTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMemberTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-50 text-emerald-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className={active ? 'text-emerald-700' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="flex-1 truncate text-left">{item.label}</span>
                </button>
              );
            })
          ) : (
            <>
              {adminNavItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className={active ? 'text-emerald-700' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    <span className="flex-1 truncate text-left">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="my-2 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={openGroupNameModal}
                  className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
                >
                  <Edit3 className="h-4 w-4 text-slate-400" />
                  <span className="truncate">Edit Nama Grup</span>
                </button>
              </div>
            </>
          )}
        </nav>

        {/* Bottom Arisan Policy Summary & Signed-In Session */}
        <div className="border-t border-slate-200 p-4 space-y-4">
          {!isMemberOnly && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Aturan Tarif Aktif</span>
                <button
                  type="button"
                  onClick={() => setShowConfigModal(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span>Ubah</span>
                </button>
              </div>
              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Kas Anggota</dt>
                  <dd className="font-mono font-semibold text-slate-800 tabular-nums">
                    {formatRupiah(config.kasAnggota)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Kas Tuan Rumah</dt>
                  <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatRupiah(config.kasTuanRumah)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Admin Tuan Rumah</dt>
                  <dd className="font-mono font-semibold text-slate-800 tabular-nums">
                    {formatRupiah(config.biayaAdminTuanRumah)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500">Naro Dasar</dt>
                  <dd className="font-mono font-semibold text-slate-800 tabular-nums">
                    {formatRupiah(config.setoranDasarNaro)}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className={isMemberOnly ? '' : 'border-t border-slate-100 pt-3'}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-800">
                  {accessState.allowedRecord?.displayName ||
                    authEmailToUsername(user.email) ||
                    'Pengguna'}
                </div>
                <div className="truncate font-mono text-[11px] text-slate-500">
                  @{authEmailToUsername(user.email)}
                </div>
                <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  {isAdmin ? 'Admin' : 'Anggota'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar akun"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3 w-3" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, primary action on right */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            {isMemberOnly ? (
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="truncate font-semibold text-slate-900">
                  {publicDirectory?.namaGrup || config.namaGrup}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="truncate text-slate-600">Portal Anggota</span>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="truncate font-semibold text-slate-900">{config.namaGrup}</span>
                <button
                  type="button"
                  onClick={openGroupNameModal}
                  title="Edit nama grup arisan"
                  aria-label="Edit nama grup arisan"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-emerald-700"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="truncate text-slate-600">
                  Bulan ke-{activePeriod.periodeKe} · {activePeriod.bulanLabel}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <PWAInstallButton />
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-8">
          <OfflineIndicator />
          {quotaExceededBanner && (
            <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-950 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <div className="font-bold">
                    Kuota Harian Gratis Firestore Tercapai — Mode Simpan Lokal Aktif
                  </div>
                  <p className="mt-0.5 leading-relaxed text-amber-900">
                    Batas tulis harian gratis database sementara tercapai (otomatis reset tengah malam waktu Pasifik / ~15:00 WIB). Seluruh perubahan tetap tersimpan aman di perangkat ini dan sinkronisasi otomatis dijeda sementara.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={FIRESTORE_QUOTA_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 font-semibold text-amber-900 hover:bg-amber-100/60"
                >
                  <span>Cek Kuota</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      syncPausedByQuotaRef.current = false;
                      setQuotaExceededBanner(false);
                      setManualSyncTrigger((n) => n + 1);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-700 px-3 font-semibold text-white hover:bg-amber-800"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Coba Sinkronkan</span>
                  </button>
                )}
              </div>
            </div>
          )}
          {isMemberOnly ? (
            <MemberPortalPanel
              activeTab={memberTab}
              username={authEmailToUsername(user.email)}
              directory={publicDirectory}
              personalLedger={personalLedger}
              kasExpenses={kasExpenses}
            />
          ) : (
            <>
              {activeTab === 'ledger' && (
            <div className="space-y-6">
              {/* Period Controls & Settlement Policy Banner */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Periode Arisan
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={activePeriod.id}
                          onChange={(e) => setActivePeriodId(e.target.value)}
                          className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                        >
                          {periods.map((p) => (
                            <option key={p.id} value={p.id}>
                              Bulan {p.periodeKe} — {p.bulanLabel}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setShowNewPeriodModal(true)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Periode Baru</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Tuan Rumah (Otomatis Keluar dari Daftar Setoran)
                      </label>
                      <select
                        value={activePeriod.tuanRumahId}
                        onChange={(e) => handleChangeHost(e.target.value)}
                        className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nama}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Batas Jatuh Tempo
                      </label>
                      <input
                        type="datetime-local"
                        value={activePeriod.jatuhTempo}
                        onChange={(e) => handleChangeDueDate(e.target.value)}
                        className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-medium text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3 xl:border-t-0 xl:pt-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('report')}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Ekspor PDF / JPG</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleRequestResetArisan}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Arisan</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Host Exclusion & Kas/Admin Deduction Notice */}
                <div className="mt-4 flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>
                      Tuan Rumah (<strong>{activeHostName}</strong>) otomatis tidak masuk daftar setoran. Kas Anggota ({formatRupiah(config.kasAnggota)}), Kas Tuan Rumah ({formatRupiah(config.kasTuanRumah)}), dan Biaya Admin ({formatRupiah(config.biayaAdminTuanRumah)}) dipotong langsung dari dana setoran yang terkumpul.
                    </span>
                  </div>
                  <span className="shrink-0 font-mono font-semibold tabular-nums">
                    {countdownText}
                  </span>
                </div>
              </div>

              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Setoran Bruto Terkumpul
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {formatRupiah(settlement.totalSetoranBrutoPaid)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Target peserta: {formatRupiah(settlement.totalSetoranBrutoTarget)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Potongan Kas &amp; Admin Host
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    -{formatRupiah(settlement.totalPotonganTuanRumah)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Kas Host {formatRupiah(settlement.kasTuanRumah)} + Admin{' '}
                    {formatRupiah(settlement.biayaAdminTuanRumah)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Dana Bersih Tuan Rumah
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(settlement.danaBersihTuanRumahPaid)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Estimasi penuh: {formatRupiah(settlement.danaBersihTuanRumahTarget)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">
                    Total Kas (Anggota + Host)
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {formatRupiah(settlement.totalKasMasukPeriode)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    {paidCount}/{activeRows.length} selesai · Sisa kas: {formatRupiah(sisaSaldoKas)}
                  </div>
                </div>
              </div>

              {/* Ledger Table */}
              <LedgerTable
                period={activePeriod}
                rows={activeRows}
                hostName={activeHostName}
                config={config}
                onTogglePaid={handleTogglePaid}
                onUpdateNaroNominal={handleUpdateNaroNominal}
                onToggleKasEnabled={handleToggleKasEnabled}
                onMarkWaSent={handleMarkWaSent}
              />
            </div>
          )}

          {activeTab === 'kas' && isAdmin && user && (
            <KasPanel
              adminUser={user}
              adminDisplayName={
                accessState.allowedRecord?.displayName ||
                authEmailToUsername(user.email) ||
                'Admin'
              }
              config={config}
              monthlyKas={monthlyKasList}
              cumulativeKasMasuk={cumulativeKas}
              expenses={kasExpenses}
              pendingPeriods={pendingKasPeriods}
              onRequestConfirm={(dialog) => setConfirmDialog(dialog)}
              onCloseConfirm={() => setConfirmDialog(null)}
              onToast={showToast}
              onQuotaExceeded={() => {
                syncPausedByQuotaRef.current = true;
                setQuotaExceededBanner(true);
              }}
            />
          )}

          {activeTab === 'members' && (
            <MembersCrudPanel
              members={members}
              balances={balances}
              onCreateMember={handleCreateMember}
              onUpdateMember={handleUpdateMember}
              onToggleActiveMember={handleToggleActiveMember}
              onDeleteMember={handleDeleteMember}
            />
          )}

          {activeTab === 'matrix' && (
            <MulangNaroMatrix
              pairs={pairs}
              balances={balances}
              onGoToMembers={() => setActiveTab('members')}
            />
          )}

          {activeTab === 'whatsapp' && (
            <WhatsAppCenter
              period={activePeriod}
              rows={activeRows}
              hostName={activeHostName}
              hostMember={members.find((m) => m.id === activePeriod.tuanRumahId)}
              config={config}
              settlement={settlement}
              onUpdateConfig={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              onMarkWaSent={handleMarkWaSent}
            />
          )}

          {activeTab === 'invitation' && (
            <InvitationLetterPanel
              data={invitationData}
              activePeriod={activePeriod}
              members={members}
              hostName={activeHostName}
              onChange={setInvitationData}
            />
          )}

          {activeTab === 'report' && (
            <ReportPreviewPanel
              config={config}
              period={activePeriod}
              periods={periods}
              allRowsByPeriod={allRowsByPeriod}
              members={members}
              rows={activeRows}
              hostName={activeHostName}
              cumulativeKas={cumulativeKas}
              onSelectPeriod={(id) => setActivePeriodId(id)}
              onCreatePeriod={() => setShowNewPeriodModal(true)}
              onUpdatePeriod={handleUpdatePeriod}
              onDeletePeriod={handleDeletePeriod}
            />
          )}

              {activeTab === 'admin' && isAdmin && user && (
                <AdminAccessPanel
                  adminUser={user}
                  primaryAdminUid={accessState.primaryAdminUid}
                  allowedUsers={allowedUsers}
                  accessRequests={accessRequests}
                  activityLogs={activityLogs}
                  onApproveAndRegisterMember={handleApproveAccessRequest}
                  onRejectAccessRequest={handleRejectAccessRequest}
                  onCreateUserAccountAsAdmin={handleCreateUserAccountAsAdmin}
                  onRequestResetArisan={handleRequestResetArisan}
                  onRequestConfirm={(dialog) => setConfirmDialog(dialog)}
                  onCloseConfirm={() => setConfirmDialog(null)}
                  onToast={showToast}
                  onQuotaExceeded={() => {
                    syncPausedByQuotaRef.current = true;
                    setQuotaExceededBanner(true);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Config / Tarif Arisan Modal */}
      {showConfigModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Pengaturan Aturan & Tarif Arisan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Grup Arisan
                </label>
                <input
                  type="text"
                  value={config.namaGrup}
                  onChange={(e) => setConfig((c) => ({ ...c, namaGrup: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal Kas Anggota (Rp)
                </label>
                <input
                  type="number"
                  value={config.kasAnggota}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, kasAnggota: Number(e.target.value) || 0 }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal Kas Tuan Rumah (Dipotong dari Dana Terkumpul)
                </label>
                <input
                  type="number"
                  value={config.kasTuanRumah}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, kasTuanRumah: Number(e.target.value) || 0 }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Biaya Admin Tuan Rumah (Dipotong dari Dana Terkumpul)
                </label>
                <input
                  type="number"
                  value={config.biayaAdminTuanRumah}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      biayaAdminTuanRumah: Number(e.target.value) || 0,
                    }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal Default Naro Baru (Rp)
                </label>
                <input
                  type="number"
                  value={config.setoranDasarNaro}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      setoranDasarNaro: Number(e.target.value) || 0,
                    }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  Cadangkan &amp; Pulihkan Data Offline (.json)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportOfflineBackup}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Simpan Cadangan</span>
                  </button>
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5 text-slate-600" />
                    <span>Pulihkan JSON</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportOfflineBackup}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              {isAdmin ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleRequestResetArisan}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Ulang Arisan</span>
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="text-xs font-semibold text-slate-500 hover:text-red-600 hover:underline"
                  >
                    Reset Data Contoh
                  </button>
                </div>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={() => {
                  setShowConfigModal(false);
                  logAdminAction(
                    'edit',
                    'pengaturan',
                    `Menyimpan pengaturan tarif arisan (${config.namaGrup}: Kas Anggota ${formatRupiah(config.kasAnggota)}, Kas Host ${formatRupiah(config.kasTuanRumah)}, Naro Default ${formatRupiah(config.setoranDasarNaro)})`
                  );
                }}
                className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Simpan Pengaturan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Period Modal */}
      {showNewPeriodModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Buka Periode Arisan Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowNewPeriodModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePeriod} className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Label Bulan / Periode
                </label>
                <input
                  type="text"
                  required
                  value={newPeriodMonth}
                  onChange={(e) => setNewPeriodMonth(e.target.value)}
                  placeholder="Desember 2026"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pilih Tuan Rumah Bulan Ini
                </label>
                <select
                  value={newPeriodHostId}
                  onChange={(e) => setNewPeriodHostId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal & Jam Jatuh Tempo
                </label>
                <input
                  type="datetime-local"
                  required
                  value={newPeriodDue}
                  onChange={(e) => setNewPeriodDue(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="mt-5 flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPeriodModal(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Buat Periode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Nama Grup Arisan Modal */}
      {showGroupNameModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Edit Nama Grup Arisan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGroupNameModal(false)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGroupName} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Grup Arisan
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={draftGroupName}
                  onChange={(e) => setDraftGroupName(e.target.value)}
                  placeholder="Contoh: Arisan Silaturahim Alumni Saradan IV"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Nama ini tampil pada judul aplikasi, pesan pengingat WhatsApp, dan rekap PDF/JPG.
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={syncKopSurat}
                  onChange={(e) => setSyncKopSurat(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>Perbarui juga judul Kop Surat Undangan secara otomatis</span>
              </label>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowGroupNameModal(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Simpan Nama Grup
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-md items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            /^(gagal|error|tidak )/i.test(toastMsg.trim())
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {/^(gagal|error|tidak )/i.test(toastMsg.trim()) ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            )}
            <span className="leading-snug">{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Tutup notifikasi"
            className={`shrink-0 rounded p-0.5 transition-colors ${
              /^(gagal|error|tidak )/i.test(toastMsg.trim())
                ? 'text-red-700 hover:bg-red-100'
                : 'text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Confirmation Dialog for Admin Actions & Member Deletion */}
      <ConfirmModal
        dialog={confirmDialog}
        isLoading={false}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KasArisanApp />
    </ErrorBoundary>
  );
}
