'use client';
import { useState } from 'react';

type Way = { id: string; tab: string; intro: string; open?: { href: string; label: string }; steps: string[]; note?: string };

const WAYS: Way[] = [
  {
    id: 'phone', tab: 'On my phone (YouTube)',
    intro: 'Best for most people. Your video is stored on YouTube, so it plays smoothly for every guest. It stays hidden from search.',
    steps: [
      'Open the YouTube app. If you do not have it, install it from the Play Store or App Store, then sign in with your Gmail. No Gmail? Make one free at accounts.google.com.',
      'Tap the + button at the bottom of the screen, then tap Video. Allow access to your photos if the phone asks.',
      'Pick your invitation video from the gallery, then tap Next.',
      'Type a title, for example "Aisha and Sam wedding invitation".',
      'Find Visibility and choose Unlisted. Do not choose Private, because guests would not be able to watch it.',
      'Tap Upload. Keep the app open on Wi-Fi until it finishes. A long video can take several minutes.',
      'Tap You at the bottom, then Your videos, and open the video you just uploaded.',
      'Tap Share, then Copy link.',
      'Come back to this page, paste the link in the box above and press Save video.',
    ],
    note: 'YouTube may ask you to verify your phone number the first time. Follow what it asks and then try the upload again.',
  },
  {
    id: 'computer', tab: 'On a computer (YouTube)',
    intro: 'Same result as the phone way, with bigger buttons. Good if the video file is on your laptop.',
    open: { href: 'https://studio.youtube.com', label: 'Open YouTube Studio' },
    steps: [
      'Open YouTube Studio with the button above and sign in with your Gmail.',
      'Click Create at the top right, then Upload videos.',
      'Drag your video into the window, or click Select files and choose it.',
      'Type a title. When it asks "Is this video made for kids?", choose No, it is not made for kids.',
      'Click Next until you reach the Visibility step.',
      'Choose Unlisted. Do not choose Private.',
      'Wait until the upload says it is finished, then click Save or Publish.',
      'Click Copy video link.',
      'Come back to this page, paste the link in the box above and press Save video.',
    ],
  },
  {
    id: 'drive', tab: 'Google Drive',
    intro: 'Works if you already keep the video in Google Drive. Drive sometimes pauses very popular files for a few hours, so YouTube is safer for a big guest list.',
    open: { href: 'https://drive.google.com', label: 'Open Google Drive' },
    steps: [
      'Open Google Drive with the button above and sign in with your Gmail.',
      'Click New, then File upload, and choose your video. Wait for the upload to finish.',
      'Wait a few minutes. Drive needs time to get a new video ready to play.',
      'Right-click the video and choose Share.',
      'Under General access, change "Restricted" to Anyone with the link. Leave the role as Viewer.',
      'Click Copy link, then Done.',
      'Come back to this page, paste the link in the box above and press Save video.',
    ],
    note: 'Share the video itself, not the folder it sits in. A folder link will not work.',
  },
];

const CHECKS = [
  'Open the link you copied in a private or incognito window, or on a friend\'s phone.',
  'If it asks you to sign in, or says the video is private or unavailable, go back and set the sharing to Unlisted (YouTube) or Anyone with the link (Drive).',
  'Tap the play tile on a guest\'s invitation page and watch the first few seconds.',
];

export function VideoGuide() {
  const [id, setId] = useState('phone');
  const way = WAYS.find((w) => w.id === id)!;
  return (
    <details className="group rounded-xl border border-line bg-[#fdf8fb]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-3 text-[15px] font-semibold">
        How to add your video, step by step
        <span aria-hidden className="text-mute transition-transform group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-4 border-t border-line px-4 py-4">
        <p className="text-sm text-mute">First, have your finished video saved on your phone or computer. Then pick the way that suits you.</p>
        <div role="tablist" aria-label="Where is your video?" className="flex flex-wrap gap-2">
          {WAYS.map((w) => (
            <button key={w.id} type="button" role="tab" aria-selected={w.id === id} onClick={() => setId(w.id)}
              className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${w.id === id ? 'border-rani bg-rani-soft' : 'border-line bg-white hover:bg-[#f9f1f6]'}`}>
              {w.tab}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="space-y-3">
          <p className="text-sm">{way.intro}</p>
          {way.open ? (
            <a href={way.open.href} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-[#f9f1f6]">{way.open.label}</a>
          ) : null}
          <ol className="space-y-2.5">
            {way.steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-[15px] leading-snug">
                <span aria-hidden className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-rani-soft text-xs font-bold">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          {way.note ? <p className="rounded-lg bg-marigold-soft px-3 py-2 text-sm text-[#6b4700]">{way.note}</p> : null}
        </div>
        <div className="border-t border-line pt-4">
          <p className="text-sm font-semibold">Check that it works before you send</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
            {CHECKS.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <p className="mt-3 text-sm text-mute">Tips: keep the video under about 5 minutes so guests watch it to the end, and do not delete it or change its sharing after you send the invitations.</p>
        </div>
      </div>
    </details>
  );
}
