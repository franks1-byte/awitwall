// Karatula ("signboard"): each phrase becomes its own small poster.
import { FONT, bare, measure, fit, layout, outExpo, outBack, outCubic, prog, clamp, lerp, rand } from '../util.js';
import { hex, hsl, css, mix, contrast } from '../color.js';
import { at, lineAlpha } from '../lyrics.js';
import { picture } from '../pictures.js';

// The colour panel is one four-cornered shape that morphs from scene to scene.
const PANEL = {
  giant: [[0, 1.02], [1, 1.02], [1, 1.1], [0, 1.1]],
  scatter: [[0, -0.1], [1, -0.1], [1, -0.02], [0, -0.02]],
  arc: [[1.02, 0], [1.1, 0], [1.1, 1], [1.02, 1]],
  split: [[0, 0], [1, 0], [1, 1], [0, 1]],
  band: [[0, 0.36], [1, 0.2], [1, 1.02], [0, 1.02]],
  fall: [[0, 0], [1, 0], [1, 0.44], [0, 0.54]],
};
PANEL.band2 = [[0, -0.02], [1, -0.02], [1, 0.82], [0, 0.64]];

function scenes(song) {
  const out = [];
  for (const line of song.lines) {
    let part = [];
    const flush = () => { if (part.length) out.push({ words: part, t: part[0].t, line }); part = []; };
    for (const w of line.words) {
      const len = bare(w.text).length;
      if (len >= 5 && part.length === 0 && w.end - w.t > 0.3) { part = [w]; flush(); continue; }
      if (part.length && (part.length === 3 || part.reduce((n, p) => n + p.text.length, 0) + len > 15) && w.t - part[0].t > 0.45) flush();
      part.push(w);
    }
    flush();
  }
  let prev = '';
  out.forEach((s, i) => {
    const text = s.words.map((w) => bare(w.text)).join(' '), one = s.words.length === 1;
    const pool = one ? (text.length <= 6 ? ['giant', 'band', 'scatter', 'split'] : ['split', 'scatter', 'band2', 'fall']) : ['arc', 'band', 'fall', 'band2'];
    let kind = pool[Math.floor(rand(i * 13 + text.length) * pool.length)];
    if (kind === prev) kind = pool[(pool.indexOf(kind) + 1) % pool.length];
    if (kind === 'split' && text.length < 4) kind = 'giant';
    prev = kind;
    Object.assign(s, { i, kind, text });
  });
  return out;
}

// One letter arriving: slides in from the left with a short smear.
function letter(x, ch, px, py, a, size, from, to) {
  if (a <= 0) return;
  if (a >= 1) { x.fillStyle = css(to); x.fillText(ch, px, py); return; }
  const base = x.globalAlpha, back = (1 - outCubic(a)) * size * 0.22;
  x.fillStyle = css(mix(from, to, a));
  for (let k = 0; k < 4; k++) {
    x.globalAlpha = base * a * 0.42;
    x.fillText(ch, px + back * (k / 2 - 0.6), py);
  }
  x.globalAlpha = base;
}
// When letter i of a scene appears.
function when(s, wi, i, n) {
  const w = s.words[wi];
  return w.t + (i / n) * Math.min(0.32, (w.end - w.t) * 0.7);
}
function lettersOf(s) {
  return s.words.flatMap((w, wi) => {
    const ls = layout(bare(w.text), '100px x').letters;
    return ls.map((l, i) => ({ ch: l.ch, t: when(s, wi, i, ls.length), wi }));
  });
}

// Writes the scene's words on one straight row, centred on 0,0.
function row(x, s, t, maxW, maxH, pal) {
  const size = fit(s.text, FONT.poster, maxW, maxH);
  const lay = layout(s.text, FONT.poster(size)), times = lettersOf(s);
  x.font = FONT.poster(size);
  let k = 0;
  for (const l of lay.letters) {
    if (l.ch === ' ') continue;
    const at2 = times[Math.min(k++, times.length - 1)].t;
    letter(x, l.ch, l.x - lay.width / 2, size * 0.32, prog(t, at2, 0.16), size, pal.tint, pal.ink);
  }
  return size;
}

const draw = {
  giant(x, W, H, s, t, pal) {
    const ls = lettersOf(s), grow = 1.0 / Math.max(1, ls.length - 1);
    const sizeOf = (i) => 1 + (s.i % 2 ? 1 - i * grow : i * grow) * 0.75;
    let w1 = 0, tallest = 0;
    ls.forEach((l, i) => { w1 += measure(l.ch, FONT.poster(100)) * sizeOf(i); tallest = Math.max(tallest, sizeOf(i)); });
    const k = Math.min((W * 0.86) / w1, (H * 0.92) / (tallest * 100)) * 100;
    let px = W / 2 - (w1 * k) / 200;
    const base = H / 2 + k * tallest * 0.33;
    ls.forEach((l, i) => {
      const size = k * sizeOf(i), e = prog(t, l.t, 0.3);
      x.font = FONT.poster(size);
      if (e > 0) letter(x, l.ch, px, base + (1 - outBack(e)) * size * 0.25, clamp(e * 2), size, pal.tint, pal.ink);
      px += measure(l.ch, FONT.poster(size));
    });
  },
  split(x, W, H, s, t, pal) {
    const ls = lettersOf(s), half = Math.ceil(ls.length / 2), rows = [ls.slice(0, half), ls.slice(half)];
    const sizes = rows.map((r) => fit(r.map((l) => l.ch).join(''), FONT.poster, W * 0.94, H * 0.62));
    const total = (sizes[0] + sizes[1]) * 0.72;
    let y = H / 2 - total / 2;
    rows.forEach((r, ri) => {
      const size = sizes[ri], text = r.map((l) => l.ch).join(''), lay = layout(text, FONT.poster(size));
      y += size * 0.72;
      x.font = FONT.poster(size);
      const x0 = ri ? W * 0.97 - lay.width : W * 0.03;
      lay.letters.forEach((l, i) => letter(x, l.ch, (W * 0.94 > lay.width * 1.25 ? W / 2 - lay.width / 2 : x0) + l.x, y - size * 0.02, prog(t, r[i].t, 0.2), size, pal.tint, pal.ink));
    });
  },
  band(x, W, H, s, t, pal) {
    x.translate(W / 2, H * 0.62);
    x.rotate(Math.atan(((PANEL.band[1][1] - PANEL.band[0][1]) * H) / W));
    row(x, s, t, W * 0.8, H * 0.3, pal);
  },
  band2(x, W, H, s, t, pal) {
    x.translate(W / 2, H * 0.4);
    x.rotate(Math.atan(((PANEL.band2[2][1] - PANEL.band2[3][1]) * H) / W));
    row(x, s, t, W * 0.8, H * 0.32, pal);
  },
  arc(x, W, H, s, t, pal, real) {
    const size = Math.min(fit(s.text, FONT.poster, W * 0.62, H * 0.2), H * 0.2), font = FONT.poster(size);
    const lay = layout(s.text, font), times = lettersOf(s), R = Math.max(lay.width * 0.75, H * 0.5);
    x.font = font;
    let k = 0;
    for (const l of lay.letters) {
      if (l.ch === ' ') continue;
      const tm = times[Math.min(k++, times.length - 1)].t, a = (l.x + l.w / 2 - lay.width / 2) / R;
      x.save();
      x.translate(W / 2 + Math.sin(a) * R, H * 0.56 + R - Math.cos(a) * R);
      x.rotate(a);
      letter(x, l.ch, -l.w / 2, 0, prog(t, tm, 0.18), size, pal.tint, pal.ink);
      x.restore();
    }
    const big = Math.min(W, H);
    for (const [fx, fy, fs, dir] of [[0.17, 0.24, 0.62, 1], [0.84, 0.74, 0.7, -1], [0.22, 0.8, 0.36, -1]]) {
      const e = prog(t, s.t, 0.45);
      x.save();
      x.translate(W * fx, H * fy);
      x.rotate(dir * (real * 0.5 + (1 - outExpo(e)) * 2.5));
      const r = big * fs * 0.24 * Math.max(0.01, outBack(e));
      x.fillStyle = css(pal.ink);
      for (let i = 0; i < 6; i++) {
        x.rotate(Math.PI / 3);
        x.beginPath();
        x.moveTo(-r * 0.05, 0);
        x.quadraticCurveTo(-r * 0.24, -r * 0.7, -r * 0.13, -r * 0.92);
        x.quadraticCurveTo(0, -r * 1.06, r * 0.13, -r * 0.92);
        x.quadraticCurveTo(r * 0.24, -r * 0.7, r * 0.05, 0);
        x.fill();
      }
      x.restore();
    }
  },
  scatter(x, W, H, s, t, pal) {
    const ls = lettersOf(s), n = ls.length;
    const size = fit(s.text, FONT.poster, W * 0.7, H * 0.32), lay = layout(s.text, FONT.poster(size));
    const loose = outExpo(prog(t, Math.max(s.t + 0.25, s.words.at(-1).end - 0.15), 0.7));
    const pts = ls.map((l, i) => {
      const hx = W / 2 - lay.width / 2 + lay.letters[i].x + lay.letters[i].w / 2, hy = H * 0.5;
      const far = W * (0.1 + 0.8 * ((i + 0.5) / n));
      return [lerp(hx, far, loose), hy + loose * (i % 2 ? 1 : -1) * H * (0.13 + rand(s.i * 9 + i) * 0.13), (rand(s.i * 5 + i) - 0.5) * 1.1 * loose];
    });
    if (loose > 0.02) {
      x.strokeStyle = css(pal.ink, 0.35 * loose);
      x.lineWidth = Math.max(1, H * 0.0016);
      x.setLineDash([H * 0.008, H * 0.008]);
      x.beginPath();
      pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
      x.stroke();
      x.setLineDash([]);
    }
    x.font = FONT.poster(size);
    ls.forEach((l, i) => {
      x.save();
      x.translate(pts[i][0], pts[i][1]);
      x.rotate(pts[i][2]);
      letter(x, l.ch, -lay.letters[i].w / 2, size * 0.32, prog(t, l.t, 0.16), size, pal.tint, pal.ink);
      x.restore();
    });
  },
  fall(x, W, H, s, t, pal, real, prevScene) {
    // Letters of the scene before drop out of the panel.
    if (prevScene && s.t - prevScene.t < 6) {
      const size = fit(prevScene.text, FONT.poster, W * 0.5, H * 0.16), lay = layout(prevScene.text, FONT.poster(size)), age = t - s.t;
      x.font = FONT.poster(size);
      x.fillStyle = css(pal.ink);
      lay.letters.forEach((l, i) => {
        if (l.ch === ' ') return;
        const d = Math.max(0, age - rand(s.i + i * 3) * 0.16);
        const y = H * 0.6 + H * 1.5 * d * d - H * 0.12 * d;
        if (y > H * 1.2) return;
        x.save();
        x.translate(W / 2 - lay.width / 2 + l.x + l.w / 2 + (rand(i + s.i) - 0.5) * W * 0.2 * d, y);
        x.rotate((rand(i * 7 + s.i) - 0.5) * 7 * d);
        x.fillText(l.ch, -l.w / 2, size * 0.32);
        x.restore();
      });
    }
    x.translate(W / 2, H * 0.27);
    x.rotate(Math.atan(((PANEL.fall[2][1] - PANEL.fall[3][1]) * H) / W));
    row(x, s, t, W * 0.8, H * 0.26, pal);
  },
};

export default {
  id: 'karatula',
  palette(h) {
    if (!h) return { bg: ['#efd2c6', '#ecdf9d', '#cfe889', '#8fe07c'].map(hex), ink: hex('#1c00ff'), tint: hex('#8a35c9'), panel: hex('#f8e70b') };
    const panel = hsl(h[0], 0.95, 0.6);
    let ink = hsl(h[0] + 190, 1, 0.34);
    for (let l = 0.3; contrast(ink, panel) < 4.5 && l > 0.04; l -= 0.04) ink = hsl(h[0] + 190, 1, l);
    return {
      bg: [hsl(h[1], 0.6, 0.88), hsl(h[1] + 12, 0.6, 0.82), hsl(h[0], 0.6, 0.8), hsl(h[0] - 12, 0.65, 0.72)],
      ink, tint: mix(ink, panel, 0.45), panel,
    };
  },
  background: (pal) => ({ colors: pal.bg, flow: 0.4, scale: 0.6, shade: 0.04 }),
  draw({ x, W, H, t, real, song, pal }) {
    const list = (song.scenes ||= scenes(song)), i = at(list, t);
    if (i < 0) return;
    const s = list[i], before = list[i - 1], alpha = lineAlpha(s.line, t);
    const m = outExpo(prog(t, s.t, 0.45)), A = PANEL[before ? before.kind : 'giant'], B = PANEL[s.kind];
    const pts = B.map((p, k) => [lerp(A[k][0], p[0], m) * W, lerp(A[k][1], p[1], m) * H]);
    x.globalAlpha = alpha;
    x.fillStyle = css(pal.panel);
    x.beginPath();
    pts.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.fill();
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    x.save();
    draw[s.kind](x, W, H, s, t, pal, real, before);
    x.restore();
    const pic = s.words.map((w) => [picture(w.text), w]).find((p) => p[0]);
    if (pic && s.kind !== 'arc') {
      const e = prog(t, pic[1].t + 0.1, 0.4), size = Math.min(W, H) * 0.13;
      if (e > 0) {
        x.globalAlpha = clamp(e * 3) * alpha;
        x.font = `${size * outBack(e)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillStyle = '#000';
        x.fillText(pic[0], W * (s.kind === 'fall' ? 0.86 : 0.88), H * (s.kind === 'fall' ? 0.78 : 0.13));
      }
    }
    x.globalAlpha = 1;
  },
};
