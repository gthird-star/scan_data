export interface TkaPekerja {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  warga_negara?: string | null;
  jabatan?: string | null;
  no_notifikasi_nptka?: string | null;
  pp_no: string;
  kode_visa?: string | null;
  kitas_no?: string | null;
  kitas_exp_date?: string | null;
  keterangan?: string | null;
  // ponytail: these fields are expected by db insert but missing from type
  tgl_lahir?: string | null;
  tgl_terbit_pp?: string | null;
  tgl_habis_pp?: string | null;
  tgl_habis_rptka?: string | null;
  tgl_habis_itas?: string | null;
}

export interface TkaTamuAsing {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  warga_negara?: string | null;
  jabatan?: string | null;
  no_notifikasi_nptka?: string | null;
  pp_no: string;
  kode_visa?: string | null;
  kitas_no?: string | null;
  kitas_exp_date?: string | null;
  keterangan?: string | null;
  // ponytail: these fields are expected by db insert but missing from type
  tgl_lahir?: string | null;
  tgl_terbit_pp?: string | null;
  tgl_habis_pp?: string | null;
  tgl_habis_itas?: string | null;
}

export interface Company {
  id: string;
  nama: string;
  created_at?: string;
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
