// The finite automaton rebuilt from McCulloch-Pitts neurons (1943).
// A neuron adds up its weighted inputs and fires (1) if the total reaches its threshold.
// Nothing here looks at DFA_TABLE while it runs. The table only sets the wiring, once.
import { DFA_TABLE } from './automata.js';

export const SOUNDS = ['K', 'S', 'H', '.'];
const STATES = DFA_TABLE.map((_, q) => q);

// Layer 1: one neuron per pair of state and sound. Inputs are the 5 state neurons, then the 4 sounds.
export const pairs = STATES.flatMap(q => SOUNDS.map(s => ({
  q, s, weights: [...STATES.map(x => +(x === q)), ...SOUNDS.map(x => +(x === s))], threshold: 2,
})));
// Layer 2: one neuron per state. Inputs are the 20 pair neurons.
export const states = STATES.map(q => ({ q, weights: pairs.map(p => +(DFA_TABLE[p.q][p.s] === q)), threshold: 1 }));

export const total = (neuron, inputs) => neuron.weights.reduce((sum, w, i) => sum + w * inputs[i], 0);
export const fires = (neuron, inputs) => +(total(neuron, inputs) >= neuron.threshold);

export class NeuronNet {
  constructor() { this.active = STATES.map(q => +(q === 0)); }       // q0 starts on
  step(symbol) {
    const before = this.active, sound = SOUNDS.map(s => +(s === symbol)), inputs = [...before, ...sound];
    const totals = pairs.map(p => total(p, inputs)), pairOn = pairs.map(p => fires(p, inputs));
    this.active = states.map(n => fires(n, pairOn));                 // fed back in on the next beat: this is the memory
    return { symbol, before, sound, totals, pairOn, after: this.active };
  }
}
