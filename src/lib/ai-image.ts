import { getSetting } from './settings';
import fs from 'node:fs/promises';
import path from 'node:path';
import { filePath } from './db';
import { newId } from './ids';
import { getSharp } from './imaging/fonts';

export const aiEnabled = () => !!getSetting('ai.openai_key');

export const AI_STYLES = [
  { key: 'floral', name: 'Indian florals', prompt: 'traditional Indian wedding card art with marigold and rose garlands, paisley motifs and a fine gold border' },
  { key: 'royal', name: 'Royal palace', prompt: 'royal Mughal palace arches, jharokha windows, ornate gold filigree border, rich and regal' },
  { key: 'mandala', name: 'Gold mandala', prompt: 'intricate gold mandala and rangoli patterns, symmetrical, elegant temple-inspired ornament' },
  { key: 'watercolor', name: 'Soft watercolour', prompt: 'delicate watercolour flowers and leaves around the edges, soft washes, romantic and airy' },
  { key: 'minimal', name: 'Modern minimal', prompt: 'modern minimalist design with thin line-art botanical sprigs in the corners, lots of calm space' },
  { key: 'beach', name: 'Destination', prompt: 'destination wedding feel, subtle tropical leaves and sunset gradients, relaxed and elegant' },
] as const;

export type AiTone = 'light' | 'dark' | 'auto';

export type PromptOptions = {
  /** The person's own description. When present it leads the prompt. */
  prompt?: string;
  /** Optional style starter (one of AI_STYLES). */
  style?: string;
  tone?: AiTone;
  colors?: string;
  notes?: string;
  /** Add our layout rule: calm empty centre, no text. On by default, since names are added by the app. */
  keepCentreClear?: boolean;
  /** 'complete': the picture is the whole invitation, with its own text. We only add each guest's name. */
  mode?: 'artwork' | 'complete';
};

export function buildPrompt(o: PromptOptions): string {
  const parts: string[] = [];
  const own = o.prompt?.trim();
  const style = AI_STYLES.find((s) => s.key === o.style);
  if (own) parts.push(own);
  else parts.push('A vertical wedding invitation card background, portrait orientation.');
  if (style) parts.push(`Style: ${style.prompt}.`);
  if (o.tone === 'dark') parts.push('Deep, dark background with gold or light ornaments.');
  if (o.tone === 'light') parts.push('Light, bright background.');
  if (o.colors?.trim()) parts.push(`Main colours: ${o.colors.trim()}.`);
  if (o.notes?.trim()) parts.push(o.notes.trim());
  if (own && !/portrait|vertical/i.test(own)) parts.push('Portrait orientation.');
  if (o.mode === 'complete') {
    parts.push('Leave one plain, empty area without decoration or text, about 70% of the card width, in the lower third, where a guest name will be written later.');
  } else if (o.keepCentreClear !== false) {
    parts.push(
      'Decoration only around the border, the top and the corners. Keep a large, calm, evenly coloured empty area in the centre for text. ' +
        'Absolutely no text, no letters, no numbers, no words, no logos, no watermarks and no people.',
    );
  }
  return parts.join(' ');
}

/** Calls the OpenAI Images API and returns JPEG-ready image buffers. */
export async function generateBackgrounds(prompt: string, n: number, quality: 'low' | 'medium' | 'high' = 'medium'): Promise<Buffer[]> {
  const key = getSetting('ai.openai_key');
  if (!key) throw new Error('AI cards are not switched on yet. Add OPENAI_API_KEY to the server settings.');
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: getSetting('ai.image_model') || 'gpt-image-1',
        prompt,
        n,
        size: '1024x1536',
        quality,
      }),
      signal: AbortSignal.timeout(170_000),
    });
  } catch {
    throw new Error('The image service did not respond in time. Try again in a minute.');
  }
  if (!res.ok) {
    if (res.status === 401) throw new Error('The OpenAI key was not accepted. Check the key under Admin, Settings, AI pictures.');
    if (res.status === 429) throw new Error('The OpenAI account is out of credit or is being rate limited. Try again later.');
    if (res.status === 400) throw new Error('The image service refused that description. Try a simpler style or remove the extra notes.');
    throw new Error('The image service had a problem. Try again in a minute.');
  }
  const body = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
  const out: Buffer[] = [];
  for (const d of body.data ?? []) {
    if (d.b64_json) out.push(Buffer.from(d.b64_json, 'base64'));
    else if (d.url && /^https:\/\//.test(d.url)) out.push(Buffer.from(await (await fetch(d.url)).arrayBuffer()));
  }
  if (!out.length) throw new Error('The image service returned no picture. Try again.');
  return out;
}

const ID_RE = /^[a-z0-9]{16}$/;
const tmpRel = (userId: string, id: string) => `ai-tmp/${userId}/${id}.jpg`;

/** Generated pictures wait here (per user) until one is chosen for an event. */
export async function saveAiTemp(userId: string, buf: Buffer): Promise<string> {
  const sharp = await getSharp();
  const id = newId();
  const full = filePath(tmpRel(userId, id));
  await fs.mkdir(path.dirname(full), { recursive: true });
  await sharp(buf).jpeg({ quality: 90, mozjpeg: true }).toFile(full);
  // tidy up anything older than a day
  const dir = path.dirname(full);
  for (const f of await fs.readdir(dir).catch(() => [] as string[])) {
    const st = await fs.stat(path.join(dir, f)).catch(() => null);
    if (st && Date.now() - st.mtimeMs > 24 * 3600 * 1000) await fs.rm(path.join(dir, f), { force: true });
  }
  return id;
}

export async function readAiTemp(userId: string, id: string): Promise<Buffer | null> {
  if (!ID_RE.test(id)) return null;
  try {
    return await fs.readFile(filePath(tmpRel(userId, id)));
  } catch {
    return null;
  }
}
