'use client';
import { useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { saveVideoAction } from '@/app/app/actions';
import { Button, Card, CardHeader } from '@/components/ui';
import { toast } from '@/components/toast';
import { parseVideo, VIDEO_HELP } from '@/lib/video';
import { VideoGuide } from '@/components/video-guide';

export function VideoCard({ eventId, initial }: { eventId: string; initial: string }) {
  const [url, setUrl] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  const info = parseVideo(url);
  const save = (value: string) => start(async () => {
    setErr('');
    const r = await saveVideoAction(eventId, value);
    if (r?.error) { setErr(r.error); return; }
    setSaved(value.trim());
    toast(value.trim() ? 'Video saved' : 'Video removed');
  });
  return (
    <Card>
      <CardHeader title="Invitation video" hint="Every guest sees this video on their own invitation page." />
      <div className="space-y-4 p-5 text-[15px]">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Video link</span>
          <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/…"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" />
        </label>
        {url.trim() ? (
          info
            ? <p className="text-sm text-mute">Recognised as {info.label}. {info.kind === 'youtube' || info.kind === 'direct' ? 'You will see who started and finished watching.' : 'You will see who tapped play. Finishing is not tracked for this kind of link.'}</p>
            : <p className="text-sm font-medium text-[#a3202a]">That does not look like a supported video link.</p>
        ) : <p className="text-sm text-mute">{VIDEO_HELP}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending || url.trim() === saved || (!!url.trim() && !info)} onClick={() => save(url)}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null} Save video
          </Button>
          {saved ? <Button type="button" variant="outline" disabled={pending} onClick={() => { setUrl(''); save(''); }}>Remove video</Button> : null}
          {saved ? <a href={saved} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center px-3 text-sm font-semibold underline">Open the video</a> : null}
        </div>
        {err ? <p role="alert" className="text-sm font-medium text-[#a3202a]">{err}</p> : null}
        <VideoGuide />
      </div>
    </Card>
  );
}
