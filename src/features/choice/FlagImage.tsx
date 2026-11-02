import { flagRatio, flagSrc } from './display.ts';

/**
 * A flag at its official proportions: never stretched nor cropped. It fits the height given by
 * the `--flag-h` CSS variable of its container and the available width.
 * `alt` never names the country (that would give the answer away).
 */
export function FlagImage({ countryId, alt }: { countryId: string; alt: string }) {
  const ratio = flagRatio(countryId);
  return (
    <img
      className="flag"
      src={flagSrc(countryId)}
      alt={alt}
      draggable={false}
      style={{ aspectRatio: String(ratio), width: `min(100%, calc(var(--flag-h) * ${ratio}))` }}
    />
  );
}
