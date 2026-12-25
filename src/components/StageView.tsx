import React, { useEffect, useRef } from 'react';
import { Layers, Play, Sparkles, Square } from 'lucide-react';
import { StageWebGL2Visualizer } from '@/renderer/StageWebGL2Visualizer';
import {
  NOTE_NAMES,
  SCALE_LABELS,
  type AudioAnalysisData,
  type ScaleName,
  type StageVisualTheme,
} from '@/core/types';
import { ChordPadPanel } from './ChordPadPanel';

interface StageViewProps {
  projectName: string;
  bpm: number;
  rootNote: number;
  scale: ScaleName;
  octave: number;
  trackName: string;
  trackColor: string;
  isPlaying: boolean;
  arrangementMode: boolean;
  activeSectionName?: string;
  stageTheme: StageVisualTheme;
  getAnalysisData: () => AudioAnalysisData;
  onStageThemeChange: (theme: StageVisualTheme) => void;
  onTogglePlay: () => void;
  onChordDown: (pitches: number[]) => void;
  onChordUp: (pitches: number[]) => void;
  onStampChord: (pitches: number[]) => void;
}

const STAGE_THEMES: Array<{ id: StageVisualTheme; label: string; accent: string }> = [
  { id: 'cyberGrid', label: 'Cyber Grid', accent: '#38bdf8' },
  { id: 'auroraTunnel', label: 'Aurora Tunnel', accent: '#34d399' },
  { id: 'prismPulse', label: 'Prism Pulse', accent: '#c084fc' },
];

function extractBandEnergy(spectrum: Uint8Array, startBin: number, endBin: number): number {
  const len = spectrum.length;
  if (len === 0) return 0;
  const lo = Math.max(0, Math.min(len - 1, startBin));
  const hi = Math.max(lo + 1, Math.min(len, endBin));
  let sum = 0;
  let peak = 0;
  for (let i = lo; i < hi; i += 1) {
    const v = spectrum[i] / 255;
    sum += v;
    if (v > peak) peak = v;
  }
  const avg = sum / (hi - lo);
  return Math.min(1, avg * 0.65 + peak * 0.55);
}

export const StageView: React.FC<StageViewProps> = ({
  projectName,
  bpm,
  rootNote,
  scale,
  octave,
  trackName,
  trackColor,
  isPlaying,
  arrangementMode,
  activeSectionName,
  stageTheme,
  getAnalysisData,
  onStageThemeChange,
  onTogglePlay,
  onChordDown,
  onChordUp,
  onStampChord,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const vizRef = useRef<StageWebGL2Visualizer | null>(null);
  const getDataRef = useRef(getAnalysisData);
  const playingRef = useRef(isPlaying);

  getDataRef.current = getAnalysisData;
  playingRef.current = isPlaying;

  // Mount WebGL2 Stage Visualizer and drive animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const viz = new StageWebGL2Visualizer(canvas);
    viz.setTheme(stageTheme);
    vizRef.current = viz;

    let rafId = 0;
    const tick = () => {
      const data = getDataRef.current();
      const sp = data.spectrum;
      const bass = extractBandEnergy(sp, 0, 10);
      const mid = extractBandEnergy(sp, 10, 32);
      const treble = extractBandEnergy(sp, 32, 64);
      const peakLevel = Math.max(data.leftPeak, data.rightPeak);
      const level = Math.min(1, Math.max(peakLevel, (bass + mid + treble) / 3));

      viz.updateAudio(bass, mid, treble, level, playingRef.current);
      viz.renderFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      viz.dispose();
      vizRef.current = null;
    };
  }, []);

  // Live theme switch without re-initializing WebGL2 context
  useEffect(() => {
    vizRef.current?.setTheme(stageTheme);
  }, [stageTheme]);

  const keyText = `${NOTE_NAMES[((rootNote % 12) + 12) % 12]} ${SCALE_LABELS[scale]}`;

  return (
    <div className="relative flex h-full w-full flex-1 min-h-0 flex-col overflow-hidden bg-[#04060b]">
      {/* Full-bleed WebGL2 Audio-Reactive Concert Stage Canvas */}
      <canvas
        ref={canvasRef}
        aria-label="3D WebGL2 Audio-Reactive Concert Stage"
        className="absolute inset-0 h-full w-full block"
      />

      {/* Top Floating Dark Glass Control & HUD Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-3 pointer-events-none">
        {/* Song / BPM / Key HUD */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/60 bg-[#080c14]/78 px-3 py-2 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Stop playback (Space)' : 'Start playback (Space)'}
            className={`flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all cursor-pointer ${
              isPlaying
                ? 'border-emerald-400/75 bg-emerald-500/25 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.3)]'
                : 'border-sky-400/65 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 shadow-[0_0_14px_rgba(56,189,248,0.22)]'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>

          <span className="h-5 w-px bg-slate-700/70" />

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="max-w-[200px] truncate text-xs font-bold tracking-wide text-slate-100">
                {projectName}
              </span>
              {arrangementMode && activeSectionName && (
                <span className="flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-[1px] font-mono text-[9px] font-semibold text-emerald-200">
                  <Layers className="h-2.5 w-2.5" />
                  {activeSectionName}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-300/90 tabular-nums">
              <span className="text-sky-300 font-semibold">{Math.round(bpm)} BPM</span>
              <span className="text-slate-600">·</span>
              <span>{keyText}</span>
              <span className="text-slate-600">·</span>
              <span className={isPlaying ? 'text-emerald-300' : 'text-slate-400'}>
                {isPlaying ? 'LIVE AUDIO REACTIVE' : 'STANDBY GLOW'}
              </span>
            </div>
          </div>
        </div>

        {/* Stage Theme Selector */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-700/60 bg-[#080c14]/78 px-2.5 py-1.5 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
          <Sparkles className="h-3.5 w-3.5 text-sky-400 ml-0.5 mr-0.5" />
          <div className="flex items-center gap-1">
            {STAGE_THEMES.map((theme) => {
              const active = stageTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onStageThemeChange(theme.id)}
                  style={
                    active
                      ? {
                          borderColor: `${theme.accent}99`,
                          backgroundColor: `${theme.accent}28`,
                          color: '#ffffff',
                          boxShadow: `0 0 14px ${theme.accent}35`,
                        }
                      : undefined
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    active
                      ? ''
                      : 'border-transparent text-slate-300/80 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  {theme.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Flexible spacer letting the 3D stage breathe cleanly */}
      <div className="flex-1 pointer-events-none" />

      {/* Bottom Floating Live Chord Pad Performance Strip */}
      <div className="relative z-10 p-3 pt-0">
        <ChordPadPanel
          rootNote={rootNote}
          scale={scale}
          octave={octave}
          trackName={trackName}
          trackColor={trackColor}
          variant="stage"
          onChordDown={onChordDown}
          onChordUp={onChordUp}
          onStampChord={onStampChord}
        />
      </div>
    </div>
  );
};
