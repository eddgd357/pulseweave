import { createRng } from '../dsp/oscillators';

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i) & 0x7f);
  }
}

function sanitizeSample(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(-1, Math.min(1, value));
}

/**
 * Encodes stereo floating-point PCM into a standard RIFF/WAVE PCM byte array
 * (16-bit or 24-bit little-endian) with deterministic TPDF dithering.
 */
export function encodeWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  bitDepth: 16 | 24 = 16,
): Uint8Array {
  const safeSampleRate = Math.max(8000, Math.round(Number.isFinite(sampleRate) ? sampleRate : 44100));
  const numChannels = 2;
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = safeSampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  // fmt chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (linear PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, safeSampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const rng = createRng(0x50574156); // Deterministic seed ("PWAV")
  let offset = 44;

  if (bitDepth === 16) {
    const scale = 32767;
    const ditherAmp = 1 / scale;
    for (let i = 0; i < numFrames; i += 1) {
      const l = sanitizeSample(left[i] + (rng() - rng()) * ditherAmp);
      const r = sanitizeSample(right[i] + (rng() - rng()) * ditherAmp);
      view.setInt16(offset, Math.round(l * scale), true);
      view.setInt16(offset + 2, Math.round(r * scale), true);
      offset += 4;
    }
  } else {
    const scale = 8388607;
    const ditherAmp = 1 / scale;
    for (let i = 0; i < numFrames; i += 1) {
      const lInt = Math.round(sanitizeSample(left[i] + (rng() - rng()) * ditherAmp) * scale);
      const rInt = Math.round(sanitizeSample(right[i] + (rng() - rng()) * ditherAmp) * scale);

      view.setUint8(offset, lInt & 0xff);
      view.setUint8(offset + 1, (lInt >> 8) & 0xff);
      view.setUint8(offset + 2, (lInt >> 16) & 0xff);

      view.setUint8(offset + 3, rInt & 0xff);
      view.setUint8(offset + 4, (rInt >> 8) & 0xff);
      view.setUint8(offset + 5, (rInt >> 16) & 0xff);
      offset += 6;
    }
  }

  return new Uint8Array(buffer);
}
