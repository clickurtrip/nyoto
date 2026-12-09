'use client';
import { useEffect, useState } from 'react';
import { api } from '@/components/api-client';

type Status = 'pending' | 'yes' | 'no' | 'maybe';

export function RsvpPanel({ token, maxPax, family = false, initial, initialPax, color, deadline }: {
  token: string; maxPax: number; family?: boolean; initial: Status; initialPax: number | null; color: string; deadline: string | null;
}) {
  const [status, setStatus] = useState<Status>(initial);
  const [pax, setPax] = useState(initialPax ?? (family ? 1 : maxPax));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(initial !== 'pending');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch(`/api/public/${token}/open`, { method: 'POST', keepalive: true }).catch(() => {});
  }, [token]);

  async function submit(s: Exclude<Status, 'pending'>) {
    setBusy(true); setErr(''); setStatus(s);
    try {
      await api(`/api/public/${token}/rsvp`, { method: 'POST', json: { status: s, pax: s === 'no' ? undefined : pax, note: note || undefined } });
      setSaved(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save your reply. Please try again.');
    } finally { setBusy(false); }
  }

  const opt = (s: Exclude<Status, 'pending'>, label: string) => (
    <button
      type="button" disabled={busy} onClick={() => submit(s)} aria-pressed={status === s}
      className="h-12 rounded-xl border text-[15px] font-semibold transition-colors disabled:opacity-60"
      style={status === s ? { background: color, borderColor: color, color: '#fff' } : { borderColor: '#e6d9e2', background: '#fff', color: '#2a1230' }}
    >{label}</button>
  );

  return (
    <section aria-labelledby="rsvp-h" className="rounded-2xl border border-[#e6d9e2] bg-white p-5">
      <h2 id="rsvp-h" className="text-lg font-semibold">
        {saved ? 'Thank you, your reply is saved' : 'Will you join us?'}
      </h2>
      {deadline && !saved && <p className="mt-1 text-sm text-[#6d5a73]">Please reply by {deadline}.</p>}
      {maxPax > 1 && status !== 'no' && (
        <label className="mt-4 block text-sm font-medium">
          How many of you are coming?
          <select value={pax} onChange={(e) => setPax(Number(e.target.value))}
            className="mt-1 block h-11 w-full rounded-xl border border-[#e6d9e2] bg-white px-3 text-[15px]">
            {Array.from({ length: maxPax }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}
      <label className="mt-4 block text-sm font-medium">
        A message for the family (optional)
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2}
          className="mt-1 block w-full rounded-xl border border-[#e6d9e2] px-3 py-2 text-[15px]" />
      </label>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {opt('yes', 'Yes, we will come')}
        {opt('maybe', 'Maybe')}
        {opt('no', "Can't make it")}
      </div>
      <p role="status" className="mt-3 min-h-5 text-sm text-[#6d5a73]">
        {err ? <span className="text-[#a3202a]">{err}</span> : saved ? 'You can change your reply any time from this page.' : ''}
      </p>
    </section>
  );
}
