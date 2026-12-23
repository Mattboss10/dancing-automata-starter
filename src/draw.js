// The picture. Each machine contains the ones below it, like the hierarchy itself:
// neurons (finite), rings (stack), circular tape (linear-bounded), endless field (Turing).
import { DFA_TABLE } from './automata.js';

export const HIT = { K: '#ffd02e', S: '#ff8fd0', H: '#7df0ff', '.': '#ffffff' };
export const GROUNDS = ['#2433b0', '#96104f', '#0b6350', '#a33a0c', '#5b1f9c', '#0a5c80', '#5a560a', '#99182b'];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const TAU = Math.PI * 2, ease = x => 1 - (1 - x) ** 3;

export class Field {               // one pixel per grid cell, doubled in size as the tape grows
  constructor() { this.size = 128; this.c = this.#make(128); }
  #make(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
  write = (x, y, colour) => {
    while (Math.max(Math.abs(x), Math.abs(y)) >= this.size / 2 - 1) {
      const big = this.#make(this.size * 2); big.getContext('2d').drawImage(this.c, this.size / 2, this.size / 2);
      this.c = big; this.size *= 2; this.g = null;
    }
    const g = this.g ??= this.c.getContext('2d');
    g.clearRect(x + this.size / 2, y + this.size / 2, 1, 1);
    if (colour) { g.fillStyle = ['', '#fff3', '#0005', '#ffffff1a'][colour]; g.fillRect(x + this.size / 2, y + this.size / 2, 1, 1); }
  };
}

// Shared by the drawing and by find()
const ringRadius = (R, depth) => R * (0.50 + depth * 0.042);
const neuronsAt = (cx, cy, R) => DFA_TABLE.map((_, q) => { const a = -TAU / 4 + q / 5 * TAU; return [cx + Math.cos(a) * R * 0.32, cy + Math.sin(a) * R * 0.32]; });
const bend = (p, q) => { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; return [mx + (q[1] - p[1]) * 0.18, my - (q[0] - p[0]) * 0.18]; };
const along = (a, c, b, v) => { const m = 1 - v; return [0, 1].map(i => m * m * a[i] + 2 * m * v * c[i] + v * v * b[i]); };

export class Painter {
  constructor(canvas) {
    this.canvas = canvas; this.g = canvas.getContext('2d');
    this.ground = rgb(GROUNDS[0]); this.zoom = 6; this.camera = [0.5, 0.5]; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    // Dendrites that lead nowhere; fixed so that each neuron keeps its shape.
    this.twigs = DFA_TABLE.map((_, q) => Array.from({ length: 9 }, (_, i) => ({ a: (i + 0.35 * Math.sin(q * 7 + i * 5)) / 9 * TAU, l: 1.35 + 0.4 * Math.abs(Math.sin(q * 3.1 + i * 2.3)) })));
  }

  // focus: 'dfa', 'pda', 'lba' or 'tm' to bring one machine forward, or null.
  // boot runs from 0 to 1 while a song is being loaded and the instrument assembles itself.
  draw(s, now, dt, { panel = 0, bottom = 0, focus = null, boot = 1 } = {}) {
    const { g, canvas } = this, dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = rgb(GROUNDS[(s.label ?? 'A').charCodeAt(0) - 65] ?? GROUNDS[0]);
    this.ground = this.ground.map((v, i) => v + (target[i] - v) * Math.min(1, dt * 2.5));
    g.fillStyle = `rgb(${this.ground.map(Math.round)})`; g.fillRect(0, 0, w, h);

    const cx = panel + (w - panel) / 2, cy = (h - bottom) / 2, R = Math.min(w - panel, h - bottom) * 0.46;
    this.at = { cx, cy, R };
    if (boot < 1) return this.#assemble(boot, cx, cy, R);
    const layers = {
      tm: () => this.#field(s, cx, cy, R, dt), lba: () => this.#tape(s, cx, cy, R, now),
      pda: () => this.#stack(s, cx, cy, R, now), dfa: () => this.#neurons(s, cx, cy, R, now),
    };
    if (focus) this.focus = focus;
    this.veil = (this.veil ?? 0) + ((focus ? 0.8 : 0) - (this.veil ?? 0)) * Math.min(1, dt * 6);
    const front = this.veil > 0.01 ? this.focus : null;
    for (const k in layers) if (k !== front) layers[k]();
    if (front) {
      g.fillStyle = `rgba(${this.ground.map(Math.round)},${this.veil})`; g.fillRect(0, 0, w, h);
      layers[front]();
    }
  }

  // Which part of the picture is under a point? Uses the same measurements as the drawing.
  find(s, x, y) {
    const { cx, cy, R } = this.at, r = Math.hypot(x - cx, y - cy), z = this.zoom, ox = cx - this.camera[0] * z, oy = cy - this.camera[1] * z, slack = Math.max(8, R * 0.025);
    const near = (px, py) => Math.hypot(x - px, y - py), pos = neuronsAt(cx, cy, R);
    const q = pos.findIndex(p => near(...p) < R * 0.062 * 1.6);
    if (q >= 0) return { part: 'neuron', detail: q };
    if (near(ox + (s.ant.x + 0.5) * z, oy + (s.ant.y + 0.5) * z) < Math.max(12, z)) return { part: 'head' };
    if (r > R * 0.975 && r < R * 1.04) return { part: 'dots' };
    if (r > R * 0.83 && r <= R * 0.975) return { part: 'tape' };
    if (s.rings.some(ring => !ring.died && Math.abs(r - ringRadius(R, ring.depth)) < slack)) return { part: 'ring' };
    for (const [from, row] of DFA_TABLE.entries()) for (const to of new Set(Object.values(row))) {
      if (to === from) continue;
      const a = pos[from], b = pos[to], c = bend(a, b);
      for (let v = 0; v <= 1; v += 0.05) if (near(...along(a, c, b, v)) < slack) return { part: 'link' };
    }
    return { part: r < R * 0.8 && s.ant.tape.has(`${Math.floor((x - ox) / z)},${Math.floor((y - oy) / z)}`) ? 'field' : 'ground' };
  }

  // Tape cells slide in one after another, then the neurons switch on and their links are drawn.
  #assemble(boot, cx, cy, R) {
    const { g } = this, part = (from, to) => ease(Math.max(0, Math.min(1, (boot - from) / (to - from))));
    g.lineCap = 'butt';
    for (let i = 0; i < 16; i++) {
      const k = part(i / 16 * 0.6, i / 16 * 0.6 + 0.16); if (!k) continue;
      const a = -TAU / 4 + (i + 0.5) / 16 * TAU, half = TAU / 32 - 0.02;
      g.globalAlpha = k; g.beginPath(); g.arc(cx, cy, R * (0.9 + 0.35 * (1 - k)), a - half, a + half);
      g.lineWidth = R * 0.105; g.strokeStyle = k < 1 ? '#ffffffd0' : '#00000038'; g.stroke();
    }
    const pos = neuronsAt(cx, cy, R);
    g.lineCap = 'round'; g.lineWidth = Math.max(1.2, R * 0.005); g.strokeStyle = '#ffffff90';
    DFA_TABLE.forEach((row, q) => { for (const to of new Set(Object.values(row))) { const k = part(0.7, 1); if (to === q || !k) continue; const c = bend(pos[q], pos[to]); g.globalAlpha = 1; g.beginPath(); g.moveTo(...pos[q]); for (let v = 0.1; v <= k + 1e-6; v += 0.1) g.lineTo(...along(pos[q], c, pos[to], v)); g.stroke(); } });
    pos.forEach(([x, y], q) => { const k = part(0.35 + q * 0.08, 0.5 + q * 0.08); if (!k) return; g.globalAlpha = k; g.beginPath(); g.arc(x, y, R * 0.062 * (2 - k), 0, TAU); g.fillStyle = `rgb(${this.ground.map(v => Math.round(v * 0.72))})`; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); });
    g.globalAlpha = 1;
  }

  // The camera keeps the whole trail centred inside the tape, and zooms out as it grows.
  #field({ ant, field }, cx, cy, R, dt) {
    const { g } = this, [l, r, t, b] = ant.box, ease = Math.min(1, dt * 1.5);
    const room = R * 0.8;
    this.zoom += (Math.min(14, room * 2 / Math.hypot(r - l + 3, b - t + 3)) - this.zoom) * ease;
    this.camera = [(l + r + 1) / 2, (t + b + 1) / 2].map((v, i) => this.camera[i] + (v - this.camera[i]) * ease);
    const z = this.zoom, n = field.size * z, ox = cx - this.camera[0] * z, oy = cy - this.camera[1] * z;
    g.save(); g.beginPath(); g.arc(cx, cy, room, 0, TAU); g.clip();
    g.imageSmoothingEnabled = false; g.drawImage(field.c, ox - n / 2, oy - n / 2, n, n);
    g.fillStyle = '#fff'; const h = Math.max(5, z); g.fillRect(ox + (ant.x + 0.5) * z - h / 2, oy + (ant.y + 0.5) * z - h / 2, h, h);
    g.restore();
  }

  #tape({ lba, live, riffAt, sixteenth }, cx, cy, R, now) {
    const { g } = this, r = R * 0.9, thick = R * 0.105, n = 16;
    const at = i => -TAU / 4 + (i + 0.5) / n * TAU, half = TAU / n / 2 - 0.02;
    const glow = Math.max(0, 1 - (now - riffAt) / 1.2);
    g.lineCap = 'butt';
    for (let i = 0; i < n; i++) {
      const cell = lba?.tape[i];
      g.beginPath(); g.arc(cx, cy, r, at(i) - half, at(i) + half); g.lineWidth = thick;
      g.strokeStyle = '#00000038'; g.stroke();
      if (cell && cell.s !== '.') { g.globalAlpha = lba.result === true ? 1 : cell.m === 'x' ? 0.95 : 0.6; g.strokeStyle = HIT[cell.s]; g.lineWidth = thick * (cell.s === 'H' ? 0.35 : 0.8) * (1 + 0.25 * glow); g.stroke(); g.globalAlpha = 1; }
      // The bar being written now, just outside the bar being checked.
      const l = live[i];
      g.beginPath(); g.arc(cx + Math.cos(at(i)) * R * 1.005, cy + Math.sin(at(i)) * R * 1.005, l && l !== '.' ? R * 0.016 : R * 0.006, 0, TAU);
      g.fillStyle = HIT[l ?? '.']; g.globalAlpha = i === sixteenth || l ? 1 : 0.45; g.fill(); g.globalAlpha = 1;
    }
    if (lba && lba.result === null) {
      const a = at(Math.max(-0.6, Math.min(n - 0.4, lba.head)));
      g.beginPath(); g.arc(cx, cy, r, a - half, a + half); g.lineWidth = thick * 1.25; g.strokeStyle = '#ffffffb0'; g.stroke();
    }
  }

  #stack({ rings }, cx, cy, R, now) {
    const { g } = this;
    rings.forEach(ring => {
      const life = ease(Math.min(1, (now - ring.born) / 0.7)), gone = ring.died ? Math.min(1, (now - ring.died) / 0.7) : 0;
      if (gone >= 1) return;
      const r = ringRadius(R, ring.depth) * (0.6 + 0.4 * life) * (1 + 0.25 * gone);
      g.globalAlpha = life * (1 - gone);
      const a = -TAU / 8 + ring.depth * 0.22, gap = 17 / r;
      g.beginPath(); g.arc(cx, cy, r, a + gap, a - gap + TAU); g.lineWidth = Math.max(2, R * 0.012); g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.font = `600 ${Math.max(14, R * 0.055)}px "STIX Two Text", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ring.label, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.globalAlpha = 1;
    });
  }

  #neurons({ dfa, fired, pulse, level }, cx, cy, R, now) {
    const { g } = this, size = R * 0.062;
    const pos = neuronsAt(cx, cy, R);
    g.lineCap = 'round';
    DFA_TABLE.forEach((row, q) => {
      for (const to of new Set(Object.values(row))) {
        if (to === q) continue;
        const c = bend(pos[q], pos[to]);
        g.beginPath(); g.moveTo(...pos[q]); g.quadraticCurveTo(...c, ...pos[to]); g.lineWidth = Math.max(1.2, R * 0.005); g.strokeStyle = to ? '#ffffff90' : '#ffffff40'; g.stroke();
      }
    });
    const age = (now - pulse.at) / 0.22;
    if (age < 1 && pulse.from !== pulse.to) {
      const a = pos[pulse.from], b = pos[pulse.to], c = bend(a, b), t = ease(Math.max(0, age));
      g.beginPath(); g.strokeStyle = HIT[pulse.symbol]; g.lineWidth = R * 0.022;
      for (let u = Math.max(0, t - 0.35), i = 0; i <= 8; i++) { const [x, y] = along(a, c, b, u + (t - u) * i / 8); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    pos.forEach(([x, y], q) => {
      const since = now - fired[q].at, heat = Math.max(0, 1 - since / 0.5), on = dfa.state === q;
      const r = size * (1 + (this.calm.matches ? 0 : 0.28 * heat) + (on ? 0.12 : 0) + 0.06 * Math.min(1, level));
      g.strokeStyle = on ? '#fff' : '#ffffffb0';
      this.twigs[q].forEach(({ a, l }) => {
        const k = l * (1 + 0.35 * heat);
        g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
        g.quadraticCurveTo(x + Math.cos(a + 0.12) * r * 1.3, y + Math.sin(a + 0.12) * r * 1.3, x + Math.cos(a - 0.08) * r * k, y + Math.sin(a - 0.08) * r * k);
        g.lineWidth = r * 0.16; g.stroke();
      });
      g.beginPath(); g.arc(x, y, r, 0, TAU);
      g.fillStyle = on ? '#fff' : `rgb(${this.ground.map(v => Math.round(v * 0.72))})`; g.fill();
      if (heat > 0) { g.globalAlpha = heat; g.fillStyle = HIT[fired[q].symbol]; g.fill(); g.globalAlpha = 1; }
      g.lineWidth = Math.max(1.5, r * 0.1); g.strokeStyle = '#fff'; g.stroke();
      if (q === 4) { g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.strokeStyle = on || heat > 0.5 ? '#0006' : '#fff'; g.stroke(); }
      g.fillStyle = on || heat > 0.5 ? '#14143a' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `italic ${r * 0.95}px "STIX Two Text", Georgia, serif`; g.fillText('q' + '₀₁₂₃₄'[q], x, y + r * 0.02);
    });
  }
}
