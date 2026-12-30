// Colour helpers, plus the palette that is pulled from the album cover.
export function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const css = (c, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const luma = (c) => 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2;
export const contrast = (a, b) => { const x = luma(a), y = luma(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

export function toHsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const f = (n) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

// The two strongest hues of a cover, or null when the cover has no real colour.
export async function readCover(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, 40, 40);
  const px = x.getImageData(0, 0, 40, 40).data;
  const bins = new Array(24).fill(0);
  let total = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [h, s, l] = toHsl([px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]);
    const w = s * (1 - Math.abs(2 * l - 1));
    total += w;
    bins[Math.floor(h / 15) % 24] += w;
  }
  if (total / 1600 < 0.06) return { img, hues: null };
  const score = (i) => bins[i] + 0.5 * (bins[(i + 1) % 24] + bins[(i + 23) % 24]);
  let a = 0;
  for (let i = 1; i < 24; i++) if (score(i) > score(a)) a = i;
  let b = -1;
  for (let i = 0; i < 24; i++) {
    const far = Math.min((i - a + 24) % 24, (a - i + 24) % 24);
    if (far >= 3 && (b < 0 || score(i) > score(b))) b = i;
  }
  const h1 = a * 15 + 7;
  const h2 = b >= 0 && score(b) > score(a) * 0.12 ? b * 15 + 7 : h1 + 45;
  return { img, hues: [h1, h2] };
}
