import type { DrumVoiceId } from '../types';
import { BiquadFilter } from './filters';
import { createRng } from './oscillators';

const TWO_PI = Math.PI * 2;
const HAT_FREQS = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0] as const;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function applyEndFade(buffer: Float32Array, sampleRate: number): void {
  const fadeSamples = Math.min(buffer.length, Math.max(8, Math.round(sampleRate * 0.0025)));
  const start = buffer.length - fadeSamples;
  for (let i = 0; i < fadeSamples; i += 1) {
    const gain = 1 - i / fadeSamples;
    const idx = start + i;
    const sample = buffer[idx] * gain;
    buffer[idx] = Number.isFinite(sample) ? clamp(sample, -1, 1) : 0;
  }
}

/**
 * Pure analog-modeled drum hit synthesizer.
 * Uses deterministic PRNG seeds so offline renders are bit-for-bit reproducible.
 */
export function synthesizeDrumHit(
  voice: DrumVoiceId,
  sampleRate: number,
  velocity: number,
  tuning = 1.0,
  decay = 1.0,
): Float32Array {
  const sr = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
  const vel = clamp(velocity, 0, 1);
  const tune = clamp(tuning, 0.5, 2.0);
  const dec = clamp(decay, 0.3, 2.5);

  if (vel <= 0.0001) {
    return new Float32Array(Math.max(1, Math.round(sr * 0.02)));
  }

  switch (voice) {
    case 'kick': {
      const duration = 0.44 * dec;
      const length = Math.max(1, Math.round(sr * duration));
      const output = new Float32Array(length);
      const clickRng = createRng(0x1a2b3c4d);
      const clickFilter = new BiquadFilter();
      clickFilter.setParams('bandpass', 2800 * tune, 1.4, sr);

      let phase = 0;
      let subPhase = 0;
      const baseFreq = 46 * tune;
      const startFreq = 185 * tune;

      for (let i = 0; i < length; i += 1) {
        const t = i / sr;
        // Two-stage exponential pitch sweep for tight chest punch.
        const freq =
          baseFreq + (startFreq - baseFreq) * Math.exp(-t / 0.028) + 24 * tune * Math.exp(-t / 0.09);
        phase += freq / sr;
        subPhase += (baseFreq * 1.0) / sr;

        const bodyEnv = Math.exp(-t / (0.145 * dec)) * Math.min(1, t / 0.0012);
        const body = Math.sin(phase * TWO_PI) * 0.88 + Math.sin(subPhase * TWO_PI) * 0.22;

        const transientEnv = Math.exp(-t / 0.0045);
        const noise = clickFilter.process(clickRng() * 2 - 1);
        const beater = Math.sin(t * 2200 * tune * TWO_PI) * transientEnv * 0.32 + noise * transientEnv * 0.45;

        const driven = Math.tanh((body * bodyEnv + beater) * (1.25 + vel * 0.55));
        output[i] = clamp(driven * vel * 0.96, -1, 1);
      }

      applyEndFade(output, sr);
      return output;
    }

    case 'snare': {
      const duration = 0.3 * dec;
      const length = Math.max(1, Math.round(sr * duration));
      const output = new Float32Array(length);
      const rng = createRng(0x5e6f7a8b);

      const bpNoise = new BiquadFilter();
      bpNoise.setParams('bandpass', 1850 * tune, 0.85, sr);
      const hpWire = new BiquadFilter();
      hpWire.setParams('highpass', 4200, 0.75, sr);

      let phase1 = 0;
      let phase2 = 0;

      for (let i = 0; i < length; i += 1) {
        const t = i / sr;
        const f1 = (178 + 115 * Math.exp(-t / 0.018)) * tune;
        const f2 = (324 + 140 * Math.exp(-t / 0.015)) * tune;
        phase1 += f1 / sr;
        phase2 += f2 / sr;

        const bodyEnv = Math.exp(-t / (0.055 * dec)) * Math.min(1, t / 0.001);
        const body = (Math.sin(phase1 * TWO_PI) * 0.65 + Math.sin(phase2 * TWO_PI) * 0.35) * bodyEnv;

        const white = rng() * 2 - 1;
        const noiseEnv = Math.exp(-t / (0.105 * dec)) * Math.min(1, t / 0.0015);
        const snareNoise = (bpNoise.process(white) * 0.82 + hpWire.process(white) * 0.42) * noiseEnv;

        const driven = Math.tanh((body * 0.78 + snareNoise * 0.95) * (1.2 + vel * 0.4));
        output[i] = clamp(driven * vel * 0.88, -1, 1);
      }

      applyEndFade(output, sr);
      return output;
    }

    case 'hihat': {
      const duration = 0.14 * dec;
      const length = Math.max(1, Math.round(sr * duration));
      const output = new Float32Array(length);
      const rng = createRng(0x9c0d1e2f);

      const bp = new BiquadFilter();
      bp.setParams('bandpass', 9600 * Math.min(1.4, tune), 1.15, sr);
      const hp = new BiquadFilter();
      hp.setParams('highpass', 6600, 0.9, sr);

      const phases = new Float64Array(HAT_FREQS.length);

      for (let i = 0; i < length; i += 1) {
        const t = i / sr;
        let metal = 0;
        for (let k = 0; k < HAT_FREQS.length; k += 1) {
          phases[k] = (phases[k] + (HAT_FREQS[k] * tune) / sr) % 1;
          metal += phases[k] < 0.5 ? 1 : -1;
        }
        metal /= HAT_FREQS.length;

        const white = rng() * 2 - 1;
        const blended = metal * 0.62 + white * 0.55;
        const filtered = hp.process(bp.process(blended));
        const env = Math.exp(-t / (0.036 * dec)) * Math.min(1, t / 0.0008);

        output[i] = clamp(Math.tanh(filtered * 1.35) * env * vel * 0.72, -1, 1);
      }

      applyEndFade(output, sr);
      return output;
    }

    case 'clap': {
      const duration = 0.27 * dec;
      const length = Math.max(1, Math.round(sr * duration));
      const output = new Float32Array(length);
      const rng = createRng(0x33445566);

      const bpMain = new BiquadFilter();
      bpMain.setParams('bandpass', 1200 * tune, 1.35, sr);
      const hpAir = new BiquadFilter();
      hpAir.setParams('highpass', 2400, 0.7, sr);

      const burstOffsets = [0, 0.011, 0.021, 0.032];

      for (let i = 0; i < length; i += 1) {
        const t = i / sr;
        let burstEnv = 0;
        for (let b = 0; b < burstOffsets.length; b += 1) {
          const dt = t - burstOffsets[b];
          if (dt >= 0) {
            const width = b === burstOffsets.length - 1 ? 0.088 * dec : 0.0055;
            const gain = b === burstOffsets.length - 1 ? 0.92 : 0.72;
            burstEnv += Math.exp(-dt / width) * gain;
          }
        }
        burstEnv = Math.min(1.3, burstEnv) * Math.min(1, t / 0.0008);

        const white = rng() * 2 - 1;
        const shaped = bpMain.process(white) * 0.92 + hpAir.process(white) * 0.28;
        output[i] = clamp(Math.tanh(shaped * burstEnv * 1.45) * vel * 0.76, -1, 1);
      }

      applyEndFade(output, sr);
      return output;
    }
  }
}
