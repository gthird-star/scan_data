import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { isSupabaseConfigured, listRecords } from '@/lib/db';
import { FileUp, Eye, Trash2, Filter, AlertTriangle, Users, Building2, Calendar } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabaseOn = isSupabaseConfigured();
  let summary = {
    storageMode: supabaseOn ? 'supabase' : 'local-json',
    batches: [] as any[],
    pekerja: [] as any[],
    tamu: [] as any[],
    error: '',
  };
  try {
    const data = await listRecords();
    const activeBatches = (data.batches || []).filter((b: any) => !b.is_superseded);
    const activeBatchIds = new Set(activeBatches.map((b: any) => b.id));

    summary = {
      storageMode: data.storageMode,
      batches: activeBatches,
      pekerja: (data.tka_pekerja || []).filter((p: any) => !p.batch_id || activeBatchIds.has(p.batch_id)),
      tamu: (data.tka_tamu_asing || []).filter((t: any) => !t.batch_id || activeBatchIds.has(t.batch_id)),
      error: '',
    };
  } catch (err) {
    summary.error = err instanceof Error ? err.message.slice(0, 160) : 'Koneksi database gagal';
  }

  const uniqueCompanies = new Set([
    ...summary.batches.map(b => b.batch_name?.split(' ')[0]),
    ...summary.pekerja.map(p => p.batch_id),
  ].filter(Boolean));

  // Expiry check helper (< 30 days or expired)
  const getExpiryDays = (dateStr: string) => {
    if (!dateStr) return null;
    try {
      let d: Date;
      if (dateStr.includes('-') && dateStr.split('-')[0].length === 4) {
        d = new Date(dateStr);
      } else {
        const parts = dateStr.split(/[-/]/);
        if (parts.length === 3) {
          d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        } else {
          d = new Date(dateStr);
        }
      }
      if (isNaN(d.getTime())) return null;
      const now = new Date();
      return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    } catch {
      return null;
    }
  };

  const expiringSoonList = [
    ...summary.pekerja.map(p => ({
      nama: p.nama,
      tipe: 'Organik TKA',
      no: p.pp_no,
      expDate: p.kitas_exp_date || p.pp_exp_date,
      batchId: p.batch_id,
      days: getExpiryDays(p.kitas_exp_date || p.pp_exp_date || ''),
    })),
    ...summary.tamu.map(t => ({
      nama: t.nama,
      tipe: 'Visitor',
      no: t.pp_no,
      expDate: t.masa_berlaku_visa_itas || t.pp_exp_date,
      batchId: t.batch_id,
      days: getExpiryDays(t.masa_berlaku_visa_itas || t.pp_exp_date || ''),
    })),
  ].filter(item => item.days !== null && item.days <= 30);

  return (
    <div className="space-y-8">
      {/* Welcome Header & Upload Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Selamat datang, Admin</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan operasional ekstraksi laporan TKA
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

      {/* 4 Metric Cards including Company count */}
      <div className="grid gap-6 md:grid-cols-4">
        {/* Total Batch */}
        <div className="flex items-center gap-4 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#7A0C0C] text-white">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">TOTAL BATCH</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{summary.batches.length}</p>
            <p className="text-[11px] text-slate-500">laporan diproses</p>
          </div>
        </div>

        {/* TKA Pekerja */}
        <div className="flex items-center gap-4 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">TKA PEKERJA</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{summary.pekerja.length}</p>
            <p className="text-[11px] text-slate-500">organik terdata</p>
          </div>
        </div>

        {/* Tamu Asing */}
        <div className="flex items-center gap-4 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAB308] text-white">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">TAMU ASING</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{summary.tamu.length}</p>
            <p className="text-[11px] text-slate-500">visitor terdata</p>
          </div>
        </div>

        {/* Total Perusahaan */}
        <div className="flex items-center gap-4 rounded-2xl border border-[#E5E2DC] bg-white p-5 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PERUSAHAAN</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900">{uniqueCompanies.size}</p>
            <p className="text-[11px] text-slate-500">entitas terdaftar</p>
          </div>
        </div>
      </div>

      {/* Expiry Watchlist Section */}
      {expiringSoonList.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-500/10 p-2 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-amber-900">Pantauan Masa Berlaku (Expired / &lt; 30 Hari)</h3>
                <p className="text-xs text-amber-700">Daftar TKA yang paspor atau izin tinggalnya segera berakhir atau sudah kedaluwarsa</p>
              </div>
            </div>
            <a
              href="/api/export/expiry"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export Excel
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs bg-white rounded-xl border border-amber-200 overflow-hidden">
              <thead className="bg-amber-100/60 text-amber-900 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="p-3">Nama TKA</th>
                  <th className="p-3">Kategori</th>
                  <th className="p-3">No. Paspor</th>
                  <th className="p-3">Tanggal Exp</th>
                  <th className="p-3">Status Sisa Waktu</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {expiringSoonList.slice(0, 5).map((item, idx) => (
                  <tr key={idx} className="hover:bg-amber-50/50">
                    <td className="p-3 font-bold text-slate-900">{item.nama}</td>
                    <td className="p-3 text-slate-700">{item.tipe}</td>
                    <td className="p-3 font-mono text-slate-600">{item.no || '-'}</td>
                    <td className="p-3 font-semibold text-slate-900">{item.expDate || '-'}</td>
                    <td className="p-3">
                      {item.days !== null && item.days < 0 ? (
                        <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                          Sudah Lewat ({Math.abs(item.days)} hr lalu)
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          {item.days} hari lagi
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/records${item.batchId ? `?batchId=${item.batchId}` : ''}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#7A0C0C] hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" /> Lihat Batch
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
