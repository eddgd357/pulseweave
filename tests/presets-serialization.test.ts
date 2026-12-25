import { describe, expect, it } from 'vitest';
import {
  canRedo,
  canUndo,
  createHistory,
  MAX_HISTORY_DEPTH,
  pushHistory,
  redoHistory,
  undoHistory,
} from '@/core/history';
import { getPresetById, PRESETS } from '@/core/presets';
import {
  decodeProjectFromHash,
  deserializeProject,
  encodeProjectToHash,
  serializeProject,
} from '@/core/serialization';
import type { ArpConfig, SongProject, SongSection } from '@/core/types';
import { validateProject } from '@/core/validator';

const EXPECTED_PRESET_IDS = [
  'midnight-synthwave',
  'cyber-acid-303',
  'astral-ambient',
  'lofi-chill-chords',
  'berlin-techno',
  'chiptune-boss-theme',
  'neon-vaporwave',
  'deep-house-groove',
  'cinematic-orchestral',
  'liquid-dnb',
  'retro-funk-boogie',
  'winter-music-box',
] as const;

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

describe('presets, history, and serialization', () => {
  describe('studio presets validation', () => {
    it('contains 12 unique presets including all 6 v2.0 additions and resolves each by id', () => {
      expect(PRESETS).toHaveLength(12);
      const ids = PRESETS.map((p) => p.id);
      expect(new Set(ids).size).toBe(12);

      for (const expectedId of EXPECTED_PRESET_IDS) {
        expect(ids).toContain(expectedId);
        expect(getPresetById(expectedId)?.id).toBe(expectedId);
      }

      for (const preset of PRESETS) {
        expect(getPresetById(preset.id)).toBe(preset);
      }
      expect(getPresetById('does-not-exist')).toBeUndefined();
    });

    it.each(PRESETS.map((p) => [p.id, p.project] as const))(
      'validates preset %s with 0 errors and 0 warnings',
      (_id, project) => {
        const diagnostics = validateProject(project);
        expect(diagnostics).toEqual([]);
      },
    );

    it('emits warnings when all tracks are muted or a note extends past totalSteps', () => {
      const muted = cloneProject(PRESETS[0].project);
      for (const t of muted.synthTracks) t.mute = true;
      for (const d of muted.drumTracks) d.mute = true;
      const muteDiag = validateProject(muted);
      expect(muteDiag.some((d) => d.severity === 'warning' && d.message.includes('muted'))).toBe(
        true,
      );

      const extended = cloneProject(PRESETS[0].project);
      extended.synthTracks[0].notes.push({
        id: 'overflow-note',
        pitch: 60,
        startStep: extended.totalSteps - 1,
        durationSteps: 8,
        velocity: 0.8,
      });
      const extDiag = validateProject(extended);
      expect(extDiag.some((d) => d.severity === 'warning' && d.message.includes('totalSteps'))).toBe(
        true,
      );
    });

    it('rejects malformed arp configs and malformed arrangement sections', () => {
      const base = cloneProject(PRESETS[0].project);

      // Malformed arp configs
      const badArpCases: unknown[] = [
        null,
        [],
        'up',
        { mode: 'pingPong', rateSteps: 1, octaves: 1, gate: 0.8 },
        { mode: 'up', rateSteps: 0, octaves: 1, gate: 0.8 },
        { mode: 'up', rateSteps: 9, octaves: 1, gate: 0.8 },
        { mode: 'up', rateSteps: 1.5, octaves: 1, gate: 0.8 },
        { mode: 'down', rateSteps: 2, octaves: 0, gate: 0.8 },
        { mode: 'down', rateSteps: 2, octaves: 4, gate: 0.8 },
        { mode: 'down', rateSteps: 2, octaves: 1.5, gate: 0.8 },
        { mode: 'upDown', rateSteps: 2, octaves: 2, gate: 0.1 },
        { mode: 'upDown', rateSteps: 2, octaves: 2, gate: 1.2 },
        { mode: 'random', rateSteps: 2, octaves: 2, gate: Number.NaN },
      ];

      for (const badArp of badArpCases) {
        const candidate = cloneProject(base);
        (candidate.synthTracks[0] as unknown as { arp: unknown }).arp = badArp;
        const diags = validateProject(candidate);
        expect(diags.some((d) => d.severity === 'error' && d.path?.includes('.arp'))).toBe(true);
        if (typeof badArp !== 'object' || badArp === null || !Number.isNaN((badArp as ArpConfig).gate)) {
          expect(() => deserializeProject(JSON.stringify(candidate))).toThrow(
            /Project validation failed/i,
          );
          expect(decodeProjectFromHash(encodeProjectToHash(candidate))).toBeNull();
        }
      }

      // Malformed arrangement containers & section entries
      const validSection: SongSection = {
        id: 'sec-1',
        name: 'Intro',
        color: '#38bdf8',
        repeats: 1,
        activeSynthTrackIds: [base.synthTracks[0].id],
        activeDrumTrackIds: ['kick'],
        filterScale: 0.8,
      };

      const badArrangements: unknown[] = [
        'not-an-array',
        {},
        [null],
        [[]],
        [{ ...validSection, id: '' }],
        [validSection, { ...validSection }], // duplicate section id
        [{ ...validSection, name: '   ' }],
        [{ ...validSection, color: '' }],
        [{ ...validSection, repeats: 0 }],
        [{ ...validSection, repeats: 5 }],
        [{ ...validSection, repeats: 1.5 }],
        [{ ...validSection, activeSynthTrackIds: 'track-lead' }],
        [{ ...validSection, activeSynthTrackIds: [''] }],
        [{ ...validSection, activeDrumTrackIds: 'kick' }],
        [{ ...validSection, activeDrumTrackIds: ['cowbell'] }],
        [{ ...validSection, filterScale: 0.3 }],
        [{ ...validSection, filterScale: 1.4 }],
      ];

      for (const badArr of badArrangements) {
        const candidate = cloneProject(base);
        (candidate as unknown as { arrangement: unknown }).arrangement = badArr;
        const diags = validateProject(candidate);
        expect(diags.some((d) => d.severity === 'error' && d.path?.startsWith('arrangement'))).toBe(
          true,
        );
        expect(() => deserializeProject(JSON.stringify(candidate))).toThrow(
          /Project validation failed/i,
        );
        expect(decodeProjectFromHash(encodeProjectToHash(candidate))).toBeNull();
      }

      // Unknown synth track id in arrangement emits a warning (not an error)
      const unknownTrackRef = cloneProject(base);
      unknownTrackRef.arrangement = [
        { ...validSection, activeSynthTrackIds: ['nonexistent-track'] },
      ];
      const warnDiags = validateProject(unknownTrackRef);
      expect(warnDiags.filter((d) => d.severity === 'error')).toEqual([]);
      expect(
        warnDiags.some(
          (d) =>
            d.severity === 'warning' &&
            d.path === 'arrangement[0].activeSynthTrackIds[0]' &&
            d.message.includes('unknown synth track id'),
        ),
      ).toBe(true);
    });
  });

  describe('undo/redo history stack', () => {
    it('supports immutable push, undo, redo, and clearing redo on new push', () => {
      const s0 = createHistory({ value: 0 });
      expect(canUndo(s0)).toBe(false);
      expect(canRedo(s0)).toBe(false);
      expect(undoHistory(s0)).toBe(s0);
      expect(redoHistory(s0)).toBe(s0);

      const s1 = pushHistory(s0, { value: 1 });
      const s2 = pushHistory(s1, { value: 2 });

      // Original snapshots must stay untouched.
      expect(s0.past).toEqual([]);
      expect(s0.present).toEqual({ value: 0 });
      expect(s1.past).toEqual([{ value: 0 }]);
      expect(s1.present).toEqual({ value: 1 });
      expect(s2.past).toEqual([{ value: 0 }, { value: 1 }]);
      expect(s2.present).toEqual({ value: 2 });
      expect(canUndo(s2)).toBe(true);
      expect(canRedo(s2)).toBe(false);

      const u1 = undoHistory(s2);
      expect(u1.present).toEqual({ value: 1 });
      expect(canRedo(u1)).toBe(true);
      expect(s2.present).toEqual({ value: 2 });

      const u2 = undoHistory(u1);
      expect(u2.present).toEqual({ value: 0 });
      expect(canUndo(u2)).toBe(false);

      const r1 = redoHistory(u2);
      expect(r1.present).toEqual({ value: 1 });

      // Pushing a new state clears future/redo stack.
      const branched = pushHistory(r1, { value: 99 });
      expect(branched.present).toEqual({ value: 99 });
      expect(canRedo(branched)).toBe(false);
      expect(branched.future).toEqual([]);
      expect(r1.future).toEqual([{ value: 2 }]);
    });

    it('enforces maximum undo depth of 50 entries', () => {
      expect(MAX_HISTORY_DEPTH).toBe(50);

      let state = createHistory(0);
      for (let i = 1; i <= 75; i += 1) {
        state = pushHistory(state, i);
      }

      expect(state.present).toBe(75);
      expect(state.past).toHaveLength(50);
      expect(state.past[0]).toBe(25);
      expect(state.past[49]).toBe(74);

      let undoCount = 0;
      while (canUndo(state)) {
        state = undoHistory(state);
        undoCount += 1;
      }
      expect(undoCount).toBe(50);
      expect(state.present).toBe(25);
    });
  });

  describe('serializeProject / deserializeProject', () => {
    it('round-trips all 12 presets cleanly (both version 1 and version 2)', () => {
      for (const preset of PRESETS) {
        const json = serializeProject(preset.project);
        const restored = deserializeProject(json);
        expect(restored).toEqual(preset.project);
      }

      // Explicitly verify both version 1 and version 2 are accepted.
      const v1 = { ...cloneProject(PRESETS[0].project), version: 1 as const };
      const v2 = { ...cloneProject(PRESETS[0].project), version: 2 as const };
      expect(deserializeProject(serializeProject(v1)).version).toBe(1);
      expect(deserializeProject(serializeProject(v2)).version).toBe(2);
    });

    it('round-trips arp configs and arrangement timelines through JSON cleanly', () => {
      const project = cloneProject(getPresetById('neon-vaporwave')!.project);
      project.version = 2;
      project.synthTracks[0].arp = { mode: 'up', rateSteps: 1, octaves: 3, gate: 0.65 };
      project.synthTracks[1].arp = { mode: 'random', rateSteps: 4, octaves: 2, gate: 0.9 };
      project.arrangement = [
        {
          id: 'custom-intro',
          name: 'Soft Intro',
          color: '#38bdf8',
          repeats: 1,
          activeSynthTrackIds: ['track-pad', 'track-arp'],
          activeDrumTrackIds: ['hihat'],
          filterScale: 0.6,
        },
        {
          id: 'custom-drop',
          name: 'Main Drop',
          color: '#f43f5e',
          repeats: 3,
          activeSynthTrackIds: project.synthTracks.map((t) => t.id),
          activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
        },
      ];

      expect(validateProject(project)).toEqual([]);
      const restored = deserializeProject(serializeProject(project));
      expect(restored).toEqual(project);
      expect(restored.synthTracks[0].arp).toEqual({
        mode: 'up',
        rateSteps: 1,
        octaves: 3,
        gate: 0.65,
      });
      expect(restored.arrangement).toEqual(project.arrangement);
    });

    it('throws clear errors on invalid JSON, unsupported versions (3, 0, "2"), and malformed shapes', () => {
      expect(() => deserializeProject('{not valid json')).toThrow(/Invalid project JSON/i);
      expect(() => deserializeProject('')).toThrow(/Invalid project JSON/i);

      for (const badVersion of [3, 0, '2']) {
        const wrongVersion = { ...cloneProject(PRESETS[0].project), version: badVersion };
        expect(() => deserializeProject(JSON.stringify(wrongVersion))).toThrow(
          /Project validation failed.*version/i,
        );
      }

      expect(() => deserializeProject('null')).toThrow(/Project validation failed/i);
      expect(() => deserializeProject('[]')).toThrow(/Project validation failed/i);
      expect(() => deserializeProject('{}')).toThrow(/Project validation failed/i);

      const badBpm = cloneProject(PRESETS[0].project);
      badBpm.bpm = 999;
      expect(() => deserializeProject(JSON.stringify(badBpm))).toThrow(/BPM/i);

      const missingFx = cloneProject(PRESETS[0].project) as unknown as Record<string, unknown>;
      delete missingFx.fx;
      expect(() => deserializeProject(JSON.stringify(missingFx))).toThrow(/FX rack/i);
    });
  });

  describe('encodeProjectToHash / decodeProjectFromHash', () => {
    it('round-trips all 12 presets, arp/arrangement fields, and Unicode project names via URL-safe hash', () => {
      const unicodeProject = cloneProject(getPresetById('winter-music-box')!.project);
      unicodeProject.name = '脉冲织音 — Café Résumé 🎛️🎹';
      unicodeProject.description = '日本語テスト • Привет • Ελληνικά • 🎶';
      unicodeProject.synthTracks[0].arp = {
        mode: 'upDown',
        rateSteps: 2,
        octaves: 2,
        gate: 0.75,
      };
      unicodeProject.arrangement = [
        {
          id: 'uni-sec-1',
          name: '序曲 — Intro ❄️',
          color: '#bae6fd',
          repeats: 2,
          activeSynthTrackIds: ['track-lead', 'track-arp'],
          activeDrumTrackIds: ['hihat'],
          filterScale: 0.78,
        },
        {
          id: 'uni-sec-2',
          name: 'Finale 🎇',
          color: '#fda4af',
          repeats: 1,
          activeSynthTrackIds: unicodeProject.synthTracks.map((t) => t.id),
          activeDrumTrackIds: ['kick', 'snare', 'hihat', 'clap'],
          filterScale: 1.12,
        },
      ];

      const hash = encodeProjectToHash(unicodeProject);
      expect(hash.startsWith('#pw=')).toBe(true);
      expect(hash.slice(4)).toMatch(/^[A-Za-z0-9_-]+$/);

      const decoded = decodeProjectFromHash(hash);
      expect(decoded).toEqual(unicodeProject);
      expect(decoded?.synthTracks[0].arp).toEqual(unicodeProject.synthTracks[0].arp);
      expect(decoded?.arrangement).toEqual(unicodeProject.arrangement);

      // Also accepts hash without leading "#" or without "pw=" prefix.
      expect(decodeProjectFromHash(hash.slice(1))).toEqual(unicodeProject);
      expect(decodeProjectFromHash(hash.slice(4))).toEqual(unicodeProject);

      for (const preset of PRESETS) {
        const encoded = encodeProjectToHash(preset.project);
        expect(decodeProjectFromHash(encoded)).toEqual(preset.project);
      }
    });

    it('rejects malformed, truncated, invalid UTF-8, and schema-invalid hashes', () => {
      const badHashes = [
        '',
        '   ',
        '#',
        '#pw=',
        '#pw=!!!not-base64!!!',
        '#pw=a', // invalid base64url length (% 4 === 1)
        '#pw=//8', // valid base64 bytes [0xff, 0xff], invalid UTF-8
        '#pw=e30', // base64url("{}"), fails project schema validation
        '#pw=bm90LWpzb24', // base64url("not-json")
      ];

      for (const bad of badHashes) {
        expect(decodeProjectFromHash(bad)).toBeNull();
      }
    });
  });
});
