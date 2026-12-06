/**
 * js/services/api.js
 * HTTP Client untuk menghubungkan Frontend CatatKas ke Backend Django (/api/*).
 * Otomatis mendeteksi apakah server Django aktif, menangani CSRF token,
 * session cookie, serta upload multipart FormData untuk foto struk / OCR / CSV.
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Api = (function () {
  let baseUrl = null;
  let csrfToken = '';

  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  async function detectBaseUrl() {
    if (window.location.protocol === 'file:') {
      return null;
    }

    const candidates = [];
    if (window.location.port === '8000') {
      candidates.push('/api');
    } else {
      candidates.push('/api', 'http://127.0.0.1:8000/api');
    }

    for (const candidate of candidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1200);
        const resp = await fetch(`${candidate}/health/`, {
          method: 'GET',
          credentials: 'include',
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.service === 'CatatKas Django Backend') {
            baseUrl = candidate;
            csrfToken = data.csrfToken || getCookie('csrftoken');
            return { available: true, health: data };
          }
        }
      } catch (e) {
        // Coba kandidat berikutnya
      }
    }
    return { available: false, health: null };
  }

  async function request(path, options = {}) {
    if (!baseUrl) {
      throw new Error('Backend Django belum terhubung.');
    }

    const headers = { ...(options.headers || {}) };
    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const method = (options.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const token = getCookie('csrftoken') || csrfToken;
      if (token) headers['X-CSRFToken'] = token;
    }

    const resp = await fetch(`${baseUrl}${path}`, {
      ...options,
      method,
      headers,
      credentials: 'include',
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.ok === false) {
      const err = new Error(data.error || `HTTP Error ${resp.status}`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  async function checkBackend() {
    if (baseUrl) {
      try {
        const health = await request('/health/');
        csrfToken = health.csrfToken || getCookie('csrftoken');
        return { available: true, health };
      } catch (e) {
        return { available: false, health: null };
      }
    }
    return detectBaseUrl();
  }

  // Auth
  async function login(identifier, password) {
    const res = await request('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username: identifier, password }),
    });
    return res.user;
  }

  async function register(payload) {
    const res = await request('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.user;
  }

  async function logout() {
    await request('/auth/logout/', { method: 'POST' });
  }

  async function fetchBootstrap() {
    return request('/bootstrap/');
  }

  // Accounts
  async function createAccount(payload) {
    const res = await request('/accounts/', { method: 'POST', body: JSON.stringify(payload) });
    return res.account;
  }

  async function updateAccount(id, payload) {
    const res = await request(`/accounts/${id}/`, { method: 'PUT', body: JSON.stringify(payload) });
    return res.account;
  }

  async function deleteAccount(id) {
    return request(`/accounts/${id}/`, { method: 'DELETE' });
  }

  // Categories
  async function createCategory(payload) {
    const res = await request('/categories/', { method: 'POST', body: JSON.stringify(payload) });
    return res.category;
  }

  async function updateCategory(id, payload) {
    const res = await request(`/categories/${id}/`, { method: 'PUT', body: JSON.stringify(payload) });
    return res.category;
  }

  async function deleteCategory(id) {
    return request(`/categories/${id}/`, { method: 'DELETE' });
  }

  // Transactions
  function buildTxBody(payload) {
    if (payload.receiptFile instanceof File) {
      const fd = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (k === 'receiptFile') {
          fd.append('receipt_image', v);
        } else if (v !== null && v !== undefined) {
          fd.append(k, String(v));
        }
      });
      return fd;
    }
    const clean = { ...payload };
    delete clean.receiptFile;
    return JSON.stringify(clean);
  }

  async function createTransaction(payload) {
    const res = await request('/transactions/', {
      method: 'POST',
      body: buildTxBody(payload),
    });
    return res.transaction;
  }

  async function updateTransaction(id, payload) {
    const usePost = payload.receiptFile instanceof File;
    const res = await request(`/transactions/${id}/`, {
      method: usePost ? 'POST' : 'PUT',
      body: buildTxBody(payload),
    });
    return res.transaction;
  }

  async function deleteTransaction(id) {
    return request(`/transactions/${id}/`, { method: 'DELETE' });
  }

  // Budgets
  async function upsertBudget(payload) {
    const res = await request('/budgets/', { method: 'POST', body: JSON.stringify(payload) });
    return res.budget;
  }

  async function deleteBudget(id) {
    return request(`/budgets/${id}/`, { method: 'DELETE' });
  }

  // Automation
  async function scanOCR(file) {
    const fd = new FormData();
    fd.append('receipt_image', file);
    const res = await request('/ocr/scan/', { method: 'POST', body: fd });
    return res.ocr;
  }

  async function previewCSV(fileOrText) {
    if (fileOrText instanceof File) {
      const fd = new FormData();
      fd.append('csv_file', fileOrText);
      return request('/csv/preview/', { method: 'POST', body: fd });
    }
    return request('/csv/preview/', {
      method: 'POST',
      body: JSON.stringify({ csv_text: fileOrText }),
    });
  }

  async function importCSV(items) {
    return request('/csv/import/', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  }

  return {
    checkBackend,
    login,
    register,
    logout,
    fetchBootstrap,
    createAccount,
    updateAccount,
    deleteAccount,
    createCategory,
    updateCategory,
    deleteCategory,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    scanOCR,
    previewCSV,
    importCSV,
  };
})();
