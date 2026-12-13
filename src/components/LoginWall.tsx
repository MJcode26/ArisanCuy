import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Send,
  ShieldCheck,
  ShieldX,
  UserPlus,
} from 'lucide-react';
import { authEmailToUsername } from '../services/googleAuth';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_USERNAME_LENGTH,
  MAX_WHATSAPP_LENGTH,
  MIN_USERNAME_LENGTH,
  UserAccessState,
  isValidUsername,
  isValidWhatsappNumber,
  normalizeUsername,
  submitAccessRequest,
} from '../services/accessControl';

interface LoginWallProps {
  authReady: boolean;
  user: User | null;
  accessState: UserAccessState;
  isSigningIn: boolean;
  authError: string | null;
  onClearAuthError: () => void;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (payload: {
    username: string;
    password: string;
    memberName: string;
    whatsapp: string;
    note: string;
  }) => Promise<{ username: string; canClaimAdmin: boolean }>;
  onClaimFirstAdmin: (payload: {
    displayName: string;
    whatsapp?: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const LoginWall: React.FC<LoginWallProps> = ({
  authReady,
  user,
  accessState,
  isSigningIn,
  authError,
  onClearAuthError,
  onLogin,
  onRegister,
  onClaimFirstAdmin,
  onSignOut,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');

  // Login tab state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register tab state
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regName, setRegName] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regNote, setRegNote] = useState('');
  const [formLocalError, setFormLocalError] = useState<string | null>(null);
  const [registrationNotice, setRegistrationNotice] = useState<string | null>(null);

  // Pending / First-Admin state
  const [memberName, setMemberName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [note, setNote] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [claimingAdmin, setClaimingAdmin] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<string | null>(null);
  const [reqError, setReqError] = useState<string | null>(null);

  const signedInUsername = authEmailToUsername(user?.email);

  useEffect(() => {
    if (accessState.requestRecord) {
      setMemberName(accessState.requestRecord.memberName || '');
      setWhatsapp(accessState.requestRecord.whatsapp || '');
      setNote(accessState.requestRecord.note || '');
    } else if (signedInUsername) {
      setMemberName((prev) => prev || signedInUsername);
    }
  }, [accessState.requestRecord, signedInUsername]);

  const switchAuthTab = (tab: 'login' | 'register') => {
    setAuthTab(tab);
    setFormLocalError(null);
    onClearAuthError();
    if (tab === 'register') {
      setRegistrationNotice(null);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLocalError(null);
    setRegistrationNotice(null);
    onClearAuthError();

    const norm = normalizeUsername(loginUsername);
    if (!isValidUsername(norm)) {
      setFormLocalError(
        `Username harus ${MIN_USERNAME_LENGTH}–${MAX_USERNAME_LENGTH} karakter (huruf kecil, angka, titik, underscore, atau tanda hubung).`
      );
      return;
    }
    if (!loginPassword) {
      setFormLocalError('Password wajib diisi.');
      return;
    }

    try {
      await onLogin(norm, loginPassword);
    } catch {
      // authError prop displays server auth errors
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLocalError(null);
    setRegistrationNotice(null);
    onClearAuthError();

    const norm = normalizeUsername(regUsername);
    if (!isValidUsername(norm)) {
      setFormLocalError(
        `Username harus ${MIN_USERNAME_LENGTH}–${MAX_USERNAME_LENGTH} karakter (huruf kecil, angka, titik, underscore, atau tanda hubung, diawali huruf/angka).`
      );
      return;
    }
    if (regPassword.length < 6) {
      setFormLocalError('Password minimal 6 karakter.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setFormLocalError('Konfirmasi password tidak cocok.');
      return;
    }
    const cleanName = regName.trim();
    if (cleanName.length < 2) {
      setFormLocalError('Nama lengkap anggota wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!isValidWhatsappNumber(regWhatsapp)) {
      setFormLocalError(
        'Nomor WhatsApp aktif wajib diisi minimal 9 digit angka (contoh: 081234567890).'
      );
      return;
    }

    try {
      const res = await onRegister({
        username: norm,
        password: regPassword,
        memberName: cleanName,
        whatsapp: regWhatsapp,
        note: regNote,
      });

      if (!res.canClaimAdmin) {
        setAuthTab('login');
        setLoginUsername(res.username);
        setLoginPassword('');
        setRegUsername('');
        setRegPassword('');
        setRegConfirmPassword('');
        setRegName('');
        setRegWhatsapp('');
        setRegNote('');
        setRegistrationNotice(
          `Pendaftaran username "@${res.username}" berhasil dikirim! Silakan tunggu persetujuan Admin sebelum Anda dapat masuk.`
        );
      }
    } catch {
      // authError prop displays server auth errors
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setReqError(null);
    setReqFeedback(null);

    const trimmedName = memberName.trim();
    if (trimmedName.length < 2) {
      setReqError('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!isValidWhatsappNumber(whatsapp)) {
      setReqError(
        'Nomor WhatsApp wajib diisi minimal 9 digit angka (contoh: 081234567890).'
      );
      return;
    }

    setSubmittingReq(true);
    try {
      await submitAccessRequest(user, {
        memberName: trimmedName,
        whatsapp,
        note,
      });
      setReqFeedback(
        'Data pendaftaran diperbarui. Setelah disetujui Admin, nama dan nomor WhatsApp Anda otomatis masuk ke Menu Anggota.'
      );
    } catch (err) {
      setReqError(
        err instanceof Error ? err.message : 'Gagal mengirim permintaan persetujuan.'
      );
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleClaimAdmin = async () => {
    setReqError(null);
    setClaimingAdmin(true);
    try {
      await onClaimFirstAdmin({
        displayName: memberName.trim() || signedInUsername || 'Admin Utama',
        whatsapp,
      });
    } catch (err) {
      setReqError(
        err instanceof Error ? err.message : 'Gagal menetapkan Admin Utama.'
      );
    } finally {
      setClaimingAdmin(false);
    }
  };

  if (!authReady || (user && accessState.status === 'checking')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <Lock className="h-5 w-5 animate-pulse" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-slate-900">
            Memeriksa Akses KasArisan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Memverifikasi sesi akun dan status persetujuan admin...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 md:p-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              KasArisan
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Portal Privat dengan Persetujuan Admin
            </p>
          </div>
        </div>

        {/* Unauthenticated State: Login & Registration Tabs */}
        {!user && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchAuthTab('login')}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                  authTab === 'login'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => switchAuthTab('register')}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                  authTab === 'register'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Daftar Akun</span>
              </button>
            </div>

            {registrationNotice && (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{registrationNotice}</span>
              </div>
            )}

            {(formLocalError || authError) && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-red-800">
                {formLocalError || authError}
              </div>
            )}

            {authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Masuk dengan Username &amp; Password
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Daftar akun terlebih dahulu dan tunggu persetujuan Admin sebelum masuk ke aplikasi.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    maxLength={MAX_USERNAME_LENGTH}
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Contoh: budi.santoso"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{isSigningIn ? 'Memverifikasi...' : 'Masuk ke KasArisan'}</span>
                </button>

                <div className="border-t border-slate-100 pt-3 text-center text-xs text-slate-600">
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchAuthTab('register')}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Daftar terlebih dahulu
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Daftar Akun Anggota Baru
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Setelah mendaftar, akun Anda menunggu persetujuan Admin. Nama &amp; WhatsApp otomatis masuk ke Menu Anggota saat disetujui.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Username <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    minLength={MIN_USERNAME_LENGTH}
                    maxLength={MAX_USERNAME_LENGTH}
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="Contoh: ratna.dewi"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    3–32 karakter (huruf kecil, angka, titik, underscore, atau tanda hubung).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Password <span className="text-red-600">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        aria-label={showRegPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showRegPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Ulangi Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Ulangi password"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Lengkap Anggota <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={MAX_DISPLAY_NAME_LENGTH}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Contoh: Ibu Ratna Dewi / Bapak Hendra"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={MAX_WHATSAPP_LENGTH}
                    value={regWhatsapp}
                    onChange={(e) => setRegWhatsapp(e.target.value)}
                    placeholder="081234567890 atau 6281234567890"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan untuk Admin (opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={MAX_NOTE_LENGTH}
                    value={regNote}
                    onChange={(e) => setRegNote(e.target.value)}
                    placeholder="Contoh: Anggota baru / Pengurus"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>
                    {isSigningIn ? 'Mendaftarkan...' : 'Daftar & Minta Persetujuan'}
                  </span>
                </button>

                <div className="border-t border-slate-100 pt-3 text-center text-xs text-slate-600">
                  Sudah terdaftar dan disetujui Admin?{' '}
                  <button
                    type="button"
                    onClick={() => switchAuthTab('login')}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Masuk di sini
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Signed In But Pending / Bootstrap First Admin / Rejected / Revoked */}
        {user && accessState.status !== 'approved' && (
          <div className="mt-6 space-y-5">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {accessState.requestRecord?.memberName ||
                    accessState.allowedRecord?.displayName ||
                    signedInUsername}
                </div>
                <div className="truncate font-mono text-xs text-slate-600">
                  @{signedInUsername}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                  accessState.bootstrapClaimed === false
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : accessState.status === 'rejected'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {accessState.bootstrapClaimed === false
                  ? 'Setup Awal Admin'
                  : accessState.status === 'rejected'
                    ? 'Ditolak Admin'
                    : accessState.status === 'revoked'
                      ? 'Akses Nonaktif'
                      : 'Menunggu Persetujuan'}
              </span>
            </div>

            {accessState.bootstrapClaimed === false ? (
              <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  <div className="text-xs leading-relaxed text-emerald-950">
                    <div className="font-bold">
                      Belum Ada Admin Utama Terdaftar
                    </div>
                    <p className="mt-1">
                      Karena ini adalah akun pertama pada sistem, Anda dapat menetapkan akun{' '}
                      <span className="font-mono font-semibold">@{signedInUsername}</span> sebagai{' '}
                      <strong>Admin Utama</strong> untuk mengelola arisan dan menyetujui pendaftaran anggota lainnya. Klaim ini hanya bisa dilakukan satu kali.
                    </p>
                  </div>
                </div>

                {reqError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    {reqError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={claimingAdmin}
                  onClick={handleClaimAdmin}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {claimingAdmin
                      ? 'Menetapkan Admin Utama...'
                      : 'Jadikan Akun Ini Admin Utama'}
                  </span>
                </button>
              </div>
            ) : (
              <>
                {accessState.status === 'revoked' && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                    <ShieldX className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Akun Anda terdaftar, namun aksesnya sedang{' '}
                      <strong>dinonaktifkan</strong> oleh Admin. Hubungi Admin jika Anda memerlukan akses kembali.
                    </span>
                  </div>
                )}

                {accessState.status === 'rejected' && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-800">
                    <ShieldX className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-semibold">
                        Pendaftaran akun Anda ditolak oleh Admin.
                      </div>
                      {accessState.requestRecord?.note && (
                        <div className="mt-1 text-red-700">
                          Catatan: {accessState.requestRecord.note}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {accessState.status === 'pending' && (
                  <div className="space-y-4">
                    <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        {accessState.requestRecord
                          ? 'Akun Anda belum disetujui Admin. Anda baru bisa masuk ke portal arisan setelah Admin menyetujui pendaftaran ini.'
                          : 'Lengkapi nama lengkap dan nomor WhatsApp Anda untuk mengajukan persetujuan ke Admin.'}
                      </span>
                    </div>

                    {reqFeedback && (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{reqFeedback}</span>
                      </div>
                    )}

                    {reqError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                        {reqError}
                      </div>
                    )}

                    <form onSubmit={handleSubmitRequest} className="space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Nama Lengkap Anggota <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={MAX_DISPLAY_NAME_LENGTH}
                          value={memberName}
                          onChange={(e) => setMemberName(e.target.value)}
                          placeholder="Contoh: Ibu Ratna Dewi / Bapak Hendra"
                          className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={MAX_WHATSAPP_LENGTH}
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          placeholder="081234567890 atau 6281234567890"
                          className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Catatan untuk Admin (opsional)
                        </label>
                        <input
                          type="text"
                          maxLength={MAX_NOTE_LENGTH}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Contoh: Anggota baru / Pengurus"
                          className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingReq}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        <span>
                          {submittingReq
                            ? 'Menyimpan...'
                            : accessState.requestRecord
                              ? 'Perbarui Data Pendaftaran'
                              : 'Kirim Permintaan Persetujuan'}
                        </span>
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}

            <div className="border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar &amp; Kembali ke Halaman Login</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
