// Click a part of the picture, or a name in the panel, to read what it is.
import { PARTS } from './parts.js';

const $ = id => document.getElementById(id);
const keys = Object.keys(PARTS);
export const explore = { part: null, detail: null, get focus() { return this.part && PARTS[this.part].focus; }, show, close, live };

function show(part, detail = null) {
  explore.part = part; explore.detail = detail;
  const p = PARTS[part];
  $('cardName').textContent = p.name;
  for (const k of ['is', 'means', 'made']) $('card-' + k).textContent = p[k];
  $('cardLinks').replaceChildren(...(p.links ?? []).map(([text, href]) => Object.assign(document.createElement('a'), { textContent: text, href })));
  $('cardAdvanced').hidden = !p.focus; $('cardAdvanced').dataset.adv = p.focus ?? '';
  $('card').hidden = false; $('readout').hidden = true;
  $('cardName').focus({ preventScroll: true });
  if (innerWidth <= 860) $('card').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function close() { explore.part = null; $('card').hidden = true; $('readout').hidden = false; }

// What the clicked part is doing at this moment
const SOUND = { K: 'a kick', S: 'a snare', H: 'a hat', '.': 'a rest' };
function live(s) {
  const q = 'q' + '₀₁₂₃₄'[s.dfa.state], open = s.pda.stack;
  const text = {
    neuron: () => `${explore.detail === null ? '' : `You picked q${'₀₁₂₃₄'[explore.detail]}. `}The active state is ${q}.`,
    link: () => `Last move: q${'₀₁₂₃₄'[s.pulse.from]} to q${'₀₁₂₃₄'[s.pulse.to]}, on ${SOUND[s.pulse.symbol]}.`,
    ring: () => (open.length ? `Open now: ${open.join(' ')}.` : 'No section is open yet.'),
    tape: () => (!s.lba ? 'Waiting for a full bar.' : s.lba.result === null ? `Checking, ${s.lba.steps} steps so far.` : s.riff ? 'The riff repeats.' : 'The two halves differ.'),
    dots: () => `${s.live.length} of 16 cells filled.`,
    field: () => `${s.ant.tape.size.toLocaleString()} cells written.`,
    head: () => `${s.ant.steps.toLocaleString()} steps taken.`,
    ground: () => (s.label ? `This is section ${s.label}.` : 'No section has been named yet.'),
    beats: () => `Last heard: ${SOUND[s.pulse.symbol]}.`,
  }[explore.part]?.() ?? '';
  if ($('cardLive').textContent !== text) $('cardLive').textContent = text;
}

const step = by => show(keys[(keys.indexOf(explore.part) + by + keys.length) % keys.length]);
$('cardNext').onclick = () => step(1);
$('cardBack').onclick = () => step(-1);
$('cardClose').onclick = close;
addEventListener('keydown', e => { if (e.key === 'Escape' && explore.part) close(); });
document.querySelectorAll('[data-part]').forEach(b => { b.onclick = () => show(b.dataset.part); });

// find(x, y) says which part of the picture is there
export function clickable(canvas, find) {
  const at = e => { const b = canvas.getBoundingClientRect(); return find(e.clientX - b.left, e.clientY - b.top); };
  canvas.onclick = e => { const { part, detail } = at(e); if (location.hash === '#about') location.hash = '#listen'; show(part, detail); };
}
