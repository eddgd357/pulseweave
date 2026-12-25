import type { FilterType } from '../types';

/**
 * Direct Form II Transposed Biquad Filter based on the Audio EQ Cookbook.
 * Strictly clamps cutoff to [20, sampleRate * 0.45] and Q to [0.5, 18]
 * to guarantee unconditional stability across modulated sweeps.
 */
export class BiquadFilter {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;

  setParams(type: FilterType, cutoffHz: number, q: number, sampleRate: number): void {
    const safeSampleRate =
      Number.isFinite(sampleRate) && sampleRate > 100 ? sampleRate : 44100;
    const maxCutoff = safeSampleRate * 0.45;
    const safeCutoff = Number.isFinite(cutoffHz)
      ? Math.max(20, Math.min(maxCutoff, cutoffHz))
      : Math.min(1000, maxCutoff);
    const safeQ = Number.isFinite(q) ? Math.max(0.5, Math.min(18, q)) : 0.707;

    const w0 = (2 * Math.PI * safeCutoff) / safeSampleRate;
    const cosW0 = Math.cos(w0);
    const sinW0 = Math.sin(w0);
    const alpha = sinW0 / (2 * safeQ);

    let b0 = 1;
    let b1 = 0;
    let b2 = 0;
    let a0 = 1;
    let a1 = 0;
    let a2 = 0;

    switch (type) {
      case 'lowpass':
        b0 = (1 - cosW0) * 0.5;
        b1 = 1 - cosW0;
        b2 = (1 - cosW0) * 0.5;
        a0 = 1 + alpha;
        a1 = -2 * cosW0;
        a2 = 1 - alpha;
        break;

      case 'highpass':
        b0 = (1 + cosW0) * 0.5;
        b1 = -(1 + cosW0);
        b2 = (1 + cosW0) * 0.5;
        a0 = 1 + alpha;
        a1 = -2 * cosW0;
        a2 = 1 - alpha;
        break;

      case 'bandpass':
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * cosW0;
        a2 = 1 - alpha;
        break;

      case 'notch':
        b0 = 1;
        b1 = -2 * cosW0;
        b2 = 1;
        a0 = 1 + alpha;
        a1 = -2 * cosW0;
        a2 = 1 - alpha;
        break;
    }

    const invA0 = a0 !== 0 && Number.isFinite(a0) ? 1 / a0 : 1;
    this.b0 = b0 * invA0;
    this.b1 = b1 * invA0;
    this.b2 = b2 * invA0;
    this.a1 = a1 * invA0;
    this.a2 = a2 * invA0;
  }

  process(x: number): number {
    const input = Number.isFinite(x) ? x : 0;
    const y = this.b0 * input + this.z1;
    let nextZ1 = this.b1 * input - this.a1 * y + this.z2;
    let nextZ2 = this.b2 * input - this.a2 * y;

    if (!Number.isFinite(y) || !Number.isFinite(nextZ1) || !Number.isFinite(nextZ2)) {
      this.reset();
      return 0;
    }

    // Flush denormals for consistent CPU performance in long tails.
    if (Math.abs(nextZ1) < 1e-18) {
      nextZ1 = 0;
    }
    if (Math.abs(nextZ2) < 1e-18) {
      nextZ2 = 0;
    }

    this.z1 = nextZ1;
    this.z2 = nextZ2;
    return y;
  }

  reset(): void {
    this.z1 = 0;
    this.z2 = 0;
  }
}
