import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { createServerSupabase } from './supabase';
import type { AuditEntry, ExtractionBatch, TkaPekerja, TkaTamuAsing } from './types';

const LOCAL_STORE_PATH = path.join(process.cwd(), '.local-data', 'store.json');

function toNullIfEmpty(val: any) {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '' || trimmed === '-') return null;
    
    // ponytail: basic YYYY-MM-DD validation for date fields
    // regex: 4 digits - 2 digits - 2 digits
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const d = new Date(trimmed);
      return isNaN(d.getTime()) ? null : trimmed;
    }
    
    // If it's expected to be a date but doesn't match format, nullify to prevent DB error
    // Note: this assumes we only call toNullIfEmpty on fields we suspect are dates 
    // or should be null if junk. For general fields, we might need a separate toNullIfInvalidDate.
  }
  return val;
}

function sanitizeDate(val: any): string | null {
  const v = toNullIfEmpty(val);
  if (!v) return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return v;
  }
  return null;
}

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
  return Boolean(url && key && url.includes('supabase.co'));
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
}): Promise<{ batchId: string; pekerjaCount: number; tamuCount: number; duplicatesCount?: number }> {
  const now = new Date().toISOString();

  // ponytail: filter out footer notes/merged cells that are not real employee rows
  const isNotNote = (r: TkaPekerja | TkaTamuAsing) => {
    const name = (r.nama || '').toLowerCase();
    const markers = ['note:', 'catatan:', 'nb:', 'keterangan:', '*'];
    return !markers.some(m => name.startsWith(m) || (name.length > 50 && name.includes('status tka')));
  };

  const filteredPekerja = input.tka_pekerja.filter(isNotNote);
  const filteredTamu = input.tka_tamu_asing.filter(isNotNote);

  // ponytail: deduplicate payload array precisely without dropping valid rows that have missing or short pp_no
  const deduplicatePayload = <T extends { pp_no?: string | null; nama?: string | null }>(rows: T[]): { rows: T[]; duplicatesCount: number } => {
    const map = new Map<string, T>();
    let duplicatesCount = 0;
    const headerWords = new Set(['no', 'no.', 'pp_no', 'nomor', 'passport', 'paspor', 'warga negara', 'jabatan', 'nama', 'keterangan']);

    let emptyIndex = 0;
    for (const r of rows) {
      const namaVal = (r.nama || '').trim();
      const namaLower = namaVal.toLowerCase();
      const ppRaw = (r.pp_no || '').trim();
      const ppLower = ppRaw.toLowerCase();

      // Skip actual header rows leaking in
      if (headerWords.has(namaLower) || (ppRaw && headerWords.has(ppLower))) {
        duplicatesCount++;
        continue;
      }

      // If pp_no is missing or invalid header word, still keep the row using a unique fallback key so 0 Organik doesn't happen
      const key = ppRaw && !headerWords.has(ppLower) ? ppLower : `MISSING_PP_${emptyIndex++}`;

      if (map.has(key)) {
        duplicatesCount++;
        console.log(`[DB Deduplicate] Duplicate key found within batch payload: "${key}"`);
      } else {
        map.set(key, r);
      }
    }
    return { rows: Array.from(map.values()), duplicatesCount };
  };

  const pekerjaDedup = deduplicatePayload(filteredPekerja);
  const tamuDedup = deduplicatePayload(filteredTamu);

  const totalDuplicates = pekerjaDedup.duplicatesCount + tamuDedup.duplicatesCount;

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    await sb.from('extraction_batches').update({ is_superseded: true }).eq('batch_name', input.batchName);

    const { data: batch, error: batchErr } = await sb
      .from('extraction_batches')
      .insert({ batch_name: input.batchName, status: 'completed', pdf_file_path: input.filename, completed_at: now, is_superseded: false })
      .select('id').single();
    if (batchErr || !batch) throw new Error(`Gagal membuat batch: ${batchErr?.message} (code: ${batchErr?.code})`);

    try {
      const pekerjaRows = pekerjaDedup.rows.map((r) => ({
        ...r,
        id: (r.id && typeof r.id === 'string' && r.id.trim()) ? r.id.trim() : randomUUID(),
        batch_id: batch.id,
        // ponytail: map custom date fields to kitas_exp_date for legacy 10-col schema compatibility
        kitas_exp_date: sanitizeDate(r.kitas_exp_date || r.tgl_habis_itas),
      }));
      const tamuRows = tamuDedup.rows.map((r) => ({
        ...r,
        id: (r.id && typeof r.id === 'string' && r.id.trim()) ? r.id.trim() : randomUUID(),
        batch_id: batch.id,
        // ponytail: map custom date fields to kitas_exp_date for legacy 10-col schema compatibility
        kitas_exp_date: sanitizeDate(r.kitas_exp_date || r.tgl_habis_itas),
      }));

      // Cleanup non-existent schema columns to prevent PGRST204
      const stripNonSchema = (row: any) => {
        const { tgl_lahir, tgl_terbit_pp, tgl_habis_pp, tgl_habis_rptka, tgl_habis_itas, ...rest } = row;
        return rest;
      };

      const finalPekerja = pekerjaRows.map(stripNonSchema);
      const finalTamu = tamuRows.map(stripNonSchema);

      if (finalPekerja.length > 0) {
        const { error } = await sb.from('tka_pekerja').upsert(finalPekerja, { onConflict: 'batch_id,pp_no' });
        if (error) throw new Error(`Gagal insert tka_pekerja: ${error.message} (code: ${error.code})`);
      }
      if (finalTamu.length > 0) {
        const { error } = await sb.from('tka_tamu_asing').upsert(finalTamu, { onConflict: 'batch_id,pp_no' });
        if (error) throw new Error(`Gagal insert tka_tamu_asing: ${error.message} (code: ${error.code})`);
      }
    } catch (detailErr) {
      // Rollback: delete orphaned batch if detail insert fails
      await sb.from('extraction_batches').delete().eq('id', batch.id);
      throw detailErr;
    }

    return { 
      batchId: batch.id, 
      pekerjaCount: pekerjaDedup.rows.length, 
      tamuCount: tamuDedup.rows.length,
      // ponytail: return duplicate info if needed by UI
      duplicatesCount: totalDuplicates
    };
  }

  const store = await readLocalStore();
  const batchId = randomUUID();
  store.batches.unshift({ id: batchId, batch_name: input.batchName, status: 'completed', pdf_file_path: input.filename, created_at: now, completed_at: now, is_superseded: false });

  const savedPekerja = pekerjaDedup.rows.map(r => ({ ...r, id: randomUUID(), batch_id: batchId }));
  const savedTamu = tamuDedup.rows.map(r => ({ ...r, id: randomUUID(), batch_id: batchId }));
  store.tka_pekerja.push(...savedPekerja);
  store.tka_tamu_asing.push(...savedTamu);

  await writeLocalStore(store);
  return { 
    batchId, 
    pekerjaCount: savedPekerja.length, 
    tamuCount: savedTamu.length,
    duplicatesCount: totalDuplicates
  };
}

export async function listRecords(params?: { batchId?: string; q?: string }) {
  const q = (params?.q || '').trim().toLowerCase();
  const batchId = params?.batchId || '';

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    let pQuery = sb.from('tka_pekerja').select('*').order('no_urut', { ascending: true });
    let tQuery = sb.from('tka_tamu_asing').select('*').order('no_urut', { ascending: true });
    if (batchId) { pQuery = pQuery.eq('batch_id', batchId); tQuery = tQuery.eq('batch_id', batchId); }
    const [bRes, pRes, tRes] = await Promise.all([
      sb.from('extraction_batches').select('*').order('created_at', { ascending: false }),
      pQuery, tQuery
    ]);
    const filterRow = (row: any) => !q || row.nama.toLowerCase().includes(q) || row.pp_no.toLowerCase().includes(q);
    return {
      storageMode: 'supabase' as const,
      batches: (bRes.data || []) as ExtractionBatch[],
      tka_pekerja: ((pRes.data || []) as TkaPekerja[]).filter(filterRow),
      tka_tamu_asing: ((tRes.data || []) as TkaTamuAsing[]).filter(filterRow),
    };
  }

  const store = await readLocalStore();
  const filterRow = (row: any) => (!batchId || row.batch_id === batchId) && (!q || row.nama.toLowerCase().includes(q) || row.pp_no.toLowerCase().includes(q));
  return {
    storageMode: 'local-json' as const,
    batches: store.batches,
    tka_pekerja: store.tka_pekerja.filter(filterRow),
    tka_tamu_asing: store.tka_tamu_asing.filter(filterRow),
  };
}

export async function updateRecord(table: 'tka_pekerja' | 'tka_tamu_asing', id: string, patch: Record<string, unknown>) {
  const cleanPatch = { ...patch };
  delete cleanPatch.id; delete cleanPatch.batch_id; delete cleanPatch.created_at; delete cleanPatch.updated_at;

  // Cleanup non-existent schema columns to prevent PGRST204
  const forbidden = ['tgl_lahir', 'tgl_terbit_pp', 'tgl_habis_pp', 'tgl_habis_rptka', 'tgl_habis_itas'];
  forbidden.forEach(f => delete cleanPatch[f]);

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data, error } = await sb.from(table).update({ ...cleanPatch, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) throw new Error(error.message);
    return data;
  }
  const store = await readLocalStore();
  const list = store[table] as any[];
  const idx = list.findIndex(r => r.id === id);
  if (idx === -1) throw new Error('Not found');
  list[idx] = { ...list[idx], ...cleanPatch };
  await writeLocalStore(store);
  return list[idx];
}

export async function deleteRecord(table: 'tka_pekerja' | 'tka_tamu_asing', id: string) {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { error } = await sb.from(table).delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  }
  const store = await readLocalStore();
  store[table] = (store[table] as any[]).filter(r => r.id !== id);
  await writeLocalStore(store);
  return true;
}

export async function listAuditLogs(): Promise<AuditEntry[]> {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data } = await sb.from('audit_log').select('*').order('timestamp', { ascending: false }).limit(200);
    return (data || []) as AuditEntry[];
  }
  const store = await readLocalStore();
  return store.audit_log.slice(0, 200);
}

export async function listCompanies() {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    console.log('[DB] Fetching companies from Supabase...');
    const { data, error } = await sb.from('companies').select('*').order('nama');
    if (error) {
      console.error('[DB Error] listCompanies:', error.message);
      throw new Error(error.message);
    }
    return data || [];
  }
  console.warn('[DB] Supabase not configured, returning empty list');
  return [];
}

export async function addCompany(nama: string) {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { data, error } = await sb.from('companies').insert({ nama }).select('*').single();
    if (error) throw new Error(error.message);
    return data;
  }
  return null;
}

export async function deleteCompany(id: string) {
  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    const { error } = await sb.from('companies').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  }
  return false;
}
