import { midiToFreq } from '../theory';
import type { DrumTrack, RenderResult, SongProject, SynthTrack } from '../types';
import { synthesizeDrumHit } from './drums';
import {
  SchroederReverb,
  softClipDrive,
  StereoChorus,
  StereoLimiter,
  StereoPingPongDelay,
} from './effects';
import { AdsrEnvelope } from './envelopes';
import { BiquadFilter } from './filters';
import {
  createRng,
  polyBlep,
  renderOscSample,
  SUPERSAW_DETUNE_RATIOS,
  SUPERSAW_GAINS,
  SUPERSAW_PHASE_OFFSETS,
} from './oscillators';

const MAX_VOICES_PER_TRACK = 16;
const CONTROL_INTERVAL = 8;
const TWO_PI = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

function stepToSeconds(step: number, secondsPerStep: number, swing: number): number {
  const safeSwing = clamp(swing, 0, 0.5);
  const whole = Math.floor(step);
  const frac = step - whole;
  const oddIndex = ((whole % 2) + 2) % 2;
  const swingOffset = oddIndex === 1 ? safeSwing * 0.66 : 0;
  return (whole + frac + swingOffset) * secondsPerStep;
}

function panGains(pan: number): [number, number] {
  const angle = (clamp(pan, -1, 1) + 1) * (Math.PI * 0.25);
  return [Math.cos(angle), Math.sin(angle)];
}

interface SynthVoice {
  noteOffSample: number;
  released: boolean;
  velocity: number;
  currentFreq: number;
  targetFreq: number;
  glideRate: number;
  osc1Phase: number;
  osc2Phase: number;
  subPhase: number;
  lfoPhase: number;
  osc1Super: Float64Array;
  osc2Super: Float64Array;
  ampEnv: AdsrEnvelope;
  filterEnv: AdsrEnvelope;
  filter: BiquadFilter;
  age: number;
}

interface ScheduledNote {
  startSample: number;
  endSample: number;
  pitch: number;
  velocity: number;
}

interface ScheduledDrumHit {
  startSample: number;
  buffer: Float32Array;
  panL: number;
  panR: number;
  volume: number;
  reverbSend: number;
}

function renderSupersawFromPhases(
  phases: Float64Array,
  baseDt: number,
  fmCycles: number,
): number {
  let sum = 0;
  for (let i = 0; i < SUPERSAW_DETUNE_RATIOS.length; i += 1) {
    const ratio = SUPERSAW_DETUNE_RATIOS[i];
    const dt = Math.max(1e-7, Math.min(0.49, baseDt * ratio));
    const shifted = phases[i] + fmCycles;
    const p = ((shifted % 1) + 1) % 1;
    sum += (2 * p - 1 - polyBlep(p, dt)) * SUPERSAW_GAINS[i];
    phases[i] = (phases[i] + dt) % 1;
  }
  return sum;
}

function createVoice(
  pitch: number,
  velocity: number,
  noteOffSample: number,
  sampleRate: number,
  track: SynthTrack,
  lastFreq: number | null,
  age: number,
): SynthVoice {
  const targetFreq = midiToFreq(clamp(pitch, 12, 120));
  const glideSeconds = clamp(track.patch.glide, 0, 0.3);
  const currentFreq = lastFreq !== null && glideSeconds > 0.001 ? lastFreq : targetFreq;
  const glideRate =
    glideSeconds > 0.001 ? Math.exp(-1 / (sampleRate * (glideSeconds * 0.35))) : 0;

  const ampEnv = new AdsrEnvelope();
  ampEnv.trigger(sampleRate, track.patch.ampEnv);

  const filterEnv = new AdsrEnvelope();
  filterEnv.trigger(sampleRate, track.patch.filterEnv);

  const filter = new BiquadFilter();
  filter.setParams(
    track.patch.filterType,
    track.patch.filterCutoff,
    track.patch.filterResonance,
    sampleRate,
  );

  return {
    noteOffSample,
    released: false,
    velocity: clamp(velocity, 0.05, 1.0),
    currentFreq,
    targetFreq,
    glideRate,
    osc1Phase: 0,
    osc2Phase: 0,
    subPhase: 0,
    lfoPhase: 0,
    osc1Super: new Float64Array(SUPERSAW_PHASE_OFFSETS),
    osc2Super: new Float64Array(SUPERSAW_PHASE_OFFSETS),
    ampEnv,
    filterEnv,
    filter,
    age,
  };
}

function buildSynthSchedule(
  track: SynthTrack,
  projectTotalSteps: number,
  renderSteps: number,
  secondsPerStep: number,
  swing: number,
  sampleRate: number,
  patternEndSample: number,
): ScheduledNote[] {
  const events: ScheduledNote[] = [];
  const patternLength = Math.max(16, projectTotalSteps);
  const loops = Math.ceil(renderSteps / patternLength);

  for (let loop = 0; loop < loops; loop += 1) {
    const stepOffset = loop * patternLength;
    for (const note of track.notes) {
      if (note.startStep < 0 || note.startStep >= patternLength || note.durationSteps <= 0) {
        continue;
      }
      const absStartStep = stepOffset + note.startStep;
      if (absStartStep >= renderSteps) {
        continue;
      }
      const absEndStep = Math.min(renderSteps, absStartStep + note.durationSteps);
      const startSample = Math.max(
        0,
        Math.round(stepToSeconds(absStartStep, secondsPerStep, swing) * sampleRate),
      );
      const rawEnd = Math.round(stepToSeconds(absEndStep, secondsPerStep, swing) * sampleRate);
      const endSample = Math.min(patternEndSample, Math.max(startSample + 16, rawEnd));

      events.push({
        startSample,
        endSample,
        pitch: note.pitch,
        velocity: note.velocity,
      });
    }
  }

  events.sort((a, b) => a.startSample - b.startSample);
  return events;
}

function buildDrumSchedule(
  drumTracks: DrumTrack[],
  anySolo: boolean,
  projectTotalSteps: number,
  renderSteps: number,
  secondsPerStep: number,
  swing: number,
  sampleRate: number,
): ScheduledDrumHit[] {
  const hits: ScheduledDrumHit[] = [];
  const patternLength = Math.max(16, projectTotalSteps);
  const hitCache = new Map<string, Float32Array>();

  const drumReverbSends: Record<DrumTrack['id'], number> = {
    kick: 0.02,
    snare: 0.16,
    hihat: 0.07,
    clap: 0.22,
  };

  for (const track of drumTracks) {
    const active = anySolo ? track.solo : !track.mute;
    if (!active || track.volume <= 0.0001) {
      continue;
    }
    const [panL, panR] = panGains(track.pan);
    const volume = clamp(track.volume, 0, 1.2);
    const reverbSend = drumReverbSends[track.id];

    for (let step = 0; step < renderSteps; step += 1) {
      const localStep = step % patternLength;
      const stepData = track.steps[localStep];
      if (!stepData || !stepData.active) {
        continue;
      }

      const vel = clamp(stepData.velocity, 0.1, 1.0);
      const quantizedVel = Math.round(vel * 100) / 100;
      const cacheKey = `${track.id}|${track.tuning.toFixed(2)}|${track.decay.toFixed(2)}|${quantizedVel}`;
      let buffer = hitCache.get(cacheKey);
      if (!buffer) {
        buffer = synthesizeDrumHit(track.id, sampleRate, quantizedVel, track.tuning, track.decay);
        hitCache.set(cacheKey, buffer);
      }

      const startSample = Math.max(
        0,
        Math.round(stepToSeconds(step, secondsPerStep, swing) * sampleRate),
      );
      hits.push({ startSample, buffer, panL, panR, volume, reverbSend });
    }
  }

  return hits;
}

/**
 * Pure TypeScript offline stereo studio renderer.
 * Runs identically in browser workers and headless Node.js environments.
 */
export function renderProjectToStereoPcm(
  project: SongProject,
  options?: { sampleRate?: number; bars?: number },
): RenderResult {
  const sampleRate = clamp(Math.round(options?.sampleRate ?? 44100), 8000, 192000);
  const bpm = clamp(project.bpm, 40, 240);
  const swing = clamp(project.swing, 0, 0.5);
  const secondsPerStep = 60 / bpm / 4;
  const projectTotalSteps = Math.max(16, Math.round(project.totalSteps / 16) * 16);
  const renderSteps =
    options?.bars !== undefined && Number.isFinite(options.bars)
      ? Math.max(16, Math.round(options.bars * 16))
      : projectTotalSteps;

  const patternDuration = renderSteps * secondsPerStep;
  const patternEndSample = Math.max(1, Math.round(patternDuration * sampleRate));
  const tailSeconds = project.fx.reverbEnabled || project.fx.delayEnabled ? 0.9 : 0.25;
  const numSamples = Math.max(1, patternEndSample + Math.round(tailSeconds * sampleRate));

  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);
  const synthL = new Float32Array(numSamples);
  const synthR = new Float32Array(numSamples);
  const delayInL = new Float32Array(numSamples);
  const delayInR = new Float32Array(numSamples);
  const reverbInL = new Float32Array(numSamples);
  const reverbInR = new Float32Array(numSamples);

  const anySolo =
    project.synthTracks.some((track) => track.solo) ||
    project.drumTracks.some((track) => track.solo);

  // 1. Render all active polyphonic synth tracks.
  for (let t = 0; t < project.synthTracks.length; t += 1) {
    const track = project.synthTracks[t];
    const isActive = anySolo ? track.solo : !track.mute;
    if (!isActive || track.volume <= 0.0001 || track.notes.length === 0) {
      continue;
    }

    const schedule = buildSynthSchedule(
      track,
      projectTotalSteps,
      renderSteps,
      secondsPerStep,
      swing,
      sampleRate,
      patternEndSample,
    );
    if (schedule.length === 0) {
      continue;
    }

    const patch = track.patch;
    const oscMix = clamp(patch.oscMix, 0, 1);
    const osc1Gain = 1 - oscMix;
    const osc2Gain = oscMix;
    const fmIndex = clamp(patch.fmIndex, 0, 4);
    const subLevel = clamp(patch.subLevel, 0, 1);
    const noiseLevel = clamp(patch.noiseLevel, 0, 1);
    const pw = clamp(patch.pulseWidth, 0.1, 0.9);
    const osc2PitchRatio = Math.pow(
      2,
      (clamp(patch.osc2Semitones, -24, 24) + clamp(patch.osc2DetuneCents, -100, 100) / 100) / 12,
    );
    const lfoRate = clamp(patch.lfoRate, 0.1, 20);
    const lfoDepth = clamp(patch.lfoDepth, 0, 1);
    const lfoDt = lfoRate / sampleRate;
    const filterEnvAmt = clamp(patch.filterEnvAmount, -4000, 8000);
    const trackVol = clamp(track.volume, 0, 1.2) * 0.34;
    const [panL, panR] = panGains(track.pan);
    const delaySend = clamp(track.delaySend, 0, 1);
    const reverbSend = clamp(track.reverbSend, 0, 1);

    const noiseRng = createRng(0x20260000 + t * 7919);
    const voices: SynthVoice[] = [];
    let eventIdx = 0;
    let voiceCounter = 0;
    let lastFreq: number | null = null;

    for (let i = 0; i < numSamples; i += 1) {
      while (eventIdx < schedule.length && schedule[eventIdx].startSample <= i) {
        const note = schedule[eventIdx];
        eventIdx += 1;

        if (voices.length >= MAX_VOICES_PER_TRACK) {
          let stealIdx = 0;
          for (let v = 1; v < voices.length; v += 1) {
            if (voices[v].released && !voices[stealIdx].released) {
              stealIdx = v;
            } else if (voices[v].age < voices[stealIdx].age) {
              stealIdx = v;
            }
          }
          voices.splice(stealIdx, 1);
        }

        const voice = createVoice(
          note.pitch,
          note.velocity,
          note.endSample,
          sampleRate,
          track,
          lastFreq,
          voiceCounter,
        );
        voiceCounter += 1;
        lastFreq = voice.targetFreq;
        voices.push(voice);
      }

      if (voices.length === 0) {
        continue;
      }

      let trackSample = 0;
      const updateFilter = (i & (CONTROL_INTERVAL - 1)) === 0;

      for (let v = voices.length - 1; v >= 0; v -= 1) {
        const voice = voices[v];
        if (!voice.released && i >= voice.noteOffSample) {
          voice.released = true;
          voice.ampEnv.releaseNote();
          voice.filterEnv.releaseNote();
        }

        const amp = voice.ampEnv.nextSample();
        const filtEnv = voice.filterEnv.nextSample();

        if (voice.ampEnv.isDone()) {
          voices.splice(v, 1);
          continue;
        }

        if (voice.glideRate > 0) {
          voice.currentFreq =
            voice.targetFreq + (voice.currentFreq - voice.targetFreq) * voice.glideRate;
        }

        const lfoRaw =
          patch.lfoTarget !== 'none' && lfoDepth > 0
            ? renderOscSample(patch.lfoWave, voice.lfoPhase, lfoDt)
            : 0;
        voice.lfoPhase = (voice.lfoPhase + lfoDt) % 1;

        const pitchMod =
          patch.lfoTarget === 'pitch' ? Math.pow(2, (lfoRaw * lfoDepth * 1.5) / 12) : 1;
        const baseFreq = voice.currentFreq * pitchMod;
        const dt1 = Math.max(1e-7, Math.min(0.49, baseFreq / sampleRate));
        const dt2 = Math.max(1e-7, Math.min(0.49, (baseFreq * osc2PitchRatio) / sampleRate));
        const dtSub = Math.max(1e-7, Math.min(0.49, (baseFreq * 0.5) / sampleRate));

        let osc2Sample: number;
        if (patch.osc2Wave === 'supersaw') {
          osc2Sample = renderSupersawFromPhases(voice.osc2Super, dt2, 0);
        } else {
          osc2Sample = renderOscSample(patch.osc2Wave, voice.osc2Phase, dt2, pw, 0);
          voice.osc2Phase = (voice.osc2Phase + dt2) % 1;
        }

        const fmRad = fmIndex > 0 ? osc2Sample * fmIndex * Math.PI * 1.5 : 0;
        const fmCycles = fmRad / TWO_PI;

        let osc1Sample: number;
        if (patch.osc1Wave === 'supersaw') {
          osc1Sample = renderSupersawFromPhases(voice.osc1Super, dt1, fmCycles);
        } else {
          osc1Sample = renderOscSample(patch.osc1Wave, voice.osc1Phase, dt1, pw, fmRad);
          voice.osc1Phase = (voice.osc1Phase + dt1) % 1;
        }

        const subSample = subLevel > 0 ? Math.sin(voice.subPhase * TWO_PI) * subLevel * 0.65 : 0;
        voice.subPhase = (voice.subPhase + dtSub) % 1;

        const noiseSample = noiseLevel > 0 ? (noiseRng() * 2 - 1) * noiseLevel * 0.4 : 0;
        const mixed = osc1Sample * osc1Gain + osc2Sample * osc2Gain + subSample + noiseSample;

        if (updateFilter) {
          const lfoCut = patch.lfoTarget === 'cutoff' ? lfoRaw * lfoDepth * 2600 : 0;
          const cutoff = patch.filterCutoff + filtEnv * filterEnvAmt + lfoCut;
          voice.filter.setParams(patch.filterType, cutoff, patch.filterResonance, sampleRate);
        }

        const filtered = voice.filter.process(mixed);
        const lfoAmp =
          patch.lfoTarget === 'amp' ? 1 - lfoDepth * 0.45 * (0.5 - 0.5 * lfoRaw) : 1;

        trackSample += filtered * amp * voice.velocity * lfoAmp;
      }

      const scaled = trackSample * trackVol;
      const sampleL = scaled * panL;
      const sampleR = scaled * panR;

      synthL[i] += sampleL;
      synthR[i] += sampleR;
      if (delaySend > 0) {
        delayInL[i] += sampleL * delaySend;
        delayInR[i] += sampleR * delaySend;
      }
      if (reverbSend > 0) {
        reverbInL[i] += sampleL * reverbSend;
        reverbInR[i] += sampleR * reverbSend;
      }
    }
  }

  // 2. Render all active analog drum tracks.
  const drumHits = buildDrumSchedule(
    project.drumTracks,
    anySolo,
    projectTotalSteps,
    renderSteps,
    secondsPerStep,
    swing,
    sampleRate,
  );
  for (const hit of drumHits) {
    const end = Math.min(numSamples, hit.startSample + hit.buffer.length);
    for (let i = hit.startSample; i < end; i += 1) {
      const s = hit.buffer[i - hit.startSample] * hit.volume;
      const sL = s * hit.panL;
      const sR = s * hit.panR;
      left[i] += sL;
      right[i] += sR;
      if (hit.reverbSend > 0) {
        reverbInL[i] += sL * hit.reverbSend;
        reverbInR[i] += sR * hit.reverbSend;
      }
    }
  }

  // 3. Apply Master FX Rack (chorus on synths -> sends -> drive -> master gain -> limiter).
  const fx = project.fx;
  const chorus = new StereoChorus(sampleRate);
  chorus.setParams(fx.chorusRate, fx.chorusDepth);
  const chorusMix = fx.chorusEnabled ? clamp(fx.chorusMix, 0, 1) : 0;

  const delay = new StereoPingPongDelay(sampleRate, 2.5);
  const delayTimeSec = clamp(fx.delayTimeSteps, 1, 8) * secondsPerStep;
  delay.setParams(delayTimeSec, fx.delayFeedback, 3400);
  const delayMix = fx.delayEnabled ? clamp(fx.delayMix, 0, 1) : 0;

  const reverb = new SchroederReverb(sampleRate);
  reverb.setParams(fx.reverbSize, fx.reverbDamping);
  const reverbMix = fx.reverbEnabled ? clamp(fx.reverbMix, 0, 1) : 0;

  const driveEnabled = fx.driveEnabled && fx.driveAmount > 0.001;
  const driveAmount = clamp(fx.driveAmount, 0, 1);
  const masterGain = clamp(fx.masterVolume, 0, 1.25);
  const limiter = new StereoLimiter(sampleRate);

  const fadeOutSamples = Math.min(numSamples, Math.max(64, Math.round(sampleRate * 0.12)));
  const fadeStart = numSamples - fadeOutSamples;

  let peakLinear = 0;
  let sumSquares = 0;

  for (let i = 0; i < numSamples; i += 1) {
    let sL = synthL[i];
    let sR = synthR[i];

    if (chorusMix > 0) {
      const [cL, cR] = chorus.process(sL, sR);
      sL = sL * (1 - chorusMix * 0.5) + cL * chorusMix;
      sR = sR * (1 - chorusMix * 0.5) + cR * chorusMix;
    }

    let mixL = left[i] + sL;
    let mixR = right[i] + sR;

    if (delayMix > 0) {
      const [dL, dR] = delay.process(delayInL[i], delayInR[i]);
      mixL += dL * delayMix;
      mixR += dR * delayMix;
    }

    if (reverbMix > 0) {
      const [rL, rR] = reverb.process(reverbInL[i], reverbInR[i]);
      mixL += rL * reverbMix;
      mixR += rR * reverbMix;
    }

    if (driveEnabled) {
      mixL = softClipDrive(mixL, driveAmount);
      mixR = softClipDrive(mixR, driveAmount);
    }

    mixL *= masterGain;
    mixR *= masterGain;

    if (i >= fadeStart) {
      const fade = (numSamples - i) / fadeOutSamples;
      mixL *= fade;
      mixR *= fade;
    }

    if (fx.limiterEnabled) {
      [mixL, mixR] = limiter.process(mixL, mixR);
    } else {
      mixL = Number.isFinite(mixL) ? clamp(mixL, -0.99, 0.99) : 0;
      mixR = Number.isFinite(mixR) ? clamp(mixR, -0.99, 0.99) : 0;
    }

    left[i] = mixL;
    right[i] = mixR;

    const absPeak = Math.max(Math.abs(mixL), Math.abs(mixR));
    if (absPeak > peakLinear) {
      peakLinear = absPeak;
    }
    sumSquares += mixL * mixL + mixR * mixR;
  }

  const rms = Math.sqrt(sumSquares / (2 * numSamples));
  const peakDb = peakLinear > 1e-12 ? Math.max(-96, 20 * Math.log10(peakLinear)) : -96;
  const rmsDb = rms > 1e-12 ? Math.max(-96, 20 * Math.log10(rms)) : -96;

  return {
    left,
    right,
    sampleRate,
    durationSeconds: numSamples / sampleRate,
    peakLinear,
    peakDb,
    rmsDb,
  };
}
