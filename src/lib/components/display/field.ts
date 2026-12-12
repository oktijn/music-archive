export function signal() {
  const bins = new Uint8Array(512);
  let bass = 0, treble = 0, intensity = 0, attack = 0;
  return (ctx: CanvasRenderingContext2D, width: number, height: number, time: number, input?: AnalyserNode) => {
    if (input) input.getByteFrequencyData(bins);
    else bins.fill(0);
    let low = 0, high = 0, energy = 0;
    for (let i=1;i<320;i++) {
      if (i<7) low += bins[i]/1530;
      if (i>=35) high += bins[i]/72675;
      energy += bins[i]*bins[i];
    }
    const rms = Math.sqrt(energy/319)/255;
    attack = Math.max(attack*.82,(rms-intensity)*2);
    bass += (low-bass)*.19;
    treble += (high-treble)*.15;
    intensity += (rms-intensity)*.14;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    const center = height*.51;
    const lines = width < 500 ? 42 : 64;
    const steps = Math.ceil(Math.min(235,width/3));
    const drift = time*.44 + intensity*1.6;
    // A folded ribbon sampled along two axes. The idle sweep is independent of audio.
    for (let j=0;j<lines;j++) {
      const v = j/(lines-1);
      const phase = v*5.2 + drift;
      const ridge = Math.sin(v*6.28 + drift*.8);
      const twist = 1.4*Math.cos(phase*.84);
      const radius = height*(.215+.09*bass+.07*attack);
      ctx.beginPath();
      for (let i=0;i<=steps;i++) {
        const u = i/steps;
        const envelope = Math.sin(u*Math.PI);
        const fold = Math.sin(u*10.4 + phase + twist);
        const wave = Math.sin(17*u - phase*1.2 + fold*1.7 + treble*4);
        const fine = Math.cos(37*u + v*3 + drift*1.6);
        const x = width*(.04+u*.92 + envelope*.052*(wave + Math.cos(v*5 + u*6 + drift)));
        const y = center + radius*(envelope*(fold + .6*wave + .45*ridge +
          fine*(.095+treble*.5)) + (v-.5)*.49 + Math.sin(u*8+drift)*.1);
        ctx.lineTo(x,y);
      }
      const hot = j%12 === 0;
      ctx.strokeStyle = v < .38 ? '#65bcb8' : v < .72 ? '#abecc0' : '#f8b86c';
      ctx.lineWidth = hot ? 1.3 : .8;
      ctx.globalAlpha = (hot ? .83 : .32) + .13*intensity;
      ctx.stroke();
      if (hot) {
        ctx.lineWidth = 6;
        ctx.globalAlpha = .048;
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  };
}
