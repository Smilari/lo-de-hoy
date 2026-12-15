/**
 * The Today panel's sky through the day. Colours are interpolated between a few
 * moments, so it shifts a little every few minutes instead of jumping between bands.
 * The base stays dark enough for white text at every hour.
 */
export interface Sky {
  /** Panel colour, top and bottom. */
  readonly top: string;
  readonly bottom: string;
  /** The light: sun by day, a cool glow at night. */
  readonly glow: string;
  readonly glowStrength: number;
  /** Where the light sits, in % across and down the panel. */
  readonly glowX: number;
  readonly glowY: number;
  /** 0 by day, 1 deep in the night. */
  readonly stars: number;
}

interface Moment {
  readonly hour: number;
  readonly top: string;
  readonly bottom: string;
  readonly glow: string;
  readonly glowStrength: number;
  readonly stars: number;
}

const MOMENTS: readonly Moment[] = [
  { hour: 0, top: '#101236', bottom: '#1b1e4d', glow: '#8b7cff', glowStrength: 0.22, stars: 1 },
  { hour: 5, top: '#171a47', bottom: '#2a2460', glow: '#ffa974', glowStrength: 0.2, stars: 0.7 },
  { hour: 7, top: '#2a2f86', bottom: '#3f3f99', glow: '#ffc56b', glowStrength: 0.46, stars: 0 },
  { hour: 10, top: '#3338a8', bottom: '#3f47b8', glow: '#ffd98a', glowStrength: 0.34, stars: 0 },
  { hour: 13, top: '#343bb4', bottom: '#3b55bf', glow: '#9fd6ff', glowStrength: 0.36, stars: 0 },
  { hour: 17, top: '#3136a2', bottom: '#5a3f9e', glow: '#ff8a6e', glowStrength: 0.42, stars: 0 },
  {
    hour: 19.5,
    top: '#22266f',
    bottom: '#4a2d78',
    glow: '#ff7a8a',
    glowStrength: 0.36,
    stars: 0.2,
  },
  { hour: 21, top: '#151848', bottom: '#22215a', glow: '#8b7cff', glowStrength: 0.26, stars: 0.9 },
  { hour: 24, top: '#101236', bottom: '#1b1e4d', glow: '#8b7cff', glowStrength: 0.22, stars: 1 },
];

/** Daylight runs east to west across the top of the panel. */
const SUNRISE = 6;
const SUNSET = 20;

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  const lerp = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[lerp(ar, br), lerp(ag, bg), lerp(ab, bb)]
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')}`;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The sky at a time of day, given in hours from midnight (13.5 is half past one). */
export function skyAt(hours: number): Sky {
  const h = ((hours % 24) + 24) % 24;
  const index = MOMENTS.findIndex((m) => m.hour > h);
  const to = MOMENTS[index] ?? MOMENTS[MOMENTS.length - 1];
  const from = MOMENTS[index - 1] ?? MOMENTS[0];
  if (!to || !from) throw new Error('The sky needs its moments');
  const t = to.hour === from.hour ? 0 : (h - from.hour) / (to.hour - from.hour);

  const day = Math.min(1, Math.max(0, (h - SUNRISE) / (SUNSET - SUNRISE)));
  const isDay = h >= SUNRISE && h <= SUNSET;
  return {
    top: mix(from.top, to.top, t),
    bottom: mix(from.bottom, to.bottom, t),
    glow: mix(from.glow, to.glow, t),
    glowStrength: round2(lerp(from.glowStrength, to.glowStrength, t)),
    glowX: isDay ? Math.round(lerp(92, 8, day)) : 80,
    // Low at the ends of the day, highest at noon.
    glowY: isDay ? Math.round(lerp(18, -8, Math.sin(day * Math.PI))) : -4,
    stars: round2(lerp(from.stars, to.stars, t)),
  };
}

/** The same sky as CSS custom properties for the panel. */
export function skyStyle(sky: Sky): Record<string, string> {
  return {
    '--sky-top': sky.top,
    '--sky-bottom': sky.bottom,
    '--sky-glow': sky.glow,
    '--sky-glow-strength': String(sky.glowStrength),
    '--sky-glow-x': `${String(sky.glowX)}%`,
    '--sky-glow-y': `${String(sky.glowY)}%`,
    '--sky-stars': String(sky.stars),
  };
}
