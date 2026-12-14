'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { Pencil, Trash2, Search, Download, Database, X, Copy, Check, ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ExtractionBatch, TkaPekerja, TkaTamuAsing } from '@/lib/types';

function RecordsContent() {
  const [tab, setTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [q, setQ] = useState('');
  const [batchId, setBatchId] = useState('');
  const [batches, setBatches] = useState<ExtractionBatch[]>([]);
  const [pekerja, setPekerja] = useState<TkaPekerja[]>([]);
  const [tamu, setTamu] = useState<TkaTamuAsing[]>([]);
  const [storageMode, setStorageMode] = useState('');
  
  // Expanded row ID for inline detail view
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Inline Edit State
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);

  // Unified SQL Drawer State
  const [sqlDrawerOpen, setSqlDrawerOpen] = useState(false);
  const [sqlTab, setSqlTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [sqlContent, setSqlContent] = useState<string>('');
  const [exportingSql, setExportingSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  useEffect(() => {
    const queryQ = searchParams.get('q');
    if (queryQ !== null) setQ(queryQ);
    const queryBatch = searchParams.get('batchId');
    if (queryBatch !== null) setBatchId(queryBatch);
  }, [searchParams]);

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
    if (!editingRow || !editingRow.id) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/records/${editingRow.id}?table=${tab}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingRow),
      });
      if (res.ok) {
        setEditingRow(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function fetchSql(targetTable: string) {
    setExportingSql(true);
    try {
      const sp = new URLSearchParams();
      if (batchId) sp.set('batchId', batchId);
      sp.set('table', targetTable);
      
      const res = await fetch(`/api/export/sql?${sp.toString()}`);
      if (!res.ok) throw new Error('Gagal generate SQL');
      const text = await res.text();
      setSqlContent(text);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal generate SQL');
    } finally {
      setExportingSql(false);
    }
  }

  useEffect(() => {
    if (sqlDrawerOpen) {
      fetchSql(sqlTab);
    }
  }, [sqlDrawerOpen, sqlTab, batchId]);

  async function handleDownloadSqlFile() {
    if (!sqlContent) return;
    const blob = new Blob([sqlContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kek_gresik_${sqlTab}_${Date.now()}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleExportExcel() {
    setExportingExcel(true);
    try {
      const res = await fetch('/api/export/excel');
      if (!res.ok) throw new Error('Gagal export Excel');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kek_gresik_tka_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal export Excel');
    } finally {
      setExportingExcel(false);
    }
  }

  const rows = tab === 'tka_pekerja' ? pekerja : tamu;
  const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

  // Helper to extract company name properly (e.g. "PT Freeport Indonesia September 2026" -> "PT Freeport Indonesia")
  const getCompanyName = (batchIdStr: string) => {
    const name = batchMap.get(batchIdStr);
    if (!name) return '-';
    // Remove month/year suffix if present
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    let clean = name;
    for (const m of months) {
      if (clean.includes(m)) {
        clean = clean.split(m)[0].trim();
      }
    }
    return clean || name;
  };

  const getBatchPeriod = (batchIdStr: string) => {
    return batchMap.get(batchIdStr) || '-';
  };

  return (
    <div className="space-y-8">
      {/* Header with Ekspor SQL and Ekspor Excel buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Data TKA & Ekspor</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola, filter, dan ekspor data Tenaga Kerja Asing (TKA Pekerja & Tamu Asing)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setSqlDrawerOpen(true)}
            className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 font-semibold px-5 py-2.5 h-11 shadow-sm"
          >
            <Database className="mr-2 h-4 w-4" />
            Ekspor SQL
          </Button>
          
          <Button
            onClick={handleExportExcel}
            disabled={exportingExcel}
            className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold px-5 py-2.5 h-11 shadow-sm"
          >
            <Download className="mr-2 h-4 w-4" />
            {exportingExcel ? 'Exporting...' : 'Ekspor Excel'}
          </Button>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm space-y-6">
        {/* Segmented Pill Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] pb-6">
          <div className="flex gap-2">
            <button
              onClick={() => { setTab('tka_pekerja'); setExpandedId(null); setEditingRow(null); }}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm ${
                tab === 'tka_pekerja'
                  ? 'bg-[#7A0C0C] text-white'
                  : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
              }`}
            >
              TKA Pekerja ({pekerja.length})
            </button>
            <button
              onClick={() => { setTab('tka_tamu_asing'); setExpandedId(null); setEditingRow(null); }}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm ${
                tab === 'tka_tamu_asing'
                  ? 'bg-[#7A0C0C] text-white'
                  : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
              }`}
            >
              Tamu Asing ({tamu.length})
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="h-10 rounded-xl border border-[#E5E2DC] bg-white px-3.5 text-xs font-medium text-slate-700 focus:border-[#7A0C0C] focus:outline-none"
            >
              <option value="">Semua Perusahaan / Semua Periode</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batch_name}
                </option>
              ))}
            </select>
            <div className="relative w-64">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <Input
                className="h-10 pl-10 rounded-xl border-[#E5E2DC] text-xs focus:border-[#7A0C0C]"
                placeholder="Cari nama, paspor..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E5E2DC]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F4EF] text-slate-700 font-bold uppercase tracking-wider border-b border-[#E5E2DC]">
              <tr>
                <th className="p-3.5 w-12">No</th>
                <th className="p-3.5">Nama Lengkap</th>
                <th className="p-3.5">Perusahaan</th>
                <th className="p-3.5">Periode</th>
                <th className="p-3.5">Kewarganegaraan</th>
                <th className="p-3.5">No. Paspor</th>
                <th className="p-3.5">Masa Berlaku</th>
                <th className="p-3.5 text-right pr-4">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400">
                    Belum ada data. Silakan upload PDF terlebih dahulu.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isExpanded = expandedId === row.id;
                  const isEditing = editingRow && editingRow.id === row.id;

                  return (
                    <>
                      <tr 
                        key={row.id} 
                        className={`hover:bg-slate-50/80 transition cursor-pointer ${isExpanded ? 'bg-red-50/30 font-semibold' : ''}`}
                        onClick={() => {
                          if (!isEditing) {
                            setExpandedId(isExpanded ? null : row.id!);
                          }
                        }}
                      >
                        <td className="p-3.5 font-medium">{row.no_urut}</td>
                        <td className="p-3.5 font-bold text-slate-900 flex items-center gap-2">
                          {row.nama}
                          <span className="text-slate-400 font-normal text-[10px]">
                            {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                          </span>
                        </td>
                        <td className="p-3.5 font-medium text-slate-800">
                          {getCompanyName(row.batch_id || '')}
                        </td>
                        <td className="p-3.5 text-slate-600">
                          {getBatchPeriod(row.batch_id || '')}
                        </td>
                        <td className="p-3.5 uppercase">{row.warga_negara}</td>
                        <td className="p-3.5 font-mono">{row.pp_no}</td>
                        <td className="p-3.5">{row.pp_exp_date || '-'}</td>
                        <td className="p-3.5 text-right pr-4" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setExpandedId(row.id!);
                                setEditingRow(row as unknown as Record<string, unknown>);
                              }}
                              className="rounded-lg h-8 px-3 border-[#E5E2DC] text-slate-700 hover:bg-slate-100 font-semibold"
                            >
                              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => row.id && handleDelete(row.id)}
                              className="rounded-lg h-8 px-3 bg-red-600 hover:bg-red-700 text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>

                      {/* Inline Expandable Detail / Edit Drawer Panel */}
                      {isExpanded && (
                        <tr key={`${row.id}-details`} className="bg-[#F6F4EF]/60 border-b border-[#E5E2DC]">
                          <td colSpan={8} className="p-6">
                            <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm space-y-6">
                              <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
                                <div className="flex items-center gap-2">
                                  <div className="h-3 w-3 rounded-full bg-[#7A0C0C]" />
                                  <h4 className="text-sm font-bold text-slate-900">
                                    {isEditing ? 'Edit Data Record' : 'Detail Lengkap Record TKA'} — {row.nama}
                                  </h4>
                                </div>
                                <div className="flex items-center gap-2">
                                  {!isEditing ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setEditingRow(row as unknown as Record<string, unknown>)}
                                      className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 text-xs h-8 px-3 font-semibold"
                                    >
                                      <Pencil className="mr-1.5 h-3 w-3" /> Ubah ke Mode Edit
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      onClick={handleSaveEdit}
                                      disabled={saving}
                                      className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white text-xs h-8 px-4 font-semibold"
                                    >
                                      {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => { setExpandedId(null); setEditingRow(null); }}
                                    className="rounded-xl border-[#E5E2DC] text-slate-500 hover:bg-slate-100 text-xs h-8 px-3"
                                  >
                                    Tutup
                                  </Button>
                                </div>
                              </div>

                              {isEditing && editingRow ? (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {Object.entries(editingRow)
                                    .filter(([k]) => !['id', 'batch_id', 'created_at', 'updated_at'].includes(k))
                                    .map(([key, val]) => (
                                      <div key={key}>
                                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">{key}</label>
                                        <Input
                                          className="rounded-xl border-[#E5E2DC] text-xs focus:border-[#7A0C0C]"
                                          value={String(val ?? '')}
                                          onChange={(e) =>
                                            setEditingRow((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))
                                          }
                                        />
                                      </div>
                                    ))}
                                </div>
                              ) : (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                  {Object.entries(row)
                                    .filter(([k]) => !['id', 'batch_id'].includes(k))
                                    .map(([key, val]) => (
                                      <div key={key} className="rounded-xl border border-[#E5E2DC] bg-[#F6F4EF]/30 p-3">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{key}</p>
                                        <p className="mt-1 text-xs font-semibold text-slate-900 break-all">{String(val ?? '-')}</p>
                                      </div>
                                    ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
          <span>Menampilkan 1-{rows.length} dari {rows.length} data</span>
          <div className="flex gap-1">
            <button className="px-3 py-1.5 rounded-lg border border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50">‹</button>
            <button className="px-3 py-1.5 rounded-lg bg-[#7A0C0C] text-white font-bold">1</button>
            <button className="px-3 py-1.5 rounded-lg border border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-50">›</button>
          </div>
        </div>
      </div>

      {/* UNIFIED SQL EXPORT DRAWER / MODAL */}
      {sqlDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#7A0C0C]/10 p-2 text-[#7A0C0C]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">Ekspor Script SQL Database</h3>
                  <p className="text-xs text-slate-500">Pratinjau dan unduh script SQL migrasi untuk database KEK Gresik</p>
                </div>
              </div>
              <button onClick={() => setSqlDrawerOpen(false)} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tab switch for SQL export */}
            <div className="flex border-b border-[#E5E2DC] bg-[#F6F4EF]/50 px-6 py-3 gap-2">
              <button
                onClick={() => setSqlTab('tka_pekerja')}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${
                  sqlTab === 'tka_pekerja'
                    ? 'bg-[#7A0C0C] text-white'
                    : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'
                }`}
              >
                Organik (TKA Pekerja)
              </button>
              <button
                onClick={() => setSqlTab('tka_tamu_asing')}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${
                  sqlTab === 'tka_tamu_asing'
                    ? 'bg-[#7A0C0C] text-white'
                    : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'
                }`}
              >
                Visitor (Tamu Asing)
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto bg-slate-950">
              {exportingSql ? (
                <div className="py-20 text-center text-slate-400 text-xs">Memuat script SQL...</div>
              ) : (
                <pre className="max-h-96 overflow-x-auto rounded-xl p-4 text-emerald-400 font-mono text-xs shadow-inner">
                  {sqlContent || '-- Tidak ada data SQL untuk kategori ini'}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(sqlContent);
                  setCopiedSql(true);
                  setTimeout(() => setCopiedSql(false), 2000);
                }}
                disabled={!sqlContent}
                className="rounded-xl border-[#E5E2DC] bg-white font-semibold"
              >
                {copiedSql ? <Check className="mr-2 h-4 w-4 text-green-600" /> : <Copy className="mr-2 h-4 w-4" />}
                {copiedSql ? 'Disalin ke Clipboard!' : 'Salin SQL'}
              </Button>
              <Button
                onClick={handleDownloadSqlFile}
                disabled={!sqlContent}
                className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold"
              >
                <Download className="mr-2 h-4 w-4" /> Download .sql
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RecordsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-400">Memuat data...</div>}>
      <RecordsContent />
    </Suspense>
  );
}
