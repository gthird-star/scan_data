import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { isSupabaseConfigured, listRecords } from '@/lib/db';
import { FileUp, Eye, Trash2, Filter } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabaseOn = isSupabaseConfigured();
  let summary = {
    storageMode: supabaseOn ? 'supabase' : 'local-json',
    batches: [] as any[],
    pekerja: 0,
    tamu: 0,
    error: '',
  };
  try {
    const data = await listRecords();
    summary = {
      storageMode: data.storageMode,
      batches: data.batches || [],
      pekerja: data.tka_pekerja.length,
      tamu: data.tka_tamu_asing.length,
      error: '',
    };
  } catch (err) {
    summary.error = err instanceof Error ? err.message.slice(0, 160) : 'Koneksi database gagal';
  }

  return (
    <div className="space-y-8">
      {/* Welcome Header & Upload Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Selamat datang, Admin</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan operasional ekstraksi laporan TKA KEK Gresik
          </p>
        </div>
        <Link
          href="/admin/upload"
          className="inline-flex items-center gap-2 rounded-xl bg-[#7A0C0C] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#5E0909] transition"
        >
          <FileUp className="h-4 w-4" />
          Unggah Laporan Baru
        </Link>
      </div>

      {summary.error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          Koneksi Supabase bermasalah: {summary.error}
        </div>
      )}

      {/* 3 Metric Cards matching reference image */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Total Batch */}
        <div className="flex items-center gap-5 rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#7A0C0C] text-white">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">TOTAL BATCH</p>
            <p className="mt-1 text-3xl font-extrabold text-slate-900">{summary.batches.length}</p>
            <p className="text-xs text-slate-500 mt-0.5">laporan diproses</p>
          </div>
        </div>

        {/* TKA Pekerja */}
        <div className="flex items-center gap-5 rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">TKA PEKERJA</p>
            <p className="mt-1 text-3xl font-extrabold text-slate-900">{summary.pekerja}</p>
            <p className="text-xs text-slate-500 mt-0.5">tenaga kerja terdata</p>
          </div>
        </div>

        {/* Tamu Asing */}
        <div className="flex items-center gap-5 rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EAB308] text-white">
            <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">TAMU ASING</p>
            <p className="mt-1 text-3xl font-extrabold text-slate-900">{summary.tamu}</p>
            <p className="text-xs text-slate-500 mt-0.5">kunjungan terdata</p>
          </div>
        </div>
      </div>

      {/* Riwayat Ekstraksi Terbaru Card */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Riwayat Ekstraksi Terbaru</h3>
            <p className="text-xs text-slate-500 mt-0.5">Batch data hasil ekstraksi terbaru dari dokumen PDF</p>
          </div>
          <div className="flex items-center gap-3">
            <button className="inline-flex items-center gap-2 rounded-xl border border-[#E5E2DC] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition">
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              Filter Perusahaan
            </button>
            <select className="rounded-xl border border-[#E5E2DC] bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-[#7A0C0C] focus:outline-none">
              <option>Semua Periode</option>
              <option>September 2026</option>
              <option>Agustus 2026</option>
              <option>Juli 2026</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] text-slate-500 font-semibold uppercase tracking-wider">
              <tr>
                <th className="pb-3 pl-2">Perusahaan</th>
                <th className="pb-3">Periode</th>
                <th className="pb-3">Tanggal Upload</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right pr-2">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {summary.batches.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada riwayat batch ekstraksi.
                  </td>
                </tr>
              ) : (
                summary.batches.map((batch: any) => {
                  const dateStr = batch.created_at
                    ? new Date(batch.created_at).toLocaleDateString('id-ID')
                    : '-';
                  return (
                    <tr key={batch.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-4 pl-2 font-semibold text-slate-900">
                        {batch.batch_name?.split(' ')[0] || '-'}
                      </td>
                      <td className="py-4 text-slate-700">
                        {batch.batch_name || '-'}
                      </td>
                      <td className="py-4 text-slate-600">{dateStr}</td>
                      <td className="py-4">
                        <span className="inline-flex items-center rounded-md bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800">
                          {batch.status === 'completed' ? 'Tersimpan' : batch.status}
                        </span>
                      </td>
                      <td className="py-4 text-right pr-2">
                        <div className="inline-flex items-center gap-3 justify-end">
                          <Link
                            href={`/admin/records?batchId=${batch.id}`}
                            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#7A0C0C] transition"
                          >
                            <Eye className="h-4 w-4" />
                            Review
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
