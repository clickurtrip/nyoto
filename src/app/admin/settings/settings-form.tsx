'use client';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { clearSettingAction, saveSettingsAction, type SettingsState, type TestResult } from '../actions';
import { Button, Card, CardHeader, Field, Input } from '@/components/ui';
import { toast } from '@/components/toast';
import type { SettingView } from '@/lib/settings';

const SOURCE: Record<SettingView['source'], string> = { panel: 'Saved here', server: 'From the server file', default: 'Standard value', none: 'Not set' };

export function CopyLine({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-[#fdf8fb] p-3">
      <p className="text-xs font-semibold text-mute">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-[13px]">{value}</code>
        <Button type="button" size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* copy by hand */ } }}>
          {done ? <Check className="size-4" /> : <Copy className="size-4" />} {done ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  );
}

function Row({ s, onCleared }: { s: SettingView; onCleared: () => void }) {
  const [pending, start] = useTransition();
  const secret = s.kind === 'secret';
  if (s.kind === 'bool') {
    return (
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 sm:col-span-2">
        <input type="checkbox" name={s.key} defaultChecked={/^(true|1)$/i.test(s.value)} className="mt-1 size-4.5 accent-[#b0245f]" />
        <span className="text-[15px]"><span className="block font-semibold">{s.label}</span>{s.hint ? <span className="block text-sm text-mute">{s.hint}</span> : null}</span>
      </label>
    );
  }
  return (
    <Field label={s.label} hint={s.hint}>
      <Input name={s.key} type={secret ? 'password' : s.kind === 'email' ? 'email' : s.kind === 'number' ? 'text' : 'text'} inputMode={s.kind === 'number' ? 'numeric' : undefined}
        defaultValue={secret ? '' : s.value} autoComplete="off" spellCheck={false}
        placeholder={secret ? (s.isSet ? `${s.mask} saved. Type to replace.` : 'Paste it here') : s.placeholder} />
      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-mute">
        <span>{SOURCE[s.source]}</span>
        {secret && s.source === 'panel' ? (
          <button type="button" disabled={pending} className="font-semibold text-[#a3202a] underline-offset-2 hover:underline"
            onClick={() => start(async () => { const r = await clearSettingAction(s.key); if (r?.error) toast(r.error, 'err'); else { toast('Removed'); onCleared(); } })}>
            Remove saved value
          </button>
        ) : null}
      </span>
    </Field>
  );
}

export function SettingsGroup({ group, title, hint, items, test, testLabel, extra, saveLabel = 'Save' }: {
  group: string; title: string; hint?: string; items: SettingView[]; test?: () => Promise<TestResult>; testLabel?: string; extra?: React.ReactNode; saveLabel?: string;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettingsAction.bind(null, group), undefined);
  const [res, setRes] = useState<TestResult | null>(null);
  const [testing, startTest] = useTransition();
  const [rev, setRev] = useState(0);
  useEffect(() => { if (state?.ok) { toast('Saved'); setRes(null); } }, [state]);
  return (
    <Card>
      <CardHeader title={title} hint={hint} />
      <form action={action} key={rev} className="space-y-4 p-5">
        {extra}
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((s) => <Row key={s.key} s={s} onCleared={() => setRev((x) => x + 1)} />)}
        </div>
        {state?.error ? <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{state.error}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} {saveLabel}</Button>
          {test ? (
            <Button type="button" variant="outline" disabled={testing || pending} onClick={() => startTest(async () => setRes(await test()))}>
              {testing ? <Loader2 className="size-4 animate-spin" /> : null} {testLabel || 'Test'}
            </Button>
          ) : null}
          {test ? <span className="text-xs text-mute">Save first, then test.</span> : null}
        </div>
        {res ? (
          <div role="status" className={`rounded-xl border p-3.5 text-sm ${res.ok ? 'border-[#cfe7d4] bg-[#eef8f0] text-[#1f6b34]' : 'border-[#efc4c8] bg-[#fdf1f2] text-[#a3202a]'}`}>
            {res.lines.map((l, i) => <p key={i} className={i === 0 ? 'font-semibold' : ''}>{l}</p>)}
          </div>
        ) : null}
      </form>
    </Card>
  );
}
