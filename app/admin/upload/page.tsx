'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileUp, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VerifyModal } from './components/VerifyModal';
import { ProcessingModal } from './components/ProcessingModal';
import type { ExtractionResponse } from '@/lib/types';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const COMPANIES = ['PTFI', 'PT Freeport Indonesia'];
const YEARS = ['2024', '2025', '2026', '2027'];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [company, setCompany] = useState('PTFI');
  const [month, setMonth] = useState(MONTHS[8]); // September
  const [year, setYear] = useState('2026');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [extracted, setExtracted] = useState<ExtractionResponse | null>(null);
  const [savedSummary, setSavedSummary] = useState<{ pekerjaCount: number; tamuCount: number } | null>(null);

  const batchName = `${company} ${month} ${year}`;

  async function handleExtract() {
    if (!file) return;
    setLoading(true);
    setProgress(0);
    setError('');
    setSavedSummary(null);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((p) => Math.min(p + Math.random() * 30, 90));
      }, 300);

      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/extraction/process', {
        method: 'POST',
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
        <h1 className="text-3xl font-bold text-slate-900">Unggah Laporan Baru</h1>
        <p className="mt-2 text-slate-600">
          Upload file PDF laporan TKA, ekstraksi data otomatis, dan verifikasi sebelum disimpan.
        </p>
      </div>

      {/* Form Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        {/* Row 1: Perusahaan, Bulan, Tahun */}
        <div className="grid gap-4 md:grid-cols-3 mb-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Perusahaan</label>
            <select
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-500/20"
            >
              {COMPANIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Bulan</label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-500/20"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Tahun</label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-500/20"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* File Input */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-700 mb-2">File PDF</label>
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
              className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-red-600 hover:bg-red-50"
            >
              <div>
                <FileUp className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                <p className="text-sm font-medium text-slate-900">
                  {file ? file.name : 'Pilih file PDF atau drag & drop'}
                </p>
                <p className="text-xs text-slate-500 mt-1">Maksimal 50MB</p>
              </div>
            </label>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div>{error}</div>
          </div>
        )}

        {/* Success Message */}
        {savedSummary && (
          <div className="mb-6 flex items-center justify-between rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="text-sm text-green-700">
                Tersimpan: {savedSummary.pekerjaCount} TKA Pekerja & {savedSummary.tamuCount} Tamu Asing.
              </span>
            </div>
            <Button asChild size="sm" variant="outline" className="text-green-700 border-green-300">
              <Link href="/admin/records">Lihat Data</Link>
            </Button>
          </div>
        )}

        {/* Submit Button */}
        <Button
          onClick={handleExtract}
          disabled={!file || loading}
          className="w-full h-11 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg"
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {loading ? 'Memproses Ekstraksi...' : 'Unggah & Ekstrak'}
        </Button>
      </div>

      {/* Processing Modal */}
      <ProcessingModal open={loading} progress={progress} fileName={file?.name || ''} />

      {/* Verification Modal */}
      <VerifyModal
        key={extracted?.filename || 'empty'}
        open={Boolean(extracted)}
        initialBatchName={batchName}
        data={extracted}
        onClose={() => setExtracted(null)}
        onSaved={(summary) => {
          setExtracted(null);
          setSavedSummary(summary);
        }}
      />
    </div>
  );
}
