import type { ReactNode } from 'react';
import { Logo } from '@/components/brand';

export function AuthShell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <section className="relative hidden overflow-hidden bg-night p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 top-24 size-[420px] rounded-full bg-marigold/90" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-8 top-40 size-[420px] rounded-t-[210px] bg-[#fff8f1]" aria-hidden="true" />
        <Logo light />
        <div className="relative max-w-sm">
          <p className="font-display text-4xl leading-tight">Every guest sees their own name on the card.</p>
          <p className="mt-4 text-white/75">Upload a guest list, pick a design, and send. You will see who opened it and who is coming.</p>
        </div>
        <p className="relative text-sm text-white/60">आपका स्वागत है · આપનું સ્વાગત છે</p>
      </section>
      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-3xl text-night">{title}</h1>
          <p className="mb-7 mt-1.5 text-mute">{sub}</p>
          {children}
        </div>
      </section>
    </main>
  );
}
