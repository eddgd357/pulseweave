import { describe, expect, it } from 'vitest';
import { expandTrackNotes, getDefaultArrangement } from '@/core/arpeggiator';
import { PRESETS } from '@/core/presets';
import type { ArpConfig, MidiNote, SongProject, SynthTrack } from '@/core/types';
import { validateProject } from '@/core/validator';

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function makeTrack(notes: MidiNote[], arp?: ArpConfig, id = 'track-arp-test'): SynthTrack {
  const base = cloneProject(PRESETS[0].project).synthTracks[0];
  return {
    ...base,
    id,
    name: 'Test Arp Synth',
    notes,
    arp,
  };
}

function makeChord(pitches: number[], startStep: number, durationSteps: number, velocity = 0.8): MidiNote[] {
  return pitches.map((pitch, idx) => ({
    id: `n-${startStep}-${idx}`,
    pitch,
    startStep,
    durationSteps,
    velocity,
  }));
}

describe('arpeggiator and default arrangement', () => {
  describe('expandTrackNotes modes', () => {
    const triad = makeChord([64, 60, 67], 0, 8, 0.82); // deliberately unsorted C-E-G

    it('returns track.notes unchanged when arp is absent or mode is "off"', () => {
      const noArpTrack = makeTrack(triad, undefined);
      expect(expandTrackNotes(noArpTrack, 16)).toBe(noArpTrack.notes);

      const offTrack = makeTrack(triad, {
        mode: 'off',
        rateSteps: 1,
        octaves: 2,
        gate: 0.7,
      });
      expect(expandTrackNotes(offTrack, 16)).toBe(offTrack.notes);
    });

    it('expands held chords in ascending pitch order for mode "up"', () => {
      const track = makeTrack(triad, {
        mode: 'up',
        rateSteps: 1,
        octaves: 1,
        gate: 0.75,
      });

      const expanded = expandTrackNotes(track, 16);
      expect(expanded).toHaveLength(8);
      expect(expanded.map((n) => n.pitch)).toEqual([60, 64, 67, 60, 64, 67, 60, 64]);
      expect(expanded.map((n) => n.startStep)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      for (const note of expanded) {
        expect(note.durationSteps).toBeCloseTo(0.75, 6);
        expect(note.velocity).toBeCloseTo(0.82, 6);
      }
    });

    it('expands held chords in descending pitch order for mode "down"', () => {
      const track = makeTrack(triad, {
        mode: 'down',
        rateSteps: 1,
        octaves: 1,
        gate: 0.5,
      });

      const expanded = expandTrackNotes(track, 16);
      expect(expanded).toHaveLength(8);
      expect(expanded.map((n) => n.pitch)).toEqual([67, 64, 60, 67, 64, 60, 67, 64]);
      expect(expanded.map((n) => n.startStep)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    });

    it('ascends and descends without duplicating turning points for mode "upDown"', () => {
      const threeNoteTrack = makeTrack(triad, {
        mode: 'upDown',
        rateSteps: 1,
        octaves: 1,
        gate: 0.8,
      });
      const expanded3 = expandTrackNotes(threeNoteTrack, 16);
      expect(expanded3.map((n) => n.pitch)).toEqual([60, 64, 67, 64, 60, 64, 67, 64]);

      // 2-note dyad alternates cleanly without stuttering
      const dyadTrack = makeTrack(makeChord([60, 67], 0, 6), {
        mode: 'upDown',
        rateSteps: 1,
        octaves: 1,
        gate: 0.8,
      });
      expect(expandTrackNotes(dyadTrack, 16).map((n) => n.pitch)).toEqual([60, 67, 60, 67, 60, 67]);

      // 1-note pool repeats the single pitch
      const singleTrack = makeTrack(makeChord([60], 0, 4), {
        mode: 'upDown',
        rateSteps: 1,
        octaves: 1,
        gate: 0.8,
      });
      expect(expandTrackNotes(singleTrack, 16).map((n) => n.pitch)).toEqual([60, 60, 60, 60]);
    });

    it('generates deterministic, pool-bounded, non-repeating sequences for mode "random"', () => {
      const chord = makeChord([60, 64, 67, 71], 0, 16, 0.75);
      const trackA = makeTrack(chord, { mode: 'random', rateSteps: 1, octaves: 2, gate: 0.6 }, 'arp-a');
      const trackB = makeTrack(chord, { mode: 'random', rateSteps: 1, octaves: 2, gate: 0.6 }, 'arp-a');
      const trackDifferentId = makeTrack(
        chord,
        { mode: 'random', rateSteps: 1, octaves: 2, gate: 0.6 },
        'arp-b',
      );

      const first = expandTrackNotes(trackA, 16);
      const second = expandTrackNotes(trackB, 16);
      const other = expandTrackNotes(trackDifferentId, 16);

      // Deterministic repeatability
      expect(first).toEqual(second);
      expect(first).toHaveLength(16);

      // Different track seed should diverge
      expect(first.map((n) => n.pitch)).not.toEqual(other.map((n) => n.pitch));

      // All pitches come from the 2-octave expanded pool and no immediate consecutive duplicates
      const validPool = new Set([60, 64, 67, 71, 72, 76, 79, 83]);
      for (let i = 0; i < first.length; i += 1) {
        expect(validPool.has(first[i].pitch)).toBe(true);
        if (i > 0) {
          expect(first[i].pitch).not.toBe(first[i - 1].pitch);
        }
      }
    });
  });

  describe('octave expansion (1, 2, 3)', () => {
    it('expands pitches across 1, 2, and 3 octaves while capping at MIDI 108', () => {
      const single = makeChord([60], 0, 6);

      const oct1 = expandTrackNotes(
        makeTrack(single, { mode: 'up', rateSteps: 1, octaves: 1, gate: 0.8 }),
        16,
      );
      expect(oct1.map((n) => n.pitch)).toEqual([60, 60, 60, 60, 60, 60]);

      const oct2 = expandTrackNotes(
        makeTrack(single, { mode: 'up', rateSteps: 1, octaves: 2, gate: 0.8 }),
        16,
      );
      expect(oct2.map((n) => n.pitch)).toEqual([60, 72, 60, 72, 60, 72]);

      const oct3 = expandTrackNotes(
        makeTrack(single, { mode: 'up', rateSteps: 1, octaves: 3, gate: 0.8 }),
        16,
      );
      expect(oct3.map((n) => n.pitch)).toEqual([60, 72, 84, 60, 72, 84]);

      // High pitch near ceiling caps at 108 (96 + 12 = 108 allowed, 96 + 24 = 120 omitted)
      const highTrack = makeTrack(makeChord([96], 0, 4), {
        mode: 'up',
        rateSteps: 1,
        octaves: 3,
        gate: 0.8,
      });
      expect(expandTrackNotes(highTrack, 16).map((n) => n.pitch)).toEqual([96, 108, 96, 108]);
    });

    it('deduplicates octave-overlapping chord tones and keeps max velocity', () => {
      const notes: MidiNote[] = [
        { id: 'low', pitch: 60, startStep: 0, durationSteps: 6, velocity: 0.9 },
        { id: 'high', pitch: 72, startStep: 0, durationSteps: 6, velocity: 0.5 },
      ];
      const expanded = expandTrackNotes(
        makeTrack(notes, { mode: 'up', rateSteps: 1, octaves: 2, gate: 0.8 }),
        16,
      );
      // Expanded unique pool is [60 (0.9), 72 (max(0.5, 0.9)=0.9), 84 (0.5)]
      expect(expanded.map((n) => n.pitch)).toEqual([60, 72, 84, 60, 72, 84]);
      expect(expanded[0].velocity).toBeCloseTo(0.9, 6);
      expect(expanded[1].velocity).toBeCloseTo(0.9, 6);
      expect(expanded[2].velocity).toBeCloseTo(0.5, 6);
    });

    it('clamps out-of-range octave counts into [1, 3]', () => {
      const single = makeChord([48], 0, 6);
      const tooLow = expandTrackNotes(
        makeTrack(single, { mode: 'up', rateSteps: 1, octaves: 0, gate: 0.8 }),
        16,
      );
      expect(tooLow.map((n) => n.pitch)).toEqual([48, 48, 48, 48, 48, 48]);

      const tooHigh = expandTrackNotes(
        makeTrack(single, { mode: 'up', rateSteps: 1, octaves: 6, gate: 0.8 }),
        16,
      );
      expect(tooHigh.map((n) => n.pitch)).toEqual([48, 60, 72, 48, 60, 72]);
    });
  });

  describe('rate steps (1, 2, 4) and gate clamping (0.2..1.0)', () => {
    const chord = makeChord([60, 64, 67], 0, 8);

    it('spaces arpeggiated notes according to rateSteps 1, 2, and 4', () => {
      const r1 = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 1, octaves: 1, gate: 0.5 }),
        16,
      );
      expect(r1.map((n) => n.startStep)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(r1.every((n) => Math.abs(n.durationSteps - 0.5) < 1e-6)).toBe(true);

      const r2 = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 2, octaves: 1, gate: 0.5 }),
        16,
      );
      expect(r2.map((n) => n.startStep)).toEqual([0, 2, 4, 6]);
      expect(r2.map((n) => n.pitch)).toEqual([60, 64, 67, 60]);
      expect(r2.every((n) => Math.abs(n.durationSteps - 1.0) < 1e-6)).toBe(true);

      const r4 = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 4, octaves: 1, gate: 0.5 }),
        16,
      );
      expect(r4.map((n) => n.startStep)).toEqual([0, 4]);
      expect(r4.map((n) => n.pitch)).toEqual([60, 64]);
      expect(r4.every((n) => Math.abs(n.durationSteps - 2.0) < 1e-6)).toBe(true);
    });

    it('clamps gate values strictly to [0.2, 1.0] and trims hits at chord end', () => {
      const belowMin = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 2, octaves: 1, gate: 0.05 }),
        16,
      );
      expect(belowMin.every((n) => Math.abs(n.durationSteps - 2 * 0.2) < 1e-6)).toBe(true);

      const nanGate = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 2, octaves: 1, gate: Number.NaN }),
        16,
      );
      expect(nanGate.every((n) => Math.abs(n.durationSteps - 2 * 0.2) < 1e-6)).toBe(true);

      const aboveMax = expandTrackNotes(
        makeTrack(chord, { mode: 'up', rateSteps: 2, octaves: 1, gate: 2.5 }),
        16,
      );
      expect(aboveMax.every((n) => Math.abs(n.durationSteps - 2 * 1.0) < 1e-6)).toBe(true);

      // Chord of length 3.5 with rateSteps 2 and gate 1.0 -> second hit trimmed to remaining 1.5 steps
      const shortChord = makeChord([60, 64], 0, 3.5);
      const trimmed = expandTrackNotes(
        makeTrack(shortChord, { mode: 'up', rateSteps: 2, octaves: 1, gate: 1.0 }),
        16,
      );
      expect(trimmed).toHaveLength(2);
      expect(trimmed[0].durationSteps).toBeCloseTo(2.0, 6);
      expect(trimmed[1].startStep).toBeCloseTo(2.0, 6);
      expect(trimmed[1].durationSteps).toBeCloseTo(1.5, 6);
    });
  });

  describe('totalSteps clamping and chord transitions', () => {
    it('clamps all emitted notes inside [0, totalSteps] and skips out-of-bounds notes', () => {
      const notes: MidiNote[] = [
        ...makeChord([60, 64, 67], 12, 10), // extends past totalSteps=16
        ...makeChord([72], 20, 4), // starts past totalSteps=16
        { id: 'zero-dur', pitch: 62, startStep: 0, durationSteps: 0, velocity: 0.8 },
      ];
      const expanded = expandTrackNotes(
        makeTrack(notes, { mode: 'up', rateSteps: 1, octaves: 1, gate: 0.9 }),
        16,
      );

      expect(expanded).toHaveLength(4);
      expect(expanded.map((n) => n.startStep)).toEqual([12, 13, 14, 15]);
      for (const note of expanded) {
        expect(note.startStep).toBeGreaterThanOrEqual(0);
        expect(note.startStep + note.durationSteps).toBeLessThanOrEqual(16 + 1e-6);
      }

      // Fractional totalSteps clamping trims final note duration
      const clampedPartial = expandTrackNotes(
        makeTrack(makeChord([60, 67], 0, 8), { mode: 'up', rateSteps: 2, octaves: 1, gate: 1.0 }),
        5,
      );
      expect(clampedPartial.map((n) => n.startStep)).toEqual([0, 2, 4]);
      expect(clampedPartial[2].durationSteps).toBeCloseTo(1.0, 6);
    });

    it('handles empty notes, gaps between chords, and chord changes cleanly', () => {
      expect(
        expandTrackNotes(
          makeTrack([], { mode: 'up', rateSteps: 1, octaves: 2, gate: 0.7 }),
          32,
        ),
      ).toEqual([]);

      const gapped: MidiNote[] = [
        ...makeChord([60, 64], 2, 2), // steps 2, 3 -> [60, 64]
        ...makeChord([67, 71, 74], 8, 3), // steps 8, 9, 10 -> [67, 71, 74] (reset index!)
      ];
      const expanded = expandTrackNotes(
        makeTrack(gapped, { mode: 'up', rateSteps: 1, octaves: 1, gate: 0.6 }),
        16,
      );
      expect(expanded.map((n) => n.startStep)).toEqual([2, 3, 8, 9, 10]);
      expect(expanded.map((n) => n.pitch)).toEqual([60, 64, 67, 71, 74]);
    });
  });

  describe('getDefaultArrangement', () => {
    it('returns a valid 5-section arrangement for every studio preset with 0 diagnostics', () => {
      for (const preset of PRESETS) {
        const project = cloneProject(preset.project);
        const arrangement = getDefaultArrangement(project);

        expect(arrangement).toHaveLength(5);
        expect(arrangement.map((s) => s.name)).toEqual([
          'Intro',
          'Verse',
          'Chorus / Drop',
          'Bridge',
          'Outro',
        ]);

        const sectionIds = new Set(arrangement.map((s) => s.id));
        expect(sectionIds.size).toBe(5);

        const synthIds = new Set(project.synthTracks.map((t) => t.id));
        const drumIds = new Set(project.drumTracks.map((d) => d.id));

        for (const section of arrangement) {
          expect(Number.isInteger(section.repeats)).toBe(true);
          expect(section.repeats).toBeGreaterThanOrEqual(1);
          expect(section.repeats).toBeLessThanOrEqual(4);
          expect(section.activeSynthTrackIds.length).toBeGreaterThan(0);
          for (const sid of section.activeSynthTrackIds) {
            expect(synthIds.has(sid)).toBe(true);
          }
          for (const did of section.activeDrumTrackIds) {
            expect(drumIds.has(did)).toBe(true);
          }
          expect(section.filterScale).toBeDefined();
          expect(section.filterScale!).toBeGreaterThanOrEqual(0.4);
          expect(section.filterScale!).toBeLessThanOrEqual(1.3);
        }

        // Chorus / Drop activates every synth and drum track
        const chorus = arrangement[2];
        expect(chorus.activeSynthTrackIds).toEqual(project.synthTracks.map((t) => t.id));
        expect(chorus.activeDrumTrackIds).toEqual(project.drumTracks.map((d) => d.id));

        project.arrangement = arrangement;
        expect(validateProject(project)).toEqual([]);
      }
    });

    it('falls back cleanly when track names do not match standard role keywords', () => {
      const custom = cloneProject(PRESETS[0].project);
      custom.synthTracks = custom.synthTracks.slice(0, 2).map((t, idx) => ({
        ...t,
        id: `custom-${idx}`,
        name: `Voice ${idx}`,
      }));
      custom.drumTracks = custom.drumTracks.filter((d) => d.id === 'kick');

      const arrangement = getDefaultArrangement(custom);
      expect(arrangement).toHaveLength(5);
      for (const sec of arrangement) {
        expect(sec.activeSynthTrackIds.every((id) => id === 'custom-0' || id === 'custom-1')).toBe(
          true,
        );
        expect(sec.activeDrumTrackIds.every((id) => id === 'kick')).toBe(true);
      }

      custom.arrangement = arrangement;
      expect(validateProject(custom)).toEqual([]);
    });
  });
});
