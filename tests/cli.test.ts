import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CLI_ENTRY = path.resolve(__dirname, '../dist-cli/cli/index.js');

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI_ENTRY, ...args], {
    encoding: 'utf8',
    timeout: 30_000,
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
  let invalidProjectPath = '';
  let malformedJsonPath = '';

  beforeAll(() => {
    expect(fs.existsSync(CLI_ENTRY)).toBe(true);
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulseweave-cli-test-'));
    exportedPath = path.join(tmpDir, 'midnight.pulseweave.json');
    invalidProjectPath = path.join(tmpDir, 'invalid.pulseweave.json');
    malformedJsonPath = path.join(tmpDir, 'malformed.json');

    fs.writeFileSync(
      invalidProjectPath,
      JSON.stringify({ version: 2, id: '', name: '', bpm: 999 }),
      'utf8',
    );
    fs.writeFileSync(malformedJsonPath, '{broken json', 'utf8');
  });

  afterAll(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('prints help text for help, --help, -h, and no arguments', () => {
    for (const args of [['help'], ['--help'], ['-h'], []]) {
      const res = runCli(args);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain('PulseWeave CLI');
      expect(res.stdout).toContain('render-wav');
      expect(res.stdout).toContain('export-midi');
    }
  });

  it('lists all 6 presets as JSON with expected metadata', () => {
    const res = runCli(['presets', '--json']);
    expect(res.status).toBe(0);

    const payload = JSON.parse(res.stdout) as {
      count: number;
      presets: Array<{ id: string; name: string; genre: string; bpm: number; totalSteps: number }>;
    };
    expect(payload.count).toBe(6);
    expect(payload.presets).toHaveLength(6);
    expect(payload.presets.some((p) => p.id === 'midnight-synthwave')).toBe(true);
  });

  it('exports a preset to disk and rejects unknown preset IDs', () => {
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

    const bad = runCli(['presets', '--export', 'nonexistent-preset']);
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('Unknown preset');
  });

  it('validates projects: exit 0 on valid, exit 1 on invalid, malformed, or missing files', () => {
    const ok = runCli(['validate', exportedPath, '--json']);
    expect(ok.status).toBe(0);
    const okPayload = JSON.parse(ok.stdout) as {
      valid: boolean;
      errorCount: number;
      warningCount: number;
    };
    expect(okPayload.valid).toBe(true);
    expect(okPayload.errorCount).toBe(0);
    expect(okPayload.warningCount).toBe(0);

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

  it('inspects valid project as JSON and rejects invalid projects', () => {
    const ok = runCli(['inspect', exportedPath, '--json']);
    expect(ok.status).toBe(0);

    const summary = JSON.parse(ok.stdout) as {
      valid: boolean;
      id: string;
      bpm: number;
      totalNotes: number;
      totalDrumHits: number;
      synthTracks: unknown[];
      drumTracks: unknown[];
      errorCount: number;
      warningCount: number;
    };
    expect(summary.valid).toBe(true);
    expect(summary.id).toBe('midnight-synthwave');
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
      bytes: number;
      peakDb: number;
      rmsDb: number;
    };
    expect(payload.sampleRate).toBe(44100);
    expect(payload.bitDepth).toBe(16);
    expect(payload.channels).toBe(2);
    expect(payload.bars).toBe(1);
    expect(payload.peakDb).toBeLessThanOrEqual(0);
    expect(payload.rmsDb).toBeGreaterThan(-30);

    const bytes = fs.readFileSync(outWav);
    expect(bytes.byteLength).toBe(payload.bytes);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(bytes.subarray(12, 16).toString('ascii')).toBe('fmt ');
    expect(bytes.subarray(36, 40).toString('ascii')).toBe('data');
  });

  it('exports SMF Type-1 MIDI with valid MThd header', () => {
    const outMid = path.join(tmpDir, 'export.mid');
    const res = runCli(['export-midi', exportedPath, '--out', outMid, '--json']);
    expect(res.status).toBe(0);
    expect(fs.existsSync(outMid)).toBe(true);

    const payload = JSON.parse(res.stdout) as {
      format: string;
      ppq: number;
      tracks: number;
      synthNotes: number;
      drumHits: number;
      bytes: number;
    };
    expect(payload.format).toBe('SMF Type-1');
    expect(payload.ppq).toBe(480);
    expect(payload.tracks).toBe(6);
    expect(payload.synthNotes).toBeGreaterThan(0);
    expect(payload.drumHits).toBeGreaterThan(0);

    const bytes = fs.readFileSync(outMid);
    expect(bytes.byteLength).toBe(payload.bytes);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('MThd');
    expect(bytes.readUInt16BE(8)).toBe(1); // Type 1
    expect(bytes.readUInt16BE(10)).toBe(6); // 6 tracks
    expect(bytes.readUInt16BE(12)).toBe(480); // PPQ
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
