'use client';
import { useRef, useState } from 'react';

type Kind = 'id' | 'ticket' | 'photo';
export type DocFile = { id: string; kind: Kind; mime: string };
export type Travel = { mode: string | null; fromCity: string | null; arrivalAt: string | null; number: string | null; note: string | null } | null;

const META: Record<Kind, { title: string; hint: string; max: number; accept: string; add: string }> = {
  photo: { title: 'Your photo', hint: 'A clear photo of yourself, so the family can recognise and welcome you.', max: 1, accept: 'image/*', add: 'Choose a photo' },
  id: { title: 'ID card', hint: 'Aadhaar, passport or driving licence. Front and back can be separate photos. Needed for venue entry and stay.', max: 4, accept: 'image/*,application/pdf', add: 'Add ID card' },
  ticket: { title: 'Travel ticket', hint: 'A photo or PDF of your flight, train or bus ticket, so we can plan your pick-up.', max: 3, accept: 'image/*,application/pdf', add: 'Add ticket' },
};

const inputCls = 'mt-1 block h-11 w-full rounded-xl border border-[#e6d9e2] bg-white px-3 text-[15px]';

export function GuestDocs({ token, couple, kinds, files: initial, travel: initialTravel, consented, color }: {
  token: string; couple: string; kinds: Kind[]; files: DocFile[]; travel: Travel; consented: boolean; color: string;
}) {
  const [files, setFiles] = useState<DocFile[]>(initial);
  const [consent, setConsent] = useState(consented);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: Kind | 'travel'; text: string; bad?: boolean } | null>(null);
  const [tv, setTv] = useState({ mode: initialTravel?.mode ?? '', fromCity: initialTravel?.fromCity ?? '', arrivalAt: initialTravel?.arrivalAt ?? '', number: initialTravel?.number ?? '', note: initialTravel?.note ?? '' });
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function upload(kind: Kind, list: FileList | null) {
    if (!list || !list.length) return;
    if (kind !== 'photo' && !consent) { setMsg({ kind, text: 'Please tick the box above to agree before uploading.', bad: true }); return; }
    setBusy(kind); setMsg(null);
    const fd = new FormData();
    fd.append('kind', kind);
    if (consent) fd.append('consent', '1');
    Array.from(list).forEach((f) => fd.append('file', f));
    try {
      const res = await fetch(`/api/public/${token}/files`, { method: 'POST', body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Upload failed. Please try again.');
      setFiles((cur) => [...(kind === 'photo' ? cur.filter((f) => f.kind !== 'photo') : cur), ...(j.files as DocFile[])]);
      setMsg({ kind, text: 'Received. Thank you!' });
    } catch (e) {
      setMsg({ kind, text: e instanceof Error ? e.message : 'Upload failed. Please try again.', bad: true });
    } finally { setBusy(null); const el = inputs.current[kind]; if (el) el.value = ''; }
  }

  async function remove(f: DocFile) {
    if (!confirm('Remove this file?')) return;
    setBusy(f.id);
    try {
      const res = await fetch(`/api/public/${token}/files/${f.id}`, { method: 'DELETE' });
      if (res.ok) setFiles((cur) => cur.filter((x) => x.id !== f.id));
    } finally { setBusy(null); }
  }

  async function saveTravel() {
    setBusy('travel'); setMsg(null);
    try {
      const res = await fetch(`/api/public/${token}/travel`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...tv, arrivalAt: tv.arrivalAt || '' }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Could not save. Please try again.');
      setMsg({ kind: 'travel', text: 'Travel details saved. Thank you!' });
    } catch (e) {
      setMsg({ kind: 'travel', text: e instanceof Error ? e.message : 'Could not save.', bad: true });
    } finally { setBusy(null); }
  }

  const needsConsent = kinds.includes('id') || kinds.includes('ticket');
  return (
    <section aria-labelledby="docs-h" className="rounded-2xl border border-[#e6d9e2] bg-white p-5">
      <h2 id="docs-h" className="text-lg font-semibold">Share your details</h2>
      <p className="mt-1 text-sm text-[#6d5a73]">This helps the family with entry, stay and pick-up. You can add it now or come back to this page later.</p>
      {needsConsent && (
        <label className="mt-4 flex items-start gap-3 rounded-xl bg-[#fbf6f9] p-3 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0" style={{ accentColor: color }} />
          <span>I agree to share my ID and travel documents with the hosts of {couple}&apos;s wedding. They are used only for the wedding arrangements, kept private, and I can remove them here at any time.</span>
        </label>
      )}
      <div className="mt-4 space-y-5">
        {kinds.map((k) => {
          const mine = files.filter((f) => f.kind === k);
          const m = META[k];
          const full = mine.length >= m.max && m.max > 1;
          return (
            <div key={k} className="border-t border-[#f0e6ee] pt-4 first:border-0 first:pt-0">
              <h3 className="font-semibold">{m.title}</h3>
              <p className="text-sm text-[#6d5a73]">{m.hint}</p>
              {mine.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-3">
                  {mine.map((f) => (
                    <li key={f.id} className="relative">
                      {f.mime === 'application/pdf' ? (
                        <a href={`/api/public/${token}/files/${f.id}`} target="_blank" rel="noopener noreferrer" className="grid h-24 w-20 place-items-center rounded-lg border border-[#e6d9e2] bg-[#fbf6f9] text-xs font-semibold">PDF</a>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/public/${token}/files/${f.id}`} alt={`${m.title} you added`} className="h-24 w-20 rounded-lg border border-[#e6d9e2] object-cover" />
                      )}
                      <button type="button" onClick={() => remove(f)} disabled={busy === f.id} aria-label={`Remove this ${m.title.toLowerCase()}`}
                        className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border border-[#e6d9e2] bg-white text-sm font-bold shadow">×</button>
                    </li>
                  ))}
                </ul>
              )}
              {!full && (
                <label className="mt-3 inline-flex h-11 cursor-pointer items-center rounded-xl border px-4 text-sm font-semibold" style={{ borderColor: color, color }}>
                  {busy === k ? 'Uploading…' : mine.length && k === 'photo' ? 'Change photo' : m.add}
                  <input ref={(el) => { inputs.current[k] = el; }} type="file" accept={m.accept} multiple={m.max > 1} className="sr-only" disabled={busy === k}
                    onChange={(e) => upload(k, e.target.files)} />
                </label>
              )}
              {msg?.kind === k && <p role="status" className={`mt-2 text-sm ${msg.bad ? 'text-[#a3202a]' : 'text-[#1f6b4a]'}`}>{msg.text}</p>}
              {k === 'ticket' && (
                <div className="mt-4 rounded-xl border border-[#f0e6ee] p-3">
                  <p className="text-sm font-semibold">Travel details (optional)</p>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm font-medium">How<select className={inputCls} value={tv.mode} onChange={(e) => setTv({ ...tv, mode: e.target.value })}>
                      <option value="">Choose</option><option value="flight">Flight</option><option value="train">Train</option><option value="bus">Bus</option><option value="car">Car</option><option value="other">Other</option></select></label>
                    <label className="text-sm font-medium">Coming from<input className={inputCls} value={tv.fromCity} maxLength={80} onChange={(e) => setTv({ ...tv, fromCity: e.target.value })} placeholder="Delhi" /></label>
                    <label className="col-span-2 text-sm font-medium sm:col-span-1">Arrival date and time<input type="datetime-local" className={inputCls} value={tv.arrivalAt} onChange={(e) => setTv({ ...tv, arrivalAt: e.target.value })} /></label>
                    <label className="col-span-2 text-sm font-medium sm:col-span-1">Flight / train number<input className={inputCls} value={tv.number} maxLength={40} onChange={(e) => setTv({ ...tv, number: e.target.value })} placeholder="AI 101" /></label>
                    <label className="col-span-2 text-sm font-medium">Anything we should know<input className={inputCls} value={tv.note} maxLength={300} onChange={(e) => setTv({ ...tv, note: e.target.value })} placeholder="Landing at terminal 2, 2 big bags" /></label>
                  </div>
                  <button type="button" onClick={saveTravel} disabled={busy === 'travel'} className="mt-3 h-11 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: color }}>{busy === 'travel' ? 'Saving…' : 'Save travel details'}</button>
                  {msg?.kind === 'travel' && <p role="status" className={`mt-2 text-sm ${msg.bad ? 'text-[#a3202a]' : 'text-[#1f6b4a]'}`}>{msg.text}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
