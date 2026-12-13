// A family of projections of a twisting closed wire, drawn with phosphor persistence.
export function signal() {
  let last = 0;
  return (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, Math.max(.22,(time-last)*10)) + ')';
    ctx.fillRect(0,0,width,height);
    last = time;
    ctx.globalCompositeOperation = 'lighter';
    const lines = width < 500 ? 30 : 52;
    const steps = Math.min(320, Math.round(width / 2));
    const sweep = time * .32;
    const yaw = .38 * Math.sin(sweep * .73);
    const twist = 1.15 + .72 * Math.cos(sweep * .83);
    for (let j = 0; j < lines; j++) {
      const v = j / lines;
      const phase = 2 * Math.PI * v;
      const hot = j % 13 === 0;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = i * 2 * Math.PI / steps;
        const bend = 3*a + sweep + twist * Math.sin(a*2 - sweep);
        const wire = phase + 4*a + 1.8 * Math.cos(bend - sweep);
        const depth = Math.sin(a) * Math.cos(bend + yaw);
        const radius = .14 + .085 * Math.sin(a*2 + sweep);
        const x = .68 * Math.cos(a) + .11 * Math.sin(bend) + radius * Math.cos(wire);
        const y = .44 * Math.sin(2*a + yaw) + .24 * Math.sin(bend) + radius * Math.sin(wire);
        ctx.lineTo(width*(.5 + .47*x), height*(.5 + .5*y*(1 + depth*.18)));
      }
      ctx.strokeStyle = v < .38 ? '#53c6c3' : v < .74 ? '#a7f5bf' : '#fdb35c';
      ctx.lineWidth = hot ? 1.1 : .72;
      ctx.globalAlpha = hot ? .32 : .106;
      ctx.stroke();
      if (hot) {
        ctx.lineWidth = 6;
        ctx.globalAlpha = .025;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
}
