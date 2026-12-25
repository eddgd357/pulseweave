import React, { useRef, useState } from 'react';
import {
  Play,
  Square,
  Undo2,
  Redo2,
  Share2,
  Download,
  HelpCircle,
  ChevronDown,
  Grid2x2,
  Layers,
} from 'lucide-react';
import type { SongPreset } from '@/core/types';

interface TopBarProps {
  presets: SongPreset[];
  activePresetId: string | null;
  projectName: string;
  bpm: number;
  swing: number;
  isPlaying: boolean;
  currentStep: number;
  totalSteps: number;
  canUndo: boolean;
  canRedo: boolean;
  arrangementMode: boolean;
  activeSectionName?: string;
  chordPadOpen: boolean;
  onLoadPreset: (id: string) => void;
  onTogglePlay: () => void;
  onBpmChange: (bpm: number) => void;
  onSwingChange: (swing: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onShare: () => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
  onToggleChordPad: () => void;
  onOpenArrange: () => void;
}

interface ScrubFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  format: (v: number) => string;
  onChange: (v: number) => void;
}

const ScrubField: React.FC<ScrubFieldProps> = ({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const dragStartRef = useRef<{ y: number; val: number } | null>(null);

  const clampVal = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      onChange(clampVal(parsed));
    }
    setEditing(false);
  };

  return (
    <div
      title={`${label}: Drag vertically to scrub, Shift fine-tune, or double-click to type`}
      onPointerDown={(e) => {
        if (editing || e.button !== 0) return;
        dragStartRef.current = { y: e.clientY, val: value };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const start = dragStartRef.current;
        if (!start) return;
        const dy = start.y - e.clientY;
        const scale = e.shiftKey ? 0.15 : 0.65;
        const next = clampVal(start.val + dy * step * scale);
        if (next !== value) onChange(next);
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        dragStartRef.current = null;
      }}
      onDoubleClick={() => {
        setDraft(String(Math.round(value)));
        setEditing(true);
      }}
      className="flex items-center gap-1.5 rounded-md border border-slate-800/90 bg-[#080b12] px-2 py-1 select-none cursor-ns-resize hover:border-slate-700"
    >
      <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {label}
      </span>
      {editing ? (
        <input
          type="text"
          aria-label={label}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              commit(draft);
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              setEditing(false);
            }
          }}
          className="w-10 rounded-sm bg-transparent text-right font-mono text-xs font-bold text-sky-300"
        />
      ) : (
        <span className="min-w-[34px] text-right font-mono text-xs font-bold text-slate-100 tabular-nums">
          {format(value)}
        </span>
      )}
    </div>
  );
};

export const TopBar: React.FC<TopBarProps> = ({
  presets,
  activePresetId,
  projectName,
  bpm,
  swing,
  isPlaying,
  currentStep,
  totalSteps,
  canUndo,
  canRedo,
  arrangementMode,
  activeSectionName,
  chordPadOpen,
  onLoadPreset,
  onTogglePlay,
  onBpmChange,
  onSwingChange,
  onUndo,
  onRedo,
  onShare,
  onOpenExport,
  onOpenShortcuts,
  onToggleChordPad,
  onOpenArrange,
}) => {
  const safeStep = ((currentStep % Math.max(16, totalSteps)) + Math.max(16, totalSteps)) % Math.max(16, totalSteps);
  const bar = Math.floor(safeStep / 16) + 1;
  const beat = Math.floor((safeStep % 16) / 4) + 1;
  const stepInBeat = (safeStep % 4) + 1;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0b0f17] px-3 shadow-[0_2px_16px_rgba(0,0,0,0.45)] z-20">
      {/* Left: Brand logo + Preset picker */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          {/* Geometric Waveform-Prism SVG Logo */}
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/35 bg-gradient-to-br from-sky-500/20 via-indigo-500/15 to-violet-500/20 shadow-[0_0_16px_rgba(56,189,248,0.2)]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="pwLogoGrad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="55%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
              <polygon
                points="12,2.5 21,7.7 21,16.3 12,21.5 3,16.3 3,7.7"
                stroke="url(#pwLogoGrad)"
                strokeWidth="1.6"
                fill="rgba(56,189,248,0.08)"
              />
              <path
                d="M5.5 12 H8 L10 7.5 L12.5 16.5 L14.8 9.5 L16.5 12 H18.5"
                stroke="url(#pwLogoGrad)"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-[0.04em] text-slate-100">
              Pulse<span className="text-sky-400">Weave</span>
            </span>
            <span className="hidden sm:inline rounded border border-sky-500/40 bg-sky-500/10 px-1.5 py-[1px] font-mono text-[8.5px] font-semibold text-sky-300">
              v2.0.0
            </span>
          </div>
        </div>

        <span className="h-5 w-px bg-slate-800 hidden sm:block" />

        {/* Song Preset selector */}
        <div className="relative flex items-center min-w-0">
          <select
            aria-label="Load song preset"
            value={activePresetId ?? '__custom__'}
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                onLoadPreset(e.target.value);
              }
            }}
            className="h-8 max-w-[185px] xl:max-w-[225px] appearance-none rounded-md border border-slate-700/80 bg-[#121724] pl-2.5 pr-7 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 focus:border-sky-400/70 cursor-pointer truncate"
          >
            {activePresetId === null && (
              <option value="__custom__">{projectName} (Custom)</option>
            )}
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.genre} ({p.project.bpm} BPM)
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        </div>

        {/* Full Song Arrangement Badge Indicator */}
        {arrangementMode && (
          <button
            type="button"
            onClick={onOpenArrange}
            title="Full Song Arrangement mode active — click to open Arrangement Timeline"
            className="hidden md:flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-emerald-400/55 bg-emerald-500/15 px-2 font-mono text-[10px] font-semibold text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.18)] transition-colors hover:bg-emerald-500/25 cursor-pointer"
          >
            <Layers className="h-3 w-3 text-emerald-300" aria-hidden="true" />
            <span>SONG</span>
            {activeSectionName && (
              <span className="max-w-[78px] truncate text-emerald-100/90">
                · {activeSectionName}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Center: Transport & LED Clock & BPM/Swing */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-pressed={isPlaying}
          title={isPlaying ? 'Stop playback (Space)' : 'Start playback (Space)'}
          className={`flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-all cursor-pointer ${
            isPlaying
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.28)]'
              : 'border-sky-400/60 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 shadow-[0_0_14px_rgba(56,189,248,0.18)]'
          }`}
        >
          {isPlaying ? (
            <>
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Play</span>
            </>
          )}
        </button>

        {/* LED Position Counter */}
        <div
          className="flex h-8 items-center gap-1.5 rounded-md border border-slate-800/90 bg-[#05070c] px-2.5 shadow-inner"
          title="Current playback position (Bar : Beat : Step)"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isPlaying ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-600'
            }`}
          />
          <span className="font-mono text-xs font-bold tracking-[0.08em] text-sky-300 tabular-nums">
            {String(bar).padStart(2, '0')}:{beat}:{stepInBeat}
          </span>
        </div>

        <ScrubField
          label="BPM"
          value={bpm}
          min={60}
          max={200}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={onBpmChange}
        />

        <ScrubField
          label="SWG"
          value={swing * 100}
          min={0}
          max={50}
          step={1}
          format={(v) => `${Math.round(v)}%`}
          onChange={(pct) => onSwingChange(Number((pct / 100).toFixed(2)))}
        />
      </div>

      {/* Right: History, Share, Export, Shortcuts */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center rounded-md border border-slate-800/90 bg-[#0a0e16] p-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="flex h-7 w-7 items-center justify-center rounded text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="flex h-7 w-7 items-center justify-center rounded text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleChordPad}
          aria-pressed={chordPadOpen}
          aria-label="Chord Pad"
          title="Toggle Diatonic Chord Pad Panel (C)"
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-all cursor-pointer ${
            chordPadOpen
              ? 'border-sky-400/70 bg-sky-500/20 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.22)]'
              : 'border-slate-700/80 bg-[#131926] text-slate-200 hover:border-sky-400/50 hover:text-sky-200'
          }`}
        >
          <Grid2x2 className={`h-3.5 w-3.5 ${chordPadOpen ? 'text-sky-300' : 'text-sky-400/80'}`} aria-hidden="true" />
          <span className="hidden lg:inline">Chord Pad</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="Share project URL"
          title="Copy shareable project URL"
          className="flex h-8 items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#131926] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/50 hover:text-violet-200 cursor-pointer"
        >
          <Share2 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
          <span className="hidden xl:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          title="Export WAV / MIDI / Project JSON (Ctrl+E)"
          className="flex h-8 items-center gap-1.5 rounded-md border border-sky-400/60 bg-gradient-to-b from-sky-500/25 to-sky-600/15 px-3 text-xs font-semibold text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.16)] transition-all hover:from-sky-500/35 hover:border-sky-300/80 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
          <span>Export</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard Shortcuts"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/80 bg-[#131926] text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
