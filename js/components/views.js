/**
 * js/components/views.js
 * Merender 4 tampilan utama CatatKas:
 * 1. Ringkasan (KPI, Grafik Donat & Batang, Snapshot Anggaran, Transaksi Terbaru)
 * 2. Transaksi (Filter real-time, Pencarian, Tabel/Kartu Ledger, Ekspor CSV)
 * 3. Anggaran (Batas Bulanan per Kategori, Alert <80% / 80-99% / >=100%, Kelola Kategori)
 * 4. Dompet (Kartu Dompet Virtual, Tambah/Edit/Transfer, Sebaran Saldo)
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Views = (function () {
  // Filter state lokal untuk tab Transaksi
  const txFilterState = {
    search: '',
    type: 'ALL',
    accountId: 'ALL',
    source: 'ALL',
    periodScope: 'ACTIVE_MONTH', // ACTIVE_MONTH | ALL_TIME
  };

  function getImportBadge(source) {
    if (source === 'OCR') {
      return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30">OCR</span>`;
    }
    if (source === 'CSV') {
      return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/30">CSV</span>`;
    }
    return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">MANUAL</span>`;
  }

  function renderTransactionRow(tx, accountsMap, categoriesMap, compact = false) {
    const Fmt = window.CatatKas.Formatters;
    const acc = accountsMap[tx.account_id];
    const toAcc = tx.to_account_id ? accountsMap[tx.to_account_id] : null;
    const cat = tx.category_id ? categoriesMap[tx.category_id] : null;

    let amountClass = 'text-slate-900 dark:text-slate-100';
    let amountPrefix = '';
    let iconBg = 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400';
    let iconSvg = `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" /></svg>`;

    if (tx.transaction_type === 'INCOME') {
      amountClass = 'text-emerald-600 dark:text-emerald-400';
      amountPrefix = '+ ';
      iconBg = 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400';
      iconSvg = `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" /></svg>`;
    } else if (tx.transaction_type === 'EXPENSE') {
      amountClass = 'text-rose-600 dark:text-rose-400';
      amountPrefix = '- ';
      iconBg = 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400';
      iconSvg = `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" /></svg>`;
    }

    const walletLabel = tx.transaction_type === 'TRANSFER'
      ? `${Fmt.escapeHtml(acc?.name || 'Dompet')} &rarr; ${Fmt.escapeHtml(toAcc?.name || 'Tujuan')}`
      : Fmt.escapeHtml(acc?.name || 'Dompet');

    const categoryBadge = tx.transaction_type === 'TRANSFER'
      ? `<span class="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 px-2 py-0.5 rounded-full">Transfer Dompet</span>`
      : `<span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
           <span class="w-2 h-2 rounded-full" style="background-color:${Fmt.escapeHtml(cat?.color_hex || '#94a3b8')}"></span>
           ${Fmt.escapeHtml(cat?.name || 'Tanpa Kategori')}
         </span>`;

    const receiptBtn = tx.receipt_image
      ? `<button type="button" data-action="view-receipt" data-id="${tx.id}" class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline" title="Lihat Struk">
           <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" /></svg>
           Struk
         </button>`
      : '';

    return `
      <div class="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 ${compact ? 'py-3' : 'py-3.5'} hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
        <div class="flex items-start sm:items-center gap-3.5 min-w-0">
          <div class="w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            ${iconSvg}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${Fmt.escapeHtml(tx.description || Fmt.getTransactionTypeLabel(tx.transaction_type))}</p>
              ${getImportBadge(tx.import_source)}
              ${receiptBtn}
            </div>
            <div class="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
              <span>${Fmt.formatDateID(tx.transaction_date)}</span>
              <span>&bull;</span>
              <span class="font-medium text-slate-600 dark:text-slate-300">${walletLabel}</span>
              <span>&bull;</span>
              ${categoryBadge}
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
          <span class="font-mono-num text-sm font-bold ${amountClass}">
            ${amountPrefix}${Fmt.formatRupiah(tx.amount)}
          </span>
          ${compact ? '' : `
            <div class="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button type="button" data-action="edit-tx" data-id="${tx.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit Transaksi">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
              </button>
              <button type="button" data-action="delete-tx" data-id="${tx.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus Transaksi">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
              </button>
            </div>
          `}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 1. TAB RINGKASAN (OVERVIEW DASHBOARD)
  // =========================================================================
  function renderRingkasan() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const { month, year } = state.activePeriod;
    const summary = Store.getSummaryForPeriod(month, year);
    const budgets = Store.getBudgetsWithProgress(month, year);
    const breakdown = Store.getExpenseBreakdown(month, year);
    const recentTxs = Store.getPeriodTransactions(month, year).slice(0, 6);
    const accountsMap = Store.getAccountsMap();
    const categoriesMap = Store.getCategoriesMap();

    const budgetPct = summary.totalBudgetLimit > 0
      ? Math.round((summary.totalBudgetSpent / summary.totalBudgetLimit) * 100)
      : 0;

    return `
      <div class="space-y-6">
        <!-- KPI Cards Grid -->
        <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <!-- Total Kekayaan Bersih -->
          <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Kekayaan Bersih</span>
              <span class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6" /></svg>
              </span>
            </div>
            <p class="mt-3 font-mono-num text-2xl font-bold tracking-tight text-slate-900 dark:text-white">${Fmt.formatRupiah(summary.totalNetWorth)}</p>
            <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Akumulasi dari <span class="font-semibold text-slate-700 dark:text-slate-200">${state.accounts.length} dompet aktif</span></p>
          </div>

          <!-- Pemasukan Bulan Ini -->
          <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pemasukan (${Fmt.formatMonthYear(month, year)})</span>
              <span class="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" /></svg>
              </span>
            </div>
            <p class="mt-3 font-mono-num text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">${Fmt.formatRupiah(summary.totalIncome)}</p>
            <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Tidak termasuk transfer antar-dompet</p>
          </div>

          <!-- Pengeluaran Bulan Ini -->
          <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pengeluaran (${Fmt.formatMonthYear(month, year)})</span>
              <span class="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" /></svg>
              </span>
            </div>
            <p class="mt-3 font-mono-num text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">${Fmt.formatRupiah(summary.totalExpense)}</p>
            <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Arus kas bersih:
              <span class="font-mono-num font-semibold ${summary.netCashflow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">
                ${summary.netCashflow >= 0 ? '+' : ''}${Fmt.formatCompactRupiah(summary.netCashflow)}
              </span>
            </p>
          </div>

          <!-- Sisa Anggaran Bulanan -->
          <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Realisasi Anggaran</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${budgetPct >= 100 ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' : budgetPct >= 80 ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'}">${budgetPct}%</span>
            </div>
            <p class="mt-3 font-mono-num text-2xl font-bold tracking-tight text-slate-900 dark:text-white">${Fmt.formatRupiah(Math.max(summary.remainingBudget, 0))}</p>
            <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              ${summary.totalBudgetLimit > 0 ? `Sisa dari batas ${Fmt.formatCompactRupiah(summary.totalBudgetLimit)}` : 'Belum ada anggaran di bulan ini'}
            </p>
          </div>
        </section>

        <!-- Charts Row -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Doughnut Chart: Proporsi Pengeluaran -->
          <div class="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">Proporsi Pengeluaran</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Distribusi per kategori bulan ${Fmt.formatMonthYear(month, year)}</p>
              </div>
              <button type="button" data-nav="anggaran" class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">Cek Anggaran &rarr;</button>
            </div>

            ${breakdown.length === 0 ? `
              <div class="flex-1 flex flex-col items-center justify-center py-10 text-center">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                  <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" /></svg>
                </div>
                <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">Belum ada pengeluaran</p>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Catat transaksi atau scan struk untuk melihat grafik.</p>
              </div>
            ` : `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center flex-1">
                <div class="relative h-52">
                  <canvas id="chart-expense-doughnut"></canvas>
                  <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total Keluar</span>
                    <span class="font-mono-num text-sm font-bold text-slate-900 dark:text-white mt-0.5">${Fmt.formatCompactRupiah(summary.totalExpense)}</span>
                  </div>
                </div>
                <div class="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  ${breakdown.map((item) => {
                    const pct = summary.totalExpense > 0 ? Math.round((item.total / summary.totalExpense) * 100) : 0;
                    return `
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(item.color)}"></span>
                          <span class="truncate font-medium text-slate-700 dark:text-slate-300">${Fmt.escapeHtml(item.name)}</span>
                        </div>
                        <div class="text-right shrink-0">
                          <span class="font-mono-num font-semibold text-slate-900 dark:text-white">${pct}%</span>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `}
          </div>

          <!-- Bar Chart: Arus Kas 6 Bulan -->
          <div class="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col">
            <div class="flex items-center justify-between mb-3">
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">Perbandingan Arus Kas Bulanan</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Tren pemasukan vs pengeluaran 6 bulan terakhir</p>
              </div>
            </div>
            <div class="relative h-60 flex-1">
              <canvas id="chart-cashflow-bar"></canvas>
            </div>
          </div>
        </section>

        <!-- Bottom Grid: Budget Alert Snapshot & Recent Transactions -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Budget Progress Snapshot -->
          <div class="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div class="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">Pantauan Anggaran Prioritas</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Peringatan otomatis saat pemakaian &ge; 80%</p>
              </div>
              <button type="button" data-nav="anggaran" class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">Kelola &rarr;</button>
            </div>
            <div class="p-5 space-y-4 flex-1">
              ${budgets.length === 0 ? `
                <div class="text-center py-6">
                  <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Belum ada batas anggaran untuk bulan ini.</p>
                  <button type="button" data-action="open-budget-modal" class="mt-3 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700">+ Tambah Anggaran</button>
                </div>
              ` : budgets.slice(0, 4).map((b) => `
                <div>
                  <div class="flex items-center justify-between text-xs mb-1.5">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(b.category.color_hex)}"></span>
                      <span class="font-semibold text-slate-800 dark:text-slate-200 truncate">${Fmt.escapeHtml(b.category.name)}</span>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <span class="font-mono-num font-bold ${b.textClass}">${Math.round(b.pct)}%</span>
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${b.badgeClass}">${b.label}</span>
                    </div>
                  </div>
                  <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div class="h-full rounded-full budget-progress-fill ${b.barClass}" style="width: ${Math.min(b.pct, 100)}%"></div>
                  </div>
                  <div class="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
                    <span>Terpakai: ${Fmt.formatRupiah(b.spent)}</span>
                    <span>Batas: ${Fmt.formatRupiah(b.amount_limit)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Recent Transactions -->
          <div class="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div class="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">Transaksi Terbaru</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Aktivitas tercatat pada ${Fmt.formatMonthYear(month, year)}</p>
              </div>
              <button type="button" data-nav="transaksi" class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">Lihat Semua &rarr;</button>
            </div>
            <div class="flex-1">
              ${recentTxs.length === 0 ? `
                <div class="p-8 text-center">
                  <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Belum ada transaksi di periode ini.</p>
                </div>
              ` : recentTxs.map((tx) => renderTransactionRow(tx, accountsMap, categoriesMap, true)).join('')}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // =========================================================================
  // 2. TAB TRANSAKSI (REAL-TIME SEARCH, FILTER & CSV EXPORT)
  // =========================================================================
  function getFilteredTransactions() {
    const Store = window.CatatKas.Store;
    const state = Store.getState();
    const { month, year } = state.activePeriod;
    const accountsMap = Store.getAccountsMap();
    const categoriesMap = Store.getCategoriesMap();

    let list = txFilterState.periodScope === 'ACTIVE_MONTH'
      ? Store.getPeriodTransactions(month, year)
      : [...state.transactions].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at));

    if (txFilterState.type !== 'ALL') {
      list = list.filter((t) => t.transaction_type === txFilterState.type);
    }
    if (txFilterState.accountId !== 'ALL') {
      list = list.filter((t) => t.account_id === txFilterState.accountId || t.to_account_id === txFilterState.accountId);
    }
    if (txFilterState.source !== 'ALL') {
      list = list.filter((t) => (t.import_source || 'MANUAL') === txFilterState.source);
    }
    if (txFilterState.search.trim()) {
      const q = txFilterState.search.trim().toLowerCase();
      list = list.filter((t) => {
        const desc = (t.description || '').toLowerCase();
        const accName = (accountsMap[t.account_id]?.name || '').toLowerCase();
        const toAccName = (accountsMap[t.to_account_id]?.name || '').toLowerCase();
        const catName = (categoriesMap[t.category_id]?.name || '').toLowerCase();
        return desc.includes(q) || accName.includes(q) || toAccName.includes(q) || catName.includes(q);
      });
    }
    return list;
  }

  function renderTransaksi() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const { month, year } = state.activePeriod;
    const accountsMap = Store.getAccountsMap();
    const categoriesMap = Store.getCategoriesMap();
    const filtered = getFilteredTransactions();

    const sumIn = filtered.filter((t) => t.transaction_type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const sumOut = filtered.filter((t) => t.transaction_type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);

    return `
      <div class="space-y-5">
        <!-- Filter & Action Toolbar -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <!-- Real-time Search -->
            <div class="relative flex-1">
              <svg class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input id="tx-search-input" type="text" value="${Fmt.escapeHtml(txFilterState.search)}" placeholder="Cari deskripsi, merchant, kategori, atau nama dompet..." class="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40" />
            </div>

            <!-- Automation & Export Buttons -->
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-action="open-ocr" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                <svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /></svg>
                Scan Struk OCR
              </button>
              <button type="button" data-action="open-csv" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                <svg class="w-4 h-4 text-sky-600 dark:text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" /></svg>
                Impor CSV
              </button>
              <button type="button" id="btn-export-csv" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
                Ekspor CSV
              </button>
            </div>
          </div>

          <!-- Filter Selects -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <select id="tx-filter-type" class="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="ALL" ${txFilterState.type === 'ALL' ? 'selected' : ''}>Semua Tipe</option>
              <option value="EXPENSE" ${txFilterState.type === 'EXPENSE' ? 'selected' : ''}>Pengeluaran</option>
              <option value="INCOME" ${txFilterState.type === 'INCOME' ? 'selected' : ''}>Pemasukan</option>
              <option value="TRANSFER" ${txFilterState.type === 'TRANSFER' ? 'selected' : ''}>Transfer Antar-Dompet</option>
            </select>

            <select id="tx-filter-account" class="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="ALL" ${txFilterState.accountId === 'ALL' ? 'selected' : ''}>Semua Dompet</option>
              ${state.accounts.map((a) => `<option value="${a.id}" ${txFilterState.accountId === a.id ? 'selected' : ''}>${Fmt.escapeHtml(a.name)}</option>`).join('')}
            </select>

            <select id="tx-filter-source" class="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="ALL" ${txFilterState.source === 'ALL' ? 'selected' : ''}>Semua Sumber</option>
              <option value="MANUAL" ${txFilterState.source === 'MANUAL' ? 'selected' : ''}>Input Manual</option>
              <option value="OCR" ${txFilterState.source === 'OCR' ? 'selected' : ''}>Scan Struk (OCR)</option>
              <option value="CSV" ${txFilterState.source === 'CSV' ? 'selected' : ''}>Impor Mutasi (CSV)</option>
            </select>

            <select id="tx-filter-scope" class="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none">
              <option value="ACTIVE_MONTH" ${txFilterState.periodScope === 'ACTIVE_MONTH' ? 'selected' : ''}>Periode ${Fmt.formatMonthYear(month, year)}</option>
              <option value="ALL_TIME" ${txFilterState.periodScope === 'ALL_TIME' ? 'selected' : ''}>Semua Riwayat Waktu</option>
            </select>
          </div>
        </div>

        <!-- Summary Strip -->
        <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-xs">
          <span class="font-medium text-slate-600 dark:text-slate-400">Menampilkan <strong class="text-slate-900 dark:text-white">${filtered.length}</strong> transaksi terfilter</span>
          <div class="flex items-center gap-4 font-mono-num">
            <span class="text-emerald-600 dark:text-emerald-400 font-semibold">Masuk: +${Fmt.formatRupiah(sumIn)}</span>
            <span class="text-rose-600 dark:text-rose-400 font-semibold">Keluar: -${Fmt.formatRupiah(sumOut)}</span>
          </div>
        </div>

        <!-- Transactions List -->
        <div id="tx-list-container" class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          ${renderTransactionListInner(filtered, accountsMap, categoriesMap)}
        </div>
      </div>
    `;
  }

  function renderTransactionListInner(filtered, accountsMap, categoriesMap) {
    if (filtered.length === 0) {
      return `
        <div class="p-12 text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
          </div>
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">Tidak ada transaksi yang cocok</p>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Coba ubah kata kunci pencarian atau reset filter Anda.</p>
        </div>
      `;
    }
    return filtered.map((tx) => renderTransactionRow(tx, accountsMap, categoriesMap, false)).join('');
  }

  // =========================================================================
  // 3. TAB ANGGARAN (BUDGETING & ALERTS + CUSTOM CATEGORIES)
  // =========================================================================
  function renderAnggaran() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const { month, year } = state.activePeriod;
    const budgets = Store.getBudgetsWithProgress(month, year);
    const totalLimit = budgets.reduce((s, b) => s + b.amount_limit, 0);
    const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
    const overallStatus = Fmt.getBudgetStatus(totalSpent, totalLimit);

    const expenseCats = state.categories.filter((c) => c.transaction_type === 'EXPENSE');
    const incomeCats = state.categories.filter((c) => c.transaction_type === 'INCOME');

    return `
      <div class="space-y-6">
        <!-- Header & Overall Budget Summary -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2.5">
                <h2 class="text-base font-bold text-slate-900 dark:text-white">Anggaran Bulan ${Fmt.formatMonthYear(month, year)}</h2>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${overallStatus.badgeClass}">${overallStatus.label}</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Total terpakai <strong class="font-mono-num text-slate-800 dark:text-slate-200">${Fmt.formatRupiah(totalSpent)}</strong> dari batas total <strong class="font-mono-num text-slate-800 dark:text-slate-200">${Fmt.formatRupiah(totalLimit)}</strong>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-action="open-category-modal" class="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
                + Kategori Kustom
              </button>
              <button type="button" data-action="open-budget-modal" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 transition-colors">
                + Atur Anggaran
              </button>
            </div>
          </div>

          <!-- Overall Bar -->
          <div class="mt-4">
            <div class="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full rounded-full budget-progress-fill ${overallStatus.barClass}" style="width: ${Math.min(overallStatus.pct, 100)}%"></div>
            </div>
            <!-- Legend 3 Tingkat Peringatan PRD 4.4 -->
            <div class="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Aman (&lt; 80%)</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Peringatan Dini (80% - 99%)</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Melebihi Batas / Overbudget (&ge; 100%)</span>
            </div>
          </div>
        </div>

        <!-- Budget Cards Grid -->
        ${budgets.length === 0 ? `
          <div class="bg-white dark:bg-slate-900 rounded-2xl p-10 border border-slate-200/80 dark:border-slate-800 text-center">
            <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">Belum ada anggaran di ${Fmt.formatMonthYear(month, year)}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Tetapkan batas pengeluaran per kategori agar tidak mengalami kebocoran anggaran.</p>
            <button type="button" data-action="open-budget-modal" class="mt-4 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700">+ Tambah Anggaran Pertama</button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            ${budgets.map((b) => `
              <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border ${b.status === 'OVERBUDGET' ? 'border-rose-300 dark:border-rose-500/40' : b.status === 'WARNING' ? 'border-amber-300 dark:border-amber-500/40' : 'border-slate-200/80 dark:border-slate-800'} shadow-sm flex flex-col justify-between">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(b.category.color_hex)}"></span>
                      <h3 class="text-sm font-bold text-slate-900 dark:text-white truncate">${Fmt.escapeHtml(b.category.name)}</h3>
                    </div>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${b.badgeClass}">${b.label}</span>
                  </div>

                  <div class="mt-4 flex items-baseline justify-between">
                    <span class="font-mono-num text-lg font-bold text-slate-900 dark:text-white">${Fmt.formatRupiah(b.spent)}</span>
                    <span class="font-mono-num text-xs font-semibold ${b.textClass}">${Math.round(b.pct)}%</span>
                  </div>

                  <div class="mt-2 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div class="h-full rounded-full budget-progress-fill ${b.barClass}" style="width: ${Math.min(b.pct, 100)}%"></div>
                  </div>
                </div>

                <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span class="text-slate-500 dark:text-slate-400">Batas: <strong class="font-mono-num text-slate-700 dark:text-slate-200">${Fmt.formatRupiah(b.amount_limit)}</strong></span>
                    <p class="text-[11px] mt-0.5 ${b.remaining < 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}">
                      ${b.remaining >= 0 ? `Sisa ${Fmt.formatRupiah(b.remaining)}` : `Melebihi ${Fmt.formatRupiah(Math.abs(b.remaining))}`}
                    </p>
                  </div>
                  <div class="flex items-center gap-1">
                    <button type="button" data-action="edit-budget" data-id="${b.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800" title="Ubah Batas">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
                    </button>
                    <button type="button" data-action="delete-budget" data-id="${b.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus Anggaran">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                    </button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}

        <!-- Daftar Kategori Aktif -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Daftar Kategori Transaksi</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Kategori kustom milik Anda untuk mengelompokkan pemasukan &amp; pengeluaran</p>
            </div>
            <button type="button" data-action="manage-categories" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors self-start sm:self-auto shrink-0">
              <svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
              </svg>
              <span>Ubah / Kelola Kategori</span>
            </button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-2">Pengeluaran (${expenseCats.length})</p>
              <div class="flex flex-wrap gap-2">
                ${expenseCats.length === 0 ? `<p class="text-xs text-slate-400">Belum ada kategori pengeluaran.</p>` : expenseCats.map((c) => `
                  <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(c.color_hex)}"></span>
                    <span>${Fmt.escapeHtml(c.name)}</span>
                  </span>
                `).join('')}
              </div>
            </div>
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">Pemasukan (${incomeCats.length})</p>
              <div class="flex flex-wrap gap-2">
                ${incomeCats.length === 0 ? `<p class="text-xs text-slate-400">Belum ada kategori pemasukan.</p>` : incomeCats.map((c) => `
                  <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(c.color_hex)}"></span>
                    <span>${Fmt.escapeHtml(c.name)}</span>
                  </span>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 4. TAB DOMPET (VIRTUAL WALLETS & TRANSFER)
  // =========================================================================
  function renderDompet() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const totalNetWorth = state.accounts.reduce((sum, a) => sum + Number(a.balance), 0);

    return `
      <div class="space-y-6">
        <!-- Header Dompet -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Saldo Seluruh Dompet</p>
            <h2 class="mt-1 font-mono-num text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">${Fmt.formatRupiah(totalNetWorth)}</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Saldo diperbarui secara otomatis & atomik setiap kali transaksi atau transfer terjadi.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" data-action="open-transfer" class="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
              Transfer Antar-Dompet
            </button>
            <button type="button" data-action="open-account-modal" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 transition-colors">
              + Tambah Dompet
            </button>
          </div>
        </div>

        <!-- Virtual Wallet Cards Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          ${state.accounts.map((acc) => {
            const sharePct = totalNetWorth > 0 ? Math.max(0, Math.round((acc.balance / totalNetWorth) * 100)) : 0;
            const txCount = state.transactions.filter((t) => t.account_id === acc.id || t.to_account_id === acc.id).length;
            return `
              <div class="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col">
                <!-- Visual Card Top -->
                <div class="wallet-card-${Fmt.escapeHtml(acc.card_color || 'blue')} p-5 text-white relative overflow-hidden">
                  <div class="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/10"></div>
                  <div class="absolute -right-3 -bottom-10 w-24 h-24 rounded-full bg-white/10"></div>

                  <div class="relative flex items-start justify-between">
                    <div>
                      <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-sm">
                        ${Fmt.getAccountTypeLabel(acc.account_type)}
                      </span>
                      <h3 class="mt-2.5 text-lg font-bold tracking-tight">${Fmt.escapeHtml(acc.name)}</h3>
                    </div>
                    <span class="font-mono-num text-[11px] opacity-80">&bull;&bull;&bull;&bull; ${Fmt.escapeHtml(acc.id.slice(-4).toUpperCase())}</span>
                  </div>

                  <div class="relative mt-6">
                    <p class="text-[11px] uppercase tracking-wider opacity-80">Saldo Tersedia</p>
                    <p class="font-mono-num text-2xl font-extrabold mt-0.5">${Fmt.formatRupiah(acc.balance)}</p>
                  </div>
                </div>

                <!-- Card Footer Actions -->
                <div class="p-4 flex items-center justify-between text-xs bg-white dark:bg-slate-900">
                  <div class="text-slate-500 dark:text-slate-400">
                    <span><strong class="text-slate-800 dark:text-slate-200">${sharePct}%</strong> dari aset</span>
                    <span class="mx-1.5">&bull;</span>
                    <span>${txCount} transaksi</span>
                  </div>
                  <div class="flex items-center gap-1">
                    <button type="button" data-action="quick-tx-wallet" data-id="${acc.id}" class="px-2.5 py-1 rounded-lg font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10" title="Catat Transaksi di Dompet Ini">
                      + Catat
                    </button>
                    <button type="button" data-action="edit-account" data-id="${acc.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit Dompet">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
                    </button>
                    <button type="button" data-action="delete-account" data-id="${acc.id}" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10" title="Hapus Dompet">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  return {
    txFilterState,
    getFilteredTransactions,
    renderTransactionListInner,
    renderRingkasan,
    renderTransaksi,
    renderAnggaran,
    renderDompet,
  };
})();
