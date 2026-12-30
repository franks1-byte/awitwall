import { Player } from './player.js';

const player = new Player({ backdrop: document.getElementById('backdrop'), words: document.getElementById('words') });
const host = window.chrome?.webview;

if (host) {
  // Inside the Windows app: songs and settings arrive as messages.
  host.addEventListener('message', ({ data: m }) => {
    if (m.type === 'song') player.load(m);
    else if (m.type === 'time') player.sync(m.position, m.playing);
    else if (m.type === 'sleep') player.asleep = m.on;
    else if (m.type === 'config') {
      player.style = m.style;
      player.screen = m.screen;
      player.fps = m.fps;
      if (player.coverColours !== m.coverColours) { player.coverColours = m.coverColours; player.palettes.clear(); }
    }
  });
  await player.start();
  host.postMessage('ready');
} else {
  const { demo } = await import('./demo.js');
  await player.start();
  demo(player);
}
window.awit = player;
