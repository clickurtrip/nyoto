'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FolderOpen, Gauge, Tags, Palette, Send, Settings, UserCheck, Users } from 'lucide-react';

const TABS = [
  { slug: '', label: 'Overview', icon: Gauge },
  { slug: 'guests', label: 'Guests', icon: Users },
  { slug: 'design', label: 'Card design', icon: Palette },
  { slug: 'send', label: 'Send', icon: Send },
  { slug: 'responses', label: 'Responses', icon: UserCheck },
  { slug: 'details', label: 'Guest details', icon: FolderOpen },
  { slug: 'labels', label: 'Labels', icon: Tags },
  { slug: 'settings', label: 'Settings', icon: Settings },
];

export function EventTabs({ eventId }: { eventId: string }) {
  const path = usePathname();
  const base = `/app/events/${eventId}`;
  return (
    <nav aria-label="Event sections" className="scrollbar-thin -mx-4 mb-7 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1">
        {TABS.map((t) => {
          const href = t.slug ? `${base}/${t.slug}` : base;
          const active = t.slug ? path.startsWith(href) : path === base;
          return (
            <li key={t.slug}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3.5 py-3 text-[15px] font-medium transition-colors ${active ? 'border-rani text-night' : 'border-transparent text-mute hover:text-ink'}`}
              >
                <t.icon className={`size-4 ${active ? 'text-rani' : ''}`} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
