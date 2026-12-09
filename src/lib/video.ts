/** Recognises the video links we support and turns them into something a guest's page can play. */
export type VideoInfo =
  | { kind: 'youtube'; id: string; label: string }
  | { kind: 'drive'; id: string; label: string; embed: string }
  | { kind: 'vimeo'; id: string; label: string; embed: string }
  | { kind: 'direct'; label: string; src: string };

const YT_ID = /^[\w-]{11}$/;

export function parseVideo(raw: string | null | undefined): VideoInfo | null {
  const text = (raw || '').trim();
  if (!text) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, '').toLowerCase();

  if (host === 'youtu.be') {
    const id = u.pathname.split('/')[1] || '';
    return YT_ID.test(id) ? { kind: 'youtube', id, label: 'YouTube' } : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    const id = u.searchParams.get('v') || (['shorts', 'embed', 'live', 'v'].includes(parts[0]) ? parts[1] : '') || '';
    return YT_ID.test(id) ? { kind: 'youtube', id, label: 'YouTube' } : null;
  }
  if (host === 'drive.google.com' || host === 'docs.google.com') {
    const m = u.pathname.match(/\/file\/d\/([\w-]{10,})/);
    const id = m?.[1] || u.searchParams.get('id') || '';
    if (!/^[\w-]{10,}$/.test(id) || u.pathname.includes('/folders/')) return null;
    return { kind: 'drive', id, label: 'Google Drive', embed: `https://drive.google.com/file/d/${id}/preview` };
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = u.pathname.split('/').filter(Boolean).filter((x) => x !== 'video');
    const id = parts.find((x) => /^\d{5,}$/.test(x));
    if (!id) return null;
    const hash = parts.find((x) => /^[0-9a-f]{8,}$/i.test(x) && x !== id) || u.searchParams.get('h') || '';
    return { kind: 'vimeo', id, label: 'Vimeo', embed: `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ''}` };
  }
  if (u.protocol === 'https:' && /\.(mp4|m4v|mov|webm)$/i.test(u.pathname)) return { kind: 'direct', label: 'Video file', src: u.toString() };
  return null;
}

export const VIDEO_HELP =
  'Paste a YouTube, Google Drive or Vimeo link, or a direct link to an .mp4 file. Drive files must be shared as "Anyone with the link". Folder links do not work.';
