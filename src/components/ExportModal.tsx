import React, { useEffect, useRef, useState } from 'react';
import { Download, FileAudio, FileJson, FileMusic, Upload, X, CheckCircle2, AlertCircle } from 'lucide-react';
import type { RenderResult, SongProject } from '@/core/types';
import { deserializeProject } from '@/core/serialization';
import {
  downloadMidiFromProject,
  downloadProjectJson,
  downloadWavFromProject,
} from '@/export/downloadManager';

interface ExportModalProps {
  open: boolean;
  project: SongProject;
  onClose: () => void;
  onImportProject: (project: SongProject, label?: string) => void;
  onNotify: (msg: string, kind: 'info' | 'success' | 'warning' | 'error') => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  project,
  onClose,
  onImportProject,
  onNotify,
}) => {
  const [bitDepth, setBitDepth] = useState<16 | 24>(24);
  const [bars, setBars] = useState<2 | 4 | 8>(4);
  const [sampleRate, setSampleRate] = useState<44100 | 48000>(44100);
  const [rendering, setRendering] = useState(false);
  const [lastRender, setLastRender] = useState<RenderResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleRenderWav = () => {
    setRendering(true);
    setImportError(null);
    window.setTimeout(() => {
      try {
        const result = downloadWavFromProject(project, {
          bitDepth,
          bars,
          sampleRate,
        });
        setLastRender(result);
        onNotify(`Rendered ${bars}-bar ${bitDepth}-bit WAV (${result.peakDb.toFixed(1)} dB peak)`, 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'WAV render failed.';
        onNotify(msg, 'error');
      } finally {
        setRendering(false);
      }
    }, 30);
  };

  const handleExportMidi = () => {
    try {
      downloadMidiFromProject(project);
      onNotify(`Exported MIDI file for "${project.name}"`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'MIDI export failed.', 'error');
    }
  };

  const handleExportJson = () => {
    try {
      downloadProjectJson(project);
      onNotify(`Saved "${project.name}.pulseweave.json"`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Project export failed.', 'error');
    }
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const parsed = deserializeProject(text);
        onImportProject(parsed, file.name);
        onNotify(`Loaded project "${parsed.name}"`, 'success');
        onClose();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not parse project file.';
        setImportError(msg);
        onNotify('Invalid project file.', 'error');
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read the selected file.');
    };
    reader.readAsText(file);
  };

  const estSeconds = ((bars * 16 * 60) / (project.bpm * 4)).toFixed(1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export Studio"
        className="w-full max-w-xl rounded-xl border border-slate-700/75 bg-[#0d111a] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#111622] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-sky-400/35 bg-sky-500/15 text-sky-400">
              <Download className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-slate-100">Export Studio</h2>
              <p className="text-[11px] text-slate-400">
                Offline DSP bounce, Standard MIDI &amp; portable project files
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 max-h-[78vh] overflow-y-auto">
          {/* 1. Stereo WAV Offline Render */}
          <section className="rounded-lg border border-sky-500/25 bg-[#090c13] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileAudio className="h-4 w-4 text-sky-400" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-100">
                  Render Stereo WAV
                </h3>
              </div>
              <span className="font-mono text-[10px] text-slate-400">≈ {estSeconds}s</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {/* Bit depth */}
              <div className="space-y-1">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Bit Depth
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {([16, 24] as const).map((bd) => (
                    <button
                      key={bd}
                      type="button"
                      onClick={() => setBitDepth(bd)}
                      className={`rounded border py-1 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        bitDepth === bd
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#121724] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {bd}-bit
                    </button>
                  ))}
                </div>
              </div>

              {/* Bars */}
              <div className="space-y-1">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Length
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {([2, 4, 8] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBars(b)}
                      className={`rounded border py-1 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        bars === b
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#121724] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {b}b
                    </button>
                  ))}
                </div>
              </div>

              {/* Sample rate */}
              <div className="space-y-1">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Sample Rate
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {([44100, 48000] as const).map((sr) => (
                    <button
                      key={sr}
                      type="button"
                      onClick={() => setSampleRate(sr)}
                      className={`rounded border py-1 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        sampleRate === sr
                          ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#121724] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sr === 44100 ? '44.1k' : '48k'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {lastRender && (
              <div className="flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px]">
                <div className="flex items-center gap-1.5 text-emerald-300 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Bounce Complete ({lastRender.durationSeconds.toFixed(2)}s)</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[10.5px] text-emerald-200 tabular-nums">
                  <span>Peak: {lastRender.peakDb.toFixed(1)} dB</span>
                  <span>RMS: {lastRender.rmsDb.toFixed(1)} dB</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRenderWav}
              disabled={rendering}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/70 bg-gradient-to-r from-sky-500/30 via-indigo-500/25 to-violet-500/30 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(56,189,248,0.2)] transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {rendering ? 'Rendering Offline PCM...' : `Bounce & Download .wav (${bitDepth}-bit / ${sampleRate / 1000} kHz)`}
            </button>
          </section>

          {/* 2. MIDI Export */}
          <section className="flex items-center justify-between gap-4 rounded-lg border border-slate-800/90 bg-[#090c13] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
                <FileMusic className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-100">Standard MIDI (.mid)</h3>
                <p className="text-[11px] text-slate-400">
                  All synth notes, drum hits &amp; tempo map for any external DAW
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportMidi}
              className="shrink-0 rounded-lg border border-violet-400/50 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer"
            >
              Export .mid
            </button>
          </section>

          {/* 3. Project JSON Export / Import */}
          <section className="rounded-lg border border-slate-800/90 bg-[#090c13] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                  <FileJson className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">Project File (.pulseweave.json)</h3>
                  <p className="text-[11px] text-slate-400">
                    Save or restore every synth patch, note, drum step &amp; FX setting
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Save JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#151b28] py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-400/50 hover:text-sky-200 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.pulseweave.json,application/json"
                className="hidden"
                onChange={(e) => {
                  handleImportFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {importError && (
              <div className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
                <span>{importError}</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
