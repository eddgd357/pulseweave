import { expandTrackNotes } from '../arpeggiator';
import { midiToFreq } from '../theory';
import type {
  DrumTrack,
  DrumVoiceId,
  RenderResult,
  SongProject,
  SongSection,
  SynthTrack,
} from '../types';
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

interface ArrangementSegment {
  startStep: number;
  endStep: number;
  startSample: number;
  endSample: number;
  activeSynthTrackIds: ReadonlySet<string>;
  activeDrumTrackIds: ReadonlySet<DrumVoiceId>;
  filterScale: number;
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
  initialFilterScale = 1,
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
    initialFilterScale === 1
      ? track.patch.filterCutoff
      : track.patch.filterCutoff * initialFilterScale,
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

function buildArrangementTimeline(
  arrangement: SongSection[],
  projectTotalSteps: number,
  requestedSteps: number | null,
  secondsPerStep: number,
  swing: number,
  sampleRate: number,
): { segments: ArrangementSegment[]; totalSteps: number; patternEndSample: number } {
  const naturalTotalSteps = arrangement.reduce((sum, sec) => {
    const repeats = Math.round(clamp(sec.repeats, 1, 4));
    return sum + repeats * projectTotalSteps;
  }, 0);

  const targetSteps =
    requestedSteps !== null ? Math.max(16, requestedSteps) : Math.max(16, naturalTotalSteps);
  const patternEndSample = Math.max(1, Math.round(targetSteps * secondsPerStep * sampleRate));

  const segments: ArrangementSegment[] = [];
  let cursorStep = 0;
  let secIdx = 0;

  while (cursorStep < targetSteps) {
    const section = arrangement[secIdx % arrangement.length];
    const repeats = Math.round(clamp(section.repeats, 1, 4));
    const segSteps = repeats * projectTotalSteps;
    const startStep = cursorStep;
    const endStep = Math.min(targetSteps, startStep + segSteps);
    const startSample = Math.max(
      0,
      Math.round(stepToSeconds(startStep, secondsPerStep, swing) * sampleRate),
    );
    const endSample = Math.min(
      patternEndSample,
      Math.max(startSample, Math.round(stepToSeconds(endStep, secondsPerStep, swing) * sampleRate)),
    );

    segments.push({
      startStep,
      endStep,
      startSample,
      endSample,
      activeSynthTrackIds: new Set(section.activeSynthTrackIds),
      activeDrumTrackIds: new Set(section.activeDrumTrackIds),
      filterScale:
        section.filterScale !== undefined ? clamp(section.filterScale, 0.4, 1.3) : 1.0,
    });

    cursorStep = endStep;
    secIdx += 1;
  }

  return { segments, totalSteps: targetSteps, patternEndSample };
}

function buildSynthSchedule(
  track: SynthTrack,
  projectTotalSteps: number,
  renderSteps: number,
  secondsPerStep: number,
  swing: number,
  sampleRate: number,
  patternEndSample: number,
  segments: ArrangementSegment[] | null,
): ScheduledNote[] {
  const events: ScheduledNote[] = [];
  const patternLength = Math.max(16, projectTotalSteps);
  const expandedNotes = expandTrackNotes(track, patternLength);
  if (expandedNotes.length === 0) {
    return events;
  }

  if (segments) {
    for (const seg of segments) {
      if (!seg.activeSynthTrackIds.has(track.id)) {
        continue;
      }
      const segLoops = Math.ceil((seg.endStep - seg.startStep) / patternLength);
      for (let loop = 0; loop < segLoops; loop += 1) {
        const stepOffset = seg.startStep + loop * patternLength;
        for (const note of expandedNotes) {
          if (note.startStep < 0 || note.startStep >= patternLength || note.durationSteps <= 0) {
            continue;
          }
          const absStartStep = stepOffset + note.startStep;
          if (absStartStep >= seg.endStep || absStartStep >= renderSteps) {
            continue;
          }
          const absEndStep = Math.min(seg.endStep, renderSteps, absStartStep + note.durationSteps);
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
    }
  } else {
    const loops = Math.ceil(renderSteps / patternLength);
    for (let loop = 0; loop < loops; loop += 1) {
      const stepOffset = loop * patternLength;
      for (const note of expandedNotes) {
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
  segments: ArrangementSegment[] | null,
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

    const pushDrumStep = (step: number, localStep: number): void => {
      const stepData = track.steps[localStep];
      if (!stepData || !stepData.active) {
        return;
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
    };

    if (segments) {
      for (const seg of segments) {
        if (!seg.activeDrumTrackIds.has(track.id)) {
          continue;
        }
        const segEnd = Math.min(seg.endStep, renderSteps);
        for (let step = seg.startStep; step < segEnd; step += 1) {
          pushDrumStep(step, (step - seg.startStep) % patternLength);
        }
      }
    } else {
      for (let step = 0; step < renderSteps; step += 1) {
        pushDrumStep(step, step % patternLength);
      }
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
  options?: { sampleRate?: number; bars?: number; useArrangement?: boolean },
): RenderResult {
  const sampleRate = clamp(Math.round(options?.sampleRate ?? 44100), 8000, 192000);
  const bpm = clamp(project.bpm, 40, 240);
  const swing = clamp(project.swing, 0, 0.5);
  const secondsPerStep = 60 / bpm / 4;
  const projectTotalSteps = Math.max(16, Math.round(project.totalSteps / 16) * 16);

  const hasArrangement = Boolean(
    options?.useArrangement &&
      Array.isArray(project.arrangement) &&
      project.arrangement.length > 0,
  );
  const requestedBarsSteps =
    options?.bars !== undefined && Number.isFinite(options.bars)
      ? Math.max(16, Math.round(options.bars * 16))
      : null;

  let segments: ArrangementSegment[] | null = null;
  let renderSteps: number;
  let patternEndSample: number;

  if (hasArrangement && project.arrangement) {
    const timeline = buildArrangementTimeline(
      project.arrangement,
      projectTotalSteps,
      requestedBarsSteps,
      secondsPerStep,
      swing,
      sampleRate,
    );
    segments = timeline.segments;
    renderSteps = timeline.totalSteps;
    patternEndSample = timeline.patternEndSample;
  } else {
    renderSteps = requestedBarsSteps ?? projectTotalSteps;
    const patternDuration = renderSteps * secondsPerStep;
    patternEndSample = Math.max(1, Math.round(patternDuration * sampleRate));
  }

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
      segments,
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
    const useFilterScale = segments !== null && segments.length > 0;
    let segCursor = 0;
    let smoothedFilterScale = segments && segments.length > 0 ? segments[0].filterScale : 1;
    const filterScaleAlpha = 1 - Math.exp(-CONTROL_INTERVAL / (sampleRate * 0.04));

    for (let i = 0; i < numSamples; i += 1) {
      if (useFilterScale && segments) {
        while (segCursor + 1 < segments.length && i >= segments[segCursor + 1].startSample) {
          segCursor += 1;
        }
        if (voices.length === 0) {
          smoothedFilterScale = segments[segCursor].filterScale;
        }
      }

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
          useFilterScale ? smoothedFilterScale : 1,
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
      if (updateFilter && useFilterScale && segments) {
        const targetScale = segments[segCursor].filterScale;
        smoothedFilterScale += (targetScale - smoothedFilterScale) * filterScaleAlpha;
      }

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
          const cutoff = useFilterScale
            ? (patch.filterCutoff + filtEnv * filterEnvAmt) * smoothedFilterScale + lfoCut
            : patch.filterCutoff + filtEnv * filterEnvAmt + lfoCut;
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
    segments,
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
