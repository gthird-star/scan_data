'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { X, AlertTriangle, CheckCircle2, Eye, EyeOff, Columns2, Rows2, ArrowLeftRight, Plus, Trash2 } from 'lucide-react';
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

  // Layout states
  const [layoutMode, setLayoutMode] = useState<'split-col' | 'split-row'>('split-col');
  const [pdfWidthPercent, setPdfWidthPercent] = useState<number>(42);
  const isDraggingRef = useRef(false);

  // Table ref for horizontal scrolling buttons / wheel
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const pdfUrl = useMemo(() => {
    if (open && file) {
      return URL.createObjectURL(file);
    }
    return null;
  }, [open, file]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (data) {
      setBatchName(initialBatchName);
      setPekerja(data.tka_pekerja || []);
      setTamu(data.tka_tamu_asing || []);
      if (data.sheet_previews) {
        setActiveSheet(Object.keys(data.sheet_previews)[0]);
      }
      if (data.tka_pekerja?.length === 0 && (data.tka_tamu_asing?.length || 0) > 0) {
        setTab('tamu');
      } else {
        setTab('pekerja');
      }
      setError('');
    }
  }, [data, initialBatchName]);

  // Handle draggable divider
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const windowWidth = window.innerWidth;
      const newWidth = (e.clientX / windowWidth) * 100;
      if (newWidth >= 20 && newWidth <= 80) {
        setPdfWidthPercent(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  if (!open || !data) return null;

  const updatePekerja = (idx: number, field: keyof TkaPekerja, value: string | number) => {
    setPekerja((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addPekerjaRow = () => {
    const nextNo = pekerja.length + 1;
    const newRow: TkaPekerja = {
      no_urut: nextNo,
      nama: '',
      tempat_lahir: '',
      tgl_lahir: '',
      jenis_kelamin: 'L',
      alamat_domisili: '',
      warga_negara: '',
      pp_no: '',
      pp_exp_date: '',
      notifikasi_exp_imta: '',
      no_notifikasi_nptka: '',
      jabatan: '',
      kitas_no: '',
      kitas_exp_date: '',
      kantor_imigrasi: '',
    };
    setPekerja(prev => [...prev, newRow]);
  };

  const removePekerjaRow = (idx: number) => {
    setPekerja(prev => prev.filter((_, i) => i !== idx).map((r, i) => ({ ...r, no_urut: i + 1 })));
  };

  const updateTamu = (idx: number, field: keyof TkaTamuAsing, value: string | number) => {
    setTamu((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addTamuRow = () => {
    const nextNo = tamu.length + 1;
    const newRow: TkaTamuAsing = {
      no_urut: nextNo,
      nama: '',
      tempat_lahir: '',
      tgl_lahir: '',
      jenis_kelamin: 'L',
      alamat_domisili: '',
      warga_negara: '',
      pp_no: '',
      pp_exp_date: '',
      tipe_visa: '',
      stay_permit_number: '',
      tanggal_kedatangan: '',
      masa_berlaku_visa_itas: '',
      tujuan_kedatangan: '',
      kantor_imigrasi: '',
    };
    setTamu(prev => [...prev, newRow]);
  };

  const removeTamuRow = (idx: number) => {
    setTamu(prev => prev.filter((_, i) => i !== idx).map((r, i) => ({ ...r, no_urut: i + 1 })));
  };

  // Highlight warnings logic
  const hasWarning = (field: string, rowIdx: number, type: 'pekerja' | 'tamu') => {
    const searchStr = `${type === 'pekerja' ? 'tka_pekerja' : 'tka_tamu_asing'} no ${rowIdx + 1}`;
    return data.warnings.some(w => w.toLowerCase().includes(searchStr.toLowerCase()) && w.toLowerCase().includes(field.toLowerCase().replace('_', ' ')));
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
      if (!res.ok) {
        throw new Error(json.error || `Gagal menyimpan data (Status ${res.status})`);
      }
      onSaved({ pekerjaCount: json.pekerjaCount, tamuCount: json.tamuCount }, json.batchId);
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menyimpan data';
      setError(msg);
      alert(`Terjadi kesalahan saat menyimpan:\n${msg}`);
    } finally {
      setSaving(false);
    }
  }

  // Helpers to check duplicate passport and expiry date (within 30 days or expired)
  const duplicatePassports = useMemo(() => {
    const counts = new Map<string, number>();
    const allPp = [...pekerja.map(p => p.pp_no), ...tamu.map(t => t.pp_no)].filter(Boolean);
    allPp.forEach(pp => counts.set(pp, (counts.get(pp) || 0) + 1));
    return counts;
  }, [pekerja, tamu]);

  const isPassportDuplicate = (pp: string) => {
    if (!pp) return false;
    return (duplicatePassports.get(pp) || 0) > 1;
  };

  const getExpiryStatus = (dateStr: string) => {
    if (!dateStr) return 'normal';
    try {
      // try parsing common date formats (YYYY-MM-DD or DD-MM-YYYY)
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
      if (isNaN(d.getTime())) return 'normal';
      const now = new Date();
      const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return 'expired';
      if (diffDays <= 30) return 'warning';
    } catch {}
    return 'normal';
  };

  const scrollTableHorizontal = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({
        left: direction === 'left' ? -300 : 300,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px] transition-all">
      <div className="flex flex-col h-[95vh] w-full max-w-[98vw] rounded-2xl bg-white shadow-2xl border border-[#E5E2DC] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E2DC] px-8 py-4 bg-white z-10">
          <div className="flex items-center gap-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Verifikasi & Koreksi Data
                <span className="text-xs font-normal text-slate-400 border border-slate-200 px-2 py-0.5 rounded-full bg-slate-50 uppercase tracking-tighter">HASIL EKSTRAKSI</span>
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5 uppercase tracking-widest font-bold">
                {data.filename} • {data.pages} HALAMAN • {pekerja.length + tamu.length} TOTAL RECORDS
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Layout Toggle Buttons */}
            <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setLayoutMode('split-col')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  layoutMode === 'split-col' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Split Kiri-Kanan"
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Split Kiri-Kanan</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('split-row')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  layoutMode === 'split-row' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Split Atas-Bawah"
              >
                <Rows2 className="h-3.5 w-3.5" />
                <span>Split Atas-Bawah</span>
              </button>
            </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPdf(!showPdf)}
                className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-50 h-10 px-4"
              >
                {showPdf ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                {showPdf ? (data.sheet_previews ? (data.filename?.toLowerCase().endsWith('.csv') ? 'Sembunyikan CSV' : 'Sembunyikan Sheet') : 'Sembunyikan PDF') : (data.sheet_previews ? (data.filename?.toLowerCase().endsWith('.csv') ? 'Tampilkan CSV' : 'Tampilkan Sheet') : 'Tampilkan PDF')}
              </Button>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <button onClick={onClose} aria-label="Tutup modal" className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 transition">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className={`flex flex-1 overflow-hidden bg-[#F6F4EF]/30 ${layoutMode === 'split-row' ? 'flex-col' : 'flex-row'}`}>
          {/* Document Panel (PDF or Excel Sheets) */}
          {showPdf && (
            <div
              className={`bg-slate-100 relative transition-none overflow-hidden ${
                layoutMode === 'split-row'
                  ? 'w-full h-[40%] border-b border-[#E5E2DC]'
                  : 'h-full flex-shrink-0'
              }`}
              style={layoutMode === 'split-col' ? { width: `${pdfWidthPercent}%` } : undefined}
            >
              {data.sheet_previews ? (
                <div className="h-full w-full flex flex-col bg-white overflow-hidden">
                   <div className="flex bg-slate-200 border-b overflow-x-auto">
                      {Object.keys(data.sheet_previews).map((s) => (
                        <button
                          key={s}
                          onClick={() => setActiveSheet(s)}
                          className={`px-4 py-2 text-xs font-bold whitespace-nowrap ${
                            activeSheet === s ? 'bg-white border-t-2 border-t-[#7A0C0C]' : 'hover:bg-slate-50'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                   </div>
                   <div className="flex-1 overflow-auto p-4">
                      <table className="min-w-full border-collapse border border-slate-300 text-[10px]">
                        <tbody>
                          {data.sheet_previews[activeSheet || Object.keys(data.sheet_previews)[0]]?.map((row: string[], ri: number) => (
                            <tr key={ri}>
                              {row.map((cell: string, ci: number) => (
                                <td key={ci} className="border border-slate-300 p-1 whitespace-nowrap min-w-[80px]">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                   </div>
                </div>
              ) : pdfUrl ? (
                <iframe
                  src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
                  className="h-full w-full"
                  title="PDF Preview"
                />
              ) : null}
              <div className="absolute top-4 right-4 bg-black/40 text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm pointer-events-none uppercase font-bold tracking-tighter z-10">
                {data.sheet_previews ? (data.filename?.toLowerCase().endsWith('.csv') ? 'Pratinjau CSV' : 'Pratinjau Excel') : 'Dokumen Asli'}
              </div>
            </div>
          )}

          {/* Resizable Divider (Only in split-col mode when panel is shown) */}
          {showPdf && layoutMode === 'split-col' && (
            <div
              className="w-2 bg-[#E5E2DC] hover:bg-[#7A0C0C]/50 cursor-col-resize flex items-center justify-center transition-colors group relative select-none flex-shrink-0"
              onMouseDown={(e) => {
                e.preventDefault();
                isDraggingRef.current = true;
                document.body.style.cursor = 'col-resize';
                document.body.style.userSelect = 'none';
              }}
            >
              <div className="h-8 w-1 rounded-full bg-slate-400 group-hover:bg-[#7A0C0C]" />
            </div>
          )}

          {/* Right/Bottom Panel: Editable Tables */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Toolbar */}
            <div className="bg-white/80 backdrop-blur-md border-b border-[#E5E2DC] p-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20 shadow-sm">
               <div className="flex items-center gap-4 flex-wrap">
                  <div className="w-64">
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Label Batch / Periode
                    </label>
                    <Input
                      className="h-9 rounded-lg border-[#E5E2DC] bg-white px-3 text-xs text-slate-900 focus:border-[#7A0C0C] focus:ring-1 focus:ring-[#7A0C0C]"
                      value={batchName}
                      onChange={(e) => setBatchName(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-1.5 self-end">
                    <button
                      type="button"
                      onClick={() => setTab('pekerja')}
                      className={`rounded-lg px-4 py-2 text-xs font-bold transition shadow-sm ${
                        tab === 'pekerja'
                          ? 'bg-[#7A0C0C] text-white'
                          : 'bg-white border border-[#E5E2DC] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Organik TKA ({pekerja.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('tamu')}
                      className={`rounded-lg px-4 py-2 text-xs font-bold transition shadow-sm ${
                        tab === 'tamu'
                          ? 'bg-[#7A0C0C] text-white'
                          : 'bg-white border border-[#E5E2DC] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Visitor ({tamu.length})
                    </button>
                  </div>
               </div>
               
               <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    onClick={tab === 'pekerja' ? addPekerjaRow : addTamuRow}
                    size="sm"
                    variant="outline"
                    className="h-9 border-[#E5E2DC] text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold rounded-lg shadow-sm"
                  >
                    <Plus className="mr-1 h-3.5 w-3.5 text-[#7A0C0C]" /> Tambah Baris
                  </Button>
                 {/* Quick horizontal scroll helpers */}
                 <div className="hidden sm:flex items-center gap-1 bg-white border border-[#E5E2DC] px-2 py-1 rounded-lg text-xs">
                   <button
                     type="button"
                     onClick={() => scrollTableHorizontal('left')}
                     className="px-1.5 py-0.5 text-slate-500 hover:text-slate-900 font-bold transition"
                     title="Geser ke Kiri"
                   >
                     ←
                   </button>
                   <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                     <ArrowLeftRight className="h-3 w-3" /> Geser Kolom
                   </span>
                   <button
                     type="button"
                     onClick={() => scrollTableHorizontal('right')}
                     className="px-1.5 py-0.5 text-slate-500 hover:text-slate-900 font-bold transition"
                     title="Geser ke Kanan"
                   >
                     →
                   </button>
                 </div>

                 {data.warnings.length > 0 && (
                    <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg text-[10px] text-amber-800 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{data.warnings.length} Masalah deteksi ditemukan. Cek sel kuning.</span>
                    </div>
                 )}
               </div>
            </div>

            {/* Table Area (Flex-1 min-w-0 overflow-auto with sticky headers & columns) */}
            <div ref={tableContainerRef} className="flex-1 min-w-0 overflow-auto p-4 bg-[#F6F4EF]/20">
              <div className="rounded-xl border border-[#E5E2DC] bg-white shadow-sm inline-block min-w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-widest sticky top-0 z-20 border-b border-[#E5E2DC]">
                    {tab === 'pekerja' ? (
                      <tr>
                        <th className="p-3 border-r border-slate-100 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">#</th>
                        <th className="p-3 border-r border-slate-100 min-w-[230px] sticky left-[48px] z-30 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">Nama Lengkap</th>
                        <th className="p-3 border-r border-slate-100 min-w-[180px]">Tempat Lahir</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Tgl Lahir</th>
                        <th className="p-3 border-r border-slate-100 w-14 text-center">L/P</th>
                        <th className="p-3 border-r border-slate-100 min-w-[340px]">Alamat Domisili</th>
                        <th className="p-3 border-r border-slate-100 min-w-[140px]">Kewarganegaraan</th>
                        <th className="p-3 border-r border-slate-100 min-w-[130px]">No. Paspor</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Paspor Exp</th>
                        <th className="p-3 border-r border-slate-100 min-w-[110px]">IMTA Exp</th>
                        <th className="p-3 border-r border-slate-100 min-w-[200px]">No NPTKA</th>
                        <th className="p-3 border-r border-slate-100 min-w-[220px]">Jabatan</th>
                        <th className="p-3 border-r border-slate-100 min-w-[180px]">No. KITAS</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">KITAS Exp</th>
                        <th className="p-3 border-r border-slate-100 min-w-[220px]">Kantor Imigrasi</th>
                        <th className="p-3 w-16 text-center">Aksi</th>
                      </tr>
                    ) : (
                      <tr>
                        <th className="p-3 border-r border-slate-100 w-12 min-w-[48px] max-w-[48px] text-center sticky left-0 z-30 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">#</th>
                        <th className="p-3 border-r border-slate-100 min-w-[230px] sticky left-[48px] z-30 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">Nama Lengkap</th>
                        <th className="p-3 border-r border-slate-100 min-w-[180px]">Tempat Lahir</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Tgl Lahir</th>
                        <th className="p-3 border-r border-slate-100 w-14 text-center">L/P</th>
                        <th className="p-3 border-r border-slate-100 min-w-[340px]">Alamat Domisili</th>
                        <th className="p-3 border-r border-slate-100 min-w-[140px]">Kewarganegaraan</th>
                        <th className="p-3 border-r border-slate-100 min-w-[130px]">No. Paspor</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Paspor Exp</th>
                        <th className="p-3 border-r border-slate-100 min-w-[100px]">Visa</th>
                        <th className="p-3 border-r border-slate-100 min-w-[180px]">Stay Permit No</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Tgl Datang</th>
                        <th className="p-3 border-r border-slate-100 min-w-[120px]">Visa Exp</th>
                        <th className="p-3 border-r border-slate-100 min-w-[200px]">Tujuan</th>
                        <th className="p-3 border-r border-slate-100 min-w-[220px]">Kantor Imigrasi</th>
                        <th className="p-3 w-16 text-center">Aksi</th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tab === 'pekerja' ? (
                      pekerja.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-1 border-r border-slate-100 w-12 min-w-[48px] max-w-[48px] text-center text-[10px] text-slate-400 font-mono sticky left-0 z-10 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">{row.no_urut}</td>
                          <td className="p-1 border-r border-slate-100 sticky left-[48px] z-10 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] min-w-[230px]">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('nama', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.nama} onChange={(e) => updatePekerja(i, 'nama', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100 min-w-[180px]"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('tempat_lahir', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tempat_lahir || ''} onChange={(e) => updatePekerja(i, 'tempat_lahir', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('tgl_lahir', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tgl_lahir || ''} onChange={(e) => updatePekerja(i, 'tgl_lahir', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs text-center uppercase ${hasWarning('jenis_kelamin', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.jenis_kelamin || ''} onChange={(e) => updatePekerja(i, 'jenis_kelamin', e.target.value.toUpperCase())} /></td>
                          <td className="p-1 border-r border-slate-100 min-w-[340px]"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('alamat_domisili', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.alamat_domisili || ''} onChange={(e) => updatePekerja(i, 'alamat_domisili', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs uppercase ${hasWarning('warga_negara', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.warga_negara || ''} onChange={(e) => updatePekerja(i, 'warga_negara', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100">
                            <div className="flex items-center gap-1">
                              <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono flex-1 ${isPassportDuplicate(row.pp_no) ? 'bg-amber-100 border-amber-400' : ''}`} value={row.pp_no} onChange={(e) => updatePekerja(i, 'pp_no', e.target.value)} />
                              {isPassportDuplicate(row.pp_no) && (
                                <span title="Nomor paspor duplikat" className="cursor-help text-amber-600 font-bold text-[10px]">⚠️</span>
                              )}
                            </div>
                          </td>
                          <td className="p-1 border-r border-slate-100">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('pp_exp', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''} ${getExpiryStatus(row.pp_exp_date || '') === 'expired' ? 'bg-rose-100 text-rose-800 font-bold' : getExpiryStatus(row.pp_exp_date || '') === 'warning' ? 'bg-amber-100 text-amber-800 font-semibold' : ''}`} value={row.pp_exp_date || ''} onChange={(e) => updatePekerja(i, 'pp_exp_date', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs" value={row.notifikasi_exp_imta || ''} onChange={(e) => updatePekerja(i, 'notifikasi_exp_imta', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs" value={row.no_notifikasi_nptka || ''} onChange={(e) => updatePekerja(i, 'no_notifikasi_nptka', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('jabatan', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.jabatan || ''} onChange={(e) => updatePekerja(i, 'jabatan', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono" value={row.kitas_no || ''} onChange={(e) => updatePekerja(i, 'kitas_no', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('kitas_exp', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''} ${getExpiryStatus(row.kitas_exp_date || '') === 'expired' ? 'bg-rose-100 text-rose-800 font-bold' : getExpiryStatus(row.kitas_exp_date || '') === 'warning' ? 'bg-amber-100 text-amber-800 font-semibold' : ''}`} value={row.kitas_exp_date || ''} onChange={(e) => updatePekerja(i, 'kitas_exp_date', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('kantor_imigrasi', i, 'pekerja') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.kantor_imigrasi || ''} onChange={(e) => updatePekerja(i, 'kantor_imigrasi', e.target.value)} /></td>
                          <td className="p-1 text-center">
                            <button type="button" onClick={() => removePekerjaRow(i)} className="p-1 text-slate-400 hover:text-rose-600 transition" title="Hapus Baris">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      tamu.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-1 border-r border-slate-100 w-12 min-w-[48px] max-w-[48px] text-center text-[10px] text-slate-400 font-mono sticky left-0 z-10 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">{row.no_urut}</td>
                          <td className="p-1 border-r border-slate-100 sticky left-[48px] z-10 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] min-w-[230px]">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('nama', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.nama} onChange={(e) => updateTamu(i, 'nama', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100 min-w-[180px]"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('tempat_lahir', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tempat_lahir || ''} onChange={(e) => updateTamu(i, 'tempat_lahir', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('tgl_lahir', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tgl_lahir || ''} onChange={(e) => updateTamu(i, 'tgl_lahir', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs text-center uppercase ${hasWarning('jenis_kelamin', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.jenis_kelamin || ''} onChange={(e) => updateTamu(i, 'jenis_kelamin', e.target.value.toUpperCase())} /></td>
                          <td className="p-1 border-r border-slate-100 min-w-[340px]"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('alamat_domisili', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.alamat_domisili || ''} onChange={(e) => updateTamu(i, 'alamat_domisili', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs uppercase ${hasWarning('warga_negara', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.warga_negara || ''} onChange={(e) => updateTamu(i, 'warga_negara', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100">
                            <div className="flex items-center gap-1">
                              <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono flex-1 ${isPassportDuplicate(row.pp_no) ? 'bg-amber-100 border-amber-400' : ''}`} value={row.pp_no} onChange={(e) => updateTamu(i, 'pp_no', e.target.value)} />
                              {isPassportDuplicate(row.pp_no) && (
                                <span title="Nomor paspor duplikat" className="cursor-help text-amber-600 font-bold text-[10px]">⚠️</span>
                              )}
                            </div>
                          </td>
                          <td className="p-1 border-r border-slate-100">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('pp_exp', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''} ${getExpiryStatus(row.pp_exp_date || '') === 'expired' ? 'bg-rose-100 text-rose-800 font-bold' : getExpiryStatus(row.pp_exp_date || '') === 'warning' ? 'bg-amber-100 text-amber-800 font-semibold' : ''}`} value={row.pp_exp_date || ''} onChange={(e) => updateTamu(i, 'pp_exp_date', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs" value={row.tipe_visa || ''} onChange={(e) => updateTamu(i, 'tipe_visa', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className="h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs font-mono" value={row.stay_permit_number || ''} onChange={(e) => updateTamu(i, 'stay_permit_number', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('kedatangan', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tanggal_kedatangan || ''} onChange={(e) => updateTamu(i, 'tanggal_kedatangan', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100">
                            <Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('visa_exp', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''} ${getExpiryStatus(row.masa_berlaku_visa_itas || '') === 'expired' ? 'bg-rose-100 text-rose-800 font-bold' : getExpiryStatus(row.masa_berlaku_visa_itas || '') === 'warning' ? 'bg-amber-100 text-amber-800 font-semibold' : ''}`} value={row.masa_berlaku_visa_itas || ''} onChange={(e) => updateTamu(i, 'masa_berlaku_visa_itas', e.target.value)} />
                          </td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('tujuan', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.tujuan_kedatangan || ''} onChange={(e) => updateTamu(i, 'tujuan_kedatangan', e.target.value)} /></td>
                          <td className="p-1 border-r border-slate-100"><Input className={`h-8 border-transparent focus:border-[#7A0C0C] bg-transparent text-xs ${hasWarning('kantor_imigrasi', i, 'tamu') ? 'bg-amber-50 border-amber-300' : ''}`} value={row.kantor_imigrasi || ''} onChange={(e) => updateTamu(i, 'kantor_imigrasi', e.target.value)} /></td>
                          <td className="p-1 text-center">
                            <button type="button" onClick={() => removeTamuRow(i)} className="p-1 text-slate-400 hover:text-rose-600 transition" title="Hapus Baris">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Footer with pl-16 / safe padding left for DevTools */}
        <div className="flex items-center justify-end gap-3 border-t border-[#E5E2DC] px-8 py-5 bg-white z-30 relative shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] pl-16">
          <div className="mr-auto flex items-center gap-2 text-xs text-slate-400 font-medium">
             <div className="h-2 w-2 rounded-full bg-amber-400" />
             Sel berwarna kuning menandakan format data perlu diperiksa manual
          </div>
          <Button variant="outline" onClick={onClose} disabled={saving} className="rounded-xl border-[#E5E2DC] text-slate-700 hover:bg-slate-50 h-11 px-6 font-bold">
            Batalkan & Hapus
          </Button>
          <Button onClick={handleCommit} disabled={saving} className="bg-[#7A0C0C] hover:bg-[#5E0909] text-white rounded-xl shadow-lg h-11 px-8 font-bold transition-all active:scale-95">
            {saving ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Menyimpan...
              </span>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-5 w-5" />
                Finalisasi & Simpan
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
