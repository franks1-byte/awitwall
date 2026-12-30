// The web demo: an original sample song, plus lyrics for any song you type.
const BAR = 2.5; // seconds, 96 beats per minute
const SAMPLE = [
  'City lights on the window', 'rain along the road', 'jeepney radio singing', 'the only song I know',
  'Sing along, sing along', 'all the way back home', 'Stars above the harbor', 'your heart is on the drum',
  'Dance until the morning', 'and wait for the sun', 'Sing along, sing along', 'never let it go',
];
const stamp = (s) => `[${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}]`;
export const sample = {
  title: 'Song for the Road', artist: 'AwitWall', duration: BAR * 15,
  lrc: SAMPLE.map((l, i) => stamp(BAR * (i + 1)) + l).join('\n'),
};

// A little band for the sample song, made with oscillators: no audio files.
class Band {
  start(position) {
    this.ac ||= new AudioContext();
    this.ac.resume();
    this.stop();
    this.out = this.ac.createGain();
    this.out.gain.value = 0.5;
    this.out.connect(this.ac.destination);
    this.zero = this.ac.currentTime - position + 0.05;
    this.beat = Math.ceil(position / (BAR / 8));
    this.timer = setInterval(() => this.fill(), 60);
  }
  stop() { clearInterval(this.timer); if (this.out) { this.out.disconnect(); this.out = null; } }
  tone(t, f, len, vol, type, slide) {
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  tick(t, vol) {
    if (!this.noise) { this.noise = this.ac.createBuffer(1, 4000, this.ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = vol;
    s.connect(f).connect(g).connect(this.out); s.start(t);
  }
  fill() {
    const step = BAR / 8;
    while (this.zero + this.beat * step < this.ac.currentTime + 0.25) {
      const t = Math.max(this.ac.currentTime, this.zero + this.beat * step), b = this.beat % 8, bar = Math.floor(this.beat / 8) % 4;
      const root = [220, 174.61, 261.63, 196][bar], third = bar === 0 ? 1.2 : 1.26;
      if (b === 0 || b === 3 || b === 4) this.tone(t, 130, 0.22, 0.75, 'sine', 42);
      if (b === 2 || b === 6) { this.tick(t, 0.5); this.tone(t, 210, 0.09, 0.22, 'triangle', 120); }
      this.tick(t, b % 2 ? 0.16 : 0.08);
      if (b % 2 === 0) this.tone(t, root / 2, 0.3, 0.26, 'triangle');
      const arp = [1, third, 1.5, 2, 1.5, third, 1.5, 2][b];
      this.tone(t, root * arp * 2, 0.42, 0.075, 'sine');
      this.tone(t + 0.012, root * arp * 2.005, 0.36, 0.05, 'triangle');
      this.beat++;
    }
  }
}

const NAMES = { auto: 'Auto', sticker: 'Sticker', paper: 'Paper', tower: 'Tower', deep: 'Deep', signboard: 'Signboard' };

async function find(q) {
  const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('search ' + r.status);
  return (await r.json()).find((s) => s.syncedLyrics);
}

export function demo(player) {
  const band = new Band(), url = new URLSearchParams(location.search);
  let current = sample, sound = false;
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const panel = el(`<section class="panel" aria-label="Demo controls">
    <div class="row styles" role="group" aria-label="Style">${Object.entries(NAMES).map(([id, n]) => `<button data-style="${id}">${n}</button>`).join('')}</div>
    <form class="row"><input name="q" aria-label="Song and artist" placeholder="Song and artist" autocomplete="off" enterkeyhint="search"><button>Show lyrics</button></form>
    <div class="row"><button data-act="play">Pause</button><button data-act="sound" aria-pressed="false">Sound</button><p class="note" role="status"></p><a href="https://github.com/franks1-byte/awitwall/releases/latest">Get the app</a></div>
  </section>`);
  if (!url.has('clean')) document.body.append(panel);
  const note = panel.querySelector('.note'), play = panel.querySelector('[data-act=play]'), soundBtn = panel.querySelector('[data-act=sound]');

  const music = () => { if (sound && current === sample && player.anchor.playing) band.start(player.time()); else band.stop(); };
  const go = (pos, playing) => { player.anchor = { pos, at: performance.now(), playing }; play.textContent = playing ? 'Pause' : 'Play'; music(); };
  const open = (info) => { current = info; player.load(info); go(0, true); soundBtn.hidden = info !== sample; };
  const setStyle = (id) => { player.style = id; panel.querySelectorAll('[data-style]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.style === id)); };

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.style) setStyle(b.dataset.style);
    else if (b === play) go(player.time(), !player.anchor.playing);
    else if (b === soundBtn) { sound = !sound; b.setAttribute('aria-pressed', sound); music(); }
  });
  panel.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = e.target.q.value.trim();
    if (!q) return e.target.q.focus();
    note.textContent = 'Searching...';
    try {
      const s = await find(q);
      if (!s) { note.textContent = 'No timed lyrics for that song. Check the spelling or add the artist.'; return; }
      open({ title: s.trackName, artist: s.artistName, duration: s.duration, lrc: s.syncedLyrics });
      note.textContent = `${s.trackName}, ${s.artistName}. Start the song at the same time.`;
      e.target.q.blur();
    } catch { note.textContent = 'Could not reach the lyrics library. Check your connection and try again.'; }
  });

  setInterval(() => { if (player.time() > (current.duration || 240) + 1) go(0, true); }, 250);

  let timer;
  const wake = () => { panel.classList.remove('away'); clearTimeout(timer); timer = setTimeout(() => { if (!panel.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') panel.classList.add('away'); else wake(); }, 5000); };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(ev, wake);
  wake();
  setStyle(NAMES[url.get('style')] ? url.get('style') : 'auto');
  open(sample);
  // Start on the first style, which the sample song was drawn for.
  player.seed = 0;
  if (url.has('t')) go(parseFloat(url.get('t')), false);
}
