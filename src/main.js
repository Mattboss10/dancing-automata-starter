import { BeatDFA, SectionPDA, RiffLBA, Turmite, TURMITE_RULES } from './automata.js';
import { Listener } from './listener.js';
import { AudioIn } from './audio.js';
import { Painter, Field } from './draw.js';

const $ = id => document.getElementById(id);
const audio = new AudioIn(), painter = new Painter($('stage'));
const STEPS = { K: 1200, S: 800, H: 300, '.': 0 };     // turmite steps each beat pays for
const FOUND = ['Waiting for a kick', 'Kick', 'Kick, snare', 'Kick, snare, kick', 'Backbeat locked in'];
let s, listener, lbaRate = 0, lbaDebt = 0, owed = 0;

function reset() {
  const never = -1e9;
  s = {
    dfa: new BeatDFA(), pda: new SectionPDA(), lba: null, ant: new Turmite(), field: new Field(),
    fired: Array.from({ length: 5 }, () => ({ at: never, symbol: '.' })), pulse: { at: never, from: 0, to: 0, symbol: '.' },
    rings: [], live: [], sixteenth: -1, riffAt: never, label: null, level: 0, riff: null,
  };
  owed = lbaRate = lbaDebt = 0;
  listener = new Listener(audio.rate, (type, e) => on[type](e));
}

const now = () => performance.now() / 1000;
const on = {
  beat({ symbol }) {
    const move = s.dfa.step(symbol);
    s.pulse = { ...move, at: now() }; s.fired[move.to] = { at: now(), symbol };
    owed += STEPS[symbol];
  },
  step({ symbol, index }) {
    if (index === 0) s.live = [];
    s.live[index] = symbol; s.sixteenth = index;
  },
  bar({ symbols, label }) {
    const { op, popped } = s.pda.step(label);
    if (op === 'push') s.rings.push({ label, depth: s.pda.stack.length - 1, born: now(), died: 0 });
    popped.forEach(l => { s.rings.findLast(r => r.label === l && !r.died).died = now(); });
    s.rings = s.rings.filter(r => !r.died || now() - r.died < 1);
    s.label = label;
    s.ant.rule = TURMITE_RULES[(label.charCodeAt(0) - 65) % TURMITE_RULES.length];
    const rehearsal = new RiffLBA(symbols); rehearsal.run();     // only to pace the real one over the bar
    s.lba = new RiffLBA(symbols); lbaRate = rehearsal.steps / (listener.beat * 4 * 0.8); lbaDebt = 0; s.riff = null;
  },
};

const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
let last = now(), nextSync = 0;
function frame() {
  const t = now(), dt = Math.min(0.1, t - last); last = t;
  listener.process(audio.read(), audio.time);
  s.level = listener.level.K;
  if (t > nextSync) { nextSync = t + 1; audio.sync(); }

  if (s.lba && s.lba.result === null) {
    for (lbaDebt += lbaRate * dt; lbaDebt >= 1; lbaDebt--) s.lba.step();
    if (s.lba.result !== null) { s.riff = s.lba.result; if (s.riff) s.riffAt = t; }
  }
  const pay = Math.min(owed, Math.ceil(owed * dt * 8)); owed -= pay;
  for (let i = 0; i < pay; i++) s.ant.step(s.field.write);

  painter.draw(s, t, dt, innerWidth > 860 ? document.querySelector('main').offsetWidth : 0);
  document.body.style.backgroundColor = `rgb(${painter.ground.map(Math.round)})`;
  put('dfa', FOUND[s.dfa.state]);
  put('pda', s.pda.stack.length ? s.pda.stack.join(' ') : 'Empty');
  put('lba', !s.lba ? 'Waiting for a full bar' : s.lba.result === null ? 'Checking the last bar' : s.riff ? 'The riff repeats' : 'The two halves differ');
  put('tm', `${s.ant.tape.size.toLocaleString()} cells so far`);
  put('bpm', listener.bpm ? `${Math.round(listener.bpm)} BPM` : '');
  requestAnimationFrame(frame);
}

function say(text) { put('status', text); }
const PREVIEW = 'Showing the demo song with the sound off.';
function stopped(why) { audio.stop(); reset(); $('stop').hidden = true; say(`${why} ${PREVIEW}`); }
async function start(text, begin) {
  try { await begin(); reset(); $('stop').hidden = false; say(text); }
  catch (e) {
    if (audio.kind === 'muted') reset();
    say(e.message === 'no-audio' ? 'That share had no sound in it. Try again and turn on “Also share audio” in the browser’s window.'
      : e.name === 'NotAllowedError' ? 'The browser blocked that, or it was cancelled. Allow it for this page and try again.'
      : e.name === 'NotFoundError' ? 'No audio input was found. Connect one and try again.'
      : `That could not be played: ${e.message}`);
  }
}

$('play').onclick = () => start('Playing the demo song.', () => audio.playDemo());
$('open').onclick = () => $('file').click();
const openFile = f => f && start(`Playing ${f.name}.`, () => audio.playFile(f, () => stopped('The song ended.')));
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });
$('computer').onclick = () => start('Listening to this computer.', () => audio.captureComputer(() => stopped('Sharing stopped.')));
async function useInput(id) {
  await start('Listening to the audio input.', () => audio.captureInput(id, () => stopped('The input was disconnected.')));
  if (audio.kind !== 'capture') return;
  const using = audio.stream.getAudioTracks()[0].getSettings().deviceId;
  $('device').replaceChildren(...(await audio.inputs()).map(d => new Option(d.label || 'Audio input', d.deviceId, false, d.deviceId === using)));
  $('deviceRow').hidden = false;
}
$('input').onclick = () => useInput();
$('device').onchange = e => useInput(e.target.value);
$('stop').onclick = () => stopped('Stopped.');
$('delay').oninput = e => { audio.extra = e.target.value / 1000; audio.sync(); put('delayOut', `${e.target.value} ms`); };

const allowed = f => (document.featurePolicy?.allowsFeature(f) ?? window.self === window.top);
const canShare = !!navigator.mediaDevices?.getDisplayMedia && allowed('display-capture');
const canInput = !!navigator.mediaDevices?.getUserMedia && allowed('microphone');
$('computer').disabled = !canShare; $('input').disabled = !canInput;
$('limits').hidden = canShare && canInput;

reset(); say(PREVIEW); requestAnimationFrame(frame);
