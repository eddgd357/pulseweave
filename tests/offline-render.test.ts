import { describe, expect, it } from 'vitest';
import { renderProjectToStereoPcm } from '@/core/dsp/offlineRenderer';
import { PRESETS } from '@/core/presets';
import type { SongProject } from '@/core/types';

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function measureRms(left: Float32Array, right: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < left.length; i += 1) {
    sumSq += left[i] * left[i] + right[i] * right[i];
  }
  return Math.sqrt(sumSq / (2 * left.length));
}

describe('offline stereo renderer', () => {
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
});
