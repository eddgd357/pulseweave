import type { Waveform } from '../types';

const TWO_PI = Math.PI * 2;

export const SUPERSAW_DETUNE_RATIOS = [0.986, 0.993, 1.0, 1.007, 1.014] as const;
export const SUPERSAW_PHASE_OFFSETS = [0.0, 0.19, 0.43, 0.67, 0.89] as const;
export const SUPERSAW_GAINS = [0.16, 0.21, 0.26, 0.21, 0.16] as const;

/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapUnitPhase(phase: number): number {
  if (!Number.isFinite(phase)) {
    return 0;
  }
  const wrapped = phase % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

/**
 * Polynomial band-limited step correction around phase discontinuities.
 */
export function polyBlep(t: number, dt: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(dt) || dt <= 0) {
    return 0;
  }
  const safeDt = Math.min(0.49, Math.abs(dt));
  const p = wrapUnitPhase(t);

  if (p < safeDt) {
    const u = p / safeDt;
    return u + u - u * u - 1;
  }
  if (p > 1 - safeDt) {
    const u = (p - 1) / safeDt;
    return u * u + u + u + 1;
  }
  return 0;
}

function renderSawPolyBlep(phase: number, dt: number): number {
  const p = wrapUnitPhase(phase);
  return 2 * p - 1 - polyBlep(p, dt);
}

/**
 * Renders a single anti-aliased oscillator sample.
 * `phase` is in cycles (e.g. 0..1); `dt` is frequency / sampleRate;
 * `fmMod` is phase modulation offset in radians.
 */
export function renderOscSample(
  wave: Waveform,
  phase: number,
  dt: number,
  pulseWidth = 0.5,
  fmMod = 0,
): number {
  const safeDt = Number.isFinite(dt) ? Math.max(1e-7, Math.min(0.49, Math.abs(dt))) : 0.01;
  const fmCycles = Number.isFinite(fmMod) ? fmMod / TWO_PI : 0;
  const shiftedPhase = phase + fmCycles;
  const p = wrapUnitPhase(shiftedPhase);

  switch (wave) {
    case 'sine':
      return Math.sin(p * TWO_PI);

    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;

    case 'saw':
      return renderSawPolyBlep(p, safeDt);

    case 'square': {
      const pw = Number.isFinite(pulseWidth) ? Math.max(0.05, Math.min(0.95, pulseWidth)) : 0.5;
      let sample = p < pw ? 1 : -1;
      sample += polyBlep(p, safeDt);
      sample -= polyBlep(p - pw, safeDt);
      return sample;
    }

    case 'supersaw': {
      let sum = 0;
      for (let i = 0; i < SUPERSAW_DETUNE_RATIOS.length; i += 1) {
        const ratio = SUPERSAW_DETUNE_RATIOS[i];
        const offset = SUPERSAW_PHASE_OFFSETS[i];
        const gain = SUPERSAW_GAINS[i];
        const voicePhase = shiftedPhase * ratio + offset;
        sum += renderSawPolyBlep(voicePhase, safeDt * ratio) * gain;
      }
      return sum;
    }
  }
}
