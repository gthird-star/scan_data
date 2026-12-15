import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { createServerSupabase } from '@/lib/supabase';
import fs from 'fs/promises';
import path from 'path';

const LOCAL_STORE_PATH = path.join(process.cwd(), '.local-data', 'store.json');

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    if (!payload.batches || !Array.isArray(payload.tka_pekerja) || !Array.isArray(payload.tka_tamu_asing)) {
      return NextResponse.json({ error: 'Format payload backup tidak valid' }, { status: 400 });
    }

    if (isSupabaseConfigured()) {
      const sb = createServerSupabase();
      // Clear current data safely or insert/upsert
      await sb.from('tka_pekerja').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await sb.from('tka_tamu_asing').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await sb.from('extraction_batches').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      if (payload.batches.length > 0) {
        await sb.from('extraction_batches').insert(payload.batches);
      }
      if (payload.tka_pekerja.length > 0) {
        await sb.from('tka_pekerja').insert(payload.tka_pekerja);
      }
      if (payload.tka_tamu_asing.length > 0) {
        await sb.from('tka_tamu_asing').insert(payload.tka_tamu_asing);
      }
    } else {
      const store = {
        batches: payload.batches,
        tka_pekerja: payload.tka_pekerja,
        tka_tamu_asing: payload.tka_tamu_asing,
        audit_log: [],
      };
      await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
      await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
    }

    return NextResponse.json({
      success: true,
      batchesCount: payload.batches.length,
      pekerjaCount: payload.tka_pekerja.length,
      tamuCount: payload.tka_tamu_asing.length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal restore data';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
