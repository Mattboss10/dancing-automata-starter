// The machines as diagrams, tables and lists of single steps, for the Advanced view.
// No drawing here. A step is { from, to, cell: [row, column], text, ...whatever changed }.
import { DFA_TABLE, RiffLBA } from './automata.js';

const SOUND = { K: 'kick', S: 'snare', H: 'hat', '.': 'rest' };
const Q = '₀₁₂₃₄';

/* ---- Finite automaton: straight from its own table ---- */
export const dfaChart = {
  box: '0 -50 640 550', side: true,
  nodes: DFA_TABLE.map((_, q) => {
    const a = -Math.PI / 2 + q / 5 * 2 * Math.PI;
    return { id: String(q), label: 'q' + Q[q], x: 320 + 185 * Math.cos(a), y: 245 + 165 * Math.sin(a), start: q === 0, accept: q === 4 };
  }),
  columns: Object.entries(SOUND).map(([id, label]) => ({ id, label })),
  rows: DFA_TABLE.map((row, q) => ({ id: String(q), label: 'q' + Q[q], cells: Object.fromEntries(Object.entries(row).map(([k, to]) => [k, { text: 'q' + Q[to], to: String(to), edge: SOUND[k] }])) })),
};
export const dfaStep = ({ from, to, symbol }) => ({
  from: String(from), to: String(to), cell: [String(from), symbol], symbol,
  text: `In q${Q[from]}, hears a ${SOUND[symbol]}, ${from === to ? 'stays there' : `goes to q${Q[to]}`}.${to === 4 ? ' Accepts: backbeat locked in.' : ''}`,
});

/* ---- Pushdown automaton: one bar can take several steps, because it pops one ring at a time ---- */
export const pdaChart = {
  box: '0 90 640 260', side: true,
  nodes: [{ id: 'read', label: 'read', x: 170, y: 260, start: true, loop: -Math.PI / 2 }, { id: 'pop', label: 'pop', x: 470, y: 260, loop: -Math.PI / 2 }],
  columns: [{ id: 'new', label: 'new section' }, { id: 'top', label: 'same as the top' }, { id: 'below', label: 'open, but lower down' }],
  rows: [
    { id: 'read', label: 'read', cells: { new: { text: 'push it, stay in read', to: 'read', edge: 'new: push' }, top: { text: 'keep it, stay in read', to: 'read', edge: 'same: keep' }, below: { text: 'pop one, go to pop', to: 'pop', edge: 'lower: pop' } } },
    { id: 'pop', label: 'pop', cells: { top: { text: 'keep it, go to read', to: 'read', edge: 'same: keep' }, below: { text: 'pop one, stay in pop', to: 'pop', edge: 'lower: pop' } } },
  ],
};
export function pdaSteps(stack, label) {           // the stack before, and the section just heard
  const steps = []; let state = 'read', now = [...stack];
  while (true) {
    const top = now.at(-1), seen = label === top ? 'top' : now.includes(label) ? 'below' : 'new', from = state;
    if (seen === 'new') now = [...now, label]; else if (seen === 'below') now = now.slice(0, -1);
    state = seen === 'below' ? 'pop' : 'read';
    steps.push({ from, to: state, cell: [from, seen], stack: now, label, text: seen === 'new' ? `Hears section ${label}, which is new. Pushes it.` : seen === 'top' ? `Section ${label} is on top. Keeps it.` : `Hears section ${label}, but ${top} is on top. Pops ${top}.` });
    if (state === 'read') return steps;
  }
}

/* ---- Linear-bounded automaton: the table is found by watching the real machine, so it can't disagree ---- */
const LBA_NAMES = {
  markLeft: ['mark left', 130, 70], toRight: ['go right', 330, 70], markRight: ['mark right', 540, 70], toLeft: ['go left', 330, 175],
  toLeftEnd: ['rewind', 130, 270, Math.PI], pick: ['pick up', 130, 420], carry: ['carry', 340, 420], backOverDone: ['return', 500, 300], backToDone: ['return to a', 320, 300],
  accept: ['accept', 490, 190], reject: ['reject', 610, 420],
};
const SEEN = { end: 'end', blank: 'unmarked', a: 'a', b: 'b', same: 'b, same', other: 'b, different', x: 'x' };
function watch(m) {                                 // take one step and describe it
  const cell = m.tape[m.head], from = m.state, head = m.head, mark = cell?.m, carry = m.carry;
  const seen = !cell ? 'end' : mark === '' ? 'blank' : from === 'carry' && mark === 'b' ? (cell.s === carry ? 'same' : 'other') : mark;
  if (!m.step()) return null;
  const to = m.result === null ? m.state : m.result ? 'accept' : 'reject';
  return { from, to, seen, write: cell && cell.m !== mark ? cell.m : '', move: Math.sign(m.head - head), at: head };
}
export function lbaSteps(symbols) {
  const m = new RiffLBA(symbols), steps = [];
  for (let s; (s = watch(m));) {
    const name = LBA_NAMES[s.from][0], where = s.at < 0 ? 'the left end' : s.at >= m.tape.length ? 'the right end' : `cell ${s.at + 1}`;
    const seen = { end: 'the end marker', blank: 'an unmarked cell', same: 'the same symbol', other: 'a different symbol' }[s.seen] ?? `mark ${s.seen}`;
    steps.push({ from: s.from, to: s.to, cell: [s.from, s.seen], tape: m.tape.map(c => ({ ...c })), head: m.head, carry: s.to === 'carry' || s.from === 'carry' ? m.carry : null,
      text: `“${name}” at ${where} sees ${seen}. ${s.write ? `Writes ${s.write}. ` : ''}${s.to === 'accept' ? 'Accepts: the riff repeats.' : s.to === 'reject' ? 'Rejects: the halves differ.' : `Moves ${s.move < 0 ? 'left' : 'right'}${s.to === s.from ? '' : `, now “${LBA_NAMES[s.to][0]}”`}.`}` });
  }
  return steps;
}
export const lbaChart = (() => {
  const rules = {};
  const learn = (word, most) => { const m = new RiffLBA(word); for (let s; (s = watch(m));) (rules[s.from] ??= {})[s.seen] = s; if (word.length < most) for (const c of 'K.') learn(word + c, most); };
  learn('', 6);
  const short = s => (s.move === 0 ? s.to : `${s.write ? `write ${s.write}, ` : ''}move ${s.move < 0 ? 'left' : 'right'}, ${s.to === s.from ? 'stay' : `then “${LBA_NAMES[s.to][0]}”`}`);
  return {
    box: '0 -10 680 510', bends: { 'pick>accept': 0.26, 'markRight>reject': 0 },
    nodes: Object.entries(LBA_NAMES).map(([id, [label, x, y, loop]]) => ({ id, label, x, y, loop, start: id === 'markLeft', accept: id === 'accept', wide: true })),
    columns: Object.entries(SEEN).map(([id, label]) => ({ id, label })),
    rows: Object.keys(LBA_NAMES).filter(k => rules[k]).map(id => ({ id, label: LBA_NAMES[id][0], cells: Object.fromEntries(Object.entries(rules[id]).map(([k, s]) => [k, { text: short(s), to: s.to, edge: SEEN[k] }])) })),
  };
})();

/* ---- Turing machine: its state is the way it faces ---- */
const FACES = ['up', 'right', 'down', 'left'], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const turmiteChart = rule => ({
  box: '0 20 640 450',
  nodes: FACES.map((id, d) => ({ id, label: id, x: 320 + 200 * DX[d], y: 245 + 165 * DY[d], start: d === 0 })),
  columns: [...rule].map((_, c) => ({ id: String(c), label: `colour ${c}` })),
  rows: FACES.map((id, d) => ({ id, label: `facing ${id}`, cells: Object.fromEntries([...rule].map((turn, c) => {
    const to = FACES[(d + (turn === 'R' ? 1 : 3)) % 4];
    return [String(c), { text: `write ${(c + 1) % rule.length}, turn ${turn === 'R' ? 'right' : 'left'}, go ${to}`, to, edge: String(c) }];
  })) })),
});
const colourAt = (ant, x, y) => ant.tape.get(x + ',' + y) ?? 0;
export function antStep(ant) {
  const from = FACES[ant.dir], colour = colourAt(ant, ant.x, ant.y), turn = ant.rule[colour];
  ant.step();
  const to = FACES[ant.dir];
  return { from, to, cell: [from, String(colour)], text: `Facing ${from}, reads colour ${colour}, writes ${(colour + 1) % ant.rule.length}, turns ${turn === 'R' ? 'right' : 'left'} and moves ${to}.` };
}
// Every step can be undone exactly: step off, turn back, restore the colour.
export function antUndo(ant) {
  if (!ant.steps) return;
  ant.x -= DX[ant.dir]; ant.y -= DY[ant.dir];
  const n = ant.rule.length, was = (colourAt(ant, ant.x, ant.y) + n - 1) % n;
  if (was) ant.tape.set(ant.x + ',' + ant.y, was); else ant.tape.delete(ant.x + ',' + ant.y);
  ant.dir = (ant.dir + (ant.rule[was] === 'R' ? 3 : 1)) % 4;
  ant.steps--;
}
