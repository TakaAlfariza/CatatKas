/**
 * js/state/store.js
 * Centralized store untuk CatatKas.
 * Mendukung 2 mode secara otomatis:
 * 1. BACKEND (Django + PostgreSQL/SQLite via js/services/api.js) saat terhubung & login
 * 2. LOCAL (localStorage) sebagai mode pratinjau offline / demo frontend
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Store = (function () {
  const STORAGE_KEY = 'catatkas_frontend_state_v1';
  let state = null;
  let mode = 'LOCAL'; // 'LOCAL' | 'BACKEND'
  let backendAvailable = false;
  let authenticated = false;
  const listeners = new Set();

  function generateId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
          state = parsed;
          return state;
        }
      }
    } catch (err) {
      console.warn('Gagal membaca localStorage CatatKas, memakai seedData:', err);
    }
    state = window.CatatKas.SeedData.getInitialData();
    save();
    return state;
  }

  function save() {
    if (mode !== 'LOCAL') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Gagal menyimpan state CatatKas ke localStorage:', err);
    }
  }

  function notify() {
    save();
    listeners.forEach((fn) => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    if (!state) load();
    return state;
  }

  function isDemoRoute() {
    const p = window.location.pathname || '';
    return (
      p === '/demo' ||
      p.startsWith('/demo/') ||
      window.location.protocol === 'file:' ||
      new URLSearchParams(window.location.search).get('demo') === '1'
    );
  }

  function getConnectionInfo() {
    return {
      mode,
      isDemo: isDemoRoute(),
      backendAvailable,
      authenticated,
      user: getState().user,
    };
  }

  async function syncFromBackend() {
    const Api = window.CatatKas.Api;
    const prevPeriod = state?.activePeriod || { month: 12, year: 2026 };
    const boot = await Api.fetchBootstrap();
    state = {
      user: boot.user,
      activePeriod: prevPeriod,
      accounts: boot.accounts || [],
      categories: boot.categories || [],
      transactions: boot.transactions || [],
      budgets: boot.budgets || [],
    };
    mode = 'BACKEND';
    authenticated = true;
    notify();
  }

  async function initConnection() {
    if (isDemoRoute()) {
      mode = 'LOCAL';
      authenticated = false;
      load();
      notify();
      return { ...getConnectionInfo(), redirectToLogin: false };
    }

    const Api = window.CatatKas.Api;
    if (!Api) {
      return { ...getConnectionInfo(), redirectToLogin: true };
    }

    const check = await Api.checkBackend();
    backendAvailable = Boolean(check && check.available);
    authenticated = Boolean(check && check.health && check.health.authenticated);

    if (backendAvailable && authenticated) {
      try {
        await syncFromBackend();
        return { ...getConnectionInfo(), redirectToLogin: false };
      } catch (err) {
        console.warn('Gagal bootstrap data dari backend:', err);
        authenticated = false;
      }
    }

    return { ...getConnectionInfo(), redirectToLogin: true };
  }

  async function loginToBackend(identifier, password) {
    const Api = window.CatatKas.Api;
    try {
      await Api.login(identifier, password);
      await syncFromBackend();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message || 'Login gagal.' };
    }
  }

  async function registerToBackend(payload) {
    const Api = window.CatatKas.Api;
    try {
      await Api.register(payload);
      await syncFromBackend();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message || 'Registrasi gagal.' };
    }
  }

  async function logoutFromBackend() {
    const Api = window.CatatKas.Api;
    try {
      if (Api) await Api.logout();
    } catch (e) {}
    authenticated = false;
  }

  function resetDemoData() {
    if (mode === 'BACKEND') return;
    state = window.CatatKas.SeedData.getInitialData();
    notify();
  }

  function setPeriod(month, year) {
    getState().activePeriod = { month: Number(month), year: Number(year) };
    notify();
  }

  // --- Helpers Map ---
  function getAccountsMap() {
    return Object.fromEntries(getState().accounts.map((a) => [a.id, a]));
  }

  function getCategoriesMap() {
    return Object.fromEntries(getState().categories.map((c) => [c.id, c]));
  }

  // --- Local Atomic Balance Simulation ---
  function applyBalanceDelta(tx, multiplier = 1) {
    const amt = Number(tx.amount) * multiplier;
    const sourceAcc = state.accounts.find((a) => a.id === tx.account_id);

    if (tx.transaction_type === 'INCOME') {
      if (sourceAcc) sourceAcc.balance += amt;
    } else if (tx.transaction_type === 'EXPENSE') {
      if (sourceAcc) sourceAcc.balance -= amt;
    } else if (tx.transaction_type === 'TRANSFER') {
      const destAcc = state.accounts.find((a) => a.id === tx.to_account_id);
      if (sourceAcc) sourceAcc.balance -= amt;
      if (destAcc) destAcc.balance += amt;
    }
  }

  // --- Transactions CRUD ---
  async function addTransaction(payload) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.createTransaction(payload);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const newTx = {
      id: generateId('tx'),
      user_id: state.user.id,
      account_id: payload.account_id,
      to_account_id: payload.transaction_type === 'TRANSFER' ? payload.to_account_id : null,
      category_id: payload.transaction_type === 'TRANSFER' ? null : payload.category_id,
      transaction_type: payload.transaction_type,
      amount: Math.abs(Number(payload.amount)),
      transaction_date: payload.transaction_date,
      description: (payload.description || '').trim(),
      receipt_image: payload.receipt_image || null,
      import_source: payload.import_source || 'MANUAL',
      created_at: new Date().toISOString(),
    };
    applyBalanceDelta(newTx, 1);
    state.transactions.unshift(newTx);
    notify();
    return { ok: true, data: newTx };
  }

  async function addBulkTransactions(items) {
    if (mode === 'BACKEND') {
      try {
        const res = await window.CatatKas.Api.importCSV(items);
        await syncFromBackend();
        return { ok: true, count: res.imported_count };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const created = [];
    items.forEach((payload) => {
      const newTx = {
        id: generateId('tx'),
        user_id: state.user.id,
        account_id: payload.account_id,
        to_account_id: null,
        category_id: payload.category_id,
        transaction_type: payload.transaction_type,
        amount: Math.abs(Number(payload.amount)),
        transaction_date: payload.transaction_date,
        description: (payload.description || '').trim(),
        receipt_image: null,
        import_source: 'CSV',
        created_at: new Date().toISOString(),
      };
      applyBalanceDelta(newTx, 1);
      state.transactions.unshift(newTx);
      created.push(newTx);
    });
    notify();
    return { ok: true, count: created.length };
  }

  async function updateTransaction(txId, updatedFields) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.updateTransaction(txId, updatedFields);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return { ok: false, reason: 'Transaksi tidak ditemukan.' };
    const oldTx = state.transactions[idx];
    applyBalanceDelta(oldTx, -1);

    const nextTx = {
      ...oldTx,
      ...updatedFields,
      to_account_id: updatedFields.transaction_type === 'TRANSFER' ? updatedFields.to_account_id : null,
      category_id: updatedFields.transaction_type === 'TRANSFER' ? null : updatedFields.category_id,
      amount: Math.abs(Number(updatedFields.amount)),
    };

    applyBalanceDelta(nextTx, 1);
    state.transactions[idx] = nextTx;
    notify();
    return { ok: true, data: nextTx };
  }

  async function deleteTransaction(txId) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.deleteTransaction(txId);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return { ok: false, reason: 'Transaksi tidak ditemukan.' };
    const target = state.transactions[idx];
    applyBalanceDelta(target, -1);
    state.transactions.splice(idx, 1);
    notify();
    return { ok: true };
  }

  // --- Accounts (Wallets) CRUD ---
  async function addAccount(payload) {
    if (mode === 'BACKEND') {
      try {
        const acc = await window.CatatKas.Api.createAccount(payload);
        await syncFromBackend();
        return { ok: true, data: acc };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const acc = {
      id: generateId('acc'),
      user_id: state.user.id,
      name: payload.name.trim(),
      account_type: payload.account_type,
      card_color: payload.card_color || 'blue',
      balance: Number(payload.balance) || 0,
      created_at: new Date().toISOString(),
    };
    state.accounts.push(acc);
    notify();
    return { ok: true, data: acc };
  }

  async function updateAccount(accId, payload) {
    if (mode === 'BACKEND') {
      try {
        const acc = await window.CatatKas.Api.updateAccount(accId, payload);
        await syncFromBackend();
        return { ok: true, data: acc };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const acc = state.accounts.find((a) => a.id === accId);
    if (!acc) return { ok: false, reason: 'Dompet tidak ditemukan.' };
    acc.name = payload.name.trim();
    acc.account_type = payload.account_type;
    acc.card_color = payload.card_color;
    if (payload.balance !== undefined) {
      acc.balance = Number(payload.balance);
    }
    notify();
    return { ok: true, data: acc };
  }

  async function deleteAccount(accId) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.deleteAccount(accId);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const hasTx = state.transactions.some((t) => t.account_id === accId || t.to_account_id === accId);
    if (hasTx) {
      return { ok: false, reason: 'Dompet ini masih memiliki riwayat transaksi (on_delete=PROTECT sesuai PRD).' };
    }
    state.accounts = state.accounts.filter((a) => a.id !== accId);
    notify();
    return { ok: true };
  }

  // --- Categories CRUD ---
  async function addCategory(payload) {
    if (mode === 'BACKEND') {
      try {
        const cat = await window.CatatKas.Api.createCategory(payload);
        await syncFromBackend();
        return { ok: true, data: cat };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const duplicate = state.categories.some(
      (c) => c.name.toLowerCase() === payload.name.trim().toLowerCase() && c.transaction_type === payload.transaction_type
    );
    if (duplicate) {
      return { ok: false, reason: 'Kategori dengan nama & tipe tersebut sudah ada.' };
    }
    const cat = {
      id: generateId('cat'),
      user_id: state.user.id,
      name: payload.name.trim(),
      transaction_type: payload.transaction_type,
      icon: payload.icon || 'tag',
      color_hex: payload.color_hex || '#6366f1',
    };
    state.categories.push(cat);
    notify();
    return { ok: true, data: cat };
  }

  async function updateCategory(catId, payload) {
    if (mode === 'BACKEND') {
      try {
        const cat = await window.CatatKas.Api.updateCategory(catId, payload);
        await syncFromBackend();
        return { ok: true, data: cat };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const cat = state.categories.find((c) => c.id === catId);
    if (!cat) return { ok: false, reason: 'Kategori tidak ditemukan.' };

    const nextName = payload.name.trim();
    const nextType = payload.transaction_type || cat.transaction_type;
    const duplicate = state.categories.some(
      (c) =>
        c.id !== catId &&
        c.name.toLowerCase() === nextName.toLowerCase() &&
        c.transaction_type === nextType
    );
    if (duplicate) {
      return { ok: false, reason: 'Kategori dengan nama & tipe tersebut sudah ada.' };
    }

    const usedInTxOrBudget =
      state.transactions.some((t) => t.category_id === catId) ||
      state.budgets.some((b) => b.category_id === catId);
    if (usedInTxOrBudget && nextType !== cat.transaction_type) {
      return {
        ok: false,
        reason: 'Tipe kategori tidak bisa diubah karena sudah dipakai pada transaksi atau anggaran.',
      };
    }

    cat.name = nextName;
    cat.transaction_type = nextType;
    cat.color_hex = payload.color_hex || cat.color_hex;
    if (payload.icon) cat.icon = payload.icon;
    notify();
    return { ok: true, data: cat };
  }

  async function deleteCategory(catId) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.deleteCategory(catId);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const idx = state.categories.findIndex((c) => c.id === catId);
    if (idx === -1) return { ok: false, reason: 'Kategori tidak ditemukan.' };

    state.transactions.forEach((t) => {
      if (t.category_id === catId) {
        t.category_id = null;
      }
    });
    state.budgets = state.budgets.filter((b) => b.category_id !== catId);
    state.categories.splice(idx, 1);
    notify();
    return { ok: true };
  }

  // --- Budgets CRUD ---
  async function upsertBudget({ category_id, amount_limit, month, year }) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.upsertBudget({ category_id, amount_limit, month, year });
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    const m = Number(month);
    const y = Number(year);
    const existing = state.budgets.find(
      (b) => b.category_id === category_id && b.month === m && b.year === y
    );
    if (existing) {
      existing.amount_limit = Math.abs(Number(amount_limit));
      existing.updated_at = new Date().toISOString();
    } else {
      state.budgets.push({
        id: generateId('bdg'),
        user_id: state.user.id,
        category_id,
        amount_limit: Math.abs(Number(amount_limit)),
        month: m,
        year: y,
        updated_at: new Date().toISOString(),
      });
    }
    notify();
    return { ok: true };
  }

  async function deleteBudget(budgetId) {
    if (mode === 'BACKEND') {
      try {
        await window.CatatKas.Api.deleteBudget(budgetId);
        await syncFromBackend();
        return { ok: true };
      } catch (err) {
        return { ok: false, reason: err.message };
      }
    }

    state.budgets = state.budgets.filter((b) => b.id !== budgetId);
    notify();
    return { ok: true };
  }

  // --- Analytics & Selectors ---
  function getAvailablePeriods() {
    const periodSet = new Set(['2026-12', '2026-11', '2026-10']);
    getState().transactions.forEach((t) => {
      if (t.transaction_date && t.transaction_date.length >= 7) {
        periodSet.add(t.transaction_date.slice(0, 7));
      }
    });
    return Array.from(periodSet)
      .sort((a, b) => b.localeCompare(a))
      .map((ym) => {
        const [year, month] = ym.split('-').map(Number);
        return { month, year, key: ym };
      });
  }

  function getPeriodTransactions(month, year) {
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    return getState()
      .transactions.filter((t) => t.transaction_date.startsWith(prefix))
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.created_at.localeCompare(a.created_at));
  }

  function getSummaryForPeriod(month, year) {
    const txs = getPeriodTransactions(month, year);
    let totalIncome = 0;
    let totalExpense = 0;

    txs.forEach((t) => {
      if (t.transaction_type === 'INCOME') totalIncome += Number(t.amount);
      if (t.transaction_type === 'EXPENSE') totalExpense += Number(t.amount);
    });

    const totalNetWorth = getState().accounts.reduce((sum, acc) => sum + Number(acc.balance), 0);
    const budgets = getBudgetsWithProgress(month, year);
    const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.amount_limit, 0);
    const totalBudgetSpent = budgets.reduce((sum, b) => sum + b.spent, 0);

    return {
      totalNetWorth,
      totalIncome,
      totalExpense,
      netCashflow: totalIncome - totalExpense,
      totalBudgetLimit,
      totalBudgetSpent,
      remainingBudget: totalBudgetLimit - totalBudgetSpent,
      txCount: txs.length,
    };
  }

  function getBudgetsWithProgress(month, year) {
    const s = getState();
    const catsMap = getCategoriesMap();
    const txs = getPeriodTransactions(month, year);

    const spentByCategory = {};
    txs.forEach((t) => {
      if (t.transaction_type === 'EXPENSE' && t.category_id) {
        spentByCategory[t.category_id] = (spentByCategory[t.category_id] || 0) + Number(t.amount);
      }
    });

    return s.budgets
      .filter((b) => b.month === Number(month) && b.year === Number(year))
      .map((b) => {
        const category = catsMap[b.category_id] || { name: 'Kategori Dihapus', color_hex: '#64748b' };
        const spent = spentByCategory[b.category_id] || 0;
        const statusInfo = window.CatatKas.Formatters.getBudgetStatus(spent, b.amount_limit);
        return {
          ...b,
          category,
          spent,
          remaining: b.amount_limit - spent,
          ...statusInfo,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }

  function getExpenseBreakdown(month, year) {
    const catsMap = getCategoriesMap();
    const txs = getPeriodTransactions(month, year).filter((t) => t.transaction_type === 'EXPENSE');
    const grouped = {};

    txs.forEach((t) => {
      const cat = catsMap[t.category_id] || { id: 'uncategorized', name: 'Lainnya', color_hex: '#94a3b8' };
      if (!grouped[cat.id]) {
        grouped[cat.id] = { name: cat.name, color: cat.color_hex, total: 0 };
      }
      grouped[cat.id].total += Number(t.amount);
    });

    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }

  function getMonthlyCashflowSeries(monthsCount = 6) {
    const { month, year } = getState().activePeriod;
    const labels = [];
    const incomes = [];
    const expenses = [];

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(year, month - 1 - i, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const txs = getPeriodTransactions(m, y);

      let inc = 0;
      let exp = 0;
      txs.forEach((t) => {
        if (t.transaction_type === 'INCOME') inc += Number(t.amount);
        if (t.transaction_type === 'EXPENSE') exp += Number(t.amount);
      });

      labels.push(`${window.CatatKas.Formatters.MONTH_SHORT_ID[m - 1]} '${String(y).slice(2)}`);
      incomes.push(inc);
      expenses.push(exp);
    }

    return { labels, incomes, expenses };
  }

  return {
    load,
    isDemoRoute,
    initConnection,
    getConnectionInfo,
    loginToBackend,
    registerToBackend,
    logoutFromBackend,
    subscribe,
    getState,
    resetDemoData,
    setPeriod,
    getAccountsMap,
    getCategoriesMap,
    addTransaction,
    addBulkTransactions,
    updateTransaction,
    deleteTransaction,
    addAccount,
    updateAccount,
    deleteAccount,
    addCategory,
    updateCategory,
    deleteCategory,
    upsertBudget,
    deleteBudget,
    getAvailablePeriods,
    getPeriodTransactions,
    getSummaryForPeriod,
    getBudgetsWithProgress,
    getExpenseBreakdown,
    getMonthlyCashflowSeries,
  };
})();
