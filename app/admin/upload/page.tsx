'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileUp, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VerifyModal } from './components/VerifyModal';
import { ProcessingModal } from './components/ProcessingModal';
import { CustomSelect } from '@/components/ui/CustomSelect';
import type { ExtractionResponse } from '@/lib/types';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DEFAULT_COMPANIES = ['PT Freeport Indonesia', 'PT Smelting', 'PT Chiyoda', 'PT Linde Indonesia', 'PT Xinyi Glass Indonesia', 'PT Hailiang Nova Material'];
const YEARS = ['2024', '2025', '2026', '2027'];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [companies, setCompanies] = useState<string[]>(DEFAULT_COMPANIES);
  const [company, setCompany] = useState('PT Freeport Indonesia');
  const [month, setMonth] = useState(MONTHS[new Date().getMonth()]);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [extracted, setExtracted] = useState<ExtractionResponse | null>(null);
  const [savedSummary, setSavedSummary] = useState<{ pekerjaCount: number; tamuCount: number } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('tka_companies_list');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCompanies(parsed);
        }
      }
    } catch {}
  }, []);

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
      setExtracted(json as ExtractionResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat ekstraksi');
      setProgress(0);
    } finally {
      setLoading(false);
    }
  }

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
        <h2 className="text-lg font-bold text-slate-900 mb-6">Unggah Laporan Baru</h2>
        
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
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">File PDF Laporan</label>
          <div className="relative">
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="sr-only"
              id="pdf-input"
            />
            <label
              htmlFor="pdf-input"
              className="flex cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-[#E5E2DC] bg-[#F6F4EF]/50 px-6 py-10 text-center transition hover:border-[#7A0C0C] hover:bg-white"
            >
              <div>
                <FileUp className="mx-auto h-10 w-10 text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-900">
                  {file ? file.name : 'Pilih file PDF atau drag & drop di sini'}
                </p>
                <p className="text-xs text-slate-500 mt-1">Format PDF resmi laporan TKA KEK Gresik (Maksimal 50MB)</p>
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
          <div className="mb-6 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-green-700">
                Berhasil disimpan: {savedSummary.pekerjaCount} TKA Pekerja & {savedSummary.tamuCount} Tamu Asing.
              </span>
            </div>
            <Button asChild size="sm" className="bg-[#7A0C0C] hover:bg-[#5E0909] text-white rounded-lg">
              <Link href="/admin/records">Lihat di Data TKA</Link>
            </Button>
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

      {/* Riwayat Laporan Section */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Riwayat Laporan</h2>
            <p className="text-xs text-slate-500 mt-0.5">Daftar dokumen laporan TKA yang pernah diunggah</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] text-slate-500 font-semibold uppercase tracking-wider">
              <tr>
                <th className="pb-3 pl-2">Perusahaan</th>
                <th className="pb-3">Periode</th>
                <th className="pb-3">Nama File</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right pr-2">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-400">
                  Riwayat batch akan muncul setelah Anda mengunggah laporan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ProcessingModal open={loading} progress={progress} fileName={file?.name || ''} />

      <VerifyModal
        key={extracted?.filename || 'empty'}
        open={Boolean(extracted)}
        initialBatchName={batchName}
        data={extracted}
        file={file}
        onClose={() => setExtracted(null)}
        onSaved={(summary) => {
          setExtracted(null);
          setSavedSummary(summary);
          setFile(null); // ponytail: auto-reset dropzone
        }}
      />
    </div>
  );
}
