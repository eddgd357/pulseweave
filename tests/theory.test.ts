import { describe, expect, it } from 'vitest';
import {
  buildChord,
  freqToMidi,
  generateEuclideanRhythm,
  getScaleNotes,
  isNoteInScale,
  midiToFreq,
  midiToNoteName,
  SCALE_INTERVALS,
  snapNoteToScale,
} from '@/core/theory';
import type { ScaleName } from '@/core/types';

const ALL_SCALES = Object.keys(SCALE_INTERVALS) as ScaleName[];

function countPulses(pattern: boolean[]): number {
  return pattern.reduce((sum, step) => sum + (step ? 1 : 0), 0);
}

describe('music theory helpers', () => {
  describe('midiToFreq and freqToMidi', () => {
    it('maps A4 (69) to exactly 440 Hz and doubles per octave', () => {
      expect(midiToFreq(69)).toBeCloseTo(440, 10);
      expect(midiToFreq(57)).toBeCloseTo(220, 10);
      expect(midiToFreq(81)).toBeCloseTo(880, 10);
      expect(midiToFreq(93)).toBeCloseTo(1760, 10);
      expect(midiToFreq(60)).toBeCloseTo(261.6255653, 5);
    });

    it('falls back safely on non-finite MIDI inputs', () => {
      expect(midiToFreq(Number.NaN)).toBe(440);
      expect(midiToFreq(Number.POSITIVE_INFINITY)).toBe(440);
      expect(midiToFreq(Number.NEGATIVE_INFINITY)).toBe(440);
    });

    it('round-trips MIDI -> frequency -> MIDI across full range and fractional pitches', () => {
      for (let midi = 0; midi <= 127; midi += 1) {
        const freq = midiToFreq(midi);
        expect(freq).toBeGreaterThan(0);
        expect(freqToMidi(freq)).toBeCloseTo(midi, 8);
      }

      for (const fractional of [24.25, 60.5, 69.75, 84.125]) {
        expect(freqToMidi(midiToFreq(fractional))).toBeCloseTo(fractional, 8);
      }
    });

    it('returns 0 for non-positive or non-finite frequencies', () => {
      expect(freqToMidi(0)).toBe(0);
      expect(freqToMidi(-440)).toBe(0);
      expect(freqToMidi(Number.NaN)).toBe(0);
      expect(freqToMidi(Number.POSITIVE_INFINITY)).toBe(0);
    });
  });

  describe('midiToNoteName', () => {
    it('formats natural notes, octaves, and sharps accurately', () => {
      expect(midiToNoteName(0)).toBe('C-1');
      expect(midiToNoteName(12)).toBe('C0');
      expect(midiToNoteName(60)).toBe('C4');
      expect(midiToNoteName(61)).toBe('C#4');
      expect(midiToNoteName(62)).toBe('D4');
      expect(midiToNoteName(63)).toBe('D#4');
      expect(midiToNoteName(66)).toBe('F#4');
      expect(midiToNoteName(68)).toBe('G#4');
      expect(midiToNoteName(69)).toBe('A4');
      expect(midiToNoteName(70)).toBe('A#4');
      expect(midiToNoteName(127)).toBe('G9');
    });

    it('rounds fractional pitches and falls back to C4 on non-finite input', () => {
      expect(midiToNoteName(60.4)).toBe('C4');
      expect(midiToNoteName(60.6)).toBe('C#4');
      expect(midiToNoteName(Number.NaN)).toBe('C4');
      expect(midiToNoteName(Number.POSITIVE_INFINITY)).toBe('C4');
    });
  });

  describe('scales (all 10 scales)', () => {
    it('defines exactly 10 scales', () => {
      expect(ALL_SCALES).toHaveLength(10);
      expect(ALL_SCALES).toEqual(
        expect.arrayContaining([
          'major',
          'minor',
          'dorian',
          'phrygian',
          'lydian',
          'pentatonicMajor',
          'pentatonicMinor',
          'harmonicMinor',
          'blues',
          'chromatic',
        ]),
      );
    });

    it.each(ALL_SCALES)(
      'getScaleNotes, isNoteInScale, and snapNoteToScale behave consistently for %s',
      (scale) => {
        const intervals = SCALE_INTERVALS[scale];

        for (const root of [0, 2, 6, 9, -3]) {
          const normalizedRoot = ((root % 12) + 12) % 12;
          const notes = getScaleNotes(root, scale, 48, 71);

          // Two full octaves (24 semitones) must hold exactly 2x scale degree count.
          expect(notes).toHaveLength(intervals.length * 2);

          for (let i = 0; i < notes.length; i += 1) {
            expect(notes[i]).toBeGreaterThanOrEqual(48);
            expect(notes[i]).toBeLessThanOrEqual(71);
            if (i > 0) {
              expect(notes[i]).toBeGreaterThan(notes[i - 1]);
            }
            expect(isNoteInScale(notes[i], root, scale)).toBe(true);
          }

          for (let midi = 36; midi <= 84; midi += 1) {
            const pcOffset = (((midi - normalizedRoot) % 12) + 12) % 12;
            const expectedInScale = intervals.includes(pcOffset);
            expect(isNoteInScale(midi, root, scale)).toBe(expectedInScale);

            const snapped = snapNoteToScale(midi, root, scale);
            expect(isNoteInScale(snapped, root, scale)).toBe(true);
            if (expectedInScale) {
              expect(snapped).toBe(midi);
            } else {
              expect(Math.abs(snapped - midi)).toBeGreaterThan(0);
              expect(Math.abs(snapped - midi)).toBeLessThanOrEqual(6);
            }
          }
        }
      },
    );

    it('handles inverted min/max bounds and fractional bounds in getScaleNotes', () => {
      const normal = getScaleNotes(0, 'major', 60, 72);
      const inverted = getScaleNotes(0, 'major', 72, 60);
      expect(inverted).toEqual(normal);
      expect(normal).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);

      const fractional = getScaleNotes(0, 'major', 60.2, 64.9);
      expect(fractional).toEqual([62, 64]);
    });

    it('snaps equidistant notes downward first and handles non-finite inputs', () => {
      // In C major, C#4 (61) is 1 semitone from C4 (60) and D4 (62).
      expect(snapNoteToScale(61, 0, 'major')).toBe(60);
      expect(snapNoteToScale(Number.NaN, 0, 'major')).toBe(60);
    });
  });

  describe('buildChord', () => {
    it('builds diatonic triads and 7th chords inside C major and A minor', () => {
      expect(buildChord(60, 0, 'major', 3)).toEqual([60, 64, 67]);
      expect(buildChord(60, 0, 'major', 4)).toEqual([60, 64, 67, 71]);
      expect(buildChord(62, 0, 'major', 3)).toEqual([62, 65, 69]);
      expect(buildChord(62, 0, 'major', 4)).toEqual([62, 65, 69, 72]);
      expect(buildChord(67, 0, 'major', 4)).toEqual([67, 71, 74, 77]);

      expect(buildChord(57, 9, 'minor', 3)).toEqual([57, 60, 64]);
      expect(buildChord(57, 9, 'minor', 4)).toEqual([57, 60, 64, 67]);
    });

    it('keeps every generated triad and 7th note inside the requested scale', () => {
      for (const scale of ALL_SCALES) {
        for (const size of [3, 4]) {
          const chord = buildChord(60, 0, scale, size);
          expect(chord).toHaveLength(size);
          for (let i = 0; i < chord.length; i += 1) {
            expect(isNoteInScale(chord[i], 0, scale)).toBe(true);
            if (i > 0) {
              expect(chord[i]).toBeGreaterThan(chord[i - 1]);
            }
          }
        }
      }
    });

    it('snaps an off-scale root before building a chord', () => {
      const chord = buildChord(61, 0, 'major', 3); // C#4 snaps to C4
      expect(chord).toEqual([60, 64, 67]);
    });

    it('supports chromatic chords and clamps size < 1 to a single note', () => {
      expect(buildChord(60, 0, 'chromatic', 3)).toEqual([60, 64, 67]);
      expect(buildChord(60, 0, 'chromatic', 4)).toEqual([60, 64, 67, 71]);
      expect(buildChord(60, 0, 'major', 0)).toEqual([60]);
    });
  });

  describe('generateEuclideanRhythm', () => {
    it('distributes pulses accurately using Bjorklund algorithm', () => {
      expect(generateEuclideanRhythm(3, 8)).toEqual([
        true,
        false,
        false,
        true,
        false,
        false,
        true,
        false,
      ]);
      expect(generateEuclideanRhythm(5, 8)).toEqual([
        true,
        false,
        true,
        true,
        false,
        true,
        true,
        false,
      ]);
      expect(generateEuclideanRhythm(4, 16)).toEqual([
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
      ]);

      const cases: Array<[number, number]> = [
        [1, 8],
        [5, 12],
        [7, 12],
        [5, 16],
        [7, 16],
        [11, 16],
        [13, 24],
      ];
      for (const [pulses, steps] of cases) {
        const pattern = generateEuclideanRhythm(pulses, steps);
        expect(pattern).toHaveLength(steps);
        expect(countPulses(pattern)).toBe(pulses);
      }
    });

    it('applies positive, negative, and wrapped rotations while preserving pulse count', () => {
      const base = generateEuclideanRhythm(3, 8, 0);
      const rot1 = generateEuclideanRhythm(3, 8, 1);
      const rot9 = generateEuclideanRhythm(3, 8, 9);
      const rotNeg1 = generateEuclideanRhythm(3, 8, -1);

      expect(rot9).toEqual(rot1);
      expect(countPulses(rot1)).toBe(3);
      expect(countPulses(rotNeg1)).toBe(3);

      for (let i = 0; i < base.length; i += 1) {
        expect(rot1[(i + 1) % base.length]).toBe(base[i]);
        expect(rotNeg1[(i - 1 + base.length) % base.length]).toBe(base[i]);
      }
    });

    it('handles edge cases: 0 pulses, negative pulses, pulses > steps, 0 and negative steps', () => {
      expect(generateEuclideanRhythm(0, 8)).toEqual(new Array(8).fill(false));
      expect(generateEuclideanRhythm(-3, 8)).toEqual(new Array(8).fill(false));
      expect(generateEuclideanRhythm(8, 8)).toEqual(new Array(8).fill(true));
      expect(generateEuclideanRhythm(12, 8)).toEqual(new Array(8).fill(true));
      expect(generateEuclideanRhythm(4, 0)).toEqual([]);
      expect(generateEuclideanRhythm(4, -5)).toEqual([]);
    });
  });
});
