import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/brand';
import { APP_NAME, APP_URL } from '@/lib/config';
import { getSetting } from '@/lib/settings';

export const UPDATED = '31 October 2026';

export function operator() {
  return {
    name: getSetting('legal.name') || APP_NAME,
    email: getSetting('support.email'),
    whatsapp: getSetting('support.whatsapp'),
  };
}

export function Contact() {
  const o = operator();
  if (!o.email && !o.whatsapp) return <p>Contact details are being set up. Please use the contact option on the website where you found {APP_NAME}.</p>;
  return (
    <ul className="list-disc space-y-1 pl-5">
      {o.email ? <li>Email: <a className="font-semibold underline" href={`mailto:${o.email}`}>{o.email}</a></li> : null}
      {o.whatsapp ? <li>WhatsApp: <a className="font-semibold underline" href={`https://wa.me/${o.whatsapp}`}>+{o.whatsapp}</a></li> : null}
    </ul>
  );
}

export function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#fbf6f9]">
      <header className="border-b border-line bg-white px-5 py-4"><div className="mx-auto max-w-3xl"><Logo /></div></header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="font-display text-3xl text-night md:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-mute">Last updated {UPDATED}</p>
        <div className="legal mt-8 space-y-5 text-[16px] leading-relaxed text-ink [&_h2]:mt-9 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-night [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
      </main>
      <footer className="border-t border-line bg-white px-5 py-6 text-center text-sm text-mute">
        <span className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/" className="underline underline-offset-2">{APP_NAME}</Link>
          <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
          <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>
          <Link href="/data-deletion" className="underline underline-offset-2">Delete my data</Link>
        </span>
        <span className="mt-2 block">{APP_URL.replace(/^https?:\/\//, '')}</span>
      </footer>
    </div>
  );
}
