import { NextResponse } from 'next/server';

export async function GET() {
  const workerUrl = process.env.PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
  let workerStatus = 'unreachable';
  try {
    const res = await fetch(`${workerUrl}/health`, { cache: 'no-store' });
    if (res.ok) workerStatus = 'ok';
  } catch {
    workerStatus = 'unreachable';
  }
  return NextResponse.json({
    app: 'ok',
    pythonWorker: workerStatus,
    supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
  });
}
