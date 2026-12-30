// Turns an LRC file into words with a start and end time.
const LINE = /\[(\d+):(\d+(?:[.:]\d+)?)\]/g;
const WORD = /<(\d+):(\d+(?:[.:]\d+)?)>/g;
const sec = (m, s) => +m * 60 + parseFloat(s.replace(':', '.'));

// Longer words are sung longer: weight them by their vowels and length.
const weight = (w) => 0.55 + 0.32 * ((w.match(/[aeiouyáéíóúàèìòùâêîôûäëïöü]+/gi) || []).length) + 0.05 * w.length;

function split(text) {
  const words = text.replace(/[♪♫]/g, ' ').split(/\s+/).filter(Boolean);
  // Languages written without spaces: break long runs into short pieces.
  return words.flatMap((w) => (/[\u3040-\u30ff\u4e00-\u9fff]/.test(w) && w.length > 4 ? w.match(/.{1,3}/gu) : [w]));
}

function spread(line, limit) {
  const total = line.words.reduce((n, w) => n + weight(w.text), 0);
  const natural = total * 0.42;
  const dur = Math.max(0.25, Math.min(limit * 0.94, natural * 1.25));
  let t = line.t;
  for (const w of line.words) {
    const d = (weight(w.text) / total) * dur;
    w.t = t;
    w.end = t + d;
    t += d;
  }
}

function card(t, title, artist) {
  const words = split(title).slice(0, 6).concat(artist ? split(artist).slice(0, 3) : []);
  const step = Math.min(0.45, 2.4 / words.length);
  return { t, card: true, words: words.map((text, i) => ({ text, t: t + i * step, end: t + (i + 1) * step })) };
}

export function buildSong({ title = '', artist = '', lrc = '', duration = 0 }) {
  const raw = [];
  for (const row of (lrc || '').split(/\r?\n/)) {
    const stamps = [...row.matchAll(LINE)];
    if (!stamps.length) continue;
    const body = row.replace(LINE, '').trim();
    for (const s of stamps) raw.push({ t: sec(s[1], s[2]), body });
  }
  raw.sort((a, b) => a.t - b.t);

  const lines = [];
  raw.forEach((r, i) => {
    const next = i + 1 < raw.length ? raw[i + 1].t : Math.max(duration || 0, r.t + 6);
    const marks = [...r.body.matchAll(WORD)];
    if (marks.length > 1) {
      const parts = r.body.split(/<\d+:\d+(?:[.:]\d+)?>/).slice(1);
      const words = [];
      parts.forEach((p, k) => {
        const from = sec(marks[k][1], marks[k][2]);
        const to = marks[k + 1] ? sec(marks[k + 1][1], marks[k + 1][2]) : Math.min(next, from + 0.6);
        if (p.trim()) words.push({ text: p.trim(), t: from, end: Math.max(to, from + 0.08) });
      });
      if (words.length) lines.push({ t: words[0].t, words });
      return;
    }
    const words = split(r.body.replace(WORD, ' ')).map((text) => ({ text }));
    if (!words.length) return;
    const line = { t: r.t, words };
    spread(line, Math.max(0.3, next - r.t));
    lines.push(line);
  });

  // Title cards fill the intro, long instrumental breaks, and songs with no synced lyrics.
  const cards = [];
  if (title) {
    if (!lines.length) {
      const until = Math.max(duration || 0, 600);
      for (let t = 0.4; t < until; t += 9) cards.push(card(t, title, artist));
    } else {
      if (lines[0].t > 4.5) cards.push(card(0.4, title, artist));
      for (let i = 0; i + 1 < lines.length; i++) {
        const quiet = lines[i].words.at(-1).end + 3;
        if (lines[i + 1].t - quiet > 7) cards.push(card(quiet, title, artist));
      }
    }
  }
  const all = lines.concat(cards).sort((a, b) => a.t - b.t);

  const words = [];
  all.forEach((line, li) => {
    line.i = li;
    line.end = line.words.at(-1).end;
    line.next = li + 1 < all.length ? all[li + 1].t : Infinity;
    line.words.forEach((w, wi) => {
      w.line = line;
      w.wi = wi;
      w.k = words.length;
      words.push(w);
    });
  });
  return { title, artist, duration, lines: all, words, synced: lines.length > 0 };
}

// Last item that has started at time t (-1 before the first).
export function at(list, t) {
  let lo = 0, hi = list.length - 1, r = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (list[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1;
  }
  return r;
}

// Lyrics stay up while sung, then fade if nothing follows.
export function lineAlpha(line, t) {
  const hold = line.end + 2.4;
  return t < hold ? 1 : Math.max(0, 1 - (t - hold) / 0.8);
}
