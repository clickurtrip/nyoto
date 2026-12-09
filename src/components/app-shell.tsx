'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarHeart, CreditCard, LifeBuoy, LogOut, Menu, Settings, Shield, X } from 'lucide-react';
import { Logo } from '@/components/brand';
import { logout } from '@/app/auth-actions';

type Props = {
  userName: string;
  orgName: string;
  kind: 'family' | 'partner';
  isSuper: boolean;
  help?: { whatsapp: string | null; email: string | null };
  children: ReactNode;
};

export function AppShell({ userName, orgName, kind, isSuper, help, children }: Props) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const nav = [
    { href: '/app', label: kind === 'partner' ? 'Clients and events' : 'My events', icon: CalendarHeart, match: (p: string) => p === '/app' || p.startsWith('/app/events') },
    { href: '/app/billing', label: 'Billing', icon: CreditCard, match: (p: string) => p.startsWith('/app/billing') },
    { href: '/app/settings', label: kind === 'partner' ? 'Account and branding' : 'Account', icon: Settings, match: (p: string) => p.startsWith('/app/settings') },
    ...(isSuper ? [{ href: '/admin', label: 'Platform admin', icon: Shield, match: () => false }] : []),
  ];
  const sidebar = (
    <div className="flex h-full flex-col bg-night text-white">
      <div className="px-5 pb-4 pt-5"><Logo light href="/app" /></div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {nav.map((n) => {
          const active = n.match(path);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${active ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}
            >
              <n.icon className={`size-[18px] ${active ? 'text-marigold' : ''}`} />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        {help && (help.whatsapp || help.email) ? (
          <a href={help.whatsapp ? `https://wa.me/${help.whatsapp}?text=${encodeURIComponent('Hello, I need help with Nyoto.')}` : `mailto:${help.email}`} target={help.whatsapp ? '_blank' : undefined} rel="noopener noreferrer"
            className="mb-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-sm font-semibold hover:bg-white/15">
            <LifeBuoy className="size-4 text-marigold" /> Need help?
          </a>
        ) : null}
        <div className="truncate text-sm font-semibold">{userName}</div>
        <div className="truncate text-xs text-white/60">{orgName}</div>
        <form action={logout} className="mt-3">
          <button className="flex items-center gap-2 text-sm text-white/70 hover:text-white">
            <LogOut className="size-4" /> Log out
          </button>
        </form>
      </div>
    </div>
  );
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-night px-4 py-3 lg:hidden">
        <Logo light href="/app" />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-white hover:bg-white/10">
          <Menu className="size-6" />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="nim-rise absolute inset-y-0 left-0 w-72 shadow-2xl">
            {sidebar}
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-lg p-2 text-white hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>
        </div>
      ) : null}
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-9">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
