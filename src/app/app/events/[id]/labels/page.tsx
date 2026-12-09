import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventFor } from '@/lib/access';
import { guestsOf } from '@/lib/events';
import { getNumber } from '@/lib/settings';
import { labelsUnlocked } from '@/lib/labels/access';
import { LabelStudio } from '@/components/label-studio';

export const metadata: Metadata = { title: 'Labels' };
export const dynamic = 'force-dynamic';

export default async function LabelsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const gs = guestsOf(id).filter((g) => g.name !== 'Removed guest');
  const groups = [...new Set(gs.map((g) => g.groupName).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));
  return (
    <LabelStudio
      eventId={id}
      groups={groups}
      counts={{
        all: gs.length,
        online: gs.filter((g) => !!g.phone).length,
        offline: gs.filter((g) => !g.phone).length,
        noAddress: gs.filter((g) => !g.address).length,
      }}
      unlocked={labelsUnlocked(got.session)}
      freePages={getNumber('labels.free_pages')}
    />
  );
}
