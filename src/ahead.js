// Listens through a whole song before it is heard, much faster than it plays. The result is a
// map of the song: every beat, step and bar with its time. That is what lets the slider jump.
import { Listener, WINDOW } from './listener.js';

const LOOKS = 60;                       // looks per second, as in live listening
export function* listenAhead(samples, rate, seconds = 5) {
  let events = [], look = 0;
  const l = new Listener(rate, (type, e) => events.push({ type, at: type === 'beat' ? e.t : look / LOOKS, beat: l.beat, bpm: l.bpm, ...e }));
  const buf = new Float32Array(WINDOW), total = Math.floor(samples.length / rate * LOOKS);
  let levels = [];
  for (look = 1; look <= total; look++) {
    const end = Math.round(look / LOOKS * rate), start = Math.max(0, end - WINDOW);
    buf.fill(0); buf.set(samples.subarray(start, end), WINDOW - (end - start));
    l.process(buf, look / LOOKS);
    levels.push(l.level.K);
    if (look % (LOOKS * seconds) === 0 || look === total) {
      yield { events: events.sort((a, b) => a.at - b.at), levels, upto: look === total ? samples.length / rate : look / LOOKS, done: look === total };
      events = []; levels = [];
    }
  }
}

// Fills in map as it goes. In a worker if possible, otherwise in small slices between frames.
export class SongMap {
  constructor({ samples, rate }) {
    this.events = []; this.levels = []; this.upto = 0; this.length = samples.length / rate;
    const add = part => { if (this.closed) return; this.events.push(...part.events); this.levels.push(...part.levels); this.upto = part.upto; if (part.done) this.worker?.terminate(); };
    const here = () => { const it = listenAhead(samples, rate, 1); const go = () => { if (this.closed) return; const { value, done } = it.next(); if (!done) { add(value); setTimeout(go, 8); } }; go(); };
    try {
      this.worker = new Worker(new URL('./ahead-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = e => add(e.data);
      this.worker.onerror = () => { this.worker.terminate(); if (!this.upto) here(); };
      const copy = samples.slice(); this.worker.postMessage({ samples: copy, rate }, [copy.buffer]);
    } catch { here(); }
  }
  close() { this.closed = true; this.worker?.terminate(); }
}
