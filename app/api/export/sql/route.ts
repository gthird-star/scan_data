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

    const { tka_pekerja, tka_tamu_asing } = await listRecords({ batchId });

    const lines: string[] = [
      '-- Export SQL TKA Database (10 Unified Columns)',
      `-- Generated: ${new Date().toISOString()}`,
      '',
    ];

    const schema = ` (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  no_urut INT NOT NULL,
  nama VARCHAR(120) NOT NULL,
  warga_negara VARCHAR(60),
  jabatan VARCHAR(120),
  no_notifikasi_nptka VARCHAR(50),
  pp_no VARCHAR(30) NOT NULL,
  kode_visa VARCHAR(30),
  kitas_no VARCHAR(50),
  kitas_exp_date VARCHAR(50),
  keterangan TEXT
);`;

    if (!table || table === 'tka_pekerja') lines.push(`CREATE TABLE IF NOT EXISTS tka_pekerja${schema}`, '');
    if (!table || table === 'tka_tamu_asing') lines.push(`CREATE TABLE IF NOT EXISTS tka_tamu_asing${schema}`, '');

    const cols = '(batch_id, no_urut, nama, warga_negara, jabatan, no_notifikasi_nptka, pp_no, kode_visa, kitas_no, kitas_exp_date, keterangan)';

    const rowsP = tka_pekerja.map(r => `(${[r.batch_id, r.no_urut, r.nama, r.warga_negara, r.jabatan, r.no_notifikasi_nptka, r.pp_no, r.kode_visa, r.kitas_no, r.kitas_exp_date, r.keterangan].map(sqlVal).join(', ')})`);
    if (rowsP.length > 0 && (!table || table === 'tka_pekerja')) {
        lines.push(`INSERT INTO tka_pekerja ${cols} VALUES`, rowsP.join(',\n') + ';', '');
    }

    const rowsT = tka_tamu_asing.map(r => `(${[r.batch_id, r.no_urut, r.nama, r.warga_negara, r.jabatan, r.no_notifikasi_nptka, r.pp_no, r.kode_visa, r.kitas_no, r.kitas_exp_date, r.keterangan].map(sqlVal).join(', ')})`);
    if (rowsT.length > 0 && (!table || table === 'tka_tamu_asing')) {
        lines.push(`INSERT INTO tka_tamu_asing ${cols} VALUES`, rowsT.join(',\n') + ';', '');
    }

    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="export_tka_10col.sql"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
