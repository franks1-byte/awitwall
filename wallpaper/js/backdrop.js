// Moving colour behind the words: one small shader, drawn at low resolution.
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;
uniform vec3 c0,c1,c2,c3;uniform float t,flow,scale,aspect,shade;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){
 vec2 p=vec2(v.x*aspect,v.y)*scale;
 vec2 q=vec2(fb(p+t*.06),fb(p+vec2(5.2,1.3)-t*.05));
 float m=fb(p+2.2*q+vec2(t*.04,-t*.03));
 float k=clamp(mix(1.-v.y,smoothstep(.22,.74,m),flow),0.,1.);
 vec3 c=k<.333?mix(c0,c1,smoothstep(0.,1.,k*3.)):k<.666?mix(c1,c2,smoothstep(0.,1.,k*3.-1.)):mix(c2,c3,smoothstep(0.,1.,k*3.-2.));
 vec2 d=v-.5;c*=1.-shade*smoothstep(.15,.75,dot(d,d)*2.2);
 c+=(h(v*917.+fract(t))-.5)*.022;
 gl_FragColor=vec4(c,1.);}`;

export function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return p;
}

export class Backdrop {
  constructor(canvas) {
    this.canvas = canvas;
    this.now = null;
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.setup());
    this.setup();
  }
  setup() {
    const gl = (this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true }));
    if (!gl) return;
    this.prog = compile(gl, VERT, FRAG);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(this.prog, 0, 'p');
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const k of ['c0', 'c1', 'c2', 'c3', 't', 'flow', 'scale', 'aspect', 'shade']) this.u[k] = gl.getUniformLocation(this.prog, k);
  }
  resize(w, h) {
    const k = Math.min(1, 640 / Math.max(w, h));
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    this.aspect = w / h;
  }
  draw(want, real, dt) {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return;
    const flat = [...want.colors.flat(), want.flow, want.scale, want.shade];
    const k = this.now ? 1 - Math.exp(-dt * 7) : 1;
    this.now = this.now ? this.now.map((v, i) => v + (flat[i] - v) * k) : flat;
    const s = this.now;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    for (let i = 0; i < 4; i++) gl.uniform3f(this.u['c' + i], s[i * 3], s[i * 3 + 1], s[i * 3 + 2]);
    gl.uniform1f(this.u.flow, s[12]);
    gl.uniform1f(this.u.scale, s[13]);
    gl.uniform1f(this.u.shade, s[14]);
    gl.uniform1f(this.u.t, real % 3600);
    gl.uniform1f(this.u.aspect, this.aspect);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
