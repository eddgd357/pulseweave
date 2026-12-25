import type { SongProject } from './types';
import { validateProject } from './validator';

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const HASH_PREFIX = 'pw=';

function utf8Encode(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
      }
    }

    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function utf8Decode(bytes: Uint8Array): string {
  let result = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      result += String.fromCharCode(b0);
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < bytes.length) {
      const b1 = bytes[i + 1];
      if ((b1 & 0xc0) !== 0x80) {
        throw new Error('Invalid UTF-8 continuation byte.');
      }
      const code = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      result += String.fromCharCode(code);
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0 && i + 2 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) {
        throw new Error('Invalid UTF-8 continuation byte.');
      }
      const code = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      result += String.fromCharCode(code);
      i += 3;
    } else if ((b0 & 0xf8) === 0xf0 && i + 3 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      const b3 = bytes[i + 3];
      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {
        throw new Error('Invalid UTF-8 continuation byte.');
      }
      let code =
        ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      code -= 0x10000;
      result += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff));
      i += 4;
    } else {
      throw new Error('Invalid UTF-8 byte sequence.');
    }
  }
  return result;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0;
    const c = hasC ? bytes[i + 2] : 0;

    const triple = (a << 16) | (b << 8) | c;
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    if (hasB) out += BASE64_ALPHABET[(triple >> 6) & 0x3f];
    if (hasC) out += BASE64_ALPHABET[triple & 0x3f];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(input: string): Uint8Array {
  const clean = input.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  const stripped = clean.replace(/=+$/, '');
  if (stripped.length % 4 === 1) {
    throw new Error('Invalid base64url length.');
  }

  const out: number[] = [];
  for (let i = 0; i < stripped.length; i += 4) {
    const c0 = BASE64_ALPHABET.indexOf(stripped[i]);
    const c1 = BASE64_ALPHABET.indexOf(stripped[i + 1]);
    const c2 = i + 2 < stripped.length ? BASE64_ALPHABET.indexOf(stripped[i + 2]) : -1;
    const c3 = i + 3 < stripped.length ? BASE64_ALPHABET.indexOf(stripped[i + 3]) : -1;

    if (c0 < 0 || c1 < 0 || (i + 2 < stripped.length && c2 < 0) || (i + 3 < stripped.length && c3 < 0)) {
      throw new Error('Invalid base64url character.');
    }

    const b2 = c2 >= 0 ? c2 : 0;
    const b3 = c3 >= 0 ? c3 : 0;
    const triple = (c0 << 18) | (c1 << 12) | (b2 << 6) | b3;

    out.push((triple >> 16) & 0xff);
    if (c2 >= 0) out.push((triple >> 8) & 0xff);
    if (c3 >= 0) out.push(triple & 0xff);
  }
  return new Uint8Array(out);
}

/**
 * Serializes a v1 or v2 SongProject (including optional track `arp` and `arrangement` timelines)
 * into pretty-printed JSON.
 */
export function serializeProject(project: SongProject): string {
  return JSON.stringify(project, null, 2);
}

/**
 * Parses and validates a JSON SongProject string (accepting v1 and v2 schemas while
 * preserving optional `arp` and `arrangement` fields).
 */
export function deserializeProject(json: string): SongProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid project JSON: ${reason}`);
  }

  const candidate = parsed as SongProject;
  const diagnostics = validateProject(candidate);
  const errors = diagnostics.filter((d) => d.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`Project validation failed: ${errors.map((e) => e.message).join(' ')}`);
  }

  return candidate;
}

/**
 * Encodes a v1 or v2 SongProject (including `arp` and `arrangement`) into a URL-safe
 * `#pw=<base64url>` hash string.
 */
export function encodeProjectToHash(project: SongProject): string {
  const compact = JSON.stringify(project);
  const encoded = bytesToBase64Url(utf8Encode(compact));
  return `#${HASH_PREFIX}${encoded}`;
}

/**
 * Decodes and validates a SongProject from a `#pw=<base64url>` URL hash, returning `null`
 * if malformed or schema-invalid.
 */
export function decodeProjectFromHash(hash: string): SongProject | null {
  if (typeof hash !== 'string' || hash.trim().length === 0) {
    return null;
  }

  const trimmed = hash.trim().replace(/^#/, '');
  const payload = trimmed.startsWith(HASH_PREFIX) ? trimmed.slice(HASH_PREFIX.length) : trimmed;
  if (payload.length === 0) {
    return null;
  }

  try {
    const json = utf8Decode(base64UrlToBytes(payload));
    return deserializeProject(json);
  } catch {
    return null;
  }
}
