'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { AuditEntry } from '@/lib/types';

const badgeClass: Record<AuditEntry['action'], string> = {
  CREATE: 'bg-emerald-100 text-emerald-800',
  UPDATE: 'bg-amber-100 text-amber-800',
  DELETE: 'bg-red-100 text-red-800',
};

export default function AuditLogPage() {
  const [action, setAction] = useState('');
  const [logs, setLogs] = useState<AuditEntry[]>([]);

  useEffect(() => {
    const sp = action ? `?action=${action}` : '';
    fetch(`/api/audit-log${sp}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .catch(() => setLogs([]));
  }, [action]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Audit Log</h2>
          <p className="text-sm text-slate-500">Riwayat CREATE, UPDATE, dan DELETE data TKA.</p>
        </div>
        <div className="flex gap-2">
          {['', 'CREATE', 'UPDATE', 'DELETE'].map((act) => (
            <Button
              key={act || 'ALL'}
              size="sm"
              variant={action === act ? 'default' : 'outline'}
              onClick={() => setAction(act)}
            >
              {act || 'Semua'}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {logs.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
            Belum ada riwayat aktivitas.
          </div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${badgeClass[entry.action]}`}
                  >
                    {entry.action}
                  </span>
                  <span className="text-sm font-medium text-slate-900">{entry.table_name}</span>
                  <span className="font-mono text-xs text-slate-400">{entry.record_id}</span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(entry.timestamp).toLocaleString('id-ID')}
                </span>
              </div>
              <details className="mt-2 text-xs text-slate-600">
                <summary className="cursor-pointer font-medium text-slate-500 hover:text-slate-800">
                  Lihat detail perubahan
                </summary>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <pre className="overflow-x-auto rounded bg-slate-50 p-2">
                    {JSON.stringify(entry.old_values, null, 2)}
                  </pre>
                  <pre className="overflow-x-auto rounded bg-slate-50 p-2">
                    {JSON.stringify(entry.new_values, null, 2)}
                  </pre>
                </div>
              </details>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
