// Puts music under a finished voice track, softer while someone speaks. The result is again one track (WAV), so it keeps
// playing when the screen is off. Voice and music stay separate files: music can be changed without a new recording.
const RATE = 24000, UNDER = 0.018, ALONE = 0.05;            // loudness of the music (RMS) under the voice and in the pauses
function wav(x) {
  const b = new ArrayBuffer(44 + 2 * x.length), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + 2 * x.length, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, 2 * RATE, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, 2 * x.length, true);
  const s = new Int16Array(b, 44); for (let i = 0; i < x.length; i++) s[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return new Blob([b], { type: 'audio/wav' });
}
/** times at which the music goes down or up: [[time, loudness]] ; short gaps between two clips do not lift it */
export function levels(segs) {
  const out = []; let up = true;
  segs.forEach((s, i) => { const quiet = !!s.c || s.end - s.t < 1; if (quiet === up) { up = !quiet; out.push([s.t, up ? ALONE : UNDER]); } });
  return out;
}
/** track: {blob, segs, dur}; music: {file, loop, rms, start}. Returns the mixed Blob. */
export async function withMusic(track, music) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new C(1, Math.ceil(track.dur * RATE), RATE);
  const [voice, song] = await Promise.all([track.blob.arrayBuffer(), fetch('audio/listen/' + music.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })].map(async p => ctx.decodeAudioData(await p)));
  const v = ctx.createBufferSource(), m = ctx.createBufferSource(), g = ctx.createGain(), dip = ctx.createBiquadFilter(), k = x => x / music.rms;
  v.buffer = voice; v.connect(ctx.destination); const s0 = music.start ?? 0.75;                                 // the older loops carry half a second of lead-in
  m.buffer = song; m.loop = true; m.loopStart = s0; m.loopEnd = Math.min(s0 + music.loop, song.duration); m.connect(dip).connect(g).connect(ctx.destination);
  dip.type = 'peaking'; dip.frequency.value = 2000; dip.Q.value = 0.7; dip.gain.value = -6;      // room for the consonants of the voice
  g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(k(UNDER), 0.6);
  for (const [t, x] of levels(track.segs)) if (t > 0.7) g.gain.setTargetAtTime(k(x), Math.max(0.7, t - (x === UNDER ? 0.25 : 0)), x === UNDER ? 0.09 : 0.35);
  if (track.dur > 6) g.gain.setTargetAtTime(0, track.dur - 1.5, 0.4);
  v.start(0); m.start(0, s0); return wav((await ctx.startRendering()).getChannelData(0));
}
