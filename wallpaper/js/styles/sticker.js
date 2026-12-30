// Sticker: chunky 3D letters stacked over a sunset full of cut-out stickers.
import { FONT, bare, fit, layout, outExpo, outBack, prog, clamp, lerp, rand } from '../util.js';
import { hex, hsl, css } from '../color.js';
import { lineAlpha } from '../lyrics.js';

/* ---------- sticker artwork, drawn once and reused ---------- */
const art = {
  jeepney(x) {
    const r = (a, b, c, d, q, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, c, d, q); x.fill(); };
    r(30, 70, 340, 26, 10, '#f3f6fb');                       // roof
    r(44, 92, 262, 72, 4, '#142a5c');                        // cabin
    for (let i = 0; i < 5; i++) r(54 + i * 42, 100, 34, 40, 5, i % 2 ? '#8fe3ff' : '#c9f3ff');
    x.fillStyle = '#e8edf6'; x.beginPath(); x.moveTo(300, 92); x.lineTo(352, 92); x.lineTo(372, 150); x.lineTo(300, 164); x.fill();
    x.fillStyle = '#9be8ff'; x.beginPath(); x.moveTo(308, 100); x.lineTo(346, 100); x.lineTo(360, 142); x.lineTo(308, 142); x.fill();
    r(26, 150, 286, 62, 8, '#ff2f6d');                       // body
    r(296, 146, 120, 66, 14, '#ff2f6d');                     // hood
    r(26, 176, 390, 12, 0, '#ffd21f'); r(26, 188, 390, 7, 0, '#23d3c8');
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#fff' : '#ffd21f'; x.beginPath(); x.arc(60 + i * 44, 163, 7, 0, 7); x.fill(); }
    r(408, 158, 18, 50, 5, '#d8dfea'); r(12, 200, 420, 14, 7, '#c9d2e0');
    x.fillStyle = '#fff6b8'; x.beginPath(); x.arc(414, 166, 11, 0, 7); x.fill();
    for (const cx of [104, 344]) {
      x.fillStyle = '#141225'; x.beginPath(); x.arc(cx, 216, 35, 0, 7); x.fill();
      x.fillStyle = '#e6ebf4'; x.beginPath(); x.arc(cx, 216, 18, 0, 7); x.fill();
      x.fillStyle = '#ff2f6d'; x.beginPath(); x.arc(cx, 216, 7, 0, 7); x.fill();
    }
    r(330, 128, 5, 20, 2, '#c9d2e0'); x.fillStyle = '#ffd21f'; x.beginPath(); x.arc(333, 124, 8, 0, 7); x.fill();
  },
  parol(x) {
    const star = (r, r2, f, rot = 0) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + (i * Math.PI) / 5, q = i % 2 ? r2 : r; x.lineTo(220 + Math.cos(a) * q, 160 + Math.sin(a) * q); } x.closePath(); x.fill(); };
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { x.strokeStyle = ['#ff2f6d', '#ffd21f', '#23d3c8'][i % 3]; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(220 + s * 74, 250); x.quadraticCurveTo(220 + s * (70 + i * 8), 300, 220 + s * (58 + i * 11), 340 + (i % 2) * 14); x.stroke(); }
    x.strokeStyle = '#ffd21f'; x.lineWidth = 12; x.beginPath(); x.arc(220, 160, 118, 0, 7); x.stroke();
    star(140, 58, '#23d3c8'); star(116, 48, '#ff2f6d'); star(84, 35, '#ffd21f'); star(46, 19, '#fff');
  },
  planet(x) {
    x.save(); x.translate(220, 180); x.rotate(-0.5);
    const ring = (from, to) => { x.strokeStyle = '#fff3c4'; x.lineWidth = 24; x.beginPath(); x.ellipse(0, 0, 186, 52, 0, from, to); x.stroke(); x.strokeStyle = '#2a49ff'; x.lineWidth = 7; x.beginPath(); x.ellipse(0, 0, 186, 52, 0, from, to); x.stroke(); };
    ring(Math.PI, Math.PI * 2);
    const g = x.createLinearGradient(-90, -90, 90, 90); g.addColorStop(0, '#ffe04a'); g.addColorStop(0.55, '#ff8b2b'); g.addColorStop(1, '#e8255f');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 104, 0, 7); x.fill();
    x.fillStyle = '#ffffff55'; for (const [a, b, c] of [[-40, -44, 20], [30, -20, 11], [-14, 40, 15], [46, 42, 9]]) { x.beginPath(); x.arc(a, b, c, 0, 7); x.fill(); }
    ring(0, Math.PI); x.restore();
  },
  cassette(x) {
    const r = (a, b, c, d, q, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, c, d, q); x.fill(); };
    r(40, 60, 360, 230, 22, '#2a1f6b'); r(62, 80, 316, 142, 12, '#fff3d6'); r(62, 80, 316, 34, 10, '#ff2f6d');
    r(62, 188, 316, 12, 0, '#ffd21f'); r(62, 200, 316, 12, 0, '#23d3c8'); r(120, 128, 200, 54, 27, '#2a1f6b');
    for (const cx of [156, 284]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, 155, 20, 0, 7); x.fill(); x.fillStyle = '#2a1f6b'; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; x.beginPath(); x.arc(cx + Math.cos(a) * 12, 155 + Math.sin(a) * 12, 4, 0, 7); x.fill(); } }
    x.fillStyle = '#4335a0'; x.beginPath(); x.moveTo(120, 290); x.lineTo(138, 238); x.lineTo(302, 238); x.lineTo(320, 290); x.fill();
  },
  garden(x) {
    const leaf = (px, py, a, l, f) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = f; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.5, -l * 0.26, l, 0); x.quadraticCurveTo(l * 0.5, l * 0.26, 0, 0); x.fill(); x.restore(); };
    for (let i = 0; i < 15; i++) leaf(110 + i * 24, 350, -Math.PI * (0.12 + 0.76 * rand(i + 4)), 120 + rand(i + 40) * 130, ['#0f8f5f', '#36c26a', '#9be23c', '#0b6b62'][i % 4]);
    const flower = (px, py, r, f, c, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; x.fillStyle = f; x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.62, py + Math.sin(a) * r * 0.62, r * 0.52, r * 0.36, a, 0, 7); x.fill(); } x.fillStyle = c; x.beginPath(); x.arc(px, py, r * 0.32, 0, 7); x.fill(); };
    flower(130, 270, 62, '#ff2f6d', '#ffd21f', 6); flower(250, 214, 74, '#ffd21f', '#e8255f', 8); flower(372, 262, 66, '#23d3c8', '#fff', 6);
    flower(196, 330, 48, '#fff', '#ff8b2b', 7); flower(318, 334, 54, '#b36bff', '#ffd21f', 6); flower(436, 336, 46, '#ff8b2b', '#2a1f6b', 7);
  },
};
const SIZE = { jeepney: [440, 270], parol: [440, 380], planet: [440, 360], cassette: [440, 340], garden: [510, 380] };
const made = {};
function sticker(name, image) {
  const key = image ? 'cover' : name;
  if (made[key] && made[key].from === image) return made[key];
  const [w, h] = image ? [360, 360] : SIZE[name], pad = 26;
  const flat = document.createElement('canvas');
  flat.width = w + pad * 2; flat.height = h + pad * 2;
  let x = flat.getContext('2d');
  x.translate(pad, pad);
  if (image) { x.beginPath(); x.roundRect(10, 10, 340, 340, 14); x.clip(); x.drawImage(image, 10, 10, 340, 340); } else art[name](x);
  // White paper edge around the shape, then a soft shadow.
  const out = document.createElement('canvas');
  out.width = flat.width; out.height = flat.height;
  x = out.getContext('2d');
  const edge = document.createElement('canvas');
  edge.width = flat.width; edge.height = flat.height;
  const e = edge.getContext('2d');
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; e.drawImage(flat, Math.cos(a) * 9, Math.sin(a) * 9); }
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = '#fffaf0';
  e.fillRect(0, 0, edge.width, edge.height);
  x.shadowColor = 'rgba(20,0,50,.42)'; x.shadowBlur = 16; x.shadowOffsetY = 9;
  x.drawImage(edge, 0, 0);
  x.shadowColor = 'transparent';
  x.drawImage(flat, 0, 0);
  out.from = image;
  return (made[key] = out);
}

/* ---------- letters ---------- */
let glyphs = new Map();
function glyph(ch, size, face, side) {
  size = Math.max(12, Math.round(size));
  const key = size + face.join() + side + ch;
  let g = glyphs.get(key);
  if (g) return g;
  if (glyphs.size > 260) glyphs = new Map();
  const depth = Math.max(3, Math.round(size * 0.085)), pad = Math.round(size * 0.3);
  g = document.createElement('canvas');
  const x = g.getContext('2d'), font = FONT.chunky(size);
  x.font = font;
  const w = x.measureText(ch).width;
  g.width = Math.ceil(w) + pad * 2; g.height = Math.ceil(size * 1.25) + pad * 2; g.pad = pad;
  x.font = font;
  x.textBaseline = 'middle';
  const y = g.height / 2;
  x.shadowColor = 'rgba(30,0,60,.4)'; x.shadowBlur = size * 0.16; x.shadowOffsetX = size * 0.07; x.shadowOffsetY = size * 0.12;
  x.fillStyle = side;
  x.fillText(ch, pad + depth, y + depth);
  x.shadowColor = 'transparent';
  for (let d = depth; d > 0; d--) x.fillText(ch, pad + d * 0.8, y + d);
  const f = x.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.4);
  f.addColorStop(0, face[0]); f.addColorStop(1, face[1]);
  x.fillStyle = f;
  x.fillText(ch, pad, y);
  glyphs.set(key, g);
  return g;
}

// Short words share a small row; a longer word gets a big row of its own.
function pages(line) {
  const rows = [];
  let small = [];
  line.words.forEach((w, i) => {
    const last = i === line.words.length - 1, len = bare(w.text).length;
    if (len >= 5 || last) {
      if (small.length) rows.push({ big: false, words: small });
      rows.push({ big: true, words: [w] });
      small = [];
    } else {
      small.push(w);
      if (small.length === 4) { rows.push({ big: false, words: small }); small = []; }
    }
  });
  const out = [];
  while (rows.length) out.push(rows.splice(0, rows.length === 5 ? 3 : 4));
  return out.map((r) => ({ rows: r, t: r[0].words[0].t }));
}

export default {
  id: 'sticker',
  palette(h) {
    if (!h) return { bg: ['#4a17b8', '#b81fa6', '#f0357a', '#ff8f5a'].map(hex), big: ['#e2ccff', '#9a63ff'], bigSide: '#4b1fae', a: ['#7dfff4', '#12d3dd'], aSide: '#0a6f94', b: ['#ff6fae', '#ff1f78'], bSide: '#8d0c4c' };
    const pair = (hue, s, l, d) => [css(hsl(hue, s, l)), css(hsl(hue, s, l - d))];
    return {
      bg: [hsl(h[0] - 14, 0.72, 0.26), hsl(h[0], 0.72, 0.42), hsl((h[0] * 2 + h[1]) / 3, 0.72, 0.5), hsl(h[1], 0.85, 0.62)],
      big: pair(h[0] + 14, 0.95, 0.92, 0.18), bigSide: css(hsl(h[0], 0.7, 0.24)),
      a: pair(h[0] + 170, 0.95, 0.76, 0.2), aSide: css(hsl(h[0] + 175, 0.8, 0.22)),
      b: pair(h[1], 0.98, 0.78, 0.18), bSide: css(hsl(h[1], 0.8, 0.22)),
    };
  },
  background: (pal) => ({ colors: pal.bg, flow: 0.24, scale: 1.1, shade: 0.12 }),
  draw({ x, W, H, t, real, line, pal, cover }) {
    const tall = H > W, u = Math.min(W, H);
    const items = tall
      ? [['jeepney', 0.2, 0.1, 0.6, -0.12], ['garden', 0.8, 0.93, 0.78, 0.04], ['planet', 0.1, 0.85, 0.42, 0.1], ['parol', 0.87, 0.17, 0.42, 0.1]]
      : [['parol', 0.1, 0.24, 0.46, -0.1], ['jeepney', 0.17, 0.83, 0.62, -0.07], ['garden', 0.87, 0.86, 0.72, 0.05], ['planet', 0.89, 0.2, 0.4, 0.12]];
    items.forEach(([name, fx, fy, fs, rot], i) => {
      const s = sticker(name, i === 0 && cover ? cover : null), w = u * fs * (s.from ? 0.8 : 1), h = (w * s.height) / s.width;
      x.save();
      x.translate(W * fx + Math.sin(real * 0.31 + i * 2) * u * 0.016, H * fy + Math.sin(real * 0.47 + i * 1.7) * u * 0.02);
      x.rotate(rot + Math.sin(real * 0.37 + i) * 0.045);
      x.drawImage(s, -w / 2, -h / 2, w, h);
      x.restore();
    });
    // Drifting paper bits.
    const bits = ['#ffd21f', '#23d3c8', '#fff6e2', '#ff2f6d', '#2a49ff'];
    for (let i = 0; i < 26; i++) {
      const px = ((rand(i) + real * 0.004 * (0.4 + rand(i + 60))) % 1) * W, py = ((rand(i + 200) + real * 0.012 * (0.4 + rand(i + 90))) % 1.1) * H - H * 0.05;
      const s = u * (0.007 + rand(i + 300) * 0.012);
      x.save();
      x.translate(px, py);
      x.rotate(real * (rand(i + 7) - 0.5) + i);
      x.scale(1, Math.cos(real * 0.8 + i));
      x.fillStyle = bits[i % 5];
      x.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
      x.restore();
    }
    if (!line) return;

    const list = (line.stack ||= pages(line));
    let pi = 0;
    while (pi + 1 < list.length && list[pi + 1].t <= t) pi++;
    const page = list[pi], alpha = lineAlpha(line, t);
    if (alpha <= 0) return;
    const boxW = W * (tall ? 0.86 : 0.58), smallH = H * (tall ? 0.055 : 0.1), bigH = H * (tall ? 0.13 : 0.235);
    const rows = page.rows.map((r) => {
      const text = r.words.map((w) => bare(w.text)).join(' ').toUpperCase();
      const size = r.big ? fit(text, FONT.chunky, boxW, bigH) : fit(text, FONT.chunky, boxW * 0.72, smallH);
      return { ...r, text, size };
    });
    // Only lay out rows that have started, so the stack climbs as it grows.
    const heights = rows.map((r) => r.size * (r.big ? 1.02 : 1.12) * outExpo(prog(t, r.words[0].t - 0.05, 0.45)));
    const total = heights.reduce((a, b) => a + b, 0);
    x.save();
    x.translate(W * (tall ? 0.5 : 0.54), H * 0.48);
    x.scale(1 + 0.02 * Math.sin(real * 0.4), 1 + 0.02 * Math.sin(real * 0.4));
    let y = -total / 2, smalls = 0;
    rows.forEach((r, ri) => {
      const mid = y + heights[ri] / 2;
      y += heights[ri];
      if (t < r.words[0].t) return;
      const face = r.big ? [pal.big, pal.bigSide] : smalls++ % 2 ? [pal.b, pal.bSide] : [pal.a, pal.aSide];
      const lay = layout(r.text, FONT.chunky(r.size)), tilt = [-0.075, -0.1, 0.05, 0.075][(ri + line.i) % 4] * (r.big ? 1 : 0.7);
      x.save();
      x.translate((ri % 2 ? 0.025 : -0.03) * W, mid);
      x.transform(1, tilt, -0.05, 1, 0, 0);
      let k = 0;
      for (const w of r.words) {
        const ls = layout(bare(w.text).toUpperCase(), FONT.chunky(r.size)).letters, step = Math.min(0.06, ((w.end - w.t) * 0.8) / ls.length);
        for (let i = 0; i < ls.length; i++, k++) {
          const p = prog(t, w.t + i * step, 0.26), l = lay.letters[k];
          if (p <= 0 || !l) continue;
          const g = glyph(l.ch, r.size, face[0], face[1]);
          const bulge = 1 + (r.big ? 0.1 : 0) * (1 - Math.abs((l.x / lay.width) * 2 - 1) * 1.2) * 0.4, s = lerp(1.7, 1, outBack(p)) * bulge;
          const settle = Math.sin(real * 1.1 + k * 0.7 + ri) * r.size * 0.008;
          x.save();
          x.translate(l.x + l.w / 2 - lay.width / 2, settle);
          x.scale(s, s);
          x.globalAlpha = clamp(p * 4) * alpha;
          x.drawImage(g, -l.w / 2 - g.pad, -g.height / 2);
          x.restore();
        }
        k++; // the space
      }
      x.restore();
    });
    x.restore();
    x.globalAlpha = 1;
  },
};
