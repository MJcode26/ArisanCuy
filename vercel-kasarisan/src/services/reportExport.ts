import { jsPDF } from 'jspdf';
import { ArisanConfig, ArisanPeriod, ComputedLedgerRow } from '../types/arisan';
import {
  computePeriodSettlement,
  formatDateTimeID,
  formatRupiah,
} from '../data/initialArisan';

export interface ReportParams {
  config: ArisanConfig;
  period: ArisanPeriod;
  rows: ComputedLedgerRow[];
  hostName: string;
  cumulativeKas: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderReportCanvas(params: ReportParams): HTMLCanvasElement {
  const { config, period, rows, hostName, cumulativeKas } = params;
  const settlement = computePeriodSettlement(rows, config);

  const width = 1240;
  const rowHeight = 46;
  const tableHeaderHeight = 46;
  const topPadding = 40;
  const headerHeight = 148;
  const kpiHeight = 104;
  const tableTop = topPadding + headerHeight + 24 + kpiHeight + 28;
  const tableHeight = tableHeaderHeight + rows.length * rowHeight + 48;
  const footerHeight = 104;
  const totalHeight = tableTop + tableHeight + footerHeight + 36;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');

  ctx.scale(scale, scale);

  // Page background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, totalHeight);

  const marginX = 44;
  const contentW = width - marginX * 2;

  // Header card
  drawRoundedRect(ctx, marginX, topPadding, contentW, headerHeight, 14);
  ctx.fillStyle = '#0F766E';
  ctx.fill();

  ctx.fillStyle = '#CCFBF1';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('REKAP LAPORAN KEUANGAN BULANAN ARISAN MULANG-NARO', marginX + 28, topPadding + 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(config.namaGrup, marginX + 28, topPadding + 74);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `Periode: ${period.bulanLabel} (Bulan ke-${period.periodeKe})   ·   Tuan Rumah: ${hostName}   ·   Batas Bayar: ${formatDateTimeID(period.jatuhTempo)}`,
    marginX + 28,
    topPadding + 108
  );

  // Status tag in top-right of header
  const tagText = `${rows.filter((r) => r.paid).length}/${rows.length} PENYETOR LUNAS`;
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  const tagTextW = ctx.measureText(tagText).width;
  const tagW = tagTextW + 28;
  const tagX = marginX + contentW - tagW - 28;
  const tagY = topPadding + 28;
  drawRoundedRect(ctx, tagX, tagY, tagW, 30, 6);
  ctx.fillStyle = '#115E59';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(tagText, tagX + 14, tagY + 20);

  const totalGrandTarget = rows.reduce((s, r) => s + r.totalTagihan, 0);
  const paidCount = rows.filter((r) => r.paid).length;

  // 4 KPI Cards
  const kpiTop = topPadding + headerHeight + 24;
  const gap = 16;
  const cardW = (contentW - gap * 3) / 4;

  const kpis = [
    {
      label: 'Setoran Bruto Terkumpul',
      value: formatRupiah(settlement.totalSetoranBrutoPaid),
      sub: `Target penyetor: ${formatRupiah(settlement.totalSetoranBrutoTarget)}`,
    },
    {
      label: 'Potongan Kas & Admin Host',
      value: `-${formatRupiah(settlement.totalPotonganTuanRumah)}`,
      sub: `Kas Host ${formatRupiah(settlement.kasTuanRumah)} + Admin ${formatRupiah(settlement.biayaAdminTuanRumah)}`,
    },
    {
      label: 'Dana Bersih Tuan Rumah',
      value: formatRupiah(settlement.danaBersihTuanRumahPaid),
      sub: `Estimasi penuh: ${formatRupiah(settlement.danaBersihTuanRumahTarget)}`,
    },
    {
      label: 'Total Kas (Anggota + Host)',
      value: formatRupiah(settlement.totalKasMasukPeriode),
      sub: `Saldo Kas Total: ${formatRupiah(cumulativeKas)}`,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cx = marginX + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, kpiTop, cardW, kpiHeight, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(kpi.label, cx + 18, kpiTop + 28);

    ctx.fillStyle = idx === 1 ? '#B45309' : idx === 2 ? '#0F766E' : '#0F172A';
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, cx + 18, kpiTop + 60);

    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(kpi.sub, cx + 18, kpiTop + 84);
  });

  // Table Container
  drawRoundedRect(ctx, marginX, tableTop, contentW, tableHeight, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Column coordinates (Depositor list only — Tuan Rumah excluded)
  const cols = [
    { label: 'No', x: marginX + 20, align: 'left' as const },
    { label: 'Nama Anggota Penyetor', x: marginX + 64, align: 'left' as const },
    { label: 'Metode', x: marginX + 340, align: 'left' as const },
    { label: 'Setoran', x: marginX + 680, align: 'right' as const },
    { label: 'Kas Anggota', x: marginX + 830, align: 'right' as const },
    { label: 'Total Tagihan', x: marginX + 995, align: 'right' as const },
    { label: 'Status', x: marginX + 1025, align: 'left' as const },
  ];

  // Table header background
  ctx.save();
  drawRoundedRect(ctx, marginX, tableTop, contentW, tableHeaderHeight, 12);
  ctx.clip();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(marginX, tableTop, contentW, tableHeaderHeight);
  ctx.restore();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(marginX, tableTop + tableHeaderHeight - 10, contentW, 10);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  cols.forEach((col) => {
    ctx.textAlign = col.align;
    ctx.fillText(col.label, col.x, tableTop + 28);
  });

  // Table Rows
  rows.forEach((row, idx) => {
    const ry = tableTop + tableHeaderHeight + idx * rowHeight;
    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(marginX + 1, ry, contentW - 2, rowHeight);
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(marginX, ry + rowHeight);
    ctx.lineTo(marginX + contentW, ry + rowHeight);
    ctx.stroke();

    const textY = ry + 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(String(idx + 1).padStart(2, '0'), cols[0].x, textY);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 14px "DM Sans", system-ui, sans-serif';
    ctx.fillText(row.member.nama, cols[1].x, textY);

    const modeShort =
      row.mode === 'MULANG'
        ? `Mulang (${row.originPeriodLabel || 'Hutang Naro'})`
        : 'Naro (Setoran Baru)';
    ctx.fillStyle = row.mode === 'MULANG' ? '#B45309' : '#334155';
    ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
    ctx.fillText(modeShort, cols[2].x, textY);

    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(formatRupiah(row.nominalSetoran), cols[3].x, textY);
    ctx.fillText(formatRupiah(row.nominalKas), cols[4].x, textY);

    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(formatRupiah(row.totalTagihan), cols[5].x, textY);

    ctx.textAlign = 'left';
    ctx.font = '700 12px "DM Sans", system-ui, sans-serif';
    if (row.paid) {
      ctx.fillStyle = '#15803D';
      ctx.fillText('LUNAS', cols[6].x, textY);
    } else {
      ctx.fillStyle = '#D97706';
      ctx.fillText('BELUM BAYAR', cols[6].x, textY);
    }
  });

  // Total Footer Row inside Table
  const totalY = tableTop + tableHeaderHeight + rows.length * rowHeight;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(marginX + 1, totalY, contentW - 2, 46);

  const totalTextY = totalY + 29;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TOTAL DAFTAR SETORAN', cols[1].x, totalTextY);

  ctx.textAlign = 'right';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(formatRupiah(settlement.totalSetoranBrutoTarget), cols[3].x, totalTextY);
  ctx.fillText(formatRupiah(settlement.kasAnggotaTarget), cols[4].x, totalTextY);
  ctx.fillText(formatRupiah(totalGrandTarget), cols[5].x, totalTextY);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F766E';
  ctx.font = '700 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${paidCount}/${rows.length} LUNAS`, cols[6].x, totalTextY);

  // Bottom Explanatory Notes
  const noteTop = tableTop + tableHeight + 24;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`Ringkasan Tuan Rumah (${hostName}) & Ketentuan:`, marginX, noteTop + 14);

  ctx.fillStyle = '#64748B';
  ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `1. Nama Tuan Rumah (${hostName}) otomatis tidak masuk daftar setoran. Kas Tuan Rumah (${formatRupiah(config.kasTuanRumah)}) & Biaya Admin (${formatRupiah(config.biayaAdminTuanRumah)}) dipotong dari dana setoran terkumpul.`,
    marginX,
    noteTop + 36
  );
  ctx.fillText(
    `2. Kas Anggota (${formatRupiah(config.kasAnggota)}/penyetor) + Kas Tuan Rumah (${formatRupiah(config.kasTuanRumah)}) masuk ke saldo Kas Arisan. Anggota berstatus Mulang wajib bayar sesuai nominal Naro sebelumnya.`,
    marginX,
    noteTop + 56
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `Dicetak pada ${formatDateTimeID(new Date().toISOString())}`,
    marginX + contentW,
    noteTop + 82
  );

  return canvas;
}

export function triggerJpgDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function createReportJpgFile(
  params: ReportParams
): Promise<{ file: File; dataUrl: string; filename: string }> {
  const canvas = renderReportCanvas(params);
  const slug = params.period.bulanLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `Rekap-Arisan-${slug || 'periode'}.jpg`;
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) {
          resolve(b);
          return;
        }
        try {
          const byteStr = atob(dataUrl.split(',')[1]);
          const arr = new Uint8Array(byteStr.length);
          for (let i = 0; i < byteStr.length; i += 1) {
            arr[i] = byteStr.charCodeAt(i);
          }
          resolve(new Blob([arr], { type: 'image/jpeg' }));
        } catch (err) {
          reject(err);
        }
      },
      'image/jpeg',
      0.95
    );
  });

  const file = new File([blob], filename, { type: 'image/jpeg' });
  return { file, dataUrl, filename };
}

export function downloadReportJPG(params: ReportParams): void {
  const canvas = renderReportCanvas(params);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const slug = params.period.bulanLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  triggerJpgDownload(dataUrl, `Rekap-Arisan-${slug || 'periode'}.jpg`);
}

export function downloadReportPDF(params: ReportParams): void {
  const canvas = renderReportCanvas(params);
  const imgData = canvas.toDataURL('image/jpeg', 0.95);

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  const imgRatio = canvas.width / canvas.height;
  let drawW = maxW;
  let drawH = drawW / imgRatio;

  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * imgRatio;
  }

  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH);

  const slug = params.period.bulanLabel.toLowerCase().replace(/\s+/g, '-');
  pdf.save(`Rekap-Arisan-${slug}.pdf`);
}
