import test from 'node:test';
import assert from 'node:assert/strict';
import { Turmite, SectionPDA } from '../src/automata.js';
import { lbaChart, lbaSteps, pdaSteps, turmiteChart, antStep, antUndo } from '../src/steps.js';

test('the riff checker table explains every step on every word up to length 8', () => {
  const rows = Object.fromEntries(lbaChart.rows.map(r => [r.id, r.cells]));
  let layer = [''];
  for (let n = 0; n <= 8; n++, layer = layer.flatMap(w => [...'KS.'].map(c => w + c))) for (const w of layer) {
    const steps = lbaSteps(w), h = w.length / 2;
    for (const s of steps) assert.equal(rows[s.cell[0]][s.cell[1]]?.to, s.to, `${w}: ${s.text}`);
    assert.equal(steps.at(-1).to, Number.isInteger(h) && w.slice(0, h) === w.slice(h) ? 'accept' : 'reject');
  }
});
test('popping one ring at a time ends where the machine does', () => {
  const p = new SectionPDA(); let stack = [];
  for (const l of 'ABCDBEAFA') { p.step(l); stack = pdaSteps(stack, l).at(-1).stack; assert.deepEqual(stack, p.stack); }
});
test('the Turing machine follows its table, and undoing 5,000 steps returns to a blank grid', () => {
  const ant = new Turmite(), rows = Object.fromEntries(turmiteChart(ant.rule).rows.map(r => [r.id, r.cells]));
  for (let i = 0; i < 5000; i++) { const s = antStep(ant); assert.equal(rows[s.cell[0]][s.cell[1]].to, s.to); }
  for (let i = 0; i < 5000; i++) antUndo(ant);
  assert.deepEqual([ant.x, ant.y, ant.dir, ant.steps, ant.tape.size], [0, 0, 0, 0, 0]);
});
