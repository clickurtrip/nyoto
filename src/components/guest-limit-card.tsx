'use client';
import { useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { upgradeGuestLimitAction } from '@/app/app/actions';
import { Button, Card, CardHeader } from '@/components/ui';
import { toast } from '@/components/toast';
import { MAX_SELF_SERVE_GUESTS, inr, planForGuests, quote, type BillingMode } from '@/lib/pricing';

export function GuestLimitCard({ eventId, cap, used, billing }: { eventId: string; cap: number; used: number; billing: { billingMode: BillingMode; discountPct: number; commissionPct: number } }) {
  const [n, setN] = useState(Math.min(MAX_SELF_SERVE_GUESTS, cap + 100));
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const cur = planForGuests(cap);
  const next = planForGuests(n);
  const diff = Math.max(0, quote(next.packageId, billing, next.cap).amount - quote(cur.packageId, billing, cur.cap).amount);
  const valid = n > cap && n <= MAX_SELF_SERVE_GUESTS;
  return (
    <Card>
      <CardHeader title="Guest limit" hint="Need to invite more people? Raise the limit any time." />
      <div className="space-y-4 p-5 text-[15px]">
        <p><b>{cur.name}</b> · {used.toLocaleString('en-IN')} of {cap.toLocaleString('en-IN')} guests used</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">New limit</span>
            <input type="number" min={cap + 1} max={MAX_SELF_SERVE_GUESTS} value={n || ''} onChange={(e) => setN(Math.round(Number(e.target.value)) || 0)}
              className="w-40 rounded-xl border border-line bg-white px-3.5 py-2.5 focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" />
          </label>
          <Button type="button" variant="outline" disabled={!valid || pending} onClick={() => start(async () => {
            setErr('');
            const r = await upgradeGuestLimitAction(eventId, n);
            if (r?.error) setErr(r.error); else toast('Guest limit raised');
          })}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null} Raise limit
          </Button>
        </div>
        {valid ? <p className="text-sm text-mute">{next.name} plan, up to {next.cap.toLocaleString('en-IN')} guests. {diff === 0 ? 'No extra charge.' : `Extra to pay: ${inr(diff)} + GST.`}</p> : <p className="text-sm text-mute">Enter a number above {cap.toLocaleString('en-IN')}, up to {MAX_SELF_SERVE_GUESTS.toLocaleString('en-IN')}.</p>}
        {err ? <p role="alert" className="text-sm font-medium text-[#a3202a]">{err}</p> : null}
      </div>
    </Card>
  );
}
