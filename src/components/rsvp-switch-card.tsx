'use client';
import { useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { setRsvpEnabledAction } from '@/app/app/actions';
import { Card, CardHeader } from '@/components/ui';
import { toast } from '@/components/toast';

export function RsvpSwitchCard({ eventId, initial, hidden }: { eventId: string; initial: boolean; hidden: number }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const choose = (v: boolean) => {
    if (v === on) return;
    setErr('');
    start(async () => {
      const r = await setRsvpEnabledAction(eventId, v);
      if (r?.error) { setErr(r.error); return; }
      setOn(v);
      toast(v ? 'Guests will be asked to reply' : 'The reply question is hidden');
    });
  };
  const opt = (v: boolean, title: string, body: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${on === v ? 'border-rani bg-rani-soft/60' : 'border-line bg-white'}`}>
      <input type="radio" name="rsvp-on" checked={on === v} onChange={() => choose(v)} disabled={pending} className="mt-1 size-4 accent-[#b0245f]" />
      <span><span className="block font-semibold">{title}</span><span className="block text-sm text-mute">{body}</span></span>
    </label>
  );
  return (
    <Card>
      <CardHeader title="Ask guests to reply?" hint={'Some families prefer not to ask "Will you join us?". You choose.'} />
      <div className="space-y-3 p-5 text-[15px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {opt(true, 'Ask everyone', 'Each invitation page shows "Will you join us?" with Yes, Maybe and Can\'t make it.')}
          {opt(false, 'Do not ask anyone', 'Guests only see the card, the programme and the directions. No reply buttons.')}
        </div>
        <p className="text-sm text-mute">
          {pending ? <Loader2 className="mr-1 inline size-4 animate-spin" /> : null}
          To change this for some guests only, open the guest list, tick the guests and use "Reply question". {hidden > 0 ? `${hidden} guest${hidden === 1 ? ' has' : 's have'} their own setting now.` : ''}
        </p>
        {err ? <p role="alert" className="text-sm font-medium text-[#a3202a]">{err}</p> : null}
      </div>
    </Card>
  );
}
