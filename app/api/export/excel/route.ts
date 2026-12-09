import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { listRecords } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const batchId = new URL(req.url).searchParams.get('batchId') || undefined;
    const { batches, tka_pekerja, tka_tamu_asing } = await listRecords({ batchId });
    const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

    const wb = XLSX.utils.book_new();
    const pekerjaRows = tka_pekerja.map(({ id: _id, batch_id, ...rest }) => ({
      periode_batch: batchMap.get(batch_id || '') || '-',
      ...rest,
    }));
    const tamuRows = tka_tamu_asing.map(({ id: _id, batch_id, ...rest }) => ({
      periode_batch: batchMap.get(batch_id || '') || '-',
      ...rest,
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pekerjaRows), 'TKA Pekerja');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tamuRows), 'Tamu Asing');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const filename = `export_tka_${new Date().toISOString().slice(0, 10)}.xlsx`;
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal export Excel';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
