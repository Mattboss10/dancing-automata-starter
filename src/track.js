// The track bar: waveform, sections, time and slider.
import { GROUNDS } from './draw.js';

const $ = id => document.getElementById(id);
export const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const spoken = s => `${Math.floor(s / 60)} minutes ${Math.floor(s % 60)} seconds`;

export class TrackBar {
  constructor({ seek, toggle }) {
    this.box = $('track'); this.canvas = $('trackWave'); this.g = this.canvas.getContext('2d'); this.range = $('trackSeek');
    this.range.oninput = () => { this.dragging = +this.range.value; };
    this.range.onchange = () => { this.dragging = null; seek(+this.range.value); };
    this.range.onpointermove = e => { const b = this.canvas.getBoundingClientRect(); this.hover = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); };
    this.range.onpointerleave = () => { this.hover = null; };
    $('trackPlay').onclick = toggle;
  }
  // The tallest sample in each of 600 slices
  open({ samples, rate }) {
    const n = 600, size = samples.length / n; let top = 0.01;
    this.peaks = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = Math.floor(i * size), end = Math.floor((i + 1) * size); j < end; j += 4) m = Math.max(m, Math.abs(samples[j])); top = Math.max(top, m); return m; }).map(v => v / top);
    this.length = samples.length / rate; this.range.max = this.length; this.range.step = 0.1; this.dragging = this.hover = null;
  }
  draw({ map, position, playing, visible }) {
    if (this.box.hidden === visible) this.box.hidden = !visible;
    if (!visible || !this.peaks) return;
    const { g, canvas } = this, dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const at = this.dragging ?? position, x = t => t / this.length * w, strip = 15, wave = h - strip - 4;
    const bars = Math.max(60, Math.floor(w / 4));
    for (let i = 0; i < bars; i++) {
      const p = this.peaks[Math.floor(i / bars * this.peaks.length)], t = (i + 0.5) / bars * this.length, tall = Math.max(2, p * wave);
      g.fillStyle = t <= at ? '#fff' : t <= map.upto ? '#ffffff80' : '#ffffff2b';
      g.fillRect(i / bars * w, (wave - tall) / 2, Math.max(1, w / bars - 1.5), tall);
    }
    // One block per section, in the colour the page turns when it plays
    let start = 0, label = null;
    const block = to => { if (!label) return; const a = x(start), b = x(to); g.fillStyle = GROUNDS[label.charCodeAt(0) - 65]; g.fillRect(a, h - strip, b - a, strip); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(a + 0.5, h - strip + 0.5, Math.max(1, b - a - 1), strip - 1); if (b - a > 14) { g.fillStyle = '#fff'; g.font = '600 11px "Instrument Sans",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, (a + b) / 2, h - strip / 2 + 0.5); } };
    for (const e of map.events) if (e.type === 'bar' && e.label !== label) { const from = label ? e.at : 0; block(from); start = from; label = e.label; }
    block(map.upto);
    g.fillStyle = '#ffd02e'; g.fillRect(x(at) - 1.5, 0, 3, h);
    const tip = this.dragging ?? (this.hover === null ? null : this.hover * this.length);
    if (tip !== null) { g.font = '600 13px "Instrument Sans",system-ui,sans-serif'; const text = clockText(tip), tw = g.measureText(text).width + 12, tx = Math.max(0, Math.min(w - tw, x(tip) - tw / 2)); g.fillStyle = '#14143a'; g.fillRect(tx, 0, tw, 20); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, tx + 6, 10.5); }
    if (this.dragging === null) this.range.value = position;
    const time = `${clockText(at)} / ${clockText(this.length)}`;
    if ($('trackTime').textContent !== time) { $('trackTime').textContent = time; this.range.setAttribute('aria-valuetext', `${spoken(at)} of ${spoken(this.length)}`); }
    const name = playing ? 'Pause' : 'Play'; if ($('trackPlay').textContent !== name) $('trackPlay').textContent = name;
  }
}
