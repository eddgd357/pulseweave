# Contributing to PulseWeave

Thank you for your interest in improving PulseWeave! Whether you are refining a DSP algorithm, composing a new built-in preset, tightening keyboard ergonomics, or fixing documentation, your contributions are welcome.

## Development Setup

### Prerequisites

- **Node.js** 22 or newer (CI verifies Node 22 and Node 24)
- **pnpm** 11 (or Corepack enabled)

### Install and Run

```bash
git clone https://github.com/eddgd357/pulseweave.git
cd pulseweave
pnpm install
pnpm dev
```

The development server starts on `http://127.0.0.1:5174`.

### Useful Scripts

| Command | Purpose |
| ------- | ------- |
| `pnpm dev` | Start the Vite studio development server |
| `pnpm typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `pnpm build:cli` | Compile the standalone Node CLI into `dist-cli/` |
| `pnpm test` | Run the Vitest unit and integration test suite |
| `pnpm build` | Build the production web bundle into `dist/` |
| `pnpm preview` | Preview the production `dist/` build locally |
| `pnpm cli -- help` | Run the CLI directly via `tsx` without building |

> **Important:** Run `pnpm build:cli` before `pnpm test` when testing CLI output or matching the CI pipeline.

## Architecture Boundaries

PulseWeave keeps a strict separation between pure synthesis logic, browser audio I/O, UI components, and the CLI:

- `src/core/` must remain **pure TypeScript** with zero DOM or Web Audio dependencies so it runs identically in browsers, Vitest, and Node.js.
- `src/audio/` bridges `src/core/` to browser Web Audio APIs (`AudioContext`, lookahead scheduler, analyser metering).
- `src/store/` holds Zustand state management and undo/redo history snapshots.
- `src/components/` contains React UI panels and canvas editors.
- `cli/` is a **zero-dependency** Node.js entrypoint that imports only Node built-ins (`node:fs`, `node:path`, `node:process`) and relative modules from `../src/core/...`.

## Pull Request Guidelines

1. Keep each pull request focused on a single bug fix, feature, or documentation improvement.
2. Add or update Vitest tests under `tests/` for any DSP, validation, serialization, export, or CLI change.
3. Preserve deterministic behavior in `src/core/dsp/` where practical so offline renders remain reproducible.
4. Clamp and sanitize user-facing audio parameters to prevent `NaN`, `Infinity`, or runaway filter resonance.
5. Do not introduce external runtime dependencies into `src/core/` or `cli/`.
6. Ensure every CI check passes locally before opening your pull request:

```bash
pnpm typecheck
pnpm build:cli
pnpm test
pnpm build
```

## Coding Style

- Follow strict TypeScript settings (`strict: true`, `noUnusedLocals`, `noUnusedParameters`).
- Use clear, idiomatic English for all identifiers, comments, CLI help text, and documentation.
- Avoid hardcoded usernames, emails, or machine-specific filesystem paths.
- Use relative imports (`../src/core/...`) inside `cli/` so `tsconfig.cli.json` compiles cleanly to CommonJS.

## Reporting Bugs and Requesting Features

- Check existing issues at `https://github.com/eddgd357/pulseweave/issues` before opening a new one.
- Use the Bug Report or Feature Request template so maintainers have reproducible details from the start.
- For security-sensitive findings, follow [SECURITY.md](SECURITY.md) instead of filing a public issue.

## License

By contributing to PulseWeave, you agree that your contributions will be licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE).
