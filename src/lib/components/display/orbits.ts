import { hashName } from '../../music/color.ts';
import type { Cluster } from '../../music/groups.ts';
import type { Release } from '../../music/release.ts';

const phosphors = ['#ffc576','#fb8b6b','#eac777','#6fdfc1','#82bffa','#bb9af8','#ef91ae','#a4bd9f'];
const tau = 2 * Math.PI;

export function layout(groups: Cluster[], width: number, height: number) {
  const count = groups.length;
  const portrait = height > width;
  const columns = portrait ? (count > 5 ? 2 : Math.min(count, 2)) : Math.ceil(count / 2);
  const lines = Math.ceil(count / (columns || 1));
  const peak = Math.max(1, ...groups.map(g => g.members.length));
  return groups.map((group, i) => {
    const row = portrait ? Math.floor(i / columns) : i % 2;
    const col = portrait ? i % columns : Math.floor(i / 2);
    const across = portrait ? Math.min(columns, count - row * columns) : Math.ceil((count - row) / 2);
    const w = width / across;
    const h = height / lines;
    const stagger = lines === 2 && count % 2 === 0 && !portrait && columns > 1 ? (row ? .075 : -.075) : 0;
    const size = .64 + .36 * Math.sqrt(group.members.length / peak);
    const radius = Math.min(width / columns * .47, h * .54) * size;
    const x = w * (col + .5 + stagger);
    const y = lines === 1 ? height / 2 : h * (row + .5 + .065 * Math.sin(i * 3.8));
    return { ...group, x, y, radius, color: phosphors[i], angle: .66 * Math.cos(i * 3.8 + .5) };
  });
}

type Orbit = ReturnType<typeof layout>[number];
type Pen = CanvasRenderingContext2D;

function halo(ctx: Pen, x: number, y: number, radius: number, color: string) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color + '40');
  glow.addColorStop(.4, color + '17');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function light(ctx: Pen, x: number, y: number, color: string, r: number, owned: boolean) {
  if (r > 1.6) halo(ctx, x, y, r * 4.5, color);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.35;
  ctx.fillStyle = owned ? color : '#11191a';
  ctx.fill();
  if (!owned) ctx.stroke();
  if (owned && r > 2.5) {
    ctx.beginPath();
    ctx.arc(x - r * .18, y - r * .18, r * .4, 0, tau);
    ctx.fillStyle = '#fffde5';
    ctx.fill();
  }
}

function trace(ctx: Pen, cluster: Orbit, t: number, index: number, dense: boolean) {
  const { x, y, radius: r, color, angle, members } = cluster;
  const n = members.length;
  const wobble = Math.sin(t * .17 + index);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + wobble * .08);
  const tracks = 23;
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j < tracks; j++) {
    const f = j / (tracks - 1);
    const tilt = Math.sin(f * 4.8 + t * .14 + index) * .34;
    const rx = r * (.77 + f * .44);
    const ry = r * (.72 + .15 * Math.cos(f * 5 + index + t * .16));
    const dx = Math.cos(f * 7 + index) * r * .098;
    ctx.beginPath();
    ctx.ellipse(dx, 0, rx, ry, tilt, 0, tau);
    ctx.lineWidth = j % 6 === 0 ? 1 : .65;
    ctx.strokeStyle = color + (j % 6 === 0 ? '61' : '28');
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  const base = hashName(cluster.label) % 628 / 100;
  for (let j = 0; j < n; j++) {
    const owned = members[j].status === 'Owned';
    const f = (j * .618 + .07) % 1;
    const phase = base + (j / n) * tau + t * (.065 + .025 * f);
    const tilt = Math.sin(f * 4.8 + t * .14 + index) * .34;
    const rx = r * (.77 + f * .44);
    const ry = r * (.72 + .15 * Math.cos(f * 5 + index + t * .16));
    const dx = Math.cos(f * 7 + index) * r * .098;
    const u = Math.cos(phase) * rx, v = Math.sin(phase) * ry;
    if (!dense) {
      ctx.beginPath();
      ctx.ellipse(dx, 0, rx, ry, tilt, phase - .4, phase);
      ctx.strokeStyle = color + '96';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    const size = dense ? 1.25 : Math.max(2.2, Math.min(4, r / 22)) * (owned ? 1.35 : .94);
    light(ctx, dx + u * Math.cos(tilt) - v * Math.sin(tilt), u * Math.sin(tilt) + v * Math.cos(tilt), color, size, owned);
  }
  ctx.restore();
}

function label(ctx: Pen, { x, y, radius, label, members, color }: Orbit) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.max(10, Math.min(15, radius * .2));
  ctx.font = 'bold ' + size + 'px Consolas, monospace';
  ctx.fillStyle = '#f6f1dc';
  ctx.shadowColor = '#020706';
  ctx.shadowBlur = 4;
  ctx.fillText(label, x, y - 6, Math.max(radius * 1.2, 58));
  ctx.font = '12px Consolas, monospace';
  ctx.fillStyle = color;
  ctx.fillText(String(members.length), x, y + 11);
  ctx.shadowBlur = 0;
}

export function paint(ctx: Pen, groups: Orbit[], unknown: Release[], t: number) {
  const { width, height } = ctx.canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, width, height);
  const dense = unknown.length + groups.reduce((sum,g) => sum + g.members.length, 0) > 400;
  for (let i = 0; i < unknown.length; i++) {
    const x = 10 + (width - 20) * ((i * .618 + .07) % 1);
    const y = 16 + (height - 32) * ((i * .279 + .34) % 1) + Math.sin(i + t * .32) * 4;
    light(ctx, x, y, '#798784', dense ? 1 : 1.65, unknown[i].status === 'Owned');
  }
  groups.forEach((g, index) => trace(ctx, g, t, index, dense));
  groups.forEach(g => label(ctx, g));
}
