'use client';
import { useEffect, useRef, useState } from 'react';

const SAMPLES = ['Anil & Sunita Sharma', 'अनिल और सुनीता शर्मा', 'હર્ષદ અને મીના પટેલ', 'Dr. Farah Khan'];

export function HeroDemo() {
  const [name, setName] = useState(SAMPLES[0]);
  const [pax, setPax] = useState(2);
  const [src, setSrc] = useState(`/api/demo/card?name=${encodeURIComponent(SAMPLES[0])}&pax=2`);
  const [typed, setTyped] = useState(false);
  const idx = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setSrc(`/api/demo/card?name=${encodeURIComponent(name)}&pax=${pax}`), 350);
    return () => clearTimeout(t);
  }, [name, pax]);

  // Cycle through sample names until the visitor types their own.
  useEffect(() => {
    if (typed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      idx.current = (idx.current + 1) % SAMPLES.length;
      setName(SAMPLES[idx.current]);
    }, 3200);
    return () => clearInterval(t);
  }, [typed]);

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Sample wedding invitation personalised for ${name}`} width={560} height={747}
          className="h-auto w-full rounded-2xl bg-night-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)] ring-1 ring-white/10" />
      </div>
      <div className="mt-4 flex gap-2">
        <label className="flex-1">
          <span className="sr-only">Guest name</span>
          <input value={name} maxLength={40} onChange={(e) => { setTyped(true); setName(e.target.value); }}
            className="h-12 w-full rounded-xl border border-white/20 bg-white/10 px-4 text-white placeholder:text-white/50 focus:border-marigold focus:outline-none"
            placeholder="Type a guest name" />
        </label>
        <label>
          <span className="sr-only">Number of guests</span>
          <select value={pax} onChange={(e) => { setTyped(true); setPax(Number(e.target.value)); }}
            className="h-12 rounded-xl border border-white/20 bg-night-2 px-3 text-white">
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} guest{n > 1 ? 's' : ''}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-2 text-center text-sm text-white/60">Type any name, in English, Hindi or Gujarati.</p>
    </div>
  );
}
