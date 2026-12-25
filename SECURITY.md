# Security Policy

## Supported Versions

PulseWeave actively maintains security fixes for the following release lines:

| Version | Supported |
| ------- | --------- |
| `1.x`   | Yes       |
| `< 1.0` | No        |

## Security Model

PulseWeave is a **local-first** application and zero-dependency CLI:

- The web studio runs entirely in the browser with no backend server, accounts, telemetry, or remote audio uploads.
- Project files (`.pulseweave.json`) are plain JSON validated by `src/core/validator.ts` before loading, playback, or export.
- The standalone Node CLI (`cli/index.ts`) depends only on Node.js built-in modules (`node:fs`, `node:path`, `node:process`) and never executes dynamic code from project files.

## Potential Threat Surface

Even in a local-first audio tool, we take these classes of issues seriously:

- Crafted `.pulseweave.json` files that trigger denial of service (excessive memory allocation, infinite loops, or unbounded offline rendering lengths).
- DSP instability (`NaN` / `Infinity` propagation) producing extreme audio levels that could affect listener hearing or hardware speakers.
- Prototype pollution or unsafe property assignment during project deserialization.
- Cross-site scripting (XSS) if untrusted project metadata (track names, song titles, descriptions) is rendered without escaping.
- Path traversal or unexpected file overwrites in the CLI export commands.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report potential issues privately through GitHub Security Advisories at:

`https://github.com/eddgd357/pulseweave/security/advisories/new`

When reporting, please include:

1. Affected component (web studio, DSP core, importer/exporter, or CLI).
2. Version or commit SHA where the issue reproduces.
3. Minimal reproduction steps or sample `.pulseweave.json` input.
4. Expected versus actual behavior, and estimated impact.

## Response Targets

- **Initial acknowledgement:** within 3 business days.
- **Triage and severity assessment:** within 7 business days.
- **Fix and coordinated disclosure:** as soon as a verified patch and regression test are ready.
