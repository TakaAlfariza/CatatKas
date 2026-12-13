# CatatKas

Aplikasi web untuk mencatat arus kas pribadi, mengelola saldo di banyak dompet sekaligus, dan memantau batas anggaran bulanan agar pengeluaran harian tetap terkendali.

## Fitur

- **Dompet Virtual & Transfer Saldo**
  Catat saldo dari berbagai sumber dana (Rekening Bank, E-Wallet, Uang Tunai, Investasi). Saldo diperbarui otomatis saat ada pemasukan, pengeluaran, edit/hapus transaksi, maupun transfer antar-dompet tanpa memengaruhi statistik pengeluaran bulanan.
- **Pencatatan Transaksi & Kategori Kustom**
  Mendukung pemasukan, pengeluaran, transfer, serta lampiran foto struk. Kategori transaksi dapat ditambah, diubah, dan dihapus sesuai kebutuhan masing-masing pengguna.
- **Anggaran Bulanan & Peringatan Dini**
  Atur batas pengeluaran per kategori per bulan dengan indikator progres otomatis: aman (`< 80%`), peringatan kuning (`80% - 99%`), dan melebihi batas (`>= 100%`) beserta banner peringatan di dasbor.
- **Scan Struk Otomatis (OCR)**
  Unggah foto struk belanja atau bukti QRIS untuk mengekstrak nama merchant, tanggal, dan nominal total langsung ke form transaksi sebelum disimpan.
- **Impor & Ekspor CSV**
  Unggah mutasi rekening dalam format `.csv` dengan pratinjau validasi baris sebelum masuk ke database, serta ekspor riwayat transaksi terfilter ke file `.csv`.
- **Dasbor Grafik, Mode Gelap & Demo Terpisah**
  Dilengkapi grafik proporsi pengeluaran, perbandingan arus kas 6 bulan, pencarian transaksi real-time, mode terang/gelap, halaman login (`/login/`), dan halaman demo offline terpisah (`/demo/`).

## Tools yang Digunakan

- **Backend:** Python 3.12, Django 5
- **Database:** PostgreSQL / SQLite (konfigurasi lewat `.env`)
- **OCR & Pengolahan Gambar:** Pillow, RapidOCR (`rapidocr-onnxruntime`), PyTesseract
- **Frontend:** HTML, Tailwind CSS, JavaScript, Chart.js

## Cara Menjalankan Singkat

Jika sudah menyiapkan `backend/venv`, di Windows cukup klik dua kali **`jalankan.bat`** (atau jalankan `.\jalankan.bat` di terminal). Untuk setup awal dari nol:

```bash
cd backend
python -m venv venv
# Windows PowerShell: .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Buka `http://127.0.0.1:8000/` di browser (akun demo bawaan: `raka_pratama` / `catatkas123`, atau daftar akun baru langsung dari halaman login). Untuk panduan instalasi lengkap dan peta struktur folder, lihat [TUTORIAL_MENJALANKAN.md](./TUTORIAL_MENJALANKAN.md) dan [STRUKTUR_PROYEK.md](./STRUKTUR_PROYEK.md).
