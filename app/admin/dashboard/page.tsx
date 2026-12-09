import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { isSupabaseConfigured, listRecords } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabaseOn = isSupabaseConfigured();
  let summary = {
    storageMode: supabaseOn ? 'supabase' : 'local-json',
    batches: 0,
    pekerja: 0,
    tamu: 0,
    error: '',
  };
  try {
    const data = await listRecords();
    summary = {
      storageMode: data.storageMode,
      batches: data.batches.length,
      pekerja: data.tka_pekerja.length,
      tamu: data.tka_tamu_asing.length,
      error: '',
    };
  } catch (err) {
    summary.error = err instanceof Error ? err.message.slice(0, 160) : 'Koneksi database gagal';
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
          <p className="text-sm text-slate-500">
            Pipeline ekstraksi PDF laporan TKA (Storage: {summary.storageMode}).
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/upload">Upload PDF Baru</Link>
        </Button>
      </div>

      {summary.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          Koneksi Supabase bermasalah: {summary.error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Total Batch</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.batches}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-400">TKA Pekerja</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.pekerja}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-400">Tamu Asing</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{summary.tamu}</p>
        </div>
      </div>
    </div>
  );
}
