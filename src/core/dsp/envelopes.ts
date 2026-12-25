import type { AdsrConfig } from '../types';

type EnvStage = 'idle' | 'attack' | 'decay' | 'sustain' | 'release';

const DECAY_CURVE_RATE = 5.5;
const DECAY_CURVE_END = Math.exp(-DECAY_CURVE_RATE);
const DECAY_CURVE_NORM = 1 / (1 - DECAY_CURVE_END);

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function expFall(progress: number): number {
  const p = clamp(progress, 0, 1);
  return Math.max(0, (Math.exp(-DECAY_CURVE_RATE * p) - DECAY_CURVE_END) * DECAY_CURVE_NORM);
}

/**
 * Sample-accurate ADSR envelope with smooth exponential decay/release curves
 * and click-free retriggering from the current amplitude level.
 */
export class AdsrEnvelope {
  private stage: EnvStage = 'idle';
  private level = 0;
  private startLevel = 0;
  private sampleIndex = 0;
  private attackSamples = 44;
  private decaySamples = 4410;
  private releaseSamples = 4410;
  private sustainLevel = 0.7;

  trigger(sampleRate: number, config: AdsrConfig): void {
    const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
    const attack = clamp(config.attack, 0.001, 2.0);
    const decay = clamp(config.decay, 0.01, 2.0);
    const sustain = clamp(config.sustain, 0, 1);
    const release = clamp(config.release, 0.01, 3.0);

    this.attackSamples = Math.max(1, Math.round(attack * sr));
    this.decaySamples = Math.max(1, Math.round(decay * sr));
    this.releaseSamples = Math.max(1, Math.round(release * sr));
    this.sustainLevel = sustain;

    // Retrigger seamlessly from current level to prevent clicks.
    this.startLevel = this.level;
    this.sampleIndex = 0;
    this.stage = 'attack';
  }

  releaseNote(): void {
    if (this.stage === 'idle' || this.stage === 'release') {
      return;
    }
    this.startLevel = this.level;
    this.sampleIndex = 0;
    this.stage = 'release';
  }

  nextSample(): number {
    switch (this.stage) {
      case 'idle':
        return 0;

      case 'attack': {
        this.sampleIndex += 1;
        const progress = this.sampleIndex / this.attackSamples;
        if (progress >= 1) {
          this.level = 1;
          this.sampleIndex = 0;
          this.stage = 'decay';
        } else {
          this.level = this.startLevel + (1 - this.startLevel) * progress;
        }
        return this.level;
      }

      case 'decay': {
        this.sampleIndex += 1;
        const progress = this.sampleIndex / this.decaySamples;
        if (progress >= 1) {
          this.level = this.sustainLevel;
          this.stage = 'sustain';
        } else {
          this.level = this.sustainLevel + (1 - this.sustainLevel) * expFall(progress);
        }
        return this.level;
      }

      case 'sustain':
        this.level = this.sustainLevel;
        return this.level;

      case 'release': {
        this.sampleIndex += 1;
        const progress = this.sampleIndex / this.releaseSamples;
        if (progress >= 1) {
          this.level = 0;
          this.stage = 'idle';
        } else {
          this.level = this.startLevel * expFall(progress);
        }
        return this.level;
      }
    }
  }

  isDone(): boolean {
    return this.stage === 'idle';
  }

  reset(): void {
    this.stage = 'idle';
    this.level = 0;
    this.startLevel = 0;
    this.sampleIndex = 0;
  }
}
