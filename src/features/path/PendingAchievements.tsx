import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Achievement } from './achievements.ts';
import { AchievementBanner } from './AchievementBanner.tsx';

/**
 * Achievements never shown (the app was closed, or a game left, before its end screen), on the
 * path. They are recognised as soon as they are shown (`onShown`), so leaving the banner unanswered
 * never shows them again; the banner keeps what it showed until it is closed.
 */
export function PendingAchievements({
  pending,
  onShown,
  onPassport,
  onSound,
}: {
  pending: readonly Achievement[];
  onShown: (achievements: readonly Achievement[]) => void;
  onPassport: () => void;
  onSound: (kind: 'stamp' | 'gold', options: { readonly immediate: boolean }) => void;
}) {
  const [shown, setShown] = useState(pending);
  // A new pending list (not the empty one after recognising these) replaces what is shown.
  const [last, setLast] = useState(pending);
  if (pending !== last) {
    setLast(pending);
    if (pending.length > 0) setShown(pending);
  }
  const shownRef = useRef(onShown);
  useLayoutEffect(() => {
    shownRef.current = onShown;
  });
  useEffect(() => {
    if (shown.length > 0) shownRef.current(shown);
  }, [shown]);

  if (shown.length === 0) return null;
  return (
    <AchievementBanner
      achievements={shown}
      onPassport={() => {
        setShown([]);
        onPassport();
      }}
      onClose={() => setShown([])}
      onSound={onSound}
    />
  );
}
