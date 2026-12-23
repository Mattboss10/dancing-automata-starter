import { BeatDFA, SectionPDA, RiffLBA, Turmite } from './automata.js';
import { Listener } from './listener.js';
import { AudioIn } from './audio.js';
import { SongMap } from './ahead.js';
import { makeDemo } from './demo.js';
import { TrackBar } from './track.js';
import { Painter, Field } from './draw.js';
import { explore, clickable } from './explore.js';
import { advanced } from './advanced.js';

const $ = id => document.getElementById(id);
const audio = new AudioIn(), painter = new Painter($('stage')), demo = makeDemo();
const STEPS = { K: 1200, S: 800, H: 300, '.': 0 };     // turmite steps each beat pays for
const FOUND = ['Waiting for a kick', 'Kick', 'Kick, snare', 'Kick, snare, kick', 'Backbeat locked in'];
const NEVER = -1e9, LONGEST = 20 * 60;                 // seconds of song we are willing to hold in memory
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let run = 0;                    // goes up whenever what is playing changes
let s, map, listener, tempo, next = 0, heard = 0, lbaRate = 0, lbaDebt = 0, owed = 0;
let boot = 1, ready = 1;        // how assembled the instrument looks, and how loaded the song really is

const now = () => performance.now() / 1000;
function reset() {
  s = {
    dfa: new BeatDFA(), pda: new SectionPDA(), lba: null, ant: new Turmite(), field: new Field(),
    fired: Array.from({ length: 5 }, () => ({ at: NEVER, symbol: '.' })), pulse: { at: NEVER, from: 0, to: 0, symbol: '.' },
    rings: [], live: [], sixteenth: -1, riffAt: NEVER, label: null, level: 0, riff: null,
  };
  owed = lbaRate = lbaDebt = next = heard = 0; tempo = { beat: 0.5, bpm: null };
  advanced.reset();
}

/* ---- What the machines do with each thing that is heard. past means we are catching up after a jump. ---- */
const on = {
  beat({ symbol }, past) {
    const move = s.dfa.step(symbol), at = past ? NEVER : now();
    s.pulse = { ...move, at }; s.fired[move.to] = { at, symbol };
    owed += STEPS[symbol]; advanced.beat(move);
  },
  step({ symbol, index }) {
    if (index === 0) s.live = [];
    s.live[index] = symbol; s.sixteenth = index;
  },
  bar({ symbols, label }, past, last = true) {
    const { op, popped } = s.pda.step(label); advanced.bar(symbols, label, last);
    if (op === 'push') s.rings.push({ label, depth: s.pda.stack.length - 1, born: past ? NEVER : now(), died: 0 });
    popped.forEach(l => { s.rings.findLast(r => r.label === l && !r.died).died = past ? 1 : now(); });
    s.rings = s.rings.filter(r => !r.died || now() - r.died < 1);
    s.label = label;
    if (!last) return;
    const rehearsal = new RiffLBA(symbols); rehearsal.run();     // only to pace the real one over the bar
    s.lba = new RiffLBA(symbols); lbaRate = rehearsal.steps / (tempo.beat * 4 * 0.8); lbaDebt = 0; s.riff = null;
  },
};
function hear(e, past, last) { tempo = { beat: e.beat, bpm: e.bpm }; on[e.type](e, past, last); }

/* ---- Songs ---- */
// Put every machine in the state it would be in had the song played up to here.
function jump(t) {
  reset();
  const past = []; for (const e of map.events) { if (e.at > t) break; past.push(e); }
  const lastBar = past.findLastIndex(e => e.type === 'bar');
  past.forEach((e, i) => hear(e, true, i === lastBar));
  next = past.length; heard = t;
  if (s.lba) { s.lba.run(); s.riff = s.lba.result; }
  while (owed-- > 0) s.ant.step();                       // walk first, then paint the finished trail once
  owed = 0;
  for (const [key, colour] of s.ant.tape) { const [x, y] = key.split(','); s.field.write(+x, +y, colour); }
}
function follow(t) {
  if (t < heard - 0.3 || t > heard + 1.5) return jump(t);
  while (next < map.events.length && map.events[next].at <= t) hear(map.events[next++], false);
  heard = t;
  s.level = map.levels[Math.floor(t * 60)] ?? 0;
}
function seek(t) {
  if (advanced.frozen) advanced.thaw();
  audio.seek(Math.min(t, Math.max(0, map.upto - 0.2)));       // no further than we have listened
  jump(audio.position);
}
// Put a song in the instrument: assemble the machines while it listens to the first stretch, then play.
function insert(track, options) {
  const mine = ++run;
  if (advanced.frozen) advanced.thaw();
  map?.close(); audio.load(track, options); reset();
  map = new SongMap(track); bar.open(track);
  boot = calm.matches ? 1 : 0; ready = 0;
  return new Promise(done => {
    (function wait() {
      if (mine !== run) return;
      ready = Math.min(1, map.upto / Math.min(5, map.length));
      if (ready < 1 || boot < 1) return setTimeout(wait, 30);
      audio.play(); done();
    })();
  });
}
const bar = new TrackBar({ seek, toggle: () => { if (advanced.frozen) advanced.thaw(); else if (audio.playing) audio.pause(); else { if (audio.at >= audio.length - 0.1) seek(0); audio.play(); } } });

const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
let last = now();
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = Math.min(0.1, t - last); last = t;
  const wide = innerWidth > 860, panel = wide ? document.querySelector('main').offsetWidth : 0, song = audio.kind === 'song';
  document.body.style.setProperty('--panel', panel + 'px');
  bar.draw({ map, position: audio.heard, playing: audio.playing && !advanced.frozen, visible: song });
  if (advanced.frozen) return advanced.frame(s, dt);                  // stepping by hand

  if (boot < 1) boot = Math.min(1, boot + dt / 1.1, 0.35 + 0.65 * ready);
  if (song) { if (boot === 1) follow(audio.heard); }
  else if (audio.kind === 'mic') { listener.process(audio.read(), audio.ctx.currentTime); s.level = listener.level.K; }

  if (s.lba && s.lba.result === null && (audio.playing || !song)) {
    for (lbaDebt += lbaRate * dt; lbaDebt >= 1; lbaDebt--) s.lba.step();
    if (s.lba.result !== null) { s.riff = s.lba.result; if (s.riff) s.riffAt = t; }
  }
  const pay = Math.min(owed, Math.ceil(owed * dt * 8)); owed -= pay;
  for (let i = 0; i < pay; i++) s.ant.step(s.field.write);

  painter.draw(s, t, dt, { panel, bottom: song && wide ? $('track').offsetHeight : 0, focus: explore.focus, boot });
  document.body.style.backgroundColor = `rgb(${painter.ground.map(Math.round)})`;
  advanced.frame(s, dt);
  if (explore.part) explore.live(s);
  put('dfa', FOUND[s.dfa.state]);
  put('pda', s.pda.stack.length ? s.pda.stack.join(' ') : 'Empty');
  put('lba', !s.lba ? 'Waiting for a full bar' : s.lba.result === null ? 'Checking the last bar' : s.riff ? 'The riff repeats' : 'The two halves differ');
  put('tm', `${s.ant.tape.size.toLocaleString()} cells so far`);
  put('bpm', tempo.bpm ? `${Math.round(tempo.bpm)} BPM` : '');
}

/* ---- Controls ---- */
const say = text => put('status', text);
function stopped(why = '') { $('stop').disabled = true; say(`${why} Showing the demo song with the sound off.`.trim()); insert(demo, { muted: true, loop: true }); }
const failed = e => stopped(e.name === 'NotAllowedError' ? 'The browser blocked that, or it was cancelled. Allow it for this page and try again.'
  : e.name === 'NotFoundError' ? 'No audio input was found. Connect one and try again.'
  : e.name === 'EncodingError' ? 'That file could not be read as audio. Try an MP3, WAV or OGG.' : `That could not be played: ${e.message}`);

$('play').onclick = async () => { await audio.wake(); $('stop').disabled = false; say('Loading the demo song.'); await insert(demo, { loop: true }); say('Playing the demo song.'); };

$('open').onclick = () => $('file').click();
async function openFile(file) {
  if (!file) return;
  const mine = ++run;
  try {
    await audio.wake(); say(`Loading ${file.name}.`);
    const probe = new Audio(URL.createObjectURL(file));
    const seconds = await new Promise(r => { probe.onloadedmetadata = () => r(probe.duration); probe.onerror = () => r(0); });
    URL.revokeObjectURL(probe.src);
    if (seconds > LONGEST) return stopped(`${file.name} is longer than 20 minutes. Try a shorter one.`);
    const buffer = await audio.ctx.decodeAudioData(await file.arrayBuffer());
    if (mine !== run) return;
    const samples = buffer.getChannelData(0).slice();
    for (let c = 1; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; i++) samples[i] += d[i]; }
    for (let i = 0; i < samples.length; i++) samples[i] /= buffer.numberOfChannels;
    $('stop').disabled = false;
    await insert({ samples, rate: buffer.sampleRate, buffer }, { onEnd: () => say(`${file.name} has ended. Press Play to hear it again.`) });
    say(`Playing ${file.name}.`);
  } catch (e) { if (mine === run) failed(e); }
}
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });

async function useInput(id) {
  try {
    await audio.listen(id, () => stopped('The input was disconnected.'));
    run++; map?.close(); boot = 1; if (advanced.frozen) advanced.thaw(); reset();
    listener = new Listener(audio.ctx.sampleRate, (type, e) => { if (listener) hear({ type, beat: listener.beat, bpm: listener.bpm, ...e }, false); });
    $('stop').disabled = false; say('Listening to the audio input.');
  } catch (e) { return failed(e); }
  const using = audio.stream.getAudioTracks()[0].getSettings().deviceId;
  $('device').replaceChildren(...(await audio.inputs()).map(d => new Option(d.label || 'Audio input', d.deviceId, false, d.deviceId === using)));
  $('deviceRow').hidden = false;
}
$('input').onclick = () => useInput();
$('device').onchange = e => useInput(e.target.value);
$('stop').onclick = () => stopped('Stopped.');
$('delay').oninput = e => { audio.extra = e.target.value / 1000; if (audio.kind === 'mic') audio.delay.delayTime.value = audio.extra; put('delayOut', `${e.target.value} ms`); };

const allowed = f => (document.featurePolicy?.allowsFeature(f) ?? window.self === window.top);
const canInput = !!navigator.mediaDevices?.getUserMedia && allowed('microphone');
$('input').disabled = !canInput;
$('limits').hidden = canInput;

advanced.connect({ pause: () => audio.pause(), resume: () => audio.resume() });
clickable($('stage'), (x, y) => painter.find(s, x, y));
stopped(); requestAnimationFrame(frame);
