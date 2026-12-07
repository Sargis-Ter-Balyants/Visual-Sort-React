import type { ReactNode } from 'react';

const shapes = {
  github: (
    <path d="M9 19c-4.3 1.4-4.3-2.4-6-3m12 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.1-1.5 6.1-6.8A5.3 5.3 0 0 0 18.8 5 4.9 4.9 0 0 0 18.7 1S17.5.7 15 2.5a13.4 13.4 0 0 0-7 0C5.5.7 4.3 1 4.3 1A4.9 4.9 0 0 0 4.2 5a5.3 5.3 0 0 0-1.4 3.7c0 5.3 3.1 6.5 6.1 6.8a3.4 3.4 0 0 0-.9 2.6V22" />
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </>
  ),
  moon: <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z" />,
  volume: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />
    </>
  ),
  muted: <path d="M11 5 6 9H3v6h3l5 4zm5 5 5 5m0-5-5 5" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  shuffle: (
    <path d="m17 3 4 4-4 4m0 2 4 4-4 4M3 7h3c2 0 3 1 4.2 3M3 17h3c5.5 0 6-10 11-10h4m-8.7 7c1.2 2 2.6 3 4.7 3h4" />
  ),
  play: <path d="m8 5 12 7-12 7z" fill="currentColor" strokeLinejoin="round" />,
  pause: <path d="M9 5v14m6-14v14" strokeWidth="2.8" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  reset: <path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7" />,
  step: (
    <>
      <path d="m6 6 9 6-9 6z" />
      <path d="M18 6v12" />
    </>
  ),
  activity: <path d="M3 12h4l3-7 4 14 3-7h4" />,
  chart: <path d="M4 20h16M7 16v-4m5 4V7m5 9V4" />,
  code: <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-14-2 18" />,
  book: (
    <path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14" />
  ),
  check: <path d="m5 12 4 4L19 6" />,
  diagonal: <path d="M7 17 17 7M7 7h10v10" />,
  sliders: <path d="M4 7h8m4 0h4M4 17h4m4 0h8m-8-13v6M8 14v6" />,
} satisfies Record<string, ReactNode>;

export function Icon({
  name,
  size = 18,
}: {
  name: keyof typeof shapes;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  );
}
