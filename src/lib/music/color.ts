export function hashName(text: string) {
  let hash = 2166136261;
  for (const c of text) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return hash >>> 0;
}

// Weight populous bins, giving a little more weight to vivid cover colours.
export function prominent(pixels: Uint8ClampedArray) {
  const bins = new Map<number, { n: number; score: number; rgb: number[] }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) ?? { n: 0, score: 0, rgb: [0,0,0] };
    bin.n++;
    bin.score += 1 + (Math.max(r, g, b) - Math.min(r, g, b)) / 35;
    bin.rgb[0] += r;
    bin.rgb[1] += g;
    bin.rgb[2] += b;
    bins.set(key, bin);
  }
  const main = [...bins.values()].sort((a,b) => b.score - a.score)[0];
  return main ? main.rgb.map(v => Math.round(v / main.n)) : null;
}

export function lightText(rgb: number[]) {
  const [r,g,b] = rgb.map(n => n <= 10 ? n / 3294.6 : ((n / 255 + .055) / 1.055) ** 2.4);
  return r * .2126 + g * .7152 + b * .0722 < .18;
}
