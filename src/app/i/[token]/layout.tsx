import { headers } from 'next/headers';
import { loadInvite } from '@/lib/public';
import { isPerson, recordOpen } from '@/lib/opens';

/**
 * Counts an open when the guest's page is served, whatever is or is not shown on the page
 * (reply question hidden, video, photos) and even if the guest's browser never runs our scripts.
 */
export default async function InviteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const h = await headers();
    if (isPerson(h)) {
      const inv = loadInvite(token);
      if (inv) recordOpen(inv.guest.id, h.get('user-agent'));
    }
  } catch {
    // Counting must never stop the invitation from showing.
  }
  return children;
}
