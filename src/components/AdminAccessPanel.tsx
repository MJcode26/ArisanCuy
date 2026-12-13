import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { ConfirmDialogState } from '../types/arisan';
import {
  AccessRequestRecord,
  AccessRole,
  AllowedUserRecord,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_USERNAME_LENGTH,
  MAX_WHATSAPP_LENGTH,
  MIN_USERNAME_LENGTH,
  deleteAccessRequest,
  isValidUsername,
  isValidWhatsappNumber,
  normalizeUsername,
  normalizeWhatsappNumber,
  patchAllowedUser,
  removeAllowedUser,
} from '../services/accessControl';

interface AdminAccessPanelProps {
  adminUser: User;
  primaryAdminUid: string | null;
  allowedUsers: AllowedUserRecord[];
  accessRequests: AccessRequestRecord[];
  onApproveAndRegisterMember: (
    req: AccessRequestRecord,
    role: AccessRole
  ) => Promise<void>;
  onRejectAccessRequest: (req: AccessRequestRecord) => Promise<void>;
  onCreateUserAccountAsAdmin: (payload: {
    username: string;
    password: string;
    displayName: string;
    whatsapp: string;
    role: AccessRole;
    note: string;
  }) => Promise<void>;
  onRequestResetArisan?: () => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onCloseConfirm: () => void;
  onToast: (msg: string) => void;
}

export const AdminAccessPanel: React.FC<AdminAccessPanelProps> = ({
  adminUser,
  primaryAdminUid,
  allowedUsers,
  accessRequests,
  onApproveAndRegisterMember,
  onRejectAccessRequest,
  onCreateUserAccountAsAdmin,
  onRequestResetArisan,
  onRequestConfirm,
  onCloseConfirm,
  onToast,
}) => {
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newRole, setNewRole] = useState<AccessRole>('member');
  const [newNote, setNewNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending'),
    [accessRequests]
  );

  const resolvedRequests = useMemo(
    () => accessRequests.filter((r) => r.status !== 'pending'),
    [accessRequests]
  );

  const activeApprovedCount = useMemo(
    () => allowedUsers.filter((item) => item.aktif).length,
    [allowedUsers]
  );

  const adminCount = useMemo(
    () => allowedUsers.filter((item) => item.aktif && item.role === 'admin').length,
    [allowedUsers]
  );

  const primaryAdminUsername = useMemo(() => {
    if (!primaryAdminUid) return '';
    return allowedUsers.find((u) => u.uid === primaryAdminUid)?.username || '';
  }, [allowedUsers, primaryAdminUid]);

  const filteredAllowed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allowedUsers;
    return allowedUsers.filter(
      (item) =>
        item.username.toLowerCase().includes(q) ||
        item.displayName.toLowerCase().includes(q) ||
        item.whatsapp.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
    );
  }, [allowedUsers, searchQuery]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normUsername = normalizeUsername(newUsername);
    if (!isValidUsername(normUsername)) {
      setFormError(
        `Username harus ${MIN_USERNAME_LENGTH}–${MAX_USERNAME_LENGTH} karakter (huruf kecil, angka, titik, underscore, atau tanda hubung).`
      );
      return;
    }
    if (newPassword.length < 6) {
      setFormError('Password minimal 6 karakter.');
      return;
    }
    const cleanName = newName.trim();
    if (cleanName.length < 2) {
      setFormError('Nama lengkap anggota wajib diisi (minimal 2 karakter).');
      return;
    }
    const cleanWa = newWhatsapp.trim() ? normalizeWhatsappNumber(newWhatsapp) : '';
    if (newWhatsapp.trim() && !isValidWhatsappNumber(newWhatsapp)) {
      setFormError('Nomor WhatsApp minimal 9 digit angka.');
      return;
    }

    const alreadyPending = pendingRequests.find(
      (req) => normalizeUsername(req.username) === normUsername
    );
    if (alreadyPending) {
      setFormError(
        `Username "@${normUsername}" sudah mendaftar dan ada di daftar Permintaan Masuk di atas. Klik "Setujui" pada permintaan tersebut.`
      );
      return;
    }

    setIsSaving(true);
    try {
      await onCreateUserAccountAsAdmin({
        username: normUsername,
        password: newPassword,
        displayName: cleanName,
        whatsapp: cleanWa,
        role: newRole,
        note: newNote,
      });
      setNewUsername('');
      setNewPassword('');
      setNewName('');
      setNewWhatsapp('');
      setNewNote('');
      setNewRole('member');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat akun pengguna.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async (req: AccessRequestRecord, role: AccessRole) => {
    setBusyId(req.uid);
    try {
      await onApproveAndRegisterMember(req, role);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyetujui pendaftaran.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: AccessRequestRecord) => {
    setBusyId(req.uid);
    try {
      await onRejectAccessRequest(req);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menolak pendaftaran.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (item: AllowedUserRecord) => {
    if (primaryAdminUid && item.uid === primaryAdminUid) return;
    setBusyId(item.id);
    try {
      await patchAllowedUser(
        adminUser,
        item.uid,
        { aktif: !item.aktif },
        primaryAdminUid
      );
      onToast(
        `@${item.username} sekarang ${!item.aktif ? 'Aktif' : 'Dinonaktifkan'}.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status akses.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRole = async (item: AllowedUserRecord) => {
    if (primaryAdminUid && item.uid === primaryAdminUid) return;
    const nextRole: AccessRole = item.role === 'admin' ? 'member' : 'admin';
    setBusyId(item.id);
    try {
      await patchAllowedUser(
        adminUser,
        item.uid,
        { role: nextRole },
        primaryAdminUid
      );
      onToast(
        `Peran @${item.username} diubah menjadi ${nextRole === 'admin' ? 'Admin' : 'Anggota'}.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah peran.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAllowed = (item: AllowedUserRecord) => {
    if (primaryAdminUid && item.uid === primaryAdminUid) return;
    onRequestConfirm({
      open: true,
      title: `Cabut Akses @${item.username}?`,
      description:
        'Akun ini akan dihapus dari daftar persetujuan dan langsung kehilangan akses masuk ke KasArisan.',
      details: [
        `Username: @${item.username}`,
        `Nama: ${item.displayName || '-'}`,
        `WhatsApp: ${item.whatsapp ? `+${item.whatsapp}` : '-'}`,
        `Peran: ${item.role === 'admin' ? 'Admin' : 'Anggota'}`,
      ],
      confirmLabel: 'Hapus Akses',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await removeAllowedUser(item.uid, primaryAdminUid);
          onToast(`Akses untuk @${item.username} telah dihapus.`);
        } finally {
          onCloseConfirm();
        }
      },
    });
  };

  const handleDeleteRequest = (req: AccessRequestRecord) => {
    onRequestConfirm({
      open: true,
      title: `Hapus Riwayat Pendaftaran @${req.username}?`,
      description:
        'Catatan pendaftaran akun ini akan dihapus dari daftar riwayat.',
      confirmLabel: 'Hapus Riwayat',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteAccessRequest(req.uid);
          onToast(`Riwayat pendaftaran @${req.username} dihapus.`);
        } finally {
          onCloseConfirm();
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Akun Disetujui Aktif</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {activeApprovedCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Total terdaftar: {allowedUsers.length} akun
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Admin Aktif</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {adminCount}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500">
            Admin utama: {primaryAdminUsername ? `@${primaryAdminUsername}` : 'Terverifikasi'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pendaftaran Menunggu</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {pendingRequests.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Otomatis masuk Menu Anggota saat disetujui
          </div>
        </div>
      </div>

      {/* Pending Access Requests */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-amber-700" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Pendaftaran Akun Baru Menunggu Persetujuan ({pendingRequests.length})
            </h2>
          </div>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
            Belum ada pendaftar baru yang menunggu persetujuan.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-semibold text-slate-900">
                    {req.memberName || `@${req.username}`}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-800">
                      @{req.username}
                    </span>
                    {req.whatsapp && (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                        <Phone className="h-3 w-3" />
                        +{req.whatsapp}
                      </span>
                    )}
                  </div>
                  {req.note && (
                    <div className="text-xs text-slate-600">
                      Catatan: <span className="font-medium">{req.note}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === req.uid}
                    onClick={() => handleApprove(req, 'member')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Setujui &amp; Simpan Anggota</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.uid}
                    onClick={() => handleApprove(req, 'admin')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Setujui Admin</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.uid}
                    onClick={() => handleReject(req)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Tolak</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {resolvedRequests.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-semibold text-slate-600">
              Riwayat Pendaftaran Diproses ({resolvedRequests.length})
            </div>
            <div className="space-y-2">
              {resolvedRequests.slice(0, 6).map((req) => (
                <div
                  key={req.uid}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800">
                      {req.memberName}
                    </span>{' '}
                    <span className="font-mono text-slate-600">(@{req.username})</span>
                    {req.whatsapp && (
                      <span className="ml-2 font-mono text-emerald-700">
                        +{req.whatsapp}
                      </span>
                    )}
                    <span className="ml-2 text-slate-500">
                      — {req.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {req.status === 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === req.uid}
                        onClick={() => handleApprove(req, 'member')}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        Setujui
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteRequest(req)}
                      className="text-slate-400 hover:text-red-600"
                      title="Hapus riwayat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Create Approved Account Manually Form */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5">
          <Plus className="h-4 w-4 text-emerald-700" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Buat Akun Pengguna Langsung (Username &amp; Password)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Admin dapat langsung membuatkan username &amp; password anggota yang langsung aktif tanpa menunggu persetujuan ulang, dan otomatis tersimpan ke Menu Anggota.
        </p>

        {formError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            {formError}
          </div>
        )}

        <form onSubmit={handleAddAccount} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Username
            </label>
            <input
              type="text"
              required
              minLength={MIN_USERNAME_LENGTH}
              maxLength={MAX_USERNAME_LENGTH}
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="ratna.dewi"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:font-sans focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 kar."
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-8 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Anggota
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={MAX_DISPLAY_NAME_LENGTH}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama lengkap"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              No. WhatsApp
            </label>
            <input
              type="tel"
              maxLength={MAX_WHATSAPP_LENGTH}
              value={newWhatsapp}
              onChange={(e) => setNewWhatsapp(e.target.value)}
              placeholder="081234567890"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:font-sans focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Peran
            </label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as AccessRole)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              <option value="member">Anggota</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Catatan
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={MAX_NOTE_LENGTH}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Opsional"
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isSaving ? '...' : 'Buat'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Approved Users List */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Daftar Akun Disetujui ({filteredAllowed.length})
            </h2>
            <p className="text-xs text-slate-500">
              Hanya akun berstatus Aktif di daftar ini yang dapat masuk ke KasArisan.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari username, nama, atau WA..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Username</th>
                <th className="px-4 py-3">Nama &amp; WhatsApp</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAllowed.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">
                    Tidak ada akun yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredAllowed.map((item) => {
                  const isPrimary = Boolean(primaryAdminUid && item.uid === primaryAdminUid);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-900">
                        @{item.username}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-slate-800">
                          {item.displayName || '-'}
                        </div>
                        {item.whatsapp && (
                          <div className="font-mono text-[11px] text-emerald-700">
                            +{item.whatsapp}
                          </div>
                        )}
                        {item.note && (
                          <div className="text-[11px] text-slate-500">{item.note}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            item.role === 'admin'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isPrimary ? 'Admin Utama' : item.role === 'admin' ? 'Admin' : 'Anggota'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            item.aktif
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {item.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {isPrimary ? (
                          <span className="text-[11px] font-medium text-slate-400">
                            Dilindungi sistem
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleToggleRole(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                              <span>{item.role === 'admin' ? 'Jadikan Anggota' : 'Jadikan Admin'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleToggleActive(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              {item.aktif ? (
                                <>
                                  <UserX className="h-3.5 w-3.5 text-amber-700" />
                                  <span>Nonaktifkan</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                                  <span>Aktifkan</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDeleteAllowed(item)}
                              title="Hapus akses"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {onRequestResetArisan && (
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-sm font-bold text-red-900">
                Reset &amp; Ulang Putaran Arisan dari Awal
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-red-800/90">
                Hapus seluruh riwayat periode bulanan, status setoran, uang kas, dan catatan Mulang-Naro untuk memulai putaran baru dari Bulan ke-1. Hanya dapat diakses oleh Admin dan memerlukan persetujuan konfirmasi.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestResetArisan}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Arisan</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
