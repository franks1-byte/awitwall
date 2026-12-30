// Lawom ("deep"): one word at a time; the ones already sung sink away into the distance.
import { FONT, bare, measure, outExpo, outCubic, prog, clamp, rand } from '../util.js';
import { hex, hsl, css } from '../color.js';
import { at, lineAlpha } from '../lyrics.js';

const PX = 260;
let cache = new Map();
function sprite(text, color, blur) {
  const key = blur + color + text;
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 60) cache = new Map();
  const pad = 30 + blur * 3;
  c = document.createElement('canvas');
  c.width = Math.ceil(measure(text, FONT.heavy(PX))) + pad * 2;
  c.height = Math.ceil(PX * 1.1) + pad * 2;
  c.pad = pad;
  const x = c.getContext('2d');
  if (blur) x.filter = `blur(${blur}px)`;
  x.font = FONT.heavy(PX);
  x.fillStyle = color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2);
  cache.set(key, c);
  return c;
}

export default {
  id: 'lawom',
  palette(h) {
    if (!h) return { bg: ['#1f0314', '#b8003a', '#f01a50', '#ffb3b4'].map(hex), ink: '#ffe6ef', ray: '#ffd3df' };
    return {
      bg: [hsl(h[0], 0.8, 0.06), hsl(h[0], 0.9, 0.3), hsl(h[0] + 6, 0.85, 0.46), hsl(h[1], 0.75, 0.74)],
      ink: css(hsl(h[0], 0.9, 0.95)), ray: css(hsl(h[0], 0.9, 0.88)),
    };
  },
  background: (pal) => ({ colors: pal.bg, flow: 0.86, scale: 0.75, shade: 0.5 }),
  draw({ x, W, H, t, song, pal }) {
    const words = song.words, now = at(words, t);
    if (now < 0) return;
    const alpha = lineAlpha(words[now].line, t);
    if (alpha <= 0) return;
    const tall = H > W;
    const base = Math.min(H * 0.23, W * 0.26);
    const cx = W / 2, floor = H * (tall ? 0.54 : 0.56), sky = H * (tall ? 0.33 : 0.26);

    for (let i = Math.max(0, now - 5); i <= now; i++) {
      const w = words[i], text = bare(w.text);
      let depth = 0;
      for (let j = i + 1; j <= now; j++) depth += outExpo(prog(t, words[j].t, 0.42));
      if (depth > 4.6) continue;
      const p = prog(t, w.t, 0.34), e = outExpo(p);
      const size = Math.min(base, (W * 0.84) / (measure(text, FONT.heavy(100)) / 100));
      const k = Math.pow(0.4, depth);
      const scale = (size / PX) * k * (1 + 1.1 * (1 - e));
      const side = (rand(w.k * 7 + 3) - 0.5) * 0.36 * W;
      const px = cx + side * (1 - k) * (0.35 + k);
      const py = sky + (floor - sky) * k + (1 - e) * H * 0.16;

      // Rays that shoot up from below while the word lands.
      if (p < 1 && i === now) {
        const rays = sprite(text, pal.ray, 14);
        x.globalCompositeOperation = 'screen';
        for (let r = 0; r < 9; r++) {
          const q = r / 8, sx = (size / PX) * (1 + q * 1.1), sy = (size / PX) * (1 + q * 3.6);
          x.globalAlpha = 0.26 * (1 - outCubic(p)) * (1 - q * 0.75) * alpha;
          const w2 = rays.width * sx, h2 = rays.height * sy;
          x.drawImage(rays, cx - w2 / 2, floor + (1 - e) * H * 0.1 - h2 * 0.24, w2, h2);
        }
        x.globalCompositeOperation = 'source-over';
      }
      const soft = depth > 1.4 || p < 0.45 ? 5 : 0;
      const s = sprite(text, pal.ink, soft);
      x.globalAlpha = clamp(p * 3) * alpha * (depth > 0 ? clamp(0.86 - depth * 0.17) : 1);
      const w2 = s.width * scale, h2 = s.height * scale;
      x.drawImage(s, px - w2 / 2, py - h2 / 2, w2, h2);
    }
    x.globalAlpha = 1;
  },
};
