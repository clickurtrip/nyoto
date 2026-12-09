import ExcelJS from 'exceljs';
import { eventGuard } from '@/lib/api';
import { guestsOf } from '@/lib/events';
import { APP_URL } from '@/lib/config';

export const runtime = 'nodejs';

const when = (ms: number | null) => (ms ? new Date(ms) : null);

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Guests');
  ws.columns = [
    { header: 'Name', key: 'name', width: 34 },
    { header: 'WhatsApp number', key: 'phone', width: 18 },
    { header: 'Group', key: 'group', width: 16 },
    { header: 'Address', key: 'address', width: 34 },
    { header: 'Table', key: 'table', width: 10 },
    { header: 'People invited', key: 'pax', width: 14 },
    { header: 'Sent', key: 'sent', width: 12 },
    { header: 'Sent on', key: 'sentAt', width: 18 },
    { header: 'Opened', key: 'opened', width: 10 },
    { header: 'Times opened', key: 'opens', width: 13 },
    { header: 'Reply', key: 'rsvp', width: 12 },
    { header: 'People coming', key: 'rsvpPax', width: 14 },
    { header: 'Message from guest', key: 'note', width: 40 },
    { header: 'Replied on', key: 'rsvpAt', width: 18 },
    { header: 'Invitation link', key: 'link', width: 48 },
  ];
  for (const x of guestsOf(g.event.id)) {
    ws.addRow({
      name: x.name,
      phone: x.phone ? `+${x.phone}` : '',
      group: x.groupName ?? '',
      address: x.address ?? '',
      table: x.tableNo ?? '',
      pax: x.family ? 'With Family' : x.pax,
      sent: x.sendStatus === 'sent' ? 'Yes' : 'No',
      sentAt: when(x.sentAt),
      opened: x.openCount > 0 ? 'Yes' : 'No',
      opens: x.openCount,
      rsvp: { pending: 'No reply', yes: 'Coming', no: "Can't come", maybe: 'Maybe' }[x.rsvpStatus],
      rsvpPax: x.rsvpStatus === 'yes' ? x.rsvpPax ?? (x.family ? null : x.pax) : null,
      note: x.rsvpNote ?? '',
      rsvpAt: when(x.rsvpAt),
      link: `${APP_URL}/i/${x.token}`,
    });
  }
  ws.getRow(1).font = { bold: true };
  ws.getColumn('phone').numFmt = '@';
  for (const c of ['sentAt', 'rsvpAt']) ws.getColumn(c).numFmt = 'dd mmm yyyy hh:mm';
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  const safe = g.event.coupleNames.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'guests';
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(safe)}-guests.xlsx"`,
    },
  });
}
