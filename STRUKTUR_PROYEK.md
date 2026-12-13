# Dokumentasi Struktur Proyek — CatatKas (Frontend & Backend)

**Terakhir Diperbarui:** 13 Desember 2026, 11:00 WIB  
**Status Proyek:** Tahap 2 (Aktif Berjalan) — Aplikasi Database (`/`) terpisah penuh dari Mode Demo (`/demo/`), Halaman Login (`/login/`), OCR Aktif (`RapidOCR` / `Tesseract`), Backend Django + SQLite (`db.sqlite3`)  
**Referensi Utama:** [PRD.md](./PRD.md)  
**Panduan Setup & Menjalankan:** [TUTORIAL_MENJALANKAN.md](./TUTORIAL_MENJALANKAN.md)

---

## 1. Pohon Folder Utama (`catatkas/`)

```text
catatkas/
├── .gitignore                               # Mengecualikan venv/, .env, db.sqlite3, media/, dan __pycache__/ dari Git
├── README.md                                # Ringkasan proyek, daftar fitur, tools, dan cara menjalankan singkat
├── PRD.md                                   # Dokumen spesifikasi produk & arsitektur (referensi utama, tidak dihapus)
├── STRUKTUR_PROYEK.md                       # Dokumen peta folder, fungsi file, relasi antar-file & log perubahan
├── TUTORIAL_MENJALANKAN.md                  # Panduan lengkap instalasi Python, DB PostgreSQL/SQLite, migrasi, & server
├── jalankan.bat                             # Launcher 1-klik Windows untuk menjalankan migrasi & server Django
├── index.html                               # Entry point utama aplikasi dasbor CatatKas
├── login.html                               # Halaman Login & Daftar interaktif (page loader, showcase, spinner tombol)
├── assets/
│   └── css/
│       └── styles.css                       # Stylesheet kustom pelengkap Tailwind CSS (tema gelap, kartu dompet, animasi)
├── js/
│   ├── app.js                               # Bootstrap aplikasi, status koneksi DB/Lokal, navigasi tab, & event global
│   ├── login.js                             # Interaktivitas login.html (page loader, showcase, strength meter, loading submit)
│   ├── data/
│   │   └── seedData.js                      # Data contoh awal untuk mode pratinjau offline (localStorage)
│   ├── services/
│   │   └── api.js                           # HTTP Client (fetch + CSRF + FormData) ke API Django (/api/*)
│   ├── state/
│   │   └── store.js                         # State management (Dual Mode: Backend DB & Fallback LocalStorage)
│   ├── utils/
│   │   ├── formatters.js                    # Pemformatan Rupiah, tanggal Indonesia, label, & status anggaran
│   │   └── parsers.js                       # Simulasi OCR lokal, parser/validator CSV, & ekspor CSV
│   └── components/
│       ├── charts.js                        # Grafik Chart.js (Doughnut pengeluaran & Bar arus kas bulanan)
│       ├── views.js                         # Generator HTML 4 tab utama + tombol tunggal Ubah/Kelola Kategori
│       └── modals.js                        # Handler modal (Transaksi, OCR, CSV, Dompet, Anggaran, Kelola Kategori)
└── backend/
    ├── .env                                 # Konfigurasi environment aktif (DB_ENGINE=sqlite, siap diganti ke postgresql)
    ├── .env.example                         # Template konfigurasi environment (.env) untuk PostgreSQL / SQLite
    ├── db.sqlite3                           # Database SQLite lokal hasil migrasi & seeding demo
    ├── manage.py                            # CLI utama Django (migrate, runserver, test, seed_demo, createsuperuser)
    ├── requirements.txt                     # Daftar dependency Python (Django, psycopg, Pillow, pytesseract, dll.)
    ├── catatkas_project/
    │   ├── __init__.py
    │   ├── settings.py                      # Konfigurasi Django, PostgreSQL/SQLite, CORS, Media, & Static Frontend
    │   ├── urls.py                          # Routing utama (/admin/, /api/, serta penyajian index.html, assets/, js/)
    │   ├── wsgi.py                          # Entry point WSGI
    │   └── asgi.py                          # Entry point ASGI
    └── finance/
        ├── __init__.py
        ├── apps.py                          # Registrasi app finance & koneksi Django Signals
        ├── admin.py                         # Registrasi model Account, Category, Transaction, Budget di Django Admin
        ├── models.py                        # Skema database ERD (Account, Category, Transaction, Budget)
        ├── signals.py                       # Auto-seeding 2 dompet awal & kategori standar saat user mendaftar
        ├── urls.py                          # Routing endpoint REST API (/api/*)
        ├── views.py                         # Controller API Auth, Bootstrap, CRUD Dompet/Kategori/Transaksi/Anggaran, OCR, CSV
        ├── tests.py                         # Unit test Django (atomic saldo, CRUD kategori, isolasi user, OCR & CSV)
        ├── migrations/
        │   └── 0001_initial.py              # Skema migrasi database awal (Account, Category, Transaction, Budget)
        ├── management/
        │   └── commands/
        │       └── seed_demo.py             # Command `python manage.py seed_demo` untuk membuat admin & user demo
        └── services/
            ├── __init__.py
            ├── transactions.py              # Logika atomik saldo (transaction.atomic(), F(), select_for_update())
            └── parsers.py                   # Layanan parsing Pillow + Tesseract OCR (regex Rp/TOTAL) & validator CSV
```

---

## 2. Penjelasan Detail Tiap Folder & File

### A. Root Folder (`catatkas/`)

1. **`PRD.md`**
   - **Fungsi:** Dokumen *Product Requirements Document* berisi spesifikasi produk, ERD database, dan tahapan pengembangan. Tidak dihapus.

2. **`STRUKTUR_PROYEK.md`**
   - **Fungsi:** Peta struktur folder, fungsi masing-masing file, relasi Frontend ↔ Backend ↔ Database, serta log perubahan bertanggal.

3. **`TUTORIAL_MENJALANKAN.md`**
   - **Fungsi:** Panduan langkah demi langkah setup Python, virtual environment, PostgreSQL/SQLite, migrasi database, menjalankan server Django, dan unit test.

4. **`index.html`**
   - **Fungsi:** Kerangka UI utama aplikasi CatatKas. Memuat Tailwind CSS, Chart.js, Google Fonts, panel status koneksi database/lokal di sidebar, serta seluruh modul JS secara berurutan (termasuk `js/services/api.js`).

---

### B. Folder Frontend (`assets/` dan `js/`)

5. **`assets/css/styles.css`**
   - Gaya khusus pelengkap Tailwind CSS: tema Light/Dark, angka tabular (`.font-mono-num`), gradien kartu dompet virtual, animasi modal, dan efek garis pemindai OCR.

6. **`js/services/api.js`** (`window.CatatKas.Api`)
   - **Fungsi:** Jembatan komunikasi HTTP/JSON & `multipart/form-data` dari browser ke Django Backend (`/api/*`).
   - **Fitur:** Deteksi otomatis server Django (`/api/health/`), penanganan `X-CSRFToken`, session cookie (`credentials: 'include'`), upload foto struk/OCR, serta endpoint CRUD Dompet, Kategori, Transaksi, Anggaran, dan CSV.

7. **`js/state/store.js`** (`window.CatatKas.Store`)
   - **Fungsi:** State management terpusat yang bekerja dalam **Dual Mode**:
     - **Mode `BACKEND`:** Ketika server Django aktif dan pengguna sudah login, seluruh CRUD langsung memanggil `Api.*` dan menyinkronkan data terbaru dari database (`/api/bootstrap/`).
     - **Mode `LOCAL`:** Ketika dibuka tanpa server (`file://` atau belum login), aplikasi tetap berjalan lancar menggunakan `localStorage` dan `seedData.js`.
   - **Pembaruan Kategori:** Mendukung penuh `addCategory()`, `updateCategory()`, dan `deleteCategory()` (dengan penanganan relasi `SET_NULL` pada transaksi & `CASCADE` pada anggaran).

8. **`js/components/views.js`** (`window.CatatKas.Views`)
   - Merender 4 tab utama: **Ringkasan**, **Transaksi**, **Anggaran**, dan **Dompet**.
   - **Pembaruan:** Pada bagian **Daftar Kategori Transaksi** di tab **Anggaran**, setiap kategori kini memiliki tombol **Edit (Ubah)** dan **Hapus** langsung pada kartunya.

9. **`js/components/modals.js`** (`window.CatatKas.Modals`)
   - Mengelola seluruh form modal secara `async`: Transaksi & Transfer (dengan upload `File` foto struk), Auto-Scan Struk OCR (memanggil `/api/ocr/scan/` saat backend aktif), Impor Mutasi CSV, Dompet Virtual, Anggaran Bulanan, Tambah/Ubah Kategori Kustom, serta Autentikasi Login & Daftar Akun ke database Django.

10. **`js/components/charts.js`**, **`js/utils/formatters.js`**, **`js/utils/parsers.js`**, **`js/data/seedData.js`**, **`js/app.js`**
    - Grafik Chart.js responsif tema gelap/terang, format Rupiah/tanggal/status anggaran, simulasi/ekspor CSV, serta koordinator navigasi & banner peringatan dini anggaran.

---

### C. Folder Backend Django (`backend/`)

11. **`backend/catatkas_project/`**
    - `settings.py`: Mengatur koneksi database **PostgreSQL** (`DB_ENGINE=postgresql`) maupun **SQLite** (`DB_ENGINE=sqlite`) dari `.env`, folder `MEDIA_ROOT` untuk foto struk, CORS, dan menyajikan folder frontend statis (`index.html`, `assets/`, `js/`).
    - `urls.py`: Mengarahkan `/admin/` ke Django Admin, `/api/` ke app `finance`, serta `/` ke halaman utama `index.html`.

12. **`backend/finance/models.py`**
    - Implementasi langsung dari ERD Section 5.2 di `PRD.md`:
      - `Account` (`UUIDField`, `account_type`, `card_color`, `balance`)
      - `Category` (`UUIDField`, `transaction_type`, `color_hex`, `UniqueConstraint` per user)
      - `Transaction` (`UUIDField`, `account` `PROTECT`, `to_account` `PROTECT`, `category` `SET_NULL`, `receipt_image`, `import_source`)
      - `Budget` (`UUIDField`, `category` `CASCADE`, `amount_limit`, `month`, `year`, `UniqueConstraint` bulanan)

13. **`backend/finance/services/transactions.py`**
    - Menangani `create_transaction_atomic`, `update_transaction_atomic`, `delete_transaction_atomic`, dan `bulk_import_transactions_atomic` menggunakan `with transaction.atomic():`, `select_for_update()`, dan `F('balance')` agar bebas *race condition*.

14. **`backend/finance/services/parsers.py`**
    - `extract_receipt_ocr()` & `parse_ocr_text()`: Membaca foto struk dengan Pillow + Tesseract OCR serta regex nominal `TOTAL` / `Rp` dan tanggal.
    - `parse_mutation_csv()`: Validasi baris CSV mutasi rekening sebelum bulk import.

15. **`backend/finance/signals.py` & `backend/finance/admin.py`**
    - Signal `post_save` pada `User` otomatis membuatkan 2 dompet awal (*Rekening Utama*, *Dompet Tunai*) dan 9 kategori standar saat pengguna baru mendaftar.
    - `admin.py` mendaftarkan seluruh model ke panel Django Admin untuk Superuser.

16. **`backend/finance/views.py`, `urls.py`, dan `tests.py`**
    - Menyediakan endpoint JSON API lengkap dengan isolasi ketat `user=request.user`, termasuk `PUT/PATCH/DELETE` kategori, agregasi realisasi anggaran via ORM `Sum('amount')`, ekspor CSV, serta unit test.

---

## 3. Diagram Relasi Antar-File & Lapisan Sistem

```mermaid
flowchart LR
    subgraph FE["Frontend (Browser)"]
        HTML["index.html"] --> APP["js/app.js"]
        APP --> VIEWS["js/components/views.js"]
        APP --> MODALS["js/components/modals.js"]
        APP --> CHARTS["js/components/charts.js"]
        VIEWS --> STORE["js/state/store.js"]
        MODALS --> STORE
        STORE -->|"Mode Offline"| SEED["seedData.js + localStorage"]
        STORE -->|"Mode Online"| API["js/services/api.js"]
    end

    subgraph BE["Backend (Django - backend/)"]
        URLS["catatkas_project/urls.py + finance/urls.py"] --> FVIEW["finance/views.py"]
        FVIEW --> TXSVC["finance/services/transactions.py"]
        FVIEW --> PARSER["finance/services/parsers.py"]
        FVIEW --> MODELS["finance/models.py"]
        TXSVC --> MODELS
        SIG["finance/signals.py"] --> MODELS
    end

    subgraph DB["Database & Storage"]
        PG[("PostgreSQL / SQLite")]
        MEDIA[("media/receipts/")]
    end

    API -->|"HTTP JSON / Multipart + CSRF"| URLS
    MODELS --> PG
    FVIEW --> MEDIA
```

---

## 4. Log Pembaruan Proyek

| Tanggal & Jam | Ringkasan Perubahan | File Terdampak |
| --- | --- | --- |
| **2026-12-06 15:22 WIB** | Pembuatan awal tampilan Frontend CatatKas lengkap (tanpa backend): layout responsif + Dark Mode, 4 tab (*Ringkasan, Transaksi, Anggaran, Dompet*), grafik Chart.js, modal Transaksi/Transfer, simulasi Scan Struk OCR, Impor/Ekspor CSV, serta dokumentasi struktur proyek. | `index.html`, `assets/css/styles.css`, `js/data/seedData.js`, `js/utils/formatters.js`, `js/utils/parsers.js`, `js/state/store.js`, `js/components/charts.js`, `js/components/views.js`, `js/components/modals.js`, `js/app.js`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 15:51 WIB** | **1)** Perbaikan CRUD Kategori di Frontend sehingga **Daftar Kategori Transaksi** dapat **diubah dan dihapus** (bukan hanya ditambah). **2)** Pembangunan **Backend Django** lengkap sesuai `PRD.md` (`Account`, `Category`, `Transaction`, `Budget`, `transaction.atomic()` + `F()`, Pillow/Tesseract OCR, CSV parser, Signals seeding, Admin, dan Unit Tests) dengan dukungan PostgreSQL & fallback SQLite. **3)** Integrasi Frontend ↔ Backend melalui `js/services/api.js` (Dual Mode: Database Online & Pratinjau Lokal). **4)** Penambahan `TUTORIAL_MENJALANKAN.md` dan pembaruan dokumentasi ini. | `index.html`, `js/services/api.js`, `js/state/store.js`, `js/components/views.js`, `js/components/modals.js`, `js/app.js`, `backend/**`, `TUTORIAL_MENJALANKAN.md`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 16:21 WIB** | Setup penuh runtime lokal & database: instalasi **Python 3.12.8**, pembuatan `backend/venv`, instalasi `requirements.txt`, aktivasi `.env` (`sqlite`), pembuatan migrasi `0001_initial.py` & `migrate` ke `db.sqlite3`, penambahan management command `seed_demo.py` (akun demo `raka_pratama` & superuser `admin`), verifikasi 4 unit test Django (`OK`), serta menjalankan server aktif di `http://127.0.0.1:8000/`. | `backend/.env`, `backend/db.sqlite3`, `backend/finance/migrations/0001_initial.py`, `backend/finance/management/commands/seed_demo.py`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 16:29 WIB** | Konfigurasi dukungan **Supabase PostgreSQL** di Django (`settings.py` mendukung `DATABASE_URL`, otomatis `sslmode=require` untuk host Supabase, dan `DISABLE_SERVER_SIDE_CURSORS` untuk Transaction Pooler port `6543`) serta pembaruan panduan Supabase di `TUTORIAL_MENJALANKAN.md`. | `backend/catatkas_project/settings.py`, `backend/.env.example`, `backend/.env`, `TUTORIAL_MENJALANKAN.md`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 16:33 WIB** | Mengembalikan konfigurasi database ke pengaturan awal lokal (`DB_ENGINE=sqlite` pada `backend/db.sqlite3` dan opsi `postgresql` lokal di `settings.py` / `.env` / `TUTORIAL_MENJALANKAN.md`) karena kuota Supabase pengguna sudah mencapai batas. Semua fitur penuh tetap terhubung ke database lokal `db.sqlite3`. | `backend/catatkas_project/settings.py`, `backend/.env.example`, `backend/.env`, `TUTORIAL_MENJALANKAN.md`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 16:37 WIB** | Pembuatan halaman login khusus yang menarik & interaktif (`login.html` + `js/login.js` pada rute `/login/`), dilengkapi *page-open loading overlay*, *feature showcase interaktif*, toggle show/hide password, *password strength meter*, tombol isi akun demo, dan *loading spinner* + *progress bar* saat menekan tombol Login/Daftar. | `login.html`, `js/login.js`, `assets/css/styles.css`, `js/app.js`, `backend/catatkas_project/urls.py`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 16:48 WIB** | **1)** Memisahkan rute aplikasi utama (`/`, wajib login database & logout langsung ke `/login/` tanpa kembali ke mode lokal) dan rute demo khusus (`/demo/`). **2)** Tautan demo pada `login.html` diarahkan ke `/demo/`. **3)** Merapikan Daftar Kategori Transaksi dengan 1 tombol **Ubah / Kelola Kategori** (`openManageCategoriesModal`) untuk mengedit & menghapus kategori dari satu modal terpusat. | `index.html`, `login.html`, `js/login.js`, `js/state/store.js`, `js/app.js`, `js/components/views.js`, `js/components/modals.js`, `backend/catatkas_project/urls.py`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 17:01 WIB** | Mengaktifkan **RapidOCR (`rapidocr-onnxruntime`)** di `backend/venv` dan `services/parsers.py` sebagai engine OCR otomatis tanpa installer sistem (dengan tetap mendukung Tesseract bila tersedia), serta meningkatkan parser nominal & kategori otomatis pada gambar struk dan `modals.js`. | `backend/requirements.txt`, `backend/finance/services/parsers.py`, `js/components/modals.js`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 17:29 WIB** | Inisialisasi repositori Git lokal (`main`) dan penambahan `.gitignore` untuk mengecualikan file sensitif/lingkungan lokal (`backend/.env`, `backend/venv/`, `backend/db.sqlite3`, `backend/media/`, `__pycache__/`) sebelum push ke GitHub. | `.gitignore`, `STRUKTUR_PROYEK.md` |
| **2026-12-06 17:37 WIB** | Penambahan `README.md` ringkas berbahasa Indonesia (fitur utama, tools yang digunakan, dan cara menjalankan singkat) serta pembaruan dokumen ini. | `README.md`, `STRUKTUR_PROYEK.md` |
| **2026-12-13 10:50 WIB** | Penambahan launcher 1-klik `jalankan.bat` agar server backend & frontend dapat dijalankan langsung tanpa error `Activate.ps1` ExecutionPolicy atau salah direktori, serta pembaruan `TUTORIAL_MENJALANKAN.md`. | `jalankan.bat`, `TUTORIAL_MENJALANKAN.md`, `STRUKTUR_PROYEK.md` |
| **2026-12-13 11:00 WIB** | Pembaruan `README.md` berbahasa Indonesia (menambahkan cara cepat `jalankan.bat`), sinkronisasi dengan `origin/main` di GitHub (`TakaAlfariza/CatatKas`), dan push pembaruan ke GitHub. | `README.md`, `jalankan.bat`, `TUTORIAL_MENJALANKAN.md`, `STRUKTUR_PROYEK.md` |
