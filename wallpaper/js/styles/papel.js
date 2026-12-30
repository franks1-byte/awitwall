// Papel ("paper"): a line typed on paper, with the key word circled by hand.
import { FONT, bare, measure, fit, layout, outExpo, outCubic, outBack, prog, clamp, rand, inOut } from '../util.js';
import { hex, hsl, css } from '../color.js';
import { at, lineAlpha } from '../lyrics.js';
import { picture } from '../pictures.js';

function plan(line, W, H) {
  const key = W + 'x' + H;
  if (line.papel?.key === key) return line.papel;
  const maxW = W * (H > W ? 0.8 : 0.74);
  let size = H > W ? W * 0.105 : H * 0.092;
  const longest = line.words.reduce((a, w) => (w.text.length > a.length ? w.text : a), '');
  size = Math.min(size, fit(longest, FONT.slant, maxW, size));
  const font = FONT.slant(size), space = measure(' ', font) * 1.1;
  const rows = [[]];
  let x = 0;
  for (const w of line.words) {
    const width = measure(w.text, font);
    if (x && x + width > maxW) { rows.push([]); x = 0; }
    rows.at(-1).push({ w, x, width });
    x += width + space;
  }
  // The word worth circling: one with a picture, else the longest, later ones first.
  let key2 = null, best = 0;
  for (const w of line.words) {
    const b = bare(w.text), s = b.length + (picture(b) ? 9 : 0) + w.wi * 0.2;
    if (b.length > 2 && s >= best) { best = s; key2 = w; }
  }
    // One picture per line of a kind, above the first row or below the last.
  const pics = [];
  rows.forEach((row, ri) => row.forEach(({ w }) => {
    const pic = picture(w.text);
    if (pic && !pics.some((m) => m.pic === pic)) pics.push({ w, pic, above: ri === 0 });
  }));
  return (line.papel = { key, rows, size, font, pics, star: key2 });
}

const dark = (line) => Math.floor(line.i / 3) % 2 === 1;

export default {
  id: 'papel',
  palette(h) {
    const a = h ? hsl(h[0], 0.62, 0.42) : hex('#2f9b84'), a2 = h ? hsl(h[0], 0.6, 0.66) : hex('#57cfb0');
    const b = h ? hsl(h[1], 0.7, 0.8) : hex('#f3b6e4');
    return {
      light: [hex('#f7ebda'), hex('#efe2cf'), hex('#f5ead9'), hex('#e5d5bf')],
      night: [hex('#2b2828'), hex('#1b1a1a'), hex('#242222'), hex('#383432')],
      ink: '#2a1218', accent: css(a), accentNight: css(a2), key: css(b),
    };
  },
  background(pal, { line }) {
    return { colors: line && dark(line) ? pal.night : pal.light, flow: 0.8, scale: 0.7, shade: 0.07 };
  },
  draw({ x, W, H, t, real, song, line, pal }) {
    const night = line ? dark(line) : false;
    const ink = night ? pal.accentNight : pal.ink, accent = night ? pal.accentNight : pal.accent;
    const u = Math.min(W, H) / 100;

    // Four-pointed star that leans in from the left edge.
    x.save();
    x.translate(-u * 2, H * 0.5);
    x.rotate(Math.sin(real * 0.2) * 0.05);
    const r = Math.min(H * 0.42, W * 0.3) * (1 + Math.sin(real * 0.5) * 0.03);
    x.beginPath();
    x.moveTo(0, -r);
    x.quadraticCurveTo(r * 0.14, -r * 0.14, r * 0.62, 0);
    x.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
    x.closePath();
    x.globalAlpha = night ? 0.5 : 0.62;
    x.fillStyle = accent;
    x.fill();
    x.restore();
    x.globalAlpha = 1;
    if (!line) return;

    const p = plan(line, W, H), alpha = lineAlpha(line, t);
    if (alpha <= 0) return;
    const pics = p.pics, wi = at(line.words, t), current = line.words[Math.max(0, wi)];
    const lh = p.size * 1.32, top = H * 0.5 - ((p.rows.length - 1) * lh) / 2;
    const left = W * (H > W ? 0.1 : 0.15);

    // Loose pen strokes, reshuffled on every word.
    const born = prog(t, current.t, 0.5);
    x.strokeStyle = ink;
    x.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const s = current.k * 31 + i, ang = (i / 11) * Math.PI * 2 + rand(s) * 0.5;
      const d = (0.36 + rand(s + 500) * 0.2) * (1 + 0.08 * outCubic(born));
      const len = u * (1.6 + rand(s + 900) * 3) * (1 - outCubic(born) * 0.7);
      const px = W / 2 + Math.cos(ang) * W * d, py = H / 2 + Math.sin(ang) * H * d;
      x.globalAlpha = 0.55 * (1 - born) * alpha;
      x.lineWidth = u * 0.16;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(ang) * len * 0.6 + u * 0.5, py + Math.sin(ang) * len * 0.6, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      x.stroke();
    }

    const jump = H * 0.02 * (1 - outExpo(prog(t, line.t, 0.35)));
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left';
    p.rows.forEach((row, ri) => {
      const y = top + ri * lh + p.size * 0.35 + jump;
      for (const it of row) {
        const w = it.w, wx = left + it.x;
        if (t < w.t) continue;
        const isKey = w === p.star, dur = Math.min(0.3, Math.max(0.12, (w.end - w.t) * 0.75));
        const typed = prog(t, w.t, dur), done = t >= w.end - 0.02 || typed >= 1;

        // Handwritten echo of the word above and below the line.
        if (w === current && bare(w.text).length > 2) {
          const roomAbove = !pics.some((m) => m.w === w && m.above), roomBelow = !pics.some((m) => m.w === w && !m.above);
          const g = prog(t, w.t, 0.75), a = Math.sin(Math.min(1, g * 1.15) * Math.PI) * alpha;
          if (a > 0) {
            x.fillStyle = ink;
            x.font = FONT.script(p.size * 1.5);
            x.globalAlpha = a * 0.24;
            if (roomAbove) x.fillText(bare(w.text), wx - p.size * 0.2, top - p.size * 1.15 - g * u * 2);
            x.font = FONT.script(p.size * 1.05);
            x.globalAlpha = a * 0.6;
            if (roomBelow) x.fillText(bare(w.text), wx, top + (p.rows.length - 1) * lh + p.size * 1.75 + g * u);
          }
        }

        const lay = (it.lay ||= layout(w.text, p.font)), n = lay.letters.length, shown = Math.ceil(typed * n);
        x.font = p.font;
        x.globalAlpha = alpha;
        x.fillStyle = done ? (night && isKey ? pal.key : ink) : accent;
        x.fillText(lay.letters.slice(0, shown).map((l) => l.ch).join(''), wx, y);
        if (!done) {
          const edge = lay.letters[Math.min(n - 1, shown)].x;
          x.fillStyle = night ? pal.key : pal.ink;
          x.fillRect(wx + edge, y - p.size * 0.74, Math.min(p.size * 0.8, it.width - edge + p.size * 0.1), p.size * 0.84);
        }

        if (isKey) {
          const c = inOut(prog(t, w.t + dur * 0.8, 0.5));
          if (c > 0) {
            const ex = wx + it.width / 2, ey = y - p.size * 0.3, a = it.width * 0.6 + p.size * 0.12, b = p.size * 0.64;
            x.strokeStyle = night ? pal.key : ink;
            x.lineWidth = Math.max(1, p.size * 0.018);
            x.globalAlpha = 0.75 * alpha;
            x.beginPath();
            const steps = Math.ceil(90 * c);
            for (let s = 0; s <= steps; s++) {
              const th = -2.4 + (s / 90) * Math.PI * 4.1, wob = 1 + 0.05 * Math.sin(th * 1.7 + w.k) + (s / 90) * 0.05;
              const qx = ex + Math.cos(th) * a * wob, qy = ey + Math.sin(th) * b * wob + Math.cos(th) * p.size * 0.05;
              if (s) x.lineTo(qx, qy); else x.moveTo(qx, qy);
            }
            x.stroke();
          }
        }
        const found = pics.find((m) => m.w === w);
        if (found) {
          const pic = found.pic, e = prog(t, w.t + 0.05, 0.4);
          if (e > 0) {
            x.save();
            x.globalAlpha = clamp(e * 3) * alpha;
            x.translate(wx + it.width / 2, found.above ? top - p.size * 1.45 : top + (p.rows.length - 1) * lh + p.size * 1.6);
            x.rotate((rand(w.k) - 0.5) * 0.5 + Math.sin(real * 1.3 + w.k) * 0.05);
            const k = Math.max(0.01, outBack(e));
            x.scale(k, k);
            x.font = `${p.size * 1.25}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillStyle = '#000';
            x.fillText(pic, 0, 0);
            x.restore();
          }
        }
      }
    });
    x.globalAlpha = 1;
  },
};
