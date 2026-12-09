'use client';
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export function GalleryPanel({ token, ids }: { token: string; ids: string[] }) {
  const strip = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const [big, setBig] = useState<number | null>(null);
  const src = (id: string) => `/api/public/${token}/gallery/${id}`;

  useEffect(() => {
    if (big === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBig(null);
      if (e.key === 'ArrowRight') setBig((b) => (b === null ? b : Math.min(ids.length - 1, b + 1)));
      if (e.key === 'ArrowLeft') setBig((b) => (b === null ? b : Math.max(0, b - 1)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big, ids.length]);

  return (
    <section aria-label="Photos" className="mt-6">
      <ul ref={strip} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(el.scrollLeft / el.clientWidth)); }}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ids.map((id, i) => (
          <li key={id} className="w-full shrink-0 snap-center">
            <button type="button" onClick={() => setBig(i)} aria-label={`Open photo ${i + 1} of ${ids.length}`} className="block w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src(id)} alt={`Photo ${i + 1} of ${ids.length}`} loading={i === 0 ? 'eager' : 'lazy'} className="aspect-[4/5] w-full rounded-2xl object-cover shadow-[0_10px_40px_-12px_rgba(60,20,70,.35)]" />
            </button>
          </li>
        ))}
      </ul>
      {ids.length > 1 && (
        <p className="mt-2 text-center text-sm text-[#6d5a73]" aria-live="polite">{Math.min(at, ids.length - 1) + 1} of {ids.length}, swipe for more</p>
      )}
      {big !== null && (
        <div role="dialog" aria-modal="true" aria-label="Photo" className="fixed inset-0 z-50 flex flex-col bg-black/95" onClick={() => setBig(null)}>
          <button type="button" onClick={() => setBig(null)} aria-label="Close photo" className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full bg-white/15 text-white"><X className="size-6" /></button>
          <div className="flex min-h-0 flex-1 items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(ids[big])} alt={`Photo ${big + 1} of ${ids.length}`} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
          </div>
          {ids.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-5 text-white" onClick={(e) => e.stopPropagation()}>
              <button type="button" disabled={big === 0} onClick={() => setBig(big - 1)} className="min-h-11 rounded-xl bg-white/15 px-5 text-sm font-semibold disabled:opacity-30">Previous</button>
              <span className="text-sm">{big + 1} of {ids.length}</span>
              <button type="button" disabled={big === ids.length - 1} onClick={() => setBig(big + 1)} className="min-h-11 rounded-xl bg-white/15 px-5 text-sm font-semibold disabled:opacity-30">Next</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
