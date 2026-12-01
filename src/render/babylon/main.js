// docs/world.html entry: the Babylon.js world preview (migration milestone 2).
// Loads the saved game (or starts a new one at home), opens the Babylon world at the player,
// runs real time, and saves every 10 seconds and on exit. The normal game (index.html) is
// not changed; this page is how the new view is tried until it becomes the default (M5).
import { openWorld } from './world.js';
import { dressStreets, streetLook } from './streets.js';
import { sceneEnv } from '../../engine/scene.js';
import { loadGame, saveGame } from '../../engine/save.js';
import { newGame, formatClock, dayIndex, HOME } from '../../engine/state.js';
import { WORLD_GRID } from '../../engine/worldgrid.js';
import { TIME_SCALE } from '../../engine/realtime.js';

const $ = (s) => document.querySelector(s);
const bar = (v) => `<i style="width:${Math.max(0, Math.min(100, v)).toFixed(0)}%"></i>`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT = 0;
function toast(text) {
  const el = $('#toast'); el.textContent = text; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4000);
}
// Test overrides, the same as the three.js street view: ?sky=snow|rain, ?season=, ?growth=
const q = new URLSearchParams(location.search);
function sceneOverride(sc) {
  const sky = q.get('sky');
  return sky === 'snow' || sky === 'rain' ? { ...sc, precip: sky, precipStrength: 0.8 } : sc;
}
function lookFromUrl(look) {
  const out = { ...look };
  if (q.get('season')) out.season = q.get('season');
  if (q.get('growth')) out.growth = Number(q.get('growth'));
  if (q.get('sky') === 'snow') out.snow = 0.9;
  return out;
}

async function start() {
  let state = loadGame();
  const fresh = !state;
  if (!state) state = newGame(Date.now() % 1e9 | 0);
  const ix = await fetch('data/streets/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const cells = ix?.cells || [];
  const startLL = state.pos && Number.isFinite(state.pos.lat) ? state.pos : HOME;
  const start = WORLD_GRID.toMeters(startLL);
  $('#credit').textContent = `Map data ${ix?.credit || '© OpenStreetMap contributors'}`;
  let hudAt = 0;
  const look = lookFromUrl(streetLook(state));
  const view = openWorld({
    canvas: $('#world'), state, cells, start: { x: start.x, z: start.z }, look,
    onSave: (s) => { if (!fresh || s.time > 0) saveGame(s); },
    onExit: () => { view.dispose(); location.href = './'; },
    onFrame: ({ state: s, fps, rt }) => {
      const now = performance.now();
      if (now - hudAt < 250) return;
      hudAt = now;
      const p = s.player;
      $('#clock').textContent = `Day ${dayIndex(s.time) + 1} · ${formatClock(s.time)}${rt.isPaused() ? ' · paused' : ''}`;
      $('#needs').innerHTML = ['food', 'water', 'warmth', 'energy', 'health'].map((k) => `<div><span>${k}</span><b>${bar(p[k])}</b></div>`).join('');
      $('#fps').textContent = `${fps.toFixed(0)} fps · time x${TIME_SCALE}`;
      if (s.dead) $('#dead').hidden = false;
    },
  });
  const streets = dressStreets(view, {
    look,
    getScene: () => sceneOverride(sceneEnv(state)),
    describeDoor: (door) => (door.kind === 'car' ? '<kbd>E</kbd> Abandoned car' : door.name ? `<kbd>E</kbd> ${esc(door.name)}` : '<kbd>E</kbd> Door'),
    onDoor: () => toast('Insides come to this preview later. Press Esc to go back to the game.'),
    onPrompt: (html) => { const el = $('#prompt'); el.hidden = !html; el.innerHTML = html || ''; },
  });
  window.__llWorld = view;
  window.__llStreets = streets;
  window.__llState = () => state;
}
start();
