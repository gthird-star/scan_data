---
sdk: docker
app_port: 7860
title: TKA OCR Worker
emoji: 📄
colorFrom: blue
colorTo: indigo
pinned: false
---

# TKA OCR Extraction Worker (FastAPI)

Worker backend berbasis FastAPI dan RapidOCR / Tesseract untuk ekstraksi dokumen PDF laporan bulanan Tenaga Kerja Asing (TKA).

## Fitur Backend
- **Endpoint `/extract-to-sql`, `/extract`, `/ocr`**: Menerima file PDF berformat `UploadFile`, melakukan rendering halaman PDF via `pypdfium2`, mengekstraksi grid tabel menggunakan OCR, dan mengembalikan struktur JSON terstandar (`tka_pekerja`, `tka_tamu_asing`, `warnings`).
- **Endpoint `/export-sql`**: Menghasilkan file SQL dump dari data terekstraksi.
- **Keamanan API Key**: Dilindungi dengan header `Authorization: Bearer <WORKER_API_KEY>` yang diselaraskan dengan Next.js.

## Menjalankan Worker Secara Lokal
1. Masuk ke direktori `python-worker/`:
   ```powershell
   cd python-worker
   ```
2. Buat dan aktifkan virtual environment:
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
3. Install dependensi:
   ```powershell
   pip install -r requirements.txt
   ```
4. Jalankan server FastAPI:
   ```powershell
   python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```

Didesain untuk di-deploy ke Hugging Face Spaces menggunakan Docker SDK atau server VPS mandiri.
