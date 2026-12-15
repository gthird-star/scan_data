import { NextResponse } from 'next/server';
import { listRecords } from '@/lib/db';
import * as XLSX from 'xlsx';

export async function GET() {
  try {
    const data = await listRecords();
    const activeBatches = (data.batches || []).filter((b: any) => !b.is_superseded);
    const activeBatchIds = new Set(activeBatches.map((b: any) => b.id));

    const pekerja = (data.tka_pekerja || []).filter((p: any) => !p.batch_id || activeBatchIds.has(p.batch_id));
    const tamu = (data.tka_tamu_asing || []).filter((t: any) => !t.batch_id || activeBatchIds.has(t.batch_id));

    const getExpiryDays = (dateStr: string) => {
      if (!dateStr) return null;
      try {
        let d: Date;
        if (dateStr.includes('-') && dateStr.split('-')[0].length === 4) {
          d = new Date(dateStr);
        } else {
          const parts = dateStr.split(/[-/]/);
          if (parts.length === 3) {
            d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
          } else {
            d = new Date(dateStr);
          }
        }
        if (isNaN(d.getTime())) return null;
        const now = new Date();
        return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      } catch {
        return null;
      }
    };

    const batchMap = new Map(activeBatches.map(b => [b.id, b.batch_name]));

    const list = [
      ...pekerja.map(p => {
        const exp = p.kitas_exp_date || p.pp_exp_date || '';
        const days = getExpiryDays(exp);
        return {
          nama: p.nama,
          kategori: 'Organik TKA',
          batch: batchMap.get(p.batch_id || '') || '-',
          pp_no: p.pp_no,
          izin_no: p.kitas_no || p.notifikasi_exp_imta || '-',
          exp_date: exp,
          days_left: days !== null ? days : 999,
        };
      }),
      ...tamu.map(t => {
        const exp = t.masa_berlaku_visa_itas || t.pp_exp_date || '';
        const days = getExpiryDays(exp);
        return {
          nama: t.nama,
          kategori: 'Visitor',
          batch: batchMap.get(t.batch_id || '') || '-',
          pp_no: t.pp_no,
          izin_no: t.stay_permit_number || t.tipe_visa || '-',
          exp_date: exp,
          days_left: days !== null ? days : 999,
        };
      }),
    ].filter(item => item.days_left <= 30);

    const rows = list.map((item, i) => ({
      'No': i + 1,
      'Nama TKA': item.nama,
      'Kategori': item.kategori,
      'Batch Laporan': item.batch,
      'No. Paspor': item.pp_no,
      'No. Izin / KITAS': item.izin_no,
      'Tanggal Berakhir': item.exp_date,
      'Sisa Hari': item.days_left < 0 ? `Lewat ${Math.abs(item.days_left)} hari` : `${item.days_left} hari lagi`,
      'Status': item.days_left < 0 ? 'Expired' : 'Segera Habis',
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Pantauan Kedaluwarsa');

    const buf = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const filename = `pantauan_masa_berlaku_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(buf, {
      headers: {
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal ekspor Excel';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
