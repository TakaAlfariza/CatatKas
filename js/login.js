/**
 * js/login.js
 * Interaktivitas halaman Login & Registrasi CatatKas:
 * - Page-open loading overlay dengan pemeriksaan koneksi & sesi server Django
 * - Interactive left-panel feature showcase switcher
 * - Switcher tab Masuk / Daftar, show/hide password, password strength meter
 * - Tombol isi akun demo (raka_pratama / catatkas123)
 * - Loading spinner + progress bar saat menekan tombol login/daftar sebelum redirect ke dasbor
 */

(function () {
  let activeMode = 'login'; // 'login' | 'register'
  let backendAvailable = false;

  const SHOWCASE_CONTENT = {
    wallet: `
      <div class="flex items-start justify-between gap-4">
        <div>
          <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300">Rekening Bank</span>
          <h3 class="mt-2 text-lg font-bold text-white">BCA Utama</h3>
          <p class="text-xs text-slate-400 mt-0.5">Saldo diperbarui atomik di database</p>
        </div>
        <span class="font-mono-num text-xs text-slate-400">&bull;&bull;&bull;&bull; 01</span>
      </div>
      <div class="mt-5 flex items-end justify-between">
        <div>
          <p class="text-[11px] uppercase tracking-wider text-slate-400">Saldo Tersedia</p>
          <p class="font-mono-num text-2xl font-extrabold text-white mt-0.5">Rp 14.850.000</p>
        </div>
        <span class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/20 text-emerald-300">Transfer 0 biaya stats</span>
      </div>
    `,
    budget: `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-amber-400"></span>
          <h3 class="text-sm font-bold text-white">Makan &amp; Minum (Des 2026)</h3>
        </div>
        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300">Peringatan 86%</span>
      </div>
      <div class="mt-3 h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div class="h-full rounded-full bg-amber-400" style="width: 86%;"></div>
      </div>
      <div class="mt-3 flex justify-between text-xs font-mono-num text-slate-300">
        <span>Terpakai: Rp 1.710.000</span>
        <span>Batas: Rp 2.000.000</span>
      </div>
      <p class="mt-2.5 text-[11px] text-amber-300/90">Banner peringatan dini muncul otomatis ketika anggaran menyentuh &ge; 80%.</p>
    `,
    ocr: `
      <div class="flex items-center justify-between">
        <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300">OCR EXTRACTION</span>
        <span class="font-mono-num text-xs text-slate-400">06 Des 2026</span>
      </div>
      <div class="mt-3 p-3 rounded-xl bg-slate-950/60 border border-white/10 font-mono-num text-xs text-slate-200 space-y-1">
        <p class="font-bold text-white">INDOMARET POINT SUDIRMAN</p>
        <p class="text-slate-400">TOTAL BAYAR &rarr; <span class="text-emerald-400 font-bold">Rp 68.500</span></p>
      </div>
      <p class="mt-2.5 text-xs text-slate-300">Foto struk atau QRIS otomatis mengisi nominal &amp; merchant ke form verifikasi.</p>
    `,
    csv: `
      <div class="flex items-center justify-between">
        <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/20 text-sky-300">BULK CSV IMPORT</span>
        <span class="text-xs font-semibold text-emerald-300">4 Valid &bull; 1 Dilewati</span>
      </div>
      <div class="mt-3 space-y-1.5 text-xs">
        <div class="flex justify-between py-1 border-b border-white/10">
          <span class="text-slate-200">QRIS Kopi Tuku Kemang</span>
          <span class="font-mono-num text-rose-400">- Rp 42.000</span>
        </div>
        <div class="flex justify-between py-1">
          <span class="text-slate-200">Fee Konsultasi UI</span>
          <span class="font-mono-num text-emerald-400">+ Rp 750.000</span>
        </div>
      </div>
    `,
  };

  function renderShowcase(key) {
    const card = document.getElementById('showcase-card');
    if (card && SHOWCASE_CONTENT[key]) {
      card.style.opacity = '0.6';
      card.style.transform = 'translateY(4px)';
      setTimeout(() => {
        card.innerHTML = SHOWCASE_CONTENT[key];
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, 120);
    }

    document.querySelectorAll('.showcase-pill').forEach((btn) => {
      const active = btn.dataset.showcase === key;
      btn.className = active
        ? 'showcase-pill px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500 text-slate-950 transition-all'
        : 'showcase-pill px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 text-slate-300 hover:bg-white/15 transition-all';
    });
  }

  function evaluatePasswordStrength(pw) {
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;

    const bars = document.querySelectorAll('.strength-bar');
    const label = document.getElementById('password-strength-text');
    const colors = ['bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];
    const texts = ['Terlalu pendek (min. 6 karakter)', 'Cukup — tambah angka/huruf besar', 'Kuat', 'Sangat kuat'];

    bars.forEach((bar, i) => {
      bar.className = 'strength-bar h-1 rounded-full transition-colors ' + (
        pw.length === 0
          ? 'bg-slate-200 dark:bg-slate-700'
          : i < Math.max(score, 1)
          ? colors[Math.max(score - 1, 0)]
          : 'bg-slate-200 dark:bg-slate-700'
      );
    });

    if (label) {
      label.textContent = pw.length === 0 ? 'Minimal 6 karakter' : texts[Math.max(score - 1, 0)];
    }
  }

  function setAuthMode(mode) {
    activeMode = mode;
    const isReg = mode === 'register';

    document.getElementById('auth-heading').textContent = isReg ? 'Buat akun CatatKas' : 'Selamat datang kembali';
    document.getElementById('auth-subheading').textContent = isReg
      ? 'Daftar sekarang untuk mulai mencatat keuangan pribadi di database.'
      : 'Masuk untuk mengakses dompet, catatan transaksi, dan anggaran Anda.';

    document.getElementById('field-fullname-wrap').classList.toggle('hidden', !isReg);
    document.getElementById('field-email-wrap').classList.toggle('hidden', !isReg);
    document.getElementById('password-strength-wrap').classList.toggle('hidden', !isReg);
    document.getElementById('register-seeding-info').classList.toggle('hidden', !isReg);
    document.getElementById('label-username').textContent = isReg ? 'Username' : 'Username atau Email';
    document.getElementById('input-password').setAttribute('autocomplete', isReg ? 'new-password' : 'current-password');
    document.getElementById('btn-submit-label').textContent = isReg ? 'Daftar & Buat Dompet Awal' : 'Masuk ke CatatKas';
    document.getElementById('btn-fill-demo').classList.toggle('hidden', isReg);

    const feedback = document.getElementById('auth-feedback');
    feedback.classList.add('hidden');

    document.querySelectorAll('.auth-mode-btn').forEach((btn) => {
      const active = btn.dataset.authMode === mode;
      btn.className = active
        ? 'auth-mode-btn py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm transition-all'
        : 'auth-mode-btn py-2.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-all';
    });
  }

  function setSubmitLoading(isLoading, statusLabel = '', isSuccess = false) {
    const btn = document.getElementById('btn-auth-submit');
    const spinner = document.getElementById('btn-submit-spinner');
    const check = document.getElementById('btn-submit-check');
    const label = document.getElementById('btn-submit-label');
    const topLoader = document.getElementById('card-top-loader');

    btn.disabled = isLoading || isSuccess;
    topLoader.classList.toggle('hidden', !isLoading);
    spinner.classList.toggle('hidden', !isLoading);
    check.classList.toggle('hidden', !isSuccess);

    if (statusLabel) {
      label.textContent = statusLabel;
    } else {
      label.textContent = activeMode === 'register' ? 'Daftar & Buat Dompet Awal' : 'Masuk ke CatatKas';
    }
  }

  function showFeedback(message, isError = true) {
    const box = document.getElementById('auth-feedback');
    const card = document.getElementById('auth-card');
    box.className = isError
      ? 'px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-500/30'
      : 'px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30';
    box.textContent = message;
    box.classList.remove('hidden');

    if (isError && card) {
      card.classList.remove('animate-ck-shake');
      void card.offsetWidth;
      card.classList.add('animate-ck-shake');
    }
  }

  function updateConnectionBadge(available, health) {
    const badge = document.getElementById('login-conn-badge');
    if (!badge) return;

    if (available) {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Server Database Aktif`;

      if (health && health.authenticated && health.user) {
        const banner = document.getElementById('already-auth-banner');
        const userSpan = document.getElementById('already-auth-user');
        if (userSpan) userSpan.textContent = `@${health.user.username}`;
        if (banner) banner.classList.remove('hidden');
      }
    } else {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Mode Offline`;
    }
  }

  function getDashboardTargetUrl() {
    if (window.location.protocol === 'file:') {
      return './index.html';
    }
    return '/';
  }

  function getDemoTargetUrl() {
    if (window.location.protocol === 'file:') {
      return './index.html?demo=1';
    }
    return '/demo/';
  }

  async function runInitialPageLoader() {
    const loader = document.getElementById('page-loader');
    const bar = document.getElementById('page-loader-bar');
    const status = document.getElementById('page-loader-status');

    const minDelay = new Promise((resolve) => setTimeout(resolve, 650));

    if (status) status.textContent = 'Memeriksa koneksi database...';
    if (bar) bar.style.width = '70%';

    let check = { available: false, health: null };
    try {
      if (window.CatatKas && window.CatatKas.Api) {
        check = await window.CatatKas.Api.checkBackend();
      }
    } catch (e) {}

    backendAvailable = Boolean(check && check.available);
    updateConnectionBadge(backendAvailable, check.health);

    if (bar) bar.style.width = '100%';
    if (status) {
      status.textContent = backendAvailable ? 'Terhubung ke server CatatKas!' : 'Siap dalam mode pratinjau lokal';
    }

    await minDelay;

    if (loader) {
      loader.classList.add('ck-loader-fade-out');
      setTimeout(() => loader.remove(), 380);
    }
  }

  function bindEvents() {
    // Theme toggle
    document.getElementById('login-theme-toggle')?.addEventListener('click', () => {
      const nextDark = !document.documentElement.classList.contains('dark');
      document.documentElement.classList.toggle('dark', nextDark);
      try {
        localStorage.setItem('catatkas_theme', nextDark ? 'dark' : 'light');
      } catch (e) {}
    });

    // Showcase tabs
    document.querySelectorAll('.showcase-pill').forEach((btn) => {
      btn.addEventListener('click', () => renderShowcase(btn.dataset.showcase));
    });

    // Mode tabs
    document.querySelectorAll('.auth-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => setAuthMode(btn.dataset.authMode));
    });

    // Show/hide password
    document.getElementById('btn-toggle-password')?.addEventListener('click', () => {
      const input = document.getElementById('input-password');
      const openIcon = document.getElementById('icon-eye-open');
      const closedIcon = document.getElementById('icon-eye-closed');
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      openIcon.classList.toggle('hidden', isPassword);
      closedIcon.classList.toggle('hidden', !isPassword);
    });

    // Password strength
    document.getElementById('input-password')?.addEventListener('input', (e) => {
      if (activeMode === 'register') {
        evaluatePasswordStrength(e.target.value);
      }
    });

    // Demo quick-fill
    document.getElementById('btn-fill-demo')?.addEventListener('click', () => {
      const userEl = document.getElementById('input-username');
      const passEl = document.getElementById('input-password');
      userEl.value = 'raka_pratama';
      passEl.value = 'catatkas123';
      userEl.focus();
      showFeedback('Akun demo raka_pratama siap digunakan. Klik "Masuk ke CatatKas".', false);
    });

    // Form submit with loading state
    document.getElementById('login-page-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('auth-feedback');
      feedback.classList.add('hidden');

      const username = document.getElementById('input-username').value.trim();
      const password = document.getElementById('input-password').value;
      const email = document.getElementById('input-email').value.trim();
      const fullName = document.getElementById('input-fullname').value.trim();

      if (!username || !password) {
        showFeedback('Username dan password wajib diisi.', true);
        return;
      }

      setSubmitLoading(
        true,
        activeMode === 'register' ? 'Mendaftarkan akun & dompet awal...' : 'Memverifikasi akun ke database...'
      );

      // Jeda minimal 550ms agar animasi loading tombol terlihat halus
      const minSpin = new Promise((resolve) => setTimeout(resolve, 550));

      try {
        if (!backendAvailable) {
          await minSpin;
          setSubmitLoading(false, 'Mengalihkan ke Mode Demo...', true);
          showFeedback('Server Django tidak aktif. Membuka Dasbor Mode Demo Lokal...', false);
          setTimeout(() => {
            window.location.href = getDemoTargetUrl();
          }, 550);
          return;
        }

        const Api = window.CatatKas.Api;
        const authPromise = activeMode === 'register'
          ? Api.register({ username, email, fullName, password })
          : Api.login(username, password);

        const [user] = await Promise.all([authPromise, minSpin]);

        setSubmitLoading(false, 'Berhasil! Membuka dasbor...', true);
        showFeedback(
          activeMode === 'register'
            ? `Selamat datang, ${user.fullName || user.username}! Dompet awal siap digunakan.`
            : `Berhasil masuk sebagai ${user.fullName || user.username}. Mengalihkan...`,
          false
        );

        setTimeout(() => {
          window.location.href = getDashboardTargetUrl();
        }, 550);
      } catch (err) {
        await minSpin;
        setSubmitLoading(false);
        showFeedback(err.message || 'Gagal masuk. Periksa kembali username dan password Anda.', true);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const demoUrl = getDemoTargetUrl();
    const backDemo = document.getElementById('link-back-demo');
    const cardDemo = document.getElementById('link-card-demo');
    if (backDemo) backDemo.href = demoUrl;
    if (cardDemo) cardDemo.href = demoUrl;

    renderShowcase('wallet');
    bindEvents();
    runInitialPageLoader();
  });
})();
