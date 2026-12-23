import test from 'node:test';
import assert from 'node:assert/strict';
import { Listener, WINDOW } from '../src/listener.js';
import { makeDemo } from '../src/demo.js';

function listen(samples, rate, fps = 60) {
  const beats = [], l = new Listener(rate, (type, e) => { if (type === 'beat' && e.symbol !== '.') beats.push(e); });
  for (let f = 1; f / fps * rate < samples.length; f++) {
    const end = Math.round(f / fps * rate), start = Math.max(0, end - WINDOW), buf = new Float32Array(WINDOW);
    buf.set(samples.subarray(start, end), WINDOW - (end - start));
    l.process(buf, f / fps);
  }
  return { beats, bpm: l.bpm };
}

for (const [bpm, gain] of [[92, 1], [118, 1], [140, 1], [118, 0.2]]) {
  test(`finds the tempo and drums at ${bpm} BPM, volume ${gain}`, () => {
    const demo = makeDemo(44100, bpm), { beats, bpm: heard } = listen(demo.samples.map(x => x * gain), 44100);
    const right = demo.truth.filter(d => beats.some(b => b.symbol === d.symbol && Math.abs(b.t - d.t) < 0.07)).length;
    assert.ok(Math.abs(heard - bpm) < 2, `heard ${heard}`);
    assert.ok(right / demo.truth.length > 0.9, `${right} of ${demo.truth.length}`);
    assert.ok(right / beats.length > 0.9, `${beats.length} beats heard`);
  });
}
test('silence has no beats', () => assert.equal(listen(new Float32Array(44100 * 3), 44100).beats.length, 0));
