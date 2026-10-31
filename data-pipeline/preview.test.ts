import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { europe } from '../src/data/europe.ts';
import { previewUrl, renderPreview } from './preview.ts';

describe('visual preview', () => {
  it('is up to date with the dataset (run `npm run data:preview` after a build)', () => {
    expect(readFileSync(previewUrl, 'utf8') === renderPreview(europe)).toBe(true);
  });

  it('draws and labels every country', () => {
    const svg = renderPreview(europe);
    for (const c of europe.countries) {
      expect(svg, c.id).toContain(`<path id="${c.id}"`);
      expect(svg, c.id).toContain(`>${c.id}</text>`);
    }
  });
});
