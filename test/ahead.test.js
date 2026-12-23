import test from 'node:test';
import assert from 'node:assert/strict';
import { listenAhead } from '../src/ahead.js';
import { makeDemo } from '../src/demo.js';

test('listening ahead covers the whole song, in order, with sound levels for every moment', () => {
  const demo = makeDemo(), events = [], levels = []; let upto = 0, parts = 0;
  for (const p of listenAhead(demo.samples, demo.rate)) { events.push(...p.events); levels.push(...p.levels); assert.ok(p.upto > upto); upto = p.upto; parts++; }
  const seconds = demo.samples.length / demo.rate;
  assert.ok(parts > 5); assert.equal(upto, seconds); assert.ok(Math.abs(levels.length - seconds * 60) <= 1);
  const bars = events.filter(e => e.type === 'bar'); assert.ok(bars.length >= 20 && bars.every(b => b.at > 0 && b.at <= seconds));
  for (let i = 1; i < events.length; i++) assert.ok(events[i].at >= events[i - 1].at - 0.1);
});
