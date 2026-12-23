// Hears kicks, snares and hats, and works out the tempo and sections as the song plays.
// The rest of the kit only needs process(samples, time), the fields level, beat and bpm,
// and these events, so you can swap in a detector of your own:
//   beat { symbol, t }        K kick, S snare, H hat, '.' rest
//   step { symbol, index }    one of 16 cells in a bar
//   bar  { symbols, label }   16 symbols and a section letter, A to H
import { fft } from './fft.js';

export const WINDOW = 2048;
const BANDS = { K: [30, 130], S: [1500, 5000], H: [8000, 14000] };   // Hz
const FLOOR = { K: 0.10, S: 0.10, H: 0.05 };                         // smallest rise that counts as a hit
const SHARE = { K: 0.6, S: 0.45, H: 0.25 };                          // and how tall next to the last second's tallest
const HOP = 0.012;                                                   // seconds between looks, at least
const SLOWEST = 70, FASTEST = 170;                                   // BPM
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

export class Listener {
  constructor(sampleRate, emit = () => {}) {
    this.emit = emit;
    this.bins = Object.fromEntries(Object.entries(BANDS).map(([k, r]) => [k, r.map(f => Math.round(f * WINDOW / sampleRate))]));
    this.hann = Float32Array.from({ length: WINDOW }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / WINDOW));
    this.level = { K: 0, S: 0, H: 0 };
    this.rises = { K: [], S: [], H: [] };     // about the last second of rises in each band
    this.lastHit = { K: -1, S: -1, H: -1 };
    this.before = null; this.lastLook = -1; this.loudest = 0.003;
    this.pending = null; this.hits = []; this.resting = true;
    this.beat = 0.5; this.bpm = null; this.nextTempo = 0;
    this.gridAt = null; this.cell = '.'; this.bar = [];
    this.bright = 0; this.looks = 0; this.shades = []; this.shade = null;
  }

  process(samples, t) {
    const dt = t - this.lastLook;
    if (dt < HOP) return;
    this.lastLook = t;

    // Spectrum, scaled by recent loudness so that quiet and loud songs look alike.
    let power = 0;
    const re = new Float32Array(WINDOW), im = new Float32Array(WINDOW);
    for (let i = 0; i < WINDOW; i++) { power += samples[i] ** 2; re[i] = samples[i] * this.hann[i]; }
    this.loudest = Math.max(0.003, Math.sqrt(power / WINDOW), this.loudest * (1 - Math.min(1, dt / 15)));
    fft(re, im);
    const now = {}, scale = 4 / WINDOW / this.loudest;
    for (const k in BANDS) {
      const [a, b] = this.bins[k], squash = k === 'K' ? 6 : 150;
      now[k] = Array.from({ length: b - a + 1 }, (_, i) => Math.log1p(squash * scale * Math.hypot(re[a + i], im[a + i])));
      this.level[k] = mean(now[k]);
    }

    // A hit is a rise that stands out from the last second in its own band.
    if (this.before) for (const k in BANDS) {
      const list = this.rises[k];
      list.push(mean(now[k].map((v, i) => Math.max(0, v - this.before[k][i]))));
      if (list.length > 120) list.shift();
      if (list.length < 3) continue;
      const [x, y, z] = list.slice(-3), usual = mean(list), spread = Math.sqrt(mean(list.map(v => (v - usual) ** 2)));
      if (y > x && y >= z && y > FLOOR[k] && y > SHARE[k] * Math.max(...list) && y > usual + 1.3 * spread && t - this.lastHit[k] > 0.11) {
        this.lastHit[k] = t;
        this.pending ??= { t: t - dt, found: '' };
        this.pending.found += k;
      }
    }
    this.before = now;

    // Drums struck together arrive a moment apart: wait, then name the one that matters most.
    if (this.pending && t - this.pending.t > 0.045) {
      const { t: at, found } = this.pending; this.pending = null;
      this.#hit(found.includes('S') ? 'S' : found.includes('K') ? 'K' : 'H', at);
    }
    if (!this.resting && t - this.hits.at(-1).t > 1.2) { this.resting = true; this.emit('beat', { symbol: '.', t }); }
    if (t > this.nextTempo) { this.nextTempo = t + 0.5; this.#tempo(t); }
    this.bright += this.level.S + this.level.H; this.looks++;
    this.#grid(t);
  }

  #hit(symbol, t) {
    this.resting = false;
    this.hits.push({ symbol, t }); this.hits = this.hits.filter(h => t - h.t < 8);
    this.emit('beat', { symbol, t });
    if ('.HKS'.indexOf(symbol) > '.HKS'.indexOf(this.cell)) this.cell = symbol;
    if (this.gridAt === null) { this.gridAt = t; return; }
    const step = this.beat / 4, off = (t - this.gridAt) / step;
    this.gridAt += (off - Math.round(off)) * step * 0.2;               // lean the grid towards the player
  }

  // Try every tempo. The best one explains the most gaps between hits as whole beats.
  #tempo(t) {
    if (this.hits.length < 6) return;
    const gaps = [], weight = { K: 1, S: 1, H: 0.4 };
    for (const [i, a] of this.hits.entries()) for (const b of this.hits.slice(i + 1)) {
      if (b.t - a.t < 2.6) gaps.push([b.t - a.t, weight[a.symbol] * weight[b.symbol] * (a.symbol === b.symbol ? 1 : 0.5)]);
    }
    let best = 0, beat = this.beat;
    for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 0.5) {
      const p = 60 / bpm; let score = 0;
      for (const [gap, w] of gaps) {
        const n = Math.round(gap / p);
        if (n >= 1 && n <= 4) score += w * Math.exp(-(((gap - n * p) / 0.018) ** 2)) / Math.sqrt(n);
      }
      score *= Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.6) ** 2);      // most songs sit near 118
      if (Math.abs(p - this.beat) / this.beat < 0.03) score *= 1.15;    // don't flip-flop
      if (score > best) { best = score; beat = p; }
    }
    this.beat = Math.abs(beat - this.beat) / this.beat < 0.03 ? this.beat * 0.8 + beat * 0.2 : beat;
    this.bpm = 60 / this.beat;
  }

  #grid(t) {
    if (this.gridAt === null) return;
    const step = this.beat / 4;
    if (t - this.gridAt > 2) this.gridAt = t - step;
    while (t > this.gridAt + step / 2 + 0.065) {
      this.gridAt += step;
      this.bar.push(this.cell); this.emit('step', { symbol: this.cell, index: this.bar.length - 1 }); this.cell = '.';
      if (this.bar.length < 16) continue;
      const symbols = this.bar.join(''); this.bar = [];
      const bright = Math.log2(0.02 + this.bright / this.looks); this.bright = this.looks = 0;
      if (/[KSH]/.test(symbols)) this.emit('bar', { symbols, label: this.#section(bright) });
    }
  }

  // Bars of about the same brightness share a letter, given out in order of appearance.
  #section(bright) {
    if (this.shade === null || Math.abs(bright - this.shades[this.shade]) > 0.45) {
      let i = this.shades.findIndex(s => Math.abs(bright - s) <= 0.3);
      if (i < 0 && this.shades.length < 8) i = this.shades.push(bright) - 1;
      if (i >= 0) this.shade = i;
    }
    return 'ABCDEFGH'[this.shade];
  }
}
