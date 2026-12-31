import { getActiveWorkerUrl } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  const url = await getActiveWorkerUrl();
  return new NextResponse(url);
}
