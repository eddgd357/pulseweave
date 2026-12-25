import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CLI_ENTRY = path.resolve(__dirname, '../dist-cli/cli/index.js');

const EXPECTED_V2_PRESETS = [
  'neon-vaporwave',
  'deep-house-groove',
  'cinematic-orchestral',
  'liquid-dnb',
  'retro-funk-boogie',
  'winter-music-box',
] as const;

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI_ENTRY, ...args], {
    encoding: 'utf8',
    timeout: 45_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

describe('PulseWeave CLI (built dist-cli/cli/index.js)', () => {
  let tmpDir = '';
  let exportedPath = '';
  let exportedV2Path = '';
  let compactArrangedPath = '';
  let invalidProjectPath = '';
  let malformedJsonPath = '';

  beforeAll(() => {
    expect(fs.existsSync(CLI_ENTRY)).toBe(true);
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulseweave-cli-test-'));
    exportedPath = path.join(tmpDir, 'midnight.pulseweave.json');
    exportedV2Path = path.join(tmpDir, 'neon-vaporwave.pulseweave.json');
    compactArrangedPath = path.join(tmpDir, 'compact-arranged.pulseweave.json');
    invalidProjectPath = path.join(tmpDir, 'invalid.pulseweave.json');
    malformedJsonPath = path.join(tmpDir, 'malformed.json');

    fs.writeFileSync(
      invalidProjectPath,
      JSON.stringify({ version: 3, id: '', name: '', bpm: 999 }),
      'utf8',
    );
    fs.writeFileSync(malformedJsonPath, '{broken json', 'utf8');
  });

  afterAll(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('prints v2.0.0 help banner and supports --version / -v flags', () => {
    for (const args of [['help'], ['--help'], ['-h'], []]) {
      const res = runCli(args);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain('PulseWeave CLI v2.0.0');
      expect(res.stdout).toContain('render-wav');
      expect(res.stdout).toContain('export-midi');
      expect(res.stdout).toContain('--arrange');
    }

    for (const versionFlag of ['--version', '-v']) {
      const res = runCli([versionFlag]);
      expect(res.status).toBe(0);
      expect(res.stdout.trim()).toBe('PulseWeave CLI v2.0.0');
    }
  });

  it('lists all 12 presets as JSON including v2.0 songs and arrangement metadata', () => {
    const res = runCli(['presets', '--json']);
    expect(res.status).toBe(0);

    const payload = JSON.parse(res.stdout) as {
      count: number;
      presets: Array<{
        id: string;
        name: string;
        genre: string;
        bpm: number;
        totalSteps: number;
        arrangementSections: number;
        arrangedBars: number;
      }>;
    };
    expect(payload.count).toBe(12);
    expect(payload.presets).toHaveLength(12);

    const ids = payload.presets.map((p) => p.id);
    expect(ids).toContain('midnight-synthwave');
    for (const v2Id of EXPECTED_V2_PRESETS) {
      expect(ids).toContain(v2Id);
    }

    for (const preset of payload.presets) {
      expect(preset.arrangementSections).toBe(5);
      expect(preset.arrangedBars).toBeGreaterThan(0);
    }
  });

  it('exports v1 and v2 presets to disk and rejects unknown preset IDs', () => {
    const res = runCli(['presets', '--export', 'midnight-synthwave', '--out', exportedPath, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(exportedPath)).toBe(true);

    const payload = JSON.parse(res.stdout) as { exported: boolean; id: string; bytes: number };
    expect(payload.exported).toBe(true);
    expect(payload.id).toBe('midnight-synthwave');
    expect(payload.bytes).toBeGreaterThan(100);

    const saved = JSON.parse(fs.readFileSync(exportedPath, 'utf8')) as {
      version: number;
      id: string;
    };
    expect(saved.version).toBe(1);
    expect(saved.id).toBe('midnight-synthwave');

    // Also export a v2.0 preset (with arp + 5-section arrangement)
    const resV2 = runCli([
      'presets',
      '--export',
      'neon-vaporwave',
      '--out',
      exportedV2Path,
      '--json',
    ]);
    expect(resV2.status).toBe(0);
    expect(fs.existsSync(exportedV2Path)).toBe(true);
    const savedV2 = JSON.parse(fs.readFileSync(exportedV2Path, 'utf8')) as {
      version: number;
      id: string;
      bpm: number;
      totalSteps: number;
      arrangement: Array<{ id: string; name: string; repeats: number }>;
    };
    expect(savedV2.version).toBe(2);
    expect(savedV2.id).toBe('neon-vaporwave');
    expect(savedV2.arrangement).toHaveLength(5);

    // Prepare a compact 3-section arranged project (16-step pattern, 4 arranged bars) for fast WAV --arrange CLI test
    const compact = JSON.parse(fs.readFileSync(exportedV2Path, 'utf8')) as Record<string, unknown>;
    compact.bpm = 160;
    compact.totalSteps = 16;
    const origArr = savedV2.arrangement;
    compact.arrangement = [
      { ...origArr[0], repeats: 1 },
      { ...origArr[2], repeats: 2 },
      { ...origArr[4], repeats: 1 },
    ];
    fs.writeFileSync(compactArrangedPath, JSON.stringify(compact, null, 2), 'utf8');

    const bad = runCli(['presets', '--export', 'nonexistent-preset']);
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('Unknown preset');
  });

  it('validates projects: exit 0 on valid v1/v2, exit 1 on invalid, malformed, or missing files', () => {
    for (const validFile of [exportedPath, exportedV2Path]) {
      const ok = runCli(['validate', validFile, '--json']);
      expect(ok.status).toBe(0);
      const okPayload = JSON.parse(ok.stdout) as {
        valid: boolean;
        errorCount: number;
        warningCount: number;
      };
      expect(okPayload.valid).toBe(true);
      expect(okPayload.errorCount).toBe(0);
      expect(okPayload.warningCount).toBe(0);
    }

    const invalid = runCli(['validate', invalidProjectPath, '--json']);
    expect(invalid.status).toBe(1);
    const invalidPayload = JSON.parse(invalid.stdout) as { valid: boolean; errorCount: number };
    expect(invalidPayload.valid).toBe(false);
    expect(invalidPayload.errorCount).toBeGreaterThan(0);

    const malformed = runCli(['validate', malformedJsonPath]);
    expect(malformed.status).toBe(1);
    expect(malformed.stderr).toContain('Invalid JSON');

    const missing = runCli(['validate', path.join(tmpDir, 'missing.pulseweave.json')]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('File not found');
  });

  it('inspects valid v1/v2 projects as JSON (including arrangement summary) and rejects invalid projects', () => {
    const ok = runCli(['inspect', exportedV2Path, '--json']);
    expect(ok.status).toBe(0);

    const summary = JSON.parse(ok.stdout) as {
      valid: boolean;
      id: string;
      version: number;
      bpm: number;
      arrangementSections: number;
      arrangedBars: number;
      totalNotes: number;
      totalDrumHits: number;
      synthTracks: unknown[];
      drumTracks: unknown[];
      errorCount: number;
      warningCount: number;
    };
    expect(summary.valid).toBe(true);
    expect(summary.id).toBe('neon-vaporwave');
    expect(summary.version).toBe(2);
    expect(summary.arrangementSections).toBe(5);
    expect(summary.arrangedBars).toBe(14);
    expect(summary.synthTracks).toHaveLength(4);
    expect(summary.drumTracks).toHaveLength(4);
    expect(summary.totalNotes).toBeGreaterThan(0);
    expect(summary.totalDrumHits).toBeGreaterThan(0);
    expect(summary.errorCount).toBe(0);
    expect(summary.warningCount).toBe(0);

    const bad = runCli(['inspect', invalidProjectPath, '--json']);
    expect(bad.status).toBe(1);
  });

  it('renders 1 bar 44.1 kHz 16-bit WAV with valid RIFF/WAVE header', () => {
    const outWav = path.join(tmpDir, 'render.wav');
    const res = runCli([
      'render-wav',
      exportedPath,
      '--out',
      outWav,
      '--bars',
      '1',
      '--rate',
      '44100',
      '--bits',
      '16',
      '--json',
    ]);
    expect(res.status).toBe(0);
    expect(fs.existsSync(outWav)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      sampleRate: number;
      bitDepth: number;
      channels: number;
      bars: number;
      useArrangement: boolean;
      arrangedSections: number;
      bytes: number;
      peakDb: number;
      rmsDb: number;
    };
    expect(payload.sampleRate).toBe(44100);
    expect(payload.bitDepth).toBe(16);
    expect(payload.channels).toBe(2);
    expect(payload.bars).toBe(1);
    expect(payload.useArrangement).toBe(false);
    expect(payload.arrangedSections).toBe(0);
    expect(payload.peakDb).toBeLessThanOrEqual(0);
    expect(payload.rmsDb).toBeGreaterThan(-30);

    const bytes = fs.readFileSync(outWav);
    expect(bytes.byteLength).toBe(payload.bytes);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(bytes.subarray(12, 16).toString('ascii')).toBe('fmt ');
    expect(bytes.subarray(36, 40).toString('ascii')).toBe('data');
  });

  it('renders multi-section arrangement WAV with --arrange flag', () => {
    const singleWav = path.join(tmpDir, 'compact-single.wav');
    const arrangedWav = path.join(tmpDir, 'compact-arranged.wav');

    const singleRes = runCli([
      'render-wav',
      compactArrangedPath,
      '--out',
      singleWav,
      '--rate',
      '44100',
      '--bits',
      '16',
      '--json',
    ]);
    expect(singleRes.status).toBe(0);

    const arrangeRes = runCli([
      'render-wav',
      compactArrangedPath,
      '--out',
      arrangedWav,
      '--arrange',
      '--rate',
      '44100',
      '--bits',
      '16',
      '--json',
    ]);
    expect(arrangeRes.status).toBe(0);
    expect(fs.existsSync(arrangedWav)).toBe(true);

    const singlePayload = JSON.parse(singleRes.stdout) as {
      bars: number;
      durationSeconds: number;
      bytes: number;
      useArrangement: boolean;
      arrangedSections: number;
    };
    const arrangePayload = JSON.parse(arrangeRes.stdout) as {
      sampleRate: number;
      bitDepth: number;
      channels: number;
      bars: number;
      useArrangement: boolean;
      arrangedSections: number;
      durationSeconds: number;
      peakDb: number;
      rmsDb: number;
      bytes: number;
    };

    expect(singlePayload.bars).toBe(1);
    expect(singlePayload.useArrangement).toBe(false);
    expect(arrangePayload.sampleRate).toBe(44100);
    expect(arrangePayload.bitDepth).toBe(16);
    expect(arrangePayload.channels).toBe(2);
    expect(arrangePayload.useArrangement).toBe(true);
    expect(arrangePayload.arrangedSections).toBe(3);
    expect(arrangePayload.bars).toBe(4);
    expect(arrangePayload.durationSeconds).toBeGreaterThan(singlePayload.durationSeconds * 2);
    expect(arrangePayload.bytes).toBeGreaterThan(singlePayload.bytes * 2);
    expect(arrangePayload.peakDb).toBeLessThanOrEqual(0);
    expect(arrangePayload.rmsDb).toBeGreaterThan(-30);

    const bytes = fs.readFileSync(arrangedWav);
    expect(bytes.byteLength).toBe(arrangePayload.bytes);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(bytes.subarray(12, 16).toString('ascii')).toBe('fmt ');
    expect(bytes.subarray(36, 40).toString('ascii')).toBe('data');
  }, 15_000);

  it('exports SMF Type-1 MIDI with valid MThd header (single-loop and --arrange)', () => {
    const outMid = path.join(tmpDir, 'export.mid');
    const res = runCli(['export-midi', exportedV2Path, '--out', outMid, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(outMid)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      format: string;
      ppq: number;
      tracks: number;
      bars: number;
      useArrangement: boolean;
      arrangedSections: number;
      synthNotes: number;
      drumHits: number;
      bytes: number;
    };
    expect(payload.format).toBe('SMF Type-1');
    expect(payload.ppq).toBe(480);
    expect(payload.tracks).toBe(6);
    expect(payload.bars).toBe(2);
    expect(payload.useArrangement).toBe(false);
    expect(payload.arrangedSections).toBe(0);
    expect(payload.synthNotes).toBeGreaterThan(0);
    expect(payload.drumHits).toBeGreaterThan(0);

    const bytes = fs.readFileSync(outMid);
    expect(bytes.byteLength).toBe(payload.bytes);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('MThd');
    expect(bytes.readUInt16BE(8)).toBe(1); // Type 1
    expect(bytes.readUInt16BE(10)).toBe(6); // 6 tracks
    expect(bytes.readUInt16BE(12)).toBe(480); // PPQ

    // Arranged MIDI export (--arrange)
    const arrangedMid = path.join(tmpDir, 'export-arranged.mid');
    const arrangeRes = runCli([
      'export-midi',
      exportedV2Path,
      '--out',
      arrangedMid,
      '--arrange',
      '--json',
    ]);
    expect(arrangeRes.status).toBe(0);
    expect(fs.existsSync(arrangedMid)).toBe(true);

    const arrangePayload = JSON.parse(arrangeRes.stdout) as {
      format: string;
      ppq: number;
      tracks: number;
      bars: number;
      useArrangement: boolean;
      arrangedSections: number;
      synthNotes: number;
      drumHits: number;
      bytes: number;
    };
    expect(arrangePayload.format).toBe('SMF Type-1');
    expect(arrangePayload.ppq).toBe(480);
    expect(arrangePayload.tracks).toBe(6);
    expect(arrangePayload.bars).toBe(14);
    expect(arrangePayload.useArrangement).toBe(true);
    expect(arrangePayload.arrangedSections).toBe(5);
    expect(arrangePayload.synthNotes).toBeGreaterThan(payload.synthNotes);
    expect(arrangePayload.drumHits).toBeGreaterThan(payload.drumHits);
    expect(arrangePayload.bytes).toBeGreaterThan(payload.bytes);

    const arrangedBytes = fs.readFileSync(arrangedMid);
    expect(arrangedBytes.byteLength).toBe(arrangePayload.bytes);
    expect(arrangedBytes.subarray(0, 4).toString('ascii')).toBe('MThd');
    expect(arrangedBytes.readUInt16BE(8)).toBe(1);
    expect(arrangedBytes.readUInt16BE(10)).toBe(6);
    expect(arrangedBytes.readUInt16BE(12)).toBe(480);

    // Verify FF 06 section marker meta event ("Intro") is present in Track 0
    const markerIntro = Buffer.from([0xff, 0x06, 0x05, ...Buffer.from('Intro', 'ascii')]);
    expect(arrangedBytes.includes(markerIntro)).toBe(true);
  });

  it('returns exit code 2 on invalid arguments and unknown commands', () => {
    const badBits = runCli(['render-wav', exportedPath, '--bits', '32']);
    expect(badBits.status).toBe(2);

    const badRate = runCli(['render-wav', exportedPath, '--rate', '22050']);
    expect(badRate.status).toBe(2);

    const badBars = runCli(['render-wav', exportedPath, '--bars', '0']);
    expect(badBars.status).toBe(2);

    const unknownCmd = runCli(['not-a-command']);
    expect(unknownCmd.status).toBe(2);

    const unknownFlag = runCli(['presets', '--bogus']);
    expect(unknownFlag.status).toBe(2);

    const missingPositional = runCli(['validate']);
    expect(missingPositional.status).toBe(2);
  });
});
