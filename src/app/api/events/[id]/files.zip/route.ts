import { eq } from 'drizzle-orm';
import { Zip, ZipPassThrough } from 'fflate';
import { db } from '@/lib/db';
import { guestFiles, guests } from '@/lib/schema';
import { eventGuard } from '@/lib/api';
import { KINDS, extOf, isKind, readGuestFile } from '@/lib/guest-files';

export const runtime = 'nodejs';
export const maxDuration = 120;

/** Everything guests sent, in one ZIP with a folder per guest. ?kind=id|ticket|photo limits it to one type. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const k = new URL(req.url).searchParams.get('kind');
  const kind = isKind(k) ? k : null;
  const rows = db.select().from(guestFiles).where(eq(guestFiles.eventId, g.event.id)).all().filter((r) => !kind || r.kind === kind).sort((a, b) => a.createdAt - b.createdAt);
  // one folder per guest, made unique when two guests share a name
  const folders = new Map<string, string>();
  const taken = new Set<string>();
  for (const x of db.select({ id: guests.id, name: guests.name }).from(guests).where(eq(guests.eventId, g.event.id)).all()) {
    const base = x.name.replace(/[^\wऀ-෿]+/g, ' ').trim().slice(0, 60) || 'guest';
    let f = base;
    for (let i = 2; taken.has(f.toLowerCase()); i++) f = `${base} ${i}`;
    taken.add(f.toLowerCase());
    folders.set(x.id, f);
  }
  const counters = new Map<string, number>();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const zip = new Zip((err, chunk, final) => {
        if (err) return controller.error(err);
        controller.enqueue(chunk);
        if (final) controller.close();
      });
      try {
        for (const r of rows) {
          const dir = folders.get(r.guestId) || 'guest';
          const ck = `${r.guestId}:${r.kind}`;
          const n = (counters.get(ck) ?? 0) + 1;
          counters.set(ck, n);
          const entry = new ZipPassThrough(`${dir}/${KINDS[r.kind].label.toLowerCase().replace(/ /g, '-')}-${n}.${extOf(r)}`);
          zip.add(entry);
          entry.push(new Uint8Array(await readGuestFile(r)), true);
        }
        zip.end();
      } catch (e) {
        controller.error(e);
      }
    },
  });
  const label = kind ? KINDS[kind].plural.toLowerCase().replace(/ /g, '-') : 'guest-files';
  return new Response(stream, { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${label}.zip"`, 'Cache-Control': 'private, no-store' } });
}
