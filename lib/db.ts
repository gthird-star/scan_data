import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { createServerSupabase } from './supabase';
import type { AuditEntry, ExtractionBatch, TkaPekerja, TkaTamuAsing } from './types';

// ponytail: local JSON store fallback when Supabase env vars are absent; remove once Supabase is configured
const LOCAL_STORE_PATH = path.join(process.cwd(), '.local-data', 'store.json');

export async function deleteBatch(batchId: string) {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    await sb.from('tka_pekerja').delete().eq('batch_id', batchId);
    await sb.from('tka_tamu_asing').delete().eq('batch_id', batchId);
    const { error } = await sb.from('extraction_batches').delete().eq('id', batchId);
    if (error) throw new Error(error.message);
    return true;
  }
  const store = await readLocalStore();
  store.batches = store.batches.filter((b) => b.id !== batchId);
  store.tka_pekerja = store.tka_pekerja.filter((r) => r.batch_id !== batchId);
  store.tka_tamu_asing = store.tka_tamu_asing.filter((r) => r.batch_id !== batchId);
  await writeLocalStore(store);
  return true;
}

interface LocalStore {
  batches: ExtractionBatch[];
  tka_pekerja: TkaPekerja[];
  tka_tamu_asing: TkaTamuAsing[];
  audit_log: AuditEntry[];
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const configured = Boolean(url && key && url.includes('supabase.co'));
  
  if (process.env.VERCEL === '1' && !configured) {
    console.error('CRITICAL: Running on Vercel without Supabase configuration. Local storage will fail.');
  }
  
  return configured;
}

async function readLocalStore(): Promise<LocalStore> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, 'utf-8');
    return JSON.parse(raw) as LocalStore;
  } catch {
    return { batches: [], tka_pekerja: [], tka_tamu_asing: [], audit_log: [] };
  }
}

async function writeLocalStore(store: LocalStore): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

export async function saveVerifiedBatch(input: {
  batchName: string;
  filename: string;
  tka_pekerja: TkaPekerja[];
  tka_tamu_asing: TkaTamuAsing[];
}): Promise<{ batchId: string; pekerjaCount: number; tamuCount: number }> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    // Mark previous batches with the exact same batch_name as superseded
    await sb
      .from('extraction_batches')
      .update({ is_superseded: true })
      .eq('batch_name', input.batchName);

    const { data: batch, error: batchErr } = await sb
      .from('extraction_batches')
      .insert({
        batch_name: input.batchName,
        status: 'completed',
        pdf_file_path: input.filename,
        completed_at: now,
        is_superseded: false,
      })
      .select('id')
      .single();
    if (batchErr || !batch) {
      console.error('SUPABASE INSERT BATCH ERROR:', batchErr);
      throw new Error(`Gagal membuat batch: ${batchErr?.message || 'Unknown error'}`);
    }

    const cleanDate = (val: unknown) => {
      if (!val || typeof val !== 'string') return null;
      const trimmed = val.trim();
      if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
      const parts = trimmed.split(/[-/]/);
      if (parts.length === 3 && parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
      return trimmed;
    };

    const cleanGender = (val: unknown) => {
      if (!val || typeof val !== 'string') return null;
      const upper = val.trim().toUpperCase();
      if (['L', 'LAKI-LAKI', 'M', 'MALE'].includes(upper)) return 'L';
      if (['P', 'PEREMPUAN', 'F', 'FEMALE'].includes(upper)) return 'P';
      return null;
    };

    const pekerjaRows = input.tka_pekerja.map((r) => {
      const { id, ...rest } = r as unknown as Record<string, unknown>;
      return {
        ...rest,
        id: (typeof id === 'string' && id.trim()) ? id.trim() : randomUUID(),
        batch_id: batch.id,
        jenis_kelamin: cleanGender(rest.jenis_kelamin),
        tgl_lahir: cleanDate(rest.tgl_lahir),
        pp_exp_date: cleanDate(rest.pp_exp_date),
        kitas_exp_date: cleanDate(rest.kitas_exp_date),
      };
    });

    const tamuRows = input.tka_tamu_asing.map((r) => {
      const { id, ...rest } = r as unknown as Record<string, unknown>;
      return {
        ...rest,
        id: (typeof id === 'string' && id.trim()) ? id.trim() : randomUUID(),
        batch_id: batch.id,
        jenis_kelamin: cleanGender(rest.jenis_kelamin),
        tgl_lahir: cleanDate(rest.tgl_lahir),
        pp_exp_date: cleanDate(rest.pp_exp_date),
        tanggal_kedatangan: cleanDate(rest.tanggal_kedatangan),
        masa_berlaku_visa_itas: cleanDate(rest.masa_berlaku_visa_itas),
      };
    });

    let insertedPekerja: Array<{ id: string }> = [];
    if (pekerjaRows.length > 0) {
      const { data, error } = await sb.from('tka_pekerja').insert(pekerjaRows).select('*');
      if (error) {
        console.error('SUPABASE INSERT TKA_PEKERJA ERROR:', error);
        throw new Error(`Gagal insert tka_pekerja: ${error.message} (Pastikan RLS dan kolom DB sesuai)`);
      }
      insertedPekerja = data || [];
    }

    let insertedTamu: Array<{ id: string }> = [];
    if (tamuRows.length > 0) {
      const { data, error } = await sb.from('tka_tamu_asing').insert(tamuRows).select('*');
      if (error) {
        console.error('SUPABASE INSERT TKA_TAMU_ASING ERROR:', error);
        throw new Error(`Gagal insert tka_tamu_asing: ${error.message} (Pastikan RLS dan kolom DB sesuai)`);
      }
      insertedTamu = data || [];
    }

    const auditEntry = {
      action: 'CREATE',
      table_name: 'extraction_batches',
      record_id: batch.id,
      old_values: null,
      new_values: {
        batch_name: input.batchName,
        filename: input.filename,
        pekerja_count: insertedPekerja.length,
        tamu_count: insertedTamu.length,
      },
    };
    await sb.from('audit_log').insert(auditEntry);
    return {
      batchId: batch.id,
      pekerjaCount: insertedPekerja.length,
      tamuCount: insertedTamu.length,
    };
  }

  const store = await readLocalStore();
  // Mark existing batches with exact same batch_name as superseded
  store.batches.forEach((b) => {
    if (b.batch_name.toLowerCase() === input.batchName.toLowerCase()) {
      b.is_superseded = true;
    }
  });

  const batchId = randomUUID();
  store.batches.unshift({
    id: batchId,
    batch_name: input.batchName,
    status: 'completed',
    pdf_file_path: input.filename,
    created_at: now,
    completed_at: now,
    is_superseded: false,
  });

  const savedPekerja = input.tka_pekerja.map((r) => ({
    ...r,
    id: (r.id && typeof r.id === 'string' && r.id.trim()) ? r.id.trim() : randomUUID(),
    batch_id: batchId,
    jenis_kelamin: cleanGenderLocal(r.jenis_kelamin),
  }));
  const savedTamu = input.tka_tamu_asing.map((r) => ({
    ...r,
    id: (r.id && typeof r.id === 'string' && r.id.trim()) ? r.id.trim() : randomUUID(),
    batch_id: batchId,
    jenis_kelamin: cleanGenderLocal(r.jenis_kelamin),
  }));
  store.tka_pekerja.push(...savedPekerja);
  store.tka_tamu_asing.push(...savedTamu);

  for (const row of savedPekerja) {
    store.audit_log.unshift({
      id: randomUUID(),
      action: 'CREATE',
      table_name: 'tka_pekerja',
      record_id: row.id!,
      old_values: null,
      new_values: row as unknown as Record<string, unknown>,
      timestamp: now,
    });
  }
  for (const row of savedTamu) {
    store.audit_log.unshift({
      id: randomUUID(),
      action: 'CREATE',
      table_name: 'tka_tamu_asing',
      record_id: row.id!,
      old_values: null,
      new_values: row as unknown as Record<string, unknown>,
      timestamp: now,
    });
  }
  store.audit_log.unshift({
    id: randomUUID(),
    action: 'CREATE',
    table_name: 'batch_import',
    record_id: batchId,
    old_values: null,
    new_values: {
      batch_name: input.batchName,
      filename: input.filename,
      pekerja_count: savedPekerja.length,
      tamu_count: savedTamu.length,
    },
    timestamp: now,
  });

  await writeLocalStore(store);
  return { batchId, pekerjaCount: savedPekerja.length, tamuCount: savedTamu.length };
}

export async function listRecords(params?: { batchId?: string; q?: string }) {
  const q = (params?.q || '').trim().toLowerCase();
  const batchId = params?.batchId || '';

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    let pQuery = sb.from('tka_pekerja').select('*').order('no_urut', { ascending: true });
    let tQuery = sb.from('tka_tamu_asing').select('*').order('no_urut', { ascending: true });
    if (batchId) {
      pQuery = pQuery.eq('batch_id', batchId);
      tQuery = tQuery.eq('batch_id', batchId);
    }
    const [bRes, pRes, tRes] = await Promise.all([
      sb.from('extraction_batches').select('*').order('created_at', { ascending: false }),
      pQuery,
      tQuery,
    ]);
    if (bRes.error) throw new Error(bRes.error.message);
    if (pRes.error) throw new Error(pRes.error.message);
    if (tRes.error) throw new Error(tRes.error.message);

    const filterRow = (row: TkaPekerja | TkaTamuAsing) =>
      !q ||
      row.nama.toLowerCase().includes(q) ||
      row.pp_no.toLowerCase().includes(q) ||
      (row.warga_negara || '').toLowerCase().includes(q);

    return {
      storageMode: 'supabase' as const,
      batches: (bRes.data || []) as ExtractionBatch[],
      tka_pekerja: ((pRes.data || []) as TkaPekerja[]).filter(filterRow),
      tka_tamu_asing: ((tRes.data || []) as TkaTamuAsing[]).filter(filterRow),
    };
  }

  const store = await readLocalStore();
  const filterRow = (row: TkaPekerja | TkaTamuAsing) =>
    (!batchId || row.batch_id === batchId) &&
    (!q ||
      row.nama.toLowerCase().includes(q) ||
      row.pp_no.toLowerCase().includes(q) ||
      (row.warga_negara || '').toLowerCase().includes(q));

  return {
    storageMode: 'local-json' as const,
    batches: store.batches,
    tka_pekerja: store.tka_pekerja.filter(filterRow),
    tka_tamu_asing: store.tka_tamu_asing.filter(filterRow),
  };
}

export async function updateRecord(
  table: 'tka_pekerja' | 'tka_tamu_asing',
  id: string,
  patch: Record<string, unknown>
) {
  const now = new Date().toISOString();
  const cleanPatch = { ...patch };
  delete cleanPatch.id;
  delete cleanPatch.batch_id;
  delete cleanPatch.created_at;

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data: oldRow, error: getErr } = await sb.from(table).select('*').eq('id', id).single();
    if (getErr || !oldRow) throw new Error('Record not found');

    const { data: updated, error: updErr } = await sb
      .from(table)
      .update({ ...cleanPatch, updated_at: now })
      .eq('id', id)
      .select('*')
      .single();
    if (updErr || !updated) throw new Error(updErr?.message || 'Update failed');

    await sb.from('audit_log').insert({
      action: 'UPDATE',
      table_name: table,
      record_id: id,
      old_values: oldRow,
      new_values: updated,
    });
    return updated;
  }

  const store = await readLocalStore();
  const list = store[table] as unknown as Array<Record<string, unknown>>;
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Record not found');
  const oldRow = { ...list[idx] };
  const updated = { ...oldRow, ...cleanPatch };
  list[idx] = updated;
  store.audit_log.unshift({
    id: randomUUID(),
    action: 'UPDATE',
    table_name: table,
    record_id: id,
    old_values: oldRow,
    new_values: updated,
    timestamp: now,
  });
  await writeLocalStore(store);
  return updated;
}

export async function deleteRecord(table: 'tka_pekerja' | 'tka_tamu_asing', id: string) {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data: oldRow, error: getErr } = await sb.from(table).select('*').eq('id', id).single();
    if (getErr || !oldRow) throw new Error('Record not found');

    const { error: delErr } = await sb.from(table).delete().eq('id', id);
    if (delErr) throw new Error(delErr.message);

    await sb.from('audit_log').insert({
      action: 'DELETE',
      table_name: table,
      record_id: id,
      old_values: oldRow,
      new_values: null,
    });
    return true;
  }

  const store = await readLocalStore();
  const list = store[table] as unknown as Array<Record<string, unknown>>;
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error('Record not found');
  const [oldRow] = list.splice(idx, 1);
  store.audit_log.unshift({
    id: randomUUID(),
    action: 'DELETE',
    table_name: table,
    record_id: id,
    old_values: oldRow,
    new_values: null,
    timestamp: now,
  });
  await writeLocalStore(store);
  return true;
}

export async function listAuditLogs(): Promise<AuditEntry[]> {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data, error } = await sb
      .from('audit_log')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data || []) as AuditEntry[];
  }
  const store = await readLocalStore();
  return store.audit_log.slice(0, 200);
}
