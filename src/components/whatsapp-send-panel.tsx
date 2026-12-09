'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Send, TriangleAlert } from 'lucide-react';
import { api } from '@/components/api-client';
import { Button, Card, CardHeader, Input, ProgressBar } from '@/components/ui';
import { toast } from '@/components/toast';

type St = { ready: boolean; pending: number; sent: number; failed: number; failures: { id: string; name: string; error: string | null }[]; job: { running: boolean; total: number; done: number; failed: number; error: string | null } | null };

/** Sends every pending invitation through the WhatsApp API, in the background, with a test option first. */
export function WhatsAppSendPanel({ eventId, template }: { eventId: string; template: string }) {
  const router = useRouter();
  const [st, setSt] = useState<St | null>(null);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => { try { setSt(await api<St>(`/api/events/${eventId}/send-api`)); } catch { /* keep the last state */ } }, [eventId]);
  useEffect(() => { void load(); }, [load]);
  const running = !!st?.job?.running;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [running, load]);
  // refresh the guest list below once a send finishes
  const [wasRunning, setWasRunning] = useState(false);
  useEffect(() => { if (running) setWasRunning(true); else if (wasRunning) { setWasRunning(false); router.refresh(); } }, [running, wasRunning, router]);

  async function test() {
    setBusy('test');
    try { await api(`/api/events/${eventId}/send-api/test`, { method: 'POST', json: { phone } }); toast('Test invitation sent. Check that WhatsApp.'); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  }
  async function start() {
    if (!st || !confirm(`Send the invitation on WhatsApp to ${st.pending} guest${st.pending === 1 ? '' : 's'} now?`)) return;
    setBusy('send');
    try { setSt(await api<St>(`/api/events/${eventId}/send-api`, { method: 'POST', json: {} })); } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(null); }
  }

  if (!st) return null;
  const j = st.job;
  return (
    <Card className="mb-6">
      <CardHeader title="Send automatically on WhatsApp" hint={`Each guest gets their own card and reply buttons from your business number, using the "${template}" template.`} />
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="accent" onClick={start} disabled={running || busy === 'send' || st.pending === 0}>
            {running || busy === 'send' ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {st.pending === 0 ? 'Everyone has been sent' : `Send to ${st.pending} guest${st.pending === 1 ? '' : 's'}`}
          </Button>
          <span className="text-sm text-mute">{st.sent} sent{st.failed ? `, ${st.failed} failed` : ''}</span>
        </div>
        {j && (j.running || j.total > 0) && (
          <div>
            <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{j.running ? 'Sending…' : 'Last send'}</span><span className="tabular text-mute">{j.done + j.failed} of {j.total}</span></div>
            <ProgressBar value={j.done + j.failed} max={j.total} />
            {j.error && <p role="alert" className="mt-2 flex items-start gap-2 rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {j.error}</p>}
          </div>
        )}
        {st.failures.length > 0 && (
          <details className="rounded-xl border border-line px-3 py-2 text-sm">
            <summary className="cursor-pointer font-semibold">{st.failed} could not be sent. Press the button again to retry them.</summary>
            <ul className="mt-2 space-y-1">{st.failures.map((f) => <li key={f.id}><b>{f.name}</b>: <span className="text-mute">{f.error}</span></li>)}</ul>
          </details>
        )}
        <div className="border-t border-line pt-4">
          <p className="mb-2 text-sm font-semibold">Try it on your own phone first</p>
          <div className="flex max-w-md gap-2">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="Your WhatsApp number" aria-label="Your WhatsApp number" />
            <Button variant="outline" onClick={test} disabled={busy === 'test' || phone.replace(/\D/g, '').length < 10}>{busy === 'test' ? <Loader2 className="size-4 animate-spin" /> : null} Send test</Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
