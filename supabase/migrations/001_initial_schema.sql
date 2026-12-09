-- Phase 1 Initial Schema: Aplikasi Ekstraksi PDF TKA -> Database & CRUD Dashboard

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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, pp_no)
);

CREATE TABLE IF NOT EXISTS tka_tamu_asing (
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, stay_permit_number)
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
