export interface TkaPekerja {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  tempat_lahir?: string | null;
  tgl_lahir?: string | null;
  jenis_kelamin?: string | null;
  alamat_domisili?: string | null;
  warga_negara?: string | null;
  pp_no: string;
  pp_exp_date?: string | null;
  notifikasi_exp_imta?: string | null;
  no_notifikasi_nptka?: string | null;
  jabatan?: string | null;
  kitas_no?: string | null;
  kitas_exp_date?: string | null;
  kantor_imigrasi?: string | null;
}

export interface TkaTamuAsing {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  tempat_lahir?: string | null;
  tgl_lahir?: string | null;
  jenis_kelamin?: string | null;
  alamat_domisili?: string | null;
  warga_negara?: string | null;
  pp_no: string;
  pp_exp_date?: string | null;
  tipe_visa?: string | null;
  stay_permit_number?: string | null;
  tanggal_kedatangan?: string | null;
  masa_berlaku_visa_itas?: string | null;
  tujuan_kedatangan?: string | null;
  kantor_imigrasi?: string | null;
}

export interface ExtractionBatch {
  id: string;
  batch_name: string;
  status: string;
  pdf_file_path: string | null;
  created_at: string;
  completed_at: string | null;
  is_superseded?: boolean;
}

export interface AuditEntry {
  id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  table_name: 'tka_pekerja' | 'tka_tamu_asing' | 'extraction_batches' | 'batch_import';
  record_id: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  timestamp: string;
}

export interface ExtractionResponse {
  filename: string;
  pages: number;
  tka_pekerja: TkaPekerja[];
  tka_tamu_asing: TkaTamuAsing[];
  warnings: string[];
  sheet_previews?: Record<string, string[][]>;
}
