import test from 'node:test';
import assert from 'node:assert/strict';
import { BeatDFA, SectionPDA, RiffLBA, Turmite } from '../src/automata.js';

function* words(alphabet, max) {
  let layer = [''];
  for (let n = 0; n <= max; n++) { yield* layer; layer = layer.flatMap(w => [...alphabet].map(c => w + c)); }
}

test('DFA agrees with its regular expression on every word up to length 8', () => {
  for (const w of words('KSH.', 8)) {
    const m = new BeatDFA(); for (const c of w) m.step(c);
    assert.equal(m.accepting, /KH*SH*KH*SH*$/.test(w), w);
  }
});

test('LBA decides ww on every word up to length 8 without leaving the tape', () => {
  for (const w of words('KS.', 8)) {
    const m = new RiffLBA(w);
    do assert.ok(m.head >= -1 && m.head <= w.length, w); while (m.step());
    const h = w.length / 2;
    assert.equal(m.result, Number.isInteger(h) && w.slice(0, h) === w.slice(h), w);
    assert.equal(m.tape.map(c => c.s).join(''), w);
  }
});

test('a repeated riff stays a repeat wherever the bar line falls', () => {
  const w = 'K.H.S.HK'.repeat(2);
  for (let i = 0; i < 16; i++) assert.equal(new RiffLBA(w.slice(i) + w.slice(0, i)).run(), true);
});

test('PDA nests A B C B A and unwinds several levels at once', () => {
  const run = s => { const p = new SectionPDA(); for (const c of s) p.step(c); return p.stack.join(''); };
  assert.equal(run('ABC'), 'ABC'); assert.equal(run('ABCB'), 'AB'); assert.equal(run('ABCBA'), 'A');
  assert.equal(run('ABCDA'), 'A'); assert.equal(run('AABBCC'), 'ABC');
});

test("turmite with rule RL reaches the known highway of Langton's ant", () => {
  const m = new Turmite('RL');
  for (let i = 0; i < 11000; i++) m.step();
  const { x, y } = m; for (let i = 0; i < 104; i++) m.step();
  assert.deepEqual([Math.abs(m.x - x), Math.abs(m.y - y)], [2, 2]);
});
