import { NextResponse } from 'next/server';

const MAX_BYTES = 50 * 1024 * 1024;

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File PDF wajib diunggah' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Ukuran PDF maksimal 50MB' }, { status: 413 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (header !== '%PDF-') {
      return NextResponse.json({ error: 'File bukan PDF yang valid' }, { status: 400 });
    }

    const workerUrl = process.env.PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
    const workerForm = new FormData();
    workerForm.append('file', new Blob([bytes], { type: 'application/pdf' }), file.name);

    const res = await fetch(`${workerUrl}/extract-to-sql`, {
      method: 'POST',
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
