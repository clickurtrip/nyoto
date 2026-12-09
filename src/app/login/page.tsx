import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth-shell';
import { LoginForm } from '@/components/auth-forms';
import { getSession } from '@/lib/auth';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage() {
  if (await getSession()) redirect('/app');
  return (
    <AuthShell title="Welcome back" sub="Log in to manage your invitations.">
      <LoginForm />
    </AuthShell>
  );
}
