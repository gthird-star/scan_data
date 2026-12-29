'use client';

import React, { useCallback, useEffect, useState, Suspense, useMemo } from 'react';
import { Pencil, Trash2, Search, Download, Database, X, Copy, Check, ChevronDown, ChevronUp, FileText, Layers, Users } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ExtractionBatch, TkaPekerja, TkaTamuAsing } from '@/lib/types';

function RecordsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [viewMode, setViewMode] = useState<'batch' | 'rows'>('batch');
  const [tab, setTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  
  const [q, setQ] = useState('');
  const [batchId, setBatchId] = useState('');
  const [batches, setBatches] = useState<ExtractionBatch[]>([]);
  const [pekerja, setPekerja] = useState<TkaPekerja[]>([]);
  const [tamu, setTamu] = useState<TkaTamuAsing[]>([]);
  
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);

  // SQL & Excel state
  const [sqlDrawerOpen, setSqlDrawerOpen] = useState(false);
  const [sqlBatchId, setSqlBatchId] = useState<string>('');
  const [sqlTab, setSqlTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [sqlContent, setSqlContent] = useState<string>('');
  const [exportingSql, setExportingSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingBatchExcelId, setExportingBatchExcelId] = useState<string | null>(null);

  // Backup & Restore state
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [hideSuperseded, setHideSuperseded] = useState(false);

  const filteredBatches = useMemo(() => {
    if (hideSuperseded) {
      return batches.filter(b => !b.is_superseded);
    }
    return batches;
  }, [batches, hideSuperseded]);

  useEffect(() => {
    const queryQ = searchParams.get('q');
    if (queryQ) { setQ(queryQ); setViewMode('rows'); }
    const queryBatch = searchParams.get('batchId');
    if (queryBatch) setBatchId(queryBatch);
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
  }, [q, batchId]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleDeleteRecord(id: string) {
    if (!confirm('Hapus record ini?')) return;
    const res = await fetch(`/api/records/${id}?table=${tab}`, { method: 'DELETE' });
    if (res.ok) loadData();
  }

  async function handleDeleteBatch(targetBatchId: string, batchNameStr: string) {
    if (!confirm(`Hapus seluruh batch "${batchNameStr}" beserta seluruh record TKA di dalamnya?`)) return;
    try {
      const res = await fetch(`/api/records/batch/${targetBatchId}`, { method: 'DELETE' });
      if (res.ok) {
        if (batchId === targetBatchId) setBatchId('');
        await loadData();
      } else {
        alert('Gagal menghapus batch');
      }
    } catch {
      alert('Terjadi kesalahan koneksi');
    }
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
      if (res.ok) { setEditingRow(null); await loadData(); }
    } finally { setSaving(false); }
  }

  async function fetchSql(targetTable: string, targetBatchId?: string) {
    setExportingSql(true);
    try {
      const sp = new URLSearchParams();
      if (targetBatchId) sp.set('batchId', targetBatchId);
      else if (batchId) sp.set('batchId', batchId);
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
      fetchSql(sqlTab, sqlBatchId);
    }
  }, [sqlDrawerOpen, sqlTab, sqlBatchId, batchId]);

  async function handleExportExcel(targetBatchId?: string) {
    if (targetBatchId) setExportingBatchExcelId(targetBatchId);
    else setExportingExcel(true);
    try {
      const sp = new URLSearchParams();
      if (targetBatchId) sp.set('batchId', targetBatchId);
      const res = await fetch(`/api/export/excel?${sp.toString()}`);
      if (!res.ok) throw new Error('Gagal export Excel');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kek_gresik_tka_${targetBatchId ? targetBatchId.substring(0, 8) : 'all'}_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal export Excel');
    } finally {
      setExportingExcel(false);
      setExportingBatchExcelId(null);
    }
  }

  async function handleGlobalBackup() {
    try {
      const res = await fetch('/api/records/list');
      const json = await res.json();
      const backupData = {
        version: '1.0',
        date: new Date().toISOString(),
        batches: json.batches || [],
        tka_pekerja: json.tka_pekerja || [],
        tka_tamu_asing: json.tka_tamu_asing || [],
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tka-extractor-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      a.remove();
    } catch {
      alert('Gagal membuat backup');
    }
  }

  async function handleGlobalRestore() {
    if (!restoreFile) return;
    if (!confirm('Restore akan menimpa seluruh data saat ini dengan file backup. Lanjutkan?')) return;
    setRestoring(true);
    try {
      const text = await restoreFile.text();
      const payload = JSON.parse(text);
      const res = await fetch('/api/records/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal restore');
      alert(`Berhasil restore: ${json.batchesCount} batch, ${json.pekerjaCount} pekerja, ${json.tamuCount} tamu.`);
      setBackupModalOpen(false);
      setRestoreFile(null);
      loadData();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Format file backup tidak valid');
    } finally {
      setRestoring(false);
    }
  }

  const rows = tab === 'tka_pekerja' ? pekerja : tamu;
  const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Data TKA & Ekspor</h1>
          <p className="mt-1 text-sm text-slate-600">Kelola data TKA per-file laporan (batch) atau perorangan lintas perusahaan.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setBackupModalOpen(true)} className="rounded-xl border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-50 font-semibold px-4 py-2.5 h-11 shadow-sm text-xs">
            <Database className="mr-2 h-4 w-4 text-[#7A0C0C]" /> Backup & Restore
          </Button>
          <Button variant="outline" onClick={() => { setSqlBatchId(''); setSqlDrawerOpen(true); }} className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 font-semibold px-5 py-2.5 h-11 shadow-sm">
            <Database className="mr-2 h-4 w-4" /> Ekspor SQL Global
          </Button>
          <Button onClick={() => handleExportExcel()} disabled={exportingExcel} className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold px-5 py-2.5 h-11 shadow-sm">
            <Download className="mr-2 h-4 w-4" /> {exportingExcel ? 'Exporting...' : 'Ekspor Excel Global'}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm space-y-6">
        {/* Toggle & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-2">
              <button onClick={() => { setViewMode('batch'); setExpandedId(null); setEditingRow(null); }} className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm flex items-center gap-2 ${viewMode === 'batch' ? 'bg-[#7A0C0C] text-white' : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'}`}>
                <Layers className="h-4 w-4" /> Per File Laporan ({batches.length})
              </button>
              <button onClick={() => { setViewMode('rows'); setExpandedId(null); setEditingRow(null); }} className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm flex items-center gap-2 ${viewMode === 'rows' ? 'bg-[#7A0C0C] text-white' : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'}`}>
                <Users className="h-4 w-4" /> Semua Perorangan ({pekerja.length + tamu.length})
              </button>
            </div>
            {viewMode === 'batch' && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-50 border border-[#E5E2DC] px-3.5 py-2 rounded-xl cursor-pointer">
                <input type="checkbox" checked={hideSuperseded} onChange={(e) => setHideSuperseded(e.target.checked)} className="rounded border-slate-300 text-[#7A0C0C] focus:ring-[#7A0C0C]" />
                Sembunyikan Revisi Lama
              </label>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {viewMode === 'rows' && (
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-10 rounded-xl border border-[#E5E2DC] bg-white px-3.5 text-xs font-medium text-slate-700 focus:border-[#7A0C0C] focus:outline-none">
                <option value="">Semua Perusahaan / Semua Periode</option>
                {batches.map((b) => (<option key={b.id} value={b.id}>{b.batch_name}</option>))}
              </select>
            )}
            <div className="relative w-64">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <Input className="h-10 pl-10 rounded-xl border-[#E5E2DC] text-xs focus:border-[#7A0C0C]" placeholder="Cari lintas batch..." value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value.trim() !== '' && viewMode === 'batch') setViewMode('rows'); }} />
            </div>
          </div>
        </div>

        {viewMode === 'batch' ? (
          <div className="space-y-4">
            {filteredBatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E5E2DC] p-16 text-center text-slate-400">
                <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-700">Belum ada file laporan (batch) yang diunggah.</p>
              </div>
            ) : (
              filteredBatches.map((batch) => {
                const pCount = pekerja.filter((p) => p.batch_id === batch.id).length;
                const tCount = tamu.filter((t) => t.batch_id === batch.id).length;
                return (
                  <div key={batch.id} className={`rounded-2xl border p-6 shadow-sm transition space-y-4 ${batch.is_superseded ? 'border-slate-300 bg-slate-100/60 opacity-80' : 'border-[#E5E2DC] bg-[#F6F4EF]/20 hover:border-[#7A0C0C]/50'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`rounded-xl p-3 ${batch.is_superseded ? 'bg-slate-200 text-slate-500' : 'bg-[#7A0C0C]/10 text-[#7A0C0C]'}`}>
                          <FileText className="h-6 w-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-3">
                            <h3 className="text-base font-bold text-slate-900 tracking-tight">{batch.batch_name}</h3>
                            {batch.is_superseded && <span className="rounded-lg bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase">Revisi Lama</span>}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">Diunggah: {new Date(batch.created_at || Date.now()).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-700">{pCount} Organik</span>
                        <span className="rounded-xl bg-purple-50 border border-purple-200 px-3 py-1.5 text-xs font-bold text-purple-700">{tCount} Visitor</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E2DC]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => { setSqlBatchId(batch.id); setSqlDrawerOpen(true); }} className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 text-xs font-semibold h-9 px-4">
                          <Database className="mr-1.5 h-3.5 w-3.5" /> Ekspor SQL
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleExportExcel(batch.id)} disabled={exportingBatchExcelId === batch.id} className="rounded-xl border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold h-9 px-4">
                          <Download className="mr-1.5 h-3.5 w-3.5" /> {exportingBatchExcelId === batch.id ? 'Mengunduh...' : 'Ekspor Excel'}
                        </Button>
                        <Button size="sm" onClick={() => { setBatchId(batch.id); setViewMode('rows'); }} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-9 px-4">
                          <Users className="mr-1.5 h-3.5 w-3.5" /> Kelola Perorangan
                        </Button>
                      </div>
                      <Button size="sm" variant="destructive" onClick={() => handleDeleteBatch(batch.id, batch.batch_name)} className="rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold h-9 px-3">
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Hapus Batch
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex gap-2">
                <button onClick={() => { setTab('tka_pekerja'); setExpandedId(null); setEditingRow(null); }} className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${tab === 'tka_pekerja' ? 'bg-[#7A0C0C] text-white' : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'}`}>
                  TKA Pekerja ({pekerja.length})
                </button>
                <button onClick={() => { setTab('tka_tamu_asing'); setExpandedId(null); setEditingRow(null); }} className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${tab === 'tka_tamu_asing' ? 'bg-[#7A0C0C] text-white' : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'}`}>
                  Tamu Asing ({tamu.length})
                </button>
              </div>
              {batchId && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl text-xs text-[#7A0C0C] font-semibold">
                  <span>Filter Batch: {batchMap.get(batchId) || batchId}</span>
                  <button onClick={() => setBatchId('')} className="ml-1 hover:text-red-900 font-bold">×</button>
                </div>
              )}
            </div>

            {/* 10-Column Schema Table */}
            <div className="overflow-x-auto rounded-xl border border-[#E5E2DC]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F4EF] text-slate-700 font-bold uppercase tracking-wider border-b border-[#E5E2DC]">
                  <tr>
                    <th className="p-3.5 w-12">No</th>
                    <th className="p-3.5">Nama Lengkap</th>
                    <th className="p-3.5">Warga Negara</th>
                    <th className="p-3.5">Jabatan</th>
                    <th className="p-3.5">No. Paspor</th>
                    <th className="p-3.5">KITAS/Permit</th>
                    <th className="p-3.5">Masa Berlaku</th>
                    <th className="p-3.5 text-right pr-4">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC]">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-12 text-center text-slate-400">Belum ada data yang cocok.</td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => {
                      const isExpanded = expandedId === row.id;
                      const isEditing = editingRow && editingRow.id === row.id;
                      return (
                        <React.Fragment key={row.id || idx}>
                          <tr className={`hover:bg-slate-50 transition cursor-pointer ${isExpanded ? 'bg-red-50/30 font-semibold' : ''}`} onClick={() => setExpandedId(isExpanded ? null : (row.id || null))}>
                            <td className="p-3.5 font-mono text-slate-500">{row.no_urut || idx + 1}</td>
                            <td className="p-3.5 font-bold text-slate-900">{row.nama}</td>
                            <td className="p-3.5">{row.warga_negara || '-'}</td>
                            <td className="p-3.5">{row.jabatan || '-'}</td>
                            <td className="p-3.5 font-mono">{row.pp_no || '-'}</td>
                            <td className="p-3.5 font-mono">{row.kitas_no || '-'}</td>
                            <td className="p-3.5 font-mono">{row.kitas_exp_date || '-'}</td>
                            <td className="p-3.5 text-right pr-4">
                              <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                                <Button size="sm" variant="outline" onClick={() => { setEditingRow(row as any); setExpandedId(row.id || null); }} className="h-8 rounded-xl border-[#E5E2DC] text-xs">
                                  <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => row.id && handleDeleteRecord(row.id)} className="h-8 rounded-xl bg-red-600 hover:bg-red-700 text-xs">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/80 border-t border-b border-[#E5E2DC]">
                              <td colSpan={8} className="p-6">
                                {isEditing ? (
                                  <div className="space-y-4">
                                    <h4 className="font-bold text-slate-900 text-sm">Edit Data Detail</h4>
                                    <div className="grid grid-cols-3 gap-4">
                                      {Object.keys(row).filter(k => !['id', 'batch_id', 'created_at', 'updated_at'].includes(k)).map(k => (
                                        <div key={k}>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{k}</label>
                                          <Input className="h-9 text-xs" value={(editingRow as any)[k] || ''} onChange={(e) => setEditingRow({ ...editingRow, [k]: e.target.value })} />
                                        </div>
                                      ))}
                                    </div>
                                    <div className="flex justify-end gap-3 pt-2">
                                      <Button variant="outline" onClick={() => setEditingRow(null)} className="rounded-xl h-9 text-xs font-semibold">Batal</Button>
                                      <Button onClick={handleSaveEdit} disabled={saving} className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white h-9 text-xs font-semibold">
                                        {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                      <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Detail Lengkap Record</h4>
                                      <Button size="sm" onClick={() => setEditingRow(row as any)} className="h-7 text-xs rounded-xl bg-slate-900 text-white">Mode Edit</Button>
                                    </div>
                                    <div className="grid grid-cols-4 gap-3">
                                      {Object.entries(row).filter(([k]) => !['id', 'batch_id'].includes(k)).map(([k, v]) => (
                                        <div key={k} className="p-2.5 rounded-xl border border-[#E5E2DC] bg-white">
                                          <p className="text-[10px] font-bold uppercase text-slate-400">{k}</p>
                                          <p className="text-xs font-semibold text-slate-800 mt-0.5">{String(v || '-')}</p>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* SQL EXPORT DRAWER */}
      {sqlDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#7A0C0C]/10 p-2 text-[#7A0C0C]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">Ekspor SQL {sqlBatchId ? 'Batch' : 'Global'}</h3>
                  <p className="text-xs text-slate-500">Pratinjau script SQL database</p>
                </div>
              </div>
              <button onClick={() => setSqlDrawerOpen(false)} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200 transition">✕</button>
            </div>

            <div className="flex border-b border-[#E5E2DC] bg-[#F6F4EF]/50 px-6 py-3 gap-2">
              <button onClick={() => setSqlTab('tka_pekerja')} className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${sqlTab === 'tka_pekerja' ? 'bg-[#7A0C0C] text-white' : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'}`}>
                SQL Organik (TKA Pekerja)
              </button>
              <button onClick={() => setSqlTab('tka_tamu_asing')} className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${sqlTab === 'tka_tamu_asing' ? 'bg-[#7A0C0C] text-white' : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'}`}>
                SQL Visitor (Tamu Asing)
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto bg-slate-950">
              {exportingSql ? (
                <div className="py-20 text-center text-slate-400 text-xs">Memuat script SQL...</div>
              ) : (
                <pre className="max-h-96 overflow-x-auto rounded-xl p-4 text-emerald-400 font-mono text-xs shadow-inner">
                  {sqlContent || '-- Tidak ada data SQL'}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <Button variant="outline" onClick={() => { navigator.clipboard.writeText(sqlContent); setCopiedSql(true); setTimeout(() => setCopiedSql(false), 2000); }} disabled={!sqlContent} className="rounded-xl border-[#E5E2DC] bg-white font-semibold text-xs">
                {copiedSql ? 'Disalin ke Clipboard!' : 'Salin SQL'}
              </Button>
              <Button onClick={() => {
                if (!sqlContent) return;
                const blob = new Blob([sqlContent], { type: 'text/plain' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `kek_gresik_${sqlTab}_${sqlBatchId || 'global'}_${Date.now()}.sql`;
                document.body.appendChild(a);
                a.click();
                a.remove();
              }} disabled={!sqlContent} className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold text-xs">
                <Download className="mr-2 h-4 w-4" /> Download .sql
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* BACKUP & RESTORE MODAL */}
      {backupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-[#E5E2DC] space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
              <h3 className="text-lg font-bold text-slate-900">Backup & Restore Data</h3>
              <button onClick={() => setBackupModalOpen(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#E5E2DC] bg-slate-50 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase">1. Cadangkan Data (Backup)</h4>
                <p className="text-xs text-slate-600">Unduh seluruh database batch dan catatan TKA dalam format file JSON.</p>
                <Button onClick={handleGlobalBackup} className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white text-xs font-semibold h-10 px-4">
                  <Download className="mr-2 h-4 w-4" /> Unduh File Backup JSON
                </Button>
              </div>

              <div className="p-4 rounded-xl border border-[#E5E2DC] bg-slate-50 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase">2. Pulihkan Data (Restore)</h4>
                <p className="text-xs text-slate-600">Pilih file JSON hasil backup sebelumnya untuk memulihkan data.</p>
                <input type="file" accept=".json" onChange={(e) => setRestoreFile(e.target.files?.[0] || null)} className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-red-50 file:text-[#7A0C0C] hover:file:bg-red-100" />
                {restoreFile && (
                  <Button onClick={handleGlobalRestore} disabled={restoring} className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-10">
                    {restoring ? 'Memulihkan Data...' : 'Mulai Proses Restore'}
                  </Button>
                )}
              </div>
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
