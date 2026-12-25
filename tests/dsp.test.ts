import { describe, expect, it } from 'vitest';
import { synthesizeDrumHit } from '@/core/dsp/drums';
import {
  SchroederReverb,
  softClipDrive,
  StereoChorus,
  StereoLimiter,
  StereoPingPongDelay,
} from '@/core/dsp/effects';
import { AdsrEnvelope } from '@/core/dsp/envelopes';
import { BiquadFilter } from '@/core/dsp/filters';
import { createRng, polyBlep, renderOscSample } from '@/core/dsp/oscillators';
import type { DrumVoiceId, FilterType, Waveform } from '@/core/types';

const SAMPLE_RATE = 44100;

function measureRms(samples: ArrayLike<number>): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sumSq += samples[i] * samples[i];
  }
  return Math.sqrt(sumSq / Math.max(1, samples.length));
}

function measureFilterGain(
  type: FilterType,
  cutoffHz: number,
  q: number,
  testFreqHz: number,
): number {
  const filter = new BiquadFilter();
  filter.setParams(type, cutoffHz, q, SAMPLE_RATE);

  const totalSamples = 4096;
  const settleSamples = 1024;
  let sumIn = 0;
  let sumOut = 0;

  for (let i = 0; i < totalSamples; i += 1) {
    const x = Math.sin((2 * Math.PI * testFreqHz * i) / SAMPLE_RATE);
    const y = filter.process(x);
    expect(Number.isFinite(y)).toBe(true);
    if (i >= settleSamples) {
      sumIn += x * x;
      sumOut += y * y;
    }
  }

  return Math.sqrt(sumOut / Math.max(1e-12, sumIn));
}

describe('DSP primitives', () => {
  describe('createRng', () => {
    it('is deterministic for identical seeds and diverges for different seeds', () => {
      const a = createRng(123456);
      const b = createRng(123456);
      const c = createRng(654321);

      const seqA = Array.from({ length: 64 }, () => a());
      const seqB = Array.from({ length: 64 }, () => b());
      const seqC = Array.from({ length: 64 }, () => c());

      expect(seqA).toEqual(seqB);
      expect(seqA).not.toEqual(seqC);
      for (const value of seqA) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });

    it('handles boundary seeds (0, negative, large uint32)', () => {
      for (const seed of [0, -1, 0xffffffff, 0x80000000]) {
        const rng = createRng(seed);
        for (let i = 0; i < 16; i += 1) {
          const val = rng();
          expect(Number.isFinite(val)).toBe(true);
          expect(val).toBeGreaterThanOrEqual(0);
          expect(val).toBeLessThan(1);
        }
      }
    });
  });

  describe('polyBlep', () => {
    it('computes expected boundary corrections and zero in the interior', () => {
      const dt = 0.05;
      expect(polyBlep(0, dt)).toBeCloseTo(-1, 10);
      expect(polyBlep(1, dt)).toBeCloseTo(-1, 10);
      expect(polyBlep(dt * 0.5, dt)).toBeCloseTo(-0.25, 10);
      expect(polyBlep(dt, dt)).toBe(0);
      expect(polyBlep(0.5, dt)).toBe(0);
      expect(polyBlep(1 - dt, dt)).toBe(0);
      expect(polyBlep(1 - dt * 0.5, dt)).toBeCloseTo(0.25, 10);
      expect(polyBlep(-dt * 0.5, dt)).toBeCloseTo(0.25, 10);
    });

    it('guards invalid dt and non-finite inputs', () => {
      expect(polyBlep(0.1, 0)).toBe(0);
      expect(polyBlep(0.1, -0.05)).toBe(0);
      expect(polyBlep(Number.NaN, 0.05)).toBe(0);
      expect(polyBlep(0.1, Number.NaN)).toBe(0);
      expect(polyBlep(Number.POSITIVE_INFINITY, 0.05)).toBe(0);
      expect(Number.isFinite(polyBlep(0.2, 5.0))).toBe(true);
    });
  });

  describe('renderOscSample (all 5 waveforms)', () => {
    const waveforms: Waveform[] = ['sine', 'triangle', 'saw', 'square', 'supersaw'];

    it.each(waveforms)('produces finite bounded non-silent output for %s', (wave) => {
      const dt = 440 / SAMPLE_RATE;
      const samples = new Float32Array(1024);
      let phase = 0;

      for (let i = 0; i < samples.length; i += 1) {
        const s = renderOscSample(wave, phase, dt, 0.35, i * 0.002);
        expect(Number.isFinite(s)).toBe(true);
        // PolyBLEP overshoot can slightly exceed 1.0 near discontinuities.
        expect(Math.abs(s)).toBeLessThanOrEqual(1.25);
        samples[i] = s;
        phase += dt;
      }

      expect(measureRms(samples)).toBeGreaterThan(0.1);
    });

    it('matches exact key phase points for sine and triangle', () => {
      expect(renderOscSample('sine', 0, 0.01)).toBeCloseTo(0, 10);
      expect(renderOscSample('sine', 0.25, 0.01)).toBeCloseTo(1, 10);
      expect(renderOscSample('sine', 0.5, 0.01)).toBeCloseTo(0, 10);
      expect(renderOscSample('sine', 0.75, 0.01)).toBeCloseTo(-1, 10);

      expect(renderOscSample('triangle', 0, 0.01)).toBeCloseTo(-1, 10);
      expect(renderOscSample('triangle', 0.25, 0.01)).toBeCloseTo(0, 10);
      expect(renderOscSample('triangle', 0.5, 0.01)).toBeCloseTo(1, 10);
      expect(renderOscSample('triangle', 0.75, 0.01)).toBeCloseTo(0, 10);
    });

    it('respects pulse width on square wave and clamps extreme PW safely', () => {
      const dt = 220 / SAMPLE_RATE;
      const countPositive = (pw: number): number => {
        let positive = 0;
        for (let i = 0; i < 1000; i += 1) {
          const s = renderOscSample('square', i / 1000, dt, pw, 0);
          expect(Number.isFinite(s)).toBe(true);
          expect(Math.abs(s)).toBeLessThanOrEqual(1.25);
          if (s > 0) positive += 1;
        }
        return positive;
      };

      const narrow = countPositive(0.2);
      const wide = countPositive(0.8);
      expect(narrow).toBeGreaterThan(150);
      expect(narrow).toBeLessThan(250);
      expect(wide).toBeGreaterThan(750);
      expect(wide).toBeLessThan(850);

      // Clamped PW extremes & non-finite inputs
      const extreme = renderOscSample('square', 0.5, Number.NaN, -5, Number.POSITIVE_INFINITY);
      expect(Number.isFinite(extreme)).toBe(true);
      expect(Math.abs(extreme)).toBeLessThanOrEqual(1.25);
    });

    it('wraps negative and large phase values cleanly', () => {
      expect(renderOscSample('sine', -0.75, 0.01)).toBeCloseTo(1, 10);
      expect(renderOscSample('sine', 100.25, 0.01)).toBeCloseTo(1, 10);
    });
  });

  describe('BiquadFilter', () => {
    it('exhibits expected frequency response across all 4 filter modes', () => {
      // Lowpass passes 100 Hz, strongly attenuates 10 kHz.
      expect(measureFilterGain('lowpass', 800, 0.707, 100)).toBeGreaterThan(0.9);
      expect(measureFilterGain('lowpass', 800, 0.707, 10000)).toBeLessThan(0.05);

      // Highpass passes 10 kHz, strongly attenuates 100 Hz.
      expect(measureFilterGain('highpass', 2500, 0.707, 10000)).toBeGreaterThan(0.9);
      expect(measureFilterGain('highpass', 2500, 0.707, 100)).toBeLessThan(0.05);

      // Bandpass peaks near 1 kHz and attenuates 100 Hz and 10 kHz.
      expect(measureFilterGain('bandpass', 1000, 2.5, 1000)).toBeGreaterThan(0.85);
      expect(measureFilterGain('bandpass', 1000, 2.5, 100)).toBeLessThan(0.1);
      expect(measureFilterGain('bandpass', 1000, 2.5, 10000)).toBeLessThan(0.1);

      // Notch rejects 1 kHz while passing 100 Hz and 10 kHz.
      expect(measureFilterGain('notch', 1000, 4.0, 1000)).toBeLessThan(0.1);
      expect(measureFilterGain('notch', 1000, 4.0, 100)).toBeGreaterThan(0.9);
      expect(measureFilterGain('notch', 1000, 4.0, 10000)).toBeGreaterThan(0.9);
    });

    it('remains completely stable under extreme cutoff, Q, sampleRate, and non-finite inputs', () => {
      const modes: FilterType[] = ['lowpass', 'highpass', 'bandpass', 'notch'];
      const cutoffs = [-1000, 0, 5, 20, 22050, 1e9, Number.NaN, Number.POSITIVE_INFINITY];
      const qs = [-10, 0, 0.01, 0.5, 18, 1000, Number.NaN, Number.POSITIVE_INFINITY];
      const sampleRates = [0, 50, 8000, 44100, Number.NaN];

      const filter = new BiquadFilter();
      for (const mode of modes) {
        for (const cutoff of cutoffs) {
          for (const q of qs) {
            for (const sr of sampleRates) {
              filter.reset();
              filter.setParams(mode, cutoff, q, sr);
              const inputs = [1, -1, 0, 1e4, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0.5];
              for (const x of inputs) {
                const y = filter.process(x);
                expect(Number.isFinite(y)).toBe(true);
              }
            }
          }
        }
      }
    });

    it('resets delay states cleanly', () => {
      const filter = new BiquadFilter();
      filter.setParams('lowpass', 1000, 4, SAMPLE_RATE);
      for (let i = 0; i < 64; i += 1) {
        filter.process(1);
      }
      filter.reset();
      expect(filter.process(0)).toBe(0);
    });
  });

  describe('AdsrEnvelope', () => {
    it('completes full attack -> decay -> sustain -> release lifecycle and reaches isDone()', () => {
      const env = new AdsrEnvelope();
      expect(env.isDone()).toBe(true);
      expect(env.nextSample()).toBe(0);

      const sr = 1000;
      env.trigger(sr, { attack: 0.01, decay: 0.02, sustain: 0.4, release: 0.03 });
      expect(env.isDone()).toBe(false);

      // Attack: 10 samples ramping linearly up to 1.0
      let prev = 0;
      let peak = 0;
      for (let i = 0; i < 10; i += 1) {
        const value = env.nextSample();
        expect(value).toBeGreaterThan(prev);
        prev = value;
        peak = value;
      }
      expect(peak).toBeCloseTo(1, 6);

      // Decay: 20 samples descending exponentially to sustain (0.4)
      let decayed = peak;
      for (let i = 0; i < 20; i += 1) {
        const value = env.nextSample();
        expect(value).toBeLessThanOrEqual(decayed);
        expect(value).toBeGreaterThanOrEqual(0.4 - 1e-9);
        decayed = value;
      }
      expect(decayed).toBeCloseTo(0.4, 6);

      // Sustain: holds steady at 0.4
      for (let i = 0; i < 25; i += 1) {
        expect(env.nextSample()).toBeCloseTo(0.4, 8);
        expect(env.isDone()).toBe(false);
      }

      // Release: 30 samples falling exponentially to 0 and returning to idle
      env.releaseNote();
      let rel = decayed;
      for (let i = 0; i < 30; i += 1) {
        const value = env.nextSample();
        expect(value).toBeLessThanOrEqual(rel);
        expect(value).toBeGreaterThanOrEqual(0);
        rel = value;
      }
      expect(rel).toBe(0);
      expect(env.isDone()).toBe(true);
      expect(env.nextSample()).toBe(0);
    });

    it('retriggers click-free from current amplitude without dropping to zero', () => {
      const env = new AdsrEnvelope();
      const sr = 1000;
      const cfg = { attack: 0.02, decay: 0.02, sustain: 0.5, release: 0.04 };
      env.trigger(sr, cfg);

      // Advance into sustain
      for (let i = 0; i < 45; i += 1) {
        env.nextSample();
      }
      const beforeRetrigger = env.nextSample();
      expect(beforeRetrigger).toBeCloseTo(0.5, 6);

      env.trigger(sr, cfg);
      const firstAfterRetrigger = env.nextSample();
      expect(firstAfterRetrigger).toBeGreaterThan(beforeRetrigger);
      expect(firstAfterRetrigger).toBeLessThan(0.55);
    });

    it('ignores repeated releaseNote calls and clears state on reset()', () => {
      const env = new AdsrEnvelope();
      env.trigger(1000, { attack: 0.005, decay: 0.01, sustain: 0.6, release: 0.02 });
      for (let i = 0; i < 20; i += 1) env.nextSample();

      env.releaseNote();
      for (let i = 0; i < 10; i += 1) env.nextSample();
      env.releaseNote(); // Should not restart release phase
      for (let i = 0; i < 10; i += 1) env.nextSample();
      expect(env.isDone()).toBe(true);

      env.trigger(1000, { attack: 0.01, decay: 0.01, sustain: 0.5, release: 0.02 });
      env.nextSample();
      expect(env.isDone()).toBe(false);
      env.reset();
      expect(env.isDone()).toBe(true);
      expect(env.nextSample()).toBe(0);
    });
  });

  describe('synthesizeDrumHit (all 4 voices)', () => {
    const voices: DrumVoiceId[] = ['kick', 'snare', 'hihat', 'clap'];

    it.each(voices)('produces non-silent, finite, clamped, deterministic %s audio', (voice) => {
      const bufA = synthesizeDrumHit(voice, SAMPLE_RATE, 0.85, 1.0, 1.0);
      const bufB = synthesizeDrumHit(voice, SAMPLE_RATE, 0.85, 1.0, 1.0);

      expect(bufA.length).toBeGreaterThan(1000);
      expect(bufA).toEqual(bufB);

      let peak = 0;
      for (let i = 0; i < bufA.length; i += 1) {
        const s = bufA[i];
        expect(Number.isFinite(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(-1);
        expect(s).toBeLessThanOrEqual(1);
        peak = Math.max(peak, Math.abs(s));
      }

      expect(peak).toBeGreaterThan(0.1);
      expect(measureRms(bufA)).toBeGreaterThan(0.01);
    });

    it('returns silence at velocity 0 and scales duration with decay', () => {
      const silent = synthesizeDrumHit('kick', SAMPLE_RATE, 0, 1, 1);
      expect(measureRms(silent)).toBe(0);

      const shortKick = synthesizeDrumHit('kick', SAMPLE_RATE, 0.9, 1.0, 0.5);
      const longKick = synthesizeDrumHit('kick', SAMPLE_RATE, 0.9, 1.0, 2.0);
      expect(longKick.length).toBeGreaterThan(shortKick.length * 3);
    });

    it('clamps extreme tuning, decay, velocity, and sample rate safely', () => {
      for (const voice of voices) {
        const buf = synthesizeDrumHit(voice, Number.NaN, 5.0, 10.0, -2.0);
        expect(buf.length).toBeGreaterThan(0);
        for (let i = 0; i < buf.length; i += 1) {
          expect(Number.isFinite(buf[i])).toBe(true);
          expect(Math.abs(buf[i])).toBeLessThanOrEqual(1);
        }
      }
    });
  });

  describe('effects rack DSP', () => {
    it('StereoPingPongDelay bounces impulses between L and R channels and stays finite', () => {
      const sr = 8000;
      const delay = new StereoPingPongDelay(sr, 1.0);
      delay.setParams(0.05, 0.6, 3500); // 400 samples delay (minimum supported sampleRate is 8000 Hz)

      const delaySamples = Math.round(0.05 * sr);
      const outL: number[] = [];
      const outR: number[] = [];
      for (let i = 0; i < delaySamples * 3; i += 1) {
        const input = i === 0 ? 1 : i === 10 ? Number.NaN : 0;
        const [l, r] = delay.process(input, i === 10 ? Number.POSITIVE_INFINITY : 0);
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        outL.push(l);
        outR.push(r);
      }

      // Initial echo arrives on L around sample 400; R stays quiet until the bounce around 800.
      expect(Math.abs(outL[delaySamples])).toBeGreaterThan(0.2);
      expect(Math.abs(outR[delaySamples])).toBeLessThan(0.01);
      expect(Math.abs(outR[delaySamples * 2])).toBeGreaterThan(0.05);

      delay.reset();
      const [rl, rr] = delay.process(0, 0);
      expect(rl).toBe(0);
      expect(rr).toBe(0);
    });

    it('SchroederReverb produces stereo finite tail and clears on reset()', () => {
      const reverb = new SchroederReverb(SAMPLE_RATE);
      reverb.setParams(0.75, 0.4);

      const tailL = new Float32Array(4000);
      const tailR = new Float32Array(4000);
      let diffEnergy = 0;

      for (let i = 0; i < tailL.length; i += 1) {
        const inL = i === 0 ? 1 : i === 5 ? Number.NaN : 0;
        const inR = i === 0 ? 1 : i === 5 ? Number.NEGATIVE_INFINITY : 0;
        const [l, r] = reverb.process(inL, inR);
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        tailL[i] = l;
        tailR[i] = r;
        diffEnergy += (l - r) * (l - r);
      }

      expect(measureRms(tailL)).toBeGreaterThan(0.005);
      expect(measureRms(tailR)).toBeGreaterThan(0.005);
      expect(diffEnergy).toBeGreaterThan(0.01);

      reverb.reset();
      const [rl, rr] = reverb.process(0, 0);
      expect(rl).toBe(0);
      expect(rr).toBe(0);
    });

    it('StereoChorus generates stereo-modulated finite output and resets cleanly', () => {
      const chorus = new StereoChorus(SAMPLE_RATE);
      chorus.setParams(1.2, 0.8);

      let outEnergy = 0;
      let diffEnergy = 0;
      for (let i = 0; i < 3000; i += 1) {
        const x = i === 100 ? Number.NaN : Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE);
        const [l, r] = chorus.process(x, x);
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        expect(Math.abs(l)).toBeLessThanOrEqual(1.01);
        expect(Math.abs(r)).toBeLessThanOrEqual(1.01);
        if (i > 1200) {
          outEnergy += l * l + r * r;
          diffEnergy += (l - r) * (l - r);
        }
      }

      expect(outEnergy).toBeGreaterThan(10);
      expect(diffEnergy).toBeGreaterThan(1);

      chorus.reset();
      const [rl, rr] = chorus.process(0, 0);
      expect(rl).toBe(0);
      expect(rr).toBe(0);
    });

    it('softClipDrive passes clean signal at 0, saturates when driven, and clamps safely', () => {
      expect(softClipDrive(0.42, 0)).toBeCloseTo(0.42, 10);
      expect(softClipDrive(2.5, 0)).toBe(1);
      expect(softClipDrive(-3.0, 0)).toBe(-1);
      expect(softClipDrive(Number.NaN, 0.8)).toBe(0);
      expect(softClipDrive(Number.POSITIVE_INFINITY, 0.8)).toBe(0);

      const quiet = softClipDrive(0.1, 0.9);
      const loud = softClipDrive(0.9, 0.9);
      expect(quiet).toBeGreaterThan(0.1);
      expect(loud).toBeGreaterThan(quiet);
      expect(loud).toBeLessThanOrEqual(1);
      expect(softClipDrive(-0.9, 0.9)).toBeCloseTo(-loud, 10);
      expect(softClipDrive(100, 1)).toBeLessThanOrEqual(1);
      expect(softClipDrive(-100, 1)).toBeGreaterThanOrEqual(-1);
    });

    it('StereoLimiter enforces [-0.99, 0.99], links L/R gain, and rejects NaN/Infinity', () => {
      const limiter = new StereoLimiter(SAMPLE_RATE);

      // Quiet signal passes untouched.
      const [qL, qR] = limiter.process(0.3, -0.2);
      expect(qL).toBeCloseTo(0.3, 10);
      expect(qR).toBeCloseTo(-0.2, 10);

      // Massive overshoot must stay strictly bounded even on the very first transient sample.
      const [firstL, firstR] = limiter.process(10.0, -5.0);
      expect(Number.isFinite(firstL)).toBe(true);
      expect(Number.isFinite(firstR)).toBe(true);
      expect(firstL).toBeGreaterThanOrEqual(-0.99);
      expect(firstL).toBeLessThanOrEqual(0.99);
      expect(firstR).toBeGreaterThanOrEqual(-0.99);
      expect(firstR).toBeLessThanOrEqual(0.99);

      // Once the 0.8 ms attack envelope settles, L/R gain is linked and preserves ratio.
      let oL = firstL;
      let oR = firstR;
      for (let i = 0; i < 300; i += 1) {
        [oL, oR] = limiter.process(10.0, -5.0);
      }
      expect(oL).toBeCloseTo(0.93, 2);
      expect(oR).toBeCloseTo(-0.465, 2);
      expect(Math.abs(oL / oR)).toBeCloseTo(2.0, 5);

      // Feed pathological values repeatedly.
      const badInputs: Array<[number, number]> = [
        [Number.NaN, Number.NaN],
        [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
        [1e9, -1e9],
        [Number.NaN, 50],
      ];
      for (const [inL, inR] of badInputs) {
        const [l, r] = limiter.process(inL, inR);
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        expect(l).toBeGreaterThanOrEqual(-0.99);
        expect(l).toBeLessThanOrEqual(0.99);
        expect(r).toBeGreaterThanOrEqual(-0.99);
        expect(r).toBeLessThanOrEqual(0.99);
      }

      limiter.reset();
      const [postL, postR] = limiter.process(0.5, 0.5);
      expect(postL).toBeCloseTo(0.5, 10);
      expect(postR).toBeCloseTo(0.5, 10);
    });
  });
});
