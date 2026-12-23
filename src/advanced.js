// The Advanced view: each machine's diagram and rules, following the music or one step at a time.
import { Turmite } from './automata.js';
import { dfaChart, dfaStep, pdaChart, pdaSteps, lbaChart, lbaSteps, turmiteChart, antStep, antUndo } from './steps.js';
import { NeuronNet } from './neurons.js';
import { drawNet, netTable, lightNet } from './netview.js';
import { drawChart, drawTable, lightUp } from './chart.js';

const $ = id => document.getElementById(id);
const COLOURS = { K: '#ffd02e', S: '#ff8fd0', H: '#7df0ff', '.': 'transparent' };
const KEEP = 60, EXAMPLE = 'K.H.S.H.K.H.S.H.';
const rule = new Turmite().rule;

/* A machine whose steps are a list. The Turing machine below has the same shape but no list. */
class Listed {
  keep = KEEP;
  constructor(chart, first) { this.chart = chart; this.first = first; this.clear(); }
  clear() { this.steps = []; this.i = 0; }
  add(...steps) { this.steps.push(...steps); if (this.steps.length > this.keep) this.steps = this.steps.slice(-this.keep); this.i = this.steps.length; }
  get now() { return this.i ? this.steps[this.i - 1] : null; }
  get state() { return this.now?.to ?? this.steps[0]?.from ?? this.first; }
  get canStep() { return this.i < this.steps.length; }
  get canBack() { return this.i > 0; }
  step() { if (this.canStep) this.i++; }
  back() { if (this.canBack) this.i--; }
  restart() { this.i = 0; }
  get count() { return this.steps.length ? `Step ${this.i} of ${this.steps.length}. ` : ''; }
}
const dfa = Object.assign(new Listed(dfaChart, '0'), {
  name: 'Finite automaton', about: 'Five states and no memory beyond the state it is in. It reads one beat at a time.', input: 'the last beats',
  extra() { return `<h3>Beats heard</h3><div class="strip">${this.steps.map((s, i) => chip(s.symbol, i === this.i - 1, i >= this.i)).slice(Math.max(0, this.i - 14), this.i + 6).join('') || 'None yet.'}</div>`; },
});
const pda = Object.assign(new Listed(pdaChart, 'read'), {
  name: 'Pushdown automaton', about: 'Two states and a stack. It can only see the top of the stack, so it pops one section at a time to reach a lower one.', input: 'the last sections',
  extra() {
    const stack = this.now?.stack ?? (this.steps.length ? this.before ?? [] : []);
    return `<h3>Stack</h3><div class="stack">${[...stack].reverse().map((l, i) => `<span>${l}${i ? '' : ' (top)'}</span>`).join('') || '<span class="none">empty</span>'}</div>`;
  },
});
const lba = Object.assign(new Listed(lbaChart, 'markLeft'), {
  name: 'Linear-bounded automaton', about: 'It marks one cell from each end until the marks meet in the middle, then carries each symbol from the first half to the second and compares.', input: 'the last bar',
  load(symbols) { this.steps = lbaSteps(symbols); this.symbols = symbols; this.i = 0; },
  extra() {
    const tape = this.now?.tape ?? [...this.symbols].map(s => ({ s, m: '' })), head = this.now?.head ?? 0;
    const end = i => `<span class="end${head === i ? ' here' : ''}">end</span>`;
    return `<h3>Tape${this.now?.carry ? `, carrying ${this.now.carry === '.' ? 'a rest' : this.now.carry}` : ''}</h3><div class="tape">${end(-1)}${tape.map((c, i) => `<span class="${i === head ? 'here' : ''}" style="--c:${COLOURS[c.s]}"><b>${c.s === '.' ? '·' : c.s}</b><i>${c.m || '&nbsp;'}</i></span>`).join('')}${end(tape.length)}</div>`;
  },
});
const tm = {
  name: 'Turing machine', about: 'Its state is the way it faces. It reads the colour under it, writes the next colour, turns and moves one cell.', input: 'the maze',
  chart: turmiteChart(rule), ant: new Turmite(), now: null,
  get state() { return ['up', 'right', 'down', 'left'][this.ant.dir]; },
  canStep: true, get canBack() { return this.ant.steps > 0; }, get count() { return `Step ${this.ant.steps.toLocaleString()}. `; },
  step() { this.now = antStep(this.ant); }, back() { antUndo(this.ant); this.now = null; }, restart() { this.ant = new Turmite(); this.now = null; },
  freeze() { const a = Object.assign(new Turmite(), this.ant); a.tape = new Map(a.tape); a.box = [...a.box]; this.ant = a; },
  extra() {
    const r = 8, { ant } = this; let cells = '';
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const c = ant.tape.get(`${ant.x + x},${ant.y + y}`) ?? 0; if (c) cells += `<rect x="${x + r}" y="${y + r}" width="1.02" height="1.02" fill="#fff" opacity="${c * 0.27}"/>`; }
    return `<h3>Grid around the machine</h3><svg class="grid" viewBox="0 0 17 17" role="img" aria-label="Nearby cells. Brighter cells have a higher colour number.">${cells}<path d="M8.5 7.7 9.3 9.3 8.5 8.9 7.7 9.3Z" fill="#ffd02e" stroke="#14143a" stroke-width=".12" transform="rotate(${ant.dir * 90} 8.5 8.5)"/></svg><p class="small">Dark is colour 0 and the brightest is colour ${rule.length - 1}.</p>`;
  },
};
/* The finite automaton again, as real neurons. Each beat takes three steps. */
const SOUND = { K: 'kick', S: 'snare', H: 'hat', '.': 'rest' }, sub = q => 'q' + '₀₁₂₃₄'[q];
const net = Object.assign(new Listed({ side: true }, 0), {
  name: 'Neurons', input: 'the last beats', keep: KEEP * 3, brain: new NeuronNet(), agreed: 0, compared: 0,
  about: 'The finite automaton rebuilt from 25 McCulloch-Pitts neurons. Each adds up its inputs and fires if the total reaches its threshold. The wiring is set by hand, so nothing is learned.',
  hear(move) {
    const r = this.brain.step(move.symbol), from = r.before.indexOf(1), to = r.after.indexOf(1), pair = `“${sub(from)} and ${SOUND[move.symbol]}”`;
    this.compared++; if (to === move.to) this.agreed++;
    this.add(...[`${sub(from)} is on and a ${SOUND[move.symbol]} arrives. Every pair neuron adds up its two inputs.`,
      `${pair} gets 1 + 1 = 2 and fires. The other 19 get 1 or 0 and stay quiet.`,
      `${pair} is wired to ${sub(to)}, so ${sub(to)} fires.${to === 4 ? ' Backbeat locked in.' : ''}`].map((text, i) => ({ ...r, phase: i + 1, beat: this.compared, text })));
  },
  draw(svg, table) { drawNet(svg); netTable(table); },
  light(svg, table) { lightNet(svg, table, this.now ?? (this.steps.length ? { ...this.steps[0], phase: 0 } : null)); },
  extra() {
    const beats = this.steps.filter(s => s.phase === 1), at = beats.findIndex(b => b.beat === this.now?.beat);
    return `<h3>Beats heard</h3><div class="strip">${beats.map((b, i) => chip(b.symbol, i === at, i > at)).slice(Math.max(0, at - 13), at + 7).join('') || 'None yet.'}</div><p class="small">Same state as the finite automaton on ${this.agreed} of ${this.compared} beats.</p>`;
  },
});
const chip = (s, here, later) => `<span class="chip${here ? ' here' : ''}${later ? ' later' : ''}" style="--c:${COLOURS[s]}">${s === '.' ? 'rest' : s}</span>`;
const MACHINES = { dfa, pda, lba, tm, net };
let tab = 'dfa', mode = 'live', timer = 0, stack = [], shown = '', hooks = { pause() {}, resume() {} };

/* ---- Called by the page as the music plays ---- */
export const advanced = {
  get open() { return location.hash === '#advanced'; },
  get frozen() { return mode !== 'live'; },
  connect(h) { hooks = h; },
  thaw() { if (mode !== 'live') setMode('live'); },
  reset() { net.clear(); net.brain = new NeuronNet(); net.agreed = net.compared = 0; dfa.clear(); pda.clear(); stack = []; lba.load(EXAMPLE); lba.live = false; tm.ant = new Turmite(); tm.now = null; mode = 'live'; shown = ''; },
  beat(move) { dfa.add(dfaStep(move)); net.hear(move); },
  bar(symbols, label, last = true) { const steps = pdaSteps(stack, label); stack = steps.at(-1).stack; pda.add(...steps); if (last) { lba.load(symbols); lba.live = true; } },
  frame(s, dt) {
    if (!this.open) return;
    if (mode === 'live') {
      if (lba.live && s.lba) lba.i = Math.min(s.lba.steps, lba.steps.length);
      if (tm.ant !== s.ant || tm.now) { tm.ant = s.ant; tm.now = null; }
    } else if (mode === 'slow') {
      for (timer += dt * $('advSpeed').value; timer >= 1; timer--) MACHINES[tab].step();
      if (!MACHINES[tab].canStep) setMode('step');
    }
    render();
  },
};
advanced.reset();

function setMode(next) {
  if (mode === 'live' && next !== 'live') { hooks.pause(); tm.freeze(); }
  if (mode !== 'live' && next === 'live') { hooks.resume(); for (const m of [dfa, pda, net]) m.i = m.steps.length; }
  mode = next; timer = 0; render();
}
function act(fn) { if (mode !== 'step') setMode('step'); fn(MACHINES[tab]); render(); }

/* ---- Drawing ---- */
function choose(id) {
  tab = id; const m = MACHINES[id];
  document.querySelectorAll('#advTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === id));
  $('advAbout').textContent = m.about;
  if (m.draw) m.draw($('advChart'), $('advTable')); else { drawChart($('advChart'), m.chart); drawTable($('advTable'), m.chart); }
  document.querySelector('.view').classList.toggle('side', !!m.chart.side);
  if (mode === 'slow') setMode('step');
  shown = ''; render();
}
let lastRender = 0;
function render() {
  const m = MACHINES[tab], key = [tab, mode, m.i ?? m.ant.steps, m.steps?.length, m.symbols, m.now?.text].join('|');
  if (key === shown) return;
  if (mode === 'live' && performance.now() - lastRender < 80) return;      // the Turing machine is far faster than the eye
  lastRender = performance.now(); shown = key;
  if (m.light) m.light($('advChart'), $('advTable')); else lightUp($('advChart'), $('advTable'), m.state, m.now);
  $('advExtra').innerHTML = m.extra();
  $('advText').textContent = m.count + (m.now?.text ?? (mode === 'live' ? (tab === 'tm' ? 'Running too fast to follow. Press Pause to step through it.' : 'Waiting for the music.') : tab === 'tm' ? 'Press Step.' : `At the start of ${m.input}. Press Step.`));
  $('advLive').textContent = mode === 'live' ? 'Pause' : 'Back to live';
  $('advSlow').textContent = mode === 'slow' ? 'Hold' : 'Play slowly';
  $('advBack').disabled = mode !== 'live' && !m.canBack; $('advStep').disabled = mode !== 'live' && !m.canStep;
}

$('advTabs').onclick = e => { const b = e.target.closest('button'); if (b) choose(b.dataset.m); };
$('advLive').onclick = () => setMode(mode === 'live' ? 'step' : 'live');
$('advStep').onclick = () => { const fresh = mode === 'live'; act(m => { if (fresh && !m.canStep) m.restart(); m.step(); }); };
$('advBack').onclick = () => act(m => m.back());
$('advRestart').onclick = () => act(m => m.restart());
$('advSlow').onclick = () => { if (mode === 'slow') return setMode('step'); if (mode === 'live') setMode('step'); if (!MACHINES[tab].canStep) MACHINES[tab].restart(); setMode('slow'); };
const speed = () => { $('advSpeedOut').textContent = `${$('advSpeed').value} ${$('advSpeed').value === '1' ? 'step' : 'steps'} a second`; };
$('advSpeed').oninput = speed; speed();
addEventListener('keydown', e => {
  if (!advanced.open || e.target.matches('input, select')) return;
  if (e.key === 'ArrowRight') $('advStep').click(); else if (e.key === 'ArrowLeft') $('advBack').click(); else if (e.key === 'Escape') location.hash = '#listen'; else return;
  e.preventDefault();
});

function route(moved) {
  document.body.classList.toggle('advanced', advanced.open);
  if (advanced.open) choose(tab); else if (mode !== 'live') setMode('live');
  if (moved === true && advanced.open) { scrollTo(0, 0); $('advTitle').focus({ preventScroll: true }); }
}
addEventListener('hashchange', () => route(true));
document.querySelectorAll('[data-adv]').forEach(a => a.addEventListener('click', () => { const m = a.dataset.adv; if (m) tab = m; }));
route();
