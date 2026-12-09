'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, X } from 'lucide-react';
import { Button, Card, CardHeader } from '@/components/ui';
import { toast } from '@/components/toast';

export function GalleryCard({ eventId, initial, max }: { eventId: string; initial: string[]; max: number }) {
  const router = useRouter();
  const [ids, setIds] = useState(initial);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const room = max - ids.length;

  async function upload(files: File[]) {
    setErr('');
    const list = files.slice(0, room);
    const skipped = files.length - list.length;
    const added: string[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading photo ${i + 1} of ${list.length}…`);
      const fd = new FormData();
      fd.append('file', list[i]);
      try {
        const r = await fetch(`/api/events/${eventId}/gallery`, { method: 'POST', body: fd });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { setErr(j.error || 'That photo could not be added. Please try again.'); break; }
        added.push(j.photo.id);
      } catch {
        setErr('The upload was interrupted. Check your internet and try again.');
        break;
      }
    }
    setBusy('');
    if (added.length) { setIds((x) => [...x, ...added]); toast(added.length === 1 ? 'Photo added' : `${added.length} photos added`); router.refresh(); }
    if (skipped > 0 && !err) setErr(`Only ${max} photos fit. ${skipped} ${skipped === 1 ? 'was' : 'were'} left out.`);
    if (input.current) input.current.value = '';
  }

  async function remove(id: string) {
    setErr('');
    const r = await fetch(`/api/events/${eventId}/gallery/${id}`, { method: 'DELETE' });
    if (!r.ok) { setErr('That photo could not be removed. Please try again.'); return; }
    setIds((x) => x.filter((y) => y !== id));
    toast('Photo removed');
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Photos for your guests" hint={`Add up to ${max} photos. Guests swipe through them on their invitation page.`} />
      <div className="space-y-4 p-5 text-[15px]">
        {ids.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {ids.map((id, i) => (
              <li key={id} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-[#f3eaf0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/events/${eventId}/gallery/${id}`} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                <button type="button" onClick={() => remove(id)} aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-full bg-black/65 text-white">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(Array.from(e.target.files || []))} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={!!busy || room <= 0} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} {ids.length ? 'Add more photos' : 'Choose photos'}
          </Button>
          <span className="text-sm text-mute" aria-live="polite">{busy || (room > 0 ? `${ids.length} of ${max} added` : `All ${max} photos added`)}</span>
        </div>
        {err ? <p role="alert" className="text-sm font-medium text-[#a3202a]">{err}</p> : null}
        <details className="rounded-xl border border-line bg-[#fdf8fb]">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 text-[15px] font-semibold">How to add photos, step by step</summary>
          <ol className="space-y-2.5 border-t border-line px-4 py-4 text-[15px] leading-snug">
            {[
              'Press Choose photos above.',
              'On a phone, choose Photo Library (iPhone) or Gallery (Android). On a computer, pick the pictures from a folder.',
              'Tap or click up to 5 pictures, then press Done, Add or Open. You can select several at once.',
              'Wait until the small pictures appear here. Large photos are made smaller automatically.',
              'To take one out, press the X on its corner. To change the order, remove them and add them again in the order you want.',
              'Open a guest\'s invitation page to see how the photos look.',
            ].map((t, i) => (
              <li key={i} className="flex gap-3"><span aria-hidden className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-rani-soft text-xs font-bold">{i + 1}</span><span>{t}</span></li>
            ))}
          </ol>
        </details>
      </div>
    </Card>
  );
}
