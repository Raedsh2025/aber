import { describe, expect, it } from 'vitest';
import { matchManifest, type ManifestRow } from './manifest';

const row = (t: string, loaded: boolean, arrived: boolean): ManifestRow => ({
  id: t,
  trackingNumber: t,
  weightKg: 1,
  status: 'received',
  loaded,
  arrived,
});

describe('matchManifest', () => {
  it('finds shipments loaded but not scanned at arrival', () => {
    const s = matchManifest([row('A', true, true), row('B', true, false), row('C', false, false)]);
    expect(s).toEqual({ assigned: 3, loaded: 2, arrived: 1, notLoaded: ['C'], missing: ['B'] });
  });
  it('does not treat returned shipments as outstanding trip cargo', () => {
    const returned = { ...row('R', false, false), status: 'returned' as const };
    const summary = matchManifest([row('A', true, true), returned]);
    expect(summary.assigned).toBe(2);
    expect(summary.notLoaded).toEqual([]);
    expect(summary.missing).toEqual([]);
  });

  it('reports nothing missing when all arrived', () => {
    expect(matchManifest([row('A', true, true)]).missing).toEqual([]);
  });
});
