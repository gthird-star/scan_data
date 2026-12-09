import { NextResponse } from 'next/server';
import { saveVerifiedBatch } from '@/lib/db';
import type { TkaPekerja, TkaTamuAsing } from '@/lib/types';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      batchName?: string;
      filename?: string;
      tka_pekerja?: TkaPekerja[];
      tka_tamu_asing?: TkaTamuAsing[];
    };

    const batchName = (body.batchName || '').trim();
    if (!batchName) {
      return NextResponse.json({ error: 'Nama batch/periode wajib diisi' }, { status: 400 });
    }

    const pekerja = body.tka_pekerja || [];
    const tamu = body.tka_tamu_asing || [];
    if (pekerja.length === 0 && tamu.length === 0) {
      return NextResponse.json({ error: 'Tidak ada data untuk disimpan' }, { status: 400 });
    }

    const result = await saveVerifiedBatch({
      batchName,
      filename: body.filename || 'upload.pdf',
      tka_pekerja: pekerja,
      tka_tamu_asing: tamu,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan batch';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
