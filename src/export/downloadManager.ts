import { renderProjectToStereoPcm } from '@/core/dsp/offlineRenderer';
import { exportProjectToMidi } from '@/core/export/midiExporter';
import { encodeWav } from '@/core/export/wavEncoder';
import { serializeProject } from '@/core/serialization';
import type { RenderResult, SongProject } from '@/core/types';

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return cleaned.length > 0 ? cleaned : 'pulseweave-track';
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function downloadWavFromProject(
  project: SongProject,
  options?: { sampleRate?: number; bars?: number; bitDepth?: 16 | 24; useArrangement?: boolean },
): RenderResult {
  const result = renderProjectToStereoPcm(project, {
    sampleRate: options?.sampleRate,
    bars: options?.bars,
    useArrangement: options?.useArrangement,
  });
  const wavBytes = encodeWav(
    result.left,
    result.right,
    result.sampleRate,
    options?.bitDepth ?? 16,
  );
  const blob = new Blob([new Uint8Array(wavBytes)], { type: 'audio/wav' });
  downloadBlob(blob, `${sanitizeFilename(project.name)}.wav`);
  return result;
}

export function downloadMidiFromProject(
  project: SongProject,
  options?: { useArrangement?: boolean },
): void {
  const midiBytes = exportProjectToMidi(project, {
    useArrangement: options?.useArrangement,
  });
  const blob = new Blob([new Uint8Array(midiBytes)], { type: 'audio/midi' });
  downloadBlob(blob, `${sanitizeFilename(project.name)}.mid`);
}

export function downloadProjectJson(project: SongProject): void {
  const json = serializeProject(project);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${sanitizeFilename(project.name)}.pulseweave.json`);
}
