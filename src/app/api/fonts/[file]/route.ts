import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { WEBFONT_DIR, fontFiles } from '@/lib/imaging/webfonts';

export const runtime = 'nodejs';

/** The bundled open-licence fonts, so the card editor can draw text in the browser exactly as the server does. */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  if (!fontFiles().includes(file)) return new NextResponse('Not found', { status: 404 });
  const buf = fs.readFileSync(path.join(WEBFONT_DIR, file));
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=604800, immutable' } });
}
