'use client';

import { Loader2 } from 'lucide-react';

interface ProcessingModalProps {
  open: boolean;
  progress: number;
  fileName: string;
}

export function ProcessingModal({ open, progress, fileName }: ProcessingModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-xl">
        {/* Icon & Title */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 p-3 bg-red-50 rounded-full">
            <Loader2 className="h-6 w-6 text-red-600 animate-spin" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Memproses Ekstraksi OCR</h3>
          <p className="mt-1 text-sm text-slate-500">{fileName}</p>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs text-slate-600">
            <span>Menganalisis dokumen...</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-red-600 transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Status Text */}
        <p className="mt-4 text-center text-xs text-slate-500">
          Ini mungkin memakan waktu beberapa saat tergantung ukuran file...
        </p>
      </div>
    </div>
  );
}
