export class Player {
  private context?: AudioContext;
  private source?: AudioBufferSourceNode;
  private gain?: GainNode;
  private buffer?: AudioBuffer;
  private controller?: AbortController;
  analyser?: AnalyserNode;

  async load(token: string) {
    this.reset();
    const controller = this.controller = new AbortController();
    const res = await fetch('/api/game?token=' + token, { signal:controller.signal });
    if (!res.ok) throw new Error('Preview unavailable');
    const data = await res.arrayBuffer();
    controller.signal.throwIfAborted();
    const ctx = this.context ??= new AudioContext();
    const clip = await ctx.decodeAudioData(data);
    controller.signal.throwIfAborted();
    if (clip.duration > 45 || clip.duration < .5) throw new Error('Expected a short preview');
    this.buffer = clip;
    return ctx.state === 'running';
  }

  async play(ended: () => void) {
    const ctx = this.context;
    const buffer = this.buffer;
    if (!ctx || !buffer) throw new Error('No preview loaded');
    if (ctx.state !== 'running') await ctx.resume();
    if (buffer !== this.buffer || this.source) return;
    const source = this.source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = this.gain = ctx.createGain();
    const analyser = this.analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = .68;
    gain.gain.setValueAtTime(0,ctx.currentTime);
    gain.gain.linearRampToValueAtTime(.72,ctx.currentTime+.09);
    source.connect(gain).connect(analyser).connect(ctx.destination);
    source.onended = () => {
      if (this.source !== source) return;
      this.reset(false);
      ended();
    };
    source.start();
  }

  async pause() { await this.context?.suspend(); }

  fade() {
    if (!this.gain || !this.context || this.context.state !== 'running') return this.reset();
    const time = this.context.currentTime;
    this.gain.gain.cancelScheduledValues(time);
    this.gain.gain.setValueAtTime(this.gain.gain.value,time);
    this.gain.gain.linearRampToValueAtTime(0,time+.62);
    this.source?.stop(time+.65);
  }

  reset(clear = true) {
    this.controller?.abort();
    if (this.source) {
      this.source.onended = null;
      this.source.stop();
      this.source.disconnect();
    }
    this.gain?.disconnect();
    this.analyser?.disconnect();
    this.source = this.analyser = this.gain = undefined;
    if (clear) this.buffer = undefined;
  }

  dispose() {
    this.reset();
    void this.context?.close();
    this.context = undefined;
  }
}
