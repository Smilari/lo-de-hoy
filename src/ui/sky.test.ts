import { describe, expect, it } from 'vitest';
import { mix, skyAt, skyStyle } from './sky';

/** WCAG relative luminance, to check white text stays readable on the panel. */
function luminance(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

describe('sky', () => {
  it('mixes colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#102030', '#102030', 0.3)).toBe('#102030');
  });

  it('is the same at midnight from either side and changes gradually', () => {
    expect(skyAt(0)).toEqual(skyAt(24));
    expect(skyAt(-1)).toEqual(skyAt(23));
    const a = skyAt(12);
    const b = skyAt(12 + 5 / 60);
    expect(a.top).not.toBe(skyAt(7).top);
    expect(Math.abs(luminance(a.top) - luminance(b.top))).toBeLessThan(0.01);
  });

  it('shows stars at night only, and moves the sun east to west', () => {
    expect(skyAt(2).stars).toBeGreaterThan(0.8);
    expect(skyAt(12).stars).toBe(0);
    expect(skyAt(7).glowX).toBeGreaterThan(skyAt(17).glowX);
    expect(skyAt(13).glowY).toBeLessThan(skyAt(7).glowY);
  });

  it('keeps white text readable at every hour', () => {
    for (let h = 0; h < 24; h += 0.25) {
      const sky = skyAt(h);
      for (const colour of [sky.top, sky.bottom]) {
        expect((1.05 / (luminance(colour) + 0.05)).toFixed(1)).toSatisfy(
          (ratio: string) => Number(ratio) >= 4.5,
        );
      }
    }
  });

  it('turns into CSS custom properties', () => {
    expect(skyStyle(skyAt(12))).toMatchObject({ '--sky-stars': '0', '--sky-glow-x': '56%' });
  });
});
