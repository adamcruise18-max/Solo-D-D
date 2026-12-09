// Rules API for the UPBGE game (game/README.md). No browser or Node code: the bundle
// (game/rules.js) runs in QuickJS inside UPBGE's Python. Every call takes and returns JSON
// text, so the Python side passes strings only.
import { newGame as makeGame, formatClock, formatDate } from '../engine/state.js';
import { perform } from '../engine/game.js';
import { advanceTime } from '../engine/tick.js';
import { listActions, hereBag, itemUses, locationLabel } from '../engine/actions.js';
import { tilesFor, layoutGrid, gridBag, packSize, packUse } from '../engine/packgrid.js';
import { parseSave } from '../engine/save.js';
import { setPlaces } from '../engine/placesdb.js';
import { ITEMS, itemName } from '../data/items.js';
import { sizeOf, GRID_COLS } from '../data/gridsize.js';

let state = null;
let gridPos = { pack: {}, here: {} }; // tile positions from drags: { key: [x, y, rot] }
const out = (v) => JSON.stringify(v);
const need = () => { if (!state) throw new Error('No game: call LL.newGame or LL.load first'); };

function grid(bag, cols, rows, saved) {
  const L = layoutGrid(tilesFor(bag), cols, rows, saved);
  return { cols: L.cols, rows: L.rows, overflow: L.overflow, tiles: L.tiles };
}

function view() {
  need();
  const p = state.player;
  const { cols, rows } = packSize(state);
  const here = hereBag(state);
  const hereRows = Math.max(4, Math.ceil(Object.keys(here).length / 2));
  const ids = new Set([...Object.keys(state.carried), ...Object.keys(here)]);
  return {
    time: state.time, clock: formatClock(state.time), date: formatDate(state.time),
    dead: state.dead || null,
    needs: { food: p.food, water: p.water, warmth: p.warmth, energy: p.energy, health: p.health, morale: p.morale },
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
  setGridPos(which, json) { gridPos[which] = JSON.parse(json || '{}'); return out(view()); },
  items() {
    return out(Object.fromEntries(Object.keys(ITEMS).map((id) => [id, { name: itemName(id), kind: ITEMS[id].kind, ...sizeOf(id) }])));
  },
  save() { need(); return JSON.stringify({ game: state, gridPos }); },
  load(text) { const d = JSON.parse(text); state = parseSave(JSON.stringify(d.game ?? d)); gridPos = d.gridPos || { pack: {}, here: {} }; return out(view()); },
};
globalThis.LL = LL;
export default LL;
