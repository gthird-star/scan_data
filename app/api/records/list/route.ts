import { NextResponse } from 'next/server';
import { listRecords } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const data = await listRecords({
      batchId: searchParams.get('batchId') || undefined,
      q: searchParams.get('q') || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
