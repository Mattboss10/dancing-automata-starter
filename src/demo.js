// A synthesized song in the form A B C B A, so there is always something to dance to
// and the tests have audio whose beats are known exactly.
export const DEMO_BPM = 118;
const FORM = 'AAAABBBBCCCCCCBBBBAAAA';
//             1...2...3...4...
const DRUMS = {
  A: ['K.H.K.H.K.H.K.H.'],
  B: ['K.H.S.H.K.H.S.H.'],
  C: ['K.H.S.H.K.H.S.H.', 'K.H.S.K.H.K.S.H.'],
};
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export function makeDemo(rate = 44100, bpm = DEMO_BPM) {
  const step = 60 / bpm / 4, total = Math.round(FORM.length * 16 * step * rate);
  const out = new Float32Array(total), truth = [];
  let seed = 7; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
  const add = (t, secs, fn) => {
    const at = Math.round(t * rate), n = Math.min(total - at, Math.round(secs * rate));
    for (let i = 0; i < n; i++) out[at + i] += fn(i / rate);
  };
  const kick = t => { let ph = 0; add(t, 0.32, s => { ph += (48 + 110 * Math.exp(-s * 38)) / rate; return 0.75 * Math.sin(2 * Math.PI * ph) * Math.exp(-s * 11); }); };
  const snare = t => { let last = 0; add(t, 0.2, s => { const n = noise(), hp = n - 0.6 * last; last = n; return (0.3 * hp + 0.2 * Math.sin(2 * Math.PI * 190 * s)) * Math.exp(-s * 22); }); };
  const hat = t => { let a = 0, b = 0; add(t, 0.05, s => { const n = noise(), h = n - 2 * a + b; b = a; a = n; return 0.05 * h * Math.exp(-s * 80); }); };
  const tone = (t, secs, f, gain, bright) => add(t, secs, s => {
    let v = 0; for (let h = 1; h <= bright; h++) v += Math.sin(2 * Math.PI * f * h * s) / (h * h);
    return gain * v * Math.min(1, s * 60) * Math.min(1, (secs - s) * 20);
  });
  [...FORM].forEach((sec, bar) => {
    const t0 = bar * 16 * step, chord = CHORDS[bar % 4], set = DRUMS[sec], drums = set[bar % set.length];
    [...drums].forEach((d, i) => {
      const t = t0 + i * step;
      if (d === '.') return;
      ({ K: kick, S: snare, H: hat })[d](t);
      truth.push({ symbol: d, t });
    });
    if (sec !== 'A') [0, 3, 6, 8, 11, 14].forEach(i => tone(t0 + i * step, step * 1.7, hz(chord[0] - 12), 0.16, 4));
    chord.forEach(n => tone(t0, 16 * step, hz(n), sec === 'A' ? 0.018 : 0.03, { A: 2, B: 4, C: 7 }[sec]));
    if (sec === 'C') for (let i = 0; i < 16; i += 2) tone(t0 + i * step, step * 1.8, hz(chord[(i / 2 * 3) % 4] + 24), 0.13, 5);
  });
  for (let i = 0; i < total; i++) out[i] = Math.tanh(out[i]);
  return { samples: out, rate, truth, form: FORM, barSeconds: 16 * step };
}
