'use client';

import React, { useCallback, useEffect, useState, Suspense, useMemo } from 'react';
import { Pencil, Trash2, Search, Download, Database, X, Copy, Check, ChevronDown, ChevronUp, Eye, FileText, Layers, Users } from 'lucide-react';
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
  const [storageMode, setStorageMode] = useState('');
  
  // Expanded row ID for inline detail view in "Semua Perorangan"
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Inline Edit State
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);

  // Unified or Batch SQL Drawer State
  const [sqlDrawerOpen, setSqlDrawerOpen] = useState(false);
  const [sqlBatchId, setSqlBatchId] = useState<string>(''); // if empty, exports all or current filter
  const [sqlTab, setSqlTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [sqlContent, setSqlContent] = useState<string>('');
  const [exportingSql, setExportingSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingBatchExcelId, setExportingBatchExcelId] = useState<string | null>(null);
  const [hideSuperseded, setHideSuperseded] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<string | null>(null);

  const filteredBatches = useMemo(() => {
    if (hideSuperseded) {
      return batches.filter(b => !b.is_superseded);
    }
    return batches;
  }, [batches, hideSuperseded]);

  useEffect(() => {
    const queryQ = searchParams.get('q');
    if (queryQ !== null) {
      setQ(queryQ);
      if (queryQ.trim() !== '') {
        setViewMode('rows'); // Automatic switch when quick search parameter present
      }
    }
    const queryBatch = searchParams.get('batchId');
    if (queryBatch !== null) {
      setBatchId(queryBatch);
    }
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

  async function handleDeleteRecord(id: string) {
    if (!confirm('Hapus record ini?')) return;
    const res = await fetch(`/api/records/${id}?table=${tab}`, { method: 'DELETE' });
    if (res.ok) loadData();
  }

  async function handleDeleteBatch(targetBatchId: string, batchNameStr: string) {
    if (!confirm(`Hapus seluruh batch "${batchNameStr}" beserta seluruh record TKA di dalamnya?`)) return;
    try {
      const res = await fetch(`/api/records/batch/${targetBatchId}`, { method: 'DELETE' });
      const json = await res.json();
      if (res.ok) {
        if (batchId === targetBatchId) setBatchId('');
        router.refresh();
        await loadData();
      } else {
        alert(`Gagal menghapus batch:\n${json.error || 'Terjadi kesalahan server'}`);
      }
    } catch (e) {
      alert(`Terjadi kesalahan koneksi saat menghapus batch.`);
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
      if (res.ok) {
        setEditingRow(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function fetchSql(targetTable: string, targetBatchId?: string) {
    setExportingSql(true);
    try {
      const sp = new URLSearchParams();
      if (targetBatchId) {
        sp.set('batchId', targetBatchId);
      } else if (batchId) {
        sp.set('batchId', batchId);
      }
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

  async function handleDownloadSqlFile() {
    if (!sqlContent) return;
    const blob = new Blob([sqlContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kek_gresik_${sqlTab}_${sqlBatchId || 'all'}_${Date.now()}.sql`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleExportExcel(targetBatchId?: string) {
    if (targetBatchId) {
      setExportingBatchExcelId(targetBatchId);
    } else {
      setExportingExcel(true);
    }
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

  const rows = tab === 'tka_pekerja' ? pekerja : tamu;
  const batchMap = new Map(batches.map((b) => [b.id, b.batch_name]));

  const getCompanyName = (batchIdStr: string) => {
    const name = batchMap.get(batchIdStr);
    if (!name) return '-';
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
            Kelola data Tenaga Kerja Asing berbasis Batch / Per-File Laporan atau perorangan lintas perusahaan.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setBackupModalOpen(true)}
            className="rounded-xl border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-50 font-semibold px-4 py-2.5 h-11 shadow-sm text-xs"
          >
            <Database className="mr-2 h-4 w-4 text-[#7A0C0C]" />
            Backup & Restore
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              setSqlBatchId('');
              setSqlDrawerOpen(true);
            }}
            className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 font-semibold px-5 py-2.5 h-11 shadow-sm"
          >
            <Database className="mr-2 h-4 w-4" />
            Ekspor SQL Global
          </Button>
          
          <Button
            onClick={() => handleExportExcel()}
            disabled={exportingExcel}
            className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold px-5 py-2.5 h-11 shadow-sm"
          >
            <Download className="mr-2 h-4 w-4" />
            {exportingExcel ? 'Exporting...' : 'Ekspor Excel Global'}
          </Button>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm space-y-6">
        {/* Toggle View Mode & Search Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-2">
              <button
                onClick={() => { setViewMode('batch'); setExpandedId(null); setEditingRow(null); }}
                className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm flex items-center gap-2 ${
                  viewMode === 'batch'
                    ? 'bg-[#7A0C0C] text-white'
                    : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Layers className="h-4 w-4" />
                Per File Laporan (Batch) ({batches.length})
              </button>
              <button
                onClick={() => { setViewMode('rows'); setExpandedId(null); setEditingRow(null); }}
                className={`rounded-xl px-5 py-2.5 text-xs font-bold transition shadow-sm flex items-center gap-2 ${
                  viewMode === 'rows'
                    ? 'bg-[#7A0C0C] text-white'
                    : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Users className="h-4 w-4" />
                Semua Perorangan ({pekerja.length + tamu.length})
              </button>
            </div>

            {viewMode === 'batch' && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-50 border border-[#E5E2DC] px-3.5 py-2 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideSuperseded}
                  onChange={(e) => setHideSuperseded(e.target.checked)}
                  className="rounded border-slate-300 text-[#7A0C0C] focus:ring-[#7A0C0C]"
                />
                Sembunyikan Revisi Lama
              </label>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {viewMode === 'rows' && (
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
            )}
            <div className="relative w-64">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <Input
                className="h-10 pl-10 rounded-xl border-[#E5E2DC] text-xs focus:border-[#7A0C0C]"
                placeholder="Cari lintas batch (nama, paspor)..."
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  if (e.target.value.trim() !== '' && viewMode === 'batch') {
                    setViewMode('rows');
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* VIEW MODE: PER FILE LAPORAN (BATCH) */}
        {viewMode === 'batch' ? (
          <div className="space-y-4">
            {filteredBatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E5E2DC] p-16 text-center text-slate-400">
                <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-700">Belum ada file laporan (batch) yang diunggah.</p>
                <p className="text-xs text-slate-500 mt-1">Silakan kunjungi menu Upload PDF untuk menambahkan laporan TKA baru.</p>
              </div>
            ) : (
              filteredBatches.map((batch) => {
                const companyName = getCompanyName(batch.id);
                const period = getBatchPeriod(batch.id);
                const pCount = pekerja.filter((p) => p.batch_id === batch.id).length;
                const tCount = tamu.filter((t) => t.batch_id === batch.id).length;
                return (
                  <div
                    key={batch.id}
                    className={`rounded-2xl border p-6 shadow-sm transition space-y-4 ${batch.is_superseded ? 'border-slate-300 bg-slate-100/60 opacity-80' : 'border-[#E5E2DC] bg-[#F6F4EF]/20 hover:border-[#7A0C0C]/50'}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`rounded-xl p-3 ${batch.is_superseded ? 'bg-slate-200 text-slate-500' : 'bg-[#7A0C0C]/10 text-[#7A0C0C]'}`}>
                          <FileText className="h-6 w-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-3">
                            <h3 className="text-base font-bold text-slate-900 tracking-tight">{companyName}</h3>
                            {batch.is_superseded && (
                              <span className="rounded-lg bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase tracking-wide">
                                Revisi Lama
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#7A0C0C] mt-0.5">Periode: {period}</p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                            <span className="font-mono bg-white border border-[#E5E2DC] px-2.5 py-0.5 rounded-lg">
                              📄 {batch.pdf_file_path || 'laporan.pdf'}
                            </span>
                            <span>•</span>
                            <span>Diunggah: {new Date(batch.created_at || Date.now()).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</span>
                          </div>
                        </div>
                      </div>

                      {/* Summary badges */}
                      <div className="flex items-center gap-2">
                        <span className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-700 shadow-sm">
                          {pCount} Organik (TKA)
                        </span>
                        <span className="rounded-xl bg-purple-50 border border-purple-200 px-3 py-1.5 text-xs font-bold text-purple-700 shadow-sm">
                          {tCount} Visitor (Tamu Asing)
                        </span>
                      </div>
                    </div>

                    {/* Action buttons per batch */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E2DC]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSqlBatchId(batch.id);
                            setSqlDrawerOpen(true);
                          }}
                          className="rounded-xl border-[#7A0C0C] text-[#7A0C0C] hover:bg-red-50 text-xs font-semibold h-9 px-4"
                        >
                          <Database className="mr-1.5 h-3.5 w-3.5" /> Ekspor SQL
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleExportExcel(batch.id)}
                          disabled={exportingBatchExcelId === batch.id}
                          className="rounded-xl border-[#E5E2DC] bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold h-9 px-4"
                        >
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                          {exportingBatchExcelId === batch.id ? 'Mengunduh...' : 'Ekspor Excel'}
                        </Button>

                        <Button
                          size="sm"
                          onClick={() => {
                            setBatchId(batch.id);
                            setViewMode('rows');
                          }}
                          className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-9 px-4"
                        >
                          <Users className="mr-1.5 h-3.5 w-3.5" /> Kelola Data Perorangan
                        </Button>
                      </div>

                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteBatch(batch.id, batch.batch_name)}
                        className="rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold h-9 px-3"
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Hapus Batch
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* VIEW MODE: SEMUA PERORANGAN */
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex gap-2">
                <button
                  onClick={() => { setTab('tka_pekerja'); setExpandedId(null); setEditingRow(null); }}
                  className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${
                    tab === 'tka_pekerja'
                      ? 'bg-[#7A0C0C] text-white'
                      : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  TKA Pekerja ({pekerja.length})
                </button>
                <button
                  onClick={() => { setTab('tka_tamu_asing'); setExpandedId(null); setEditingRow(null); }}
                  className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${
                    tab === 'tka_tamu_asing'
                      ? 'bg-[#7A0C0C] text-white'
                      : 'bg-[#F6F4EF] border border-[#E5E2DC] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Tamu Asing ({tamu.length})
                </button>
              </div>

              {batchId && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl text-xs text-[#7A0C0C] font-semibold">
                  <span>Filter Batch Aktif: {getBatchPeriod(batchId)}</span>
                  <button onClick={() => setBatchId('')} className="ml-1 hover:text-red-900 font-bold">×</button>
                </div>
              )}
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
                        Belum ada data yang cocok dengan pencarian / filter.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => {
                      const isExpanded = expandedId === row.id;
                      const isEditing = editingRow && editingRow.id === row.id;

                      return (
                        <React.Fragment key={row.id || idx}>
                          <tr 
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
                                  onClick={() => row.id && handleDeleteRecord(row.id)}
                                  className="rounded-lg h-8 px-3 bg-red-600 hover:bg-red-700 text-white"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>

                          {/* Inline Expandable Detail / Edit Drawer Panel */}
                          {isExpanded && (
                            <tr className="bg-[#F6F4EF]/60 border-b border-[#E5E2DC]">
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
                        </React.Fragment>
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
        )}
      </div>

      {/* UNIFIED SQL DRAWER / MODAL */}
      {sqlDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#7A0C0C]/10 p-2 text-[#7A0C0C]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    Ekspor Script SQL Database {sqlBatchId ? `(Batch: ${getBatchPeriod(sqlBatchId)})` : '(Global)'}
                  </h3>
                  <p className="text-xs text-slate-500">Pratinjau dan unduh script SQL migrasi untuk database sistem</p>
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
                SQL Organik (TKA Pekerja)
              </button>
              <button
                onClick={() => setSqlTab('tka_tamu_asing')}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition shadow-sm ${
                  sqlTab === 'tka_tamu_asing'
                    ? 'bg-[#7A0C0C] text-white'
                    : 'bg-white border border-[#E5E2DC] text-slate-700 hover:bg-slate-50'
                }`}
              >
                SQL Visitor (Tamu Asing)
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
              <Button
                variant="outline"
                onClick={() => {
                  setSqlDrawerOpen(false);
                }}
                className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-100 text-xs font-bold h-10 px-4"
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* BACKUP & RESTORE MODAL */}
      {backupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#7A0C0C]/10 p-2 text-[#7A0C0C]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">Backup & Restore Snapshot</h3>
                  <p className="text-xs text-slate-500">Unduh cadangan database JSON atau pulihkan data dari cadangan</p>
                </div>
              </div>
              <button onClick={() => { setBackupModalOpen(false); setRestoreResult(null); setRestoreFile(null); }} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200 transition">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Backup Section */}
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F6F4EF]/30 p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900">1. Unduh Cadangan (Backup)</h4>
                <p className="text-xs text-slate-600">Simpan seluruh data batch laporan, data TKA organik, dan tamu asing ke dalam satu file terstruktur JSON.</p>
                <Button
                  onClick={async () => {
                    try {
                      const res = await fetch('/api/records/list');
                      const data = await res.json();
                      const snapshot = {
                        version: '1.0',
                        exported_at: new Date().toISOString(),
                        batches: data.batches || [],
                        tka_pekerja: data.tka_pekerja || [],
                        tka_tamu_asing: data.tka_tamu_asing || [],
                      };
                      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `tka-extractor-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch {
                      alert('Gagal menghasilkan file backup');
                    }
                  }}
                  className="rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white text-xs font-semibold h-10 px-5"
                >
                  <Download className="mr-2 h-4 w-4" /> Unduh File Backup JSON
                </Button>
              </div>

              {/* Restore Section */}
              <div className="rounded-2xl border border-[#E5E2DC] bg-slate-50 p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900">2. Pemulihan Data (Restore)</h4>
                <p className="text-xs text-slate-600">Pilih file JSON hasil backup sebelumnya untuk memulihkan data ke sistem.</p>
                
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setRestoreFile(f);
                    setRestoreResult(null);
                  }}
                  className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#7A0C0C] file:text-white hover:file:bg-[#5E0909] cursor-pointer"
                />

                {restoreFile && (
                  <Button
                    disabled={restoring}
                    onClick={async () => {
                      if (!restoreFile) return;
                      setRestoring(true);
                      setRestoreResult(null);
                      try {
                        const text = await restoreFile.text();
                        const parsed = JSON.parse(text);
                        if (!parsed.batches || !Array.isArray(parsed.tka_pekerja) || !Array.isArray(parsed.tka_tamu_asing)) {
                          throw new Error('Format file JSON backup tidak valid.');
                        }
                        const res = await fetch('/api/records/restore', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(parsed),
                        });
                        const json = await res.json();
                        if (!res.ok) throw new Error(json.error || 'Gagal restore');
                        setRestoreResult(`Berhasil memulihkan ${json.batchesCount} batch, ${json.pekerjaCount} TKA pekerja, dan ${json.tamuCount} tamu asing.`);
                        await loadData();
                      } catch (err) {
                        setRestoreResult(err instanceof Error ? err.message : 'Gagal memproses file restore');
                      } finally {
                        setRestoring(false);
                      }
                    }}
                    className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-10 px-5 w-full"
                  >
                    {restoring ? 'Memulihkan Data...' : 'Mulai Restore Data'}
                  </Button>
                )}

                {restoreResult && (
                  <div className={`p-3 rounded-xl text-xs font-semibold ${restoreResult.includes('Berhasil') ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                    {restoreResult}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <Button
                variant="outline"
                onClick={() => { setBackupModalOpen(false); setRestoreResult(null); setRestoreFile(null); }}
                className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-100 text-xs font-bold h-10 px-5"
              >
                Tutup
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
