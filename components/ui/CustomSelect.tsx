import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Plus, Trash2, Check } from 'lucide-react';

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder?: string;
  allowAddRemove?: boolean;
  onAddOption?: (opt: string) => void;
  onRemoveOption?: (opt: string) => void;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  allowAddRemove = false,
  onAddOption,
  onRemoveOption,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = options.filter((opt) =>
    opt.toLowerCase().includes(search.toLowerCase())
  );

  const exactMatch = options.some((opt) => opt.toLowerCase() === search.toLowerCase());

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-[#E5E2DC] bg-white px-3.5 text-sm text-slate-900 shadow-sm transition hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7A0C0C]/20"
      >
        <span className={value ? 'text-slate-900 font-medium' : 'text-slate-400'}>
          {value || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-64 overflow-y-auto rounded-xl border border-[#E5E2DC] bg-white shadow-xl py-2">
          {allowAddRemove && (
            <div className="px-3 pb-2 pt-1 border-b border-[#E5E2DC]">
              <input
                type="text"
                placeholder="Ketik untuk cari atau tambah..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-[#E5E2DC] bg-[#F6F4EF]/50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#7A0C0C] focus:outline-none"
                autoFocus
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}

          <div className="py-1">
            {filtered.length === 0 && !allowAddRemove ? (
              <div className="px-4 py-3 text-xs text-slate-400 text-center">Tidak ada pilihan</div>
            ) : null}

            {filtered.map((opt) => (
              <div
                key={opt}
                onClick={() => {
                  onChange(opt);
                  setIsOpen(false);
                  setSearch('');
                }}
                className={`group flex items-center justify-between px-4 py-2.5 text-xs cursor-pointer transition hover:bg-red-50 hover:text-[#7A0C0C] ${
                  value === opt ? 'bg-red-50/50 font-bold text-[#7A0C0C]' : 'text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  {value === opt && <Check className="h-3.5 w-3.5 text-[#7A0C0C]" />}
                  {opt}
                </span>
                {allowAddRemove && options.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Hapus "${opt}" dari daftar perusahaan?`)) {
                        onRemoveOption?.(opt);
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:text-red-600 hover:bg-white transition"
                    title="Hapus opsi"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            {allowAddRemove && search.trim() && !exactMatch && (
              <div
                onClick={() => {
                  const val = search.trim();
                  onAddOption?.(val);
                  onChange(val);
                  setIsOpen(false);
                  setSearch('');
                }}
                className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#7A0C0C] bg-red-50/80 cursor-pointer hover:bg-red-100 transition border-t border-[#E5E2DC]"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah &quot;{search.trim()}&quot;</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
