'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

type T = { id: number; msg: string; kind: 'ok' | 'err' };

export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('nim-toast', { detail: { msg, kind } }));
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    let n = 0;
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail as { msg: string; kind: 'ok' | 'err' };
      const id = ++n;
      setItems((x) => [...x.slice(-3), { id, ...d }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), d.kind === 'err' ? 6000 : 3500);
    };
    window.addEventListener('nim-toast', on);
    return () => window.removeEventListener('nim-toast', on);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`nim-rise pointer-events-auto flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${
            t.kind === 'err' ? 'bg-[#7a1020] text-white' : 'bg-night text-white'
          }`}
        >
          {t.kind === 'err' ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-marigold" />}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
