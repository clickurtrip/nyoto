import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { checkConnection } from '@/lib/whatsapp';

export const runtime = 'nodejs';

/** "Is my WhatsApp setup working?" Asks Meta and reports back in plain words. Signed-in users only. */
export async function GET(req: Request) {
  if (!(await getSession(req))) return NextResponse.json({ error: 'Log in again to continue' }, { status: 401 });
  return NextResponse.json(await checkConnection());
}
