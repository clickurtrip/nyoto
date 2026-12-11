import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getEventFor } from '@/lib/access';
import { db } from '@/lib/db';
import { guests } from '@/lib/schema';
import { guestVars, SAMPLE_GUEST } from '@/lib/tokens';
import { fontFaceCss, fontFamilies } from '@/lib/imaging/webfonts';
import { ensureDesignBg, getDesign } from '@/lib/imaging/designs';
import { parseLayers } from '@/lib/imaging/render';
import { FONT_KEYS, FONTS } from '@/lib/imaging/fonts';
import { BUILTIN_TEMPLATES } from '@/lib/imaging/templates';
import { staleCount } from '@/lib/imaging/store';
import { TOKEN_HELP } from '@/lib/tokens';
import { aiEnabled } from '@/lib/ai-image';
import { DesignStudio } from '@/components/design-studio';

export const metadata: Metadata = { title: 'Card design' };

export default async function DesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const got = await getEventFor(id);
  if (!got) notFound();
  const found = getDesign(id);
  if (!found) notFound();
  // Puts a built-in or plain picture back if it went missing; tells the family when an uploaded one is gone.
  const bgState = await ensureDesignBg(found);
  const design = getDesign(id) ?? found;
  const gs = db.select({ id: guests.id, name: guests.name, pax: guests.pax, groupName: guests.groupName, family: guests.family }).from(guests).where(eq(guests.eventId, id)).limit(60).all();
  const total = db.select({ id: guests.id }).from(guests).where(eq(guests.eventId, id)).all().length;
  const vars: Record<string, Record<string, string>> = { sample: guestVars(got.event, SAMPLE_GUEST) };
  for (const g of gs) vars[g.id] = guestVars(got.event, g);
  return (
    <DesignStudio
      eventId={id}
      design={{ source: design.source, width: design.width, height: design.height, rev: design.rev, layers: parseLayers(design.layers) }}
      sampleGuests={gs.map((g) => ({ id: g.id, name: g.name }))}
      bgFile={design.bgFile}
      bgMissing={bgState === 'missing'}
      guestVars={vars}
      fontCss={fontFaceCss()}
      families={fontFamilies()}
      totalGuests={total}
      stale={staleCount(id)}
      gen={{ status: got.event.genStatus, done: got.event.genDone, total: got.event.genTotal, error: got.event.genError }}
      aiEnabled={aiEnabled()}
      templates={BUILTIN_TEMPLATES.map((t) => ({ key: t.key, name: t.name }))}
      fonts={FONT_KEYS.map((k) => ({ key: k, label: FONTS[k].label }))}
      tokens={TOKEN_HELP}
    />
  );
}
