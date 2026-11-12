/**
 * The app's icons (S7 Expedición): one closed set of 24 px stroke icons drawn with `currentColor`,
 * so they take the colour of their text. Decorative by default; give a `label` when the icon is
 * the only content that names something.
 */
export type IconName =
  | 'compass'
  | 'pin'
  | 'shape'
  | 'flag'
  | 'capital'
  | 'mix'
  | 'check'
  | 'lock'
  | 'star'
  | 'review'
  | 'exam'
  | 'arcade'
  | 'passport'
  | 'close'
  | 'alert'
  | 'replay';

const PATHS: Readonly<Record<IconName, string>> = {
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11zM12 7.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  shape: 'M5 9l5-5 4 3 5-1-1 6 2 4-6 4-4-2-5 1 1-5z',
  flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
  capital: 'M4 20h16M6 17v-6M10 17v-6M14 17v-6M18 17v-6M3 11h18L12 4z',
  mix: 'M4 7h4l8 10h4M4 17h4l2.5-3.1M13.5 10.1 16 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
  replay: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  lock: 'M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  review: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  exam: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
  arcade:
    'M8 7h8a5.5 5.5 0 0 1 0 11H8A5.5 5.5 0 0 1 8 7zM7.5 11v3M6 12.5h3M15.5 12h.01M17.5 13.5h.01',
  close: 'M6 6l12 12M18 6L6 18',
  alert: 'M12 7v6M12 17h.01',
  passport:
    'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 16h6',
};

export function Icon({
  name,
  size = 24,
  label,
  strokeWidth = 2.2,
}: {
  name: IconName;
  size?: number;
  /** Accessible name; without it the icon is hidden from assistive technology. */
  label?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
