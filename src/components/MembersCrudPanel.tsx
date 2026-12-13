import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Member, MemberDebtBalance } from '../types/arisan';

interface MembersCrudPanelProps {
  members: Member[];
  balances: MemberDebtBalance[];
  onCreateMember: (payload: {
    nama: string;
    whatsapp: string;
    urutan: number;
    aktif: boolean;
  }) => void;
  onUpdateMember: (
    memberId: string,
    payload: {
      nama: string;
      whatsapp: string;
      urutan: number;
      aktif: boolean;
    }
  ) => void;
  onToggleActiveMember: (memberId: string) => void;
  onDeleteMember: (memberId: string) => void;
}

function normalizeWhatsapp(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export const MembersCrudPanel: React.FC<MembersCrudPanelProps> = ({
  members,
  balances,
  onCreateMember,
  onUpdateMember,
  onToggleActiveMember,
  onDeleteMember,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [formNama, setFormNama] = useState('');
  const [formWa, setFormWa] = useState('');
  const [formUrutan, setFormUrutan] = useState<number>(1);
  const [formAktif, setFormAktif] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);

  const balanceMap = Object.fromEntries(balances.map((b) => [b.member.id, b]));

  const sortedMembers = [...members].sort((a, b) => a.urutan - b.urutan);

  const filteredMembers = sortedMembers.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.nama.toLowerCase().includes(q) ||
      m.whatsapp.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (statusFilter === 'active') return m.aktif;
    if (statusFilter === 'inactive') return !m.aktif;
    return true;
  });

  const activeCount = members.filter((m) => m.aktif).length;
  const inactiveCount = members.length - activeCount;

  const openCreateModal = () => {
    const maxUrutan = members.reduce((max, m) => Math.max(max, m.urutan), 0);
    setEditingMember(null);
    setFormNama('');
    setFormWa('');
    setFormUrutan(maxUrutan + 1);
    setFormAktif(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setFormNama(member.nama);
    setFormWa(member.whatsapp);
    setFormUrutan(member.urutan);
    setFormAktif(member.aktif);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNama = formNama.trim();
    const normalizedWa = normalizeWhatsapp(formWa);

    if (!trimmedNama) {
      setFormError('Nama anggota wajib diisi.');
      return;
    }
    if (normalizedWa.length < 9) {
      setFormError('Nomor WhatsApp minimal 9 digit (contoh: 081234567890 atau 6281234567890).');
      return;
    }
    if (!Number.isFinite(formUrutan) || formUrutan < 1) {
      setFormError('Nomor urut giliran minimal 1.');
      return;
    }

    const payload = {
      nama: trimmedNama,
      whatsapp: normalizedWa,
      urutan: Math.floor(formUrutan),
      aktif: formAktif,
    };

    if (editingMember) {
      onUpdateMember(editingMember.id, payload);
    } else {
      onCreateMember(payload);
    }

    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-700" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Manajemen Data Anggota Arisan
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Tambah, lihat, ubah data, atur nomor urut giliran, nonaktifkan, atau hapus anggota arisan beserta nomor WhatsApp pengingat.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Anggota</span>
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Total Anggota Terdaftar</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {members.length} Orang
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Anggota Aktif (Ikut Periode)</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {activeCount} Orang
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Anggota Nonaktif</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-500 tabular-nums">
              {inactiveCount} Orang
            </div>
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor WA..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === 'active'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Aktif ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === 'inactive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nonaktif ({inactiveCount})
            </button>
          </div>
        </div>

        {/* Members Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Urut</th>
                <th className="px-3 py-3">Nama Anggota</th>
                <th className="px-3 py-3">No. WhatsApp</th>
                <th className="px-3 py-3">Riwayat Tuan Rumah</th>
                <th className="px-3 py-3">Status Keanggotaan</th>
                <th className="py-3 pl-3 pr-5 text-right">Aksi CRUD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-slate-500">
                    {members.length === 0
                      ? 'Belum ada anggota. Klik "Tambah Anggota" untuk memulai.'
                      : 'Tidak ada anggota yang sesuai dengan filter pencarian.'}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const info = balanceMap[member.id];
                  return (
                    <tr
                      key={member.id}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        !member.aktif ? 'bg-slate-50/50 opacity-70' : ''
                      }`}
                    >
                      <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        #{String(member.urutan).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        <div>{member.nama}</div>
                        {(member.username || member.email) && (
                          <div className="font-mono text-[11px] font-normal text-slate-500">
                            {member.username ? `@${member.username}` : member.email}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-700 tabular-nums">
                        +{member.whatsapp}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {info?.alreadyHosted ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Sudah ({info.hostedPeriodLabel})</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">Menunggu Giliran</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {member.aktif ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                            <UserMinus className="h-3.5 w-3.5" />
                            <span>Nonaktif</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleActiveMember(member.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                          >
                            {member.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>

                          <button
                            type="button"
                            disabled={members.length <= 2}
                            onClick={() => onDeleteMember(member.id)}
                            title={
                              members.length <= 2
                                ? 'Minimal harus ada 2 anggota dalam arisan'
                                : `Hapus ${member.nama}`
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Member Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  {editingMember ? 'Edit Data Anggota' : 'Tambah Anggota Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal anggota"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Lengkap Anggota
                </label>
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Contoh: Ibu Dewi Anggraini"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor WhatsApp (Otomatis format 628xxx)
                </label>
                <input
                  type="text"
                  required
                  value={formWa}
                  onChange={(e) => setFormWa(e.target.value)}
                  placeholder="081234567890 atau 6281234567890"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor Urut Giliran
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formUrutan}
                    onChange={(e) => setFormUrutan(Number(e.target.value) || 1)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={formAktif}
                      onChange={(e) => setFormAktif(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>Status Aktif</span>
                  </label>
                </div>
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  {editingMember ? 'Simpan Perubahan' : 'Simpan Anggota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
