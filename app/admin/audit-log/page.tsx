'use client';

import { useEffect, useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Maximize2, X, History, Search, ChevronLeft, ChevronRight, Layers, FileText, CheckCircle2 } from 'lucide-react';
import type { AuditEntry } from '@/lib/types';

const badgeClass: Record<string, string> = {
  CREATE: 'bg-emerald-100 text-emerald-800',
  UPDATE: 'bg-amber-100 text-amber-800',
  DELETE: 'bg-red-100 text-red-800',
};

interface BatchGroup {
  batchId: string;
  batchName: string;
  timestamp: string;
  entries: AuditEntry[];
  pekerjaCount: number;
  tamuCount: number;
}

export default function AuditLogPage() {
  const [action, setAction] = useState('');
  const [table, setTable] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [popoutLog, setPopoutLog] = useState<AuditEntry | null>(null);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams();
    if (action) params.set('action', action);
    if (table) params.set('table', table);
    if (q) params.set('q', q);
    params.set('page', String(page));
    params.set('limit', String(limit));

    setLoading(true);
    fetch(`/api/audit-log?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setLogs(d.logs || []);
        setTotalPages(d.totalPages || 1);
        setTotalCount(d.total || 0);
      })
      .catch(() => {
        setLogs([]);
        setTotalPages(1);
        setTotalCount(0);
      })
      .finally(() => setLoading(false));
  }, [action, table, q, page, limit]);

  // Group consecutive or simultaneous CREATE logs for tka_pekerja / tka_tamu_asing into batch summaries
  const processedItems = useMemo(() => {
    // If table filter is specific (e.g. extraction_batches or single record update), don't group or group appropriately
    const items: Array<{ type: 'single' | 'batch'; entry?: AuditEntry; group?: BatchGroup }> = [];
    
    // Check for batch_import audit entries or group consecutive creates within 3 seconds
    let i = 0;
    while (i < logs.length) {
      const curr = logs[i];
      if (curr.action === 'CREATE' && (curr.table_name === 'tka_pekerja' || curr.table_name === 'tka_tamu_asing')) {
        // Collect consecutive creates of pekerja/tamu that happened within 5 seconds
        const groupEntries: AuditEntry[] = [curr];
        let j = i + 1;
        while (j < logs.length) {
          const next = logs[j];
          const timeDiff = Math.abs(new Date(curr.timestamp).getTime() - new Date(next.timestamp).getTime());
          if (next.action === 'CREATE' && (next.table_name === 'tka_pekerja' || next.table_name === 'tka_tamu_asing') && timeDiff < 5000) {
            groupEntries.push(next);
            j++;
          } else {
            break;
          }
        }

        if (groupEntries.length >= 3 && !table) {
          const pekerjaCount = groupEntries.filter(e => e.table_name === 'tka_pekerja').length;
          const tamuCount = groupEntries.filter(e => e.table_name === 'tka_tamu_asing').length;
          const batchId = curr.record_id || `batch-${i}`;
          // Try extracting batch name from new_values if available
          let batchName = 'Batch Import';
          const sampleVal = curr.new_values as any;
          if (sampleVal && sampleVal.batch_name) {
            batchName = sampleVal.batch_name;
          }

          items.push({
            type: 'batch',
            group: {
              batchId,
              batchName,
              timestamp: curr.timestamp,
              entries: groupEntries,
              pekerjaCount,
              tamuCount,
            }
          });
          i = j;
          continue;
        }
      }

      items.push({ type: 'single', entry: curr });
      i++;
    }

    return items;
  }, [logs, table]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Log Aktivitas</h1>
          <p className="mt-1 text-sm text-slate-600">Riwayat aktivitas CREATE, UPDATE, dan DELETE data TKA oleh administrator.</p>
        </div>
        <div className="text-xs font-semibold text-slate-500 bg-white border border-[#E5E2DC] px-4 py-2 rounded-xl shadow-sm">
          Total Log: <span className="font-bold text-slate-900">{totalCount}</span> entri
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Action Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Jenis Aksi</label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Semua', value: '' },
                { label: 'CREATE', value: 'CREATE' },
                { label: 'UPDATE', value: 'UPDATE' },
                { label: 'DELETE', value: 'DELETE' },
              ].map((item) => (
                <button
                  key={item.value}
                  onClick={() => { setAction(item.value); setPage(1); }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition shadow-sm ${
                    action === item.value
                      ? 'bg-[#7A0C0C] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Nama Tabel / Entitas</label>
            <select
              value={table}
              onChange={(e) => { setTable(e.target.value); setPage(1); }}
              className="w-full rounded-xl border border-[#E5E2DC] bg-white py-2 px-3 text-xs font-medium text-slate-900 focus:border-[#7A0C0C] focus:outline-none focus:ring-1 focus:ring-[#7A0C0C]"
            >
              <option value="">Semua Tabel</option>
              <option value="extraction_batches">extraction_batches</option>
              <option value="tka_pekerja">tka_pekerja</option>
              <option value="tka_tamu_asing">tka_tamu_asing</option>
              <option value="batch_import">batch_import (Ringkasan)</option>
            </select>
          </div>

          {/* Search Box */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Cari Log</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <Input
                placeholder="Cari ID, isi payload, dll..."
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                className="w-full rounded-xl border-[#E5E2DC] bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#7A0C0C] focus:ring-1 focus:ring-[#7A0C0C]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Log List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-12 text-center text-sm text-slate-400 shadow-sm">
            Memuat log aktivitas...
          </div>
        ) : processedItems.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-12 text-center text-sm text-slate-400 shadow-sm">
            Tidak ada riwayat aktivitas log yang sesuai dengan filter.
          </div>
        ) : (
          processedItems.map((item, idx) => {
            if (item.type === 'batch' && item.group) {
              const g = item.group;
              const isExpanded = expandedBatchId === g.batchId;
              return (
                <div key={`batch-group-${idx}`} className="rounded-xl border border-[#E5E2DC] bg-white p-4 shadow-sm flex flex-col gap-2 transition hover:shadow-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg px-2.5 py-1 text-xs font-bold bg-emerald-100 text-emerald-800">
                        CREATE
                      </span>
                      <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-[#7A0C0C]" />
                        <span className="text-sm font-bold text-slate-900">
                          CREATE • {g.pekerjaCount > 0 ? `${g.pekerjaCount} record tka_pekerja` : ''} {g.pekerjaCount > 0 && g.tamuCount > 0 ? '& ' : ''} {g.tamuCount > 0 ? `${g.tamuCount} record tka_tamu_asing` : ''} (Batch Import)
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-slate-500">
                        {new Date(g.timestamp).toLocaleString('id-ID')}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setExpandedBatchId(isExpanded ? null : g.batchId)}
                        className="rounded-lg h-7 px-3 border-[#E5E2DC] text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                      >
                        {isExpanded ? 'Tutup Ringkasan' : 'Expand Detail'}
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Detail Record dalam Batch:</p>
                      <div className="max-h-60 overflow-y-auto space-y-1.5 pr-2">
                        {g.entries.map((entry, eIdx) => (
                          <div key={entry.id || eIdx} className="flex items-center justify-between bg-[#F6F4EF] p-2 rounded-lg text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800">{entry.table_name}</span>
                              <span className="font-mono text-slate-400 text-[10px]">ID: {entry.record_id}</span>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPopoutLog(entry)}
                              className="h-6 px-2 text-[10px] bg-white border-slate-200"
                            >
                              <Maximize2 className="h-3 w-3 mr-1" /> Payload
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            const entry = item.entry!;
            return (
              <div key={entry.id} className="rounded-xl border border-[#E5E2DC] bg-white px-4 py-3 shadow-sm flex flex-col gap-2 transition hover:shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${badgeClass[entry.action] || 'bg-slate-100 text-slate-800'}`}>
                      {entry.action}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{entry.table_name}</span>
                    <span className="font-mono text-xs text-slate-400">ID: {entry.record_id}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-slate-500">
                      {new Date(entry.timestamp).toLocaleString('id-ID')}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPopoutLog(entry)}
                      className="rounded-lg h-7 px-3 border-[#E5E2DC] text-slate-700 hover:bg-slate-50 text-xs"
                    >
                      <Maximize2 className="mr-1.5 h-3 w-3" /> Pop-out Diff
                    </Button>
                  </div>
                </div>
                <details className="text-xs text-slate-600 group">
                  <summary className="cursor-pointer font-semibold text-[#7A0C0C] hover:underline flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Lihat detail perubahan payload
                  </summary>
                  <div className="mt-2 grid gap-3 md:grid-cols-2">
                    <pre className="overflow-x-auto rounded-lg bg-[#F6F4EF] p-2.5 text-slate-700 font-mono text-[11px]">
                      {JSON.stringify(entry.old_values, null, 2)}
                    </pre>
                    <pre className="overflow-x-auto rounded-lg bg-[#F6F4EF] p-2.5 text-slate-700 font-mono text-[11px]">
                      {JSON.stringify(entry.new_values, null, 2)}
                    </pre>
                  </div>
                </details>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E5E2DC] pt-4">
          <div className="text-xs text-slate-500">
            Menampilkan halaman <span className="font-bold text-slate-900">{page}</span> dari <span className="font-bold text-slate-900">{totalPages}</span> ({totalCount} total log)
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-50 text-xs font-bold"
            >
              <ChevronLeft className="mr-1.5 h-4 w-4" /> Halaman Sebelumnya
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-50 text-xs font-bold"
            >
              Halaman Berikutnya <ChevronRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* POP-OUT: Audit Log Side-by-Side Diff Viewer */}
      {popoutLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC]">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-[#7A0C0C]" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Pop-out Detail Audit Log Diff</h3>
                  <p className="text-xs text-slate-500">
                    {popoutLog.table_name} • Record ID: {popoutLog.record_id} • {new Date(popoutLog.timestamp).toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
              <button onClick={() => setPopoutLog(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              <div className="flex items-center gap-2">
                <span className={`rounded px-2.5 py-1 text-xs font-bold ${badgeClass[popoutLog.action] || 'bg-slate-100 text-slate-800'}`}>
                  {popoutLog.action}
                </span>
                <span className="text-xs font-medium text-slate-600">Perbandingan Sebelum & Sesudah Perubahan Data</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-red-700">Data Sebelum (Old Values)</p>
                  <pre className="h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-red-300 font-mono text-xs shadow-inner">
                    {JSON.stringify(popoutLog.old_values, null, 2)}
                  </pre>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Data Sesudah (New Values)</p>
                  <pre className="h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-emerald-300 font-mono text-xs shadow-inner">
                    {JSON.stringify(popoutLog.new_values, null, 2)}
                  </pre>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-6 py-4 bg-slate-50 rounded-b-2xl">
              <Button
                onClick={() => setPopoutLog(null)}
                className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white"
              >
                Tutup Pop-out
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
