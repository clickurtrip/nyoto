import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth-shell';
import { SignupForm } from '@/components/auth-forms';
import { getSession } from '@/lib/auth';
import { getBool } from '@/lib/settings';
import { LinkButton } from '@/components/ui';

export const metadata: Metadata = { title: 'Create your account' };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  if (await getSession()) redirect('/app');
  const { type } = await searchParams;
  if (!getBool('access.signup_open')) {
    return (
      <AuthShell title="Sign-ups are by invitation" sub="We are inviting a few families and planners first.">
        <p className="text-sm text-mute">If someone gave you a login, use it to sign in. Otherwise ask them to set up an account for you.</p>
        <LinkButton href="/login" variant="primary" className="mt-4 w-full">Go to log in</LinkButton>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Create your account" sub="Free while we are in early access. No card needed.">
      <SignupForm initialKind={type === 'partner' ? 'partner' : 'family'} />
    </AuthShell>
  );
}
