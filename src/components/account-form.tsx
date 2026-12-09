'use client';
import { useActionState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { updateAccountAction, type FormState } from '@/app/app/actions';
import { Button, Card, CardHeader, Field, Input } from '@/components/ui';
import { toast } from '@/components/toast';

export function AccountForm({ orgName, phone, partner, brandName, brandColor, notifyReplies }: {
  orgName: string; phone: string | null; partner: boolean; brandName: string | null; brandColor: string | null; notifyReplies: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateAccountAction, undefined);
  useEffect(() => { if (state?.ok) toast('Saved'); }, [state]);
  return (
    <form action={action} className="space-y-5">
      <Card>
        <CardHeader title="Account" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label={partner ? 'Business name' : 'Family name'}><Input name="orgName" defaultValue={orgName} required maxLength={100} /></Field>
          <Field label="Mobile number" hint="You can log in with this number"><Input name="phone" defaultValue={phone ?? ''} maxLength={30} inputMode="tel" /></Field>
        </div>
        <div className="border-t border-line px-5 py-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-[15px]">
            <input type="checkbox" name="notifyReplies" defaultChecked={notifyReplies} className="mt-1 size-4.5 accent-[#b0245f]" />
            <span><span className="block font-semibold">Email me when guests reply</span><span className="block text-sm text-mute">One email at most every 30 minutes, with all the new replies together.</span></span>
          </label>
        </div>
      </Card>
      {partner && (
        <Card>
          <CardHeader title="Your branding" hint="Guests see this on the invitation page instead of our name." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Brand name"><Input name="brandName" defaultValue={brandName ?? ''} maxLength={100} /></Field>
            <Field label="Brand colour" hint="Buttons on the guest page, e.g. #d81b60">
              <Input name="brandColor" defaultValue={brandColor ?? ''} maxLength={7} placeholder="#b8236b" />
            </Field>
          </div>
        </Card>
      )}
      {state?.error && <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />}Save changes</Button>
    </form>
  );
}
