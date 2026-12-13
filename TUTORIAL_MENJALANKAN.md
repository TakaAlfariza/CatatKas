# Tutorial Menjalankan CatatKas (Full-Stack: Frontend + Backend Django + Database)

Panduan langkah demi langkah untuk menjalankan aplikasi **CatatKas** secara penuh (*Frontend + Backend Django + Database PostgreSQL / SQLite*) di Windows.

---

## Prasyarat Sistem

1. **Python 3.11 atau 3.12+**
   - Unduh dari situs resmi: https://www.python.org/downloads/windows/
   - **PENTING:** Saat instalasi di Windows, centang opsi **"Add python.exe to PATH"** sebelum klik *Install Now*.
   - Verifikasi di PowerShell:
     ```powershell
     python --version
     ```
2. **PostgreSQL** *(disarankan sesuai PRD.md; jika belum punya, bisa pakai SQLite bawaan Python dulu)*
   - Unduh dari: https://www.postgresql.org/download/windows/
   - Catat password user `postgres` saat instalasi.
3. **(Opsional) Tesseract OCR** — hanya jika ingin menguji ekstraksi teks foto struk secara nyata di backend:
   - Unduh installer Windows UB Mannheim: https://github.com/UB-Mannheim/tesseract/wiki
   - Saat instalasi, centang *Additional script/language data* jika ingin dukungan Bahasa Indonesia (`ind`).

---

## Langkah 1 — Masuk ke Folder Backend & Buat Virtual Environment

Buka **PowerShell** atau Terminal di VS Code/Antigravity, lalu arahkan ke folder `backend`:

```powershell
cd "c:\Users\USER\Documents\Project Web\catatkas\backend"
python -m venv venv
.\venv\Scripts\Activate.ps1
```

> Jika muncul error *Execution Policy* saat menjalankan `Activate.ps1`, jalankan sekali saja:
> ```powershell
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```
> lalu ulangi `.\venv\Scripts\Activate.ps1`.

---

## Langkah 2 — Install Dependency Python

```powershell
pip install -r requirements.txt
```

Paket yang akan terpasang: `Django`, `psycopg[binary]`, `Pillow`, `pytesseract`, `python-dotenv`, dan `django-cors-headers`.

---

## Langkah 3 — Konfigurasi File `.env` & Database

Salin file contoh konfigurasi `.env.example` menjadi `.env`:

```powershell
Copy-Item .env.example .env
```

Buka `backend/.env` dan pilih salah satu mode database:

### Opsi A: Menggunakan **SQLite** (Aktif Sekarang — Tanpa Install PostgreSQL)
Cukup atur `DB_ENGINE=sqlite` di `backend/.env`:
```env
DB_ENGINE=sqlite
```
Database otomatis tersimpan sebagai file `backend/db.sqlite3`.

### Opsi B: Menggunakan **PostgreSQL Lokal** (Sesuai PRD)
1. Buka **pgAdmin** atau `psql`, lalu buat database kosong bernama `catatkas_db`:
   ```sql
   CREATE DATABASE catatkas_db;
   ```
2. Pastikan isi `backend/.env`:
   ```env
   DB_ENGINE=postgresql
   DB_NAME=catatkas_db
   DB_USER=postgres
   DB_PASSWORD=password_postgres_anda
   DB_HOST=127.0.0.1
   DB_PORT=5432
   ```

---

## Langkah 4 — Migrasi Database, Data Demo & Akun Admin

Jalankan perintah berikut secara berurutan di dalam folder `backend` (dengan `venv` aktif):

```powershell
python manage.py makemigrations
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
```

Perintah `seed_demo` otomatis membuat akun demo (`raka_pratama` / `catatkas123`) dan admin (`admin` / `admin123`). Jika ingin membuat superuser tambahan, ikuti prompt `createsuperuser`.

---

## Langkah 5 — Jalankan Server Backend + Frontend

### Cara Paling Mudah (1-Klik di Windows)
Klik dua kali file **`jalankan.bat`** di folder utama proyek (`catatkas\jalankan.bat`), atau jalankan dari PowerShell:
```powershell
.\jalankan.bat
```
*(Cara ini otomatis memakai `backend\venv\Scripts\python.exe`, sehingga bebas dari error `ExecutionPolicy` atau salah folder.)*

### Cara Manual dari Terminal
Pastikan posisi terminal berada di folder `backend`, lalu jalankan:
```powershell
cd "c:\Users\USER\Documents\Project Web\catatkas\backend"
.\venv\Scripts\python.exe manage.py runserver
```

Setelah server berjalan, buka browser ke:
- **Aplikasi Utama (Database):** http://127.0.0.1:8000/
- **Halaman Login:** http://127.0.0.1:8000/login/ (akun demo: `raka_pratama` / `catatkas123`)
- **Mode Demo Offline:** http://127.0.0.1:8000/demo/
- **Django Admin (Superuser):** http://127.0.0.1:8000/admin/ (`admin` / `admin123`)

---

## Langkah 6 — Menghubungkan Akun di Frontend ke Database

1. Saat pertama kali dibuka, sidebar kiri bawah akan menampilkan status **"Backend Siap (Online)"** sementara tampilan menampilkan data pratinjau lokal.
2. Klik tombol **Login Database** (di sidebar kiri bawah) atau klik profil pengguna di kanan atas.
3. Pilih tab **Daftar Baru**, isi *Nama Lengkap, Email, Username, Password* → klik **Daftar & Inisialisasi Dompet**.
4. Sistem backend akan otomatis:
   - Membuat akun baru di database dengan isolasi data per user.
   - Menjalankan *Django Signal* (`finance/signals.py`) untuk membuatkan **2 dompet awal** (*Rekening Utama* & *Dompet Tunai*) serta **kategori standar** (*Gaji, Makan & Minum, Transportasi, dll.*).
5. Sidebar kiri bawah akan berubah menjadi **"Mode Database — Terhubung"**. Mulai dari titik ini:
   - Tambah/ubah/hapus **Dompet**, **Kategori**, **Transaksi**, **Transfer**, **Anggaran**, **Impor CSV**, dan **Upload Struk** langsung tersimpan permanen ke PostgreSQL/SQLite.

---

## Langkah 7 — Menjalankan Pengujian Otomatis (Unit Test)

Untuk memverifikasi logika saldo atomik (`transaction.atomic()` & `F()`), CRUD kategori, isolasi antar-user, serta parser OCR/CSV:

```powershell
python manage.py test
```

---

## Ringkasan Endpoint API Backend (`/api/*`)

| Endpoint | Metode | Fungsi |
| --- | --- | --- |
| `/api/health/` | `GET` | Cek status server Django & ambil CSRF token |
| `/api/auth/register/` | `POST` | Registrasi akun baru + *auto-seeding* dompet & kategori |
| `/api/auth/login/` | `POST` | Login sesi user |
| `/api/auth/logout/` | `POST` | Logout sesi user |
| `/api/bootstrap/` | `GET` | Ambil seluruh dompet, kategori, transaksi, dan anggaran milik user login |
| `/api/accounts/` & `/api/accounts/<uuid>/` | `GET, POST, PUT, DELETE` | CRUD Dompet Virtual (dilindungi `PROTECT` jika ada transaksi) |
| `/api/categories/` & `/api/categories/<uuid>/` | `GET, POST, PUT, DELETE` | CRUD Kategori Transaksi (Tambah, Ubah, Hapus) |
| `/api/transactions/` & `/api/transactions/<uuid>/` | `GET, POST, PUT, DELETE` | CRUD Transaksi & Transfer atomik + upload `receipt_image` |
| `/api/transactions/export-csv/` | `GET` | Unduh laporan transaksi terfilter dalam format CSV |
| `/api/budgets/` & `/api/budgets/<uuid>/` | `GET, POST, DELETE` | Atur/hapus batas anggaran bulanan |
| `/api/ocr/scan/` | `POST` | Ekstraksi struk belanja menggunakan Pillow + Tesseract OCR |
| `/api/csv/preview/` & `/api/csv/import/` | `POST` | Validasi & impor massal mutasi rekening `.csv` |
