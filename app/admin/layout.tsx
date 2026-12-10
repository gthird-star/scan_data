import { LogOut, Bell } from 'lucide-react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AUTH_COOKIE } from '@/lib/auth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between px-6 py-4">
          <Link href="/admin/dashboard" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-red-600 flex items-center justify-center text-white font-bold text-sm">
              TKA
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Ekstractor Laporan TKA</h1>
              <p className="text-xs text-slate-500">KEK Gresik</p>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <button className="relative p-2 text-slate-600 hover:bg-slate-100 rounded-lg">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1 right-1 h-2 w-2 bg-red-600 rounded-full"></span>
            </button>
            <form
              action={async () => {
                'use server';
                const cookieStore = await cookies();
                cookieStore.delete(AUTH_COOKIE);
                redirect('/login');
              }}
            >
              <button
                type="submit"
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="mx-auto max-w-7xl px-6 py-8">{children}</div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-500">
        © 2026 PT Freeport Indonesia. Data Tenaga Kerja Asing - KEK Gresik
      </footer>
    </div>
  );
}