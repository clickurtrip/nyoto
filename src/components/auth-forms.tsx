'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { login, signup, type FormState } from '@/app/auth-actions';
import { Button, Field, Input } from '@/components/ui';

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email or mobile number">
        <Input name="login" defaultValue={state?.values?.login} type="text" inputMode="email" autoComplete="username" autoCapitalize="none" required autoFocus placeholder="you@example.com or 98765 43210" />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required placeholder="Your password" />
      </Field>
      {state?.error ? <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{state.error}</p> : null}
      <Button type="submit" variant="primary" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : null} Log in
      </Button>
      <p className="text-center text-sm text-mute">
        New here?{' '}
        <Link href="/signup" className="font-semibold text-rani-deep underline-offset-2 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm({ initialKind }: { initialKind: 'family' | 'partner' }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signup, undefined);
  const [kind, setKind] = useState<'family' | 'partner'>(initialKind);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">I am signing up as</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['family', 'A family', 'Inviting guests to our own event'],
              ['partner', 'A planner or printer', 'Sending for many clients'],
            ] as const
          ).map(([k, t, d]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`rounded-xl border p-3 text-left transition-colors ${kind === k ? 'border-rani bg-rani-soft' : 'border-line bg-white hover:bg-[#f9f1f6]'}`}
            >
              <div className="text-sm font-semibold">{t}</div>
              <div className="mt-0.5 text-xs text-mute">{d}</div>
            </button>
          ))}
        </div>
      </fieldset>
      {kind === 'partner' ? (
        <Field label="Business name" hint="Shown to your clients on their invitation pages">
          <Input name="orgName" defaultValue={state?.values?.orgName} required placeholder="e.g. Shubh Events" maxLength={100} />
        </Field>
      ) : null}
      <Field label="Your name">
        <Input name="name" defaultValue={state?.values?.name} autoComplete="name" required placeholder="Full name" maxLength={80} />
      </Field>
      <Field label="Email">
        <Input name="email" defaultValue={state?.values?.email} type="email" autoComplete="email" required placeholder="you@example.com" />
      </Field>
      <Field label="Mobile number" hint="You can log in with it. Include the country code if it is not an Indian number.">
        <Input name="phone" defaultValue={state?.values?.phone} type="tel" inputMode="tel" autoComplete="tel" required placeholder="98765 43210" maxLength={30} />
      </Field>
      <Field label="Password" hint="At least 8 characters">
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      {state?.error ? <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{state.error}</p> : null}
      <Button type="submit" variant="accent" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : null} Create account
      </Button>
      <p className="text-center text-sm text-mute">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-rani-deep underline-offset-2 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
