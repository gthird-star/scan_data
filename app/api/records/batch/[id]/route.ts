import { NextResponse } from 'next/server';
import { deleteBatch } from '@/lib/db';

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    await deleteBatch(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghapus batch';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
