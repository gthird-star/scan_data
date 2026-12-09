# TKA PDF Extractor (KEK Gresik)

Aplikasi full-stack ekstraksi laporan bulanan TKA (PDF scan) ke PostgreSQL / SQL / Excel.

## Struktur
- `app/` + `components/` + `lib/`: Frontend Next.js 16 (App Router) + Tailwind CSS + Supabase.
- `python-worker/`: Backend OCR FastAPI (`pypdfium2` + Tesseract CLI / RapidOCR fallback).
- `supabase/migrations/001_initial_schema.sql`: Skema PostgreSQL (`users`, `extraction_batches`, `tka_pekerja`, `tka_tamu_asing`, `audit_log`).

## Menjalankan Lokal

1. Copy `.env.example` menjadi `.env.local` (opsional jika ingin tes pakai JSON lokal dulu).
2. Jalankan Python OCR Worker:
   ```powershell
   cd python-worker
   python -m uvicorn main:app --port 8000
   ```
3. Jalankan Next.js:
   ```powershell
   pnpm install
   pnpm dev
   ```
4. Buka `http://localhost:3005`.

## Deploy
- **Frontend**: Deploy folder `Scan/` ke Vercel, set env `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PYTHON_WORKER_URL`, `ADMIN_PASSCODE`, `AUTH_SECRET`.
- **Python Worker**: Deploy `Scan/python-worker/Dockerfile` ke Railway / VPS.
