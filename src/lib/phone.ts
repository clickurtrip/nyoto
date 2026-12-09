/**
 * Phone cleanup for WhatsApp (digits only, with country code, no "+").
 * Defaults to India (+91) for 10-digit numbers.
 */
export type PhoneResult = { ok: true; phone: string } | { ok: false; reason: string };

export function normalizePhone(input: unknown, defaultCountry = '91'): PhoneResult {
  if (input === null || input === undefined) return { ok: false, reason: 'No number' };
  let s = String(input).trim();
  if (!s) return { ok: false, reason: 'No number' };
  // Excel often turns long numbers into 9.19876543210E+11
  if (/^\d+(\.\d+)?e\+\d+$/i.test(s)) s = Number(s).toFixed(0);
  const plus = s.startsWith('+') || s.startsWith('00');
  let d = s.replace(/\D/g, '');
  if (s.startsWith('00')) d = d.replace(/^00/, '');
  if (!d) return { ok: false, reason: 'No digits' };
  if (!plus) {
    if (d.length === 10) d = defaultCountry + d;
    else if (d.length === 11 && d.startsWith('0')) d = defaultCountry + d.slice(1);
    else if (d.length === 12 && d.startsWith(defaultCountry)) {
      /* already has country code */
    }
  }
  if (d.length < 11 || d.length > 15) return { ok: false, reason: 'Looks too short or too long' };
  if (d.startsWith('91') && d.length === 12 && !/^[6-9]/.test(d.slice(2))) {
    return { ok: false, reason: 'Indian mobile numbers start with 6, 7, 8 or 9' };
  }
  return { ok: true, phone: d };
}

export function formatPhone(p: string | null | undefined): string {
  if (!p) return '';
  if (p.startsWith('91') && p.length === 12) return `+91 ${p.slice(2, 7)} ${p.slice(7)}`;
  return `+${p}`;
}
