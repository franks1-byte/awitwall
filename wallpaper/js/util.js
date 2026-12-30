// Small maths and text helpers shared by every style.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, start, dur) => clamp((t - start) / dur);
export const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const outCubic = (x) => 1 - Math.pow(1 - x, 3);
export const inCubic = (x) => x * x * x;
export const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const outBack = (x, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

// Same input, same number: keeps every layout stable when you seek in a song.
export function rand(seed) {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Splits into what a reader sees as letters (accents, Hangul, emoji stay whole).
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const letters = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s));

// Punctuation that looks odd when a word stands alone on screen.
export const bare = (w) => w.replace(/^[\s"“”'‘(\[{,.;:!?…-]+|[\s"“”)\]},.;:…-]+$/g, '') || w;

const FALLBACK = '"Segoe UI", "Malgun Gothic", "Yu Gothic UI", "Microsoft YaHei", "Noto Sans", sans-serif';
export const FONT = {
  chunky: (px) => `400 ${px}px "Bowlby One", ${FALLBACK}`,
  heavy: (px) => `900 ${px}px "Archivo", ${FALLBACK}`,
  slant: (px) => `italic 800 ${px}px "Archivo", ${FALLBACK}`,
  script: (px) => `400 ${px}px "Petit Formal Script", ${FALLBACK}`,
  tower: (px) => `800 ${px}px "Bodoni Moda", ${FALLBACK}`,
  poster: (px) => `400 ${px}px "Abril Fatface", ${FALLBACK}`,
};

const mctx = document.createElement('canvas').getContext('2d');
let widths = new Map();
export function measure(text, font) {
  const key = font + '|' + text;
  let w = widths.get(key);
  if (w === undefined) {
    if (widths.size > 4000) widths = new Map();
    mctx.font = font;
    w = mctx.measureText(text).width;
    widths.set(key, w);
  }
  return w;
}
export const forgetWidths = () => { widths = new Map(); };

// x position of every letter, kerning included.
export function layout(text, font) {
  const ls = letters(text);
  const out = [];
  let acc = '';
  for (const ch of ls) {
    const before = measure(acc, font);
    acc += ch;
    out.push({ ch, x: before, w: measure(acc, font) - before });
  }
  return { letters: out, width: measure(text, font) };
}

// Largest size at which text fits the box.
export function fit(text, fontFn, maxW, maxH) {
  const w = measure(text, fontFn(100)) || 1;
  return Math.max(8, Math.min((maxW / w) * 100, maxH));
}
