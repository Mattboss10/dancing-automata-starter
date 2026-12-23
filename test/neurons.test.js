import test from 'node:test';
import assert from 'node:assert/strict';
import { BeatDFA } from '../src/automata.js';
import { NeuronNet, pairs, states } from '../src/neurons.js';

test('25 neurons agree with the finite automaton after every beat of every word up to length 8', () => {
  assert.equal(pairs.length + states.length, 25);
  let checked = 0;
  (function grow(net, state, left) {
    if (!left) return;
    for (const c of 'KSH.') {
      const n = new NeuronNet(); n.active = net.active; const { totals, pairOn, after } = n.step(c);
      const d = new BeatDFA(); d.state = state; d.step(c);
      assert.deepEqual(after, [0, 1, 2, 3, 4].map(q => +(q === d.state)));
      assert.equal(pairOn.reduce((a, b) => a + b), 1); assert.equal(Math.max(...totals), 2);
      checked++; grow(n, d.state, left - 1);
    }
  })(new NeuronNet(), 0, 8);
  assert.equal(checked, 87380);
});
