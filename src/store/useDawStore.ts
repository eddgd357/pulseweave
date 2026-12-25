import { create } from 'zustand';
import { getDefaultArrangement } from '@/core/arpeggiator';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from '@/core/history';
import { DEFAULT_PRESET_ID, PRESETS, getPresetById } from '@/core/presets';
import { decodeProjectFromHash, encodeProjectToHash } from '@/core/serialization';
import { buildChord, generateEuclideanRhythm, getScaleNotes, midiToNoteName } from '@/core/theory';
import type {
  ArpConfig,
  DrumTrack,
  DrumVoiceId,
  FxRackConfig,
  MidiNote,
  ScaleName,
  SongProject,
  SongSection,
  StageVisualTheme,
  SynthPatch,
  SynthTrack,
} from '@/core/types';
import type { ToastItem, ToastKind } from '@/components/ToastContainer';

export type StudioTab = 'sequencer' | 'arrange' | 'synth' | 'mixer' | 'stage';

export const DEFAULT_ARP_CONFIG: ArpConfig = {
  mode: 'off',
  rateSteps: 1,
  octaves: 1,
  gate: 0.72,
};

const SECTION_TEMPLATES: Array<{ name: string; color: string; filterScale: number }> = [
  { name: 'Intro', color: '#38bdf8', filterScale: 0.68 },
  { name: 'Verse', color: '#a78bfa', filterScale: 0.92 },
  { name: 'Chorus / Drop', color: '#fb7185', filterScale: 1.15 },
  { name: 'Bridge', color: '#fbbf24', filterScale: 0.82 },
  { name: 'Outro', color: '#34d399', filterScale: 0.58 },
  { name: 'Breakdown', color: '#f472b6', filterScale: 0.74 },
  { name: 'Build', color: '#22d3ee', filterScale: 1.05 },
  { name: 'Finale', color: '#fb923c', filterScale: 1.2 },
];

function cloneProject(project: SongProject): SongProject {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-4)}`;
}

export function getEffectiveArrangement(project: SongProject): SongSection[] {
  if (project.arrangement && project.arrangement.length > 0) {
    return project.arrangement;
  }
  return getDefaultArrangement(project);
}

function getInitialBootState(): { project: SongProject; activePresetId: string | null } {
  if (typeof window !== 'undefined' && window.location.hash) {
    const decoded = decodeProjectFromHash(window.location.hash);
    if (decoded) {
      return { project: cloneProject(decoded), activePresetId: null };
    }
  }
  const fallbackPreset = getPresetById(DEFAULT_PRESET_ID) ?? PRESETS[0];
  return {
    project: cloneProject(fallbackPreset.project),
    activePresetId: fallbackPreset.id,
  };
}

export interface DawStoreState {
  project: SongProject;
  history: HistoryState<SongProject>;
  activePresetId: string | null;
  selectedTrackId: string;
  activeTab: StudioTab;
  isPlaying: boolean;
  currentStep: number;
  octave: number;
  activeLiveNotes: number[];
  exportOpen: boolean;
  shortcutsOpen: boolean;
  toasts: ToastItem[];

  // PulseWeave v2.0 State
  arrangementMode: boolean;
  activeSectionIndex: number;
  stageTheme: StageVisualTheme;
  chordPadOpen: boolean;

  // Core Actions
  loadPreset: (id: string) => void;
  importProject: (project: SongProject, label?: string) => void;
  setActiveTab: (tab: StudioTab) => void;
  setSelectedTrackId: (id: string) => void;
  setIsPlaying: (playing: boolean) => void;
  setCurrentStep: (step: number) => void;
  setOctave: (octave: number) => void;
  setLiveNoteState: (pitch: number, active: boolean) => void;
  setBpm: (bpm: number) => void;
  setSwing: (swing: number) => void;
  setRootNote: (rootNote: number) => void;
  setScale: (scale: ScaleName) => void;
  toggleNote: (trackId: string, pitch: number, startStep: number, durationSteps?: number) => void;
  addNote: (trackId: string, note: Omit<MidiNote, 'id'> & { id?: string }) => void;
  updateNote: (trackId: string, noteId: string, patch: Partial<MidiNote>) => void;
  deleteNote: (trackId: string, noteId: string) => void;
  clearTrackNotes: (trackId: string) => void;
  applyChordProgression: (trackId: string) => void;
  toggleDrumStep: (drumId: DrumVoiceId, stepIndex: number, accent?: boolean) => void;
  clearDrumTrack: (drumId: DrumVoiceId) => void;
  applyEuclideanDrums: (drumId: DrumVoiceId, pulses: number, rotation?: number) => void;
  updateSynthPatch: (trackId: string, patch: Partial<SynthPatch>) => void;
  updateTrackMixer: (trackId: string, patch: Partial<SynthTrack>) => void;
  updateDrumTrack: (drumId: DrumVoiceId, patch: Partial<DrumTrack>) => void;
  updateFx: (patch: Partial<FxRackConfig>) => void;
  undo: () => void;
  redo: () => void;
  shareLink: () => void;
  setExportOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  addToast: (msg: string, kind?: ToastKind) => void;
  removeToast: (id: string) => void;

  // PulseWeave v2.0 Actions
  setArrangementMode: (enabled: boolean) => void;
  setActiveSectionIndex: (index: number) => void;
  setStageTheme: (theme: StageVisualTheme) => void;
  setChordPadOpen: (open: boolean) => void;
  updateTrackArp: (trackId: string, patch: Partial<ArpConfig>) => void;
  addSection: () => void;
  duplicateSection: (id: string) => void;
  deleteSection: (id: string) => void;
  updateSection: (id: string, patch: Partial<SongSection>) => void;
  toggleSectionTrack: (sectionId: string, trackId: string, isDrum: boolean) => void;
  stampChordToSequencer: (trackId: string, pitches: number[], step?: number) => void;
}

const boot = getInitialBootState();
const toastTimers = new Map<string, number>();
let stampCursorStep = 0;

export const useDawStore = create<DawStoreState>((set, get) => {
  const commitProject = (updater: (draft: SongProject) => void, recordHistory = true) => {
    set((state) => {
      const next = cloneProject(state.project);
      updater(next);
      return {
        project: next,
        history: recordHistory ? pushHistory(state.history, next) : state.history,
      };
    });
  };

  const ensureArrangementOnDraft = (draft: SongProject): SongSection[] => {
    if (!draft.arrangement || draft.arrangement.length === 0) {
      draft.arrangement = getDefaultArrangement(draft);
    }
    return draft.arrangement;
  };

  return {
    project: boot.project,
    history: createHistory(cloneProject(boot.project)),
    activePresetId: boot.activePresetId,
    selectedTrackId: boot.project.synthTracks[0]?.id ?? '',
    activeTab: 'sequencer',
    isPlaying: false,
    currentStep: 0,
    octave: 3,
    activeLiveNotes: [],
    exportOpen: false,
    shortcutsOpen: false,
    toasts: [],

    arrangementMode: false,
    activeSectionIndex: 0,
    stageTheme: 'cyberGrid',
    chordPadOpen: false,

    loadPreset: (id) => {
      const preset = getPresetById(id);
      if (!preset) {
        get().addToast(`Preset "${id}" not found.`, 'error');
        return;
      }
      const next = cloneProject(preset.project);
      stampCursorStep = 0;
      set({
        project: next,
        history: createHistory(cloneProject(next)),
        activePresetId: preset.id,
        selectedTrackId: next.synthTracks[0]?.id ?? '',
        currentStep: 0,
        activeSectionIndex: 0,
      });
      get().addToast(`Loaded "${preset.name}"`, 'info');
    },

    importProject: (project, label) => {
      const next = cloneProject(project);
      stampCursorStep = 0;
      set({
        project: next,
        history: createHistory(cloneProject(next)),
        activePresetId: null,
        selectedTrackId: next.synthTracks[0]?.id ?? '',
        currentStep: 0,
        activeSectionIndex: 0,
      });
      get().addToast(label ? `Imported ${label}` : `Loaded "${next.name}"`, 'success');
    },

    setActiveTab: (activeTab) => set({ activeTab }),
    setSelectedTrackId: (selectedTrackId) => {
      stampCursorStep = 0;
      set({ selectedTrackId });
    },
    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setCurrentStep: (currentStep) => set({ currentStep }),
    setOctave: (octave) => set({ octave: Math.max(1, Math.min(6, Math.round(octave))) }),

    setLiveNoteState: (pitch, active) =>
      set((state) => {
        const exists = state.activeLiveNotes.includes(pitch);
        if (active && !exists) {
          return { activeLiveNotes: [...state.activeLiveNotes, pitch] };
        }
        if (!active && exists) {
          return { activeLiveNotes: state.activeLiveNotes.filter((p) => p !== pitch) };
        }
        return state;
      }),

    setBpm: (bpm) =>
      commitProject((p) => {
        p.bpm = Math.max(60, Math.min(200, Math.round(bpm)));
      }),

    setSwing: (swing) =>
      commitProject((p) => {
        p.swing = Math.max(0, Math.min(0.5, Number(swing.toFixed(2))));
      }),

    setRootNote: (rootNote) =>
      commitProject((p) => {
        p.rootNote = ((Math.round(rootNote) % 12) + 12) % 12;
      }),

    setScale: (scale) =>
      commitProject((p) => {
        p.scale = scale;
      }),

    toggleNote: (trackId, pitch, startStep, durationSteps = 2) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        const existingIdx = track.notes.findIndex(
          (n) => n.pitch === pitch && startStep >= n.startStep && startStep < n.startStep + n.durationSteps,
        );
        if (existingIdx >= 0) {
          track.notes.splice(existingIdx, 1);
        } else {
          const maxDur = Math.max(1, p.totalSteps - startStep);
          track.notes.push({
            id: makeId('n'),
            pitch: Math.max(24, Math.min(96, Math.round(pitch))),
            startStep: Math.max(0, Math.min(p.totalSteps - 1, Math.floor(startStep))),
            durationSteps: Math.max(1, Math.min(maxDur, Math.round(durationSteps))),
            velocity: 0.82,
          });
        }
      }),

    addNote: (trackId, note) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        track.notes.push({
          ...note,
          id: note.id ?? makeId('n'),
        });
      }),

    updateNote: (trackId, noteId, patch) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        const note = track?.notes.find((n) => n.id === noteId);
        if (!note) return;
        Object.assign(note, patch);
      }),

    deleteNote: (trackId, noteId) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        track.notes = track.notes.filter((n) => n.id !== noteId);
      }),

    clearTrackNotes: (trackId) => {
      stampCursorStep = 0;
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (track) track.notes = [];
      });
      get().addToast('Cleared track notes', 'info');
    },

    applyChordProgression: (trackId) => {
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        const isBass = track.name.toLowerCase().includes('bass');
        const minMidi = isBass ? 36 : 48;
        const maxMidi = isBass ? 52 : 68;
        const scaleNotes = getScaleNotes(p.rootNote, p.scale, minMidi, maxMidi);
        const baseRoot = scaleNotes[0] ?? (isBass ? 36 : 48) + p.rootNote;
        const degrees = [0, 5, 3, 4]; // Classic emotive I-vi-IV-V / i-VI-iv-v
        const phraseLen = Math.max(4, Math.floor(p.totalSteps / 4));
        const nextNotes: MidiNote[] = [];

        degrees.forEach((degOffset, chordIdx) => {
          const rootPitch = scaleNotes[degOffset % Math.max(1, scaleNotes.length)] ?? baseRoot;
          const startStep = chordIdx * phraseLen;
          if (startStep >= p.totalSteps) return;
          if (isBass) {
            nextNotes.push({
              id: makeId('ch'),
              pitch: rootPitch,
              startStep,
              durationSteps: Math.max(2, phraseLen - 1),
              velocity: 0.88,
            });
          } else {
            const chord = buildChord(rootPitch, p.rootNote, p.scale, 3);
            chord.forEach((midi, voiceIdx) => {
              nextNotes.push({
                id: makeId('ch'),
                pitch: Math.max(24, Math.min(96, midi)),
                startStep,
                durationSteps: Math.max(2, phraseLen),
                velocity: Number((0.76 - voiceIdx * 0.04).toFixed(2)),
              });
            });
          }
        });

        track.notes = nextNotes;
      });
      get().addToast('Applied scale-locked chord progression', 'success');
    },

    toggleDrumStep: (drumId, stepIndex, accent = false) =>
      commitProject((p) => {
        const drum = p.drumTracks.find((d) => d.id === drumId);
        if (!drum) return;
        while (drum.steps.length <= stepIndex) {
          drum.steps.push({ active: false, velocity: 0.8 });
        }
        const cur = drum.steps[stepIndex];
        if (!cur) return;
        if (accent) {
          cur.active = true;
          cur.velocity = 1.0;
        } else if (cur.active) {
          cur.active = false;
        } else {
          cur.active = true;
          cur.velocity = 0.82;
        }
      }),

    clearDrumTrack: (drumId) => {
      commitProject((p) => {
        const drum = p.drumTracks.find((d) => d.id === drumId);
        if (!drum) return;
        drum.steps = drum.steps.map(() => ({ active: false, velocity: 0.8 }));
      });
      get().addToast(`Cleared ${drumId} lane`, 'info');
    },

    applyEuclideanDrums: (drumId, pulses, rotation = 0) => {
      commitProject((p) => {
        const drum = p.drumTracks.find((d) => d.id === drumId);
        if (!drum) return;
        const len = Math.max(16, Math.min(32, drum.steps.length || 32));
        const pattern = generateEuclideanRhythm(pulses, len, rotation);
        drum.steps = pattern.map((active, idx) => ({
          active,
          velocity: active ? (idx % 4 === 0 ? 0.96 : 0.78) : 0.8,
        }));
      });
      get().addToast(`Euclidean fill (${pulses} hits) applied to ${drumId}`, 'success');
    },

    updateSynthPatch: (trackId, patch) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        track.patch = { ...track.patch, ...patch };
      }),

    updateTrackMixer: (trackId, patch) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        Object.assign(track, patch);
      }),

    updateDrumTrack: (drumId, patch) =>
      commitProject((p) => {
        const drum = p.drumTracks.find((d) => d.id === drumId);
        if (!drum) return;
        Object.assign(drum, patch);
      }),

    updateFx: (patch) =>
      commitProject((p) => {
        p.fx = { ...p.fx, ...patch };
      }),

    // PulseWeave v2.0 Actions
    setArrangementMode: (enabled) => {
      const currentProject = get().project;
      if (enabled && (!currentProject.arrangement || currentProject.arrangement.length === 0)) {
        commitProject((p) => {
          p.arrangement = getDefaultArrangement(p);
        }, false);
      }
      set({ arrangementMode: enabled, activeSectionIndex: 0 });
    },

    setActiveSectionIndex: (index) => {
      const sections = getEffectiveArrangement(get().project);
      const clamped = Math.max(0, Math.min(Math.max(0, sections.length - 1), Math.floor(index)));
      set({ activeSectionIndex: clamped });
    },

    setStageTheme: (stageTheme) => set({ stageTheme }),

    setChordPadOpen: (chordPadOpen) => set({ chordPadOpen }),

    updateTrackArp: (trackId, patch) =>
      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        const current = track.arp ?? DEFAULT_ARP_CONFIG;
        const merged: ArpConfig = {
          mode: patch.mode ?? current.mode,
          rateSteps: Math.max(1, Math.min(4, Math.round(patch.rateSteps ?? current.rateSteps))),
          octaves: Math.max(1, Math.min(3, Math.round(patch.octaves ?? current.octaves))),
          gate: Math.max(0.2, Math.min(1.0, Number((patch.gate ?? current.gate).toFixed(2)))),
        };
        track.arp = merged;
      }),

    addSection: () => {
      let addedName = 'Section';
      commitProject((p) => {
        const arr = ensureArrangementOnDraft(p);
        const tpl = SECTION_TEMPLATES[arr.length % SECTION_TEMPLATES.length];
        addedName = tpl.name;
        arr.push({
          id: makeId('sec'),
          name: tpl.name,
          color: tpl.color,
          repeats: 1,
          activeSynthTrackIds: p.synthTracks.map((t) => t.id),
          activeDrumTrackIds: p.drumTracks.map((d) => d.id),
          filterScale: tpl.filterScale,
        });
      });
      get().addToast(`Added "${addedName}" section`, 'info');
    },

    duplicateSection: (id) => {
      let dupName = 'Section';
      commitProject((p) => {
        const arr = ensureArrangementOnDraft(p);
        const idx = arr.findIndex((s) => s.id === id);
        if (idx < 0) return;
        const src = arr[idx];
        dupName = src.name.endsWith(' II') ? `${src.name} (Copy)` : `${src.name} II`;
        const clone: SongSection = {
          id: makeId('sec'),
          name: dupName,
          color: src.color,
          repeats: src.repeats,
          activeSynthTrackIds: [...src.activeSynthTrackIds],
          activeDrumTrackIds: [...src.activeDrumTrackIds],
          filterScale: src.filterScale ?? 1.0,
        };
        arr.splice(idx + 1, 0, clone);
      });
      get().addToast(`Duplicated section as "${dupName}"`, 'success');
    },

    deleteSection: (id) => {
      const currentSections = getEffectiveArrangement(get().project);
      if (currentSections.length <= 1) {
        get().addToast('Arrangement must keep at least one section.', 'warning');
        return;
      }
      let removedName = 'Section';
      commitProject((p) => {
        const arr = ensureArrangementOnDraft(p);
        const idx = arr.findIndex((s) => s.id === id);
        if (idx >= 0) {
          removedName = arr[idx].name;
          arr.splice(idx, 1);
        }
      });
      const updatedCount = getEffectiveArrangement(get().project).length;
      if (get().activeSectionIndex >= updatedCount) {
        set({ activeSectionIndex: Math.max(0, updatedCount - 1) });
      }
      get().addToast(`Removed "${removedName}" section`, 'info');
    },

    updateSection: (id, patch) =>
      commitProject((p) => {
        const arr = ensureArrangementOnDraft(p);
        const sec = arr.find((s) => s.id === id);
        if (!sec) return;
        if (patch.name !== undefined) sec.name = patch.name;
        if (patch.color !== undefined) sec.color = patch.color;
        if (patch.repeats !== undefined) {
          sec.repeats = Math.max(1, Math.min(4, Math.round(patch.repeats)));
        }
        if (patch.filterScale !== undefined) {
          sec.filterScale = Math.max(0.4, Math.min(1.3, Number(patch.filterScale.toFixed(2))));
        }
        if (patch.activeSynthTrackIds !== undefined) {
          sec.activeSynthTrackIds = [...patch.activeSynthTrackIds];
        }
        if (patch.activeDrumTrackIds !== undefined) {
          sec.activeDrumTrackIds = [...patch.activeDrumTrackIds];
        }
      }),

    toggleSectionTrack: (sectionId, trackId, isDrum) =>
      commitProject((p) => {
        const arr = ensureArrangementOnDraft(p);
        const sec = arr.find((s) => s.id === sectionId);
        if (!sec) return;
        if (isDrum) {
          const drumId = trackId as DrumVoiceId;
          const exists = sec.activeDrumTrackIds.includes(drumId);
          sec.activeDrumTrackIds = exists
            ? sec.activeDrumTrackIds.filter((id) => id !== drumId)
            : [...sec.activeDrumTrackIds, drumId];
        } else {
          const exists = sec.activeSynthTrackIds.includes(trackId);
          sec.activeSynthTrackIds = exists
            ? sec.activeSynthTrackIds.filter((id) => id !== trackId)
            : [...sec.activeSynthTrackIds, trackId];
        }
      }),

    stampChordToSequencer: (trackId, pitches, step) => {
      if (pitches.length === 0) return;
      const state = get();
      const totalSteps = Math.max(16, state.project.totalSteps);
      const slotSpan = totalSteps >= 32 ? 8 : 4;
      let targetStep: number;

      if (step !== undefined && Number.isFinite(step)) {
        targetStep = Math.max(0, Math.min(totalSteps - 1, Math.floor(step)));
      } else if (state.isPlaying) {
        const livePos = ((state.currentStep % totalSteps) + totalSteps) % totalSteps;
        targetStep = Math.floor(livePos / 4) * 4;
      } else {
        const track = state.project.synthTracks.find((t) => t.id === trackId);
        let openSlot = -1;
        if (track) {
          for (let s = 0; s < totalSteps; s += slotSpan) {
            const occupied = track.notes.some(
              (n) => Math.floor(n.startStep) >= s && Math.floor(n.startStep) < s + slotSpan,
            );
            if (!occupied) {
              openSlot = s;
              break;
            }
          }
        }
        if (openSlot >= 0) {
          targetStep = openSlot;
        } else {
          targetStep = stampCursorStep % totalSteps;
        }
        stampCursorStep = (targetStep + slotSpan) % totalSteps;
      }

      const durationSteps = Math.min(slotSpan >= 8 ? 7.5 : 4, Math.max(1, totalSteps - targetStep));
      const rootLabel = midiToNoteName(pitches[0]);

      commitProject((p) => {
        const track = p.synthTracks.find((t) => t.id === trackId);
        if (!track) return;
        // Replace existing notes anchored at the exact target step to keep voicings clean
        track.notes = track.notes.filter((n) => Math.abs(n.startStep - targetStep) > 0.25);
        pitches.forEach((rawPitch, idx) => {
          track.notes.push({
            id: makeId('cp'),
            pitch: Math.max(24, Math.min(96, Math.round(rawPitch))),
            startStep: targetStep,
            durationSteps,
            velocity: Number(Math.max(0.55, 0.82 - idx * 0.04).toFixed(2)),
          });
        });
      });

      get().addToast(`Stamped ${rootLabel} chord at step ${targetStep + 1}`, 'success');
    },

    undo: () => {
      const { history } = get();
      if (!canUndo(history)) return;
      const prev = undoHistory(history);
      set({
        history: prev,
        project: cloneProject(prev.present),
      });
      get().addToast('Undid last change', 'info');
    },

    redo: () => {
      const { history } = get();
      if (!canRedo(history)) return;
      const next = redoHistory(history);
      set({
        history: next,
        project: cloneProject(next.present),
      });
      get().addToast('Redid change', 'info');
    },

    shareLink: () => {
      try {
        const hash = encodeProjectToHash(get().project);
        const url = `${window.location.origin}${window.location.pathname}${hash}`;
        window.history.replaceState(null, '', hash);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard
            .writeText(url)
            .then(() => {
              get().addToast('Shareable project URL copied to clipboard!', 'success');
            })
            .catch(() => {
              get().addToast('Share link updated in browser address bar.', 'info');
            });
        } else {
          get().addToast('Share link updated in browser address bar.', 'info');
        }
      } catch {
        get().addToast('Failed to encode shareable URL.', 'error');
      }
    },

    setExportOpen: (exportOpen) => set({ exportOpen }),
    setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

    addToast: (message, kind = 'info') => {
      const id = makeId('t');
      set((state) => ({
        toasts: [...state.toasts.slice(-3), { id, message, kind }],
      }));
      const timer = window.setTimeout(() => {
        get().removeToast(id);
      }, 3200);
      toastTimers.set(id, timer);
    },

    removeToast: (id) => {
      const timer = toastTimers.get(id);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        toastTimers.delete(id);
      }
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    },
  };
});
