import { NextResponse } from 'next/server';
import { listRecords } from '@/lib/db';

function sqlVal(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const batchId = url.searchParams.get('batchId') || undefined;
    const table = url.searchParams.get('table');

    const { batches, tka_pekerja, tka_tamu_asing } = await listRecords({ batchId });
    const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

    const lines: string[] = [
      '-- Export SQL TKA KEK Gresik',
      `-- Generated: ${new Date().toISOString()}`,
      '',
    ];

    if (!table || table === 'tka_pekerja') {
      lines.push(`CREATE TABLE IF NOT EXISTS tka_pekerja (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  no_urut INT NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tempat_lahir VARCHAR(80),
  tgl_lahir DATE,
  jenis_kelamin CHAR(1),
  alamat_domisili TEXT,
  warga_negara VARCHAR(60),
  pp_no VARCHAR(30) NOT NULL,
  pp_exp_date DATE,
  notifikasi_exp_imta VARCHAR(30),
  no_notifikasi_nptka VARCHAR(50),
  jabatan VARCHAR(120),
  kitas_no VARCHAR(40),
  kitas_exp_date DATE,
  kantor_imigrasi VARCHAR(80)
);`, '');
    }

    if (!table || table === 'tka_tamu_asing') {
      lines.push(`CREATE TABLE IF NOT EXISTS tka_tamu_asing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  no_urut INT NOT NULL,
  nama VARCHAR(120) NOT NULL,
  tempat_lahir VARCHAR(80),
  tgl_lahir DATE,
  jenis_kelamin CHAR(1),
  alamat_domisili TEXT,
  warga_negara VARCHAR(60),
  pp_no VARCHAR(30) NOT NULL,
  pp_exp_date DATE,
  tipe_visa VARCHAR(10),
  stay_permit_number VARCHAR(40),
  tanggal_kedatangan DATE,
  masa_berlaku_visa_itas DATE,
  tujuan_kedatangan VARCHAR(60),
  kantor_imigrasi VARCHAR(80)
);`, '');
    }

    if (tka_pekerja.length > 0 && (!table || table === 'tka_pekerja')) {
      lines.push(
        'INSERT INTO tka_pekerja (batch_id, no_urut, nama, tempat_lahir, tgl_lahir, jenis_kelamin, alamat_domisili, warga_negara, pp_no, pp_exp_date, notifikasi_exp_imta, no_notifikasi_nptka, jabatan, kitas_no, kitas_exp_date, kantor_imigrasi) VALUES'
      );
      lines.push(
        tka_pekerja
          .map(
            (r) =>
              `(${[
                r.batch_id || '00000000-0000-0000-0000-000000000000',
                r.no_urut,
                r.nama,
                r.tempat_lahir,
                r.tgl_lahir,
                r.jenis_kelamin,
                r.alamat_domisili,
                r.warga_negara,
                r.pp_no,
                r.pp_exp_date,
                r.notifikasi_exp_imta,
                r.no_notifikasi_nptka,
                r.jabatan,
                r.kitas_no,
                r.kitas_exp_date,
                r.kantor_imigrasi,
              ]
                .map(sqlVal)
                .join(', ')})`
          )
          .join(',\n') + ';'
      );
      lines.push('');
    }

    if (tka_tamu_asing.length > 0 && (!table || table === 'tka_tamu_asing')) {
      lines.push(
        'INSERT INTO tka_tamu_asing (batch_id, no_urut, nama, tempat_lahir, tgl_lahir, jenis_kelamin, alamat_domisili, warga_negara, pp_no, pp_exp_date, tipe_visa, stay_permit_number, tanggal_kedatangan, masa_berlaku_visa_itas, tujuan_kedatangan, kantor_imigrasi) VALUES'
      );
      lines.push(
        tka_tamu_asing
          .map(
            (r) =>
              `(${[
                r.batch_id || '00000000-0000-0000-0000-000000000000',
                r.no_urut,
                r.nama,
                r.tempat_lahir,
                r.tgl_lahir,
                r.jenis_kelamin,
                r.alamat_domisili,
                r.warga_negara,
                r.pp_no,
                r.pp_exp_date,
                r.tipe_visa,
                r.stay_permit_number,
                r.tanggal_kedatangan,
                r.masa_berlaku_visa_itas,
                r.tujuan_kedatangan,
                r.kantor_imigrasi,
              ]
                .map(sqlVal)
                .join(', ')})`
          )
          .join(',\n') + ';'
      );
    }

    const filename = `export_tka_${new Date().toISOString().slice(0, 10)}.sql`;
    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal export SQL';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
