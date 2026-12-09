'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Trash2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ExtractionBatch, TkaPekerja, TkaTamuAsing } from '@/lib/types';

export default function RecordsPage() {
  const [tab, setTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [q, setQ] = useState('');
  const [batchId, setBatchId] = useState('');
  const [batches, setBatches] = useState<ExtractionBatch[]>([]);
  const [pekerja, setPekerja] = useState<TkaPekerja[]>([]);
  const [tamu, setTamu] = useState<TkaTamuAsing[]>([]);
  const [storageMode, setStorageMode] = useState('');
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (batchId) sp.set('batchId', batchId);
    const res = await fetch(`/api/records/list?${sp.toString()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    setBatches(json.batches || []);
    setPekerja(json.tka_pekerja || []);
    setTamu(json.tka_tamu_asing || []);
    setStorageMode(json.storageMode || '');
  }, [q, batchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDelete(id: string) {
    if (!confirm('Hapus record ini?')) return;
    const res = await fetch(`/api/records/${id}?table=${tab}`, { method: 'DELETE' });
    if (res.ok) loadData();
  }

  async function handleSaveEdit() {
    if (!editing || !editing.id) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/records/${editing.id}?table=${tab}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      });
      if (res.ok) {
        setEditing(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  const rows = tab === 'tka_pekerja' ? pekerja : tamu;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Data TKA</h2>
          <p className="text-sm text-slate-500">
            Kelola records hasil ekstraksi ({storageMode || 'loading...'}).
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={tab === 'tka_pekerja' ? 'default' : 'outline'}
            onClick={() => setTab('tka_pekerja')}
          >
            TKA Pekerja ({pekerja.length})
          </Button>
          <Button
            variant={tab === 'tka_tamu_asing' ? 'default' : 'outline'}
            onClick={() => setTab('tka_tamu_asing')}
          >
            Tamu Asing ({tamu.length})
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-8"
            placeholder="Cari nama, paspor, negara..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          value={batchId}
          onChange={(e) => setBatchId(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="">Semua Batch</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.batch_name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3">No</th>
              <th className="p-3">Nama</th>
              <th className="p-3">Tempat / Tgl Lahir</th>
              <th className="p-3">L/P</th>
              <th className="p-3">Warga Negara</th>
              <th className="p-3">PP No</th>
              <th className="p-3">{tab === 'tka_pekerja' ? 'Jabatan' : 'Tujuan'}</th>
              <th className="p-3">{tab === 'tka_pekerja' ? 'KITAS No' : 'Stay Permit'}</th>
              <th className="p-3">Kantor Imigrasi</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-slate-400">
                  Belum ada data. Silakan upload PDF terlebih dahulu.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="p-3">{row.no_urut}</td>
                  <td className="p-3 font-medium text-slate-900">{row.nama}</td>
                  <td className="p-3">
                    {row.tempat_lahir} / {row.tgl_lahir}
                  </td>
                  <td className="p-3">{row.jenis_kelamin || '-'}</td>
                  <td className="p-3">{row.warga_negara}</td>
                  <td className="p-3">{row.pp_no}</td>
                  <td className="p-3">
                    {'jabatan' in row ? row.jabatan : row.tujuan_kedatangan}
                  </td>
                  <td className="p-3">
                    {'kitas_no' in row ? row.kitas_no : row.stay_permit_number}
                  </td>
                  <td className="p-3">{row.kantor_imigrasi}</td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditing({ ...row })}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => row.id && handleDelete(row.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Edit Record</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {Object.entries(editing)
                .filter(([k]) => !['id', 'batch_id', 'created_at', 'updated_at'].includes(k))
                .map(([key, val]) => (
                  <div key={key}>
                    <label className="mb-1 block text-xs font-medium text-slate-600">{key}</label>
                    <Input
                      value={String(val ?? '')}
                      onChange={(e) =>
                        setEditing((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))
                      }
                    />
                  </div>
                ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Batal
              </Button>
              <Button onClick={handleSaveEdit} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
