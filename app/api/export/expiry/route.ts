import { NextResponse } from 'next/server';
import { listRecords } from '@/lib/db';

export async function GET() {
  try {
    const { tka_pekerja, tka_tamu_asing } = await listRecords();
    
    const items = [
      ...tka_pekerja.map(p => ({
        nama: p.nama,
        warga_negara: p.warga_negara || '-',
        pp_no: p.pp_no,
        izin_no: p.kitas_no || '-',
        expiry: p.kitas_exp_date || '',
        type: 'Organik (TKA)'
      })),
      ...tka_tamu_asing.map(t => ({
        nama: t.nama,
        warga_negara: t.warga_negara || '-',
        pp_no: t.pp_no,
        izin_no: t.kitas_no || '-',
        expiry: t.kitas_exp_date || '',
        type: 'Visitor (Tamu Asing)'
      }))
    ].filter(item => item.expiry);

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
