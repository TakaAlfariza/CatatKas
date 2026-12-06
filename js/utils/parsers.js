/**
 * js/utils/parsers.js
 * Utilitas frontend untuk:
 * 1. Simulasi ekstraksi OCR struk belanja / QRIS (siap diganti API endpoint Django+Tesseract)
 * 2. Parsing & validasi CSV mutasi rekening (Tanggal, Keterangan, Tipe Debit/Kredit, Nominal)
 * 3. Ekspor data transaksi terfilter menjadi file .csv
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Parsers = (function () {
  const SAMPLE_RECEIPTS = [
    {
      merchant: 'INDOMARET POINT SUDIRMAN',
      amount: 68500,
      date: '2026-12-06',
      suggestedCategoryName: 'Makan & Minum',
      rawText: 'INDOMARET POINT SUDIRMAN\n06/12/2026 12:41\nONIGIRI TUNA MAYO    14.500\nSUSU UHT FULL CREAM  22.000\nAIR MINERAL 1.5L     12.000\nROTI SARI ROTI       20.000\n---------------------------\nTOTAL           Rp  68.500\nQRIS BCA        Rp  68.500',
    },
    {
      merchant: 'STARBUCKS COFFEE GRAND INDONESIA',
      amount: 112000,
      date: '2026-12-06',
      suggestedCategoryName: 'Ngopi & Jajan',
      rawText: 'STARBUCKS INDONESIA\nDate: 2026-12-06 14:15\n1x Caramel Macchiato Gr  64.000\n1x Butter Croissant       48.000\nTOTAL INCL TAX    Rp 112.000\nPAID BY GOPAY QRIS',
    },
    {
      merchant: 'SPBU PERTAMINA 34-12902',
      amount: 150000,
      date: '2026-12-05',
      suggestedCategoryName: 'Transportasi',
      rawText: 'PERTAMINA PASTI PAS\n05-12-2026 17:32\nPRODUK : PERTAMAX\nLITER  : 11.63 L\nTOTAL BAYAR : Rp 150.000',
    },
  ];

  function simulateReceiptOCR(fileName = '') {
    const lower = (fileName || '').toLowerCase();
    if (lower.includes('kopi') || lower.includes('starbucks') || lower.includes('fore')) {
      return { ...SAMPLE_RECEIPTS[1] };
    }
    if (lower.includes('bbm') || lower.includes('spbu') || lower.includes('pertamina')) {
      return { ...SAMPLE_RECEIPTS[2] };
    }
    if (lower.includes('indo') || lower.includes('alfa') || lower.includes('struk')) {
      return { ...SAMPLE_RECEIPTS[0] };
    }
    const idx = Math.floor(Math.random() * SAMPLE_RECEIPTS.length);
    return { ...SAMPLE_RECEIPTS[idx] };
  }

  function getSampleCSVContent() {
    return [
      'Tanggal,Keterangan,Tipe,Nominal',
      '2026-12-05,QRIS Kopi Tuku Kemang,Debit,42000',
      '2026-12-05,Transfer Masuk Fee Konsultasi UI,Kredit,750000',
      '2026-12-06,GrabCar Stasiun Sudirman - Rumah,Debit,58000',
      '2026-12-06,Alfamart Belanja Sabun & Tissue,Debit,94500',
      '2026-12-06,Baris Tidak Valid Contoh,,0',
    ].join('\n');
  }

  function splitCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((ch === ',' || ch === ';') && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function normalizeDate(raw) {
    const s = (raw || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      return `${dmy[3]}-${mm}-${dd}`;
    }
    return null;
  }

  function parseMutationCSV(csvText) {
    const lines = String(csvText || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return { rows: [], error: 'File CSV kosong atau tidak memiliki baris data.' };
    }

    const headers = splitCSVLine(lines[0]).map((h) => h.toLowerCase());
    const idxDate = headers.findIndex((h) => h.includes('tanggal') || h.includes('date'));
    const idxDesc = headers.findIndex((h) => h.includes('keterangan') || h.includes('desc') || h.includes('uraian'));
    const idxType = headers.findIndex((h) => h.includes('tipe') || h.includes('type') || h.includes('dk') || h.includes('jenis'));
    const idxAmt = headers.findIndex((h) => h.includes('nominal') || h.includes('amount') || h.includes('jumlah'));

    if (idxDate === -1 || idxDesc === -1 || idxType === -1 || idxAmt === -1) {
      return {
        rows: [],
        error: 'Header CSV wajib memuat kolom: Tanggal, Keterangan, Tipe (Debit/Kredit), dan Nominal.',
      };
    }

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCSVLine(lines[i]);
      const rawDate = cols[idxDate] || '';
      const rawDesc = cols[idxDesc] || '';
      const rawType = (cols[idxType] || '').toUpperCase();
      const rawAmt = (cols[idxAmt] || '').replace(/[^0-9.,-]/g, '').replace(/\./g, '').replace(',', '.');

      const parsedDate = normalizeDate(rawDate);
      const parsedAmount = parseFloat(rawAmt);
      let mappedType = null;
      if (['DEBIT', 'DB', 'EXPENSE', 'KELUAR', 'OUT'].includes(rawType)) mappedType = 'EXPENSE';
      if (['KREDIT', 'CREDIT', 'CR', 'INCOME', 'MASUK', 'IN'].includes(rawType)) mappedType = 'INCOME';

      const errors = [];
      if (!parsedDate) errors.push('Tanggal tidak valid');
      if (!rawDesc) errors.push('Keterangan kosong');
      if (!mappedType) errors.push('Tipe harus Debit/Kredit');
      if (!parsedAmount || parsedAmount <= 0 || Number.isNaN(parsedAmount)) errors.push('Nominal harus > 0');

      rows.push({
        lineNumber: i + 1,
        rawDate,
        transaction_date: parsedDate,
        description: rawDesc,
        rawType: cols[idxType] || '-',
        transaction_type: mappedType,
        amount: Number.isFinite(parsedAmount) ? Math.round(parsedAmount) : 0,
        isValid: errors.length === 0,
        errorReason: errors.join(', '),
      });
    }

    return { rows, error: null };
  }

  function exportTransactionsToCSV(transactions, accountsMap, categoriesMap) {
    const header = ['Tanggal', 'Tipe', 'Dompet Sumber', 'Dompet Tujuan', 'Kategori', 'Keterangan', 'Nominal', 'Sumber Input'];
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = [header.map(escapeCell).join(',')];
    transactions.forEach((tx) => {
      const acc = accountsMap[tx.account_id]?.name || '-';
      const toAcc = tx.to_account_id ? (accountsMap[tx.to_account_id]?.name || '-') : '-';
      const cat = tx.category_id ? (categoriesMap[tx.category_id]?.name || '-') : (tx.transaction_type === 'TRANSFER' ? 'Transfer Antar Dompet' : '-');
      lines.push([
        tx.transaction_date,
        tx.transaction_type,
        acc,
        toAcc,
        cat,
        tx.description || '',
        tx.amount,
        tx.import_source || 'MANUAL',
      ].map(escapeCell).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `catatkas-laporan-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return {
    simulateReceiptOCR,
    getSampleCSVContent,
    parseMutationCSV,
    exportTransactionsToCSV,
  };
})();
