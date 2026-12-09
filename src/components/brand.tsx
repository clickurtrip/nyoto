import Link from 'next/link';
import { APP_NAME } from '@/lib/config';

export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="11" r="7.5" fill="#ffb020" />
      <path d="M5 30V16a11 11 0 0 1 22 0v14z" fill="#d81b60" />
      <path d="M9 30V17a7 7 0 0 1 14 0v13z" fill="#fff8f1" fillOpacity=".95" />
    </svg>
  );
}

export function Logo({ href = '/', light = false, name = APP_NAME }: { href?: string; light?: boolean; name?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label={`${name} home`}>
      <LogoMark />
      <span className={`font-display text-[22px] leading-none ${light ? 'text-white' : 'text-night'}`}>{name}</span>
    </Link>
  );
}
