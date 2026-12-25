import React from 'react';
import { Volume2, Waves, Activity, Sliders, Radio, Sparkles } from 'lucide-react';
import type {
  AdsrConfig,
  ArpConfig,
  ArpMode,
  FilterType,
  LfoTarget,
  SynthPatch,
  SynthTrack,
  Waveform,
} from '@/core/types';
import { DEFAULT_ARP_CONFIG } from '@/store/useDawStore';
import { RotaryKnob } from './RotaryKnob';

interface SynthRackProps {
  tracks: SynthTrack[];
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  onUpdatePatch: (trackId: string, patch: Partial<SynthPatch>) => void;
  onUpdateArp: (trackId: string, patch: Partial<ArpConfig>) => void;
  onAuditionNote: (trackId: string, pitch: number) => void;
}

const ARP_MODES: Array<{ id: ArpMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'upDown', label: 'UpDown' },
  { id: 'random', label: 'Random' },
];

const ARP_RATES: Array<{ steps: number; label: string }> = [
  { steps: 1, label: '1/16' },
  { steps: 2, label: '1/8' },
  { steps: 4, label: '1/4' },
];

const ARP_OCTAVES = [1, 2, 3] as const;

const WAVEFORMS: Array<{ id: Waveform; label: string; path: string }> = [
  { id: 'sine', label: 'SIN', path: 'M 2 9 Q 6 2, 10 9 T 18 9' },
  { id: 'triangle', label: 'TRI', path: 'M 2 9 L 6 3 L 14 15 L 18 9' },
  { id: 'saw', label: 'SAW', path: 'M 2 14 L 10 3 L 10 14 L 18 3 L 18 14' },
  { id: 'square', label: 'SQR', path: 'M 2 14 L 2 4 L 10 4 L 10 14 L 18 14 L 18 4' },
  { id: 'supersaw', label: 'SUP', path: 'M 2 14 L 8 4 L 8 14 L 14 3 L 14 14 L 18 6 M 4 14 L 10 6 L 16 5' },
];

const LFO_WAVES: Array<{ id: Exclude<Waveform, 'supersaw'>; label: string }> = [
  { id: 'sine', label: 'SIN' },
  { id: 'triangle', label: 'TRI' },
  { id: 'saw', label: 'SAW' },
  { id: 'square', label: 'SQR' },
];

const FILTER_TYPES: Array<{ id: FilterType; label: string }> = [
  { id: 'lowpass', label: 'LP' },
  { id: 'highpass', label: 'HP' },
  { id: 'bandpass', label: 'BP' },
  { id: 'notch', label: 'NT' },
];

const LFO_TARGETS: Array<{ id: LfoTarget; label: string }> = [
  { id: 'none', label: 'OFF' },
  { id: 'cutoff', label: 'CUTOFF' },
  { id: 'pitch', label: 'PITCH' },
  { id: 'amp', label: 'AMP' },
];

function fmtHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toFixed(2)}k` : `${Math.round(hz)}`;
}

function fmtSec(s: number): string {
  return s < 1 ? `${Math.round(s * 1000)}ms` : `${s.toFixed(2)}s`;
}

function fmtPct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function buildAdsrPath(env: AdsrConfig, width: number, height: number): { stroke: string; fill: string } {
  const padX = 8;
  const padY = 10;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const totalTime = Math.max(0.45, env.attack + env.decay + 0.55 + env.release);
  const aW = Math.max(0.06, env.attack / totalTime) * innerW;
  const dW = Math.max(0.08, env.decay / totalTime) * innerW;
  const rW = Math.max(0.08, env.release / totalTime) * innerW;
  const sW = Math.max(innerW * 0.14, innerW - aW - dW - rW);
  const scale = innerW / (aW + dW + sW + rW);

  const x0 = padX;
  const x1 = x0 + aW * scale;
  const x2 = x1 + dW * scale;
  const x3 = x2 + sW * scale;
  const x4 = padX + innerW;

  const yBot = padY + innerH;
  const yTop = padY;
  const ySus = yBot - Math.max(0, Math.min(1, env.sustain)) * innerH;

  const stroke = [
    `M ${x0.toFixed(1)} ${yBot.toFixed(1)}`,
    `Q ${(x0 + (x1 - x0) * 0.4).toFixed(1)} ${(yBot - innerH * 0.65).toFixed(1)} ${x1.toFixed(1)} ${yTop.toFixed(1)}`,
    `Q ${(x1 + (x2 - x1) * 0.3).toFixed(1)} ${ySus.toFixed(1)} ${x2.toFixed(1)} ${ySus.toFixed(1)}`,
    `L ${x3.toFixed(1)} ${ySus.toFixed(1)}`,
    `Q ${(x3 + (x4 - x3) * 0.35).toFixed(1)} ${(yBot - (yBot - ySus) * 0.18).toFixed(1)} ${x4.toFixed(1)} ${yBot.toFixed(1)}`,
  ].join(' ');

  const fill = `${stroke} L ${x4.toFixed(1)} ${yBot.toFixed(1)} L ${x0.toFixed(1)} ${yBot.toFixed(1)} Z`;
  return { stroke, fill };
}

function buildFilterCurvePath(
  filterType: FilterType,
  cutoff: number,
  resonance: number,
  width: number,
  height: number,
): { stroke: string; fill: string; cutoffX: number } {
  const minLog = Math.log10(40);
  const maxLog = Math.log10(18000);
  const fcLog = Math.log10(Math.max(40, Math.min(18000, cutoff)));
  const fcNorm = (fcLog - minLog) / (maxLog - minLog);
  const qBoost = Math.min(1.15, (resonance - 0.5) / 11);

  const pts: string[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const f = Math.pow(10, minLog + t * (maxLog - minLog));
    const ratio = f / Math.max(40, cutoff);
    const logDist = Math.log2(ratio);

    let gainDb = 0;
    if (filterType === 'lowpass') {
      const slope = logDist > 0 ? -12 * logDist * 1.45 : 0;
      const peak = qBoost * 11 * Math.exp(-(logDist * logDist) / 0.14);
      gainDb = slope + peak;
    } else if (filterType === 'highpass') {
      const slope = logDist < 0 ? 12 * logDist * 1.45 : 0;
      const peak = qBoost * 11 * Math.exp(-(logDist * logDist) / 0.14);
      gainDb = slope + peak;
    } else if (filterType === 'bandpass') {
      const spread = Math.max(0.28, 1.35 - qBoost * 0.85);
      gainDb = -16 * (logDist * logDist) / (spread * spread) + qBoost * 6 * Math.exp(-(logDist * logDist) / 0.18);
    } else {
      // notch
      const widthN = Math.max(0.16, 0.55 - qBoost * 0.3);
      gainDb = -22 * Math.exp(-(logDist * logDist) / (widthN * widthN));
    }

    const yNorm = Math.max(0.06, Math.min(0.95, 0.36 - gainDb / 36));
    const x = t * width;
    const y = yNorm * height;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  const stroke = pts.join(' ');
  const fill = `${stroke} L ${width.toFixed(1)} ${height.toFixed(1)} L 0 ${height.toFixed(1)} Z`;
  return { stroke, fill, cutoffX: fcNorm * width };
}

export const SynthRack: React.FC<SynthRackProps> = ({
  tracks,
  selectedTrackId,
  onSelectTrack,
  onUpdatePatch,
  onUpdateArp,
  onAuditionNote,
}) => {
  const track = tracks.find((t) => t.id === selectedTrackId) ?? tracks[0];
  if (!track) return null;

  const { patch } = track;
  const arp: ArpConfig = track.arp ?? DEFAULT_ARP_CONFIG;
  const arpEnabled = arp.mode !== 'off';
  const accent = track.color;

  const update = (partial: Partial<SynthPatch>) => onUpdatePatch(track.id, partial);
  const updateArp = (partial: Partial<ArpConfig>) => onUpdateArp(track.id, partial);
  const updateAmpEnv = (partial: Partial<AdsrConfig>) =>
    update({ ampEnv: { ...patch.ampEnv, ...partial } });
  const updateFilterEnv = (partial: Partial<AdsrConfig>) =>
    update({ filterEnv: { ...patch.filterEnv, ...partial } });

  const filterSvg = buildFilterCurvePath(patch.filterType, patch.filterCutoff, patch.filterResonance, 320, 96);
  const ampCurve = buildAdsrPath(patch.ampEnv, 290, 92);
  const filtCurve = buildAdsrPath(patch.filterEnv, 290, 92);

  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto p-2.5">
      {/* Track selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/85 bg-[#0e121b] px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          {tracks.map((t) => {
            const active = t.id === track.id;
            const hasArp = Boolean(t.arp && t.arp.mode !== 'off');
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTrack(t.id)}
                style={
                  active
                    ? {
                        borderColor: `${t.color}88`,
                        backgroundColor: `${t.color}1c`,
                        color: '#f8fafc',
                        boxShadow: `0 0 14px ${t.color}22`,
                      }
                    : undefined
                }
                className={`flex items-center gap-2 rounded-lg border px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? ''
                    : 'border-slate-800 bg-[#131926] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: t.color,
                    boxShadow: active ? `0 0 8px ${t.color}` : 'none',
                  }}
                />
                <span>{t.name}</span>
                {hasArp && (
                  <span className="rounded bg-sky-500/20 px-1 py-[0.5px] font-mono text-[8px] font-bold text-sky-300">
                    ARP
                  </span>
                )}
                {t.mute && <span className="text-[9px] font-mono text-rose-400">M</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onAuditionNote(track.id, track.name.toLowerCase().includes('bass') ? 45 : 60)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#151b28] px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:text-sky-300 cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" style={{ color: accent }} />
          Audition Voice
        </button>
      </div>

      {/* Compact Tactile Arpeggiator Rack Module */}
      <section
        aria-label="Arpeggiator"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/85 bg-[#0e121b] px-3.5 py-2 shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.3)]"
      >
        {/* Title & Active LED */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg border transition-colors"
            style={
              arpEnabled
                ? {
                    borderColor: `${accent}70`,
                    backgroundColor: `${accent}1e`,
                    color: accent,
                    boxShadow: `0 0 12px ${accent}2a`,
                  }
                : {
                    borderColor: 'rgba(51,65,85,0.7)',
                    backgroundColor: '#111622',
                    color: '#64748b',
                  }
            }
          >
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
                Arpeggiator
              </h3>
              <span
                className={`rounded px-1.5 py-[1px] font-mono text-[8.5px] font-bold ${
                  arpEnabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                {arpEnabled ? 'ACTIVE' : 'OFF'}
              </span>
            </div>
            <span className="font-mono text-[9px] text-slate-500">
              Algorithmic Step Engine · {track.name}
            </span>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">
            Mode
          </span>
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#080b12] p-0.5">
            {ARP_MODES.map((m) => {
              const active = arp.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateArp({ mode: m.id })}
                  style={
                    active && m.id !== 'off'
                      ? {
                          borderColor: `${accent}88`,
                          backgroundColor: `${accent}24`,
                          color: '#f8fafc',
                        }
                      : undefined
                  }
                  className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition-all cursor-pointer ${
                    active
                      ? m.id === 'off'
                        ? 'border-slate-600/80 bg-slate-800/90 text-slate-200'
                        : ''
                      : 'border-transparent text-slate-500 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rate Selector */}
        <div className={`flex items-center gap-1.5 transition-opacity ${arpEnabled ? 'opacity-100' : 'opacity-55'}`}>
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">
            Rate
          </span>
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#080b12] p-0.5">
            {ARP_RATES.map((r) => {
              const active = arp.rateSteps === r.steps;
              return (
                <button
                  key={r.steps}
                  type="button"
                  onClick={() => updateArp({ rateSteps: r.steps })}
                  className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                      : 'border-transparent text-slate-500 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Octaves Selector */}
        <div className={`flex items-center gap-1.5 transition-opacity ${arpEnabled ? 'opacity-100' : 'opacity-55'}`}>
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-slate-500">
            Octaves
          </span>
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-800 bg-[#080b12] p-0.5">
            {ARP_OCTAVES.map((oct) => {
              const active = arp.octaves === oct;
              return (
                <button
                  key={oct}
                  type="button"
                  onClick={() => updateArp({ octaves: oct })}
                  className={`w-7 rounded-md border py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-violet-400/70 bg-violet-500/20 text-violet-200'
                      : 'border-transparent text-slate-500 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  {oct}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gate Knob */}
        <div className={`flex items-center gap-2 transition-opacity ${arpEnabled ? 'opacity-100' : 'opacity-55'}`}>
          <RotaryKnob
            label="Gate"
            size={34}
            value={arp.gate}
            min={0.2}
            max={1.0}
            step={0.02}
            defaultValue={0.72}
            color={accent}
            format={fmtPct}
            onChange={(v) => updateArp({ gate: v })}
          />
        </div>
      </section>

      {/* 4-Module Hardware Rack Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 flex-1 min-h-0">
        {/* MODULE 1: Oscillators & FM */}
        <section className="flex flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Waves className="h-3.5 w-3.5" style={{ color: accent }} />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
                Oscillators &amp; FM Engine
              </h3>
            </div>
            <span className="font-mono text-[9.5px] text-slate-500">DUAL POLYBLEP</span>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
            {/* Wave selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800/80 bg-[#090c13] p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    Osc 1 Carrier
                  </span>
                  <span className="font-mono text-[9.5px]" style={{ color: accent }}>
                    {patch.osc1Wave.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {WAVEFORMS.map((w) => {
                    const active = patch.osc1Wave === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => update({ osc1Wave: w.id })}
                        style={
                          active
                            ? { borderColor: accent, backgroundColor: `${accent}20`, color: accent }
                            : undefined
                        }
                        className={`flex flex-col items-center gap-0.5 rounded border py-1 text-[8.5px] font-mono transition-colors cursor-pointer ${
                          active
                            ? ''
                            : 'border-slate-800 bg-[#121724] text-slate-500 hover:border-slate-600 hover:text-slate-300'
                        }`}
                      >
                        <svg width="20" height="16" viewBox="0 0 20 16" fill="none">
                          <path d={w.path} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{w.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-[#090c13] p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    Osc 2 Mod / Layer
                  </span>
                  <span className="font-mono text-[9.5px] text-violet-400">
                    {patch.osc2Wave.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {WAVEFORMS.map((w) => {
                    const active = patch.osc2Wave === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => update({ osc2Wave: w.id })}
                        className={`flex flex-col items-center gap-0.5 rounded border py-1 text-[8.5px] font-mono transition-colors cursor-pointer ${
                          active
                            ? 'border-violet-400/80 bg-violet-500/20 text-violet-300'
                            : 'border-slate-800 bg-[#121724] text-slate-500 hover:border-slate-600 hover:text-slate-300'
                        }`}
                      >
                        <svg width="20" height="16" viewBox="0 0 20 16" fill="none">
                          <path d={w.path} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{w.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Oscillator knobs */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 rounded-lg border border-slate-800/65 bg-[#090c13]/70 p-2.5 place-items-center">
              <RotaryKnob label="Osc Mix" value={patch.oscMix} min={0} max={1} step={0.01} defaultValue={0.5} color={accent} format={fmtPct} onChange={(v) => update({ oscMix: v })} />
              <RotaryKnob label="Detune" value={patch.osc2DetuneCents} min={-100} max={100} step={1} defaultValue={0} bipolar color="#a78bfa" unit="ct" onChange={(v) => update({ osc2DetuneCents: v })} />
              <RotaryKnob label="Semi" value={patch.osc2Semitones} min={-24} max={24} step={1} defaultValue={0} bipolar color="#a78bfa" format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => update({ osc2Semitones: v })} />
              <RotaryKnob label="FM Depth" value={patch.fmIndex} min={0} max={4} step={0.05} defaultValue={0} color="#fbbf24" format={(v) => v.toFixed(2)} onChange={(v) => update({ fmIndex: v })} />
              <RotaryKnob label="Sub Osc" value={patch.subLevel} min={0} max={1} step={0.01} defaultValue={0} color="#34d399" format={fmtPct} onChange={(v) => update({ subLevel: v })} />
              <RotaryKnob label="Noise" value={patch.noiseLevel} min={0} max={1} step={0.01} defaultValue={0} color="#94a3b8" format={fmtPct} onChange={(v) => update({ noiseLevel: v })} />
              <RotaryKnob label="PW" value={patch.pulseWidth} min={0.1} max={0.9} step={0.01} defaultValue={0.5} color={accent} format={fmtPct} onChange={(v) => update({ pulseWidth: v })} />
            </div>

            <div className="flex items-center justify-between gap-4 px-1">
              <div className="flex items-center gap-3 flex-1">
                <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400">
                  Portamento Glide
                </span>
                <input
                  type="range"
                  aria-label="Portamento Glide"
                  min={0}
                  max={0.3}
                  step={0.005}
                  value={patch.glide}
                  onChange={(e) => update({ glide: Number(e.target.value) })}
                  className="pw-slider flex-1 max-w-[180px]"
                />
                <span className="font-mono text-[10.5px] text-slate-300 w-12 text-right tabular-nums">
                  {Math.round(patch.glide * 1000)}ms
                </span>
              </div>
              <span className="text-[9.5px] font-mono text-slate-500">OSC 2 → FM → OSC 1</span>
            </div>
          </div>
        </section>

        {/* MODULE 2: Resonant Filter */}
        <section className="flex flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-3.5 w-3.5 text-amber-400" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
                State-Variable Resonant Filter
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {FILTER_TYPES.map((ft) => {
                const active = patch.filterType === ft.id;
                return (
                  <button
                    key={ft.id}
                    type="button"
                    onClick={() => update({ filterType: ft.id })}
                    className={`rounded px-2 py-0.5 font-mono text-[9.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400/20 border border-amber-400/60 text-amber-300'
                        : 'border border-slate-800 bg-[#0a0d14] text-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {ft.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
            {/* Live SVG Filter Response Curve */}
            <div className="relative rounded-lg border border-slate-800/85 bg-[#070a10] p-2 overflow-hidden">
              <svg viewBox="0 0 320 96" className="h-[104px] w-full">
                <defs>
                  <linearGradient id="filtFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {/* Reference grid */}
                {[24, 48, 72].map((y) => (
                  <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                ))}
                {[64, 128, 192, 256].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="96" stroke="rgba(148,163,184,0.08)" />
                ))}
                {/* Cutoff vertical beacon */}
                <line
                  x1={filterSvg.cutoffX}
                  y1="0"
                  x2={filterSvg.cutoffX}
                  y2="96"
                  stroke="#fbbf24"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <path d={filterSvg.fill} fill="url(#filtFill)" />
                <path d={filterSvg.stroke} fill="none" stroke="#fbbf24" strokeOpacity="0.35" strokeWidth="5" />
                <path d={filterSvg.stroke} fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div className="pointer-events-none absolute top-2 right-2.5 flex items-center gap-2 font-mono text-[9.5px] text-amber-300/90">
                <span>{fmtHz(patch.filterCutoff)} Hz</span>
                <span className="text-slate-600">·</span>
                <span>Q {patch.filterResonance.toFixed(1)}</span>
              </div>
              <div className="pointer-events-none flex justify-between px-1 font-mono text-[8px] text-slate-600">
                <span>40 Hz</span>
                <span>250 Hz</span>
                <span>1 kHz</span>
                <span>4 kHz</span>
                <span>18 kHz</span>
              </div>
            </div>

            {/* Filter Knobs */}
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-800/65 bg-[#090c13]/70 py-3 px-4 place-items-center">
              <RotaryKnob
                label="Cutoff"
                value={patch.filterCutoff}
                min={60}
                max={14000}
                step={10}
                defaultValue={2400}
                size={52}
                color="#fbbf24"
                format={(v) => `${fmtHz(v)}Hz`}
                onChange={(v) => update({ filterCutoff: v })}
              />
              <RotaryKnob
                label="Resonance"
                value={patch.filterResonance}
                min={0.5}
                max={14}
                step={0.1}
                defaultValue={1.5}
                size={52}
                color="#fb7185"
                format={(v) => v.toFixed(1)}
                onChange={(v) => update({ filterResonance: v })}
              />
              <RotaryKnob
                label="Env Amt"
                value={patch.filterEnvAmount}
                min={-4000}
                max={8000}
                step={25}
                defaultValue={1500}
                bipolar
                size={52}
                color="#38bdf8"
                format={(v) => `${v > 0 ? '+' : ''}${fmtHz(Math.abs(v)) === '0' ? '0' : (v < 0 ? '-' : '') + fmtHz(Math.abs(v))}`}
                onChange={(v) => update({ filterEnvAmount: v })}
              />
            </div>
          </div>
        </section>

        {/* MODULE 3: Amp & Filter ADSR Envelopes */}
        <section className="flex flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
                Amp &amp; Filter Envelopes (ADSR)
              </h3>
            </div>
            <div className="flex items-center gap-3 font-mono text-[9.5px]">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                AMP
              </span>
              <span className="flex items-center gap-1 text-sky-400">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                FILTER
              </span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3.5">
            {/* Dual live glowing SVG ADSR curve */}
            <div className="rounded-lg border border-slate-800/85 bg-[#070a10] p-2">
              <svg viewBox="0 0 290 92" className="h-[88px] w-full">
                <defs>
                  <linearGradient id="ampEnvFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="filtEnvFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[23, 46, 69].map((y) => (
                  <line key={y} x1="0" y1={y} x2="290" y2={y} stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                ))}
                {/* Filter env (behind) */}
                <path d={filtCurve.fill} fill="url(#filtEnvFill)" />
                <path d={filtCurve.stroke} fill="none" stroke="#38bdf8" strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="4 2" />
                {/* Amp env (foreground glow) */}
                <path d={ampCurve.fill} fill="url(#ampEnvFill)" />
                <path d={ampCurve.stroke} fill="none" stroke="#34d399" strokeOpacity="0.35" strokeWidth="5" />
                <path d={ampCurve.stroke} fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Amp ADSR */}
              <div className="rounded-lg border border-emerald-500/20 bg-[#090c13]/75 p-2">
                <div className="mb-1.5 text-center font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-400">
                  Amp Envelope
                </div>
                <div className="grid grid-cols-4 gap-1 place-items-center">
                  <RotaryKnob label="Atk" size={38} value={patch.ampEnv.attack} min={0.001} max={2} step={0.005} defaultValue={0.01} color="#34d399" format={fmtSec} onChange={(v) => updateAmpEnv({ attack: v })} />
                  <RotaryKnob label="Dec" size={38} value={patch.ampEnv.decay} min={0.01} max={2} step={0.01} defaultValue={0.2} color="#34d399" format={fmtSec} onChange={(v) => updateAmpEnv({ decay: v })} />
                  <RotaryKnob label="Sus" size={38} value={patch.ampEnv.sustain} min={0} max={1} step={0.01} defaultValue={0.7} color="#34d399" format={fmtPct} onChange={(v) => updateAmpEnv({ sustain: v })} />
                  <RotaryKnob label="Rel" size={38} value={patch.ampEnv.release} min={0.01} max={3} step={0.01} defaultValue={0.3} color="#34d399" format={fmtSec} onChange={(v) => updateAmpEnv({ release: v })} />
                </div>
              </div>

              {/* Filter ADSR */}
              <div className="rounded-lg border border-sky-500/20 bg-[#090c13]/75 p-2">
                <div className="mb-1.5 text-center font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-sky-400">
                  Filter Envelope
                </div>
                <div className="grid grid-cols-4 gap-1 place-items-center">
                  <RotaryKnob label="Atk" size={38} value={patch.filterEnv.attack} min={0.001} max={2} step={0.005} defaultValue={0.01} color="#38bdf8" format={fmtSec} onChange={(v) => updateFilterEnv({ attack: v })} />
                  <RotaryKnob label="Dec" size={38} value={patch.filterEnv.decay} min={0.01} max={2} step={0.01} defaultValue={0.25} color="#38bdf8" format={fmtSec} onChange={(v) => updateFilterEnv({ decay: v })} />
                  <RotaryKnob label="Sus" size={38} value={patch.filterEnv.sustain} min={0} max={1} step={0.01} defaultValue={0.4} color="#38bdf8" format={fmtPct} onChange={(v) => updateFilterEnv({ sustain: v })} />
                  <RotaryKnob label="Rel" size={38} value={patch.filterEnv.release} min={0.01} max={3} step={0.01} defaultValue={0.3} color="#38bdf8" format={fmtSec} onChange={(v) => updateFilterEnv({ release: v })} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MODULE 4: LFO Modulation */}
        <section className="flex flex-col rounded-xl border border-slate-800/85 bg-[#0e121b] shadow-[0_8px_24px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#111622] px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-violet-400" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-200">
                LFO Modulation Matrix
              </h3>
            </div>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                patch.lfoTarget === 'none'
                  ? 'bg-slate-800/80 text-slate-500'
                  : 'bg-violet-500/20 text-violet-300'
              }`}
            >
              {patch.lfoTarget === 'none' ? 'BYPASSED' : `→ ${patch.lfoTarget.toUpperCase()}`}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3.5 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Target selector */}
              <div className="rounded-lg border border-slate-800/80 bg-[#090c13] p-2.5">
                <span className="mb-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                  Destination Target
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {LFO_TARGETS.map((tgt) => {
                    const active = patch.lfoTarget === tgt.id;
                    return (
                      <button
                        key={tgt.id}
                        type="button"
                        onClick={() => update({ lfoTarget: tgt.id })}
                        className={`rounded border py-1.5 font-mono text-[9.5px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-violet-400/80 bg-violet-500/20 text-violet-200'
                            : 'border-slate-800 bg-[#121724] text-slate-500 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        {tgt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* LFO Wave selector */}
              <div className="rounded-lg border border-slate-800/80 bg-[#090c13] p-2.5">
                <span className="mb-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                  Modulator Shape
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {LFO_WAVES.map((w) => {
                    const active = patch.lfoWave === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => update({ lfoWave: w.id })}
                        className={`rounded border py-1.5 font-mono text-[9.5px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-rose-400/75 bg-rose-500/20 text-rose-200'
                            : 'border-slate-800 bg-[#121724] text-slate-500 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* LFO Knobs + visual waveform preview */}
            <div className="flex items-center justify-around gap-4 rounded-lg border border-slate-800/65 bg-[#090c13]/70 px-4 py-3">
              <RotaryKnob
                label="Rate"
                value={patch.lfoRate}
                min={0.1}
                max={20}
                step={0.1}
                defaultValue={2.0}
                size={54}
                color="#a78bfa"
                format={(v) => `${v.toFixed(1)}Hz`}
                onChange={(v) => update({ lfoRate: v })}
              />
              <RotaryKnob
                label="Depth"
                value={patch.lfoDepth}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.25}
                size={54}
                color="#fb7185"
                format={fmtPct}
                onChange={(v) => update({ lfoDepth: v })}
              />
              <div className="hidden sm:flex flex-col items-end gap-1 text-right">
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-slate-500">
                  Routing Preview
                </span>
                <svg width="136" height="44" viewBox="0 0 136 44" className="rounded border border-slate-800/80 bg-[#06080c]">
                  <line x1="0" y1="22" x2="136" y2="22" stroke="rgba(148,163,184,0.14)" strokeDasharray="2 2" />
                  <path
                    d={(() => {
                      const cycles = Math.max(1, Math.min(8, patch.lfoRate * 0.7));
                      const amp = Math.max(2, patch.lfoDepth * 16);
                      const pts: string[] = [];
                      for (let i = 0; i <= 68; i++) {
                        const t = i / 68;
                        const p = (t * cycles) % 1;
                        let val = 0;
                        if (patch.lfoWave === 'sine') val = Math.sin(p * Math.PI * 2);
                        else if (patch.lfoWave === 'triangle') val = p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4;
                        else if (patch.lfoWave === 'saw') val = 2 * p - 1;
                        else val = p < 0.5 ? 1 : -1;
                        pts.push(`${i === 0 ? 'M' : 'L'} ${(t * 136).toFixed(1)} ${(22 - val * amp).toFixed(1)}`);
                      }
                      return pts.join(' ');
                    })()}
                    fill="none"
                    stroke={patch.lfoTarget === 'none' ? '#475569' : '#a78bfa'}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
