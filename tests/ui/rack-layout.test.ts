import { expect, test } from 'vitest';
import { rackLayout, TILE_H, TILE_W, GAP } from '../../src/ui/rack-layout';

const size = (count: number, l: { columns: number; scale: number }) => ({
  width: l.columns * (TILE_W * l.scale + GAP),
  height: Math.ceil(count / l.columns) * (TILE_H * l.scale + GAP),
});

test.each([
  ['Handy', 844, 336], ['kleines Handy', 667, 320], ['Handy mit Browserleiste', 740, 250], ['PC', 1280, 700],
])('%s: üblicher Stapel passt in voller Größe', (_n, width, height) => {
  const l = rackLayout(14, width, height);
  expect(l.scale).toBe(1);
  expect(size(14, l).height).toBeLessThanOrEqual(height);
  expect(size(14, l).width).toBeLessThanOrEqual(width * 0.35);
});
test.each([[844, 336], [667, 320], [740, 250]])('großer Stapel bleibt bei %i×%i sichtbar und lässt Platz für den Tisch', (width, height) => {
  for (const count of [25, 40, 53]) {
    const l = rackLayout(count, width, height);
    expect(size(count, l).height).toBeLessThanOrEqual(height);
    expect(size(count, l).width).toBeLessThanOrEqual(width * 0.46);
  }
});
test('leerer Stapel', () => expect(rackLayout(0, 844, 336).columns).toBeGreaterThan(0));
test.each([1.2, 1.4])('Steingröße %f: auch ein großer Stapel bleibt sichtbar', (tile) => {
  for (const [width, height] of [[844, 336], [667, 320], [740, 250]] as const) {
    for (const count of [14, 30, 53]) {
      const { columns, scale } = rackLayout(count, width, height, tile);
      expect(Math.ceil(count / columns) * (TILE_H * tile * scale + GAP)).toBeLessThanOrEqual(height);
      expect(columns * (TILE_W * tile * scale + GAP)).toBeLessThanOrEqual(width * 0.46);
    }
  }
});
