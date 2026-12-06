# Product Requirements Document (PRD)

**Nama Proyek:** CatatKas (Aplikasi Pelacak Keuangan Pribadi & Anggaran)  
**Tech Stack Utama:** Python, Django, PostgreSQL, HTML/Tailwind CSS, HTMX, Chart.js, Pillow / Tesseract OCR  
**Tujuan:** Proyek Portofolio Full-Stack / Backend Engineering  

---

## 1. Latar Belakang & Masalah (Problem Statement)

Banyak individu (terutama mahasiswa dan pekerja muda) kesulitan mengelola arus kas pribadi karena pencatatan yang dilakukan secara manual atau terpisah di berbagai aplikasi bank dan *e-wallet*. Masalah utama yang sering muncul meliputi:

1. **Kebocoran Anggaran (*Overspending*):** Pengeluaran kecil harian (kopi, transportasi online, langganan digital) tidak terasa hingga memakan porsi kebutuhan pokok sebelum akhir bulan.
2. **Kurangnya Peringatan Dini:** Pengguna baru menyadari dana menipis setelah saldo rekening hampir habis, bukan saat pengeluaran mulai mendekati batas wajar.
3. **Kelelahan Mencatat Manual (*Manual Entry Fatigue*):** Mencatat transaksi satu per satu sering membuat pengguna berhenti menggunakan aplikasi keuangan.

---

## 2. Batasan Sistem & Solusi Otomatisasi (Scope Clarification)

* **Pencatatan Multi-Dompet Mandiri (Bukan Open Banking):** Karena regulasi perbankan dan keamanan demo portofolio, aplikasi ini tidak terhubung langsung ke API server bank/e-wallet asli. Pengguna mengatur saldo awal tiap dompet, dan sistem secara otomatis menghitung serta memperbarui saldo secara *real-time* di database setiap kali terjadi transaksi.
* **Jembatan Otomatisasi Input:** Untuk meminimalkan pencatatan manual, SakuKu dilengkapi dengan dua fitur otomatisasi:
  1. **Impor Mutasi Massal (CSV):** Mengunggah file mutasi rekening/e-wallet untuk dicatat sekaligus.
  2. **Auto-Scan Struk (OCR):** Mengekstrak nominal dan keterangan belanja secara otomatis dari foto struk atau *screenshot* bukti transfer QRIS.

---

## 3. Target Pengguna & Hak Akses (User Roles)

* **Regular User (Pengguna Utama):** Dapat membuat akun, mengelola dompet/rekening sendiri, membuat kategori kustom, mencatat transaksi, mengimpor mutasi CSV, memindai struk OCR, mengatur anggaran bulanan, serta mengunduh laporan. *Isolasi data ketat: Pengguna A tidak dapat melihat atau mengubah data Pengguna B.*
* **Superuser / Admin:** Mengelola sistem melalui Django Admin (memantau metrik pengguna aktif dan melakukan *maintenance* data).

---

## 4. Fitur Utama (Functional Requirements)

### 4.1. Manajemen Dompet / Akun Keuangan (*Virtual Wallets*)
* Pengguna dapat membuat dan memantau berbagai sumber dana (contoh: *BCA Utama, GoPay, Bibit/Tabungan, Tunai*) dengan tampilan kartu dompet virtual.
* Saldo tiap dompet diperbarui secara otomatis dan atomik setiap kali ada transaksi baru, pembaruan, penghapusan, atau transfer antar-dompet.

### 4.2. Pencatatan Transaksi, Transfer & Auto-Scan Struk (OCR)
* **Jenis Transaksi:**
  * *Income* (Pemasukan): Menambah saldo akun tujuan.
  * *Expense* (Pengeluaran): Mengurangi saldo akun sumber dan menghitung progres pemakaian anggaran kategori terkait.
  * *Transfer*: Memindahkan saldo dari `source_account` ke `destination_account` tanpa memengaruhi total kekayaan bersih maupun statistik pengeluaran bulanan.
* **Lampiran & Auto-Scan Struk (OCR):**
  * Pengguna dapat mengunggah foto struk atau mengambil foto langsung dari kamera ponsel (`ImageField`).
  * Sistem memproses gambar struk menggunakan OCR untuk mendeteksi total nominal dan nama merchant secara otomatis ke dalam formulir transaksi agar pengguna tinggal memverifikasi dan menyimpan.

### 4.3. Impor Mutasi Rekening (Bulk CSV Import)
* Pengguna dapat mengunggah file `.csv` hasil unduhan mutasi m-banking atau e-wallet.
* Sistem memvalidasi kolom (Tanggal, Keterangan, Tipe Debit/Kredit, Nominal), menampilkan pratinjau data sebelum disimpan, dan memasukkan seluruh transaksi valid ke database sekaligus.

### 4.4. Sistem Anggaran Bulanan (*Budgeting & Alerts*)
* Pengguna dapat menambah, mengubah batas nominal, dan memantau anggaran per kategori untuk bulan/tahun tertentu.
* **Logika Peringatan (Alert System):**
  * **Aman (< 80%):** Indikator hijau.
  * **Peringatan (80% - 99%):** Indikator kuning + *banner* peringatan dini di bagian atas dasbor.
  * **Melebihi Batas ($\ge$ 100%):** Indikator merah (*Overbudget*).

### 4.5. Dasbor Analitik Modern, Dark Mode & Ekspor Laporan
* Antarmuka responsif dengan navigasi multi-tab (*Ringkasan, Anggaran, Dompet*) serta dukungan **Dark Mode / Light Mode**.
* Visualisasi grafik donat (*Doughnut Chart*) untuk proporsi pengeluaran per kategori dan grafik batang (*Bar Chart*) untuk perbandingan arus kas bulanan.
* Pencarian transaksi *real-time*, filter tipe transaksi, dan ekspor laporan terfilter ke format **CSV**.

---

## 5. Rancangan Struktur Model & Relasi Database (ERD)

### 5.1. Diagram Relasi Entitas (Mermaid ERD)

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : owns
    USER ||--o{ CATEGORY : creates
    USER ||--o{ TRANSACTION : records
    USER ||--o{ BUDGET : sets

    ACCOUNT ||--o{ TRANSACTION : "source (from)"
    ACCOUNT ||--o{ TRANSACTION : "destination (to)"

    CATEGORY ||--o{ TRANSACTION : categorizes
    CATEGORY ||--o{ BUDGET : "allocated to"

    USER {
        int id PK
        string username
        string email
        string password
    }

    ACCOUNT {
        uuid id PK
        int user_id FK
        string name
        string account_type
        string card_color
        decimal balance
        datetime created_at
    }

    CATEGORY {
        uuid id PK
        int user_id FK
        string name
        string transaction_type
        string icon
        string color_hex
    }

    TRANSACTION {
        uuid id PK
        int user_id FK
        uuid account_id FK
        uuid to_account_id FK "Nullable (khusus Transfer)"
        uuid category_id FK "Nullable (khusus Transfer)"
        string transaction_type
        decimal amount
        date transaction_date
        text description
        string receipt_image "Nullable"
        string import_source "MANUAL | OCR | CSV"
        datetime created_at
    }

    BUDGET {
        uuid id PK
        int user_id FK
        uuid category_id FK
        decimal amount_limit
        int month
        int year
        datetime updated_at
    }
```

### 5.2. Detail Skema Model Django (`models.py`)

#### 1. `Account` (Dompet / Rekening)
* `id`: `UUIDField` (Primary Key).
* `user`: `ForeignKey(User, on_delete=models.CASCADE, related_name='accounts')`
* `name`: `CharField(max_length=100)` — Contoh: *"BCA Utama"*, *"GoPay"*, *"Dompet Tunai"*.
* `account_type`: `CharField` dengan pilihan: `BANK`, `EWALLET`, `CASH`, `INVESTMENT`.
* `card_color`: `CharField(max_length=30, default='blue')` — Tema warna kartu dompet virtual di UI.
* `balance`: `DecimalField(max_digits=15, decimal_places=2, default=0.00)` — Menggunakan `DecimalField` untuk menjaga presisi angka keuangan.
* `created_at`: `DateTimeField(auto_now_add=True)`

#### 2. `Category` (Kategori Transaksi)
* `id`: `UUIDField` (Primary Key).
* `user`: `ForeignKey(User, on_delete=models.CASCADE, related_name='categories')`
* `name`: `CharField(max_length=100)` — Contoh: *"Gaji"*, *"Makan & Minum"*, *"Transportasi"*.
* `transaction_type`: `CharField` dengan pilihan: `INCOME` atau `EXPENSE`.
* `color_hex`: `CharField(max_length=7, default="#6366F1")` — Warna indikator grafik dan kategori.
* **Constraint:** `UniqueConstraint(fields=['user', 'name', 'transaction_type'], name='unique_user_category')`.

#### 3. `Transaction` (Catatan Transaksi)
* `id`: `UUIDField` (Primary Key).
* `user`: `ForeignKey(User, on_delete=models.CASCADE, related_name='transactions')`
* `account`: `ForeignKey(Account, on_delete=models.PROTECT, related_name='outgoing_transactions')`
* `to_account`: `ForeignKey(Account, on_delete=models.PROTECT, null=True, blank=True, related_name='incoming_transfers')` — Diisi hanya saat `transaction_type == 'TRANSFER'`.
* `category`: `ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True, related_name='transactions')`
* `transaction_type`: `CharField` dengan pilihan: `INCOME`, `EXPENSE`, `TRANSFER`.
* `amount`: `DecimalField(max_digits=15, decimal_places=2)` — Nilai selalu positif ($> 0$).
* `transaction_date`: `DateField(db_index=True)`
* `description`: `TextField(blank=True)`
* `receipt_image`: `ImageField(upload_to='receipts/%Y/%m/', null=True, blank=True)`
* `import_source`: `CharField(max_length=10, default='MANUAL')` — Pilihan: `MANUAL`, `OCR`, `CSV` (untuk melacak asal pencatatan data).
* `created_at`: `DateTimeField(auto_now_add=True)`

#### 4. `Budget` (Batas Anggaran Bulanan)
* `id`: `UUIDField` (Primary Key).
* `user`: `ForeignKey(User, on_delete=models.CASCADE, related_name='budgets')`
* `category`: `ForeignKey(Category, on_delete=models.CASCADE, related_name='budgets')`
* `amount_limit`: `DecimalField(max_digits=15, decimal_places=2)`
* `month`: `PositiveSmallIntegerField()` (`1` - `12`).
* `year`: `PositiveIntegerField()` (Contoh: `2026`).
* **Constraint:** `UniqueConstraint(fields=['user', 'category', 'month', 'year'], name='unique_monthly_budget')`.

---

## 6. Arsitektur & Logika Bisnis Penting

1. **Integritas Saldo dengan `transaction.atomic()` & `F()` Expressions:**
   Seluruh proses pembuatan, pembaruan, penghapusan transaksi, maupun impor massal CSV wajib dibungkus dalam `with transaction.atomic():` menggunakan `F('balance')` agar saldo dompet tidak pernah mengalami *race condition*.
2. **Perhitungan Progres Anggaran Dinamis:**
   Realisasi pengeluaran pada model `Budget` dihitung secara dinamis menggunakan agregasi Django ORM (`Sum('amount')`) berdasarkan kecocokan `user`, `category`, `month`, dan `year` pada tabel `Transaction`.
3. **Layanan Ekstraksi Struk & Mutasi (`services/parsers.py`):**
   Memisahkan logika parsing gambar OCR (menggunakan regex untuk mendeteksi pola nominal `Rp` / `TOTAL`) dan parsing baris CSV dari `views.py` agar kode tetap bersih dan mudah diuji (*unit testable*).
4. **Default Seeding via Django Signals:**
   Saat pengguna baru mendaftar, sistem otomatis membuatkan 2 dompet awal (*Dompet Tunai*, *Rekening Utama*) serta kategori standar melalui `post_save` signal.

---

## 7. Tahapan Pengembangan (Milestones)

* **Fase 1 (Setup & Core Models):** Inisialisasi proyek Django, konfigurasi PostgreSQL, pembuatan model database, serta migrasi.
* **Fase 2 (Autentikasi & Seeding):** Sistem registrasi/login dan sinyal pembuatan data awal.
* **Fase 3 (Service Layer Transaksi & Anggaran):** Implementasi CRUD transaksi atomik, transfer antar-akun, dan perhitungan peringatan anggaran 80%.
* **Fase 4 (Fitur Otomatisasi OCR & CSV Import):** Integrasi endpoint HTMX untuk pemindaian foto struk dan unggah mutasi CSV.
* **Fase 5 (UI Polish, Testing & Deployment):** Penyempurnaan antarmuka responsif/Dark Mode, *Unit Testing*, kontainerisasi Docker, dan *deployment* ke cloud.


Buatkan .md untuk menjelaskan project ini, dari step awal apa yang dikerjakan lebih dulu, library yang digunakan dll, dari folder utama, relasinya agar tidak bingung saat membuka filenya (buat sejelas mungkin dari folder apa dan filenya apa) update selalu ketika ada yang berubah, jangan hapus document ini, tiap kali ada update saya akan memberitahu anda dari jam dan tanggalnya.