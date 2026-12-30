// Tower: every word is set on the corner of a tower that keeps growing downwards.
import { FONT, bare, measure, outExpo, prog, clamp, lerp } from '../util.js';
import { hex, hsl, css } from '../color.js';
import { at, lineAlpha } from '../lyrics.js';
import { compile } from '../backdrop.js';

const VERT = 'attribute vec4 p;attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=p;}';
const FRAG = 'precision mediump float;varying vec2 v;uniform sampler2D s;uniform float k;void main(){gl_FragColor=texture2D(s,v)*k;}';
const TURN = 0.72, GAP = 0.018, PX = 180;

class Tower {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = (this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true }));
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    this.prog = compile(gl, VERT, FRAG);
    gl.bindAttribLocation(this.prog, 0, 'p');
    gl.bindAttribLocation(this.prog, 1, 'a');
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.k = gl.getUniformLocation(this.prog, 'k');
    this.tex = new Map();
  }
  texture(text, color) {
    const key = color + text;
    let e = this.tex.get(key);
    if (e) return e;
    const gl = this.gl;
    if (this.tex.size > 90) { for (const o of this.tex.values()) gl.deleteTexture(o.id); this.tex.clear(); }
    const c = document.createElement('canvas');
    const w = measure(text, FONT.tower(PX));
    c.width = Math.ceil(w) + 12;
    c.height = Math.ceil(PX * 0.86);
    const x = c.getContext('2d');
    x.font = FONT.tower(PX);
    x.fillStyle = color;
    x.textBaseline = 'alphabetic';
    x.fillText(text, 6, PX * 0.77);
    e = { id: gl.createTexture(), w: c.width, h: c.height };
    gl.bindTexture(gl.TEXTURE_2D, e.id);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // Mipmaps need power-of-two sides in WebGL 1.
    const p = document.createElement('canvas');
    p.width = Math.min(2048, 2 ** Math.ceil(Math.log2(c.width)));
    p.height = 256;
    p.getContext('2d').drawImage(c, 0, 0, p.width, p.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const ani = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    this.tex.set(key, e);
    return e;
  }
}
let tower = null;

// Where every word of the song sits: it fills whichever side is shorter.
function build(song) {
  const y = [0, 0];
  let last = 1;
  return song.words.map((w) => {
    const text = bare(w.text).toUpperCase();
    const ratio = (measure(text, FONT.tower(PX)) + 12) / (PX * 0.86);
    const side = Math.abs(y[0] - y[1]) < 0.06 ? 1 - last : y[0] < y[1] ? 0 : 1;
    const h = clamp(1 / ratio, 0.17, 0.46);
    const width = Math.min(1, h * ratio);
    const top = Math.max(y[side], y[1 - side] - 0.5);
    y[side] = top + h + 0.012;
    last = side;
    return { text, side, h, width, top, mid: top + h / 2, sign: side ? 1 : -1 };
  });
}

export default {
  id: 'tower',
  palette(h) {
    if (!h) return { bg: ['#12031f', '#3a0a63', '#8a0f7d', '#e0116f'].map(hex), ink: '#7df3ec' };
    return {
      bg: [hsl(h[0] - 12, 0.75, 0.06), hsl(h[0], 0.75, 0.17), hsl(h[0] + 8, 0.8, 0.3), hsl(h[1], 0.8, 0.42)],
      ink: css(hsl(h[0] + 165, 0.85, 0.74)),
    };
  },
  background: (pal) => ({ colors: pal.bg, flow: 0.12, scale: 0.8, shade: 0.35 }),
  draw({ x, W, H, t, real, song, pal }) {
    if (!tower || tower.lost) tower = new Tower();
    const plan = (song.tower ||= build(song));
    const words = song.words;
    const now = at(words, t);
    if (now < 0) return;
    const alpha = lineAlpha(words[now].line, t);
    if (alpha <= 0) return;

    const gl = tower.gl, cv = tower.canvas;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Camera: each new word adds its own eased step, so fast lyrics never jump.
    const camera = (tt) => {
      const n = at(words, tt), from = Math.max(0, n - 7);
      let y = plan[from].mid, turn = plan[from].sign;
      for (let i = from + 1; i <= n; i++) {
        const e = outExpo(prog(tt, words[i].t, 0.5));
        y += (plan[i].mid - plan[i - 1].mid) * e;
        turn += (plan[i].sign - plan[i - 1].sign) * e;
      }
      return { y, turn, n };
    };
    const tall = H > W;
    const zoom = tall ? 2.7 : 2.5, dist = tall ? 1.95 : 1.62;
    const project = (cam, sway) => {
      const yaw = -cam.turn * 0.3 + sway, pitch = 0.58;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const fx = tall ? zoom : (zoom * H) / W, fy = tall ? (zoom * W) / H : zoom;
      return (px, py, pz) => {
        const X = px * cy + pz * sy - cam.turn * 0.2 * cy;
        const Z0 = -px * sy + pz * cy;
        const Y0 = -(py - cam.y);
        const Y = Y0 * cp - Z0 * sp * 0.55 - 0.1;
        const Z = Y0 * sp + Z0 * cp + dist;
        return [X * fx, Y * fy, (Z - 0.1) * 0.05, Z];
      };
    };

    const a = camera(t), b = camera(t - 0.016);
    const speed = Math.abs(a.y - b.y) + Math.abs(a.turn - b.turn) * 0.25;
    const samples = speed > 0.012 ? 9 : 1;
    const sway = Math.sin(real * 0.35) * 0.05;
    for (let s = 0; s < samples; s++) {
      const tt = t - (s / samples) * 0.03;
      const cam = s ? camera(tt) : a;
      const P = project(cam, sway);
      for (let i = Math.max(0, now - 22); i <= now; i++) {
        const w = plan[i], age = prog(tt, words[i].t, 0.12);
        if (age <= 0) continue;
        const grow = lerp(1.35, 1, outExpo(prog(tt, words[i].t, 0.4)));
        const dx = Math.cos(TURN) * w.sign, dz = Math.sin(TURN);
        const near = GAP, far = GAP + w.width * grow;
        const y0 = w.mid - (w.h / 2) * grow, y1 = w.mid + (w.h / 2) * grow;
        const L = w.side ? near : far, R = w.side ? far : near;
        const q = [P(dx * L, y0, dz * L), P(dx * R, y0, dz * R), P(dx * L, y1, dz * L), P(dx * R, y1, dz * R)];
        if (q.some((c) => c[3] < 0.15)) continue;
        const tex = tower.texture(w.text, pal.ink);
        gl.bindTexture(gl.TEXTURE_2D, tex.id);
        gl.uniform1f(tower.k, (age * clamp(1.12 - (now - i) * 0.045, 0.1, 1)) / samples);
        const uv = [[0, 0], [1, 0], [0, 1], [1, 1]];
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q.flatMap((c, j) => [...c, ...uv[j]])), gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    x.globalAlpha = alpha;
    x.drawImage(cv, 0, 0);
    x.globalAlpha = 1;
  },
};
