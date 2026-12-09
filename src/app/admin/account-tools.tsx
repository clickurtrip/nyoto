'use client';
import { useActionState, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, UserPlus } from 'lucide-react';
import { createAccount, createManager, resetAccountPassword, type LoginResult } from './actions';
import { Button, Field, Input, Select } from '@/components/ui';

/** Shows a new login once, with a copy button, because the password cannot be read again. */
function LoginBox({ result, loginUrl }: { result: NonNullable<NonNullable<LoginResult>['login']>; loginUrl: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Nyoto login\nAddress: ${loginUrl}\nEmail: ${result.email}${result.phone ? `\nMobile: +${result.phone}` : ''}\nPassword: ${result.password}`;
  return (
    <div role="status" className="rounded-xl border border-[#cfe7d4] bg-[#eef8f0] p-4 text-sm">
      <p className="font-semibold text-[#1f6b34]">Login ready for {result.name}</p>
      <pre className="mt-2 whitespace-pre-wrap break-all rounded-lg bg-white p-3 font-mono text-[13px]">{text}</pre>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* copy by hand */ } }}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? 'Copied' : 'Copy login details'}
        </Button>
        <span className="text-xs text-mute">This password is shown only now. Ask them to change it under Account after the first login.</span>
      </div>
    </div>
  );
}

const err = (m?: string) => (m ? <p role="alert" className="rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{m}</p> : null);

function Check3({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-white p-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4.5 accent-[#b0245f]" />
      <span className="text-sm"><span className="block font-semibold">{label}</span><span className="block text-xs text-mute">{hint}</span></span>
    </label>
  );
}

export function CreateAccountForm({ isSuper, loginUrl }: { isSuper: boolean; loginUrl: string }) {
  const [state, action, pending] = useActionState<LoginResult, FormData>(createAccount, undefined);
  const [kind, setKind] = useState('family');
  return (
    <form action={action} className="space-y-4 px-5 py-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Their name"><Input name="name" required placeholder="Anil Sharma" /></Field>
        <Field label="Their email"><Input name="email" type="email" required placeholder="anil@example.com" /></Field>
        <Field label="Their mobile number" hint="Optional. They can log in with it."><Input name="phone" type="tel" inputMode="tel" placeholder="98765 43210" /></Field>
        <Field label="Type of account">
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="family">A family (own event)</option>
            <option value="partner">A planner or printer (many clients)</option>
          </Select>
        </Field>
        {kind === 'partner' ? <Field label="Business name"><Input name="orgName" placeholder="Shagun Events" /></Field> : <Field label="Event limit" hint="0 means no limit"><Input name="maxEvents" type="number" min={0} defaultValue={2} /></Field>}
        {kind === 'partner' ? <Field label="Event limit" hint="0 means no limit"><Input name="maxEvents" type="number" min={0} defaultValue={0} /></Field> : null}
        <Field label="Password" hint="Leave empty to generate one"><Input name="password" type="text" autoComplete="off" placeholder="Generated for you" /></Field>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">What they can use</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          <Check3 name="featCollect" label="Guest documents" hint="Ask guests for ID, tickets and photos" defaultChecked />
          <Check3 name="featAi" label="AI card designs" hint="Uses your OpenAI credit" />
          <Check3 name="featWa" label="Automatic WhatsApp sending" hint="Needs the WhatsApp API connected" />
        </div>
      </fieldset>
      {isSuper ? (
        <Field label="Plan">
          <Select name="billingMode" defaultValue="beta_free">
            <option value="beta_free">Free beta</option>
            <option value="list">List price</option>
            <option value="discount">Partner discount</option>
            <option value="commission">Partner commission</option>
          </Select>
        </Field>
      ) : <input type="hidden" name="billingMode" value="beta_free" />}
      {err(state?.error)}
      {state?.login ? <LoginBox result={state.login} loginUrl={loginUrl} /> : null}
      <Button type="submit" variant="primary" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Create login</Button>
    </form>
  );
}

export function ResetPasswordButton({ orgId, loginUrl }: { orgId: string; loginUrl: string }) {
  const [state, action, pending] = useActionState<LoginResult, FormData>(resetAccountPassword, undefined);
  return (
    <form action={action} className="w-full">
      <input type="hidden" name="id" value={orgId} />
      <Button type="submit" size="sm" variant="outline" disabled={pending} title="Sets a new one-time password">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} New password
      </Button>
      {err(state?.error)}
      {state?.login ? <div className="mt-2"><LoginBox result={state.login} loginUrl={loginUrl} /></div> : null}
    </form>
  );
}

export function CreateManagerForm({ loginUrl }: { loginUrl: string }) {
  const [state, action, pending] = useActionState<LoginResult, FormData>(createManager, undefined);
  return (
    <form action={action} className="space-y-3 px-5 py-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input name="name" required placeholder="Priya Shah" /></Field>
        <Field label="Email"><Input name="email" type="email" required placeholder="priya@example.com" /></Field>
      </div>
      {err(state?.error)}
      {state?.login ? <LoginBox result={state.login} loginUrl={loginUrl} /> : null}
      <Button type="submit" variant="primary" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Create manager login</Button>
    </form>
  );
}
