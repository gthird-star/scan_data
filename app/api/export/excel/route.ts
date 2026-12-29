import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { listRecords } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const batchId = new URL(req.url).searchParams.get('batchId') || undefined;
    const { batches, tka_pekerja, tka_tamu_asing } = await listRecords({ batchId });
    const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

    const wb = XLSX.utils.book_new();
    
    const mapRows = (rows: any[]) => rows.map(({ id: _id, batch_id, created_at, updated_at, ...rest }) => ({
      BATCH: batchMap.get(batch_id || '') || '-',
      NO: rest.no_urut,
      NAMA: rest.nama,
      NEGARA: rest.warga_negara,
      JABATAN: rest.jabatan,
      'NO NPTKA': rest.no_notifikasi_nptka,
      'NO PASPOR': rest.pp_no,
      'KODE VISA': rest.kode_visa,
      'NO KITAS/PERMIT': rest.kitas_no,
      'EXP DATE': rest.kitas_exp_date,
      KETERANGAN: rest.keterangan
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapRows(tka_pekerja)), 'Organik TKA');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapRows(tka_tamu_asing)), 'Visitor');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="export_tka_10col.xlsx"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
