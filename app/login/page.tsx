'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Login gagal');
      }
      router.push('/admin/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login gagal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F4EF] p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-6 rounded-2xl border border-[#E5E2DC] bg-white p-8 shadow-sm"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7A0C0C] text-white font-bold text-lg shadow-sm">
            ⚡
          </div>
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">INDONESIA SEZ</span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Admin Portal Login</h1>
          <p className="text-xs text-slate-500 mt-1">Portal Manajemen KEK Gresik — Masukkan passcode administrator.</p>
        </div>
        
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Passcode</label>
          <Input
            type="password"
            placeholder="••••••••"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="h-11 rounded-xl border-[#E5E2DC] focus:border-[#7A0C0C]"
          />
        </div>

        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

        <Button className="w-full h-11 rounded-xl bg-[#7A0C0C] hover:bg-[#5E0909] text-white font-semibold shadow-sm transition">
          {loading ? 'Memeriksa...' : 'Masuk ke Portal Admin'}
        </Button>
      </form>
    </div>
  );
}
