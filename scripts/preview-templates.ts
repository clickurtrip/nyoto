import fs from 'node:fs/promises';
import path from 'node:path';
import { BUILTIN_TEMPLATES, ensureTemplateBg, CARD_W, CARD_H } from '../src/lib/imaging/templates';
import { renderCard, renderOg } from '../src/lib/imaging/render';

const out = process.argv[2] || './data/preview';
await fs.mkdir(out, { recursive: true });
const event = { coupleNames: 'Priya & Rahul', hostLine: 'With blessings of Mr. & Mrs. Mehta and Mr. & Mrs. Sharma', eventDate: '2027-01-01', venueName: 'The Grand Palace Banquets', venueCity: 'Mumbai', title: 'Priya weds Rahul' };
const guests = [
  { name: 'Mr. & Mrs. Anil Sharma', pax: 4, groupName: 'Family' },
  { name: 'श्रीमती सुनीता वर्मा एवं परिवार', pax: 3, groupName: null },
  { name: 'શ્રી રમેશભાઈ પટેલ પરિવાર', pax: 5, groupName: null },
];
for (const t of BUILTIN_TEMPLATES) {
  const rel = await ensureTemplateBg(t.key);
  const design = { bgFile: rel, width: CARD_W, height: CARD_H, layers: JSON.stringify(t.layers()) };
  for (const [i, g] of guests.entries()) {
    if (i > 0 && t.key !== 'royal') continue;
    const t0 = Date.now();
    const jpg = await renderCard(design, event, g);
    await fs.writeFile(path.join(out, `${t.key}-${i}.jpg`), jpg);
    console.log(t.key, i, jpg.length, 'bytes', Date.now() - t0, 'ms');
    if (i === 0) await fs.writeFile(path.join(out, `${t.key}-og.jpg`), await renderOg(jpg));
  }
}
