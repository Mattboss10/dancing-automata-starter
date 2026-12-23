// Draws the neuron network. The grid of pair neurons has the same rows and columns as the rule table.
import { DFA_TABLE } from './automata.js';
import { SOUNDS, pairs } from './neurons.js';

const NAME = { K: 'kick', S: 'snare', H: 'hat', '.': 'rest' }, Q = '₀₁₂₃₄';
const rowY = q => 105 + q * 82, colX = c => 185 + c * 82, OUT = 610, IN = 70;
const cell = (x, y, r, id, label) => `<g data-u="${id}" class="unit"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}">${label}</text></g>`;

export function drawNet(svg) {
  svg.setAttribute('viewBox', '0 0 680 540');
  const wires = [];
  DFA_TABLE.forEach((_, q) => wires.push(`<path data-w="q${q}" class="wire" d="M${IN + 26} ${rowY(q)}H${colX(3)}"/>`));
  SOUNDS.forEach((s, c) => wires.push(`<path data-w="s${s}" class="wire" d="M${colX(c)} 52V${rowY(4)}"/>`));
  pairs.forEach((p, i) => { const x = colX(SOUNDS.indexOf(p.s)), y = rowY(p.q), to = rowY(DFA_TABLE[p.q][p.s]); wires.push(`<path data-w="p${i}" class="wire faint" d="M${x + 14} ${y + 14}C${x + 90} ${y + 52} ${OUT - 110} ${to} ${OUT - 28} ${to}"/>`); });
  svg.innerHTML = `${wires.join('')}
    <path data-w="back" class="wire" d="M${OUT} ${rowY(4) + 28}V505H${IN}V${rowY(4) + 28}"/>
    <text class="note" x="340" y="521">fed back in on the next beat</text>
    <text class="note" x="${IN}" y="62">state now</text><text class="note" x="${OUT}" y="62">state next</text>
    ${DFA_TABLE.map((_, q) => cell(IN, rowY(q), 26, 'in' + q, 'q' + Q[q]) + cell(OUT, rowY(q), 26, 'out' + q, 'q' + Q[q])).join('')}
    ${SOUNDS.map((s, c) => `<g data-u="s${s}" class="unit"><rect x="${colX(c) - 32}" y="14" width="64" height="38" rx="4"/><text x="${colX(c)}" y="33">${NAME[s]}</text></g>`).join('')}
    ${pairs.map((p, i) => cell(colX(SOUNDS.indexOf(p.s)), rowY(p.q), 20, 'p' + i, '0')).join('')}`;
}

export function netTable(table) {
  table.innerHTML = `<thead><tr><th scope="col">Neuron</th><th scope="col">How many</th><th scope="col">Adds up</th><th scope="col">Fires at</th></tr></thead><tbody>
    <tr data-r="1"><th scope="row">Pair (the grid)</th><td>20</td><td>its state + its sound</td><td>2, so it needs both</td></tr>
    <tr data-r="2"><th scope="row">State (right)</th><td>5</td><td>every pair that leads to it</td><td>1, so any one will do</td></tr></tbody>`;
}

// phase 1: the inputs arrive. phase 2: a pair neuron fires. phase 3: a state neuron fires.
export function lightNet(svg, table, step) {
  const on = new Set(), wires = new Set(), phase = step?.phase ?? 0, before = step?.before ?? [1, 0, 0, 0, 0];
  before.forEach((v, q) => { if (v) { on.add('in' + q); if (phase) wires.add('q' + q); } });
  if (phase) { on.add('s' + step.symbol); wires.add('s' + step.symbol); }
  if (phase >= 2) step.pairOn.forEach((v, i) => { if (v) { on.add('p' + i); wires.add('p' + i); } });
  if (phase >= 3) { step.after.forEach((v, q) => { if (v) on.add('out' + q); }); wires.add('back'); }
  svg.querySelectorAll('[data-u]').forEach(e => e.classList.toggle('on', on.has(e.dataset.u)));
  svg.querySelectorAll('[data-w]').forEach(e => e.classList.toggle('on', wires.has(e.dataset.w)));
  pairs.forEach((_, i) => { svg.querySelector(`[data-u="p${i}"] text`).textContent = phase ? step.totals[i] : 0; });
  table.querySelectorAll('tr[data-r]').forEach(r => r.classList.toggle('on', +r.dataset.r === phase - 1));
}
