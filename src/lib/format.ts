import type { Ceremony, EventMessageVars } from './types';

export function parseCeremonies(json: string | null | undefined): Ceremony[] {
  try {
    const v = JSON.parse(json || '[]');
    return Array.isArray(v) ? (v as Ceremony[]) : [];
  } catch {
    return [];
  }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseYmd(d: string | null | undefined) {
  if (!d) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (!m) return null;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/** 1 January 2027 */
export function dateMedium(d: string | null | undefined): string {
  const dt = parseYmd(d);
  return dt ? `${dt.getUTCDate()} ${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}` : '';
}

/** Friday, 1 January 2027 */
export function dateLong(d: string | null | undefined): string {
  const dt = parseYmd(d);
  return dt ? `${DAYS[dt.getUTCDay()]}, ${dateMedium(d)}` : '';
}

export function paxText(pax: number, family = false): string {
  if (family) return 'With Family (All)';
  if (pax <= 1) return '';
  return `${pax} persons`;
}

export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '');
}

/** WhatsApp text uses single braces: {name}, {link}, ... */
export function fillMessage(template: string, v: EventMessageVars): string {
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in v ? (v as unknown as Record<string, string>)[k] : m));
}

export const DEFAULT_MESSAGE =
  'Dear {name},\n\nWith the blessings of the almighty, we joyfully invite you and your family to the wedding of {couple}.\n\nYour personal invitation is here:\n{link}\n\nPlease let us know if you can join us. We would be delighted to see you.\n\n{host}';

/** wa.me link that opens a chat with the business number with the guest's code typed in. */
export function rsvpChatUrl(number: string, token: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(`RSVP ${token}`)}`;
}

export function whatsappUrl(phone: string, text: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function timeAgo(ms: number | null | undefined, now = Date.now()): string {
  if (!ms) return '';
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function daysUntil(ymd: string | null | undefined, now = new Date()): number | null {
  const dt = parseYmd(ymd);
  if (!dt) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((dt.getTime() - today) / 86400000);
}
