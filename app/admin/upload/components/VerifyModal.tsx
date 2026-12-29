'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { X, AlertTriangle, CheckCircle2, Eye, EyeOff, Columns2, Rows2, ArrowLeftRight, Plus, Trash2, ArrowRightLeft, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ExtractionResponse, TkaPekerja, TkaTamuAsing } from '@/lib/types';

interface VerifyModalProps {
  open: boolean;
  initialBatchName: string;
  data: ExtractionResponse | null;
  file: File | null;
  onClose: () => void;
  onSaved: (summary: { pekerjaCount: number; tamuCount: number }, batchId?: string) => void;
}

export function VerifyModal({
  open,
  initialBatchName,
  data,
  file,
  onClose,
  onSaved,
}: VerifyModalProps) {
  const router = useRouter();
  const [batchName, setBatchName] = useState(initialBatchName);
  const [pekerja, setPekerja] = useState<TkaPekerja[]>(data?.tka_pekerja || []);
  const [tamu, setTamu] = useState<TkaTamuAsing[]>(data?.tka_tamu_asing || []);
  const [tab, setTab] = useState<'pekerja' | 'tamu'>('pekerja');
  const [showPdf, setShowPdf] = useState(true);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(100);

  // Layout states
  const [layoutMode, setLayoutMode] = useState<'split-col' | 'split-row'>('split-col');
  const [pdfWidthPercent, setPdfWidthPercent] = useState<number>(40);
  const isDraggingRef = useRef(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const pdfUrl = useMemo(() => {
    if (open && file) return URL.createObjectURL(file);
    return null;
  }, [open, file]);

  useEffect(() => {
    return () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); };
  }, [pdfUrl]);

  useEffect(() => {
    if (data) {
      setBatchName(initialBatchName);
      setPekerja(data.tka_pekerja || []);
      setTamu(data.tka_tamu_asing || []);
      if (data.sheet_previews) setActiveSheet(Object.keys(data.sheet_previews)[0]);
      setTab(data.tka_pekerja?.length === 0 && (data.tka_tamu_asing?.length || 0) > 0 ? 'tamu' : 'pekerja');
      if (data.tka_pekerja?.length > 0 && data.tka_tamu_asing?.length > 0) {
        // If mixed, prioritize showing the first category that has data
        setTab(data.tka_pekerja.length > 0 ? 'pekerja' : 'tamu');
      }
      setError('');
      setZoom(100);
    }
  }, [data, initialBatchName]);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !data || !mounted) return null;

  const handleZoom = (type: 'in' | 'out' | 'reset') => {
    if (type === 'reset') setZoom(100);
    else if (type === 'in') setZoom(prev => Math.min(200, prev + 10));
    else setZoom(prev => Math.max(50, prev - 10));
  };

  const updatePekerja = (idx: number, field: keyof TkaPekerja, value: string | number) => {
    setPekerja((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addPekerjaRow = () => {
    setPekerja(prev => [...prev, {
      no_urut: prev.length + 1,
      nama: '',
      warga_negara: '',
      jabatan: '',
      no_notifikasi_nptka: '',
      pp_no: '',
      kode_visa: '',
      kitas_no: '',
      kitas_exp_date: '',
      keterangan: ''
    }]);
  };

  const removePekerjaRow = (idx: number) => {
    setPekerja(prev => prev.filter((_, i) => i !== idx).map((r, i) => ({ ...r, no_urut: i + 1 })));
  };

  const updateTamu = (idx: number, field: keyof TkaTamuAsing, value: string | number) => {
    setTamu((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addTamuRow = () => {
    setTamu(prev => [...prev, {
      no_urut: prev.length + 1,
      nama: '',
      warga_negara: '',
      jabatan: '',
      no_notifikasi_nptka: '',
      pp_no: '',
      kode_visa: '',
      kitas_no: '',
      kitas_exp_date: '',
      keterangan: ''
    }]);
  };

  const removeTamuRow = (idx: number) => {
    setTamu(prev => prev.filter((_, i) => i !== idx).map((r, i) => ({ ...r, no_urut: i + 1 })));
  };

  const moveToTamu = (idx: number) => {
    const row = pekerja[idx];
    setTamu(prev => [...prev, { ...row, no_urut: prev.length + 1 }]);
    removePekerjaRow(idx);
  };

  const moveToPekerja = (idx: number) => {
    const row = tamu[idx];
    setPekerja(prev => [...prev, { ...row, no_urut: prev.length + 1 }]);
    removeTamuRow(idx);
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
      onSaved({ pekerjaCount: json.pekerjaCount, tamuCount: json.tamuCount }, json.batchId);
      router.refresh();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan data');
    } finally {
      setSaving(false);
    }
  }

  const isPassportDuplicate = (pp: string) => {
    if (!pp) return false;
    const all = [...pekerja.map(p => p.pp_no), ...tamu.map(t => t.pp_no)].filter(p => p === pp);
    return all.length > 1;
  };

  return createPortal(
    <div className="fixed inset-0 m-0 top-0 left-0 right-0 bottom-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      <div className="flex flex-col h-full w-full max-w-[1440px] bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E2DC] px-8 py-4 bg-white z-50 shrink-0">
          <div>
            <h3 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              Verifikasi Data Laporan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              {file?.name || data.filename} • {pekerja.length + tamu.length} data ditemukan
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setShowPdf(!showPdf)} className="rounded-xl border-[#E5E2DC] h-10 px-4">
              {showPdf ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
              {showPdf ? 'Sembunyikan Dokumen' : 'Tampilkan Dokumen'}
            </Button>
            <button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 transition">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden bg-[#F6F4EF]/30">
          {showPdf && (
            <div className="bg-slate-100 relative h-full flex-shrink-0 border-r border-[#E5E2DC] flex flex-col" style={{ width: `${pdfWidthPercent}%` }}>
              <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-[#E5E2DC] shrink-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Preview Dokumen</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleZoom('out')} className="p-1 hover:bg-slate-100 rounded-md text-slate-600"><Minus className="h-3.5 w-3.5" /></button>
                  <button onClick={() => handleZoom('reset')} className="text-[10px] font-mono font-bold px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700 min-w-[45px] text-center">{zoom}%</button>
                  <button onClick={() => handleZoom('in')} className="p-1 hover:bg-slate-100 rounded-md text-slate-600"><Plus className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              
              <div className="flex-1 overflow-auto bg-slate-200/50 relative">
                {data.sheet_previews ? (
                  <div className="h-full w-full flex flex-col bg-white overflow-hidden">
                    <div className="flex bg-slate-200 border-b overflow-x-auto shrink-0">
                      {Object.keys(data.sheet_previews).map((s) => (
                        <button key={s} onClick={() => setActiveSheet(s)} className={`px-4 py-2 text-xs font-bold whitespace-nowrap ${activeSheet === s ? 'bg-white border-t-2 border-t-[#7A0C0C]' : 'hover:bg-slate-50'}`}>{s}</button>
                      ))}
                    </div>
                    <div className="flex-1 overflow-auto p-4 origin-top-left" style={{ zoom: zoom / 100 }}>
                      <table className="min-w-full border-collapse border border-slate-300 text-[10px]">
                        <tbody>
                          {data.sheet_previews[activeSheet || '']?.map((row, ri) => (
                            <tr key={ri}>{row.map((cell, ci) => <td key={ci} className="border border-slate-300 p-1 whitespace-nowrap">{cell}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="h-full w-full flex flex-col origin-top-left" style={{ transform: `scale(${zoom / 100})`, width: `${100 / (zoom / 100)}%`, height: `${100 / (zoom / 100)}%` }}>
                    <iframe src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`} className="flex-1 w-full" />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <div className="bg-white/80 backdrop-blur-md border-b border-[#E5E2DC] p-4 flex items-center justify-between gap-4 sticky top-0 z-30">
              <div className="flex gap-2">
                <button onClick={() => setTab('pekerja')} className={`rounded-lg px-4 py-2 text-xs font-bold transition ${tab === 'pekerja' ? 'bg-[#7A0C0C] text-white shadow-md' : 'bg-white border text-slate-600 hover:bg-slate-50'}`}>Organik TKA ({pekerja.length})</button>
                <button onClick={() => setTab('tamu')} className={`rounded-lg px-4 py-2 text-xs font-bold transition ${tab === 'tamu' ? 'bg-[#7A0C0C] text-white shadow-md' : 'bg-white border text-slate-600 hover:bg-slate-50'}`}>Visitor ({tamu.length})</button>
              </div>
              <Button type="button" onClick={tab === 'pekerja' ? addPekerjaRow : addTamuRow} size="sm" variant="outline" className="h-9 border-[#E5E2DC] text-xs font-semibold rounded-lg shadow-sm">
                <Plus className="mr-1 h-3.5 w-3.5 text-[#7A0C0C]" /> Tambah Baris
              </Button>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-[#F6F4EF]/20">
              <div className="rounded-xl border border-[#E5E2DC] bg-white shadow-sm overflow-x-auto">
                <table className="w-full text-left text-[11px] border-collapse min-w-[1500px]">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-widest sticky top-0 z-40">
                    <tr>
                      <th className="p-3 border-r border-b w-[48px] min-w-[48px] max-w-[48px] text-center sticky left-0 bg-slate-50 z-50 whitespace-nowrap">NO</th>
                      <th className="p-3 border-r border-b w-[200px] min-w-[200px] sticky left-[48px] bg-slate-50 z-50 whitespace-nowrap shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">Nama</th>
                      <th className="p-3 border-r border-b w-[140px] whitespace-nowrap">Warga Negara</th>
                      <th className="p-3 border-r border-b w-[210px] whitespace-nowrap">Jabatan / Tujuan</th>
                      <th className="p-3 border-r border-b w-[180px] whitespace-nowrap">No NPTKA / RPTKA</th>
                      <th className="p-3 border-r border-b w-[140px] whitespace-nowrap">No Paspor</th>
                      <th className="p-3 border-r border-b w-[80px] whitespace-nowrap">Kode Visa</th>
                      <th className="p-3 border-r border-b w-[160px] whitespace-nowrap">No KITAS / Permit</th>
                      <th className="p-3 border-r border-b w-[140px] whitespace-nowrap">Masa Berlaku</th>
                      <th className="p-3 border-r border-b min-w-[200px] whitespace-nowrap">Keterangan</th>
                      <th className="p-3 border-b w-[100px] text-center whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(tab === 'pekerja' ? pekerja : tamu).map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50/80 transition-colors group">
                        <td className="p-1 border-r border-b w-[48px] min-w-[48px] max-w-[48px] text-center text-[10px] text-slate-400 font-mono sticky left-0 bg-white group-hover:bg-slate-50 z-20 h-10">{row.no_urut}</td>
                        <td className="p-1 border-r border-b w-[200px] min-w-[200px] sticky left-[48px] bg-white group-hover:bg-slate-50 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                          <Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.nama} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'nama', e.target.value) : updateTamu(i, 'nama', e.target.value)} />
                        </td>
                        <td className="p-1 border-r border-b w-[140px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.warga_negara || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'warga_negara', e.target.value) : updateTamu(i, 'warga_negara', e.target.value)} /></td>
                        <td className="p-1 border-r border-b w-[210px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.jabatan || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'jabatan', e.target.value) : updateTamu(i, 'jabatan', e.target.value)} /></td>
                        <td className="p-1 border-r border-b w-[180px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.no_notifikasi_nptka || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'no_notifikasi_nptka', e.target.value) : updateTamu(i, 'no_notifikasi_nptka', e.target.value)} /></td>
                        <td className="p-1 border-r border-b w-[140px]">
                           <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono w-full px-2 ${isPassportDuplicate(row.pp_no) ? 'bg-amber-100 border-amber-400' : ''}`} value={row.pp_no} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'pp_no', e.target.value) : updateTamu(i, 'pp_no', e.target.value)} />
                        </td>
                        <td className="p-1 border-r border-b w-[80px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.kode_visa || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'kode_visa', e.target.value) : updateTamu(i, 'kode_visa', e.target.value)} /></td>
                        <td className="p-1 border-r border-b w-[160px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono w-full px-2" value={row.kitas_no || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'kitas_no', e.target.value) : updateTamu(i, 'kitas_no', e.target.value)} /></td>
                        <td className="p-1 border-r border-b w-[140px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.kitas_exp_date || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'kitas_exp_date', e.target.value) : updateTamu(i, 'kitas_exp_date', e.target.value)} /></td>
                        <td className="p-1 border-r border-b min-w-[200px]"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs w-full px-2" value={row.keterangan || ''} onChange={(e) => tab === 'pekerja' ? updatePekerja(i, 'keterangan', e.target.value) : updateTamu(i, 'keterangan', e.target.value)} /></td>
                        <td className="p-1 border-b text-center w-[100px] h-10">
                          <div className="flex items-center justify-center gap-1">
                            <button type="button" onClick={() => tab === 'pekerja' ? moveToTamu(i) : moveToPekerja(i)} className="p-1 text-slate-400 hover:text-blue-600" title="Pindah Kategori">
                               <ArrowRightLeft className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => tab === 'pekerja' ? removePekerjaRow(i) : removeTamuRow(i)} className="p-1 text-slate-400 hover:text-rose-600" title="Hapus Baris">
                               <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mx-8 mt-2 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3 shrink-0">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold block mb-0.5">Gagal Menyimpan Batch ke Database:</span>
              <span className="font-mono">{error}</span>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-8 py-5 bg-white z-50 shrink-0">
          <Button variant="outline" onClick={onClose} disabled={saving} className="rounded-xl border-[#E5E2DC] h-11 px-6 font-bold">Batalkan</Button>
          <Button onClick={handleCommit} disabled={saving} className="bg-[#7A0C0C] hover:bg-[#5E0909] text-white rounded-xl shadow-lg h-11 px-8 font-bold">
            {saving ? 'Menyimpan...' : 'Simpan Data'}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
