// A plain beat detector to get you started. Replace it with your own: the rest of the
// kit only needs process(samples, time), the fields level, beat and bpm, and these events:
//   beat { symbol, t }        K kick, S snare, H hat, '.' rest
//   step { symbol, index }    one of 16 cells in a bar
//   bar  { symbols, label }   16 symbols and a section letter, A to H
import { fft } from './fft.js';

export const WINDOW = 2048;
const BPM = 118;                                                   // fixed: set it to your song
const LOUD = [0.15, 0.55, 1.2];                                     // bar brightness where sections B, C and D begin
const FLOOR = { K: 20, S: 0.8, H: 0.4 };                            // quietest hit that counts
const BANDS = { K: [20, 120], S: [2000, 5000], H: [9000, 14000] };  // Hz

export class Listener {
  constructor(sampleRate, emit = () => {}) {
    this.emit = emit; this.hz = sampleRate / WINDOW; this.bpm = BPM; this.beat = 60 / BPM;
    this.level = { K: 0, S: 0, H: 0 }; this.average = { K: 0, S: 0, H: 0 };
    this.last = -1; this.start = null; this.cell = '.'; this.bar = []; this.loud = 0; this.frames = 0; this.count = 0;
  }
  process(samples, t) {
    const re = samples.map((x, i) => x * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / WINDOW))), im = new Float32Array(WINDOW);
    fft(re, im);
    let hit = null, power = 0;
    for (const k of 'KHS') {
      const [a, b] = BANDS[k].map(f => Math.round(f / this.hz));
      let e = 0; for (let i = a; i <= b; i++) e += Math.hypot(re[i], im[i]);
      e /= b - a + 1; this.level[k] = Math.min(1, e / 50);
      if (e > FLOOR[k] && e > 1.5 * this.average[k]) hit = k;   // a snare outranks a hat, which outranks a kick
      this.average[k] += (e - this.average[k]) * 0.05;
      if (k !== 'K') power += e;
    }
    this.loud += power; this.frames++;
    // Wait three frames before naming a hit, so a snare isn't mistaken for the hat it starts like.
    if (hit && t - this.last > 0.15) { this.wait ??= { t, n: 0, symbol: hit }; if ('KHS'.indexOf(hit) > 'KHS'.indexOf(this.wait.symbol)) this.wait.symbol = hit; }
    if (this.wait && ++this.wait.n > 3) {
      const { symbol, t: at } = this.wait; this.wait = null; this.last = at;
      this.start ??= at; this.cell = symbol; this.emit('beat', { symbol, t: at });
    }
    if (this.start === null) return;
    while (t > this.start + (this.count + 0.6) * this.beat / 4) {
      this.count++; this.bar.push(this.cell); this.emit('step', { symbol: this.cell, index: this.bar.length - 1 }); this.cell = '.';
      if (this.bar.length < 16) continue;
      // Brighter, busier bars get later letters.
      const label = 'ABCD'[LOUD.filter(x => this.loud / this.frames > x).length];
      this.emit('bar', { symbols: this.bar.join(''), label }); this.bar = []; this.loud = this.frames = 0;
    }
  }
}
