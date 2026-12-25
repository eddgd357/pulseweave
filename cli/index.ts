#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { renderProjectToStereoPcm } from '../src/core/dsp/offlineRenderer';
import { exportProjectToMidi } from '../src/core/export/midiExporter';
import { encodeWav } from '../src/core/export/wavEncoder';
import { getPresetById, PRESETS } from '../src/core/presets';
import { deserializeProject, serializeProject } from '../src/core/serialization';
import {
  NOTE_NAMES,
  SCALE_LABELS,
  type SongProject,
  type ValidationDiagnostic,
} from '../src/core/types';
import { validateProject } from '../src/core/validator';

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_USAGE = 2;

const CLI_VERSION = '2.0.0';
const MIDI_PPQ = 480;

interface ArrangementSectionSummary {
  id: string;
  name: string;
  repeats: number;
  bars: number;
  activeSynthTracks: number;
  activeDrumTracks: number;
  filterScale?: number;
}

interface ArrangementSummary {
  sectionCount: number;
  totalLoops: number;
  totalBars: number;
  sections: ArrangementSectionSummary[];
}

function getArrangementSummary(project: SongProject): ArrangementSummary {
  const patternBars = Math.max(1, Math.round(project.totalSteps / 16));
  const rawSections = Array.isArray(project.arrangement) ? project.arrangement : [];
  const sections: ArrangementSectionSummary[] = rawSections.map((section) => {
    const repeats = Math.max(
      1,
      Math.min(4, Math.round(Number.isFinite(section.repeats) ? section.repeats : 1)),
    );
    return {
      id: section.id,
      name: section.name,
      repeats,
      bars: repeats * patternBars,
      activeSynthTracks: Array.isArray(section.activeSynthTrackIds)
        ? section.activeSynthTrackIds.length
        : 0,
      activeDrumTracks: Array.isArray(section.activeDrumTrackIds)
        ? section.activeDrumTrackIds.length
        : 0,
      ...(section.filterScale !== undefined ? { filterScale: section.filterScale } : {}),
    };
  });
  const totalLoops = sections.reduce((sum, s) => sum + s.repeats, 0);
  const totalBars = sections.reduce((sum, s) => sum + s.bars, 0);
  return {
    sectionCount: sections.length,
    totalLoops,
    totalBars,
    sections,
  };
}

function formatArpRate(rateSteps: number): string {
  if (rateSteps === 1) return '1/16';
  if (rateSteps === 2) return '1/8';
  if (rateSteps === 4) return '1/4';
  return `${rateSteps}st`;
}

class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

interface ParsedArgs {
  positionals: string[];
  flags: Map<string, string | boolean>;
}

function parseArgs(
  rawArgs: string[],
  valueFlags: ReadonlySet<string>,
  booleanFlags: ReadonlySet<string>,
): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();

  for (let i = 0; i < rawArgs.length; i += 1) {
    const token = rawArgs[i];
    if (token === '--') {
      positionals.push(...rawArgs.slice(i + 1));
      break;
    }

    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      const name = eqIdx >= 0 ? token.slice(0, eqIdx) : token;
      const inlineValue = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

      if (booleanFlags.has(name)) {
        if (inlineValue !== undefined) {
          throw new CliUsageError(`Flag "${name}" does not accept a value.`);
        }
        flags.set(name, true);
        continue;
      }

      if (valueFlags.has(name)) {
        const value = inlineValue !== undefined ? inlineValue : rawArgs[i + 1];
        if (inlineValue === undefined) {
          i += 1;
        }
        if (value === undefined || value.trim().length === 0) {
          throw new CliUsageError(`Flag "${name}" requires a value.`);
        }
        flags.set(name, value);
        continue;
      }

      throw new CliUsageError(`Unknown option: ${name}`);
    }

    if (token.startsWith('-') && token.length > 1) {
      throw new CliUsageError(`Unknown option: ${token}`);
    }

    positionals.push(token);
  }

  return { positionals, flags };
}

function getStringFlag(flags: Map<string, string | boolean>, name: string): string | undefined {
  const value = flags.get(name);
  return typeof value === 'string' ? value : undefined;
}

function getBoolFlag(flags: Map<string, string | boolean>, name: string): boolean {
  return flags.get(name) === true;
}

function printJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function formatHelp(): string {
  return [
    `PulseWeave CLI v${CLI_VERSION} — Headless DSP validator, inspector, WAV & MIDI renderer`,
    '',
    'Usage:',
    '  pulseweave <command> [options]',
    '',
    'Commands:',
    '  help | --help | -h',
    '      Show this help message.',
    '',
    '  --version | -v',
    '      Print the CLI version banner.',
    '',
    '  presets [--export <presetId> --out <file.pulseweave.json>] [--json]',
    '      List built-in studio songs, or export one as a .pulseweave.json project file.',
    '',
    '  validate <file.pulseweave.json> [--json]',
    '      Validate project schema, arrangement sections, parameter ranges, note bounds, and mix diagnostics.',
    '',
    '  inspect <file.pulseweave.json> [--json]',
    '      Print tempo, swing, scale, arrangement timeline, synth/drum tracks, FX rack, and diagnostics.',
    '',
    '  render-wav <file.pulseweave.json> [--out <file.wav>] [--bars <n>] [--arrange] [--rate <44100|48000>] [--bits <16|24>] [--json]',
    '      Render a project (or full multi-section arrangement with --arrange) offline to stereo RIFF/WAVE PCM.',
    '',
    '  export-midi <file.pulseweave.json> [--out <file.mid>] [--arrange] [--json]',
    '      Export a project (or full multi-section arrangement with --arrange) as multi-track SMF Type-1 MIDI (480 PPQ).',
    '',
    'Exit codes:',
    '  0  Success',
    '  1  Validation or runtime error',
    '  2  Invalid CLI command or arguments',
  ].join('\n');
}

function deriveOutputPath(inputFile: string, extension: string): string {
  const lower = inputFile.toLowerCase();
  if (lower.endsWith('.pulseweave.json')) {
    return `${inputFile.slice(0, -'.pulseweave.json'.length)}${extension}`;
  }
  if (lower.endsWith('.json')) {
    return `${inputFile.slice(0, -'.json'.length)}${extension}`;
  }
  return `${inputFile}${extension}`;
}

function writeOutputFile(targetPath: string, data: string | Uint8Array): void {
  const resolved = path.resolve(targetPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  if (typeof data === 'string') {
    fs.writeFileSync(resolved, data, 'utf8');
  } else {
    fs.writeFileSync(resolved, data);
  }
}

function readJsonFile(filePath: string): { resolved: string; raw: string; parsed: unknown } {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${filePath}`);
  }
  const raw = fs.readFileSync(resolved, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in "${filePath}": ${reason}`);
  }
  return { resolved, raw, parsed };
}

function formatScale(rootNote: number, scale: SongProject['scale']): string {
  const normalized = ((Math.round(rootNote) % 12) + 12) % 12;
  const note = NOTE_NAMES[normalized] ?? String(rootNote);
  const label = SCALE_LABELS[scale] ?? String(scale);
  return `${note} ${label}`;
}

function formatDiagnosticsLines(diagnostics: ValidationDiagnostic[]): string[] {
  return diagnostics.map((d) => {
    const prefix = d.severity === 'error' ? 'ERROR' : 'WARN ';
    const where = d.path ? ` (${d.path})` : '';
    return `  [${prefix}] ${d.message}${where}`;
  });
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) {
    return `${byteLength} bytes`;
  }
  if (byteLength < 1024 * 1024) {
    return `${byteLength} bytes (${(byteLength / 1024).toFixed(1)} KiB)`;
  }
  return `${byteLength} bytes (${(byteLength / (1024 * 1024)).toFixed(2)} MiB)`;
}

function handlePresets(args: string[]): number {
  const parsed = parseArgs(args, new Set(['--export', '--out']), new Set(['--json']));
  if (parsed.positionals.length > 0) {
    throw new CliUsageError(`Unexpected positional argument: ${parsed.positionals[0]}`);
  }

  const exportId = getStringFlag(parsed.flags, '--export');
  const outFlag = getStringFlag(parsed.flags, '--out');
  const jsonMode = getBoolFlag(parsed.flags, '--json');

  if (outFlag !== undefined && exportId === undefined) {
    throw new CliUsageError('"--out" can only be used together with "--export <presetId>".');
  }

  if (exportId !== undefined) {
    const preset = getPresetById(exportId);
    if (!preset) {
      const available = PRESETS.map((p) => p.id).join(', ');
      throw new Error(`Unknown preset "${exportId}". Available presets: ${available}`);
    }

    const outPath = outFlag ?? `${preset.id}.pulseweave.json`;
    const serialized = `${serializeProject(preset.project)}\n`;
    writeOutputFile(outPath, serialized);
    const bytes = Buffer.byteLength(serialized, 'utf8');

    if (jsonMode) {
      printJson({
        exported: true,
        id: preset.id,
        name: preset.name,
        genre: preset.genre,
        outputPath: path.resolve(outPath),
        bytes,
      });
    } else {
      process.stdout.write(
        `Exported preset "${preset.name}" (${preset.id}) -> ${path.resolve(outPath)} (${formatBytes(bytes)})\n`,
      );
    }
    return EXIT_OK;
  }

  const items = PRESETS.map((preset) => {
    const p = preset.project;
    const arrangement = getArrangementSummary(p);
    return {
      id: preset.id,
      name: preset.name,
      genre: preset.genre,
      description: preset.description,
      bpm: p.bpm,
      key: formatScale(p.rootNote, p.scale),
      bars: Math.round(p.totalSteps / 16),
      totalSteps: p.totalSteps,
      synthTracks: p.synthTracks.length,
      drumTracks: p.drumTracks.length,
      arrangementSections: arrangement.sectionCount,
      arrangedBars: arrangement.totalBars,
    };
  });

  if (jsonMode) {
    printJson({ count: items.length, presets: items });
    return EXIT_OK;
  }

  process.stdout.write(`Built-in PulseWeave presets (${items.length}):\n\n`);
  for (const item of items) {
    const arrangeInfo =
      item.arrangementSections > 0
        ? `  [${item.arrangementSections} sections / ${item.arrangedBars} arranged bars]`
        : '';
    process.stdout.write(`  ${item.id}\n`);
    process.stdout.write(
      `    ${item.name}  [${item.genre}]  ${item.bpm} BPM  ${item.key}  ${item.bars} bars${arrangeInfo}  (${item.synthTracks} synth, ${item.drumTracks} drum)\n`,
    );
    process.stdout.write(`    ${item.description}\n\n`);
  }
  return EXIT_OK;
}

function handleValidate(args: string[]): number {
  const parsed = parseArgs(args, new Set(), new Set(['--json']));
  if (parsed.positionals.length !== 1) {
    throw new CliUsageError('Usage: pulseweave validate <file.pulseweave.json> [--json]');
  }

  const filePath = parsed.positionals[0];
  const jsonMode = getBoolFlag(parsed.flags, '--json');
  const { resolved, parsed: candidate } = readJsonFile(filePath);
  const diagnostics = validateProject(candidate as SongProject);
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');
  const valid = errors.length === 0;

  if (jsonMode) {
    printJson({
      file: resolved,
      valid,
      errorCount: errors.length,
      warningCount: warnings.length,
      diagnostics,
    });
  } else if (valid) {
    process.stdout.write(
      `VALID: ${resolved} (${errors.length} errors, ${warnings.length} warnings)\n`,
    );
    if (diagnostics.length > 0) {
      process.stdout.write(`${formatDiagnosticsLines(diagnostics).join('\n')}\n`);
    }
  } else {
    process.stdout.write(
      `INVALID: ${resolved} (${errors.length} errors, ${warnings.length} warnings)\n`,
    );
    process.stdout.write(`${formatDiagnosticsLines(diagnostics).join('\n')}\n`);
  }

  return valid ? EXIT_OK : EXIT_ERROR;
}

function handleInspect(args: string[]): number {
  const parsed = parseArgs(args, new Set(), new Set(['--json']));
  if (parsed.positionals.length !== 1) {
    throw new CliUsageError('Usage: pulseweave inspect <file.pulseweave.json> [--json]');
  }

  const filePath = parsed.positionals[0];
  const jsonMode = getBoolFlag(parsed.flags, '--json');
  const { resolved, parsed: candidate } = readJsonFile(filePath);
  const diagnostics = validateProject(candidate as SongProject);
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');

  if (errors.length > 0) {
    if (jsonMode) {
      printJson({
        file: resolved,
        valid: false,
        errorCount: errors.length,
        warningCount: warnings.length,
        diagnostics,
      });
    } else {
      process.stderr.write(
        `Cannot inspect invalid project "${resolved}" (${errors.length} errors, ${warnings.length} warnings):\n`,
      );
      process.stderr.write(`${formatDiagnosticsLines(diagnostics).join('\n')}\n`);
    }
    return EXIT_ERROR;
  }

  const project = candidate as SongProject;
  const arrangement = getArrangementSummary(project);
  const synthSummary = project.synthTracks.map((t) => ({
    id: t.id,
    name: t.name,
    osc1Wave: t.patch.osc1Wave,
    osc2Wave: t.patch.osc2Wave,
    filterType: t.patch.filterType,
    filterCutoffHz: t.patch.filterCutoff,
    noteCount: t.notes.length,
    volume: t.volume,
    pan: t.pan,
    mute: t.mute,
    solo: t.solo,
    delaySend: t.delaySend,
    reverbSend: t.reverbSend,
    ...(t.arp ? { arp: t.arp } : {}),
  }));

  const drumSummary = project.drumTracks.map((t) => {
    const activeSteps = t.steps.filter((s) => s.active).length;
    return {
      id: t.id,
      name: t.name,
      activeSteps,
      stepCapacity: t.steps.length,
      tuning: t.tuning,
      decay: t.decay,
      volume: t.volume,
      pan: t.pan,
      mute: t.mute,
      solo: t.solo,
    };
  });

  const totalNotes = synthSummary.reduce((sum, t) => sum + t.noteCount, 0);
  const totalDrumHits = drumSummary.reduce((sum, t) => sum + t.activeSteps, 0);
  const keyLabel = formatScale(project.rootNote, project.scale);

  const summary = {
    file: resolved,
    valid: true,
    name: project.name,
    id: project.id,
    version: project.version,
    bpm: project.bpm,
    swing: project.swing,
    rootNote: project.rootNote,
    scale: project.scale,
    key: keyLabel,
    totalSteps: project.totalSteps,
    bars: project.totalSteps / 16,
    arrangementSections: arrangement.sectionCount,
    arrangedBars: arrangement.totalBars,
    arrangement,
    totalNotes,
    totalDrumHits,
    synthTracks: synthSummary,
    drumTracks: drumSummary,
    fx: project.fx,
    errorCount: errors.length,
    warningCount: warnings.length,
    diagnostics,
  };

  if (jsonMode) {
    printJson(summary);
    return EXIT_OK;
  }

  const arrangeHeadline =
    arrangement.sectionCount > 0
      ? `Arrange: ${arrangement.sectionCount} sections | ${arrangement.totalBars} arranged bars (${arrangement.sections.map((s) => `${s.name} x${s.repeats}`).join(' -> ')})`
      : `Arrange: 0 sections | 0 arranged bars (pattern loop only: ${project.totalSteps / 16} bars)`;

  const lines: string[] = [
    `Project: ${project.name} (${project.id})`,
    `File:    ${resolved}`,
    `Tempo:   ${project.bpm} BPM | Swing: ${(project.swing * 100).toFixed(0)}% | Key: ${keyLabel} | Length: ${project.totalSteps} steps (${project.totalSteps / 16} bars)`,
    arrangeHeadline,
    '',
    `Synth Tracks (${synthSummary.length}, ${totalNotes} total notes):`,
  ];

  for (const t of synthSummary) {
    const flags = [t.mute ? 'M' : '', t.solo ? 'S' : ''].filter(Boolean).join('');
    const flagText = flags ? ` [${flags}]` : '';
    const arpText =
      t.arp && t.arp.mode !== 'off'
        ? ` | arp ${t.arp.mode} ${formatArpRate(t.arp.rateSteps)} ${t.arp.octaves}oct`
        : '';
    lines.push(
      `  - ${t.name}${flagText}: ${t.noteCount} notes | ${t.osc1Wave}/${t.osc2Wave} | ${t.filterType} @ ${Math.round(t.filterCutoffHz)} Hz | vol ${t.volume.toFixed(2)} pan ${t.pan.toFixed(2)} | sends D:${t.delaySend.toFixed(2)} R:${t.reverbSend.toFixed(2)}${arpText}`,
    );
  }

  lines.push('');
  lines.push(`Drum Tracks (${drumSummary.length}, ${totalDrumHits} active steps):`);
  for (const d of drumSummary) {
    const flags = [d.mute ? 'M' : '', d.solo ? 'S' : ''].filter(Boolean).join('');
    const flagText = flags ? ` [${flags}]` : '';
    lines.push(
      `  - ${d.name} (${d.id})${flagText}: ${d.activeSteps}/${d.stepCapacity} steps | tune ${d.tuning.toFixed(2)}x decay ${d.decay.toFixed(2)}x | vol ${d.volume.toFixed(2)} pan ${d.pan.toFixed(2)}`,
    );
  }

  if (arrangement.sectionCount > 0) {
    lines.push('');
    lines.push(
      `Arrangement Timeline (${arrangement.sectionCount} sections, ${arrangement.totalBars} arranged bars):`,
    );
    arrangement.sections.forEach((sec, idx) => {
      const filterText =
        sec.filterScale !== undefined ? ` | filter ${sec.filterScale.toFixed(2)}x` : '';
      const synthLabel = sec.activeSynthTracks === 1 ? 'synth' : 'synths';
      const drumLabel = sec.activeDrumTracks === 1 ? 'drum' : 'drums';
      lines.push(
        `  ${idx + 1}. ${sec.name}: ${sec.repeats}x (${sec.bars} bars) | ${sec.activeSynthTracks} ${synthLabel}, ${sec.activeDrumTracks} ${drumLabel}${filterText}`,
      );
    });
  }

  const fx = project.fx;
  lines.push('');
  lines.push('FX Rack:');
  lines.push(
    `  Delay:   ${fx.delayEnabled ? `ON (${fx.delayTimeSteps}/16 steps, fb ${fx.delayFeedback.toFixed(2)}, mix ${fx.delayMix.toFixed(2)})` : 'OFF'}`,
  );
  lines.push(
    `  Reverb:  ${fx.reverbEnabled ? `ON (size ${fx.reverbSize.toFixed(2)}, damp ${fx.reverbDamping.toFixed(2)}, mix ${fx.reverbMix.toFixed(2)})` : 'OFF'}`,
  );
  lines.push(
    `  Chorus:  ${fx.chorusEnabled ? `ON (${fx.chorusRate.toFixed(2)} Hz, depth ${fx.chorusDepth.toFixed(2)}, mix ${fx.chorusMix.toFixed(2)})` : 'OFF'}`,
  );
  lines.push(`  Drive:   ${fx.driveEnabled ? `ON (amount ${fx.driveAmount.toFixed(2)})` : 'OFF'}`);
  lines.push(`  Limiter: ${fx.limiterEnabled ? 'ON' : 'OFF'} | Master Volume: ${fx.masterVolume.toFixed(2)}`);

  lines.push('');
  lines.push(`Diagnostics: ${errors.length} errors, ${warnings.length} warnings`);
  if (diagnostics.length > 0) {
    lines.push(...formatDiagnosticsLines(diagnostics));
  }

  process.stdout.write(`${lines.join('\n')}\n`);
  return EXIT_OK;
}

function handleRenderWav(args: string[]): number {
  const parsed = parseArgs(
    args,
    new Set(['--out', '--bars', '--rate', '--bits']),
    new Set(['--json', '--arrange']),
  );
  if (parsed.positionals.length !== 1) {
    throw new CliUsageError(
      'Usage: pulseweave render-wav <file.pulseweave.json> [--out <file.wav>] [--bars <n>] [--arrange] [--rate <44100|48000>] [--bits <16|24>] [--json]',
    );
  }

  const filePath = parsed.positionals[0];
  const jsonMode = getBoolFlag(parsed.flags, '--json');
  const useArrangement = getBoolFlag(parsed.flags, '--arrange');
  const outPath = getStringFlag(parsed.flags, '--out') ?? deriveOutputPath(filePath, '.wav');

  const rateRaw = getStringFlag(parsed.flags, '--rate');
  let sampleRate: 44100 | 48000 = 44100;
  if (rateRaw !== undefined) {
    if (rateRaw !== '44100' && rateRaw !== '48000') {
      throw new CliUsageError(`Invalid --rate "${rateRaw}". Expected 44100 or 48000.`);
    }
    sampleRate = rateRaw === '48000' ? 48000 : 44100;
  }

  const bitsRaw = getStringFlag(parsed.flags, '--bits');
  let bitDepth: 16 | 24 = 16;
  if (bitsRaw !== undefined) {
    if (bitsRaw !== '16' && bitsRaw !== '24') {
      throw new CliUsageError(`Invalid --bits "${bitsRaw}". Expected 16 or 24.`);
    }
    bitDepth = bitsRaw === '24' ? 24 : 16;
  }

  const barsRaw = getStringFlag(parsed.flags, '--bars');
  let bars: number | undefined;
  if (barsRaw !== undefined) {
    const parsedBars = Number(barsRaw);
    if (!Number.isInteger(parsedBars) || parsedBars < 1 || parsedBars > 64) {
      throw new CliUsageError(`Invalid --bars "${barsRaw}". Expected an integer between 1 and 64.`);
    }
    bars = parsedBars;
  }

  const { raw } = readJsonFile(filePath);
  const project = deserializeProject(raw);
  const patternBars = Math.max(1, Math.round(project.totalSteps / 16));
  const arrangement = getArrangementSummary(project);
  const arrangedActive = useArrangement && arrangement.sectionCount > 0;
  const renderedBars =
    bars !== undefined ? bars : arrangedActive ? arrangement.totalBars : patternBars;

  const renderOptions: { sampleRate: number; bars?: number; useArrangement?: boolean } = {
    sampleRate,
  };
  if (bars !== undefined) {
    renderOptions.bars = bars;
  }
  if (useArrangement) {
    renderOptions.useArrangement = true;
  }

  const rendered = renderProjectToStereoPcm(project, renderOptions);
  const wavBytes = encodeWav(rendered.left, rendered.right, rendered.sampleRate, bitDepth);
  writeOutputFile(outPath, wavBytes);

  const resolvedOut = path.resolve(outPath);
  const payload = {
    project: project.name,
    outputPath: resolvedOut,
    sampleRate: rendered.sampleRate,
    bitDepth,
    channels: 2,
    bars: renderedBars,
    useArrangement,
    arrangedSections: arrangedActive ? arrangement.sectionCount : 0,
    durationSeconds: Number(rendered.durationSeconds.toFixed(3)),
    peakLinear: Number(rendered.peakLinear.toFixed(5)),
    peakDb: Number(rendered.peakDb.toFixed(2)),
    rmsDb: Number(rendered.rmsDb.toFixed(2)),
    bytes: wavBytes.byteLength,
  };

  if (jsonMode) {
    printJson(payload);
    return EXIT_OK;
  }

  const lengthLabel = arrangedActive
    ? `Full Arrangement (${arrangement.sectionCount} sections, ${renderedBars} bars)`
    : `${renderedBars} bars`;

  process.stdout.write(
    [
      `Rendered "${project.name}" -> ${resolvedOut}`,
      `  Format:   RIFF/WAVE Stereo ${bitDepth}-bit PCM @ ${rendered.sampleRate} Hz`,
      `  Length:   ${lengthLabel} (${rendered.durationSeconds.toFixed(2)} s)`,
      `  Loudness: Peak ${rendered.peakDb.toFixed(2)} dB (${rendered.peakLinear.toFixed(4)}) | RMS ${rendered.rmsDb.toFixed(2)} dB`,
      `  Size:     ${formatBytes(wavBytes.byteLength)}`,
    ].join('\n') + '\n',
  );
  return EXIT_OK;
}

function handleExportMidi(args: string[]): number {
  const parsed = parseArgs(args, new Set(['--out']), new Set(['--json', '--arrange']));
  if (parsed.positionals.length !== 1) {
    throw new CliUsageError(
      'Usage: pulseweave export-midi <file.pulseweave.json> [--out <file.mid>] [--arrange] [--json]',
    );
  }

  const filePath = parsed.positionals[0];
  const jsonMode = getBoolFlag(parsed.flags, '--json');
  const useArrangement = getBoolFlag(parsed.flags, '--arrange');
  const outPath = getStringFlag(parsed.flags, '--out') ?? deriveOutputPath(filePath, '.mid');

  const { raw } = readJsonFile(filePath);
  const project = deserializeProject(raw);
  const patternBars = Math.max(1, Math.round(project.totalSteps / 16));
  const arrangement = getArrangementSummary(project);
  const arrangedActive = useArrangement && arrangement.sectionCount > 0;
  const exportedBars = arrangedActive ? arrangement.totalBars : patternBars;

  const midiBytes = useArrangement
    ? exportProjectToMidi(project, { useArrangement: true })
    : exportProjectToMidi(project);
  writeOutputFile(outPath, midiBytes);

  const resolvedOut = path.resolve(outPath);
  let noteCount = 0;
  let drumHits = 0;
  if (arrangedActive && project.arrangement) {
    for (const section of project.arrangement) {
      const repeats = Math.max(1, Math.min(4, Math.round(section.repeats || 1)));
      const activeSynthSet = new Set(section.activeSynthTrackIds);
      const activeDrumSet = new Set(section.activeDrumTrackIds);
      for (const t of project.synthTracks) {
        if (activeSynthSet.has(t.id)) {
          noteCount += t.notes.length * repeats;
        }
      }
      for (const d of project.drumTracks) {
        if (activeDrumSet.has(d.id)) {
          drumHits += d.steps.slice(0, project.totalSteps).filter((s) => s.active).length * repeats;
        }
      }
    }
  } else {
    noteCount = project.synthTracks.reduce((sum, t) => sum + t.notes.length, 0);
    drumHits = project.drumTracks.reduce(
      (sum, t) => sum + t.steps.filter((s) => s.active).length,
      0,
    );
  }
  const trackCount = 1 + project.synthTracks.length + 1;

  if (jsonMode) {
    printJson({
      project: project.name,
      outputPath: resolvedOut,
      format: 'SMF Type-1',
      ppq: MIDI_PPQ,
      bpm: project.bpm,
      tracks: trackCount,
      bars: exportedBars,
      useArrangement,
      arrangedSections: arrangedActive ? arrangement.sectionCount : 0,
      synthNotes: noteCount,
      drumHits,
      bytes: midiBytes.byteLength,
    });
    return EXIT_OK;
  }

  const lengthLabel = arrangedActive
    ? `Full Arrangement (${arrangement.sectionCount} sections, ${exportedBars} bars)`
    : `${exportedBars} bars`;

  process.stdout.write(
    [
      `Exported MIDI for "${project.name}" -> ${resolvedOut}`,
      `  Format: SMF Type-1 | ${MIDI_PPQ} PPQ | ${project.bpm} BPM | ${trackCount} tracks`,
      `  Length: ${lengthLabel}`,
      `  Events: ${noteCount} synth notes, ${drumHits} drum hits (GM ch. 10)`,
      `  Size:   ${formatBytes(midiBytes.byteLength)}`,
    ].join('\n') + '\n',
  );
  return EXIT_OK;
}

function main(argv: string[]): number {
  if (argv.length === 0) {
    process.stdout.write(`${formatHelp()}\n`);
    return EXIT_OK;
  }

  const [command, ...rest] = argv;
  switch (command) {
    case 'help':
    case '--help':
    case '-h':
      process.stdout.write(`${formatHelp()}\n`);
      return EXIT_OK;
    case '--version':
    case '-v':
      process.stdout.write(`PulseWeave CLI v${CLI_VERSION}\n`);
      return EXIT_OK;
    case 'presets':
      return handlePresets(rest);
    case 'validate':
      return handleValidate(rest);
    case 'inspect':
      return handleInspect(rest);
    case 'render-wav':
      return handleRenderWav(rest);
    case 'export-midi':
      return handleExportMidi(rest);
    default:
      throw new CliUsageError(`Unknown command "${command}". Run "pulseweave --help" for usage.`);
  }
}

try {
  const code = main(process.argv.slice(2));
  process.exitCode = code;
} catch (err) {
  if (err instanceof CliUsageError) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exitCode = EXIT_USAGE;
  } else {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    process.exitCode = EXIT_ERROR;
  }
}
