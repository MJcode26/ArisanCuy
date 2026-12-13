import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Filter, Search, UserCheck, Users, X } from 'lucide-react';
import { MemberDebtBalance, MulangNaroPairSummary } from '../types/arisan';
import { formatRupiah } from '../data/initialArisan';

interface MulangNaroMatrixProps {
  pairs: MulangNaroPairSummary[];
  balances: MemberDebtBalance[];
  onGoToMembers: () => void;
}

type PairDirectionFilter = 'all' | 'debtor' | 'creditor';

export const MulangNaroMatrix: React.FC<MulangNaroMatrixProps> = ({
  pairs,
  balances,
  onGoToMembers,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [directionFilter, setDirectionFilter] = useState<PairDirectionFilter>('all');

  const memberOptions = useMemo(() => {
    return [...balances]
      .map((b) => b.member)
      .sort((a, b) => a.urutan - b.urutan);
  }, [balances]);

  const selectedMemberName = useMemo(() => {
    if (selectedMemberId === 'all') return '';
    return memberOptions.find((m) => m.id === selectedMemberId)?.nama || '';
  }, [memberOptions, selectedMemberId]);

  const filteredPairs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pairs.filter((p) => {
      if (selectedMemberId !== 'all') {
        if (directionFilter === 'debtor' && p.debtorId !== selectedMemberId) {
          return false;
        }
        if (directionFilter === 'creditor' && p.creditorId !== selectedMemberId) {
          return false;
        }
        if (
          directionFilter === 'all' &&
          p.debtorId !== selectedMemberId &&
          p.creditorId !== selectedMemberId
        ) {
          return false;
        }
      } else if (q) {
        if (directionFilter === 'debtor') {
          return p.debtorName.toLowerCase().includes(q);
        }
        if (directionFilter === 'creditor') {
          return p.creditorName.toLowerCase().includes(q);
        }
      }

      if (q) {
        const matchesDebtor = p.debtorName.toLowerCase().includes(q);
        const matchesCreditor = p.creditorName.toLowerCase().includes(q);
        const matchesPeriod = p.originPeriodLabel.toLowerCase().includes(q);
        return matchesDebtor || matchesCreditor || matchesPeriod;
      }

      return true;
    });
  }, [pairs, selectedMemberId, searchQuery, directionFilter]);

  const filteredTotalAmount = useMemo(
    () => filteredPairs.reduce((sum, p) => sum + p.amount, 0),
    [filteredPairs]
  );

  const hasActiveFilter =
    selectedMemberId !== 'all' || searchQuery.trim() !== '' || directionFilter !== 'all';

  const handleResetFilter = () => {
    setSelectedMemberId('all');
    setSearchQuery('');
    setDirectionFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Explanation Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Buku Besar Hutang-Piutang (Mulang - Naro)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Setiap setoran <strong className="text-slate-900">Naro</strong> dicatat sebagai piutang terhadap Tuan Rumah periode tersebut. Saat giliran anggota pemberi menjadi Tuan Rumah, penerima wajib <strong className="text-amber-700">Mulang</strong> tepat sebesar nominal yang pernah dinarokan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
            <div>
              <div className="text-xs font-medium text-slate-500">Kewajiban Aktif</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {pairs.length} Pasang
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Total Nilai Mulang</div>
              <div className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatRupiah(pairs.reduce((s, p) => s + p.amount, 0))}
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToMembers}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5 text-emerald-700" />
              <span>Kelola Anggota</span>
            </button>
          </div>
        </div>
      </div>

      {/* Two Columns: Saldo Anggota & Daftar Pasangan Mulang */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Saldo per Anggota */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-700" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Posisi Hutang-Piutang Anggota
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Klik baris untuk filter · {balances.length} Anggota
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Anggota</th>
                  <th className="px-3 py-3">Giliran Tuan Rumah</th>
                  <th className="px-3 py-3 text-right">Piutang (Naro)</th>
                  <th className="px-3 py-3 text-right">Kewajiban (Mulang)</th>
                  <th className="py-3 pl-3 pr-5 text-right">Saldo Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balances.map((b) => {
                  const isSelected = selectedMemberId === b.member.id;
                  return (
                    <tr
                      key={b.member.id}
                      onClick={() =>
                        setSelectedMemberId((prev) =>
                          prev === b.member.id ? 'all' : b.member.id
                        )
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/80 hover:bg-emerald-50'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-semibold text-slate-900">{b.member.nama}</div>
                        <div className="font-mono text-xs text-slate-400">+{b.member.whatsapp}</div>
                      </td>
                      <td className="px-3 py-3">
                        {b.alreadyHosted ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Sudah ({b.hostedPeriodLabel})</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Menunggu Giliran</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatRupiah(b.totalPiutangNaro)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-amber-700 tabular-nums">
                        {formatRupiah(b.totalHutangMulang)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right font-mono font-bold tabular-nums">
                        <span
                          className={
                            b.netBalance > 0
                              ? 'text-emerald-700'
                              : b.netBalance < 0
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }
                        >
                          {b.netBalance > 0
                            ? `+${formatRupiah(b.netBalance)}`
                            : formatRupiah(b.netBalance)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Active Mulang Pairs with Member Name Filter */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-amber-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Kewajiban Mulang Belum Lunas
              </h3>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
              {filteredPairs.length}/{pairs.length}
            </span>
          </div>

          {/* Filter Controls */}
          <div className="space-y-2.5 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mulang-member-filter"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600"
                >
                  <Filter className="h-3 w-3 text-emerald-700" />
                  <span>Filter Nama Anggota</span>
                </label>
                <select
                  id="mulang-member-filter"
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="all">Semua Anggota ({pairs.length})</option>
                  {memberOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="mulang-search-input"
                  className="mb-1 block text-[11px] font-semibold text-slate-600"
                >
                  Cari Cepat Nama / Periode
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="mulang-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ketik nama anggota..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setDirectionFilter('all')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    directionFilter === 'all'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setDirectionFilter('debtor')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    directionFilter === 'debtor'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Wajib Mulang
                </button>
                <button
                  type="button"
                  onClick={() => setDirectionFilter('creditor')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    directionFilter === 'creditor'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Penerima Naro
                </button>
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilter}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-red-600"
                >
                  <X className="h-3 w-3" />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[420px] flex-1 divide-y divide-slate-100 overflow-y-auto">
            {pairs.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Semua kewajiban Mulang sudah terselesaikan.
              </div>
            ) : filteredPairs.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Tidak ada kewajiban Mulang belum lunas untuk{' '}
                <strong className="text-slate-700">
                  {selectedMemberName || `"${searchQuery.trim()}"`}
                </strong>
                .
              </div>
            ) : (
              filteredPairs.map((p, i) => (
                <div
                  key={`${p.debtorId}-${p.creditorId}-${i}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">
                      <span
                        className={
                          selectedMemberId === p.debtorId ? 'text-amber-700' : ''
                        }
                      >
                        {p.debtorName}
                      </span>{' '}
                      <span className="font-normal text-slate-400">→</span>{' '}
                      <span
                        className={
                          selectedMemberId === p.creditorId ? 'text-emerald-700' : ''
                        }
                      >
                        {p.creditorName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Asal Naro: {p.originPeriodLabel}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-sm font-bold text-amber-700 tabular-nums">
                    {formatRupiah(p.amount)}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Filtered Subtotal Footer */}
          {pairs.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs">
              <span className="font-medium text-slate-600">
                {hasActiveFilter
                  ? `Total terfilter (${filteredPairs.length} pasang)`
                  : `Total keseluruhan (${filteredPairs.length} pasang)`}
              </span>
              <span className="font-mono text-sm font-bold text-amber-700 tabular-nums">
                {formatRupiah(filteredTotalAmount)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
