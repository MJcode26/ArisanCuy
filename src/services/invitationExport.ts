import { jsPDF } from 'jspdf';
import { InvitationLetterData } from '../types/arisan';

export function formatNomorSurat(data: InvitationLetterData): string {
  const numStr = String(data.nomorUrut).padStart(2, '0');
  return `${numStr}/${data.kodeJenis}/${data.kodeGrup}/${data.kodeRomawi}/${data.tahun}`;
}

export function toRomanNumeral(num: number): string {
  if (num <= 0 || !Number.isFinite(num)) return 'I';
  const map: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.floor(num);
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  firstLineIndent = 0
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  let isFirstLine = true;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const lineMax = isFirstLine ? maxWidth - firstLineIndent : maxWidth;
    const metrics = ctx.measureText(testLine);

    if (metrics.width > lineMax && line) {
      ctx.fillText(line, isFirstLine ? x + firstLineIndent : x, currentY);
      line = words[i];
      currentY += lineHeight;
      isFirstLine = false;
    } else {
      line = testLine;
    }
  }

  if (line) {
    ctx.fillText(line, isFirstLine ? x + firstLineIndent : x, currentY);
    currentY += lineHeight;
  }

  return currentY;
}

export function renderInvitationCanvas(data: InvitationLetterData): HTMLCanvasElement {
  // A4 Portrait proportions (1240 x 1620 logical, 2x scale)
  const width = 1240;
  const height = 1600;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  ctx.scale(scale, scale);

  // Pure white paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const marginX = 92;
  const contentW = width - marginX * 2;
  const centerX = width / 2;
  const serif = '"Times New Roman", Georgia, "Liberation Serif", serif';

  // Kop Surat
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';

  ctx.font = `700 34px ${serif}`;
  ctx.fillText(data.kopJudul, centerX, 92);

  let y = 136;
  if (data.kopSubJudul.trim()) {
    ctx.font = `700 32px ${serif}`;
    ctx.fillText(data.kopSubJudul, centerX, y);
    y += 38;
  }

  ctx.font = `400 22px ${serif}`;
  ctx.fillText(data.kopAlamat, centerX, y);
  y += 32;
  ctx.fillText(`Tlp : ${data.kopTelepon}`, centerX, y);
  y += 22;

  // Solid thick black line
  ctx.fillStyle = '#000000';
  ctx.fillRect(marginX - 10, y, contentW + 20, 6);

  // Nomor, Hal & Yang Terhormat block
  y += 58;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#000000';
  ctx.font = `400 24px ${serif}`;

  const nomorStr = formatNomorSurat(data);
  ctx.fillText('Nomor', marginX, y);
  ctx.fillText(`: ${nomorStr}`, marginX + 100, y);

  ctx.fillText('Hal', marginX, y + 48);
  ctx.fillText(':', marginX + 100, y + 48);
  ctx.font = `italic 700 24px ${serif}`;
  ctx.fillText(data.hal, marginX + 122, y + 48);

  // Right side: Yang Terhormat
  const rightColX = width - marginX - 310;
  ctx.font = `400 24px ${serif}`;
  ctx.fillText('Yang Terhormat,', rightColX, y);

  ctx.font = `700 24px ${serif}`;
  ctx.fillText(data.kepada, rightColX - 70, y + 48);

  ctx.font = `400 24px ${serif}`;
  ctx.fillText(data.lokasiTujuan, rightColX - 10, y + 96);

  // Opening greeting
  y += 192;
  ctx.font = `italic 400 24px ${serif}`;
  ctx.fillText('Assalamu’alaikum Wr. Wb.', marginX, y);

  y += 56;
  ctx.font = `400 24px ${serif}`;
  const introText = `Dengan adanya surat ini kami mengundang kepada seluruh anggota ${data.kopSubJudul ? data.kopSubJudul.replace(/[()]/g, '') : data.kopJudul} agar hadir pada :`;
  y = wrapText(ctx, introText, marginX, y, contentW, 38, 72);

  // Event details block (Hari, Tanggal, Pukul, Tempat, Acara)
  y += 42;
  const labelX = marginX;
  const colonX = marginX + 178;
  const valueX = marginX + 196;

  const detailItems: Array<{ label: string; value: string; bold?: boolean }> = [
    { label: 'Hari', value: data.hari },
    { label: 'Tanggal', value: data.tanggal },
    { label: 'Pukul', value: data.pukul },
    { label: 'Tempat', value: data.tempat },
    { label: 'Acara', value: data.acara, bold: true },
  ];

  detailItems.forEach((item) => {
    ctx.font = `400 24px ${serif}`;
    ctx.fillText(item.label, labelX, y);
    ctx.fillText(':', colonX, y);
    ctx.font = item.bold ? `700 24px ${serif}` : `400 24px ${serif}`;
    ctx.fillText(item.value, valueX, y);
    y += 42;
  });

  // Closing paragraph
  y += 44;
  ctx.font = `400 24px ${serif}`;
  const closingText =
    'Kami mengharapkan kepada seluruh anggota untuk menghadiri acara tersebut tepat pada waktunya. Atas perhatian dan kehadirannya kami ucapkan terima kasih.';
  y = wrapText(ctx, closingText, marginX, y, contentW, 38, 0);

  y += 28;
  ctx.font = `italic 400 24px ${serif}`;
  ctx.fillText('Wassalamu’alaikum Wr. Wb.', marginX, y);

  // Signature Block
  y += 88;
  ctx.textAlign = 'center';
  ctx.font = `400 24px ${serif}`;
  ctx.fillText('Hormat Kami,', centerX, y);
  y += 36;
  ctx.fillText(data.namaPengurusLabel, centerX, y);

  y += 108;
  const leftSigX = marginX + 70;
  const rightSigX = width - marginX - 70;

  ctx.textAlign = 'left';
  ctx.fillText(data.ketuaJabatan, leftSigX, y);
  ctx.textAlign = 'right';
  ctx.fillText(data.sekretarisJabatan, rightSigX, y);

  y += 148;
  ctx.textAlign = 'left';
  ctx.fillText(data.ketuaNama, leftSigX - 20, y);
  ctx.textAlign = 'right';
  ctx.fillText(data.sekretarisNama, rightSigX + 20, y);

  return canvas;
}

export function downloadInvitationJPG(data: InvitationLetterData): void {
  const canvas = renderInvitationCanvas(data);
  const url = canvas.toDataURL('image/jpeg', 0.95);
  const cleanFile = formatNomorSurat(data).replace(/[/\\:*?"<>|]/g, '-');
  const link = document.createElement('a');
  link.href = url;
  link.download = `Undangan-${cleanFile}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadInvitationPDF(data: InvitationLetterData): void {
  const canvas = renderInvitationCanvas(data);
  const imgData = canvas.toDataURL('image/jpeg', 0.95);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);

  const cleanFile = formatNomorSurat(data).replace(/[/\\:*?"<>|]/g, '-');
  pdf.save(`Undangan-${cleanFile}.pdf`);
}

export function buildInvitationWhatsAppText(data: InvitationLetterData): string {
  const nomor = formatNomorSurat(data);
  return [
    `*${data.kopJudul}*`,
    data.kopSubJudul ? `*${data.kopSubJudul}*` : '',
    `Nomor: ${nomor}`,
    `Hal: *${data.hal}*`,
    '',
    `Kepada Yth. *${data.kepada}*`,
    `${data.lokasiTujuan}`,
    '',
    '_Assalamu’alaikum Wr. Wb._',
    'Dengan adanya surat ini kami mengundang seluruh anggota untuk hadir pada:',
    '',
    `• Hari: ${data.hari}`,
    `• Tanggal: ${data.tanggal}`,
    `• Pukul: ${data.pukul}`,
    `• Tempat: ${data.tempat}`,
    `• *Acara: ${data.acara}*`,
    '',
    'Kami mengharapkan kehadiran seluruh anggota tepat pada waktunya. Atas perhatian dan kehadirannya kami ucapkan terima kasih.',
    '_Wassalamu’alaikum Wr. Wb._',
    '',
    `Hormat Kami,`,
    `${data.namaPengurusLabel}`,
    `${data.ketuaJabatan}: ${data.ketuaNama} | ${data.sekretarisJabatan}: ${data.sekretarisNama}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}
