'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Rocket } from 'lucide-react';
import { activateEventAction } from '@/app/app/actions';
import { Button } from '@/components/ui';
import { toast } from '@/components/toast';

export function ActivateButton({ eventId, size = 'md', next }: { eventId: string; size?: 'sm' | 'md' | 'lg'; next?: string }) {
  const router = useRouter();
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col gap-1">
      <Button type="button" variant="accent" size={size} disabled={pending} onClick={() => start(async () => {
        setErr('');
        const r = await activateEventAction(eventId);
        if (r?.error) { setErr(r.error); return; }
        toast('Event is active. You can now send invitations.');
        router.push(next ?? `/app/events/${eventId}`);
        router.refresh();
      })}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />} Activate event
      </Button>
      {err ? <span role="alert" className="text-sm font-medium text-[#a3202a]">{err}</span> : null}
    </span>
  );
}
