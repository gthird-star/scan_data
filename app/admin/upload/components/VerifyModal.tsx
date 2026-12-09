'use client';

import { useState } from 'react';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ExtractionResponse, TkaPekerja, TkaTamuAsing } from '@/lib/types';

interface VerifyModalProps {
  open: boolean;
  initialBatchName: string;
  data: ExtractionResponse | null;
  onClose: () => void;
  onSaved: (summary: { pekerjaCount: number; tamuCount: number }) => void;
}

export function VerifyModal({
  open,
  initialBatchName,
  data,
  onClose,
  onSaved,
}: VerifyModalProps) {
  const [batchName, setBatchName] = useState(initialBatchName);
  const [pekerja, setPekerja] = useState<TkaPekerja[]>(data?.tka_pekerja || []);
  const [tamu, setTamu] = useState<TkaTamuAsing[]>(data?.tka_tamu_asing || []);
  const [tab, setTab] = useState<'pekerja' | 'tamu'>('pekerja');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open || !data) return null;

  const updatePekerja = (idx: number, field: keyof TkaPekerja, value: string | number) => {
    setPekerja((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const updateTamu = (idx: number, field: keyof TkaTamuAsing, value: string | number) => {
    setTamu((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  async function handleCommit() {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/records/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchName,
          filename: data?.filename,
          tka_pekerja: pekerja,
          tka_tamu_asing: tamu,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan data');
      onSaved({ pekerjaCount: json.pekerjaCount, tamuCount: json.tamuCount });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-xl bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Verifikasi Hasil Ekstraksi
              </h3>
              <p className="text-xs text-slate-500">
                {data.filename} • {data.pages} halaman • {data.tka_pekerja.length + data.tka_tamu_asing.length} records
              </p>
            </div>
            <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600">
              <X className="h-5 w-5" />
            </button>
          </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-72">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nama Batch / Periode
              </label>
              <Input value={batchName} onChange={(e) => setBatchName(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={tab === 'pekerja' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setTab('pekerja')}
              >
                TKA Pekerja ({pekerja.length})
              </Button>
              <Button
                type="button"
                variant={tab === 'tamu' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setTab('tamu')}
              >
                Tamu Asing ({tamu.length})
              </Button>
            </div>
          </div>

          {data.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                Peringatan OCR ({data.warnings.length})
              </div>
              <ul className="list-disc space-y-0.5 pl-5">
                {data.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            {tab === 'pekerja' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2">No</th>
                    <th className="p-2 min-w-[160px]">Nama</th>
                    <th className="p-2 min-w-[120px]">Tempat Lahir</th>
                    <th className="p-2 min-w-[115px]">Tgl Lahir</th>
                    <th className="p-2 w-16">L/P</th>
                    <th className="p-2 min-w-[220px]">Alamat Domisili</th>
                    <th className="p-2 min-w-[120px]">Warga Negara</th>
                    <th className="p-2 min-w-[110px]">PP No</th>
                    <th className="p-2 min-w-[115px]">PP Exp</th>
                    <th className="p-2 min-w-[100px]">IMTA</th>
                    <th className="p-2 min-w-[180px]">No NPTKA</th>
                    <th className="p-2 min-w-[180px]">Jabatan</th>
                    <th className="p-2 min-w-[160px]">KITAS No</th>
                    <th className="p-2 min-w-[115px]">KITAS Exp</th>
                    <th className="p-2 min-w-[180px]">Kantor Imigrasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pekerja.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="p-1.5">
                        <Input
                          className="h-7 w-12 px-1.5 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20"
                          value={row.no_urut}
                          onChange={(e) => updatePekerja(i, 'no_urut', Number(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.nama} onChange={(e) => updatePekerja(i, 'nama', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tempat_lahir} onChange={(e) => updatePekerja(i, 'tempat_lahir', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tgl_lahir} onChange={(e) => updatePekerja(i, 'tgl_lahir', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 w-12 px-1.5 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.jenis_kelamin} onChange={(e) => updatePekerja(i, 'jenis_kelamin', e.target.value.toUpperCase())} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.alamat_domisili} onChange={(e) => updatePekerja(i, 'alamat_domisili', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.warga_negara} onChange={(e) => updatePekerja(i, 'warga_negara', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.pp_no} onChange={(e) => updatePekerja(i, 'pp_no', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.pp_exp_date} onChange={(e) => updatePekerja(i, 'pp_exp_date', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.notifikasi_exp_imta} onChange={(e) => updatePekerja(i, 'notifikasi_exp_imta', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.no_notifikasi_nptka} onChange={(e) => updatePekerja(i, 'no_notifikasi_nptka', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.jabatan} onChange={(e) => updatePekerja(i, 'jabatan', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.kitas_no} onChange={(e) => updatePekerja(i, 'kitas_no', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.kitas_exp_date} onChange={(e) => updatePekerja(i, 'kitas_exp_date', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.kantor_imigrasi} onChange={(e) => updatePekerja(i, 'kantor_imigrasi', e.target.value)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2">No</th>
                    <th className="p-2 min-w-[160px]">Nama</th>
                    <th className="p-2 min-w-[120px]">Tempat Lahir</th>
                    <th className="p-2 min-w-[115px]">Tgl Lahir</th>
                    <th className="p-2 w-16">L/P</th>
                    <th className="p-2 min-w-[220px]">Alamat Domisili</th>
                    <th className="p-2 min-w-[120px]">Warga Negara</th>
                    <th className="p-2 min-w-[110px]">PP No</th>
                    <th className="p-2 min-w-[115px]">PP Exp</th>
                    <th className="p-2 min-w-[80px]">Visa</th>
                    <th className="p-2 min-w-[160px]">Stay Permit</th>
                    <th className="p-2 min-w-[115px]">Tgl Datang</th>
                    <th className="p-2 min-w-[115px]">Visa Exp</th>
                    <th className="p-2 min-w-[160px]">Tujuan</th>
                    <th className="p-2 min-w-[180px]">Kantor Imigrasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tamu.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="p-1.5">
                        <Input
                          className="h-7 w-12 px-1.5 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20"
                          value={row.no_urut}
                          onChange={(e) => updateTamu(i, 'no_urut', Number(e.target.value) || 0)}
                        />
                      </td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.nama} onChange={(e) => updateTamu(i, 'nama', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tempat_lahir} onChange={(e) => updateTamu(i, 'tempat_lahir', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tgl_lahir} onChange={(e) => updateTamu(i, 'tgl_lahir', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 w-12 px-1.5 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.jenis_kelamin} onChange={(e) => updateTamu(i, 'jenis_kelamin', e.target.value.toUpperCase())} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.alamat_domisili} onChange={(e) => updateTamu(i, 'alamat_domisili', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.warga_negara} onChange={(e) => updateTamu(i, 'warga_negara', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.pp_no} onChange={(e) => updateTamu(i, 'pp_no', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.pp_exp_date} onChange={(e) => updateTamu(i, 'pp_exp_date', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tipe_visa} onChange={(e) => updateTamu(i, 'tipe_visa', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.stay_permit_number} onChange={(e) => updateTamu(i, 'stay_permit_number', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tanggal_kedatangan} onChange={(e) => updateTamu(i, 'tanggal_kedatangan', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.masa_berlaku_visa_itas} onChange={(e) => updateTamu(i, 'masa_berlaku_visa_itas', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.tujuan_kedatangan} onChange={(e) => updateTamu(i, 'tujuan_kedatangan', e.target.value)} /></td>
                      <td className="p-1.5"><Input className="h-7 px-2 text-xs border-slate-300 focus:border-red-500 focus:ring-red-500/20" value={row.kantor_imigrasi} onChange={(e) => updateTamu(i, 'kantor_imigrasi', e.target.value)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleCommit} disabled={saving} className="bg-red-600 hover:bg-red-700 text-white">
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan ke Database'}
          </Button>
        </div>
      </div>
    </div>
  );
}
