import Link from 'next/link';
import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

export const cn = clsx;

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap select-none';
const sizes = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-[15px]', lg: 'h-13 px-7 text-base' };
const variants = {
  primary: 'bg-night text-white hover:bg-night-2',
  accent: 'bg-rani text-white hover:bg-rani-deep',
  gold: 'bg-marigold text-night hover:bg-[#ffc04d]',
  outline: 'border border-line bg-white text-ink hover:bg-[#f6eef3]',
  ghost: 'text-ink hover:bg-[#f1e7ee]',
  danger: 'border border-[#efc4c8] bg-white text-[#a3202a] hover:bg-[#fdecee]',
};
export type BtnProps = { variant?: keyof typeof variants; size?: keyof typeof sizes };

export function btnClass({ variant = 'primary', size = 'md' }: BtnProps = {}, extra?: string) {
  return clsx(btnBase, sizes[size], variants[variant], extra);
}

export function Button({ variant, size, className, ...p }: ComponentProps<'button'> & BtnProps) {
  return <button {...p} className={btnClass({ variant, size }, className)} />;
}

export function LinkButton({ variant, size, className, ...p }: ComponentProps<typeof Link> & BtnProps) {
  return <Link {...p} className={btnClass({ variant, size }, className)} />;
}

export function Card({ className, ...p }: ComponentProps<'div'>) {
  return <div {...p} className={clsx('rounded-[var(--radius-card)] border border-line bg-white', className)} />;
}

export function CardHeader({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {hint ? <p className="mt-0.5 text-sm text-mute">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

const tones = {
  gray: 'bg-[#f1e9ef] text-[#5b4a69]',
  green: 'bg-mehendi-soft text-mehendi',
  amber: 'bg-marigold-soft text-[#8a5a00]',
  red: 'bg-[#fde7e9] text-[#a3202a]',
  pink: 'bg-rani-soft text-rani-deep',
  blue: 'bg-[#e6eefb] text-[#27519c]',
};
export function Badge({ tone = 'gray', children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status, className }: { status: 'draft' | 'active'; className?: string }) {
  return status === 'draft' ? (
    <Badge tone="amber" className={className}>Draft</Badge>
  ) : (
    <Badge tone="green" className={className}>Active</Badge>
  );
}

export const inputClass =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-[#a898b3] focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20';

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-sm font-medium text-[#a3202a]">{error}</span> : hint ? <span className="mt-1 block text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...p }: ComponentProps<'input'>) {
  return <input {...p} className={clsx(inputClass, className)} />;
}
export function Select({ className, ...p }: ComponentProps<'select'>) {
  return <select {...p} className={clsx(inputClass, 'appearance-auto', className)} />;
}
export function Textarea({ className, ...p }: ComponentProps<'textarea'>) {
  return <textarea {...p} className={clsx(inputClass, 'min-h-24', className)} />;
}

export function ProgressBar({ value, max, tone = 'rani' }: { value: number; max: number; tone?: 'rani' | 'green' | 'gold' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const bg = tone === 'green' ? 'bg-mehendi' : tone === 'gold' ? 'bg-marigold' : 'bg-rani';
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1e7ee]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={clsx('h-full rounded-full transition-all', bg)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'green' | 'pink' | 'gold' }) {
  return (
    <Card className="p-4">
      <div className="text-sm text-mute">{label}</div>
      <div
        className={clsx(
          'tabular mt-1 font-display text-3xl leading-none',
          tone === 'green' && 'text-mehendi',
          tone === 'pink' && 'text-rani',
          tone === 'gold' && 'text-marigold-deep',
        )}
      >
        {value}
      </div>
      {sub ? <div className="mt-1.5 text-xs text-mute">{sub}</div> : null}
    </Card>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-rani-soft text-rani">{icon}</div> : null}
      <h3 className="text-lg font-semibold">{title}</h3>
      {body ? <p className="mt-1 max-w-md text-sm text-mute">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl leading-tight text-night md:text-[34px]">{title}</h1>
        {sub ? <p className="mt-1 text-[15px] text-mute">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
