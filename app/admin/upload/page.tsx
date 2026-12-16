'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileUp, Loader2, CheckCircle2, AlertCircle, Database, Download, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VerifyModal } from './components/VerifyModal';
import { ProcessingModal } from './components/ProcessingModal';
import { CustomSelect } from '@/components/ui/CustomSelect';
import type { ExtractionResponse } from '@/lib/types';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DEFAULT_COMPANIES = ['PT Maju Bersama', 'PT Global Industri', 'PT Sentosa Mandiri', 'PT Sejahtera Abadi'];
const YEARS = ['2024', '2025', '2026', '2027'];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [companies, setCompanies] = useState<string[]>(DEFAULT_COMPANIES);
  const [company, setCompany] = useState('PT Maju Bersama');
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()]);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [extracted, setExtracted] = useState<ExtractionResponse | null>(null);
  const [savedBatchId, setSavedBatchId] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<{ pekerjaCount: number; tamuCount: number } | null>(null);
  
  // SQL Drawer state for direct export after save
  const [sqlDrawerOpen, setSqlDrawerOpen] = useState(false);
  const [sqlTab, setSqlTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [sqlContent, setSqlContent] = useState('');
  const [exportingSql, setExportingSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Worker status and existing batches check
  const [workerStatus, setWorkerStatus] = useState<'checking' | 'ok' | 'offline'>('checking');
  const [existingBatches, setExistingBatches] = useState<any[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    async function checkWorkerAndBatches() {
      try {
        const workerUrl = process.env.NEXT_PUBLIC_PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(`${workerUrl}/health`, { signal: controller.signal }).catch(() => null);
        clearTimeout(timeoutId);
        if (res && res.ok) {
          setWorkerStatus('ok');
        } else {
          setWorkerStatus('offline');
        }
      } catch {
        setWorkerStatus('offline');
      }

      try {
        const res = await fetch('/api/records/list');
        const json = await res.json();
        if (json && json.batches) {
          setExistingBatches(json.batches);
        }
      } catch {}
    }
    checkWorkerAndBatches();
  }, []);

  useEffect(() => {
    const currentBatchName = `${company} ${month} ${year}`;
    const found = existingBatches.some(b => (b.batch_name || '').toLowerCase() === currentBatchName.toLowerCase());
    if (found) {
      setDuplicateWarning(`Catatan: Laporan untuk ${company} periode ${month} ${year} sudah pernah diunggah sebelumnya.`);
    } else {
      setDuplicateWarning(null);
    }
  }, [company, month, year, existingBatches]);

  const handleAddCompany = (newComp: string) => {
    if (!companies.includes(newComp)) {
      const updated = [...companies, newComp];
      setCompanies(updated);
      try {
        localStorage.setItem('tka_companies_list', JSON.stringify(updated));
      } catch {}
    }
  };

  const handleRemoveCompany = (target: string) => {
    const updated = companies.filter((c) => c !== target);
    setCompanies(updated);
    try {
      localStorage.setItem('tka_companies_list', JSON.stringify(updated));
    } catch {}
    if (company === target && updated.length > 0) {
      setCompany(updated[0]);
    }
  };

  const batchName = `${company} ${month} ${year}`;

  async function handleExtract() {
    if (!file) return;
    setLoading(true);
    setProgress(0);
    setError('');
    setSavedSummary(null);
    setSavedBatchId(null);

    try {
      const progressInterval = setInterval(() => {
        setProgress((p) => Math.min(p + Math.random() * 30, 90));
      }, 300);

      const formData = new FormData();
      formData.append('file', file);

      const workerUrl = process.env.NEXT_PUBLIC_PYTHON_WORKER_URL;
      const workerKey = process.env.NEXT_PUBLIC_WORKER_API_KEY;
      const useDirect = workerUrl && (workerUrl.startsWith('http') || workerUrl.includes('huggingface.co'));
      
      const headers: Record<string, string> = {};
      if (useDirect && workerKey) {
        headers['Authorization'] = `Bearer ${workerKey}`;
      }

      const res = await fetch(useDirect ? `${workerUrl}/extract-to-sql` : '/api/extraction/process', {
        method: 'POST',
        headers,
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengekstrak PDF');
      
      // Auto-fill company from Excel detection if available
      if (json.batch_name && json.sheet_previews) {
        const parts = json.batch_name.split(' ');
        const detectedComp = parts.filter((p: string) => !MONTHS.includes(p) && !YEARS.includes(p) && p !== 'PT').join(' ');
        const finalComp = (parts[0] === 'PT' ? 'PT ' : '') + detectedComp;
        
        if (finalComp.length > 5) {
          setCompany(finalComp);
          if (!companies.includes(finalComp)) {
             setCompanies(prev => [...prev, finalComp]);
          }
        }
        
        // Try to detect month/year from batch_name
        for (const m of MONTHS) {
          if (json.batch_name.includes(m)) setMonth(m);
        }
        for (const y of YEARS) {
          if (json.batch_name.includes(y)) setYear(y);
        }
      }

      setExtracted(json as ExtractionResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat ekstraksi');
      setProgress(0);
    } finally {
      setLoading(false);
    }
  }

  async function fetchSqlForBatch(targetTable: string, batchIdStr: string) {
    setExportingSql(true);
    try {
      const sp = new URLSearchParams();
      sp.set('batchId', batchIdStr);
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
    if (sqlDrawerOpen && savedBatchId) {
      fetchSqlForBatch(sqlTab, savedBatchId);
    }
  }, [sqlDrawerOpen, sqlTab, savedBatchId]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Ekstraktor Laporan TKA</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload dokumen PDF laporan TKA, ekstrak teks tabel secara otomatis (OCR), dan verifikasi data sebelum masuk database.
        </p>
      </div>

      {/* Upload Card */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h2 className="text-lg font-bold text-slate-900">Unggah Laporan Baru</h2>
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${workerStatus === 'ok' ? 'bg-emerald-500 animate-pulse' : workerStatus === 'offline' ? 'bg-rose-500' : 'bg-amber-400'}`} />
            <span className="text-xs font-semibold text-slate-600">
              {workerStatus === 'ok' ? 'Worker OCR: Siap' : workerStatus === 'offline' ? 'Worker OCR: Offline (Pastikan uvicorn port 8000 aktif)' : 'Mengecek Worker...'}
            </span>
          </div>
        </div>

        {duplicateWarning && (
          <div className="mb-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
            <AlertCircle className="h-5 w-5 flex-shrink-0 text-amber-600 mt-0.5" />
            <div>
              <span className="font-bold">Peringatan Duplikasi:</span> {duplicateWarning} Sistem tetap mengizinkan unggahan untuk memperbarui atau menambah data.
            </div>
          </div>
        )}
        
        <div className="grid gap-6 md:grid-cols-3 mb-6">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Perusahaan</label>
            <CustomSelect
              value={company}
              onChange={setCompany}
              options={companies}
              placeholder="Pilih atau ketik perusahaan..."
              allowAddRemove={true}
              onAddOption={handleAddCompany}
              onRemoveOption={handleRemoveCompany}
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Bulan</label>
            <CustomSelect
              value={month}
              onChange={setMonth}
              options={MONTHS}
              placeholder="Pilih bulan..."
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Tahun</label>
            <CustomSelect
              value={year}
              onChange={setYear}
              options={YEARS}
              placeholder="Pilih tahun..."
            />
          </div>
        </div>

        {/* File Dropzone */}
        <div className="mb-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">File Laporan (PDF/Excel/CSV)</label>
          <div className="relative">
            <input
              type="file"
              accept=".pdf,.xlsx,.xls,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="sr-only"
              id="file-input"
            />
            <label
              htmlFor="file-input"
              className="flex cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-[#E5E2DC] bg-[#F6F4EF]/50 px-6 py-10 text-center transition hover:border-[#7A0C0C] hover:bg-white"
            >
              <div>
                <FileUp className="mx-auto h-10 w-10 text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-900">
                  {file ? file.name : 'Pilih file PDF/Excel/CSV atau drag & drop di sini'}
                </p>
                <p className="text-xs text-slate-500 mt-1">Format PDF, XLSX, XLS, atau CSV (Maksimal 50MB)</p>
              </div>
            </label>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div>{error}</div>
          </div>
        )}

        {savedSummary && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-green-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-green-900">Batch Laporan Berhasil Disimpan!</p>
                <p className="text-xs text-green-700 mt-0.5">
                  Berisi {savedSummary.pekerjaCount} TKA Pekerja & {savedSummary.tamuCount} Tamu Asing.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {savedBatchId && (
                <Button
                  onClick={() => setSqlDrawerOpen(true)}
                  size="sm"
                  className="bg-[#7A0C0C] hover:bg-[#5E0909] text-white rounded-xl font-semibold shadow-sm h-10 px-4"
                >
                  <Database className="mr-2 h-4 w-4" /> Ekspor SQL Batch Ini
                </Button>
              )}
              <Button asChild size="sm" variant="outline" className="border-green-300 text-green-800 bg-white hover:bg-green-100 rounded-xl font-semibold h-10 px-4">
                <Link href={`/admin/records${savedBatchId ? `?batchId=${savedBatchId}` : ''}`}>
                  <Users className="mr-2 h-4 w-4" /> Lihat di Data TKA
                </Link>
              </Button>
            </div>
          </div>
        )}

        <Button
          onClick={handleExtract}
          disabled={!file || loading}
          className="w-full h-12 bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold rounded-xl shadow-sm transition"
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {loading ? 'Memproses Ekstraksi Laporan...' : 'Unggah & Ekstrak'}
        </Button>
      </div>

      <ProcessingModal open={loading} progress={progress} fileName={file?.name || ''} />

      <VerifyModal
        key={extracted?.filename || 'empty'}
        open={Boolean(extracted)}
        initialBatchName={batchName}
        data={extracted}
        file={file}
        onClose={() => setExtracted(null)}
        onSaved={(summary, batchId) => {
          setExtracted(null);
          setSavedSummary(summary);
          setSavedBatchId(batchId || null);
          setFile(null); // ponytail: auto-reset dropzone
        }}
      />

      {/* SQL EXPORT DRAWER FOR SAVED BATCH */}
      {sqlDrawerOpen && savedBatchId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex flex-col max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#7A0C0C]/10 p-2 text-[#7A0C0C]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">Ekspor SQL Batch Baru</h3>
                  <p className="text-xs text-slate-500">Salin atau unduh script SQL untuk batch yang baru saja diverifikasi</p>
                </div>
              </div>
              <button onClick={() => setSqlDrawerOpen(false)} className="rounded-xl p-2 text-slate-400 hover:bg-slate-200 transition">
                ✕
              </button>
            </div>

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
                  {sqlContent || '-- Tidak ada data SQL'}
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
                {copiedSql ? 'Disalin ke Clipboard!' : 'Salin SQL'}
              </Button>
              <Button
                onClick={() => {
                  if (!sqlContent) return;
                  const blob = new Blob([sqlContent], { type: 'text/plain' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `kek_gresik_${sqlTab}_batch_${Date.now()}.sql`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                }}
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
