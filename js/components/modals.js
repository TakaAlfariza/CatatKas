/**
 * js/components/modals.js
 * Semua dialog modal interaktif CatatKas:
 * - Catat / Edit Transaksi & Transfer (termasuk lampiran struk)
 * - Auto-Scan Struk (OCR) dengan simulasi ekstraksi teks & verifikasi
 * - Impor Mutasi Rekening (Bulk CSV Import) dengan tabel validasi pratinjau
 * - Tambah / Edit Dompet Virtual
 * - Tambah / Edit Anggaran Bulanan
 * - Tambah Kategori Kustom
 * - Pratinjau Struk & Pratinjau Halaman Login/Daftar
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Modals = (function () {
  function getModalRoot() {
    return document.getElementById('modal-root');
  }

  function closeModal() {
    const root = getModalRoot();
    if (!root) return;
    root.classList.add('hidden');
    root.innerHTML = '';
    document.body.classList.remove('overflow-hidden');
  }

  function showModal(title, subtitle, bodyHtml, maxWidth = 'max-w-lg') {
    const root = getModalRoot();
    const Fmt = window.CatatKas.Formatters;
    root.innerHTML = `
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" data-modal-backdrop="true"></div>
      <div class="fixed inset-0 z-10 overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
        <div class="relative w-full ${maxWidth} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl animate-ck-modal overflow-hidden">
          <div class="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">${Fmt.escapeHtml(title)}</h3>
              ${subtitle ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${Fmt.escapeHtml(subtitle)}</p>` : ''}
            </div>
            <button type="button" id="modal-close-btn" class="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" aria-label="Tutup">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div class="p-5 max-h-[82vh] overflow-y-auto">
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;
    root.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    root.querySelector('#modal-close-btn')?.addEventListener('click', closeModal);
    root.querySelector('[data-modal-backdrop="true"]')?.addEventListener('click', closeModal);
  }

  // =========================================================================
  // 1. MODAL TRANSAKSI & TRANSFER
  // =========================================================================
  function openTransactionModal(options = {}) {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const isEdit = Boolean(options.tx);
    const tx = options.tx || {};

    let currentType = tx.transaction_type || options.defaultType || 'EXPENSE';
    const defaultAccountId = tx.account_id || options.defaultAccountId || state.accounts[0]?.id || '';
    const defaultToAccountId = tx.to_account_id || state.accounts.find((a) => a.id !== defaultAccountId)?.id || '';
    const todayStr = tx.transaction_date || '2026-12-06';
    let receiptDataUrl = tx.receipt_image || null;
    let receiptFileObj = null;

    const bodyHtml = `
      <form id="form-transaction" class="space-y-4">
        <!-- Type Switcher -->
        <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button type="button" data-tx-type="EXPENSE" class="tx-type-tab py-2 rounded-lg text-xs font-bold transition-all">Pengeluaran</button>
          <button type="button" data-tx-type="INCOME" class="tx-type-tab py-2 rounded-lg text-xs font-bold transition-all">Pemasukan</button>
          <button type="button" data-tx-type="TRANSFER" class="tx-type-tab py-2 rounded-lg text-xs font-bold transition-all">Transfer</button>
        </div>

        <!-- Nominal -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nominal (Rp)</label>
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm font-bold text-slate-400">Rp</span>
            <input id="tx-amount" type="number" min="1" step="1" required value="${tx.amount || ''}" placeholder="0" class="w-full pl-11 pr-4 py-2.5 rounded-xl font-mono-num text-base font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40" />
          </div>
        </div>

        <!-- Dompet Sumber & Tujuan -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label id="tx-account-label" class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Dompet / Akun</label>
            <select id="tx-account" required class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none">
              ${state.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultAccountId ? 'selected' : ''}>${Fmt.escapeHtml(a.name)} (${Fmt.formatCompactRupiah(a.balance)})</option>`).join('')}
            </select>
          </div>

          <div id="tx-to-account-wrap" class="hidden">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Dompet Tujuan</label>
            <select id="tx-to-account" class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none">
              ${state.accounts.map((a) => `<option value="${a.id}" ${a.id === defaultToAccountId ? 'selected' : ''}>${Fmt.escapeHtml(a.name)} (${Fmt.formatCompactRupiah(a.balance)})</option>`).join('')}
            </select>
          </div>

          <div id="tx-category-wrap">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kategori</label>
            <select id="tx-category" class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"></select>
          </div>
        </div>

        <!-- Tanggal & Keterangan -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Tanggal Transaksi</label>
            <input id="tx-date" type="date" required value="${Fmt.escapeHtml(todayStr)}" class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Lampiran Struk (Opsional)</label>
            <label class="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <svg class="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>
              <span id="tx-receipt-label">${receiptDataUrl ? 'Ganti Foto Struk' : 'Unggah Foto Struk'}</span>
              <input id="tx-receipt-input" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Keterangan / Merchant</label>
          <textarea id="tx-desc" rows="2" placeholder="Contoh: Makan siang di Warung Padang / Top Up GoPay" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40">${Fmt.escapeHtml(tx.description || '')}</textarea>
        </div>

        <p id="tx-form-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 rounded-xl"></p>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="tx-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20">
            ${isEdit ? 'Simpan Perubahan' : 'Simpan Transaksi'}
          </button>
        </div>
      </form>
    `;

    showModal(
      isEdit ? 'Edit Transaksi' : 'Catat Transaksi Baru',
      'Saldo dompet & realisasi anggaran otomatis diperbarui',
      bodyHtml
    );

    const form = document.getElementById('form-transaction');
    const typeTabs = form.querySelectorAll('.tx-type-tab');
    const accountLabel = document.getElementById('tx-account-label');
    const toAccountWrap = document.getElementById('tx-to-account-wrap');
    const categoryWrap = document.getElementById('tx-category-wrap');
    const categorySelect = document.getElementById('tx-category');
    const errorEl = document.getElementById('tx-form-error');

    function syncTypeUI() {
      typeTabs.forEach((btn) => {
        const active = btn.dataset.txType === currentType;
        btn.className = active
          ? 'tx-type-tab py-2 rounded-lg text-xs font-bold transition-all bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
          : 'tx-type-tab py-2 rounded-lg text-xs font-bold transition-all text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200';
      });

      if (currentType === 'TRANSFER') {
        accountLabel.textContent = 'Dari Dompet Sumber';
        toAccountWrap.classList.remove('hidden');
        categoryWrap.classList.add('hidden');
      } else {
        accountLabel.textContent = currentType === 'INCOME' ? 'Dompet Tujuan Masuk' : 'Dompet Sumber Dana';
        toAccountWrap.classList.add('hidden');
        categoryWrap.classList.remove('hidden');

        const matchingCats = state.categories.filter((c) => c.transaction_type === currentType);
        categorySelect.innerHTML = matchingCats
          .map((c) => `<option value="${c.id}" ${c.id === tx.category_id ? 'selected' : ''}>${Fmt.escapeHtml(c.name)}</option>`)
          .join('');
      }
    }

    typeTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentType = btn.dataset.txType;
        syncTypeUI();
      });
    });

    document.getElementById('tx-receipt-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      receiptFileObj = file;
      const reader = new FileReader();
      reader.onload = () => {
        receiptDataUrl = reader.result;
        document.getElementById('tx-receipt-label').textContent = file.name.slice(0, 22);
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('tx-cancel-btn').addEventListener('click', closeModal);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorEl.classList.add('hidden');

      const amount = Number(document.getElementById('tx-amount').value);
      const accountId = document.getElementById('tx-account').value;
      const toAccountId = document.getElementById('tx-to-account').value;
      const categoryId = categorySelect.value;
      const txDate = document.getElementById('tx-date').value;
      const description = document.getElementById('tx-desc').value;

      if (!amount || amount <= 0) {
        errorEl.textContent = 'Nominal transaksi harus lebih besar dari Rp 0.';
        errorEl.classList.remove('hidden');
        return;
      }
      if (currentType === 'TRANSFER' && accountId === toAccountId) {
        errorEl.textContent = 'Dompet sumber dan dompet tujuan transfer tidak boleh sama.';
        errorEl.classList.remove('hidden');
        return;
      }

      const payload = {
        transaction_type: currentType,
        account_id: accountId,
        to_account_id: currentType === 'TRANSFER' ? toAccountId : null,
        category_id: currentType === 'TRANSFER' ? null : categoryId,
        amount,
        transaction_date: txDate,
        description,
        receipt_image: receiptDataUrl,
        receiptFile: receiptFileObj,
        import_source: tx.import_source || 'MANUAL',
      };

      const res = isEdit
        ? await Store.updateTransaction(tx.id, payload)
        : await Store.addTransaction(payload);

      if (!res || res.ok === false) {
        errorEl.textContent = res?.reason || 'Gagal menyimpan transaksi.';
        errorEl.classList.remove('hidden');
        return;
      }

      window.CatatKas.App.showToast(
        isEdit ? 'Transaksi berhasil diperbarui.' : 'Transaksi berhasil dicatat!',
        'success'
      );
      closeModal();
    });

    syncTypeUI();
  }

  // =========================================================================
  // 2. MODAL AUTO-SCAN STRUK (OCR SIMULATION)
  // =========================================================================
  function openOCRModal() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const Parsers = window.CatatKas.Parsers;
    const state = Store.getState();
    const expenseCats = state.categories.filter((c) => c.transaction_type === 'EXPENSE');

    let previewImageUrl = null;
    let ocrFileObj = null;

    const bodyHtml = `
      <div class="space-y-4">
        <!-- Upload & Sample Area -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div class="md:col-span-5 space-y-3">
            <label class="relative flex flex-col items-center justify-center h-56 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-emerald-500 cursor-pointer overflow-hidden transition-colors p-4 text-center">
              <div id="ocr-preview-placeholder" class="space-y-2">
                <div class="w-11 h-11 mx-auto rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /></svg>
                </div>
                <p class="text-xs font-bold text-slate-700 dark:text-slate-200">Unggah Foto Struk / QRIS</p>
                <p class="text-[11px] text-slate-400">JPG, PNG hingga 5MB</p>
              </div>
              <img id="ocr-preview-img" class="hidden absolute inset-0 w-full h-full object-contain bg-slate-950/80 p-2" alt="Pratinjau Struk" />
              <pre id="ocr-sample-receipt" class="hidden text-left font-mono-num text-[10px] leading-relaxed text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 w-full h-full overflow-y-auto"></pre>
              <div id="ocr-scan-beam" class="hidden ocr-scan-line"></div>
              <input id="ocr-file-input" type="file" accept="image/*" class="hidden" />
            </label>

            <div>
              <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">Atau coba simulasi struk contoh:</p>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-sample-ocr="struk-indomaret.jpg" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors">Struk Indomaret</button>
                <button type="button" data-sample-ocr="struk-kopi.jpg" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors">Struk Kopi</button>
                <button type="button" data-sample-ocr="struk-bbm.jpg" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors">Struk SPBU</button>
              </div>
            </div>
          </div>

          <!-- Extracted Verification Form -->
          <form id="form-ocr" class="md:col-span-7 space-y-3">
            <div id="ocr-status-banner" class="px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Unggah struk atau pilih contoh untuk mengekstrak nominal & merchant otomatis.
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Total Nominal Terdeteksi (Rp)</label>
              <input id="ocr-amount" type="number" min="1" required placeholder="0" class="w-full px-3.5 py-2 rounded-xl font-mono-num text-base font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Merchant / Keterangan</label>
              <input id="ocr-desc" type="text" required placeholder="Nama merchant dari struk..." class="w-full px-3.5 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dompet Sumber</label>
                <select id="ocr-account" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                  ${state.accounts.map((a) => `<option value="${a.id}">${Fmt.escapeHtml(a.name)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Kategori Pengeluaran</label>
                <select id="ocr-category" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                  ${expenseCats.map((c) => `<option value="${c.id}">${Fmt.escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tanggal Struk</label>
              <input id="ocr-date" type="date" required value="2026-12-06" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>

            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" id="ocr-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
              <button type="submit" class="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20">Verifikasi & Simpan (OCR)</button>
            </div>
          </form>
        </div>
      </div>
    `;

    showModal(
      'Auto-Scan Struk (OCR)',
      'Simulasi ekstraksi nominal & merchant ke formulir verifikasi transaksi',
      bodyHtml,
      'max-w-2xl'
    );

    const statusBanner = document.getElementById('ocr-status-banner');
    const scanBeam = document.getElementById('ocr-scan-beam');
    const placeholder = document.getElementById('ocr-preview-placeholder');
    const previewImg = document.getElementById('ocr-preview-img');
    const sampleReceipt = document.getElementById('ocr-sample-receipt');

    async function runExtraction(fileName, dataUrl = null, fileObj = null) {
      statusBanner.className = 'px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300';
      statusBanner.textContent = 'Memindai gambar struk dengan OCR...';
      scanBeam.classList.remove('hidden');

      const conn = Store.getConnectionInfo();
      if (conn.mode === 'BACKEND' && fileObj) {
        try {
          const ocr = await window.CatatKas.Api.scanOCR(fileObj);
          scanBeam.classList.add('hidden');
          document.getElementById('ocr-amount').value = ocr.amount || '';
          document.getElementById('ocr-desc').value = ocr.merchant || '';
          document.getElementById('ocr-date').value = ocr.date || '2026-12-06';
          if (ocr.suggested_category) {
            const matched = expenseCats.find((c) => c.name.toLowerCase().includes(ocr.suggested_category.toLowerCase()));
            if (matched) document.getElementById('ocr-category').value = matched.id;
          }
          if (ocr.warning) {
            statusBanner.className = 'px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300';
            statusBanner.textContent = ocr.warning;
          } else if (ocr.amount > 0) {
            statusBanner.className = 'px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
            statusBanner.textContent = `Berhasil diekstrak (${ocr.engine || 'OCR'})! Nominal: ${Fmt.formatRupiah(ocr.amount)}. Silakan verifikasi sebelum menyimpan.`;
          } else {
            statusBanner.className = 'px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300';
            statusBanner.textContent = `Teks merchant terbaca ("${ocr.merchant}"), namun total nominal belum terdeteksi otomatis. Silakan lengkapi nominal.`;
          }
          return;
        } catch (err) {
          // Lanjut ke fallback simulasi lokal jika gagal
        }
      }

      setTimeout(() => {
        scanBeam.classList.add('hidden');
        const extracted = Parsers.simulateReceiptOCR(fileName);

        document.getElementById('ocr-amount').value = extracted.amount;
        document.getElementById('ocr-desc').value = extracted.merchant;
        document.getElementById('ocr-date').value = extracted.date;

        const matchedCat = expenseCats.find((c) => c.name.toLowerCase().includes(extracted.suggestedCategoryName.toLowerCase()));
        if (matchedCat) document.getElementById('ocr-category').value = matchedCat.id;

        if (!dataUrl) {
          placeholder.classList.add('hidden');
          previewImg.classList.add('hidden');
          sampleReceipt.classList.remove('hidden');
          sampleReceipt.textContent = extracted.rawText;
          previewImageUrl = 'sample-receipt';
        }

        statusBanner.className = 'px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
        statusBanner.textContent = `Berhasil diekstrak! Ditemukan total ${Fmt.formatRupiah(extracted.amount)}. Silakan verifikasi sebelum menyimpan.`;
      }, 650);
    }

    document.getElementById('ocr-file-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      ocrFileObj = file;
      const reader = new FileReader();
      reader.onload = () => {
        previewImageUrl = reader.result;
        placeholder.classList.add('hidden');
        sampleReceipt.classList.add('hidden');
        previewImg.src = reader.result;
        previewImg.classList.remove('hidden');
        runExtraction(file.name, reader.result, file);
      };
      reader.readAsDataURL(file);
    });

    document.querySelectorAll('[data-sample-ocr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrFileObj = null;
        runExtraction(btn.dataset.sampleOcr, null, null);
      });
    });

    document.getElementById('ocr-cancel-btn').addEventListener('click', closeModal);

    document.getElementById('form-ocr').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await Store.addTransaction({
        transaction_type: 'EXPENSE',
        account_id: document.getElementById('ocr-account').value,
        category_id: document.getElementById('ocr-category').value,
        amount: Number(document.getElementById('ocr-amount').value),
        transaction_date: document.getElementById('ocr-date').value,
        description: document.getElementById('ocr-desc').value,
        receipt_image: previewImageUrl || 'sample-receipt',
        receiptFile: ocrFileObj,
        import_source: 'OCR',
      });
      if (!res || res.ok === false) {
        window.CatatKas.App.showToast(res?.reason || 'Gagal menyimpan transaksi OCR.', 'error');
        return;
      }
      closeModal();
      window.CatatKas.App.showToast('Transaksi hasil Scan Struk (OCR) berhasil disimpan!', 'success');
    });
  }

  // =========================================================================
  // 3. MODAL IMPOR MUTASI REKENING (BULK CSV IMPORT)
  // =========================================================================
  function openCSVModal() {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const Parsers = window.CatatKas.Parsers;
    const state = Store.getState();

    const expenseCats = state.categories.filter((c) => c.transaction_type === 'EXPENSE');
    const incomeCats = state.categories.filter((c) => c.transaction_type === 'INCOME');
    let parsedRows = [];

    const bodyHtml = `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <div>
            <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Unggah File Mutasi (.csv)</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Format kolom: <code class="font-mono-num">Tanggal, Keterangan, Tipe (Debit/Kredit), Nominal</code></p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" id="csv-load-sample" class="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800">Muat Contoh CSV</button>
            <label class="px-3 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer">
              Pilih File .CSV
              <input id="csv-file-input" type="file" accept=".csv,text/csv" class="hidden" />
            </label>
          </div>
        </div>

        <!-- Mapping Dompet & Kategori Default -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dompet Tujuan Impor</label>
            <select id="csv-account" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              ${state.accounts.map((a) => `<option value="${a.id}">${Fmt.escapeHtml(a.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Kategori Default Debit</label>
            <select id="csv-exp-cat" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              ${expenseCats.map((c) => `<option value="${c.id}">${Fmt.escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Kategori Default Kredit</label>
            <select id="csv-inc-cat" class="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              ${incomeCats.map((c) => `<option value="${c.id}">${Fmt.escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- Preview Table -->
        <div id="csv-preview-box" class="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div class="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Belum ada file CSV dimuat. Klik <strong>Muat Contoh CSV</strong> untuk melihat pratinjau validasi data mutasi.
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span id="csv-summary-text" class="text-xs text-slate-500 dark:text-slate-400">0 baris valid siap diimpor</span>
          <div class="flex items-center gap-2">
            <button type="button" id="csv-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
            <button type="button" id="csv-submit-btn" disabled class="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white">Impor Transaksi Valid</button>
          </div>
        </div>
      </div>
    `;

    showModal(
      'Impor Mutasi Rekening (Bulk CSV)',
      'Validasi baris Debit/Kredit dan masukkan banyak transaksi sekaligus',
      bodyHtml,
      'max-w-3xl'
    );

    const previewBox = document.getElementById('csv-preview-box');
    const summaryText = document.getElementById('csv-summary-text');
    const submitBtn = document.getElementById('csv-submit-btn');

    function handleCSVText(text) {
      const res = Parsers.parseMutationCSV(text);
      if (res.error) {
        parsedRows = [];
        previewBox.innerHTML = `<div class="p-4 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10">${Fmt.escapeHtml(res.error)}</div>`;
        summaryText.textContent = 'Format CSV tidak valid';
        submitBtn.disabled = true;
        return;
      }

      parsedRows = res.rows;
      const validCount = parsedRows.filter((r) => r.isValid).length;
      const invalidCount = parsedRows.length - validCount;

      previewBox.innerHTML = `
        <div class="max-h-64 overflow-y-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 sticky top-0">
              <tr>
                <th class="px-3 py-2 font-semibold">Baris</th>
                <th class="px-3 py-2 font-semibold">Tanggal</th>
                <th class="px-3 py-2 font-semibold">Keterangan</th>
                <th class="px-3 py-2 font-semibold">Tipe</th>
                <th class="px-3 py-2 font-semibold text-right">Nominal</th>
                <th class="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${parsedRows.map((r) => `
                <tr class="${r.isValid ? '' : 'bg-rose-50/60 dark:bg-rose-500/5'}">
                  <td class="px-3 py-2 font-mono-num text-slate-400">#${r.lineNumber}</td>
                  <td class="px-3 py-2 whitespace-nowrap">${Fmt.escapeHtml(r.transaction_date || r.rawDate || '-')}</td>
                  <td class="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">${Fmt.escapeHtml(r.description || '-')}</td>
                  <td class="px-3 py-2">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${r.transaction_type === 'INCOME' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : r.transaction_type === 'EXPENSE' ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' : 'bg-slate-100 text-slate-500'}">
                      ${Fmt.escapeHtml(r.rawType)}
                    </span>
                  </td>
                  <td class="px-3 py-2 text-right font-mono-num font-semibold">${r.amount > 0 ? Fmt.formatRupiah(r.amount) : '-'}</td>
                  <td class="px-3 py-2">
                    ${r.isValid
                      ? `<span class="text-emerald-600 dark:text-emerald-400 font-semibold">Valid</span>`
                      : `<span class="text-rose-600 dark:text-rose-400 font-semibold">${Fmt.escapeHtml(r.errorReason)}</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      summaryText.innerHTML = `<strong class="text-emerald-600 dark:text-emerald-400">${validCount} valid</strong> &bull; <strong class="text-rose-600 dark:text-rose-400">${invalidCount} dilewati</strong>`;
      submitBtn.disabled = validCount === 0;
      submitBtn.textContent = `Impor ${validCount} Transaksi Valid`;
    }

    document.getElementById('csv-load-sample').addEventListener('click', () => {
      handleCSVText(Parsers.getSampleCSVContent());
    });

    document.getElementById('csv-file-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => handleCSVText(String(reader.result || ''));
      reader.readAsText(file);
    });

    document.getElementById('csv-cancel-btn').addEventListener('click', closeModal);

    submitBtn.addEventListener('click', async () => {
      const accountId = document.getElementById('csv-account').value;
      const expCatId = document.getElementById('csv-exp-cat').value;
      const incCatId = document.getElementById('csv-inc-cat').value;
      const validItems = parsedRows
        .filter((r) => r.isValid)
        .map((r) => ({
          account_id: accountId,
          transaction_type: r.transaction_type,
          category_id: r.transaction_type === 'INCOME' ? incCatId : expCatId,
          amount: r.amount,
          transaction_date: r.transaction_date,
          description: r.description,
        }));

      if (validItems.length === 0) return;
      const res = await Store.addBulkTransactions(validItems);
      if (!res || res.ok === false) {
        window.CatatKas.App.showToast(res?.reason || 'Gagal mengimpor mutasi CSV.', 'error');
        return;
      }
      closeModal();
      window.CatatKas.App.showToast(`${validItems.length} mutasi CSV berhasil diimpor!`, 'success');
    });
  }

  // =========================================================================
  // 4. MODAL DOMPET VIRTUAL (ACCOUNT)
  // =========================================================================
  function openAccountModal(account = null) {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const isEdit = Boolean(account);
    const colors = [
      { id: 'blue', label: 'Biru', hex: '#2563eb' },
      { id: 'emerald', label: 'Hijau', hex: '#059669' },
      { id: 'purple', label: 'Ungu', hex: '#7c3aed' },
      { id: 'amber', label: 'Kuning', hex: '#d97706' },
      { id: 'slate', label: 'Gelap', hex: '#334155' },
      { id: 'rose', label: 'Merah', hex: '#e11d48' },
    ];
    let selectedColor = account?.card_color || 'blue';

    const bodyHtml = `
      <form id="form-account" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nama Dompet / Rekening</label>
          <input id="acc-name" type="text" required value="${Fmt.escapeHtml(account?.name || '')}" placeholder="Contoh: Bank Jago / OVO / Tabungan Darurat" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Tipe Akun</label>
            <select id="acc-type" class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              <option value="BANK" ${account?.account_type === 'BANK' ? 'selected' : ''}>Rekening Bank (BANK)</option>
              <option value="EWALLET" ${account?.account_type === 'EWALLET' ? 'selected' : ''}>E-Wallet (EWALLET)</option>
              <option value="CASH" ${account?.account_type === 'CASH' ? 'selected' : ''}>Uang Tunai (CASH)</option>
              <option value="INVESTMENT" ${account?.account_type === 'INVESTMENT' ? 'selected' : ''}>Investasi (INVESTMENT)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">${isEdit ? 'Saldo Saat Ini (Rp)' : 'Saldo Awal (Rp)'}</label>
            <input id="acc-balance" type="number" step="1" required value="${account?.balance ?? 0}" class="w-full px-3.5 py-2.5 rounded-xl font-mono-num text-sm font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Tema Warna Kartu Virtual</label>
          <div class="flex flex-wrap gap-2.5">
            ${colors.map((c) => `
              <button type="button" data-acc-color="${c.id}" class="acc-color-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${selectedColor === c.id ? 'border-slate-900 dark:border-white ring-2 ring-emerald-500/40' : 'border-slate-200 dark:border-slate-700'}">
                <span class="w-3.5 h-3.5 rounded-full" style="background-color:${c.hex}"></span>
                <span>${c.label}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="acc-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">${isEdit ? 'Simpan Perubahan' : 'Buat Dompet'}</button>
        </div>
      </form>
    `;

    showModal(
      isEdit ? 'Edit Dompet Virtual' : 'Tambah Dompet Virtual',
      'Atur sumber dana mandiri sesuai skema Account di PRD',
      bodyHtml
    );

    document.querySelectorAll('.acc-color-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedColor = btn.dataset.accColor;
        document.querySelectorAll('.acc-color-btn').forEach((b) => {
          b.className = b.dataset.accColor === selectedColor
            ? 'acc-color-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all border-slate-900 dark:border-white ring-2 ring-emerald-500/40'
            : 'acc-color-btn flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all border-slate-200 dark:border-slate-700';
        });
      });
    });

    document.getElementById('acc-cancel-btn').addEventListener('click', closeModal);

    document.getElementById('form-account').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('acc-name').value,
        account_type: document.getElementById('acc-type').value,
        balance: Number(document.getElementById('acc-balance').value),
        card_color: selectedColor,
      };
      const res = isEdit
        ? await Store.updateAccount(account.id, payload)
        : await Store.addAccount(payload);
      if (!res || res.ok === false) {
        window.CatatKas.App.showToast(res?.reason || 'Gagal menyimpan dompet.', 'error');
        return;
      }
      window.CatatKas.App.showToast(
        isEdit ? 'Dompet berhasil diperbarui.' : 'Dompet baru berhasil ditambahkan!',
        'success'
      );
      closeModal();
    });
  }

  // =========================================================================
  // 5. MODAL ANGGARAN BULANAN (BUDGET)
  // =========================================================================
  function openBudgetModal(existingBudget = null) {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();
    const { month, year } = state.activePeriod;
    const expenseCats = state.categories.filter((c) => c.transaction_type === 'EXPENSE');

    const bodyHtml = `
      <form id="form-budget" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kategori Pengeluaran</label>
          <select id="bdg-category" class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" ${existingBudget ? 'disabled' : ''}>
            ${expenseCats.map((c) => `<option value="${c.id}" ${existingBudget?.category_id === c.id ? 'selected' : ''}>${Fmt.escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Batas Anggaran Bulanan (Rp)</label>
          <input id="bdg-limit" type="number" min="1000" step="1000" required value="${existingBudget?.amount_limit || 1000000}" class="w-full px-3.5 py-2.5 rounded-xl font-mono-num text-base font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Peringatan kuning muncul otomatis saat pemakaian mencapai 80%.</p>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="bdg-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">Simpan Anggaran</button>
        </div>
      </form>
    `;

    showModal(
      existingBudget ? 'Ubah Batas Anggaran' : 'Atur Anggaran Bulanan',
      `Periode ${Fmt.formatMonthYear(existingBudget?.month || month, existingBudget?.year || year)}`,
      bodyHtml
    );

    document.getElementById('bdg-cancel-btn').addEventListener('click', closeModal);

    document.getElementById('form-budget').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await Store.upsertBudget({
        category_id: existingBudget ? existingBudget.category_id : document.getElementById('bdg-category').value,
        amount_limit: Number(document.getElementById('bdg-limit').value),
        month: existingBudget?.month || month,
        year: existingBudget?.year || year,
      });
      if (!res || res.ok === false) {
        window.CatatKas.App.showToast(res?.reason || 'Gagal menyimpan anggaran.', 'error');
        return;
      }
      closeModal();
      window.CatatKas.App.showToast('Anggaran bulanan berhasil disimpan.', 'success');
    });
  }

  // =========================================================================
  // 6. MODAL KATEGORI KUSTOM (TAMBAH & EDIT)
  // =========================================================================
  function openCategoryModal(existingCategory = null) {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const isEdit = Boolean(existingCategory);
    const palette = ['#10b981', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#ef4444', '#14b8a6'];
    let selectedHex = existingCategory?.color_hex || palette[2];
    if (!palette.includes(selectedHex)) palette.unshift(selectedHex);

    const state = Store.getState();
    const isUsed = isEdit && (
      state.transactions.some((t) => t.category_id === existingCategory.id) ||
      state.budgets.some((b) => b.category_id === existingCategory.id)
    );

    const bodyHtml = `
      <form id="form-category" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nama Kategori</label>
          <input id="cat-name" type="text" required value="${Fmt.escapeHtml(existingCategory?.name || '')}" placeholder="Contoh: Kesehatan / Olahraga / Bonus" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Tipe Kategori</label>
          <select id="cat-type" ${isUsed ? 'disabled' : ''} class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-60">
            <option value="EXPENSE" ${(existingCategory?.transaction_type || 'EXPENSE') === 'EXPENSE' ? 'selected' : ''}>Pengeluaran (EXPENSE)</option>
            <option value="INCOME" ${existingCategory?.transaction_type === 'INCOME' ? 'selected' : ''}>Pemasukan (INCOME)</option>
          </select>
          ${isUsed ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Tipe dikunci karena kategori ini sudah dipakai di transaksi atau anggaran.</p>` : ''}
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Warna Indikator Grafik</label>
          <div class="flex flex-wrap gap-2">
            ${palette.map((hex) => `
              <button type="button" data-cat-hex="${hex}" class="cat-hex-btn w-8 h-8 rounded-full border-2 transition-transform ${hex === selectedHex ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent'}" style="background-color:${hex}"></button>
            `).join('')}
          </div>
        </div>
        <p id="cat-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400"></p>
        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="cat-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">${isEdit ? 'Simpan Perubahan' : 'Tambah Kategori'}</button>
        </div>
      </form>
    `;

    showModal(
      isEdit ? 'Ubah Kategori Transaksi' : 'Tambah Kategori Kustom',
      'Digunakan untuk pencatatan & grafik pengeluaran',
      bodyHtml
    );

    document.querySelectorAll('.cat-hex-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedHex = btn.dataset.catHex;
        document.querySelectorAll('.cat-hex-btn').forEach((b) => {
          b.className = b.dataset.catHex === selectedHex
            ? 'cat-hex-btn w-8 h-8 rounded-full border-2 transition-transform scale-110 border-slate-900 dark:border-white'
            : 'cat-hex-btn w-8 h-8 rounded-full border-2 transition-transform border-transparent';
        });
      });
    });

    document.getElementById('cat-cancel-btn').addEventListener('click', closeModal);

    document.getElementById('form-category').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('cat-name').value,
        transaction_type: isUsed ? existingCategory.transaction_type : document.getElementById('cat-type').value,
        color_hex: selectedHex,
      };
      const res = isEdit
        ? await Store.updateCategory(existingCategory.id, payload)
        : await Store.addCategory(payload);

      if (!res.ok) {
        const err = document.getElementById('cat-error');
        err.textContent = res.reason;
        err.classList.remove('hidden');
        return;
      }
      closeModal();
      window.CatatKas.App.showToast(
        isEdit ? 'Kategori berhasil diperbarui.' : 'Kategori kustom berhasil ditambahkan.',
        'success'
      );
    });
  }

  // =========================================================================
  // 6B. MODAL KELOLA / UBAH DAFTAR KATEGORI (SATU PINTU EDIT & HAPUS)
  // =========================================================================
  function openManageCategoriesModal(editingId = null) {
    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const state = Store.getState();

    if (editingId) {
      const target = state.categories.find((c) => c.id === editingId);
      if (!target) {
        openManageCategoriesModal(null);
        return;
      }

      const palette = ['#10b981', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#ef4444', '#14b8a6'];
      let selectedHex = target.color_hex || palette[2];
      if (!palette.includes(selectedHex)) palette.unshift(selectedHex);

      const txCount = state.transactions.filter((t) => t.category_id === target.id).length;
      const bdgCount = state.budgets.filter((b) => b.category_id === target.id).length;
      const isUsed = txCount > 0 || bdgCount > 0;

      const editHtml = `
        <form id="form-manage-cat-edit" class="space-y-4">
          <div class="flex items-center justify-between">
            <button type="button" id="mcat-back-btn" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" /></svg>
              <span>Kembali ke Daftar Kategori</span>
            </button>
            <span class="text-[11px] text-slate-400">${txCount} transaksi &bull; ${bdgCount} anggaran</span>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nama Kategori</label>
            <input id="mcat-name" type="text" required value="${Fmt.escapeHtml(target.name)}" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Tipe Kategori</label>
            <select id="mcat-type" ${isUsed ? 'disabled' : ''} class="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-60">
              <option value="EXPENSE" ${target.transaction_type === 'EXPENSE' ? 'selected' : ''}>Pengeluaran (EXPENSE)</option>
              <option value="INCOME" ${target.transaction_type === 'INCOME' ? 'selected' : ''}>Pemasukan (INCOME)</option>
            </select>
            ${isUsed ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Tipe dikunci karena kategori ini sudah dipakai pada transaksi atau anggaran.</p>` : ''}
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Warna Indikator Grafik</label>
            <div class="flex flex-wrap gap-2">
              ${palette.map((hex) => `
                <button type="button" data-mcat-hex="${hex}" class="mcat-hex-btn w-8 h-8 rounded-full border-2 transition-transform ${hex === selectedHex ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent'}" style="background-color:${hex}"></button>
              `).join('')}
            </div>
          </div>

          <p id="mcat-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400"></p>

          <div class="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" id="mcat-delete-btn" class="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors">
              Hapus Kategori
            </button>
            <div class="flex items-center gap-2">
              <button type="button" id="mcat-cancel-btn" class="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Tutup</button>
              <button type="submit" class="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">Simpan Perubahan</button>
            </div>
          </div>
        </form>
      `;

      showModal('Ubah Kategori Transaksi', `Mengedit kategori "${target.name}"`, editHtml);

      document.getElementById('mcat-back-btn').addEventListener('click', () => openManageCategoriesModal(null));
      document.getElementById('mcat-cancel-btn').addEventListener('click', closeModal);

      document.querySelectorAll('.mcat-hex-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedHex = btn.dataset.mcatHex;
          document.querySelectorAll('.mcat-hex-btn').forEach((b) => {
            b.className = b.dataset.mcatHex === selectedHex
              ? 'mcat-hex-btn w-8 h-8 rounded-full border-2 transition-transform scale-110 border-slate-900 dark:border-white'
              : 'mcat-hex-btn w-8 h-8 rounded-full border-2 transition-transform border-transparent';
          });
        });
      });

      document.getElementById('mcat-delete-btn').addEventListener('click', async () => {
        const warnText = txCount > 0 || bdgCount > 0
          ? `Hapus kategori "${target.name}"? (${txCount} transaksi terkait akan menjadi Tanpa Kategori dan ${bdgCount} anggaran terkait ikut dihapus)`
          : `Hapus kategori "${target.name}"?`;
        if (!window.confirm(warnText)) return;
        const res = await Store.deleteCategory(target.id);
        if (!res.ok) {
          window.CatatKas.App.showToast(res.reason, 'warning');
          return;
        }
        window.CatatKas.App.showToast(`Kategori "${target.name}" dihapus.`, 'info');
        openManageCategoriesModal(null);
      });

      document.getElementById('form-manage-cat-edit').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await Store.updateCategory(target.id, {
          name: document.getElementById('mcat-name').value,
          transaction_type: isUsed ? target.transaction_type : document.getElementById('mcat-type').value,
          color_hex: selectedHex,
        });
        if (!res.ok) {
          const err = document.getElementById('mcat-error');
          err.textContent = res.reason;
          err.classList.remove('hidden');
          return;
        }
        window.CatatKas.App.showToast('Kategori berhasil diperbarui.', 'success');
        openManageCategoriesModal(null);
      });
      return;
    }

    const expenseCats = state.categories.filter((c) => c.transaction_type === 'EXPENSE');
    const incomeCats = state.categories.filter((c) => c.transaction_type === 'INCOME');

    const renderGroup = (title, badgeClass, items) => `
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider ${badgeClass} mb-2">${title} (${items.length})</p>
        <div class="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          ${items.length === 0 ? `<p class="p-3 text-xs text-slate-400">Belum ada kategori.</p>` : items.map((c) => {
            const count = state.transactions.filter((t) => t.category_id === c.id).length;
            return `
              <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-3 h-3 rounded-full shrink-0" style="background-color:${Fmt.escapeHtml(c.color_hex)}"></span>
                  <span class="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">${Fmt.escapeHtml(c.name)}</span>
                  <span class="text-[11px] text-slate-400 shrink-0">${count} tx</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-mcat-edit="${c.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors">
                    Ubah
                  </button>
                  <button type="button" data-mcat-del="${c.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors">
                    Hapus
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const listHtml = `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-3">
          <p class="text-xs text-slate-500 dark:text-slate-400">Pilih kategori yang ingin diubah atau dihapus.</p>
          <button type="button" id="mcat-add-new-btn" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0">+ Tambah Baru</button>
        </div>

        <div class="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
          ${renderGroup('Pengeluaran', 'text-rose-600 dark:text-rose-400', expenseCats)}
          ${renderGroup('Pemasukan', 'text-emerald-600 dark:text-emerald-400', incomeCats)}
        </div>

        <div class="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" id="mcat-done-btn" class="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">Selesai</button>
        </div>
      </div>
    `;

    showModal('Ubah & Kelola Kategori', 'Edit nama, warna, atau hapus kategori transaksi', listHtml, 'max-w-xl');

    document.getElementById('mcat-done-btn').addEventListener('click', closeModal);
    document.getElementById('mcat-add-new-btn').addEventListener('click', () => openCategoryModal(null));

    document.querySelectorAll('[data-mcat-edit]').forEach((btn) => {
      btn.addEventListener('click', () => openManageCategoriesModal(btn.dataset.mcatEdit));
    });

    document.querySelectorAll('[data-mcat-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cat = state.categories.find((c) => c.id === btn.dataset.mcatDel);
        if (!cat) return;
        const txCount = state.transactions.filter((t) => t.category_id === cat.id).length;
        const bdgCount = state.budgets.filter((b) => b.category_id === cat.id).length;
        const warnText = txCount > 0 || bdgCount > 0
          ? `Hapus kategori "${cat.name}"? (${txCount} transaksi terkait akan menjadi Tanpa Kategori dan ${bdgCount} anggaran terkait ikut dihapus)`
          : `Hapus kategori "${cat.name}"?`;
        if (!window.confirm(warnText)) return;
        const res = await Store.deleteCategory(cat.id);
        if (!res.ok) {
          window.CatatKas.App.showToast(res.reason, 'warning');
          return;
        }
        window.CatatKas.App.showToast(`Kategori "${cat.name}" dihapus.`, 'info');
        openManageCategoriesModal(null);
      });
    });
  }

  // =========================================================================
  // 7. MODAL PRATINJAU STRUK & PRATINJAU LOGIN/REGISTER
  // =========================================================================
  function openReceiptPreviewModal(tx) {
    const Fmt = window.CatatKas.Formatters;
    const isImageFile = tx.receipt_image && (tx.receipt_image.startsWith('data:image') || tx.receipt_image.startsWith('/media/') || tx.receipt_image.startsWith('http'));
    const bodyHtml = `
      <div class="space-y-4">
        <div class="rounded-xl bg-slate-100 dark:bg-slate-800 p-4 flex items-center justify-center">
          ${isImageFile
            ? `<img src="${tx.receipt_image}" alt="Struk Transaksi" class="max-h-80 rounded-lg object-contain" />`
            : `<div class="w-full max-w-xs bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 font-mono-num text-xs space-y-2 shadow-sm">
                <div class="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-2">
                  <p class="font-bold text-slate-900 dark:text-white">STRUK DIGITAL (OCR)</p>
                  <p class="text-[11px] text-slate-400">${Fmt.formatDateID(tx.transaction_date)}</p>
                </div>
                <p class="text-slate-700 dark:text-slate-300">${Fmt.escapeHtml(tx.description)}</p>
                <div class="flex justify-between pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                  <span>TOTAL</span>
                  <span>${Fmt.formatRupiah(tx.amount)}</span>
                </div>
              </div>`}
        </div>
        <div class="flex justify-end">
          <button type="button" id="receipt-close-btn" class="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">Tutup</button>
        </div>
      </div>
    `;
    showModal('Lampiran Struk Transaksi', tx.description || 'Lampiran', bodyHtml, 'max-w-md');
    document.getElementById('receipt-close-btn').addEventListener('click', closeModal);
  }

  function openAuthPreviewModal() {
    const Store = window.CatatKas.Store;
    const conn = Store.getConnectionInfo();
    let mode = 'login';

    const subtitle = conn.backendAvailable
      ? (conn.authenticated ? `Terhubung ke database sebagai @${conn.user?.username}` : 'Server Django aktif — masuk atau daftar akun database')
      : 'Backend Django belum berjalan — sedang dalam Mode Demo Lokal';

    const bodyHtml = `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button type="button" data-auth-tab="login" class="auth-tab py-2 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm">Masuk Akun</button>
          <button type="button" data-auth-tab="register" class="auth-tab py-2 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400">Daftar Baru</button>
        </div>

        <form id="form-auth-preview" class="space-y-3">
          <div id="auth-fullname-wrap" class="hidden">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Lengkap</label>
            <input id="auth-fullname" type="text" placeholder="contoh: Raka Pratama" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div id="auth-email-wrap" class="hidden">
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
            <input id="auth-email" type="email" placeholder="contoh: raka@catatkas.id" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label id="auth-username-label" class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Username atau Email</label>
            <input id="auth-username" type="text" required placeholder="contoh: raka_pratama" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Password</label>
            <input id="auth-password" type="password" required minlength="6" placeholder="Minimal 6 karakter" class="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div id="auth-seeding-note" class="hidden p-3 rounded-xl text-[11px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            Registrasi akun baru otomatis membuatkan 2 dompet awal (Rekening Utama & Dompet Tunai) serta kategori standar di database.
          </div>
          <p id="auth-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 rounded-xl"></p>
          <button type="submit" id="auth-submit-btn" class="w-full py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white">
            ${conn.backendAvailable ? 'Masuk ke Database' : 'Masuk ke Dasbor (Demo)'}
          </button>
        </form>
      </div>
    `;

    showModal('Autentikasi Pengguna CatatKas', subtitle, bodyHtml, 'max-w-md');

    const tabs = document.querySelectorAll('.auth-tab');
    const fullnameWrap = document.getElementById('auth-fullname-wrap');
    const emailWrap = document.getElementById('auth-email-wrap');
    const usernameLabel = document.getElementById('auth-username-label');
    const seedNote = document.getElementById('auth-seeding-note');
    const submitBtn = document.getElementById('auth-submit-btn');
    const errorEl = document.getElementById('auth-error');

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.authTab;
        errorEl.classList.add('hidden');
        tabs.forEach((b) => {
          b.className = b.dataset.authTab === mode
            ? 'auth-tab py-2 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
            : 'auth-tab py-2 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400';
        });
        if (mode === 'register') {
          fullnameWrap.classList.remove('hidden');
          emailWrap.classList.remove('hidden');
          usernameLabel.textContent = 'Username';
          seedNote.classList.remove('hidden');
          submitBtn.textContent = conn.backendAvailable ? 'Daftar & Inisialisasi Dompet' : 'Buat Akun Baru (Demo)';
        } else {
          fullnameWrap.classList.add('hidden');
          emailWrap.classList.add('hidden');
          usernameLabel.textContent = 'Username atau Email';
          seedNote.classList.add('hidden');
          submitBtn.textContent = conn.backendAvailable ? 'Masuk ke Database' : 'Masuk ke Dasbor (Demo)';
        }
      });
    });

    document.getElementById('form-auth-preview').addEventListener('submit', async (e) => {
      e.preventDefault();
      errorEl.classList.add('hidden');

      if (!conn.backendAvailable) {
        closeModal();
        window.CatatKas.App.showToast(
          mode === 'register' ? 'Pratinjau registrasi berhasil (Mode Demo Lokal).' : 'Masuk sebagai Raka Pratama (Mode Demo Lokal).',
          'info'
        );
        return;
      }

      const username = document.getElementById('auth-username').value.trim();
      const password = document.getElementById('auth-password').value;
      const email = document.getElementById('auth-email').value.trim();
      const fullName = document.getElementById('auth-fullname').value.trim();

      const res = mode === 'register'
        ? await Store.registerToBackend({ username, email, fullName, password })
        : await Store.loginToBackend(username, password);

      if (!res.ok) {
        errorEl.textContent = res.reason || 'Autentikasi gagal.';
        errorEl.classList.remove('hidden');
        return;
      }

      closeModal();
      window.CatatKas.App.showToast(
        mode === 'register' ? 'Akun dibuat & data dompet awal siap digunakan!' : 'Berhasil terhubung ke database!',
        'success'
      );
    });
  }

  return {
    closeModal,
    openTransactionModal,
    openOCRModal,
    openCSVModal,
    openAccountModal,
    openBudgetModal,
    openCategoryModal,
    openManageCategoriesModal,
    openReceiptPreviewModal,
    openAuthPreviewModal,
  };
})();
