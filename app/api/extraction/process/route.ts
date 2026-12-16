import { NextResponse } from 'next/server';

const MAX_BYTES = 50 * 1024 * 1024;

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File dokumen wajib diunggah' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Ukuran file maksimal 50MB' }, { status: 413 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const filenameLower = (file.name || '').toLowerCase();
    const isPdf = filenameLower.endsWith('.pdf') || new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
    const isExcelOrCsv = filenameLower.match(/\.(xlsx|xls|csv)$/);

    if (!isPdf && !isExcelOrCsv) {
      return NextResponse.json({ error: 'Format file harus PDF, Excel (.xlsx, .xls), atau CSV (.csv)' }, { status: 400 });
    }

    const workerUrl = process.env.PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
    const workerApiKey = process.env.WORKER_API_KEY || process.env.NEXT_PUBLIC_WORKER_API_KEY;

    const workerForm = new FormData();
    const mimeType = isPdf ? 'application/pdf' : filenameLower.endsWith('.csv') ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    workerForm.append('file', new Blob([bytes], { type: mimeType }), file.name);

    const headers: Record<string, string> = {};
    if (workerApiKey) {
      headers['Authorization'] = `Bearer ${workerApiKey}`;
    }

    const res = await fetch(`${workerUrl}/extract-to-sql`, {
      method: 'POST',
      headers,
      body: workerForm,
    });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.detail || 'Python worker gagal memproses PDF' },
        { status: res.status }
      );
    }
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi Python worker';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
