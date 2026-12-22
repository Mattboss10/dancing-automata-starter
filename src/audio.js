// Every way in. Each source ends up as: samples -> delay -> analyser.
// The delay holds the picture back until Bluetooth headphones have caught up.
import { WINDOW } from './listener.js';
import { makeDemo } from './demo.js';

export class AudioIn {
  constructor() { this.ctx = null; this.kind = 'muted'; this.extra = 0; this.demo = makeDemo(); this.buf = new Float32Array(WINDOW); this.t0 = performance.now() / 1000; }

  get rate() { return this.ctx && this.kind !== 'muted' ? this.ctx.sampleRate : this.demo.rate; }
  get time() { return this.kind === 'muted' ? performance.now() / 1000 - this.t0 : this.ctx.currentTime; }

  // Latest window of sound. While muted, the demo song is read without being played.
  read() {
    if (this.kind !== 'muted') { this.analyser.getFloatTimeDomainData(this.buf); return this.buf; }
    const { samples, rate } = this.demo, end = Math.round(this.time * rate);
    for (let i = 0; i < WINDOW; i++) { const j = end - WINDOW + i; this.buf[i] = j < 0 ? 0 : samples[j % samples.length]; }
    return this.buf;
  }

  async #open(kind) {
    this.ctx ??= new AudioContext({ latencyHint: 'interactive' });
    await this.ctx.resume();
    this.stop();
    this.delay = new DelayNode(this.ctx, { maxDelayTime: 2 });
    this.analyser = new AnalyserNode(this.ctx, { fftSize: WINDOW });
    this.delay.connect(this.analyser);
    this.kind = kind; this.sync();
  }
  // Songs played by this page also know the device's own output delay, where the browser reports it.
  sync() {
    if (!this.delay) return;
    const own = this.kind === 'play' ? this.ctx.outputLatency || 0 : 0;
    this.delay.delayTime.value = Math.min(1.9, own + this.extra);
  }
  stop() {
    this.node?.disconnect(); try { this.node?.stop?.(); } catch { /* not started */ }
    this.stream?.getTracks().forEach(t => t.stop());
    this.el?.pause(); if (this.url) URL.revokeObjectURL(this.url);
    this.node = this.stream = this.el = this.url = null; this.kind = 'muted'; this.t0 = performance.now() / 1000;
  }

  async playDemo() {
    await this.#open('play');
    const b = this.ctx.createBuffer(1, this.demo.samples.length, this.demo.rate);
    b.copyToChannel(this.demo.samples, 0);
    this.node = new AudioBufferSourceNode(this.ctx, { buffer: b, loop: true });
    this.node.connect(this.delay); this.node.connect(this.ctx.destination); this.node.start();
  }
  async playFile(file, onEnd) {
    await this.#open('play');
    this.url = URL.createObjectURL(file); this.el = new Audio(this.url); this.el.onended = onEnd;
    this.node = this.ctx.createMediaElementSource(this.el);
    this.node.connect(this.delay); this.node.connect(this.ctx.destination);
    await this.el.play();
  }
  // What this computer is playing, taken before it is sent to the headphones.
  async captureComputer(onEnd) {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true, systemAudio: 'include',
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
    });
    if (!stream.getAudioTracks().length) { stream.getTracks().forEach(t => t.stop()); throw new Error('no-audio'); }
    await this.#listenTo(stream, onEnd);
  }
  async captureInput(deviceId, onEnd) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...(deviceId && { deviceId: { exact: deviceId } }), echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    await this.#listenTo(stream, onEnd);
  }
  async inputs() { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId); }
  async #listenTo(stream, onEnd) {
    await this.#open('capture');
    this.stream = stream; stream.getAudioTracks()[0].onended = onEnd;
    this.node = this.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    this.node.connect(this.delay);          // never to the speakers: it is already audible
  }
}
