'use client';

import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ExtractionBatch } from '@/lib/types';

export default function ExportPage() {
  const [batches, setBatches] = useState<ExtractionBatch[]>([]);
  const [batchId, setBatchId] = useState('');
  const [counts, setCounts] = useState({ pekerja: 0, tamu: 0 });

  useEffect(() => {
    const sp = batchId ? `?batchId=${batchId}` : '';
    fetch(`/api/records/list${sp}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setBatches(d.batches || []);
        setCounts({
          pekerja: (d.tka_pekerja || []).length,
          tamu: (d.tka_tamu_asing || []).length,
        });
      })
      .catch(() => {});
  }, [batchId]);

  const query = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Export Data</h2>
        <p className="text-sm text-slate-500">
          Unduh rekap data TKA dalam format SQL dump atau Excel (.xlsx).
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Filter Batch / Periode
          </label>
          <select
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">Semua Batch</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_name}
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-slate-500">
          Siap diexport: <strong>{counts.pekerja}</strong> TKA Pekerja,{' '}
          <strong>{counts.tamu}</strong> Tamu Asing.
        </p>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <a href={`/api/export/sql${query}`}>
              <Database className="mr-2 h-4 w-4" />
              Download SQL (.sql)
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`/api/export/excel${query}`}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Download Excel (.xlsx)
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`/api/records/list${query}`} target="_blank" rel="noreferrer">
              <Download className="mr-2 h-4 w-4" />
              Preview JSON
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
