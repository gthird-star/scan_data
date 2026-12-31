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

export async function getActiveWorkerUrl(): Promise<string> {
  const fallback = process.env.NEXT_PUBLIC_PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
  if (isSupabaseConfigured()) {
    try {
      const sb = createServerSupabase();
      const { data, error } = await sb.from('app_config').select('value').eq('key', 'worker_url').single();
      if (!error && data?.value) return data.value;
    } catch {}
  }
  return fallback;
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

  const processAndCleanRows = (rows: (TkaPekerja | TkaTamuAsing)[], batchId: string) => {
    const headerFooterWords = new Set([
      'no', 'no.', 'no_urut', 'nama', 'name', 'warga negara', 'jabatan', 
      'no. notifikasi', 'notifikasi', 'nptka', 'pp_no', 'no. paspor', 'paspor', 
      'passport', 'kode visa', 'visa', 'kitas', 'kitas / exp. date', 'keterangan'
    ]);

    const map = new Map<string, any>();
    let duplicatesCount = 0;
    let emptyPpIndex = 0;

    for (const r of rows) {
      const namaVal = (r.nama || '').trim();
      const namaLower = namaVal.toLowerCase();

      // 1. Skip if empty name or matches header/footer
      if (!namaVal) continue;
      if (headerFooterWords.has(namaLower)) continue;
      if (namaLower.startsWith('note:') || namaLower.startsWith('catatan:') || namaLower.startsWith('nb:') || namaLower.startsWith('keterangan:')) continue;
      if (namaLower.length > 50 && (namaLower.includes('status tka') || namaLower.includes('kolom keterangan'))) continue;

      // 2. Sanitize pp_no: if empty, "-", or header word, set to null
      let ppVal = (r.pp_no || '').trim();
      if (!ppVal || ppVal === '-' || headerFooterWords.has(ppVal.toLowerCase())) {
        ppVal = '';
      }

      // 3. Sanitize date (kitas_exp_date)
      const sanitizedDate = sanitizeDate(r.kitas_exp_date || (r as any).tgl_habis_itas);

      const cleanedRow = {
        ...r,
        id: (r.id && typeof r.id === 'string' && r.id.trim()) ? r.id.trim() : randomUUID(),
        batch_id: batchId,
        pp_no: ppVal || null,
        kitas_exp_date: sanitizedDate,
      };

      // Strip non-schema columns (PGRST204 prevention)
      const { tgl_lahir, tgl_terbit_pp, tgl_habis_pp, tgl_habis_rptka, tgl_habis_itas, ...schemaRow } = cleanedRow as any;

      // 4. Deduplicate using Map
      // If pp_no is present, use pp_no as key. If null/empty, use a unique synthetic key so they don't overwrite each other.
      const mapKey = ppVal ? ppVal.toUpperCase() : `NULL_PP_${emptyPpIndex++}`;

      if (map.has(mapKey)) {
        duplicatesCount++;
        console.log(`[saveVerifiedBatch] Skipped duplicate row with key: "${mapKey}"`);
      } else {
        map.set(mapKey, schemaRow);
      }
    }

    const finalRows = Array.from(map.values());
    return { finalRows, duplicatesCount };
  };

  if (isSupabaseConfigured()) {
    const sb = createServerSupabase();
    await sb.from('extraction_batches').update({ is_superseded: true }).eq('batch_name', input.batchName);

    const { data: batch, error: batchErr } = await sb
      .from('extraction_batches')
      .insert({ batch_name: input.batchName, status: 'completed', pdf_file_path: input.filename, completed_at: now, is_superseded: false })
      .select('id').single();
    if (batchErr || !batch) throw new Error(`Gagal membuat batch: ${batchErr?.message} (code: ${batchErr?.code})`);

    try {
      const pekerjaRes = processAndCleanRows(input.tka_pekerja, batch.id);
      const tamuRes = processAndCleanRows(input.tka_tamu_asing, batch.id);

      console.log('[saveVerifiedBatch]', { 
        totalPekerjaMasuk: input.tka_pekerja.length, 
        cleanPekerja: pekerjaRes.finalRows.length, 
        skippedPekerjaDuplicates: pekerjaRes.duplicatesCount,
        totalTamuMasuk: input.tka_tamu_asing.length,
        cleanTamu: tamuRes.finalRows.length,
        skippedTamuDuplicates: tamuRes.duplicatesCount
      });

      if (pekerjaRes.finalRows.length > 0) {
        const { error } = await sb.from('tka_pekerja').insert(pekerjaRes.finalRows);
        if (error) throw new Error(`Gagal insert tka_pekerja: ${error.message} (code: ${error.code})`);
      }
      if (tamuRes.finalRows.length > 0) {
        const { error } = await sb.from('tka_tamu_asing').insert(tamuRes.finalRows);
        if (error) throw new Error(`Gagal insert tka_tamu_asing: ${error.message} (code: ${error.code})`);
      }

      return { 
        batchId: batch.id, 
        pekerjaCount: pekerjaRes.finalRows.length, 
        tamuCount: tamuRes.finalRows.length,
        duplicatesCount: pekerjaRes.duplicatesCount + tamuRes.duplicatesCount
      };
    } catch (detailErr) {
      await sb.from('extraction_batches').delete().eq('id', batch.id);
      throw detailErr;
    }
  }

  const store = await readLocalStore();
  const batchId = randomUUID();
  store.batches.unshift({ id: batchId, batch_name: input.batchName, status: 'completed', pdf_file_path: input.filename, created_at: now, completed_at: now, is_superseded: false });

  const pekerjaRes = processAndCleanRows(input.tka_pekerja, batchId);
  const tamuRes = processAndCleanRows(input.tka_tamu_asing, batchId);

  const savedPekerja = pekerjaRes.finalRows.map(r => ({ ...r, id: randomUUID() }));
  const savedTamu = tamuRes.finalRows.map(r => ({ ...r, id: randomUUID() }));
  
  store.tka_pekerja.push(...savedPekerja);
  store.tka_tamu_asing.push(...savedTamu);

  await writeLocalStore(store);
  return { 
    batchId, 
    pekerjaCount: savedPekerja.length, 
    tamuCount: savedTamu.length,
    duplicatesCount: pekerjaRes.duplicatesCount + tamuRes.duplicatesCount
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
