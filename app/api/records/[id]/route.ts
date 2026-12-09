import { NextResponse } from 'next/server';
import { deleteRecord, updateRecord } from '@/lib/db';

function parseTable(url: string): 'tka_pekerja' | 'tka_tamu_asing' | null {
  const t = new URL(url).searchParams.get('table');
  if (t === 'tka_pekerja' || t === 'tka_tamu_asing') return t;
  return null;
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const table = parseTable(req.url);
    if (!table) return NextResponse.json({ error: 'Parameter table tidak valid' }, { status: 400 });
    const { id } = await context.params;
    const patch = (await req.json()) as Record<string, unknown>;
    const updated = await updateRecord(table, id, patch);
    return NextResponse.json({ ok: true, record: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengupdate data';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const table = parseTable(req.url);
    if (!table) return NextResponse.json({ error: 'Parameter table tidak valid' }, { status: 400 });
    const { id } = await context.params;
    await deleteRecord(table, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghapus data';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
