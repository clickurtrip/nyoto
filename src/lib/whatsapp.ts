import crypto from 'node:crypto';
import { IS_PROD } from './config';
import { getSetting } from './settings';

/** WhatsApp Cloud API (Meta). Everything is optional: without these settings the app works through invitation links only.
 *  Values come from Admin > Settings (or the server's environment). They are read every time, so a change applies at once. */
const GRAPH_URL = () => (process.env.WHATSAPP_GRAPH_URL || 'https://graph.facebook.com/v21.0').replace(/\/$/, '');
const TOKEN = () => getSetting('whatsapp.token');
const PHONE_ID = () => getSetting('whatsapp.phone_id');
const VERIFY = () => getSetting('whatsapp.verify_token');
const SECRET = () => getSetting('whatsapp.app_secret');
const NUMBER = () => getSetting('whatsapp.number').replace(/\D/g, '');
const WABA = () => getSetting('whatsapp.waba_id');
export const templateName = () => getSetting('whatsapp.template_name') || 'wedding_invitation';
export const templateLang = () => getSetting('whatsapp.template_lang') || 'en';

/** True when guests can chat with the business number and we can reply. */
export const waReady = () => !!(TOKEN() && PHONE_ID() && NUMBER());

export function waStatus() {
  return {
    ready: waReady(),
    number: NUMBER(),
    hasToken: !!TOKEN(),
    hasPhoneId: !!PHONE_ID(),
    hasVerify: !!VERIFY(),
    hasSecret: !!SECRET(),
    hasWaba: !!WABA(),
    template: templateName(),
    lang: templateLang(),
  };
}

/** wa.me link that opens a chat with the business number, with the guest's code already typed. */
export function rsvpLink(token: string): string | null {
  return NUMBER() ? `https://wa.me/${NUMBER()}?text=${encodeURIComponent(`RSVP ${token}`)}` : null;
}

export function verifyChallenge(mode: string | null, token: string | null, challenge: string | null): string | null {
  return mode === 'subscribe' && VERIFY() && token === VERIFY() && challenge ? challenge : null;
}

/** Checks Meta's signature on the raw request body. Without an app secret, only non-production use is allowed. */
export function verifySignature(raw: string, header: string | null): boolean {
  if (!SECRET()) return !IS_PROD;
  if (!header?.startsWith('sha256=')) return false;
  const want = crypto.createHmac('sha256', SECRET()).update(raw).digest('hex');
  const got = header.slice(7);
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export class WaError extends Error {
  constructor(public code: number, message: string, public status = 0) { super(message); }
  /** Problems that will hit every guest, so a bulk send should stop. */
  get fatal() { return [190, 10, 100, 132001, 132015, 131042, 133010, 368, 131031].includes(this.code); }
}

const FRIENDLY: Record<number, string> = {
  190: 'The WhatsApp access token is wrong or has expired. Create a permanent token in Meta and paste it under Admin, Settings, WhatsApp.',
  131026: 'This number is not on WhatsApp, or could not receive the message.',
  131030: 'Test mode: you can only message numbers added to the allowed list in Meta.',
  131042: 'There is a payment problem on your Meta business account. Add or fix the payment method.',
  131047: 'More than 24 hours since the guest last wrote, so only a template can be sent.',
  131048: 'WhatsApp is limiting messages because of spam reports. Try again later.',
  131049: 'WhatsApp held this message back (this person has received many promotional messages). Try again later.',
  131056: 'Sending too fast to this number. Try again in a little while.',
  132000: 'The template needs a different number of values than the app sent. Re-create it exactly as shown in Guest details.',
  132001: 'The invitation template was not found or is not approved yet in Meta.',
  132005: 'A template value was too long.',
  132012: 'A template value has the wrong format.',
  132015: 'The template is paused by Meta because of low quality. Open WhatsApp Manager.',
  130429: 'Sending too fast for the WhatsApp API. The app will slow down; try again.',
  133010: 'The WhatsApp business number is not registered or verified yet.',
  368: 'Your WhatsApp business account is restricted by Meta. Check WhatsApp Manager.',
};
export const friendlyWaError = (code: number, fallback: string) => FRIENDLY[code] ?? (fallback || `WhatsApp error ${code}`);

async function post(body: unknown): Promise<{ messages?: { id: string }[] }> {
  const res = await fetch(`${GRAPH_URL()}/${PHONE_ID()}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...(body as object) }),
    signal: AbortSignal.timeout(20000),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: { code?: number; message?: string; error_data?: { details?: string } }; messages?: { id: string }[] };
  if (!res.ok) {
    const code = j.error?.code ?? res.status;
    throw new WaError(code, friendlyWaError(code, j.error?.error_data?.details || j.error?.message || `WhatsApp send failed (${res.status})`), res.status);
  }
  return j;
}

/** Template parameters must be single-line and short. */
const clean = (s: string, n = 200) => (s || '').replace(/[\r\n\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, n);

export type InviteVars = { name: string; host: string; couple: string; date: string; venue: string };

/** Sends the approved invitation template: card image on top, guest details in the text, reply buttons below. */
export async function sendInviteTemplate(o: { to: string; imageUrl: string; guestId: string; token: string; vars: InviteVars }): Promise<string> {
  const v = o.vars;
  const j = await post({
    to: o.to,
    type: 'template',
    template: {
      name: templateName(),
      language: { code: templateLang() },
      components: [
        { type: 'header', parameters: [{ type: 'image', image: { link: o.imageUrl } }] },
        { type: 'body', parameters: [v.name, v.host, v.couple, v.date, v.venue].map((t) => ({ type: 'text', text: clean(t) || '-' })) },
        { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: `rsvp:yes:${o.guestId}` }] },
        { type: 'button', sub_type: 'quick_reply', index: '1', parameters: [{ type: 'payload', payload: `rsvp:no:${o.guestId}` }] },
        { type: 'button', sub_type: 'url', index: '2', parameters: [{ type: 'text', text: o.token }] },
      ],
    },
  });
  return j.messages?.[0]?.id ?? '';
}

/** Asks Meta whether the saved settings work: who the number is, its limit, and whether the template is approved. */
export async function checkConnection() {
  const get = async (path: string) => {
    const r = await fetch(`${GRAPH_URL()}/${path}`, { headers: { Authorization: `Bearer ${TOKEN()}` }, signal: AbortSignal.timeout(15000) });
    const j = (await r.json().catch(() => ({}))) as { error?: { code?: number; message?: string } } & Record<string, unknown>;
    if (!r.ok) throw new WaError(j.error?.code ?? r.status, friendlyWaError(j.error?.code ?? r.status, j.error?.message || 'Request failed'));
    return j;
  };
  if (!TOKEN() || !PHONE_ID()) return { ok: false as const, error: 'The access token and phone number ID are not saved yet. Add them under Admin, Settings, WhatsApp.' };
  try {
    const p = await get(`${PHONE_ID()}?fields=display_phone_number,verified_name,quality_rating,name_status,messaging_limit_tier,code_verification_status`);
    let template: { status: string; category?: string; language?: string; reason?: string } | null = null;
    let templateNote = '';
    if (WABA()) {
      const t = (await get(`${WABA()}/message_templates?name=${encodeURIComponent(templateName())}&fields=name,status,category,language,rejected_reason`)) as { data?: { status: string; category?: string; language?: string; rejected_reason?: string }[] };
      const row = (t.data ?? []).find((x) => x.language === templateLang()) ?? t.data?.[0];
      template = row ? { status: row.status, category: row.category, language: row.language, reason: row.rejected_reason } : null;
      if (!row) templateNote = `No template named "${templateName()}" was found.`;
    } else {
      templateNote = 'Add the WhatsApp business account ID in Admin, Settings, to let the app check the template status.';
    }
    return {
      ok: true as const,
      number: String(p.display_phone_number ?? ''),
      name: String(p.verified_name ?? ''),
      nameStatus: String(p.name_status ?? ''),
      quality: String(p.quality_rating ?? ''),
      tier: String(p.messaging_limit_tier ?? ''),
      template, templateNote, templateName: templateName(), templateLang: templateLang(),
    };
  } catch (e) {
    return { ok: false as const, error: (e as Error).message };
  }
}

export async function sendText(to: string, body: string): Promise<void> {
  await post({ to, type: 'text', text: { body: body.slice(0, 4000), preview_url: false } });
}

/** Up to three tap-to-reply buttons. */
export async function sendButtons(to: string, body: string, buttons: { id: string; title: string }[]): Promise<void> {
  await post({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: body.slice(0, 1000) },
      action: { buttons: buttons.slice(0, 3).map((b) => ({ type: 'reply', reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) } })) },
    },
  });
}

/** Downloads a photo or document a guest sent us. */
export async function downloadMedia(mediaId: string): Promise<{ buf: Buffer; mime: string }> {
  const meta = await fetch(`${GRAPH_URL()}/${encodeURIComponent(mediaId)}`, { headers: { Authorization: `Bearer ${TOKEN()}` }, signal: AbortSignal.timeout(15000) });
  if (!meta.ok) throw new Error(`Media lookup failed (${meta.status})`);
  const j = (await meta.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!j.url) throw new Error('Media has no download link');
  if (j.file_size && j.file_size > 12 * 1024 * 1024) throw new Error('too-large');
  const res = await fetch(j.url, { headers: { Authorization: `Bearer ${TOKEN()}` }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Media download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { buf, mime: j.mime_type || res.headers.get('content-type') || '' };
}
