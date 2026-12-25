function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function sanitize(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

class DampedCombFilter {
  private readonly buffer: Float32Array;
  private index = 0;
  private filterStore = 0;
  private feedback = 0.8;
  private damp1 = 0.2;
  private damp2 = 0.8;

  constructor(size: number) {
    this.buffer = new Float32Array(Math.max(16, Math.round(size)));
  }

  setParams(feedback: number, damping: number): void {
    this.feedback = clamp(feedback, 0, 0.94);
    this.damp1 = clamp(damping, 0, 0.95);
    this.damp2 = 1 - this.damp1;
  }

  process(input: number): number {
    const delayed = this.buffer[this.index];
    this.filterStore = delayed * this.damp2 + this.filterStore * this.damp1;
    if (Math.abs(this.filterStore) < 1e-18) {
      this.filterStore = 0;
    }
    const next = sanitize(input + this.filterStore * this.feedback);
    this.buffer[this.index] = next;
    this.index = (this.index + 1) % this.buffer.length;
    return delayed;
  }

  reset(): void {
    this.buffer.fill(0);
    this.index = 0;
    this.filterStore = 0;
  }
}

class AllpassFilter {
  private readonly buffer: Float32Array;
  private index = 0;
  private readonly feedback = 0.5;

  constructor(size: number) {
    this.buffer = new Float32Array(Math.max(8, Math.round(size)));
  }

  process(input: number): number {
    const delayed = this.buffer[this.index];
    const output = sanitize(-input + delayed);
    this.buffer[this.index] = sanitize(input + delayed * this.feedback);
    this.index = (this.index + 1) % this.buffer.length;
    return output;
  }

  reset(): void {
    this.buffer.fill(0);
    this.index = 0;
  }
}

/**
 * Tempo-synced stereo ping-pong delay with one-pole lowpass damping.
 */
export class StereoPingPongDelay {
  private readonly sampleRate: number;
  private readonly bufL: Float32Array;
  private readonly bufR: Float32Array;
  private writeIndex = 0;
  private delaySamples: number;
  private feedback = 0.42;
  private dampCoeff = 0.35;
  private dampStateL = 0;
  private dampStateR = 0;

  constructor(sampleRate: number, maxDelaySeconds = 2.5) {
    this.sampleRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
    const maxSamples = Math.max(256, Math.round(this.sampleRate * Math.max(0.5, maxDelaySeconds)));
    this.bufL = new Float32Array(maxSamples);
    this.bufR = new Float32Array(maxSamples);
    this.delaySamples = Math.min(maxSamples - 1, Math.round(this.sampleRate * 0.375));
  }

  setParams(delayTimeSeconds: number, feedback: number, dampingHz = 3600): void {
    const desired = Math.round(clamp(delayTimeSeconds, 0.01, 2.4) * this.sampleRate);
    this.delaySamples = Math.max(1, Math.min(this.bufL.length - 1, desired));
    this.feedback = clamp(feedback, 0, 0.85);
    const fc = clamp(dampingHz, 400, this.sampleRate * 0.45);
    this.dampCoeff = Math.exp((-2 * Math.PI * fc) / this.sampleRate);
  }

  process(inL: number, inR: number): [number, number] {
    const len = this.bufL.length;
    const readIndex = (this.writeIndex - this.delaySamples + len) % len;
    const outL = this.bufL[readIndex];
    const outR = this.bufR[readIndex];

    const dampL = outL * (1 - this.dampCoeff) + this.dampStateL * this.dampCoeff;
    const dampR = outR * (1 - this.dampCoeff) + this.dampStateR * this.dampCoeff;
    this.dampStateL = Math.abs(dampL) < 1e-18 ? 0 : sanitize(dampL);
    this.dampStateR = Math.abs(dampR) < 1e-18 ? 0 : sanitize(dampR);

    const monoIn = (sanitize(inL) + sanitize(inR)) * 0.5;
    this.bufL[this.writeIndex] = clamp(monoIn + this.dampStateR * this.feedback, -4, 4);
    this.bufR[this.writeIndex] = clamp(this.dampStateL * this.feedback, -4, 4);
    this.writeIndex = (this.writeIndex + 1) % len;

    return [sanitize(outL), sanitize(outR)];
  }

  reset(): void {
    this.bufL.fill(0);
    this.bufR.fill(0);
    this.writeIndex = 0;
    this.dampStateL = 0;
    this.dampStateR = 0;
  }
}

/**
 * Stereo Schroeder/Freeverb-style algorithmic reverb:
 * 4 parallel damped comb filters + 2 series allpass diffusers per channel.
 */
export class SchroederReverb {
  private readonly combsL: DampedCombFilter[];
  private readonly combsR: DampedCombFilter[];
  private readonly allpassesL: AllpassFilter[];
  private readonly allpassesR: AllpassFilter[];

  constructor(sampleRate: number) {
    const sr = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
    const scale = sr / 44100;
    const stereoOffset = Math.round(23 * scale);
    const combTunings = [1116, 1277, 1422, 1617];
    const allpassTunings = [556, 441];

    this.combsL = combTunings.map((t) => new DampedCombFilter(t * scale));
    this.combsR = combTunings.map((t) => new DampedCombFilter(t * scale + stereoOffset));
    this.allpassesL = allpassTunings.map((t) => new AllpassFilter(t * scale));
    this.allpassesR = allpassTunings.map((t) => new AllpassFilter(t * scale + stereoOffset));

    this.setParams(0.6, 0.4);
  }

  setParams(roomSize: number, damping: number): void {
    const size = clamp(roomSize, 0.2, 1.0);
    const feedback = 0.6 + size * 0.3;
    const damp = clamp(damping, 0, 0.95);
    for (let i = 0; i < this.combsL.length; i += 1) {
      this.combsL[i].setParams(feedback, damp);
      this.combsR[i].setParams(feedback, damp);
    }
  }

  process(inL: number, inR: number): [number, number] {
    const mono = (sanitize(inL) + sanitize(inR)) * 0.14;
    let outL = 0;
    let outR = 0;

    for (let i = 0; i < this.combsL.length; i += 1) {
      outL += this.combsL[i].process(mono);
      outR += this.combsR[i].process(mono);
    }

    for (let i = 0; i < this.allpassesL.length; i += 1) {
      outL = this.allpassesL[i].process(outL);
      outR = this.allpassesR[i].process(outR);
    }

    return [sanitize(outL), sanitize(outR)];
  }

  reset(): void {
    for (const c of this.combsL) c.reset();
    for (const c of this.combsR) c.reset();
    for (const a of this.allpassesL) a.reset();
    for (const a of this.allpassesR) a.reset();
  }
}

/**
 * Stereo quadrature LFO chorus using linear-interpolated modulated delays.
 */
export class StereoChorus {
  private readonly sampleRate: number;
  private readonly bufL: Float32Array;
  private readonly bufR: Float32Array;
  private writeIndex = 0;
  private lfoPhase = 0;
  private rateHz = 0.9;
  private depth = 0.45;

  constructor(sampleRate: number) {
    this.sampleRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
    const size = Math.max(256, Math.round(this.sampleRate * 0.08));
    this.bufL = new Float32Array(size);
    this.bufR = new Float32Array(size);
  }

  setParams(rateHz: number, depth: number): void {
    this.rateHz = clamp(rateHz, 0.1, 5.0);
    this.depth = clamp(depth, 0, 1.0);
  }

  private readInterpolated(buf: Float32Array, delaySamples: number): number {
    const len = buf.length;
    const clamped = clamp(delaySamples, 1, len - 2);
    const base = this.writeIndex - clamped;
    const readPos = ((base % len) + len) % len;
    const i0 = Math.floor(readPos);
    const i1 = (i0 + 1) % len;
    const frac = readPos - i0;
    return buf[i0] + (buf[i1] - buf[i0]) * frac;
  }

  process(inL: number, inR: number): [number, number] {
    const sL = sanitize(inL);
    const sR = sanitize(inR);
    this.bufL[this.writeIndex] = sL;
    this.bufR[this.writeIndex] = sR;

    const baseDelay = 0.017 * this.sampleRate;
    const modRange = 0.0055 * this.depth * this.sampleRate;

    const modL = Math.sin(this.lfoPhase * Math.PI * 2);
    const modR = Math.cos(this.lfoPhase * Math.PI * 2);

    const outL = this.readInterpolated(this.bufL, baseDelay + modL * modRange);
    const outR = this.readInterpolated(this.bufR, baseDelay + modR * modRange);

    this.writeIndex = (this.writeIndex + 1) % this.bufL.length;
    this.lfoPhase = (this.lfoPhase + this.rateHz / this.sampleRate) % 1;

    return [sanitize(outL), sanitize(outR)];
  }

  reset(): void {
    this.bufL.fill(0);
    this.bufR.fill(0);
    this.writeIndex = 0;
    this.lfoPhase = 0;
  }
}

/**
 * Normalized tanh soft-clip saturation drive.
 */
export function softClipDrive(sample: number, amount: number): number {
  const x = sanitize(sample);
  const amt = clamp(amount, 0, 1);
  if (amt <= 0.0001) {
    return clamp(x, -1, 1);
  }
  const drive = 1 + amt * 5.2;
  const norm = Math.tanh(drive);
  return clamp(Math.tanh(x * drive) / norm, -1, 1);
}

/**
 * Fast linked stereo peak limiter guaranteeing finite samples strictly inside [-0.99, 0.99].
 */
export class StereoLimiter {
  private readonly attackCoeff: number;
  private readonly releaseCoeff: number;
  private readonly threshold = 0.93;
  private readonly ceiling = 0.99;
  private envelope = 0;

  constructor(sampleRate: number) {
    const sr = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
    this.attackCoeff = Math.exp(-1 / (sr * 0.0008));
    this.releaseCoeff = Math.exp(-1 / (sr * 0.075));
  }

  process(inL: number, inR: number): [number, number] {
    const sL = sanitize(inL);
    const sR = sanitize(inR);
    const peak = Math.max(Math.abs(sL), Math.abs(sR));

    if (peak > this.envelope) {
      this.envelope = this.attackCoeff * this.envelope + (1 - this.attackCoeff) * peak;
    } else {
      this.envelope = this.releaseCoeff * this.envelope + (1 - this.releaseCoeff) * peak;
    }

    const gain = this.envelope > this.threshold ? this.threshold / this.envelope : 1;
    const outL = clamp(sL * gain, -this.ceiling, this.ceiling);
    const outR = clamp(sR * gain, -this.ceiling, this.ceiling);
    return [sanitize(outL), sanitize(outR)];
  }

  reset(): void {
    this.envelope = 0;
  }
}
