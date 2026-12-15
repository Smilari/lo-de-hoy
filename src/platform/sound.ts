import type { Sound, SoundName } from './ports';

/**
 * Sounds synthesized with the Web Audio API: no audio files. The context is created
 * on the first sound, which always follows a tap, as browsers and the artifact frame
 * require. Everything is soft and short.
 */

type Ctx = AudioContext;

interface ToneOptions {
  readonly freq: number;
  readonly at?: number;
  readonly dur: number;
  readonly gain?: number;
  readonly type?: OscillatorType;
  readonly glideTo?: number;
  readonly attack?: number;
}

const SFX_GAIN = 0.55;

function tone(ctx: Ctx, out: AudioNode, o: ToneOptions): void {
  const start = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, start);
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, start + o.dur);
  const peak = o.gain ?? 0.15;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(peak, start + (o.attack ?? 0.008));
  env.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(start + o.dur + 0.05);
}

/** A soft bell: a sine with a quieter partial above it. */
function bell(ctx: Ctx, out: AudioNode, freq: number, at: number, dur: number, gain: number): void {
  tone(ctx, out, { freq, at, dur, gain, attack: 0.004 });
  tone(ctx, out, { freq: freq * 2.01, at, dur: dur * 0.6, gain: gain * 0.25, attack: 0.004 });
}

let noiseBuffer: AudioBuffer | null = null;
function noise(
  ctx: Ctx,
  out: AudioNode,
  o: { at?: number; dur: number; gain: number; freq: number; q?: number; sweepTo?: number },
): void {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = ctx.currentTime + (o.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = o.q ?? 1.5;
  filter.frequency.setValueAtTime(o.freq, start);
  if (o.sweepTo) filter.frequency.exponentialRampToValueAtTime(o.sweepTo, start + o.dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(o.gain, start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  src.connect(filter).connect(env).connect(out);
  src.start(start);
  src.stop(start + o.dur + 0.05);
}

const C5 = 523.25;

function playSfx(ctx: Ctx, out: AudioNode, name: SoundName): void {
  switch (name) {
    case 'check':
      tone(ctx, out, { freq: 880, dur: 0.12, gain: 0.16, type: 'triangle' });
      tone(ctx, out, { freq: 1318.5, at: 0.07, dur: 0.22, gain: 0.12 });
      return;
    case 'uncheck':
      tone(ctx, out, { freq: 660, glideTo: 500, dur: 0.14, gain: 0.08 });
      return;
    case 'add':
      noise(ctx, out, { dur: 0.05, gain: 0.06, freq: 1800 });
      tone(ctx, out, { freq: 520, glideTo: 780, dur: 0.09, gain: 0.09 });
      return;
    case 'milestone':
      [1, 1.25, 1.5].forEach((r) => {
        tone(ctx, out, { freq: C5 * r, dur: 0.9, gain: 0.06, type: 'triangle', attack: 0.02 });
      });
      bell(ctx, out, C5 * 2, 0.12, 0.6, 0.06);
      return;
    case 'chime':
      bell(ctx, out, 783.99, 0, 0.8, 0.09);
      bell(ctx, out, 1046.5, 0.18, 1, 0.08);
      return;
  }
}

type AudioCtor = new () => AudioContext;

export function createSound(scope: object): Sound {
  const Ctor =
    (scope as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }).AudioContext ??
    (scope as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  let ctx: AudioContext | null = null;
  let sfx: GainNode | null = null;
  let enabled = true;

  const ensure = (): AudioContext | null => {
    if (!Ctor) return null;
    if (!ctx) {
      try {
        ctx = new Ctor();
        sfx = ctx.createGain();
        sfx.gain.value = SFX_GAIN;
        sfx.connect(ctx.destination);
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  };

  return {
    play(name) {
      if (!enabled) return;
      const c = ensure();
      if (c && sfx) playSfx(c, sfx, name);
    },
    setEnabled(on) {
      enabled = on;
    },
  };
}
