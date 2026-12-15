import { NextResponse } from 'next/server';
import { isSupabaseConfigured, listAuditLogs } from '@/lib/db';
import { createServerSupabase } from '@/lib/supabase';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') || '';
    const tableName = url.searchParams.get('table') || '';
    const q = (url.searchParams.get('q') || '').toLowerCase().trim();
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '15', 10);
    const offset = (page - 1) * limit;

    if (isSupabaseConfigured()) {
      const sb = createServerSupabase();
      let query = sb.from('audit_log').select('*', { count: 'exact' });

      if (action) {
        query = query.eq('action', action);
      }
      if (tableName) {
        query = query.eq('table_name', tableName);
      }

      query = query.order('timestamp', { ascending: false }).range(offset, offset + limit - 1);

      const { data, count, error } = await query;
      if (error) throw new Error(error.message);

      let logs = data || [];
      if (q) {
        logs = logs.filter((l) => {
          const recId = String(l.record_id || '').toLowerCase();
          const tName = String(l.table_name || '').toLowerCase();
          const act = String(l.action || '').toLowerCase();
          const oldVal = JSON.stringify(l.old_values || '').toLowerCase();
          const newVal = JSON.stringify(l.new_values || '').toLowerCase();
          return recId.includes(q) || tName.includes(q) || act.includes(q) || oldVal.includes(q) || newVal.includes(q);
        });
      }

      return NextResponse.json({
        logs,
        total: count || 0,
        page,
        limit,
        totalPages: Math.ceil((count || 0) / limit) || 1,
      });
    }

    // Local JSON fallback
    const allLogs = await listAuditLogs();
    let filtered = allLogs;
    if (action) {
      filtered = filtered.filter((l) => l.action === action);
    }
    if (tableName) {
      filtered = filtered.filter((l) => l.table_name === tableName);
    }
    if (q) {
      filtered = filtered.filter((l) => {
        const recId = String(l.record_id || '').toLowerCase();
        const tName = String(l.table_name || '').toLowerCase();
        const act = String(l.action || '').toLowerCase();
        const oldVal = JSON.stringify(l.old_values || '').toLowerCase();
        const newVal = JSON.stringify(l.new_values || '').toLowerCase();
        return recId.includes(q) || tName.includes(q) || act.includes(q) || oldVal.includes(q) || newVal.includes(q);
      });
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const paginated = filtered.slice(offset, offset + limit);

    return NextResponse.json({
      logs: paginated,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat audit log';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
