'use client';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { VideoInfo } from '@/lib/video';

type YTPlayer = { destroy: () => void };
type YTApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer };
declare global { interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void } }

function loadYouTube(): Promise<YTApi> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT!); };
    if (!document.querySelector('script[data-yt-api]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.dataset.ytApi = '1';
      document.head.appendChild(s);
    }
  });
}

export function VideoPanel({ token, video, color }: { token: string; video: VideoInfo; color: string }) {
  const [started, setStarted] = useState(false);
  const mount = useRef<HTMLDivElement>(null);
  const sent = useRef({ play: false, end: false });

  const report = (type: 'play' | 'end') => {
    if (sent.current[type]) return;
    sent.current[type] = true;
    fetch(`/api/public/${token}/video`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type }), keepalive: true }).catch(() => {});
  };

  useEffect(() => {
    if (!started || video.kind !== 'youtube') return;
    let player: YTPlayer | null = null;
    let dead = false;
    loadYouTube().then((YT) => {
      if (dead || !mount.current) return;
      const holder = document.createElement('div');
      mount.current.appendChild(holder);
      player = new YT.Player(holder, {
        videoId: video.id, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: { onStateChange: (e: { data: number }) => { if (e.data === 1) report('play'); if (e.data === 0) report('end'); } },
      });
    });
    return () => { dead = true; try { player?.destroy(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const start = () => {
    setStarted(true);
    if (video.kind === 'drive' || video.kind === 'vimeo') report('play');
  };

  return (
    <section aria-label="Invitation video" className="mt-6">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#2a1630] shadow-[0_10px_40px_-12px_rgba(60,20,70,.35)]">
        {!started ? (
          <button type="button" onClick={start} aria-label="Play the invitation video"
            className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"
            style={{
              backgroundImage: video.kind === 'youtube' ? `linear-gradient(rgba(30,10,40,.35),rgba(30,10,40,.55)), url(https://i.ytimg.com/vi/${video.id}/hqdefault.jpg)` : undefined,
              backgroundSize: 'cover', backgroundPosition: 'center',
            }}>
            <span className="flex size-16 items-center justify-center rounded-full text-white shadow-lg transition-transform group-active:scale-95" style={{ background: color }}>
              <Play className="ml-1 size-7" fill="currentColor" aria-hidden />
            </span>
            <span className="text-base font-semibold drop-shadow">Watch our invitation video</span>
          </button>
        ) : video.kind === 'youtube' ? (
          <div ref={mount} className="absolute inset-0 [&_iframe]:size-full" />
        ) : video.kind === 'direct' ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video src={video.src} controls autoPlay playsInline preload="metadata" className="absolute inset-0 size-full bg-black"
            onPlay={() => report('play')} onEnded={() => report('end')} />
        ) : (
          <iframe src={video.embed} title="Invitation video" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="absolute inset-0 size-full border-0" />
        )}
      </div>
    </section>
  );
}
