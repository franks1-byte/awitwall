// Draws the song at a given moment. Knows nothing about Spotify or the web page.
import { Backdrop } from './backdrop.js';
import { at, buildSong } from './lyrics.js';
import { readCover } from './color.js';
import { hash, forgetWidths } from './util.js';
import sticker from './styles/sticker.js';
import paper from './styles/paper.js';
import tower from './styles/tower.js';
import deep from './styles/deep.js';
import signboard from './styles/signboard.js';

export const STYLES = [sticker, paper, tower, deep, signboard];
const FONTS = ['400 40px "Bowlby One"', '900 40px "Archivo"', 'italic 800 40px "Archivo"', '400 40px "Petit Formal Script"', '800 40px "Bodoni Moda"', '400 40px "Abril Fatface"'];

export class Player {
  constructor({ backdrop, words }) {
    this.backdrop = new Backdrop(backdrop);
    this.canvas = words;
    this.x = words.getContext('2d');
    this.song = buildSong({});
    this.style = 'auto';
    this.screen = 0;
    this.coverColours = true;
    this.fps = 60;
    this.asleep = false;
    this.anchor = { pos: 0, at: performance.now(), playing: false };
    this.palettes = new Map();
    this.last = 0;
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  async start() {
    await Promise.all(FONTS.map((f) => document.fonts.load(f, 'Awitñ')));
    forgetWidths();
    const tick = (now) => {
      requestAnimationFrame(tick);
      if (this.asleep || now - this.last < 1000 / this.fps - 3) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.draw(this.time(now), now / 1000, dt);
    };
    requestAnimationFrame(tick);
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    let k = devicePixelRatio || 1;
    k = Math.min(k, Math.sqrt(3.7e6 / Math.max(1, w * h))); // about 1440p at most
    this.canvas.width = Math.max(2, Math.round(w * k));
    this.canvas.height = Math.max(2, Math.round(h * k));
    this.backdrop.resize(this.canvas.width, this.canvas.height);
  }
  load(info) {
    this.song = buildSong(info);
    this.seed = hash((info.title || '') + (info.artist || ''));
    this.art = null;
    this.palettes.clear();
    const song = this.song;
    if (info.cover) readCover(info.cover).then((a) => { if (this.song === song) { this.art = a; this.palettes.clear(); } }).catch(() => {});
  }
  // Spotify reports its position now and then; in between, count on from the last report.
  sync(pos, playing) {
    const now = performance.now(), off = pos - this.time(now);
    const small = playing && this.anchor.playing && Math.abs(off) < 0.35;
    this.anchor = { pos: small ? this.time(now) + off * 0.25 : pos, at: now, playing };
  }
  time(now = performance.now()) {
    const a = this.anchor;
    return a.pos + (a.playing ? (now - a.at) / 1000 : 0);
  }
  pick(line) {
    const fixed = STYLES.find((s) => s.id === this.style);
    if (fixed) return fixed;
    return STYLES[((this.seed || 0) + this.screen + Math.floor((line ? line.i : 0) / 8)) % STYLES.length];
  }
  draw(t, real, dt) {
    const li = at(this.song.lines, t), line = li < 0 ? null : this.song.lines[li];
    const style = this.pick(line);
    let pal = this.palettes.get(style.id);
    if (!pal) this.palettes.set(style.id, (pal = style.palette(this.coverColours && this.art ? this.art.hues : null)));
    const { x, canvas } = this, W = canvas.width, H = canvas.height;
    const env = { x, W, H, t, real, song: this.song, line, pal, cover: this.art?.img };
    this.backdrop.draw(style.background(pal, env), real, dt);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.clearRect(0, 0, W, H);
    style.draw(env);
    this.current = style;
  }
}
