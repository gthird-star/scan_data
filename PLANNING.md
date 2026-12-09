# PROJECT: Aplikasi Ekstraksi PDF TKA → Database & CRUD Dashboard

**Status**: Planning Phase  
**Last Updated**: 2026-12-09  
**Target Directory**: `D:\Website Ujicoba\Maganghub Project\Scan`

---

## 1. REQUIREMENT & OBJECTIVES

### 1.1 Business Requirement
- Otomasi ekstraksi laporan bulanan TKA (Tenaga Kerja Asing) dari PDF scan ke database
- Menyediakan dashboard admin untuk verifikasi data, CRUD records, dan audit trail
- Mendukung batch processing multiple PDF per bulan

### 1.2 Functional Requirements
| No | Fitur | Deskripsi | Priority |
|----|-------|----------|----------|
| 1 | Upload Batch PDF | User upload 1+ file PDF laporan TKA | HIGH |
| 2 | Auto-Ekstraksi OCR | Tesseract OCR parse tabel dari PDF → structured data | HIGH |
| 3 | Verification Modal | User review & edit hasil ekstraksi sebelum commit | HIGH |
| 4 | CRUD Dashboard | View, edit, delete, search records TKA | HIGH |
| 5 | Audit Log | Track semua CREATE/UPDATE/DELETE dengan user & timestamp | MEDIUM |
| 6 | Export Data | Download hasil ekstraksi sebagai SQL dump atau Excel | MEDIUM |
| 7 | Monthly Reporting | Filter & view laporan per bulan/tahun | LOW |

### 1.3 Non-Functional Requirements
- **Performance**: Upload & ekstraksi 1 PDF ≤ 30 detik
- **Accuracy**: OCR accuracy ≥ 95% (manual verification untuk 5% error margin)
- **Scalability**: Support minimum 100 records per batch
- **Security**: User authentication, role-based access (admin only)
- **Availability**: 99% uptime (Vercel + Supabase SLA)

---

## 2. TECHNOLOGY STACK

| Layer | Technology | Alasan |
|-------|-----------|--------|
| **Frontend** | Next.js 14 (App Router) | Full-stack React, sudah ada di project, Vercel-ready |
| **Styling** | Tailwind CSS v3 + Shadcn/UI | Responsive, hybrid approach (raw + components) |
| **State Management** | React hooks + server actions | Minimal complexity, Next.js native |
| **Backend Processing** | Python 3.14 | Tesseract CLI, pypdfium2, proven parser dari sprint sebelumnya |
| **OCR Engine** | Tesseract (CLI via subprocess) | Akurat 95%+, sudah tervalidasi |
| **PDF Render** | pypdfium2 (Python) | High-res render, mendukung scan gambar |
| **Database** | Supabase PostgreSQL | Real DB, sudah integrated di project, audit trail native |
| **API Integration** | Next.js API Routes + Axios | Call Python backend dari frontend |
| **Export** | XLSX library + SQL dump | Multi-format output |
| **Deployment** | Vercel (Next.js) + VPS/Railway (Python worker) | Production-ready setup |

---

## 3. SYSTEM ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────┐
│                    BROWSER CLIENT (React)                        │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Dashboard UI (Tailwind + Shadcn/UI)                      │  │
│  │ ├─ Upload page (drag-drop)                              │  │
│  │ ├─ Verification modal (edit table)                      │  │
│  │ ├─ CRUD records page (sortable table)                   │  │
│  │ ├─ Audit log page (timeline)                            │  │
│  │ └─ Export buttons (SQL, Excel)                          │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↕ HTTP/REST
┌─────────────────────────────────────────────────────────────────┐
│              BACKEND: Next.js (Vercel)                           │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ API Routes                                               │  │
│  │ ├─ POST /api/extraction/upload       (validate file)   │  │
│  │ ├─ POST /api/extraction/process      (call Python)     │  │
│  │ ├─ GET  /api/extraction/status       (check progress)  │  │
│  │ ├─ POST /api/records/verify          (save verified)   │  │
│  │ ├─ GET  /api/records/list            (fetch paginated) │  │
│  │ ├─ PUT  /api/records/[id]            (edit record)     │  │
│  │ ├─ DELETE /api/records/[id]          (soft delete)     │  │
│  │ ├─ GET  /api/audit-log               (fetch history)   │  │
│  │ └─ GET  /api/export/sql|excel        (download dump)   │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↕ HTTP/Queue
┌─────────────────────────────────────────────────────────────────┐
│          BACKGROUND WORKER: Python (VPS/Railway)                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Processing Pipeline                                      │  │
│  │ ├─ Receive uploaded PDF from /tmp                       │  │
│  │ ├─ [1] Render PDF → high-res PNG (pypdfium2)           │  │
│  │ ├─ [2] Extract text via Tesseract OCR                  │  │
│  │ ├─ [3] Parse tabel → structured JSON                   │  │
│  │ ├─ [4] Validate & normalize dates (strict ISO)         │  │
│  │ ├─ [5] Return JSON {data, errors, warnings}            │  │
│  │ └─ [6] Log results to Redis cache (optional)           │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              ↕ SQL
┌─────────────────────────────────────────────────────────────────┐
│          DATABASE: Supabase PostgreSQL                           │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Tables                                                   │  │
│  │ ├─ tka_pekerja (13 field + FK audit_log)               │  │
│  │ ├─ tka_tamu_asing (14 field + FK audit_log)            │  │
│  │ ├─ extraction_batches (metadata: batch_id, status)     │  │
│  │ ├─ audit_log (user_id, action, table, record_id, ts)   │  │
│  │ └─ users (id, email, role)                              │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. DATABASE SCHEMA (Supabase PostgreSQL)

### 4.1 Tables

```sql
-- Users (Auth)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  role VARCHAR(20) CHECK (role IN ('admin', 'viewer')) DEFAULT 'viewer',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Extraction Batches (Metadata)
CREATE TABLE extraction_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_name VARCHAR(100) NOT NULL, -- "September 2026", "October 2026"
  uploaded_by UUID NOT NULL REFERENCES users(id),
  status VARCHAR(20) CHECK (status IN ('processing', 'pending_verify', 'completed', 'failed')),
  pdf_file_path VARCHAR(500),
  extraction_errors TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- TKA Pekerja
CREATE TABLE tka_pekerja (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES extraction_batches(id) ON DELETE CASCADE,
  no_urut INT NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tempat_lahir VARCHAR(80) NOT NULL,
  tgl_lahir DATE NOT NULL,
  jenis_kelamin CHAR(1) NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  alamat_domisili TEXT NOT NULL,
  warga_negara VARCHAR(60) NOT NULL,
  pp_no VARCHAR(30) NOT NULL,
  pp_exp_date DATE NOT NULL,
  notifikasi_exp_imta VARCHAR(30) NOT NULL,
  no_notifikasi_nptka VARCHAR(50) NOT NULL,
  jabatan VARCHAR(120) NOT NULL,
  kitas_no VARCHAR(40) NOT NULL,
  kitas_exp_date DATE NOT NULL,
  kantor_imigrasi VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(batch_id, pp_no)
);

-- TKA Tamu Asing
CREATE TABLE tka_tamu_asing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES extraction_batches(id) ON DELETE CASCADE,
  no_urut INT NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tempat_lahir VARCHAR(80) NOT NULL,
  tgl_lahir DATE NOT NULL,
  jenis_kelamin CHAR(1) NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  alamat_domisili TEXT NOT NULL,
  warga_negara VARCHAR(60) NOT NULL,
  pp_no VARCHAR(30) NOT NULL,
  pp_exp_date DATE NOT NULL,
  tipe_visa VARCHAR(10) NOT NULL,
  stay_permit_number VARCHAR(40) NOT NULL,
  tanggal_kedatangan DATE NOT NULL,
  masa_berlaku_visa_itas DATE NOT NULL,
  tujuan_kedatangan VARCHAR(60) NOT NULL,
  kantor_imigrasi VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(batch_id, stay_permit_number)
);

-- Audit Log
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  action VARCHAR(20) NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE')),
  table_name VARCHAR(50) NOT NULL,
  record_id UUID NOT NULL,
  old_values JSONB,
  new_values JSONB,
  timestamp TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_tka_pekerja_batch ON tka_pekerja(batch_id);
CREATE INDEX idx_tka_tamu_asing_batch ON tka_tamu_asing(batch_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp DESC);
```

---

## 5. FILE STRUCTURE & DELIVERABLES

### 5.1 Frontend (Next.js)

```
Scan/
├── app/
│   ├── admin/
│   │   ├── layout.tsx                    # Admin layout wrapper
│   │   ├── dashboard/
│   │   │   └── page.tsx                  # Dashboard home
│   │   ├── upload/
│   │   │   ├── page.tsx                  # Upload page
│   │   │   └── components/
│   │   │       └── UploadArea.tsx        # Drag-drop component
│   │   ├── verify/
│   │   │   ├── page.tsx                  # Verification page (list pending)
│   │   │   └── components/
│   │   │       ├── VerifyModal.tsx       # Edit modal
│   │   │       └── VerifyTable.tsx       # Extracted data table
│   │   ├── records/
│   │   │   ├── page.tsx                  # CRUD dashboard
│   │   │   └── components/
│   │   │       ├── RecordsTable.tsx      # Sortable table
│   │   │       ├── EditRecordModal.tsx   # Edit form
│   │   │       └── FilterBar.tsx         # Search & filters
│   │   ├── audit-log/
│   │   │   ├── page.tsx                  # Audit log page
│   │   │   └── components/
│   │   │       └── AuditTimeline.tsx     # Timeline view
│   │   └── export/
│   │       └── page.tsx                  # Export options
│   │
│   └── api/
│       ├── extraction/
│       │   ├── upload/route.ts           # Validate & save PDF
│       │   ├── process/route.ts          # Call Python backend
│       │   └── status/route.ts           # Check progress
│       ├── records/
│       │   ├── list/route.ts             # GET paginated records
│       │   ├── [id]/route.ts             # PUT/DELETE single record
│       │   └── verify/route.ts           # POST save verified data
│       ├── audit-log/route.ts            # GET audit entries
│       └── export/
│           ├── sql/route.ts              # GET SQL dump
│           └── excel/route.ts            # GET Excel file
│
├── components/
│   ├── ui/                               # Shadcn/UI prebuilt
│   │   ├── button.tsx
│   │   ├── input.tsx
│   │   ├── dialog.tsx
│   │   ├── table.tsx
│   │   └── ...
│   └── layout/
│       ├── Sidebar.tsx                   # Admin sidebar nav
│       └── Header.tsx                    # Top header
│
├── lib/
│   ├── supabase.ts                       # Supabase client
│   ├── api-client.ts                     # Axios instance for Python backend
│   └── validations/
│       ├── tka-schema.ts                 # Zod validation schemas
│       └── date-utils.ts                 # Date parsing & normalization
│
└── styles/
    └── globals.css                       # Tailwind directives
```

### 5.2 Backend Python Worker

```
Scan/python-worker/
├── main.py                               # Entry point (Flask/FastAPI)
├── extraction/
│   ├── __init__.py
│   ├── ocr.py                            # Tesseract OCR wrapper
│   ├── pdf_processor.py                  # pypdfium2 render
│   ├── parser.py                         # Table parsing logic
│   └── validator.py                      # Data validation & normalization
├── config.py                             # Settings (paths, timeouts)
├── requirements.txt                      # Python dependencies
└── Dockerfile                            # Container for deployment
```

---

## 6. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Week 1)
- [x] Setup Supabase schema + migrations
- [x] Setup Next.js project structure di `Scan/`
- [x] Setup Python worker (local testing)
- [x] Create `.env` files (`.env.example` template)
- **Output**: Database ready, folder structure set up

### Phase 2: Core Features (Week 2-3)
- [x] Build upload API + UI (drag-drop)
- [x] Integrate Python OCR backend (HTTP endpoint)
- [x] Build verification modal (Tailwind + Shadcn)
- [x] Create API routes for records (GET, POST, PUT, DELETE)
- **Output**: End-to-end workflow: upload → extract → verify → save

### Phase 3: Dashboard & Admin (Week 4)
- [x] Build CRUD dashboard (table, search, filter)
- [x] Implement audit log tracking + UI
- [x] Build export functionality (SQL + Excel)
- [x] Add authentication & role-based access (opsional via `ADMIN_PASSCODE`)
- **Output**: Full admin panel operational

### Phase 4: Polish & Deploy (Week 5)
- [x] Testing (`python-worker/test_worker.py` + `pnpm build`)
- [x] Performance optimization (single-pass grid OCR ~25s)
- [x] Error handling & user feedback (API validation + VerifyModal warnings)
- [x] Deploy readiness (`python-worker/Dockerfile`, `.gitignore`, `README.md`)
- **Output**: Production-ready application

---

## 7. INPUT & OUTPUT SPECIFICATION

### 7.1 Input
| Item | Format | Validasi |
|------|--------|----------|
| PDF Laporan TKA | .pdf (scan gambar) | Max 50MB, format valid via magic bytes |
| User Upload | Batch 1-10 files | Authenticated user (admin role) |

### 7.2 Output

#### Dashboard
- Upload form dengan progress bar real-time
- Verification modal (editable table)
- CRUD table dengan sort, filter, pagination
- Audit log timeline

#### Data Files
- SQL dump: `export_[batch_name]_[timestamp].sql`
- Excel: `export_[batch_name]_[timestamp].xlsx`
- JSON (extracted raw): `extraction_[batch_id]_raw.json`

#### Database
- `tka_pekerja`: 13 records (dari September 2026)
- `tka_tamu_asing`: 6 records (dari September 2026)
- `audit_log`: entries untuk setiap CREATE/UPDATE/DELETE
- `extraction_batches`: metadata batch processing

---

## 8. SUCCESS CRITERIA

| Kriteria | Target | Status |
|----------|--------|--------|
| Upload & ekstraksi 1 PDF | ≤ 30 detik | TBD |
| OCR accuracy | ≥ 95% | TBD |
| CRUD operations | Realtime + audit trail | TBD |
| Export functionality | SQL + Excel working | TBD |
| UI responsif | Desktop + mobile | TBD |
| Zero data loss | Soft delete + audit log | TBD |

---

## 9. KNOWN CONSTRAINTS & NOTES

- Tesseract OCR di Python backend (not JavaScript) untuk akurasi
- Python worker deployment di VPS/Railway separate dari Vercel
- Manual verification 5% error margin dari OCR
- Batch processing async (tidak real-time di browser)

---

## 10. NEXT STEPS

1. **Approval**: Confirm planning dengan senior
2. **Phase 1 Setup**: Database schema + project structure
3. **Phase 2 Dev**: Core extraction pipeline
4. **Phase 3 Dev**: Dashboard & admin features
5. **Phase 4 Deploy**: Testing & production deployment
