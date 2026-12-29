import { NextResponse } from 'next/server';
import { deleteCompany } from '@/lib/db';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await deleteCompany(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[API Companies DELETE Error]:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
