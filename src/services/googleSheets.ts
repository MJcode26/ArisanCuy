import {
  ArisanConfig,
  ArisanPeriod,
  ComputedLedgerRow,
  MemberDebtBalance,
  MulangNaroPairSummary,
} from '../types/arisan';
import { computePeriodSettlement, formatDateTimeID } from '../data/initialArisan';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data?.error?.message || `Google Sheets API error (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title))`;

  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{
      properties: { sheetId: number; title: string };
    }>;
  }>(url, accessToken);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet Arisan',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
    })),
  };
}

export async function readSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string,
  rangeSuffix = 'A1:K50'
): Promise<string[][]> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!${rangeSuffix}`;
  const url = `${SHEETS_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;
  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  return data.values || [];
}

function buildMonthlySheetValues(
  period: ArisanPeriod,
  rows: ComputedLedgerRow[],
  hostName: string,
  config: ArisanConfig
): (string | number)[][] {
  const firstDataRow = 8;
  const lastDataRow = firstDataRow + rows.length - 1;
  const settlementRowKas = lastDataRow + 3;
  const settlementRowAdmin = lastDataRow + 4;

  const headerBlock: (string | number)[][] = [
    [`LAPORAN KEUANGAN ARISAN MULANG-NARO — ${config.namaGrup.toUpperCase()}`, '', '', '', '', '', '', '', '', '', ''],
    [
      'Periode Bulan',
      period.bulanLabel,
      '',
      'Tuan Rumah',
      hostName,
      '',
      'Batas Pembayaran',
      formatDateTimeID(period.jatuhTempo),
      '',
      'Penyetor Lunas',
      `=COUNTIF(K${firstDataRow}:K${lastDataRow},"Lunas")&" / "&COUNTA(B${firstDataRow}:B${lastDataRow})`,
    ],
    [
      'Setoran Bruto Masuk',
      `=SUMIFS(G${firstDataRow}:G${lastDataRow},K${firstDataRow}:K${lastDataRow},"Lunas")`,
      '',
      'Potongan Kas & Admin Host',
      `=G${settlementRowKas}+G${settlementRowAdmin}`,
      '',
      'Dana Bersih Tuan Rumah',
      `=MAX(0,B3-E3)`,
      '',
      'Total Kas (Anggota+Host)',
      `=SUMIFS(H${firstDataRow}:H${lastDataRow},K${firstDataRow}:K${lastDataRow},"Lunas")+G${settlementRowKas}`,
    ],
    ['', '', '', '', '', '', '', '', '', '', ''],
    [
      'Catatan Metode: Nama Tuan Rumah otomatis tidak masuk daftar setoran. Kas Tuan Rumah & Biaya Admin dipotong langsung dari dana setoran yang terkumpul. Anggota MULANG wajib bayar sesuai Naro.',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    ['', '', '', '', '', '', '', '', '', '', ''],
    [
      'No',
      'Nama Anggota Penyetor',
      'No. WhatsApp',
      'Peran / Metode',
      'Referensi Mulang-Naro',
      'Status Bayar Input',
      'Nominal Setoran (Rp)',
      'Kas Anggota (Rp)',
      'Total Tagihan (Rp)',
      'Tanggal Bayar',
      'Status Pembayaran Bulanan (Otomatis)',
    ],
  ];

  const dataRows: (string | number)[][] = rows.map((row, idx) => {
    const rNum = firstDataRow + idx;
    const roleLabel = row.mode === 'MULANG' ? 'Mulang (Wajib)' : 'Naro (Baru)';
    const refNote =
      row.mode === 'MULANG'
        ? `Sesuai Naro ${row.originPeriodLabel || 'Sebelumnya'}`
        : 'Piutang Baru';
    const inputPaid = row.paid ? 'SUDAH' : 'BELUM';

    const totalFormula = `=G${rNum}+H${rNum}`;
    const autoStatusFormula = `=IF(F${rNum}="SUDAH","Lunas","Belum Bayar")`;

    return [
      idx + 1,
      row.member.nama,
      row.member.whatsapp,
      roleLabel,
      refNote,
      inputPaid,
      row.nominalSetoran,
      row.nominalKas,
      totalFormula,
      row.paidAt ? formatDateTimeID(row.paidAt) : '-',
      autoStatusFormula,
    ];
  });

  const footerRows: (string | number)[][] = [
    [
      '',
      'TOTAL DAFTAR SETORAN',
      '',
      '',
      '',
      '',
      `=SUM(G${firstDataRow}:G${lastDataRow})`,
      `=SUM(H${firstDataRow}:H${lastDataRow})`,
      `=SUM(I${firstDataRow}:I${lastDataRow})`,
      '',
      `=COUNTIF(K${firstDataRow}:K${lastDataRow},"Lunas")&" Lunas"`,
    ],
    ['', '', '', '', '', '', '', '', '', '', ''],
    [
      '',
      `Potongan Kas Tuan Rumah (${hostName})`,
      '',
      '',
      '',
      '',
      config.kasTuanRumah,
      '',
      '',
      '',
      'Dipotong dari dana terkumpul',
    ],
    [
      '',
      `Potongan Biaya Admin Tuan Rumah (${hostName})`,
      '',
      '',
      '',
      '',
      config.biayaAdminTuanRumah,
      '',
      '',
      '',
      'Dipotong dari dana terkumpul',
    ],
    [
      '',
      `Dana Bersih Diterima Tuan Rumah (${hostName})`,
      '',
      '',
      '',
      '',
      `=MAX(0,B3-G${settlementRowKas}-G${settlementRowAdmin})`,
      '',
      '',
      '',
      'Bruto masuk dikurangi Kas & Admin Host',
    ],
  ];

  return [...headerBlock, ...dataRows, ...footerRows];
}

function buildMatrixSheetValues(
  pairs: MulangNaroPairSummary[],
  balances: MemberDebtBalance[]
): (string | number)[][] {
  return [
    ['REKAP SALDO HUTANG-PIUTANG MULANG-NARO ANTAR ANGGOTA', '', '', '', '', ''],
    ['', '', '', '', '', ''],
    ['No', 'Nama Anggota', 'Status Tuan Rumah', 'Total Piutang (Naro)', 'Total Kewajiban (Mulang)', 'Saldo Bersih'],
    ...balances.map((b, idx) => [
      idx + 1,
      b.member.nama,
      b.alreadyHosted ? `Sudah (${b.hostedPeriodLabel})` : 'Belum Giliran',
      b.totalPiutangNaro,
      b.totalHutangMulang,
      `=D${4 + idx}-E${4 + idx}`,
    ]),
    ['', '', '', '', '', ''],
    ['DAFTAR KEWAJIBAN MULANG AKTIF (WAJIB BAYAR SESUAI JUMLAH NARO)', '', '', '', '', ''],
    ['No', 'Pihak Wajib Mulang', 'Kepada (Kreditur)', 'Nominal Wajib Mulang (Rp)', 'Asal Periode Naro', 'Keterangan'],
    ...(pairs.length > 0
      ? pairs.map((p, idx) => [
          idx + 1,
          p.debtorName,
          p.creditorName,
          p.amount,
          p.originPeriodLabel,
          `Wajib bayar Rp ${p.amount.toLocaleString('id-ID')} saat ${p.creditorName} menjadi Tuan Rumah`,
        ])
      : [['-', 'Belum ada kewajiban mulang aktif', '-', 0, '-', 'Semua kewajiban telah lunas']]),
  ];
}

function buildHistorySheetValues(
  periods: ArisanPeriod[],
  allRowsByPeriod: Record<string, ComputedLedgerRow[]>,
  memberMap: Record<string, string>,
  config: ArisanConfig
): (string | number)[][] {
  const sorted = [...periods].sort((a, b) => a.periodeKe - b.periodeKe);
  return [
    ['RIWAYAT PERIODE & KAS KUMULATIF ARISAN', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    [
      'Periode Ke',
      'Bulan',
      'Tuan Rumah',
      'Batas Pembayaran',
      'Setoran Bruto Masuk (Rp)',
      'Potongan Kas+Admin Host (Rp)',
      'Dana Bersih Tuan Rumah (Rp)',
      'Total Kas Masuk (Anggota+Host) (Rp)',
    ],
    ...sorted.map((p) => {
      const pRows = allRowsByPeriod[p.id] || [];
      const settlement = computePeriodSettlement(pRows, config);
      return [
        p.periodeKe,
        p.bulanLabel,
        memberMap[p.tuanRumahId] || '-',
        formatDateTimeID(p.jatuhTempo),
        settlement.totalSetoranBrutoPaid,
        settlement.totalPotonganTuanRumah,
        settlement.danaBersihTuanRumahPaid,
        settlement.totalKasMasukPeriode,
      ];
    }),
  ];
}

function buildFormattingRequests(
  monthlySheetId: number,
  matrixSheetId: number | null,
  historySheetId: number | null,
  dataRowCount: number
) {
  const requests: Record<string, unknown>[] = [];

  // Freeze top 7 rows on Monthly Sheet
  requests.push({
    updateSheetProperties: {
      properties: {
        sheetId: monthlySheetId,
        gridProperties: { frozenRowCount: 7 },
      },
      fields: 'gridProperties.frozenRowCount',
    },
  });

  // Title banner formatting (Row 1)
  requests.push({
    repeatCell: {
      range: {
        sheetId: monthlySheetId,
        startRowIndex: 0,
        endRowIndex: 1,
        startColumnIndex: 0,
        endColumnIndex: 11,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.058, green: 0.463, blue: 0.431 },
          textFormat: {
            foregroundColor: { red: 1, green: 1, blue: 1 },
            bold: true,
            fontSize: 12,
          },
          verticalAlignment: 'MIDDLE',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
    },
  });

  // Table header formatting (Row 7 -> index 6)
  requests.push({
    repeatCell: {
      range: {
        sheetId: monthlySheetId,
        startRowIndex: 6,
        endRowIndex: 7,
        startColumnIndex: 0,
        endColumnIndex: 11,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.059, green: 0.09, blue: 0.165 },
          textFormat: {
            foregroundColor: { red: 1, green: 1, blue: 1 },
            bold: true,
            fontSize: 10,
          },
          horizontalAlignment: 'CENTER',
          verticalAlignment: 'MIDDLE',
          wrapStrategy: 'WRAP',
        },
      },
      fields:
        'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)',
    },
  });

  // Currency formatting for G, H, I on data, total, and settlement rows
  requests.push({
    repeatCell: {
      range: {
        sheetId: monthlySheetId,
        startRowIndex: 7,
        endRowIndex: 12 + dataRowCount,
        startColumnIndex: 6,
        endColumnIndex: 9,
      },
      cell: {
        userEnteredFormat: {
          numberFormat: {
            type: 'CURRENCY',
            pattern: '"Rp "#,##0',
          },
        },
      },
      fields: 'userEnteredFormat.numberFormat',
    },
  });

  // Summary KPI currency formatting (row 3 -> index 2, cols B, E, H, K)
  for (const colIdx of [1, 4, 7, 10]) {
    requests.push({
      repeatCell: {
        range: {
          sheetId: monthlySheetId,
          startRowIndex: 2,
          endRowIndex: 3,
          startColumnIndex: colIdx,
          endColumnIndex: colIdx + 1,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: 'CURRENCY', pattern: '"Rp "#,##0' },
            textFormat: { bold: true },
          },
        },
        fields: 'userEnteredFormat(numberFormat,textFormat)',
      },
    });
  }

  // Total footer row bold background
  requests.push({
    repeatCell: {
      range: {
        sheetId: monthlySheetId,
        startRowIndex: 7 + dataRowCount,
        endRowIndex: 8 + dataRowCount,
        startColumnIndex: 0,
        endColumnIndex: 11,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.945, green: 0.96, blue: 0.976 },
          textFormat: { bold: true },
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat)',
    },
  });

  // Auto-resize columns
  requests.push({
    autoResizeDimensions: {
      dimensions: {
        sheetId: monthlySheetId,
        dimension: 'COLUMNS',
        startIndex: 0,
        endIndex: 11,
      },
    },
  });

  if (matrixSheetId !== null) {
    requests.push({
      repeatCell: {
        range: {
          sheetId: matrixSheetId,
          startRowIndex: 2,
          endRowIndex: 3,
          startColumnIndex: 0,
          endColumnIndex: 6,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.059, green: 0.09, blue: 0.165 },
            textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    });
    requests.push({
      autoResizeDimensions: {
        dimensions: { sheetId: matrixSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 6 },
      },
    });
  }

  if (historySheetId !== null) {
    requests.push({
      repeatCell: {
        range: {
          sheetId: historySheetId,
          startRowIndex: 2,
          endRowIndex: 3,
          startColumnIndex: 0,
          endColumnIndex: 8,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.059, green: 0.09, blue: 0.165 },
            textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    });
    requests.push({
      autoResizeDimensions: {
        dimensions: { sheetId: historySheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 8 },
      },
    });
  }

  return requests;
}

export async function createArisanSpreadsheet(params: {
  accessToken: string;
  config: ArisanConfig;
  activePeriod: ArisanPeriod;
  activeRows: ComputedLedgerRow[];
  hostName: string;
  pairs: MulangNaroPairSummary[];
  balances: MemberDebtBalance[];
  allPeriods: ArisanPeriod[];
  allRowsByPeriod: Record<string, ComputedLedgerRow[]>;
  memberMap: Record<string, string>;
}): Promise<SpreadsheetMetadata> {
  const {
    accessToken,
    config,
    activePeriod,
    activeRows,
    hostName,
    pairs,
    balances,
    allPeriods,
    allRowsByPeriod,
    memberMap,
  } = params;

  const monthlyTab = `Laporan ${activePeriod.bulanLabel}`;
  const matrixTab = 'Matriks Mulang-Naro';
  const historyTab = 'Riwayat Periode';

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(SHEETS_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: `${config.namaGrup} — Pencatatan Arisan Mulang-Naro`,
        locale: 'id_ID',
      },
      sheets: [
        { properties: { title: monthlyTab } },
        { properties: { title: matrixTab } },
        { properties: { title: historyTab } },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const monthlySheetId = created.sheets[0].properties.sheetId;
  const matrixSheetId = created.sheets[1].properties.sheetId;
  const historySheetId = created.sheets[2].properties.sheetId;

  const monthlyValues = buildMonthlySheetValues(activePeriod, activeRows, hostName, config);
  const matrixValues = buildMatrixSheetValues(pairs, balances);
  const historyValues = buildHistorySheetValues(allPeriods, allRowsByPeriod, memberMap, config);

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: `'${monthlyTab}'!A1`, values: monthlyValues },
        { range: `'${matrixTab}'!A1`, values: matrixValues },
        { range: `'${historyTab}'!A1`, values: historyValues },
      ],
    }),
  });

  const requests = buildFormattingRequests(
    monthlySheetId,
    matrixSheetId,
    historySheetId,
    activeRows.length
  );

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ requests }),
  });

  return {
    spreadsheetId,
    title: created.properties.title,
    spreadsheetUrl: created.spreadsheetUrl,
    sheets: created.sheets.map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
    })),
  };
}

export async function syncPeriodToSpreadsheet(params: {
  spreadsheetId: string;
  targetTabTitle?: string;
  accessToken: string;
  config: ArisanConfig;
  activePeriod: ArisanPeriod;
  activeRows: ComputedLedgerRow[];
  hostName: string;
  pairs: MulangNaroPairSummary[];
  balances: MemberDebtBalance[];
  allPeriods: ArisanPeriod[];
  allRowsByPeriod: Record<string, ComputedLedgerRow[]>;
  memberMap: Record<string, string>;
}): Promise<{ metadata: SpreadsheetMetadata; usedTabTitle: string }> {
  const {
    spreadsheetId,
    targetTabTitle,
    accessToken,
    config,
    activePeriod,
    activeRows,
    hostName,
    pairs,
    balances,
    allPeriods,
    allRowsByPeriod,
    memberMap,
  } = params;

  let metadata = await fetchSpreadsheetMetadata(spreadsheetId, accessToken);
  const desiredMonthlyTab = targetTabTitle || `Laporan ${activePeriod.bulanLabel}`;
  const matrixTab = 'Matriks Mulang-Naro';
  const historyTab = 'Riwayat Periode';

  const existingTitles = new Map(metadata.sheets.map((s) => [s.title, s]));
  const addSheetRequests: Record<string, unknown>[] = [];

  if (!existingTitles.has(desiredMonthlyTab)) {
    addSheetRequests.push({ addSheet: { properties: { title: desiredMonthlyTab } } });
  }
  if (!existingTitles.has(matrixTab)) {
    addSheetRequests.push({ addSheet: { properties: { title: matrixTab } } });
  }
  if (!existingTitles.has(historyTab)) {
    addSheetRequests.push({ addSheet: { properties: { title: historyTab } } });
  }

  if (addSheetRequests.length > 0) {
    await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: addSheetRequests }),
    });
    metadata = await fetchSpreadsheetMetadata(spreadsheetId, accessToken);
  }

  const monthlySheet =
    metadata.sheets.find((s) => s.title === desiredMonthlyTab) || metadata.sheets[0];
  const matrixSheet = metadata.sheets.find((s) => s.title === matrixTab) || null;
  const historySheet = metadata.sheets.find((s) => s.title === historyTab) || null;

  const clearRanges = [
    `'${monthlySheet.title.replace(/'/g, "''")}'!A1:M100`,
    ...(matrixSheet ? [`'${matrixSheet.title.replace(/'/g, "''")}'!A1:F100`] : []),
    ...(historySheet ? [`'${historySheet.title.replace(/'/g, "''")}'!A1:H100`] : []),
  ];

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ ranges: clearRanges }),
  });

  const monthlyValues = buildMonthlySheetValues(activePeriod, activeRows, hostName, config);
  const dataPayload: Array<{ range: string; values: (string | number)[][] }> = [
    { range: `'${monthlySheet.title.replace(/'/g, "''")}'!A1`, values: monthlyValues },
  ];

  if (matrixSheet) {
    dataPayload.push({
      range: `'${matrixSheet.title.replace(/'/g, "''")}'!A1`,
      values: buildMatrixSheetValues(pairs, balances),
    });
  }
  if (historySheet) {
    dataPayload.push({
      range: `'${historySheet.title.replace(/'/g, "''")}'!A1`,
      values: buildHistorySheetValues(allPeriods, allRowsByPeriod, memberMap, config),
    });
  }

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: dataPayload,
    }),
  });

  const formatRequests = buildFormattingRequests(
    monthlySheet.sheetId,
    matrixSheet ? matrixSheet.sheetId : null,
    historySheet ? historySheet.sheetId : null,
    activeRows.length
  );

  await sheetsFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ requests: formatRequests }),
  });

  const refreshed = await fetchSpreadsheetMetadata(spreadsheetId, accessToken);
  return { metadata: refreshed, usedTabTitle: monthlySheet.title };
}
