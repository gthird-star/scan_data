# TKA Document Extractor & OCR System

Aplikasi Enterprise Full-Stack untuk ekstraksi otomatis dokumen laporan bulanan Tenaga Kerja Asing (TKA) berbasis PDF scan (Karyawan Organik & Tamu Asing) ke dalam database Supabase PostgreSQL, SQL Dump, serta format Excel/XLSX.

---

## Arsitektur Sistem

1. **Frontend & API Gateway (Next.js 16 App Router)**:
   - Terletak di port `3005`.
   - Mengelola antarmuka dashboard admin, unggah dokumen PDF dengan drag & drop, verifikasi/koreksi data interaktif split-screen, manajemen batch record, ekspor SQL/Excel, serta backup & restore.
2. **Backend OCR Worker (FastAPI Python)**:
   - Terletak di port `8000`.
   - Menggunakan `pypdfium2` untuk rendering halaman PDF dan RapidOCR / Tesseract untuk ekstraksi teks grid tabel laporan TKA.
3. **Database (Supabase PostgreSQL)**:
   - Menggunakan skema relasional terstruktur (`extraction_batches`, `tka_pekerja`, `tka_tamu_asing`, dan `audit_log`) dengan dukungan Service Role Key untuk bypass Row Level Security (RLS) saat operasi tulis server-side.

---

## Struktur Direktori Proyek

```text
Scan/
├── app/                  # Next.js App Router (Halaman Admin, Upload, Records, Ekspor, API Routes)
├── components/           # Komponen UI (Sidebar, Input, Button, CustomSelect)
├── lib/                  # Logika Database (Supabase client, db.ts, auth, utils)
├── python-worker/        # Backend FastAPI untuk ekstraksi PDF & OCR
├── supabase/             # Skema SQL, migrasi, dan seed data
├── .env.local            # Konfigurasi Environment lokal Next.js
└── README.md             # Dokumentasi utama proyek
```

---

## Panduan Menjalankan Proyek Secara Lokal

### 1. Prasyarat
- Node.js (v18+)
- Python (v3.10+)
- Akun / Project Supabase

### 2. Konfigurasi Environment
Salin file `.env.example` menjadi `.env.local` di root folder dan isi variabel berikut:
```env
ADMIN_PASSCODE=123456
AUTH_SECRET=pilih_random_string_aman_tka_extractor
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
NEXT_PUBLIC_PYTHON_WORKER_URL=http://127.0.0.1:8000
PYTHON_WORKER_URL=http://127.0.0.1:8000
NEXT_PUBLIC_WORKER_API_KEY=your_worker_secret_key
```
Dan pastikan file `.env` di dalam folder `python-worker/` disesuaikan:
```env
PORT=8000
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3005,*
WORKER_API_KEY=your_worker_secret_key
```

### 3. Menjalankan Python Worker (Port 8000)
```powershell
cd python-worker
python -m venv venv
# Windows:
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --port 8000 --reload
```

### 4. Menjalankan Next.js Frontend (Port 3005)
Buka terminal baru di root folder proyek:
```powershell
npm install
npm run dev
```
Buka browser di `http://localhost:3005` (atau port yang aktif).

---

## Fitur Utama

- **Unggah & Ekstraksi PDF Cerdas**: Menerima file PDF laporan bulanan TKA hingga 50MB, mendeteksi tabel TKA Pekerja dan Tamu Asing secara otomatis via OCR.
- **Modal Verifikasi & Koreksi Split-Screen**: Memungkinkan admin membandingkan dokumen PDF asli di sebelah kiri dengan tabel data hasil ekstraksi di sebelah kanan, lengkap dengan penandaan warna untuk data yang perlu diperiksa atau mendekati masa kedaluwarsa.
- **Normalisasi Otomatis Data**: Pembersihan otomatis format tanggal (`YYYY-MM-DD` atau `null`) dan normalisasi jenis kelamin (`L` / `P`) untuk mencegah pelanggaran konstrain database.
- **Manajemen Batch & Hapus Terstruktur**: Mengelola laporan per file (batch) secara modular, termasuk fitur hapus batch beserta seluruh record anak secara aman lewat Service Role.
- **Ekspor SQL & Excel Global / Per Batch**: Menghasilkan script INSERT SQL siap eksekusi dan laporan Excel (.xlsx) instan.
