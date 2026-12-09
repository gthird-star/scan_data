export interface TkaPekerja {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  tempat_lahir: string;
  tgl_lahir: string;
  jenis_kelamin: string;
  alamat_domisili: string;
  warga_negara: string;
  pp_no: string;
  pp_exp_date: string;
  notifikasi_exp_imta: string;
  no_notifikasi_nptka: string;
  jabatan: string;
  kitas_no: string;
  kitas_exp_date: string;
  kantor_imigrasi: string;
}

export interface TkaTamuAsing {
  id?: string;
  batch_id?: string;
  no_urut: number;
  nama: string;
  tempat_lahir: string;
  tgl_lahir: string;
  jenis_kelamin: string;
  alamat_domisili: string;
  warga_negara: string;
  pp_no: string;
  pp_exp_date: string;
  tipe_visa: string;
  stay_permit_number: string;
  tanggal_kedatangan: string;
  masa_berlaku_visa_itas: string;
  tujuan_kedatangan: string;
  kantor_imigrasi: string;
}

export interface ExtractionBatch {
  id: string;
  batch_name: string;
  status: string;
  pdf_file_path: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface AuditEntry {
  id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  table_name: 'tka_pekerja' | 'tka_tamu_asing';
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
}
