/**
 * js/app.js
 * Bootstrap utama aplikasi Frontend CatatKas:
 * - Manajemen navigasi tab (Ringkasan, Transaksi, Anggaran, Dompet)
 * - Sinkronisasi Dark Mode / Light Mode + refresh warna Chart.js
 * - Banner peringatan dini anggaran (>= 80%) di atas dasbor
 * - Delegasi event tombol aksi & filter real-time
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.App = (function () {
  let activeTab = 'ringkasan';

  const PAGE_META = {
    ringkasan: {
      title: 'Ringkasan Keuangan',
      subtitle: 'Pantau arus kas, saldo dompet, dan batas anggaran bulanan Anda',
    },
    transaksi: {
      title: 'Riwayat Transaksi',
      subtitle: 'Cari transaksi real-time, filter tipe/sumber, impor & ekspor CSV',
    },
    anggaran: {
      title: 'Anggaran Bulanan',
      subtitle: 'Atur batas pengeluaran per kategori dengan peringatan dini 80%',
    },
    dompet: {
      title: 'Dompet Virtual',
      subtitle: 'Kelola rekening bank, e-wallet, uang tunai, dan transfer antar-dompet',
    },
  };

  function showToast(message, type = 'success') {
    const root = document.getElementById('toast-root');
    if (!root) return;

    const palette = {
      success: 'bg-emerald-600 text-white',
      warning: 'bg-amber-500 text-slate-950',
      error: 'bg-rose-600 text-white',
      info: 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900',
    };

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold animate-ck-modal ${palette[type] || palette.info}`;
    toast.innerHTML = `<span>${window.CatatKas.Formatters.escapeHtml(message)}</span>`;
    root.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function updateNavHighlight() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      const active = btn.dataset.nav === activeTab;
      btn.className = active
        ? 'nav-item w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 transition-all'
        : 'nav-item w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-all';
    });

    document.querySelectorAll('.mobile-nav-item').forEach((btn) => {
      const active = btn.dataset.nav === activeTab;
      btn.className = active
        ? 'mobile-nav-item flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/10'
        : 'mobile-nav-item flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold text-slate-500 dark:text-slate-400';
    });

    const meta = PAGE_META[activeTab] || PAGE_META.ringkasan;
    const titleEl = document.getElementById('header-page-title');
    const subEl = document.getElementById('header-page-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;
  }

  function renderPeriodSelectors() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const { month, year } = Store.getState().activePeriod;
    const activeKey = `${year}-${String(month).padStart(2, '0')}`;
    const periods = Store.getAvailablePeriods();

    const optionsHtml = periods
      .map((p) => `<option value="${p.key}" ${p.key === activeKey ? 'selected' : ''}>${Fmt.formatMonthYear(p.month, p.year)}</option>`)
      .join('');

    ['global-period-select', 'mobile-period-select'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = optionsHtml;
    });
  }

  function renderWarningBanner() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const { month, year } = Store.getState().activePeriod;
    const budgets = Store.getBudgetsWithProgress(month, year);

    const overList = budgets.filter((b) => b.status === 'OVERBUDGET');
    const warnList = budgets.filter((b) => b.status === 'WARNING');
    const alertCount = overList.length + warnList.length;

    const sidebarBadge = document.getElementById('sidebar-budget-badge');
    if (sidebarBadge) {
      if (alertCount > 0) {
        sidebarBadge.textContent = `${alertCount}`;
        sidebarBadge.classList.remove('hidden');
      } else {
        sidebarBadge.classList.add('hidden');
      }
    }

    const bannerEl = document.getElementById('global-warning-banner');
    if (!bannerEl) return;

    if (alertCount === 0) {
      bannerEl.classList.add('hidden');
      bannerEl.innerHTML = '';
      return;
    }

    const isOver = overList.length > 0;
    const highlightedNames = [...overList, ...warnList]
      .slice(0, 3)
      .map((b) => `<strong>${Fmt.escapeHtml(b.category.name)} (${Math.round(b.pct)}%)</strong>`)
      .join(', ');

    bannerEl.classList.remove('hidden');
    bannerEl.innerHTML = `
      <div class="max-w-7xl mx-auto rounded-2xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
        isOver
          ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
          : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
      }">
        <div class="flex items-start sm:items-center gap-2.5 text-xs">
          <svg class="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${isOver ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <span>
            <strong class="font-bold">${isOver ? 'Peringatan Overbudget:' : 'Peringatan Dini Anggaran:'}</strong>
            ${highlightedNames} ${alertCount > 3 ? `dan ${alertCount - 3} kategori lainnya` : ''} telah mencapai batas aman &ge; 80%.
          </span>
        </div>
        <button type="button" data-nav="anggaran" class="text-xs font-bold underline underline-offset-2 shrink-0 self-start sm:self-center">
          Lihat Detail Anggaran &rarr;
        </button>
      </div>
    `;
  }

  function updateConnectionUI() {
    const Store = window.CatatKas.Store;
    const conn = Store.getConnectionInfo();
    const titleEl = document.getElementById('sidebar-mode-title');
    const badgeEl = document.getElementById('sidebar-mode-badge');
    const descEl = document.getElementById('sidebar-mode-desc');
    const authBtn = document.getElementById('btn-auth-preview');
    const resetBtn = document.getElementById('btn-reset-demo');
    const headerLogoutBtn = document.getElementById('header-btn-logout');
    const userInitialsEl = document.getElementById('header-user-initials');
    const userNameEl = document.getElementById('header-username');

    const displayName = conn.user?.fullName || conn.user?.username || 'Raka P.';
    const initials = displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'CK';

    if (userInitialsEl) userInitialsEl.textContent = initials;
    if (userNameEl) userNameEl.textContent = conn.isDemo ? `${displayName} (Demo)` : displayName;

    if (conn.mode === 'BACKEND' && !conn.isDemo) {
      if (titleEl) titleEl.textContent = 'Akun Aktif';
      if (badgeEl) {
        badgeEl.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
        badgeEl.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Database`;
      }
      if (descEl) descEl.textContent = `Masuk sebagai @${conn.user?.username || 'user'}. Data tersimpan permanen.`;
      if (authBtn) authBtn.textContent = 'Ganti Akun';
      if (resetBtn) {
        resetBtn.textContent = 'Keluar';
        resetBtn.title = 'Keluar ke halaman Login';
      }
      if (headerLogoutBtn) headerLogoutBtn.classList.remove('hidden');
    } else {
      if (titleEl) titleEl.textContent = 'Mode Demo (/demo)';
      if (badgeEl) {
        badgeEl.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
        badgeEl.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Demo`;
      }
      if (descEl) descEl.innerHTML = 'Simulasi offline (<code class="font-mono-num text-[10px]">localStorage</code>). Masuk untuk memakai data asli.';
      if (authBtn) authBtn.textContent = 'Login Asli';
      if (resetBtn) {
        resetBtn.textContent = 'Reset';
        resetBtn.title = 'Kembalikan data demo awal';
      }
      if (headerLogoutBtn) headerLogoutBtn.classList.add('hidden');
    }
  }

  function renderMainView() {
    const main = document.getElementById('main-view');
    const Views = window.CatatKas.Views;
    const Charts = window.CatatKas.Charts;
    if (!main) return;

    Charts.destroyAll();

    if (activeTab === 'ringkasan') {
      main.innerHTML = Views.renderRingkasan();
      Charts.renderDashboardCharts();
    } else if (activeTab === 'transaksi') {
      main.innerHTML = Views.renderTransaksi();
      bindTransactionFilterEvents();
    } else if (activeTab === 'anggaran') {
      main.innerHTML = Views.renderAnggaran();
    } else if (activeTab === 'dompet') {
      main.innerHTML = Views.renderDompet();
    }

    updateNavHighlight();
    renderPeriodSelectors();
    renderWarningBanner();
    updateConnectionUI();
  }

  function bindTransactionFilterEvents() {
    const Views = window.CatatKas.Views;
    const Store = window.CatatKas.Store;
    const Parsers = window.CatatKas.Parsers;

    const refreshFilteredOnly = () => {
      const container = document.getElementById('tx-list-container');
      if (!container) return;
      const filtered = Views.getFilteredTransactions();
      container.innerHTML = Views.renderTransactionListInner(
        filtered,
        Store.getAccountsMap(),
        Store.getCategoriesMap()
      );
    };

    document.getElementById('tx-search-input')?.addEventListener('input', (e) => {
      Views.txFilterState.search = e.target.value;
      refreshFilteredOnly();
    });

    document.getElementById('tx-filter-type')?.addEventListener('change', (e) => {
      Views.txFilterState.type = e.target.value;
      renderMainView();
    });

    document.getElementById('tx-filter-account')?.addEventListener('change', (e) => {
      Views.txFilterState.accountId = e.target.value;
      renderMainView();
    });

    document.getElementById('tx-filter-source')?.addEventListener('change', (e) => {
      Views.txFilterState.source = e.target.value;
      renderMainView();
    });

    document.getElementById('tx-filter-scope')?.addEventListener('change', (e) => {
      Views.txFilterState.periodScope = e.target.value;
      renderMainView();
    });

    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      const filtered = Views.getFilteredTransactions();
      if (filtered.length === 0) {
        showToast('Tidak ada transaksi untuk diekspor.', 'warning');
        return;
      }
      Parsers.exportTransactionsToCSV(filtered, Store.getAccountsMap(), Store.getCategoriesMap());
      showToast(`Berhasil mengekspor ${filtered.length} transaksi ke CSV.`, 'success');
    });
  }

  function setTab(tabName) {
    if (!PAGE_META[tabName]) return;
    activeTab = tabName;
    renderMainView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleTheme() {
    const html = document.documentElement;
    const nextDark = !html.classList.contains('dark');
    html.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('catatkas_theme', nextDark ? 'dark' : 'light');
    } catch (e) {}

    if (activeTab === 'ringkasan') {
      window.CatatKas.Charts.renderDashboardCharts();
    }
  }

  function bindGlobalEvents() {
    const Store = window.CatatKas.Store;
    const Modals = window.CatatKas.Modals;

    // Navigasi klik di seluruh dokumen (sidebar, bottom nav, link inline)
    document.addEventListener('click', async (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        e.preventDefault();
        setTab(navBtn.dataset.nav);
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset.action;
      const id = actionBtn.dataset.id;
      const state = Store.getState();

      if (action === 'open-ocr') Modals.openOCRModal();
      else if (action === 'open-csv') Modals.openCSVModal();
      else if (action === 'open-budget-modal') Modals.openBudgetModal(null);
      else if (action === 'open-category-modal') Modals.openCategoryModal(null);
      else if (action === 'manage-categories') Modals.openManageCategoriesModal(null);
      else if (action === 'open-account-modal') Modals.openAccountModal(null);
      else if (action === 'open-transfer') Modals.openTransactionModal({ defaultType: 'TRANSFER' });
      else if (action === 'quick-tx-wallet') Modals.openTransactionModal({ defaultAccountId: id });
      else if (action === 'edit-tx') {
        const tx = state.transactions.find((t) => t.id === id);
        if (tx) Modals.openTransactionModal({ tx });
      } else if (action === 'delete-tx') {
        if (window.confirm('Hapus transaksi ini? Saldo dompet akan otomatis dikembalikan.')) {
          const res = await Store.deleteTransaction(id);
          if (res && res.ok === false) showToast(res.reason, 'error');
          else showToast('Transaksi dihapus & saldo diperbarui.', 'info');
        }
      } else if (action === 'view-receipt') {
        const tx = state.transactions.find((t) => t.id === id);
        if (tx) Modals.openReceiptPreviewModal(tx);
      } else if (action === 'edit-budget') {
        const bdg = state.budgets.find((b) => b.id === id);
        if (bdg) Modals.openBudgetModal(bdg);
      } else if (action === 'delete-budget') {
        if (window.confirm('Hapus batas anggaran kategori ini?')) {
          const res = await Store.deleteBudget(id);
          if (res && res.ok === false) showToast(res.reason, 'error');
          else showToast('Anggaran dihapus.', 'info');
        }
      } else if (action === 'edit-account') {
        const acc = state.accounts.find((a) => a.id === id);
        if (acc) Modals.openAccountModal(acc);
      } else if (action === 'delete-account') {
        const res = await Store.deleteAccount(id);
        if (!res.ok) showToast(res.reason, 'warning');
        else showToast('Dompet berhasil dihapus.', 'info');
      }
    });

    // Period selectors
    ['global-period-select', 'mobile-period-select'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        const [y, m] = e.target.value.split('-').map(Number);
        Store.setPeriod(m, y);
      });
    });

    // Header & Sidebar quick buttons
    document.getElementById('header-btn-add-tx')?.addEventListener('click', () => Modals.openTransactionModal());
    document.getElementById('header-btn-ocr')?.addEventListener('click', () => Modals.openOCRModal());
    document.getElementById('sidebar-btn-ocr')?.addEventListener('click', () => Modals.openOCRModal());
    document.getElementById('mobile-btn-ocr')?.addEventListener('click', () => Modals.openOCRModal());
    document.getElementById('sidebar-btn-csv')?.addEventListener('click', () => Modals.openCSVModal());
    document.getElementById('mobile-btn-csv')?.addEventListener('click', () => Modals.openCSVModal());
    document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);
    const goToLoginPage = () => {
      window.location.href = window.location.protocol === 'file:' ? './login.html' : '/login/';
    };
    document.getElementById('btn-auth-preview')?.addEventListener('click', goToLoginPage);
    document.getElementById('header-user-pill')?.addEventListener('click', goToLoginPage);

    const handleLogoutOrReset = async () => {
      const conn = Store.getConnectionInfo();
      if (!conn.isDemo && conn.mode === 'BACKEND') {
        if (window.confirm('Keluar dari akun Anda sekarang?')) {
          await Store.logoutFromBackend();
          window.location.replace(window.location.protocol === 'file:' ? './login.html' : '/login/');
        }
        return;
      }
      if (window.confirm('Kembalikan seluruh data dompet, transaksi, dan anggaran demo ke kondisi awal?')) {
        Store.resetDemoData();
        showToast('Data demo berhasil direset ke kondisi awal.', 'info');
      }
    };

    document.getElementById('btn-reset-demo')?.addEventListener('click', handleLogoutOrReset);
    document.getElementById('header-btn-logout')?.addEventListener('click', async () => {
      if (window.confirm('Keluar dari akun Anda sekarang?')) {
        await Store.logoutFromBackend();
        window.location.replace(window.location.protocol === 'file:' ? './login.html' : '/login/');
      }
    });

    // Escape key closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        Modals.closeModal();
      }
    });
  }

  async function init() {
    const Store = window.CatatKas.Store;
    const bootLoader = document.getElementById('app-boot-loader');

    if (Store.isDemoRoute()) {
      Store.load();
      Store.subscribe(() => renderMainView());
      bindGlobalEvents();
      await Store.initConnection();
      if (bootLoader) bootLoader.classList.add('hidden');
      return;
    }

    // Halaman utama (/): wajib terautentikasi ke database; jika belum login langsung ke /login/
    const conn = await Store.initConnection();
    if (conn.redirectToLogin) {
      window.location.replace(window.location.protocol === 'file:' ? './login.html' : '/login/');
      return;
    }

    Store.subscribe(() => renderMainView());
    bindGlobalEvents();
    renderMainView();
    if (bootLoader) bootLoader.classList.add('hidden');
  }

  return {
    init,
    setTab,
    showToast,
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  window.CatatKas.App.init();
});
