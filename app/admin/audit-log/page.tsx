'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Maximize2, X, History, ArrowRight } from 'lucide-react';
import type { AuditEntry } from '@/lib/types';

const badgeClass: Record<AuditEntry['action'], string> = {
  CREATE: 'bg-emerald-100 text-emerald-800',
  UPDATE: 'bg-amber-100 text-amber-800',
  DELETE: 'bg-red-100 text-red-800',
};

export default function AuditLogPage() {
  const [action, setAction] = useState('');
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [popoutLog, setPopoutLog] = useState<AuditEntry | null>(null);

  useEffect(() => {
    const sp = action ? `?action=${action}` : '';
    fetch(`/api/audit-log${sp}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .catch(() => setLogs([]));
  }, [action]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Log Aktivitas</h1>
          <p className="mt-1 text-sm text-slate-600">Riwayat aktivitas CREATE, UPDATE, dan DELETE data TKA oleh administrator.</p>
        </div>
        <div className="flex gap-2">
          {['', 'CREATE', 'UPDATE', 'DELETE'].map((act) => (
            <Button
              key={act || 'ALL'}
              size="sm"
              variant={action === act ? 'default' : 'outline'}
              onClick={() => setAction(act)}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-sm ${
                action === act
                  ? 'bg-[#7A0C0C] text-white'
                  : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'
              }`}
            >
              {act || 'Semua Aktivitas'}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {logs.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E2DC] bg-white p-12 text-center text-sm text-slate-400 shadow-sm">
            Belum ada riwayat aktivitas log.
          </div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${badgeClass[entry.action]}`}
                  >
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
                    className="rounded-lg h-8 px-3 border-[#E5E2DC] text-slate-700 hover:bg-slate-50 text-xs"
                  >
                    <Maximize2 className="mr-1.5 h-3.5 w-3.5" /> Pop-out Diff
                  </Button>
                </div>
              </div>
              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer font-semibold text-[#7A0C0C] hover:underline">
                  Lihat detail perubahan payload
                </summary>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <pre className="overflow-x-auto rounded-xl bg-[#F6F4EF] p-3 text-slate-700 font-mono">
                    {JSON.stringify(entry.old_values, null, 2)}
                  </pre>
                  <pre className="overflow-x-auto rounded-xl bg-[#F6F4EF] p-3 text-slate-700 font-mono">
                    {JSON.stringify(entry.new_values, null, 2)}
                  </pre>
                </div>
              </details>
            </div>
          ))
        )}
      </div>

      {/* POP-OUT 3: Audit Log Side-by-Side Diff Viewer */}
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
                <span className={`rounded px-2.5 py-1 text-xs font-bold ${badgeClass[popoutLog.action]}`}>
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
