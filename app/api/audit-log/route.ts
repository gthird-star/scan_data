import { NextResponse } from 'next/server';
import { listAuditLogs } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const action = new URL(req.url).searchParams.get('action') || '';
    const logs = await listAuditLogs();
    const filtered = action ? logs.filter((l) => l.action === action) : logs;
    return NextResponse.json({ logs: filtered });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat audit log';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
