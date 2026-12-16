// Rules API for the UPBGE game (game/README.md). No browser or Node code: the bundle
// (game/rules.js) runs in QuickJS inside UPBGE's Python. Every call takes and returns JSON
// text, so the Python side passes strings only.
import { newGame as makeGame, formatClock, formatDate } from '../engine/state.js';
import { perform } from '../engine/game.js';
import { advanceTime } from '../engine/tick.js';
import { listActions, hereBag, itemUses, locationLabel } from '../engine/actions.js';
import { tilesFor, layoutGrid, gridBag, packSize, packUse, fitsAt } from '../engine/packgrid.js';
import { parseSave } from '../engine/save.js';
import { setPlaces } from '../engine/placesdb.js';
import { ITEMS, itemName } from '../data/items.js';
import { statStage, risks } from '../engine/status.js';
import { sizeOf, GRID_COLS } from '../data/gridsize.js';

let state = null;
let gridPos = { pack: {}, here: {} }; // tile positions from drags: { key: [x, y, rot] }
const out = (v) => JSON.stringify(v);
const need = () => { if (!state) throw new Error('No game: call LL.newGame or LL.load first'); };

function grid(bag, cols, rows, saved) {
  const L = layoutGrid(tilesFor(bag), cols, rows, saved);
  return { cols: L.cols, rows: L.rows, height: L.height, overflow: L.overflow, tiles: L.tiles };
}

const hereRowsOf = (here) => Math.max(4, Math.ceil(Object.keys(here).length / 2));
function layoutOf(which) {
  if (which === 'pack') { const { cols, rows } = packSize(state); return grid(gridBag(state), cols, rows, gridPos.pack); }
  const here = hereBag(state);
  return grid(here, GRID_COLS, hereRowsOf(here), gridPos.here);
}
const other = (which) => (which === 'pack' ? 'here' : 'pack');

// Put a tile at x, y (rot: turned) if the spot is free. Returns true when it moved.
function place(which, key, x, y, rot) {
  const L = layoutOf(which);
  const t = L.tiles.find((e) => e.key === key);
  if (!t) return false;
  const turn = !!rot !== !!t.rot; // w, h in the layout are already turned by t.rot
  const w = turn ? t.h : t.w; const h = turn ? t.w : t.h;
  if (!fitsAt(L, key, x, y, w, h)) return false;
  gridPos[which][key] = [x, y, !!rot];
  return true;
}

function view() {
  need();
  const p = state.player;
  const { cols, rows } = packSize(state);
  const here = hereBag(state);
  const hereRows = hereRowsOf(here);
  const ids = new Set([...Object.keys(state.carried), ...Object.keys(here)]);
  return {
    time: state.time, clock: formatClock(state.time), date: formatDate(state.time),
    dead: state.dead || null,
    needs: { food: p.food, water: p.water, warmth: p.warmth, energy: p.energy, health: p.health, morale: p.morale },
    stages: Object.fromEntries(['food', 'water', 'warmth', 'energy', 'health', 'morale'].map((k) => [k, statStage(k, p[k])])),
    risks: risks(state),
    location: { ...state.location, label: locationLabel(state) },
    weather: state.weather || null,
    pack: { ...grid(gridBag(state), cols, rows, gridPos.pack), ...packUse(state) },
    here: grid(here, GRID_COLS, hereRows, gridPos.here),
    uses: Object.fromEntries([...ids].map((id) => [id, itemUses(state, id)])),
    actions: listActions(state).map(({ id, label, disabled, note }) => ({ id, label, disabled: disabled || false, note: note || '' })),
    log: (state.log || []).slice(-8),
  };
}

const LL = {
  setPlaces(src) { const win = {}; new Function('window', src)(win); setPlaces(win.LL_PLACES || []); return out((win.LL_PLACES || []).length); },
  newGame(seed) { state = makeGame(Number(seed)); gridPos = { pack: {}, here: {} }; return out(view()); },
  act(kind, a, b, c) { need(); perform(state, kind, a ?? undefined, b ?? undefined, c ?? undefined); return out(view()); },
  advance(minutes) { need(); if (!state.dead) advanceTime(state, Number(minutes)); return out(view()); },
  view() { return out(view()); },
  move(which, key, x, y, rot) { need(); const ok = place(which, key, x, y, rot); return out({ ok, ...view() }); },
  // Drag from one grid to the other: drop (pack -> here) or take (here -> pack), then place it.
  transfer(from, key, x, y, rot) {
    need();
    const t = layoutOf(from).tiles.find((e) => e.key === key);
    if (!t) return out({ ok: false, ...view() });
    const to = other(from);
    const before = new Set(layoutOf(to).tiles.filter((e) => e.id === t.id).map((e) => e.key));
    perform(state, from === 'pack' ? 'drop' : 'take', t.id, t.q);
    delete gridPos[from][key];
    const added = layoutOf(to).tiles.filter((e) => e.id === t.id && !before.has(e.key));
    const ok = added.length > 0;
    if (ok && x != null) place(to, added[0].key, x, y, rot);
    return out({ ok, ...view() });
  },
  setGridPos(which, json) { gridPos[which] = JSON.parse(json || '{}'); return out(view()); },
  items() {
    return out(Object.fromEntries(Object.keys(ITEMS).map((id) => [id, { name: itemName(id), kind: ITEMS[id].kind, ...sizeOf(id) }])));
  },
  save() { need(); return JSON.stringify({ game: state, gridPos }); },
  load(text) { const d = JSON.parse(text); state = parseSave(JSON.stringify(d.game ?? d)); gridPos = d.gridPos || { pack: {}, here: {} }; return out(view()); },
};
globalThis.LL = LL;
export default LL;
