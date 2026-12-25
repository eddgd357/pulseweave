import { afterEach, describe, expect, it } from 'vitest';
import { renderProjectToStereoPcm } from '@/core/dsp/offlineRenderer';
import { getPresetById, PRESETS } from '@/core/presets';
import type { SongProject } from '@/core/types';

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function measureRms(left: Float32Array, right: Float32Array, start = 0, end = left.length): number {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.min(left.length, end);
  const count = Math.max(1, safeEnd - safeStart);
  let sumSq = 0;
  for (let i = safeStart; i < safeEnd; i += 1) {
    sumSq += left[i] * left[i] + right[i] * right[i];
  }
  return Math.sqrt(sumSq / (2 * count));
}

function measurePeak(left: Float32Array, right: Float32Array, start = 0, end = left.length): number {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.min(left.length, end);
  let peak = 0;
  for (let i = safeStart; i < safeEnd; i += 1) {
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  return peak;
}

function measureHighFreqEnergy(left: Float32Array, right: Float32Array): number {
  let sum = 0;
  for (let i = 1; i < left.length; i += 1) {
    const dl = left[i] - left[i - 1];
    const dr = right[i] - right[i - 1];
    sum += dl * dl + dr * dr;
  }
  return sum / Math.max(1, 2 * (left.length - 1));
}

describe('offline stereo renderer', () => {
  // Yield the event loop between synchronous CPU-bound DSP renders so Vitest worker RPC stays responsive on CI runners.
  afterEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

  it('covers all 12 built-in studio presets', () => {
    expect(PRESETS).toHaveLength(12);
  });

  it.each(PRESETS.map((p) => [p.id, p.project] as const))(
    'renders preset %s with finite stereo audio, healthy RMS (-24..-5 dB), and peak <= 0 dB',
    (_id, project) => {
      const result = renderProjectToStereoPcm(project, { sampleRate: 44100 });

      expect(result.sampleRate).toBe(44100);
      expect(result.left).toBeInstanceOf(Float32Array);
      expect(result.right).toBeInstanceOf(Float32Array);
      expect(result.left.length).toBe(result.right.length);
      expect(result.left.length).toBeGreaterThan(44100);
      expect(result.durationSeconds).toBeCloseTo(result.left.length / result.sampleRate, 6);

      let maxAbs = 0;
      for (let i = 0; i < result.left.length; i += 1) {
        const l = result.left[i];
        const r = result.right[i];
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(l), Math.abs(r));
      }

      const manualRms = measureRms(result.left, result.right);
      const manualRmsDb = 20 * Math.log10(Math.max(manualRms, 1e-12));
      const manualPeakDb = 20 * Math.log10(Math.max(maxAbs, 1e-12));

      expect(result.peakLinear).toBeCloseTo(maxAbs, 6);
      expect(result.peakDb).toBeCloseTo(manualPeakDb, 4);
      expect(result.rmsDb).toBeCloseTo(manualRmsDb, 4);

      expect(result.rmsDb).toBeGreaterThanOrEqual(-24);
      expect(result.rmsDb).toBeLessThanOrEqual(-5);
      expect(result.peakDb).toBeLessThanOrEqual(0);
      expect(result.peakLinear).toBeLessThanOrEqual(0.990001);
    },
    20_000,
  );

  it('is bit-for-bit deterministic across repeated renders', () => {
    const project = PRESETS[0].project;
    const first = renderProjectToStereoPcm(project, { sampleRate: 44100, bars: 1 });
    const second = renderProjectToStereoPcm(project, { sampleRate: 44100, bars: 1 });

    expect(first.left.length).toBe(second.left.length);
    expect(first.peakLinear).toBe(second.peakLinear);
    expect(first.peakDb).toBe(second.peakDb);
    expect(first.rmsDb).toBe(second.rmsDb);

    // Bit-for-bit equality check on underlying bytes (distinguishes -0 / NaN).
    expect(Buffer.from(first.left.buffer).equals(Buffer.from(second.left.buffer))).toBe(true);
    expect(Buffer.from(first.right.buffer).equals(Buffer.from(second.right.buffer))).toBe(true);
  });

  it('renders silence/near-silence when all synth and drum tracks are muted', () => {
    const project = cloneProject(PRESETS[0].project);
    for (const track of project.synthTracks) {
      track.mute = true;
      track.solo = false;
    }
    for (const drum of project.drumTracks) {
      drum.mute = true;
      drum.solo = false;
    }

    const result = renderProjectToStereoPcm(project, { sampleRate: 44100, bars: 1 });
    expect(result.peakLinear).toBeLessThanOrEqual(1e-6);
    expect(result.rmsDb).toBeLessThanOrEqual(-90);
  });

  it('isolates energy when soloing a single drum track', () => {
    const fullProject = cloneProject(PRESETS[0].project);
    const fullRender = renderProjectToStereoPcm(fullProject, { sampleRate: 44100, bars: 1 });

    const soloKickProject = cloneProject(PRESETS[0].project);
    for (const track of soloKickProject.synthTracks) {
      track.mute = false;
      track.solo = false;
    }
    for (const drum of soloKickProject.drumTracks) {
      drum.mute = false;
      drum.solo = drum.id === 'kick';
    }
    const soloKickRender = renderProjectToStereoPcm(soloKickProject, {
      sampleRate: 44100,
      bars: 1,
    });

    const manualIsolateProject = cloneProject(PRESETS[0].project);
    for (const track of manualIsolateProject.synthTracks) {
      track.mute = true;
      track.solo = false;
    }
    for (const drum of manualIsolateProject.drumTracks) {
      drum.mute = drum.id !== 'kick';
      drum.solo = false;
    }
    const manualIsolateRender = renderProjectToStereoPcm(manualIsolateProject, {
      sampleRate: 44100,
      bars: 1,
    });

    expect(soloKickRender.rmsDb).toBeGreaterThan(-40);
    expect(soloKickRender.rmsDb).toBeLessThan(fullRender.rmsDb);
    expect(
      Buffer.from(soloKickRender.left.buffer).equals(Buffer.from(manualIsolateRender.left.buffer)),
    ).toBe(true);
    expect(
      Buffer.from(soloKickRender.right.buffer).equals(
        Buffer.from(manualIsolateRender.right.buffer),
      ),
    ).toBe(true);
  });

  it('scales output length cleanly between 1 bar and 2 bars', () => {
    const project = PRESETS[0].project;
    const sampleRate = 44100;
    const oneBar = renderProjectToStereoPcm(project, { sampleRate, bars: 1 });
    const twoBars = renderProjectToStereoPcm(project, { sampleRate, bars: 2 });

    const expectedBarDuration = (60 / project.bpm) * 4;
    expect(twoBars.left.length).toBeGreaterThan(oneBar.left.length);
    expect(twoBars.durationSeconds - oneBar.durationSeconds).toBeCloseTo(expectedBarDuration, 3);

    const expectedDiffSamples = Math.round(expectedBarDuration * sampleRate);
    expect(Math.abs(twoBars.left.length - oneBar.left.length - expectedDiffSamples)).toBeLessThanOrEqual(
      1,
    );
  });

  it('clamps output inside [-0.99, 0.99] even with limiter disabled', () => {
    const project = cloneProject(PRESETS[0].project);
    project.fx.limiterEnabled = false;
    project.fx.masterVolume = 1.25;

    const result = renderProjectToStereoPcm(project, { sampleRate: 48000, bars: 1 });
    expect(result.sampleRate).toBe(48000);
    expect(result.peakLinear).toBeLessThanOrEqual(0.990001);
  });

  describe('multi-section arrangement rendering (useArrangement: true)', () => {
    it('scales duration accurately across multi-section repeats and stays deterministic', () => {
      const sampleRate = 44100;
      const project = cloneProject(PRESETS[0].project);
      project.bpm = 150;
      project.swing = 0;
      project.totalSteps = 16; // 1 bar per pattern loop
      project.arrangement = [
        {
          id: 'arr-intro',
          name: 'Intro',
          color: '#38bdf8',
          repeats: 1,
          activeSynthTrackIds: ['track-pad'],
          activeDrumTrackIds: ['hihat'],
          filterScale: 0.75,
        },
        {
          id: 'arr-drop',
          name: 'Drop',
          color: '#f43f5e',
          repeats: 2,
          activeSynthTrackIds: project.synthTracks.map((t) => t.id),
          activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
          filterScale: 1.15,
        },
        {
          id: 'arr-outro',
          name: 'Outro',
          color: '#10b981',
          repeats: 1,
          activeSynthTrackIds: ['track-pad', 'track-bass'],
          activeDrumTrackIds: ['kick'],
          filterScale: 0.65,
        },
      ];

      const singleLoop = renderProjectToStereoPcm(project, { sampleRate });
      const arrangedA = renderProjectToStereoPcm(project, { sampleRate, useArrangement: true });
      const arrangedB = renderProjectToStereoPcm(project, { sampleRate, useArrangement: true });
      const arrangedCapped = renderProjectToStereoPcm(project, {
        sampleRate,
        useArrangement: true,
        bars: 2,
      });

      const secondsPerBar = (60 / project.bpm) * 4;
      // 1 + 2 + 1 = 4 bars total vs 1 bar single loop -> +3 bars difference
      expect(arrangedA.durationSeconds - singleLoop.durationSeconds).toBeCloseTo(
        3 * secondsPerBar,
        3,
      );
      expect(
        Math.abs(
          arrangedA.left.length - singleLoop.left.length - Math.round(3 * secondsPerBar * sampleRate),
        ),
      ).toBeLessThanOrEqual(1);

      // Capping with bars: 2 yields 2 bars (+1 bar over single loop)
      expect(arrangedCapped.durationSeconds - singleLoop.durationSeconds).toBeCloseTo(
        secondsPerBar,
        3,
      );

      // Finite, bounded, healthy, and bit-for-bit deterministic
      expect(arrangedA.peakDb).toBeLessThanOrEqual(0);
      expect(arrangedA.rmsDb).toBeGreaterThan(-28);
      expect(Buffer.from(arrangedA.left.buffer).equals(Buffer.from(arrangedB.left.buffer))).toBe(
        true,
      );
      expect(Buffer.from(arrangedA.right.buffer).equals(Buffer.from(arrangedB.right.buffer))).toBe(
        true,
      );
    });

    it('respects per-section activeSynthTrackIds and activeDrumTrackIds masks', () => {
      const sampleRate = 44100;
      const base = cloneProject(PRESETS[0].project);
      base.bpm = 150;
      base.swing = 0;
      base.totalSteps = 16;
      base.fx.reverbEnabled = false;
      base.fx.delayEnabled = false;
      base.fx.chorusEnabled = false;

      const barSamples = Math.round(((60 / base.bpm) * 4) * sampleRate);

      // 1) Synth isolation: Section 1 silent, Section 2 enables only track-lead
      const synthTest = cloneProject(base);
      synthTest.arrangement = [
        {
          id: 'sec-silent',
          name: 'Silent',
          color: '#64748b',
          repeats: 1,
          activeSynthTrackIds: [],
          activeDrumTrackIds: [],
        },
        {
          id: 'sec-lead-only',
          name: 'Lead Only',
          color: '#22d3ee',
          repeats: 1,
          activeSynthTrackIds: ['track-lead'],
          activeDrumTrackIds: [],
        },
      ];
      const synthRender = renderProjectToStereoPcm(synthTest, { sampleRate, useArrangement: true });
      const sec1PeakSynth = measurePeak(synthRender.left, synthRender.right, 0, barSamples);
      const sec2RmsSynth = measureRms(
        synthRender.left,
        synthRender.right,
        barSamples,
        barSamples * 2,
      );
      expect(sec1PeakSynth).toBeLessThanOrEqual(1e-6);
      expect(20 * Math.log10(Math.max(sec2RmsSynth, 1e-12))).toBeGreaterThan(-40);

      // 2) Drum isolation: Section 1 silent, Section 2 enables only kick drum
      const drumTest = cloneProject(base);
      drumTest.arrangement = [
        {
          id: 'sec-silent',
          name: 'Silent',
          color: '#64748b',
          repeats: 1,
          activeSynthTrackIds: [],
          activeDrumTrackIds: [],
        },
        {
          id: 'sec-kick-only',
          name: 'Kick Only',
          color: '#fb7185',
          repeats: 1,
          activeSynthTrackIds: [],
          activeDrumTrackIds: ['kick'],
        },
      ];
      const drumRender = renderProjectToStereoPcm(drumTest, { sampleRate, useArrangement: true });
      const sec1PeakDrum = measurePeak(drumRender.left, drumRender.right, 0, barSamples);
      const sec2RmsDrum = measureRms(drumRender.left, drumRender.right, barSamples, barSamples * 2);
      expect(sec1PeakDrum).toBeLessThanOrEqual(1e-6);
      expect(20 * Math.log10(Math.max(sec2RmsDrum, 1e-12))).toBeGreaterThan(-40);
    });

    it('modulates synth filter brightness via per-section filterScale', () => {
      const sampleRate = 44100;
      const makeFilterTestProject = (filterScale: number): SongProject => {
        const p = cloneProject(PRESETS[0].project);
        p.bpm = 150;
        p.swing = 0;
        p.totalSteps = 16;
        p.fx.reverbEnabled = false;
        p.fx.delayEnabled = false;
        p.fx.chorusEnabled = false;
        p.fx.driveEnabled = false;
        p.fx.limiterEnabled = false;
        p.fx.masterVolume = 0.8;

        for (const t of p.synthTracks) {
          t.mute = t.id !== 'track-lead';
          t.solo = false;
        }
        for (const d of p.drumTracks) {
          d.mute = true;
          d.solo = false;
        }

        const lead = p.synthTracks.find((t) => t.id === 'track-lead')!;
        lead.delaySend = 0;
        lead.reverbSend = 0;
        lead.patch = {
          ...lead.patch,
          osc1Wave: 'saw',
          osc2Wave: 'saw',
          oscMix: 0,
          fmIndex: 0,
          subLevel: 0,
          noiseLevel: 0,
          filterType: 'lowpass',
          filterCutoff: 1100,
          filterResonance: 1.0,
          filterEnvAmount: 0,
          ampEnv: { attack: 0.005, decay: 0.05, sustain: 1.0, release: 0.02 },
          filterEnv: { attack: 0.005, decay: 0.05, sustain: 1.0, release: 0.02 },
          lfoTarget: 'none',
          lfoDepth: 0,
          glide: 0,
        };
        lead.notes = [
          { id: 'sustained-saw', pitch: 48, startStep: 0, durationSteps: 14, velocity: 0.9 },
        ];
        p.arrangement = [
          {
            id: 'sec-brightness',
            name: 'Filter Test',
            color: '#38bdf8',
            repeats: 1,
            activeSynthTrackIds: ['track-lead'],
            activeDrumTrackIds: [],
            filterScale,
          },
        ];
        return p;
      };

      const dark = renderProjectToStereoPcm(makeFilterTestProject(0.4), {
        sampleRate,
        useArrangement: true,
      });
      const bright = renderProjectToStereoPcm(makeFilterTestProject(1.3), {
        sampleRate,
        useArrangement: true,
      });

      const darkHf = measureHighFreqEnergy(dark.left, dark.right);
      const brightHf = measureHighFreqEnergy(bright.left, bright.right);

      expect(Number.isFinite(darkHf)).toBe(true);
      expect(Number.isFinite(brightHf)).toBe(true);
      expect(brightHf).toBeGreaterThan(darkHf * 2.0);
      expect(bright.rmsDb).toBeGreaterThan(dark.rmsDb);
    });
  });

  describe('arpeggiated track rendering', () => {
    it('expands arpeggiated synth chords into distinct, deterministic stereo audio', () => {
      const sampleRate = 44100;
      const base = cloneProject(getPresetById('neon-vaporwave')!.project);
      for (const t of base.synthTracks) {
        t.mute = t.id !== 'track-arp';
        t.solo = false;
      }
      for (const d of base.drumTracks) {
        d.mute = true;
        d.solo = false;
      }

      const arpActiveRender = renderProjectToStereoPcm(base, { sampleRate, bars: 2 });

      const arpOffProject = cloneProject(base);
      const arpTrackOff = arpOffProject.synthTracks.find((t) => t.id === 'track-arp')!;
      arpTrackOff.arp = { ...arpTrackOff.arp!, mode: 'off' };
      const arpOffRender = renderProjectToStereoPcm(arpOffProject, { sampleRate, bars: 2 });

      expect(arpActiveRender.peakDb).toBeLessThanOrEqual(0);
      expect(arpActiveRender.rmsDb).toBeGreaterThan(-35);
      expect(arpOffRender.rmsDb).toBeGreaterThan(-35);
      expect(
        Buffer.from(arpActiveRender.left.buffer).equals(Buffer.from(arpOffRender.left.buffer)),
      ).toBe(false);

      // Seeded random arpeggiator mode renders deterministically bit-for-bit
      const randomArpProject = cloneProject(base);
      const randomTrack = randomArpProject.synthTracks.find((t) => t.id === 'track-arp')!;
      randomTrack.arp = { mode: 'random', rateSteps: 1, octaves: 2, gate: 0.65 };

      const rand1 = renderProjectToStereoPcm(randomArpProject, { sampleRate, bars: 1 });
      const rand2 = renderProjectToStereoPcm(randomArpProject, { sampleRate, bars: 1 });
      expect(rand1.peakDb).toBeLessThanOrEqual(0);
      expect(rand1.rmsDb).toBeGreaterThan(-35);
      expect(Buffer.from(rand1.left.buffer).equals(Buffer.from(rand2.left.buffer))).toBe(true);
      expect(Buffer.from(rand1.right.buffer).equals(Buffer.from(rand2.right.buffer))).toBe(true);
    });
  });
});
