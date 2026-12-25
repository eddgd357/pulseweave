---
name: Bug Report
description: Report a reproducible bug in the PulseWeave web studio, DSP engine, exporter, or CLI.
title: "[Bug]: "
labels: ["bug"]
---

## Summary

A clear and concise description of what went wrong.

## Area

- [ ] Web Studio UI (piano roll, sequencer, synth editor, mixer)
- [ ] Real-Time Web Audio Engine / Scheduler
- [ ] Offline DSP Renderer (`src/core/dsp/`)
- [ ] WAV / MIDI Exporter (`src/core/export/`)
- [ ] Project Validation / Serialization
- [ ] Standalone CLI (`cli/index.ts`)
- [ ] Documentation / Build / CI

## Steps to Reproduce

1. Open or run `...`
2. Configure or import `...`
3. Trigger `...`
4. Observe `...`

## Expected Behavior

Describe what you expected to happen.

## Actual Behavior

Describe what actually happened. Include error messages, CLI output, or screenshots if relevant.

## Environment

- **PulseWeave version / commit:**
- **OS:**
- **Browser & version (if web studio):**
- **Node.js & pnpm version (if CLI/dev):**
- **Audio hardware / sample rate (if audio issue):**

## Additional Context

Attach a minimal `.pulseweave.json` snippet or preset name if the bug depends on specific project data.
