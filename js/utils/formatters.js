/**
 * js/utils/formatters.js
 * Fungsi pemformatan mata uang IDR, tanggal Indonesia, label tipe, dan status anggaran.
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Formatters = (function () {
  const MONTH_NAMES_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  const MONTH_SHORT_ID = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];

  function formatRupiah(amount, withPrefix = true) {
    const num = Number(amount) || 0;
    const absVal = Math.abs(num);
    const formatted = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(absVal);
    const sign = num < 0 ? '-' : '';
    return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
  }

  function formatCompactRupiah(amount) {
    const num = Number(amount) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
    if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
    if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)} Rb`;
    return `${sign}Rp ${abs}`;
  }

  function formatDateID(dateStr) {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const year = parts[0];
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const monthName = MONTH_SHORT_ID[monthIdx] || parts[1];
    return `${day} ${monthName} ${year}`;
  }

  function formatMonthYear(month, year) {
    return `${MONTH_NAMES_ID[month - 1] || month} ${year}`;
  }

  function getAccountTypeLabel(type) {
    const map = {
      BANK: 'Rekening Bank',
      EWALLET: 'E-Wallet',
      CASH: 'Uang Tunai',
      INVESTMENT: 'Investasi',
    };
    return map[type] || type;
  }

  function getTransactionTypeLabel(type) {
    const map = {
      INCOME: 'Pemasukan',
      EXPENSE: 'Pengeluaran',
      TRANSFER: 'Transfer',
    };
    return map[type] || type;
  }

  /**
   * Sesuai PRD 4.4:
   * - Aman (< 80%): hijau
   * - Peringatan (80% - 99%): kuning
   * - Melebihi Batas (>= 100%): merah (Overbudget)
   */
  function getBudgetStatus(spent, limit) {
    if (!limit || limit <= 0) {
      return {
        pct: 0,
        status: 'SAFE',
        label: 'Belum diatur',
        badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
        barClass: 'bg-slate-400',
        textClass: 'text-slate-600 dark:text-slate-400',
      };
    }
    const pct = (spent / limit) * 100;
    if (pct >= 100) {
      return {
        pct,
        status: 'OVERBUDGET',
        label: 'Melebihi Batas',
        badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
        barClass: 'bg-rose-500',
        textClass: 'text-rose-600 dark:text-rose-400',
      };
    }
    if (pct >= 80) {
      return {
        pct,
        status: 'WARNING',
        label: 'Mendekati Batas',
        badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
        barClass: 'bg-amber-500',
        textClass: 'text-amber-600 dark:text-amber-400',
      };
    }
    return {
      pct,
      status: 'SAFE',
      label: 'Aman',
      badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  return {
    MONTH_NAMES_ID,
    MONTH_SHORT_ID,
    formatRupiah,
    formatCompactRupiah,
    formatDateID,
    formatMonthYear,
    getAccountTypeLabel,
    getTransactionTypeLabel,
    getBudgetStatus,
    escapeHtml,
  };
})();
