import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { LayoutGrid, Layers, RadioTower, Sliders, Sparkles } from 'lucide-react';
import { RealtimeAudioEngine } from '@/audio/RealtimeAudioEngine';
import { canRedo, canUndo } from '@/core/history';
import { PRESETS } from '@/core/presets';
import { NOTE_NAMES, SCALE_LABELS, type AudioAnalysisData } from '@/core/types';
import { getEffectiveArrangement, useDawStore, type StudioTab } from '@/store/useDawStore';
import { TopBar } from '@/components/TopBar';
import { VisualizerBar } from '@/components/VisualizerBar';
import { PianoRoll } from '@/components/PianoRoll';
import { DrumSequencer } from '@/components/DrumSequencer';
import { ArrangementTimeline } from '@/components/ArrangementTimeline';
import { SynthRack } from '@/components/SynthRack';
import { MixerConsole } from '@/components/MixerConsole';
import { StageView } from '@/components/StageView';
import { ChordPadPanel } from '@/components/ChordPadPanel';
import { PianoKeyboard } from '@/components/PianoKeyboard';
import { ExportModal } from '@/components/ExportModal';
import { ShortcutsModal } from '@/components/ShortcutsModal';
import { ToastContainer } from '@/components/ToastContainer';

const KEY_TO_SEMITONE: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
};

const EMPTY_ANALYSIS: AudioAnalysisData = {
  waveform: new Float32Array(256),
  spectrum: new Uint8Array(64),
  leftPeak: 0,
  rightPeak: 0,
};

const TABS: Array<{
  id: StudioTab;
  label: string;
  hint: string;
  Icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'sequencer', label: 'Sequencer', hint: '1', Icon: LayoutGrid },
  { id: 'arrange', label: 'Arrange', hint: '2', Icon: Layers },
  { id: 'synth', label: 'Synth Rack', hint: '3', Icon: RadioTower },
  { id: 'mixer', label: 'Mixer & FX', hint: '4', Icon: Sliders },
  { id: 'stage', label: '3D Stage', hint: '5', Icon: Sparkles },
];

export const App: React.FC = () => {
  const project = useDawStore((s) => s.project);
  const history = useDawStore((s) => s.history);
  const activePresetId = useDawStore((s) => s.activePresetId);
  const selectedTrackId = useDawStore((s) => s.selectedTrackId);
  const activeTab = useDawStore((s) => s.activeTab);
  const isPlaying = useDawStore((s) => s.isPlaying);
  const currentStep = useDawStore((s) => s.currentStep);
  const octave = useDawStore((s) => s.octave);
  const activeLiveNotes = useDawStore((s) => s.activeLiveNotes);
  const exportOpen = useDawStore((s) => s.exportOpen);
  const shortcutsOpen = useDawStore((s) => s.shortcutsOpen);
  const toasts = useDawStore((s) => s.toasts);
  const arrangementMode = useDawStore((s) => s.arrangementMode);
  const activeSectionIndex = useDawStore((s) => s.activeSectionIndex);
  const stageTheme = useDawStore((s) => s.stageTheme);
  const chordPadOpen = useDawStore((s) => s.chordPadOpen);

  const loadPreset = useDawStore((s) => s.loadPreset);
  const importProject = useDawStore((s) => s.importProject);
  const setActiveTab = useDawStore((s) => s.setActiveTab);
  const setSelectedTrackId = useDawStore((s) => s.setSelectedTrackId);
  const setIsPlaying = useDawStore((s) => s.setIsPlaying);
  const setOctave = useDawStore((s) => s.setOctave);
  const setLiveNoteState = useDawStore((s) => s.setLiveNoteState);
  const setBpm = useDawStore((s) => s.setBpm);
  const setSwing = useDawStore((s) => s.setSwing);
  const setRootNote = useDawStore((s) => s.setRootNote);
  const setScale = useDawStore((s) => s.setScale);
  const toggleNote = useDawStore((s) => s.toggleNote);
  const updateNote = useDawStore((s) => s.updateNote);
  const deleteNote = useDawStore((s) => s.deleteNote);
  const clearTrackNotes = useDawStore((s) => s.clearTrackNotes);
  const applyChordProgression = useDawStore((s) => s.applyChordProgression);
  const toggleDrumStep = useDawStore((s) => s.toggleDrumStep);
  const clearDrumTrack = useDawStore((s) => s.clearDrumTrack);
  const applyEuclideanDrums = useDawStore((s) => s.applyEuclideanDrums);
  const updateSynthPatch = useDawStore((s) => s.updateSynthPatch);
  const updateTrackArp = useDawStore((s) => s.updateTrackArp);
  const updateTrackMixer = useDawStore((s) => s.updateTrackMixer);
  const updateDrumTrack = useDawStore((s) => s.updateDrumTrack);
  const updateFx = useDawStore((s) => s.updateFx);
  const setArrangementMode = useDawStore((s) => s.setArrangementMode);
  const setActiveSectionIndex = useDawStore((s) => s.setActiveSectionIndex);
  const setStageTheme = useDawStore((s) => s.setStageTheme);
  const setChordPadOpen = useDawStore((s) => s.setChordPadOpen);
  const addSection = useDawStore((s) => s.addSection);
  const duplicateSection = useDawStore((s) => s.duplicateSection);
  const deleteSection = useDawStore((s) => s.deleteSection);
  const updateSection = useDawStore((s) => s.updateSection);
  const toggleSectionTrack = useDawStore((s) => s.toggleSectionTrack);
  const stampChordToSequencer = useDawStore((s) => s.stampChordToSequencer);
  const undo = useDawStore((s) => s.undo);
  const redo = useDawStore((s) => s.redo);
  const shareLink = useDawStore((s) => s.shareLink);
  const setExportOpen = useDawStore((s) => s.setExportOpen);
  const setShortcutsOpen = useDawStore((s) => s.setShortcutsOpen);
  const addToast = useDawStore((s) => s.addToast);
  const removeToast = useDawStore((s) => s.removeToast);

  const engineRef = useRef<RealtimeAudioEngine | null>(null);
  const heldKeysRef = useRef<Map<string, number>>(new Map());
  const navButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedTrack =
    project.synthTracks.find((t) => t.id === selectedTrackId) ?? project.synthTracks[0];
  const selectedTrackRef = useRef(selectedTrack);
  const octaveRef = useRef(octave);
  selectedTrackRef.current = selectedTrack;
  octaveRef.current = octave;

  const effectiveSections = useMemo(() => getEffectiveArrangement(project), [project]);
  const activeSection = effectiveSections[activeSectionIndex] ?? effectiveSections[0];

  // Instantiate audio engine once
  useEffect(() => {
    const engine = new RealtimeAudioEngine();
    const initial = useDawStore.getState();
    engine.setProject(initial.project);
    engine.setArrangementMode(initial.arrangementMode);
    engine.setOnStepChange((step) => {
      useDawStore.getState().setCurrentStep(step);
    });
    engine.setOnSectionChange((sectionIndex) => {
      useDawStore.getState().setActiveSectionIndex(sectionIndex);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine synced with every project mutation
  useEffect(() => {
    engineRef.current?.setProject(project);
  }, [project]);

  // Keep engine synced with arrangement playback mode
  useEffect(() => {
    engineRef.current?.setArrangementMode(arrangementMode);
  }, [arrangementMode]);

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying()) {
      engine.stop();
      setIsPlaying(false);
    } else {
      try {
        await engine.play();
        setIsPlaying(true);
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Unable to start audio engine.', 'error');
      }
    }
  }, [setIsPlaying, addToast]);

  const handleLiveNoteOn = useCallback(
    (pitch: number, trackIdOverride?: string) => {
      const tid = trackIdOverride ?? selectedTrackRef.current?.id;
      if (!tid) return;
      engineRef.current?.triggerLiveNote(tid, pitch, 0.85);
      setLiveNoteState(pitch, true);
    },
    [setLiveNoteState],
  );

  const handleLiveNoteOff = useCallback(
    (pitch: number, trackIdOverride?: string) => {
      const tid = trackIdOverride ?? selectedTrackRef.current?.id;
      if (!tid) return;
      engineRef.current?.releaseLiveNote(tid, pitch);
      setLiveNoteState(pitch, false);
    },
    [setLiveNoteState],
  );

  const handleLiveChordOn = useCallback(
    (pitches: number[], trackIdOverride?: string) => {
      const tid = trackIdOverride ?? selectedTrackRef.current?.id;
      if (!tid || pitches.length === 0) return;
      engineRef.current?.triggerChord(tid, pitches, 0.85);
      for (const pitch of pitches) {
        setLiveNoteState(pitch, true);
      }
    },
    [setLiveNoteState],
  );

  const handleLiveChordOff = useCallback(
    (pitches: number[], trackIdOverride?: string) => {
      const tid = trackIdOverride ?? selectedTrackRef.current?.id;
      if (!tid || pitches.length === 0) return;
      engineRef.current?.releaseChord(tid, pitches);
      for (const pitch of pitches) {
        setLiveNoteState(pitch, false);
      }
    },
    [setLiveNoteState],
  );

  const handleStampChord = useCallback(
    (pitches: number[]) => {
      const tid = selectedTrackRef.current?.id;
      if (!tid || pitches.length === 0) return;
      stampChordToSequencer(tid, pitches);
      engineRef.current?.triggerChord(tid, pitches, 0.72);
      window.setTimeout(() => {
        engineRef.current?.releaseChord(tid, pitches);
      }, 260);
    },
    [stampChordToSequencer],
  );

  const handlePreviewNote = useCallback((trackId: string, pitch: number) => {
    engineRef.current?.triggerLiveNote(trackId, pitch, 0.8);
    window.setTimeout(() => {
      engineRef.current?.releaseLiveNote(trackId, pitch);
    }, 240);
  }, []);

  const getAnalysisData = useCallback((): AudioAnalysisData => {
    return engineRef.current ? engineRef.current.getAnalysisData() : EMPTY_ANALYSIS;
  }, []);

  // Global keyboard shortcuts & live synth typing
  useEffect(() => {
    const isInputTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (mod && ((e.code === 'KeyZ' && e.shiftKey) || e.code === 'KeyY')) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.code === 'KeyE') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }
      if (mod || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(!useDawStore.getState().shortcutsOpen);
        return;
      }
      if (e.key === '1') {
        setActiveTab('sequencer');
        return;
      }
      if (e.key === '2') {
        setActiveTab('arrange');
        return;
      }
      if (e.key === '3') {
        setActiveTab('synth');
        return;
      }
      if (e.key === '4') {
        setActiveTab('mixer');
        return;
      }
      if (e.key === '5') {
        setActiveTab('stage');
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        setChordPadOpen(!useDawStore.getState().chordPadOpen);
        return;
      }
      if (e.code === 'KeyZ') {
        setOctave(octaveRef.current - 1);
        return;
      }
      if (e.code === 'KeyX') {
        setOctave(octaveRef.current + 1);
        return;
      }

      const semitone = KEY_TO_SEMITONE[e.code];
      if (semitone !== undefined && !e.repeat && !heldKeysRef.current.has(e.code)) {
        const pitch = (octaveRef.current + 1) * 12 + semitone;
        heldKeysRef.current.set(e.code, pitch);
        handleLiveNoteOn(pitch);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const heldPitch = heldKeysRef.current.get(e.code);
      if (heldPitch !== undefined) {
        heldKeysRef.current.delete(e.code);
        handleLiveNoteOff(heldPitch);
      }
    };

    const onBlur = () => {
      heldKeysRef.current.forEach((pitch) => {
        handleLiveNoteOff(pitch);
      });
      heldKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    handleTogglePlay,
    handleLiveNoteOn,
    handleLiveNoteOff,
    setActiveTab,
    setChordPadOpen,
    setOctave,
    setExportOpen,
    setShortcutsOpen,
    undo,
    redo,
  ]);

  const activeColor = selectedTrack?.color ?? '#38bdf8';
  const totalNotes = project.synthTracks.reduce((acc, t) => acc + t.notes.length, 0);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#080a0f] text-slate-100 pw-panel-grid">
      {/* Top 48px Studio Bar */}
      <TopBar
        presets={PRESETS}
        activePresetId={activePresetId}
        projectName={project.name}
        bpm={project.bpm}
        swing={project.swing}
        isPlaying={isPlaying}
        currentStep={currentStep}
        totalSteps={project.totalSteps}
        canUndo={canUndo(history)}
        canRedo={canRedo(history)}
        arrangementMode={arrangementMode}
        activeSectionName={activeSection?.name}
        chordPadOpen={chordPadOpen}
        onLoadPreset={loadPreset}
        onTogglePlay={() => void handleTogglePlay()}
        onBpmChange={setBpm}
        onSwingChange={setSwing}
        onUndo={undo}
        onRedo={redo}
        onShare={shareLink}
        onOpenExport={() => setExportOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleChordPad={() => setChordPadOpen(!chordPadOpen)}
        onOpenArrange={() => setActiveTab('arrange')}
      />

      {/* 88px Hardware Visualizer Strip */}
      <VisualizerBar
        getAnalysisData={getAnalysisData}
        isPlaying={isPlaying}
        trackColor={activeColor}
      />

      {/* Main 5-Tab Studio Switcher Bar */}
      <nav
        aria-label="Studio modules"
        className="flex h-[38px] shrink-0 items-center justify-between gap-2 border-b border-slate-800/85 bg-[#0a0e16] px-3"
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {TABS.map(({ id, label, hint, Icon }, idx) => {
            const active = activeTab === id;
            const isStageTab = id === 'stage';
            return (
              <button
                key={id}
                ref={(el) => {
                  navButtonRefs.current[idx] = el;
                }}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
                  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
                  else if (e.key === 'Home') nextIdx = 0;
                  else if (e.key === 'End') nextIdx = TABS.length - 1;
                  if (nextIdx !== null) {
                    e.preventDefault();
                    setActiveTab(TABS[nextIdx].id);
                    navButtonRefs.current[nextIdx]?.focus();
                  }
                }}
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? isStageTab
                      ? 'border-violet-400/65 bg-violet-500/20 text-violet-100 shadow-[0_0_14px_rgba(167,139,250,0.2)]'
                      : 'border-sky-400/55 bg-sky-500/15 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.14)]'
                    : 'border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <Icon
                  aria-hidden
                  className={`h-3.5 w-3.5 ${
                    active ? (isStageTab ? 'text-violet-300' : 'text-sky-400') : 'text-slate-500'
                  }`}
                />
                <span>{label}</span>
                <kbd
                  aria-hidden="true"
                  className="ml-0.5 hidden sm:inline rounded bg-slate-800/90 px-1 py-[1px] font-mono text-[8.5px] text-slate-400"
                >
                  {hint}
                </kbd>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 shrink-0 font-mono text-[10px] text-slate-400">
          <span className="hidden lg:inline text-slate-500 max-w-[180px] truncate">
            {project.name}
          </span>
          <span className="rounded border border-slate-800 bg-[#0e131e] px-2 py-0.5 text-slate-300">
            {NOTE_NAMES[project.rootNote]} {SCALE_LABELS[project.scale]}
          </span>
          <span className="hidden md:inline text-slate-500 tabular-nums">
            {totalNotes} notes · {project.totalSteps} steps
          </span>
        </div>
      </nav>

      {/* Main Active Studio View */}
      <main className="flex flex-1 min-h-0 flex-col overflow-hidden">
        {activeTab === 'sequencer' && (
          <div className="flex flex-1 min-h-0 flex-col gap-2.5 p-2.5 overflow-hidden">
            <PianoRoll
              tracks={project.synthTracks}
              selectedTrackId={selectedTrack?.id ?? ''}
              rootNote={project.rootNote}
              scale={project.scale}
              totalSteps={project.totalSteps}
              currentStep={currentStep}
              isPlaying={isPlaying}
              onSelectTrack={setSelectedTrackId}
              onRootNoteChange={setRootNote}
              onScaleChange={setScale}
              onToggleNote={toggleNote}
              onUpdateNote={updateNote}
              onDeleteNote={deleteNote}
              onChordFill={applyChordProgression}
              onClearTrack={clearTrackNotes}
              onPreviewNote={handlePreviewNote}
            />
            <DrumSequencer
              drumTracks={project.drumTracks}
              currentStep={currentStep}
              isPlaying={isPlaying}
              totalSteps={project.totalSteps}
              onToggleStep={toggleDrumStep}
              onClearTrack={clearDrumTrack}
              onApplyEuclidean={applyEuclideanDrums}
              onUpdateTrack={updateDrumTrack}
            />
          </div>
        )}

        {activeTab === 'arrange' && (
          <ArrangementTimeline
            sections={effectiveSections}
            synthTracks={project.synthTracks}
            drumTracks={project.drumTracks}
            bpm={project.bpm}
            totalSteps={project.totalSteps}
            arrangementMode={arrangementMode}
            activeSectionIndex={activeSectionIndex}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onSetArrangementMode={setArrangementMode}
            onSelectSection={setActiveSectionIndex}
            onAddSection={addSection}
            onDuplicateSection={duplicateSection}
            onDeleteSection={deleteSection}
            onUpdateSection={updateSection}
            onToggleSectionTrack={toggleSectionTrack}
          />
        )}

        {activeTab === 'synth' && (
          <SynthRack
            tracks={project.synthTracks}
            selectedTrackId={selectedTrack?.id ?? ''}
            onSelectTrack={setSelectedTrackId}
            onUpdatePatch={updateSynthPatch}
            onUpdateArp={updateTrackArp}
            onAuditionNote={handlePreviewNote}
          />
        )}

        {activeTab === 'mixer' && (
          <MixerConsole
            synthTracks={project.synthTracks}
            drumTracks={project.drumTracks}
            fx={project.fx}
            selectedTrackId={selectedTrack?.id ?? ''}
            onSelectTrack={setSelectedTrackId}
            onUpdateSynth={updateTrackMixer}
            onUpdateDrum={updateDrumTrack}
            onUpdateFx={updateFx}
          />
        )}

        {activeTab === 'stage' && (
          <StageView
            projectName={project.name}
            bpm={project.bpm}
            rootNote={project.rootNote}
            scale={project.scale}
            octave={octave}
            trackName={selectedTrack?.name ?? 'Synth'}
            trackColor={activeColor}
            isPlaying={isPlaying}
            arrangementMode={arrangementMode}
            activeSectionName={activeSection?.name}
            stageTheme={stageTheme}
            getAnalysisData={getAnalysisData}
            onStageThemeChange={setStageTheme}
            onTogglePlay={() => void handleTogglePlay()}
            onChordDown={(pitches) => handleLiveChordOn(pitches)}
            onChordUp={(pitches) => handleLiveChordOff(pitches)}
            onStampChord={handleStampChord}
          />
        )}
      </main>

      {/* Collapsible Diatonic Chord Pad Dock (mounted right above PianoKeyboard) */}
      {chordPadOpen && activeTab !== 'stage' && (
        <ChordPadPanel
          rootNote={project.rootNote}
          scale={project.scale}
          octave={octave}
          trackName={selectedTrack?.name ?? 'Synth'}
          trackColor={activeColor}
          variant="dock"
          onChordDown={(pitches) => handleLiveChordOn(pitches)}
          onChordUp={(pitches) => handleLiveChordOff(pitches)}
          onStampChord={handleStampChord}
          onClose={() => setChordPadOpen(false)}
        />
      )}

      {/* Bottom 2-Octave Live Keyboard */}
      <PianoKeyboard
        octave={octave}
        activeNotes={activeLiveNotes}
        trackName={selectedTrack?.name ?? 'Synth'}
        trackColor={activeColor}
        onOctaveChange={setOctave}
        onNoteOn={(pitch) => handleLiveNoteOn(pitch)}
        onNoteOff={(pitch) => handleLiveNoteOff(pitch)}
      />

      {/* Modals & Toasts */}
      <ExportModal
        open={exportOpen}
        project={project}
        defaultArrangementMode={arrangementMode}
        onClose={() => setExportOpen(false)}
        onImportProject={importProject}
        onNotify={addToast}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </div>
  );
};

export default App;
