// Joins sound clips and silence into one MP3 without decoding. All clips have the same format (tools/listen.py: mono, 24 kHz,
// 48 kbit/s constant), so one frame is 144 bytes and lasts 24 ms. One ordinary track is what keeps playing when the screen is off.
export const FRAME = 144, SEC = 0.024;
const EMPTY = new Uint8Array(FRAME); EMPTY.set([0xff, 0xf3, 0x64, 0xc4]);
export function silence(s) { const n = Math.max(1, Math.round(s / SEC)), out = new Uint8Array(n * FRAME); for (let i = 0; i < n; i++) out.set(EMPTY, i * FRAME); return out; }
/** bytes before the sound: some programs and storage services put an ID3 tag in front of an MP3 */
export const tagSize = b => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0);
export const toBlob = parts => new Blob(parts, { type: 'audio/mpeg' });
