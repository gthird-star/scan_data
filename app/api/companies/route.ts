import { NextResponse } from 'next/server';
import { listCompanies, addCompany } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const companies = await listCompanies();
    console.log('[API Companies GET] Result count:', companies?.length || 0);
    return NextResponse.json(companies || [], {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      }
    });
  } catch (err) {
    console.error('[API Companies GET Error]:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { nama } = await req.json();
    if (!nama) return NextResponse.json({ error: 'Nama wajib diisi' }, { status: 400 });
    
    console.log('[API Companies POST] Adding:', nama);
    const data = await addCompany(nama);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[API Companies POST Error]:', err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
