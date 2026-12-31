'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileUp, Loader2, CheckCircle2, AlertCircle, Database, Download, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VerifyModal } from './components/VerifyModal';
import { ProcessingModal } from './components/ProcessingModal';
import { CustomSelect } from '@/components/ui/CustomSelect';
import type { ExtractionResponse, Company } from '@/lib/types';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const YEARS = ['2024', '2025', '2026', '2027'];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [company, setCompany] = useState('');
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()]);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [extracted, setExtracted] = useState<ExtractionResponse | null>(null);
  const [savedBatchId, setSavedBatchId] = useState<string | null>(null);
  const [savedSummary, setSavedSummary] = useState<{ pekerjaCount: number; tamuCount: number } | null>(null);
  
  const [sqlDrawerOpen, setSqlDrawerOpen] = useState(false);
  const [sqlTab, setSqlTab] = useState<'tka_pekerja' | 'tka_tamu_asing'>('tka_pekerja');
  const [sqlContent, setSqlContent] = useState('');
  const [exportingSql, setExportingSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [workerStatus, setWorkerStatus] = useState<'checking' | 'ok' | 'offline'>('checking');
  const [existingBatches, setExistingBatches] = useState<any[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const loadCompanies = async () => {
    try {
      const res = await fetch('/api/companies', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar perusahaan');
      
      // Handle response as array (direct)
      if (Array.isArray(data)) {
        setCompanies(data);
        if (data.length > 0 && !company) setCompany(data[0].nama);
      } else if (data.companies && Array.isArray(data.companies)) {
        // Fallback for wrapped objects
        setCompanies(data.companies);
        if (data.companies.length > 0 && !company) setCompany(data.companies[0].nama);
      }
    } catch (err: any) {
      console.error('loadCompanies error:', err);
      setError(`Database Error: ${err.message}`);
    }
  };

  useEffect(() => {
    async function checkWorkerAndBatches() {
      try {
        const workerUrl = await (await fetch('/api/worker-url')).text();
        const res = await fetch(`${workerUrl}/health`).catch(() => null);
        setWorkerStatus(res && res.ok ? 'ok' : 'offline');
      } catch { setWorkerStatus('offline'); }

      try {
        const res = await fetch('/api/records/list');
        const json = await res.json();
        if (json?.batches) setExistingBatches(json.batches);
      } catch {}
      
      await loadCompanies();
    }
    checkWorkerAndBatches();
  }, []);

  useEffect(() => {
    const currentBatchName = `${company} ${month} ${year}`;
    const found = existingBatches.some(b => (b.batch_name || '').toLowerCase() === currentBatchName.toLowerCase());
    setDuplicateWarning(found ? `Catatan: Laporan untuk ${company} periode ${month} ${year} sudah pernah diunggah sebelumnya.` : null);
  }, [company, month, year, existingBatches]);

  const handleAddCompany = async (nama: string) => {
    try {
      const res = await fetch('/api/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambah perusahaan');
      }
      await loadCompanies();
    } catch (err: any) {
      console.error('handleAddCompany error:', err);
      setError(err.message || 'Gagal menambah perusahaan');
    }
  };

  const handleRemoveCompany = async (nama: string) => {
    const target = companies.find(c => c.nama === nama);
    if (!target) return;
    try {
      const res = await fetch(`/api/companies/${target.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus perusahaan');
      }
      await loadCompanies();
    } catch (err: any) {
      console.error('handleRemoveCompany error:', err);
      setError(err.message || 'Gagal menghapus perusahaan');
    }
  };

  async function handleExtract() {
    if (!file) return;
    setLoading(true); setProgress(0); setError(''); setSavedSummary(null); setSavedBatchId(null);
    try {
      const progressInterval = setInterval(() => setProgress((p) => Math.min(p + 10, 90)), 500);
      const formData = new FormData();
      formData.append('file', file);

      const workerUrlRes = await fetch('/api/worker-url');
      const workerUrl = await workerUrlRes.text() || process.env.NEXT_PUBLIC_PYTHON_WORKER_URL || 'http://127.0.0.1:8000';
      
      const res = await fetch(`${workerUrl}/extract`, { 
        method: 'POST', 
        body: formData,
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_WORKER_API_KEY || ''}`
        }
      });
      
      clearInterval(progressInterval); setProgress(100);
      
      const text = await res.text();
      if (!res.ok) {
        throw new Error(text || `Extraction failed with status ${res.status}`);
      }

      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        throw new Error('Failed to parse extraction response as JSON');
      }

      // extraction handled without overriding company state
      setExtracted(json as ExtractionResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan');
      setProgress(0);
    } finally { setLoading(false); }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Ekstraktor TKA</h1>
        <p className="mt-1 text-sm text-slate-600">Upload PDF/Excel untuk ekstraksi otomatis 10 kolom.</p>
      </div>

      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">Unggah Laporan</h2>
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${workerStatus === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            <span className="text-[10px] font-bold uppercase text-slate-500">{workerStatus === 'ok' ? 'Worker Online' : 'Worker Offline'}</span>
          </div>
        </div>

        {duplicateWarning && <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium">{duplicateWarning}</div>}
        
        <div className="grid gap-6 md:grid-cols-3 mb-6">
          <div>
            <label className="mb-2 block text-[10px] font-bold uppercase text-slate-400">Perusahaan</label>
            <CustomSelect
              value={company}
              onChange={setCompany}
              options={companies.map(c => c.nama)}
              placeholder="Pilih perusahaan..."
              allowAddRemove={true}
              onAddOption={handleAddCompany}
              onRemoveOption={handleRemoveCompany}
            />
          </div>
          <div>
            <label className="mb-2 block text-[10px] font-bold uppercase text-slate-400">Bulan</label>
            <CustomSelect value={month} onChange={setMonth} options={MONTHS} />
          </div>
          <div>
            <label className="mb-2 block text-[10px] font-bold uppercase text-slate-400">Tahun</label>
            <CustomSelect value={year} onChange={setYear} options={YEARS} />
          </div>
        </div>

        <div className="mb-6">
          <input type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="sr-only" id="file-input" />
          <label htmlFor="file-input" className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E5E2DC] bg-[#F6F4EF]/30 py-10 transition hover:border-[#7A0C0C] hover:bg-white">
            <FileUp className="h-10 w-10 text-slate-300 mb-2" />
            <p className="text-sm font-bold text-slate-900">{file ? file.name : 'Pilih File'}</p>
            <p className="text-[10px] text-slate-400 mt-1">PDF / EXCEL / CSV MAX 50MB</p>
          </label>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-bold">{error}</div>}

        {savedSummary && (
          <div className="mb-6 p-5 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center justify-between">
            <div>
               <p className="text-sm font-bold text-emerald-900">Simpan Berhasil!</p>
               <p className="text-xs text-emerald-700">{savedSummary.pekerjaCount} Organik, {savedSummary.tamuCount} Visitor.</p>
            </div>
            <Button asChild size="sm" className="bg-emerald-600 text-white rounded-lg h-9 px-4 font-bold">
               <Link href="/admin/records">Buka Data</Link>
            </Button>
          </div>
        )}

        <Button onClick={handleExtract} disabled={!file || loading} className="w-full h-12 bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-bold rounded-xl shadow-lg transition-all active:scale-[0.98]">
          {loading ? 'Mengekstrak...' : 'Unggah & Ekstrak'}
        </Button>
      </div>

      <ProcessingModal open={loading} progress={progress} fileName={file?.name || ''} />

      <VerifyModal
        key={extracted?.filename || 'empty'}
        open={Boolean(extracted)}
        initialBatchName={`${company} ${month} ${year}`}
        data={extracted}
        file={file}
        onClose={() => setExtracted(null)}
        onSaved={(summary, batchId) => {
          setExtracted(null);
          setSavedSummary(summary);
          setSavedBatchId(batchId || null);
          setFile(null);
        }}
      />
    </div>
  );
}
