import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileImage,
  FileText,
  Hash,
  RefreshCw,
  Users,
} from 'lucide-react';
import { ArisanPeriod, InvitationLetterData, Member } from '../types/arisan';
import {
  buildInvitationWhatsAppText,
  downloadInvitationJPG,
  downloadInvitationPDF,
  formatNomorSurat,
  toRomanNumeral,
} from '../services/invitationExport';

interface InvitationLetterPanelProps {
  data: InvitationLetterData;
  activePeriod: ArisanPeriod;
  members: Member[];
  hostName: string;
  onChange: (updated: InvitationLetterData) => void;
}

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const InvitationLetterPanel: React.FC<InvitationLetterPanelProps> = ({
  data,
  activePeriod,
  members,
  hostName,
  onChange,
}) => {
  const [showKopEditor, setShowKopEditor] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);

  const nomorSurat = formatNomorSurat(data);

  const updateField = <K extends keyof InvitationLetterData>(
    key: K,
    value: InvitationLetterData[K]
  ) => {
    onChange({ ...data, [key]: value });
  };

  const handlePickDate = (isoDate: string) => {
    if (!isoDate) return;
    const [yStr, mStr, dStr] = isoDate.split('-');
    const yearNum = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    const dayNum = Number(dStr);
    const parsed = new Date(yearNum, monthIdx, dayNum);
    if (Number.isNaN(parsed.getTime())) return;

    const hari = INDONESIAN_DAYS[parsed.getDay()];
    const tanggal = `${dayNum} ${INDONESIAN_MONTHS[monthIdx]} ${yearNum}`;

    onChange({
      ...data,
      hari,
      tanggal,
      tahun: yearNum,
    });
  };

  const handleHostNameChange = (newHost: string) => {
    const shortName = newHost.replace(/^(Ibu|Bapak|Sdr\.?|Sdri\.?)\s+/i, '').trim();
    onChange({
      ...data,
      namaTuanRumah: newHost,
      tempat: `Rumah ${newHost}`,
      acara: `Tarikan ke-${activePeriod.periodeKe} (${shortName || newHost})`,
    });
  };

  const handleNextAutoNumber = () => {
    onChange({
      ...data,
      nomorUrut: data.nomorUrut + 1,
    });
  };

  const handleSyncFromActivePeriod = () => {
    const shortName = hostName.replace(/^(Ibu|Bapak|Sdr\.?|Sdri\.?)\s+/i, '').trim();
    const dueDate = new Date(activePeriod.jatuhTempo);
    const validDate = !Number.isNaN(dueDate.getTime());
    const hari = validDate ? INDONESIAN_DAYS[dueDate.getDay()] : data.hari;
    const tanggal = validDate
      ? `${dueDate.getDate()} ${INDONESIAN_MONTHS[dueDate.getMonth()]} ${dueDate.getFullYear()}`
      : data.tanggal;
    const tahun = validDate ? dueDate.getFullYear() : data.tahun;

    onChange({
      ...data,
      nomorUrut: data.nomorUrut + 1,
      kodeRomawi: toRomanNumeral(activePeriod.periodeKe),
      tahun,
      namaTuanRumah: hostName,
      hari,
      tanggal,
      tempat: `Rumah ${hostName}`,
      acara: `Tarikan ke-${activePeriod.periodeKe} (${shortName || hostName})`,
    });
  };

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(buildInvitationWhatsAppText(data));
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Surat Undangan Resmi Arisan
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Edit nama tuan rumah, hari, tanggal, pukul, tempat, dan acara dengan penomoran surat otomatis (<span className="font-mono font-semibold text-slate-900">{nomorSurat}</span>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {copiedWa ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">Teks WA Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Salin Teks WA</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => downloadInvitationJPG(data)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileImage className="h-4 w-4 text-emerald-700" />
              <span>Unduh JPG</span>
              <Download className="h-3.5 w-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => downloadInvitationPDF(data)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor + Live Official Letter Preview Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Interactive Form Editor */}
        <div className="space-y-5 xl:col-span-5">
          {/* Nomor Surat Otomatis Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Nomor Surat Otomatis
                </h3>
              </div>
              <button
                type="button"
                onClick={handleNextAutoNumber}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Nomor Berikutnya (+1)</span>
              </button>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold text-slate-900">
              Nomor : {nomorSurat}
            </div>

            <div className="mt-3 grid grid-cols-5 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Urut</label>
                <input
                  type="number"
                  min={1}
                  value={data.nomorUrut}
                  onChange={(e) => updateField('nomorUrut', Math.max(1, Number(e.target.value) || 1))}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Jenis</label>
                <input
                  type="text"
                  value={data.kodeJenis}
                  onChange={(e) => updateField('kodeJenis', e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Kode</label>
                <input
                  type="text"
                  value={data.kodeGrup}
                  onChange={(e) => updateField('kodeGrup', e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Romawi</label>
                <input
                  type="text"
                  value={data.kodeRomawi}
                  onChange={(e) => updateField('kodeRomawi', e.target.value.toUpperCase())}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Tahun</label>
                <input
                  type="number"
                  value={data.tahun}
                  onChange={(e) => updateField('tahun', Number(e.target.value) || 2026)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Detail Undangan Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Detail Acara &amp; Tuan Rumah
              </h3>
              <button
                type="button"
                onClick={handleSyncFromActivePeriod}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5 text-emerald-700" />
                <span>Ambil dari Periode Aktif</span>
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Tuan Rumah (Otomatis sesuaikan Tempat &amp; Acara)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={data.namaTuanRumah}
                    onChange={(e) => handleHostNameChange(e.target.value)}
                    placeholder="Contoh: Sdr. Hendrian"
                    className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) handleHostNameChange(e.target.value);
                    }}
                    aria-label="Pilih dari daftar anggota"
                    className="h-10 max-w-[145px] rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="">Pilih Anggota...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.nama}>
                        {m.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pilih Kalender (Isi Otomatis Hari &amp; Tanggal)
                  </label>
                  <input
                    type="date"
                    onChange={(e) => handlePickDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Hari</label>
                  <input
                    type="text"
                    value={data.hari}
                    onChange={(e) => updateField('hari', e.target.value)}
                    placeholder="Minggu"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="text"
                    value={data.tanggal}
                    onChange={(e) => updateField('tanggal', e.target.value)}
                    placeholder="4 April 2026"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Pukul</label>
                  <input
                    type="text"
                    value={data.pukul}
                    onChange={(e) => updateField('pukul', e.target.value)}
                    placeholder="17:30 s.d Selesai"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Tempat</label>
                <input
                  type="text"
                  value={data.tempat}
                  onChange={(e) => updateField('tempat', e.target.value)}
                  placeholder="Rumah Sdr. Hendrian"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Acara</label>
                <input
                  type="text"
                  value={data.acara}
                  onChange={(e) => updateField('acara', e.target.value)}
                  placeholder="Tarikan ke-24 (hendrian)"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Collapsible Kop Surat & Pengurus Editor */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setShowKopEditor((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm font-bold text-slate-900"
            >
              <span>Edit Kop Surat, Tujuan &amp; Pengurus</span>
              {showKopEditor ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {showKopEditor && (
              <div className="space-y-3 border-t border-slate-100 px-5 py-4 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Judul Kop Surat</label>
                  <input
                    type="text"
                    value={data.kopJudul}
                    onChange={(e) => updateField('kopJudul', e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Sub-judul / Singkatan</label>
                  <input
                    type="text"
                    value={data.kopSubJudul}
                    onChange={(e) => updateField('kopSubJudul', e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Alamat</label>
                    <input
                      type="text"
                      value={data.kopAlamat}
                      onChange={(e) => updateField('kopAlamat', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">No. Telepon</label>
                    <input
                      type="text"
                      value={data.kopTelepon}
                      onChange={(e) => updateField('kopTelepon', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 font-mono text-slate-900"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Kepada (Tujuan)</label>
                    <input
                      type="text"
                      value={data.kepada}
                      onChange={(e) => updateField('kepada', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Label Pengurus</label>
                    <input
                      type="text"
                      value={data.namaPengurusLabel}
                      onChange={(e) => updateField('namaPengurusLabel', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Nama Ketua</label>
                    <input
                      type="text"
                      value={data.ketuaNama}
                      onChange={(e) => updateField('ketuaNama', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Nama Sekretaris</label>
                    <input
                      type="text"
                      value={data.sekretarisNama}
                      onChange={(e) => updateField('sekretarisNama', e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Authentic Formal Letter Preview (Matching Uploaded Image) */}
        <div className="xl:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
              <span>Pratinjau Surat Undangan Resmi</span>
              <span className="font-mono">{nomorSurat}</span>
            </div>

            <div
              className="mx-auto max-w-[760px] border border-slate-300 bg-white px-7 py-8 text-black shadow-sm sm:px-12 sm:py-10"
              style={{ fontFamily: '"Times New Roman", Georgia, "Liberation Serif", serif' }}
            >
              {/* Kop Surat */}
              <div className="text-center leading-snug">
                <div className="text-lg font-bold tracking-tight sm:text-[21px]">
                  {data.kopJudul}
                </div>
                {data.kopSubJudul && (
                  <div className="text-lg font-bold sm:text-[20px]">{data.kopSubJudul}</div>
                )}
                <div className="mt-1 text-xs sm:text-sm">{data.kopAlamat}</div>
                <div className="text-xs sm:text-sm">Tlp : {data.kopTelepon}</div>
              </div>
              <div className="mt-2.5 border-b-[3px] border-black" />

              {/* Nomor / Hal & Yang Terhormat */}
              <div className="mt-6 flex flex-col justify-between gap-4 text-sm sm:flex-row sm:text-[15px]">
                <div className="space-y-1.5">
                  <div className="flex">
                    <span className="w-16 shrink-0">Nomor</span>
                    <span>: {nomorSurat}</span>
                  </div>
                  <div className="flex">
                    <span className="w-16 shrink-0">Hal</span>
                    <span>
                      : <strong className="italic">{data.hal}</strong>
                    </span>
                  </div>
                </div>

                <div className="sm:pr-6">
                  <div className="sm:pl-8">Yang Terhormat,</div>
                  <div className="mt-1.5 font-bold">{data.kepada}</div>
                  <div className="mt-1.5 sm:pl-6">{data.lokasiTujuan}</div>
                </div>
              </div>

              {/* Greeting & Intro */}
              <div className="mt-8 text-sm leading-relaxed sm:text-[15px]">
                <div className="italic">Assalamu’alaikum Wr. Wb.</div>
                <p className="mt-4 indent-12">
                  Dengan adanya surat ini kami mengundang kepada seluruh anggota{' '}
                  {data.kopSubJudul ? data.kopSubJudul.replace(/[()]/g, '') : data.kopJudul} agar
                  hadir pada :
                </p>
              </div>

              {/* Event Details */}
              <div className="mt-6 space-y-1.5 text-sm sm:text-[15px]">
                <div className="flex">
                  <span className="w-28 shrink-0">Hari</span>
                  <span>: {data.hari}</span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0">Tanggal</span>
                  <span>: {data.tanggal}</span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0">Pukul</span>
                  <span>: {data.pukul}</span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0">Tempat</span>
                  <span>: {data.tempat}</span>
                </div>
                <div className="flex">
                  <span className="w-28 shrink-0">Acara</span>
                  <span className="font-bold">: {data.acara}</span>
                </div>
              </div>

              {/* Closing */}
              <div className="mt-7 text-sm leading-relaxed sm:text-[15px]">
                <p>
                  Kami mengharapkan kepada seluruh anggota untuk menghadiri acara tersebut tepat pada
                  waktunya. Atas perhatian dan kehadirannya kami ucapkan terima kasih.
                </p>
                <div className="mt-4 italic">Wassalamu’alaikum Wr. Wb.</div>
              </div>

              {/* Signatures */}
              <div className="mt-8 text-sm sm:text-[15px]">
                <div className="text-center">
                  <div>Hormat Kami,</div>
                  <div>{data.namaPengurusLabel}</div>
                </div>

                <div className="mt-10 flex items-start justify-between px-2 sm:px-6">
                  <div>
                    <div>{data.ketuaJabatan}</div>
                    <div className="mt-16">{data.ketuaNama}</div>
                  </div>
                  <div className="text-right">
                    <div>{data.sekretarisJabatan}</div>
                    <div className="mt-16">{data.sekretarisNama}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
