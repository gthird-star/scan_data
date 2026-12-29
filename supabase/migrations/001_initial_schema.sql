  -- Phase 1 Initial Schema: Aplikasi Ekstraksi PDF TKA -> Database & CRUD Dashboard
  -- Updated: Exact 10 columns for both tka_pekerja and tka_tamu_asing

  CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama VARCHAR(150) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'viewer')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS extraction_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_name VARCHAR(100) NOT NULL,
    uploaded_by UUID REFERENCES users(id),
    status VARCHAR(20) NOT NULL DEFAULT 'processing'
      CHECK (status IN ('processing', 'pending_verify', 'completed', 'failed')),
    pdf_file_path VARCHAR(500),
    extraction_errors TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
  );

  CREATE TABLE IF NOT EXISTS tka_pekerja (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES extraction_batches(id) ON DELETE CASCADE,
    no_urut INT NOT NULL,
    nama VARCHAR(120) NOT NULL,
    warga_negara VARCHAR(60),
    jabatan VARCHAR(120),
    no_notifikasi_nptka VARCHAR(50),
    pp_no VARCHAR(30) NOT NULL,
    kode_visa VARCHAR(30),
    kitas_no VARCHAR(50),
    kitas_exp_date VARCHAR(50),
    keterangan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (batch_id, pp_no)
  );

  CREATE TABLE IF NOT EXISTS tka_tamu_asing (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES extraction_batches(id) ON DELETE CASCADE,
    no_urut INT NOT NULL,
    nama VARCHAR(120) NOT NULL,
    warga_negara VARCHAR(60),
    jabatan VARCHAR(120),
    no_notifikasi_nptka VARCHAR(50),
    pp_no VARCHAR(30) NOT NULL,
    kode_visa VARCHAR(30),
    kitas_no VARCHAR(50),
    kitas_exp_date VARCHAR(50),
    keterangan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (batch_id, pp_no)
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(20) NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE')),
    table_name VARCHAR(50) NOT NULL,
    record_id UUID NOT NULL,
    old_values JSONB,
    new_values JSONB,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS idx_tka_pekerja_batch ON tka_pekerja(batch_id);
  CREATE INDEX IF NOT EXISTS idx_tka_tamu_asing_batch ON tka_tamu_asing(batch_id);
  CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id);
  CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp DESC);
