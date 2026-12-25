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
import type { SongProject } from '@/core/types';
import { validateProject } from '@/core/validator';

function cloneProject(project: SongProject): SongProject {
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

describe('presets, history, and serialization', () => {
  describe('studio presets validation', () => {
    it('contains 6 unique presets and resolves each by id', () => {
      expect(PRESETS).toHaveLength(6);
      const ids = new Set(PRESETS.map((p) => p.id));
      expect(ids.size).toBe(6);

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
    it('round-trips all 6 presets cleanly', () => {
      for (const preset of PRESETS) {
        const json = serializeProject(preset.project);
        const restored = deserializeProject(json);
        expect(restored).toEqual(preset.project);
      }
    });

    it('throws clear errors on invalid JSON, wrong version, and malformed shapes', () => {
      expect(() => deserializeProject('{not valid json')).toThrow(/Invalid project JSON/i);
      expect(() => deserializeProject('')).toThrow(/Invalid project JSON/i);

      const wrongVersion = { ...cloneProject(PRESETS[0].project), version: 2 };
      expect(() => deserializeProject(JSON.stringify(wrongVersion))).toThrow(
        /Project validation failed.*version/i,
      );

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
    it('round-trips presets and Unicode project names via URL-safe base64url hash', () => {
      const unicodeProject = cloneProject(PRESETS[0].project);
      unicodeProject.name = '脉冲织音 — Café Résumé 🎛️🎹';
      unicodeProject.description = '日本語テスト • Привет • Ελληνικά • 🎶';

      const hash = encodeProjectToHash(unicodeProject);
      expect(hash.startsWith('#pw=')).toBe(true);
      expect(hash.slice(4)).toMatch(/^[A-Za-z0-9_-]+$/);

      expect(decodeProjectFromHash(hash)).toEqual(unicodeProject);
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
