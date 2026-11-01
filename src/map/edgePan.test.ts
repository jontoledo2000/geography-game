import { describe, expect, it } from 'vitest';
import { edgePanArmed, edgePanStep, edgePanVelocity, type Area } from './edgePan.ts';

const area: Area = { x0: 0, y0: 80, x1: 400, y1: 700 };
const M = 40;
const V = 600;

describe('edgePanVelocity', () => {
  it('is zero away from the edges', () => {
    expect(edgePanVelocity([200, 400], area, M, V)).toEqual([0, 0]);
  });

  it('moves the camera so more of the map shows on that side, at full speed on the edge', () => {
    expect(edgePanVelocity([0, 400], area, M, V)).toEqual([V, 0]);
    expect(edgePanVelocity([400, 400], area, M, V)).toEqual([-V, 0]);
    expect(edgePanVelocity([200, 80], area, M, V)).toEqual([0, V]);
    expect(edgePanVelocity([200, 700], area, M, V)).toEqual([0, -V]);
  });

  it('is proportional to the depth into the zone and capped beyond the edge', () => {
    expect(edgePanVelocity([20, 400], area, M, V)).toEqual([V / 2, 0]);
    expect(edgePanVelocity([-50, 400], area, M, V)).toEqual([V, 0]);
  });

  it('works on both axes in a corner', () => {
    expect(edgePanVelocity([0, 700], area, M, V)).toEqual([V, -V]);
  });

  it('measures from the usable area, not the viewport (insets)', () => {
    expect(edgePanVelocity([200, 90], area, M, V)[1]).toBeGreaterThan(0);
    expect(edgePanVelocity([200, 130], area, M, V)).toEqual([0, 0]);
  });
});

describe('edgePanArmed', () => {
  it('does not arm while the pointer starts inside an edge zone', () => {
    expect(edgePanArmed(false, [10, 400], area, M)).toBe(false);
  });

  it('arms once the pointer has been outside the zones, and stays armed', () => {
    const armed = edgePanArmed(false, [200, 400], area, M);
    expect(armed).toBe(true);
    expect(edgePanArmed(armed, [10, 400], area, M)).toBe(true);
  });
});

describe('edgePanStep', () => {
  it('integrates the velocity over the frame time, at most 50 ms', () => {
    expect(edgePanStep([600, -300], 16)).toEqual([9.6, -4.8]);
    expect(edgePanStep([600, 0], 200)).toEqual([30, 0]);
    expect(edgePanStep([600, 0], -5)).toEqual([0, 0]);
  });
});
