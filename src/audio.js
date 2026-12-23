// Every way in. A song is held in memory, so it has a position and can jump.
// The microphone is live: input -> delay -> analyser, read as it arrives.
import { WINDOW } from './listener.js';

export class AudioIn {
  constructor() { this.ctx = null; this.kind = 'none'; this.extra = 0; this.buf = new Float32Array(WINDOW); }

  // Ask the browser for sound while the click still counts as permission.
  wake() { this.ctx ??= new AudioContext({ latencyHint: 'interactive' }); return this.ctx.resume(); }

  /* ---- Songs ---- */
  // track is { samples, rate, buffer? }. A muted track runs on the clock and makes no sound.
  load(track, { muted = false, loop = false, onEnd = null } = {}) {
    this.stop();
    Object.assign(this, { kind: 'song', track, muted, loop, onEnd, length: track.samples.length / track.rate, at: 0, playing: false });
    if (!muted && !track.buffer) { track.buffer = this.ctx.createBuffer(1, track.samples.length, track.rate); track.buffer.copyToChannel(track.samples, 0); }
  }
  get clock() { return this.muted ? performance.now() / 1000 : this.ctx.currentTime; }
  // Where the song is, and where it is by the time it reaches the ear.
  get position() { const p = this.playing ? this.at + this.clock - this.since : this.at; return this.loop ? p % this.length : Math.min(p, this.length); }
  get heard() { return Math.max(0, this.position - this.extra - (this.muted || !this.playing ? 0 : this.ctx.outputLatency || 0)); }
  play() {
    if (this.kind !== 'song' || this.playing) return;
    this.since = this.clock; this.playing = true;
    if (this.muted) return;
    this.ctx.resume();
    this.node = new AudioBufferSourceNode(this.ctx, { buffer: this.track.buffer, loop: this.loop });
    this.node.onended = () => { this.playing = false; this.at = this.length; this.onEnd?.(); };
    this.node.connect(this.ctx.destination); this.node.start(0, this.at);
  }
  #silence() { if (this.node) { this.node.onended = null; try { this.node.stop?.(); } catch { /* not started */ } this.node.disconnect(); this.node = null; } }
  seek(t) { const was = this.playing; this.pause(); this.at = Math.max(0, Math.min(t, this.length - 0.05)); if (was) this.play(); }

  pause() {
    if (this.kind === 'mic') return this.ctx.suspend();
    if (!this.playing) return;
    this.at = this.position; this.playing = false; this.#silence();
  }
  resume() { if (this.kind === 'mic') this.ctx.resume(); else this.play(); }
  stop() {
    this.#silence(); this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null; this.kind = 'none'; this.playing = false;
  }

  /* ---- Microphone ---- */
  async listen(deviceId, onEnd) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(deviceId && { deviceId: { exact: deviceId } }), echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    await this.wake(); this.stop();
    this.kind = 'mic'; this.stream = stream; stream.getAudioTracks()[0].onended = onEnd;
    this.delay = new DelayNode(this.ctx, { maxDelayTime: 2, delayTime: this.extra });
    this.analyser = new AnalyserNode(this.ctx, { fftSize: WINDOW });
    this.node = this.ctx.createMediaStreamSource(stream);
    this.node.connect(this.delay).connect(this.analyser);             // never to the speakers: it is already audible
  }
  read() { this.analyser.getFloatTimeDomainData(this.buf); return this.buf; }
  async inputs() { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId); }
}
