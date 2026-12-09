'use client';
import { useState } from 'react';

export function ForgetPanel({ token }: { token: string }) {
  const [step, setStep] = useState<'idle' | 'ask' | 'busy' | 'done'>('idle');
  const [err, setErr] = useState('');
  async function run() {
    setStep('busy'); setErr('');
    try {
      const r = await fetch(`/api/public/${token}/forget`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
      if (!r.ok) { setErr((await r.json().catch(() => ({}))).error || 'Something went wrong. Please try again.'); setStep('ask'); return; }
      setStep('done');
    } catch { setErr('No internet connection. Please try again.'); setStep('ask'); }
  }
  if (step === 'done') return <p role="status" className="mt-3 rounded-xl bg-[#eef8f0] px-4 py-3 text-center text-sm font-medium text-[#1f6b34]">Your information has been deleted. This invitation link no longer works.</p>;
  if (step === 'idle') return <button type="button" onClick={() => setStep('ask')} className="mt-2 text-xs text-[#8a7790] underline underline-offset-2">Delete my information</button>;
  return (
    <div className="mt-3 rounded-xl border border-[#e6d9e2] bg-white p-4 text-left text-sm">
      <p className="font-semibold">Delete your information?</p>
      <p className="mt-1 text-[#6d5a73]">This removes your name, number, reply and anything you uploaded, and stops this invitation link from working. It cannot be undone.</p>
      {err ? <p role="alert" className="mt-2 font-medium text-[#a3202a]">{err}</p> : null}
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={step === 'busy'} onClick={run} className="min-h-11 flex-1 rounded-xl bg-[#a3202a] px-3 font-semibold text-white disabled:opacity-60">{step === 'busy' ? 'Deleting…' : 'Yes, delete'}</button>
        <button type="button" disabled={step === 'busy'} onClick={() => { setStep('idle'); setErr(''); }} className="min-h-11 flex-1 rounded-xl border border-[#e6d9e2] px-3 font-semibold">Keep it</button>
      </div>
    </div>
  );
}
