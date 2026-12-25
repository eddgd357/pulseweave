import { create } from 'zustand';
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
import { buildChord, generateEuclideanRhythm, getScaleNotes } from '@/core/theory';
import type {
  DrumTrack,
  DrumVoiceId,
  FxRackConfig,
  MidiNote,
  ScaleName,
  SongProject,
  SynthPatch,
  SynthTrack,
} from '@/core/types';
import type { ToastItem, ToastKind } from '@/components/ToastContainer';

export type StudioTab = 'sequencer' | 'synth' | 'mixer';

function cloneProject(project: SongProject): SongProject {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project)) as SongProject;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-4)}`;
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

  // Actions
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
}

const boot = getInitialBootState();
const toastTimers = new Map<string, number>();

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

    loadPreset: (id) => {
      const preset = getPresetById(id);
      if (!preset) {
        get().addToast(`Preset "${id}" not found.`, 'error');
        return;
      }
      const next = cloneProject(preset.project);
      set({
        project: next,
        history: createHistory(cloneProject(next)),
        activePresetId: preset.id,
        selectedTrackId: next.synthTracks[0]?.id ?? '',
        currentStep: 0,
      });
      get().addToast(`Loaded "${preset.name}"`, 'info');
    },

    importProject: (project, label) => {
      const next = cloneProject(project);
      set({
        project: next,
        history: createHistory(cloneProject(next)),
        activePresetId: null,
        selectedTrackId: next.synthTracks[0]?.id ?? '',
        currentStep: 0,
      });
      get().addToast(label ? `Imported ${label}` : `Loaded "${next.name}"`, 'success');
    },

    setActiveTab: (activeTab) => set({ activeTab }),
    setSelectedTrackId: (selectedTrackId) => set({ selectedTrackId }),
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
        const degrees = [0, 5, 3, 4]; // Classic emotive I–vi–IV–V / i–VI–iv–v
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
