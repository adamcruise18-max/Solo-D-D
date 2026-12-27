// Rules API for the UPBGE game (game/README.md). No browser or Node code: the bundle
// (game/rules.js) runs in QuickJS inside UPBGE's Python. Every call takes and returns JSON
// text, so the Python side passes strings only.
import { newGame as makeGame, formatClock, formatDate, log, hasLight } from '../engine/state.js';
import { perform } from '../engine/game.js';
import { advanceTime } from '../engine/tick.js';
import { enterStreet } from '../engine/streetwalk.js';
import { listActions, hereBag, itemUses, locationLabel, enterHouse, leaveHouse, houseRooms, houseSearch, houseLock, forceHouseDoor, LOCK_TEXT } from '../engine/actions.js';
import { buildInterior, buildHome } from '../engine/interior.js';
import { built } from '../engine/base.js';
import { tilesFor, layoutGrid, gridBag, packSize, packUse, fitsAt } from '../engine/packgrid.js';
import { parseSave } from '../engine/save.js';
import { setPlaces } from '../engine/placesdb.js';
import { ITEMS, itemName } from '../data/items.js';
import { KINDS } from '../data/animals.js';
import { animalsNear, meet, bite, strike, cleanBody, petHere, petDo } from '../engine/animals.js';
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
    light: { has: (state.carried.flashlight || 0) > 0, on: hasLight(state), hours: p.lightHours }, // flashlight (QA H9)
    fire: state.home.fireHours || 0, // hours the fire at home still burns (sound, light)
    pack: { ...grid(gridBag(state), cols, rows, gridPos.pack), ...packUse(state) },
    here: grid(here, GRID_COLS, hereRows, gridPos.here),
    uses: Object.fromEntries([...ids].map((id) => [id, itemUses(state, id)])),
    actions: listActions(state).map(({ id, label, disabled, note }) => ({ id, label, disabled: disabled || false, note: note || '' })),
    log: (state.log || []).slice(-8),
  };
}

// ---------- doors and rooms (game/README.md, "Doors and rooms") ----------
const HOUSE_KINDS = [0, 3];
const newLines = (n0) => state.log.slice(n0).map((e) => e.text);
const isInside = () => state.location.kind === 'house' || state.location.kind === 'home';

// Plan of the place the player is in: the home, or the house.
function roomPlan() {
  const loc = state.location;
  if (loc.kind === 'house') {
    const hs = state.houses[loc.id];
    const rooms = houseRooms(hs);
    return buildInterior('house', loc.id, rooms.length, { body: !!hs?.body, rooms });
  }
  return buildHome((id) => built(state, id));
}

// Boxes in game axes (door at x = 0, z = 0, room toward -z): {x, z, y0, w, h, d, kind, solid}.
function roomBoxes(plan) {
  const { w: W, d: D, h: H } = plan.size;
  const box = (kind, x, z, y0, w, h, d, solid = true) => ({ kind, x, z, y0, w, h, d, solid });
  const out = [box('floor', 0, -D / 2, -0.1, W + 0.2, 0.1, D + 0.2), box('ceiling', 0, -D / 2, H, W + 0.2, 0.1, D + 0.2)];
  for (const b of plan.walls) out.push(box('wall', b.x, b.z, 0, b.w, H, b.d));
  const DH = Math.min(2.2, H);
  out.push(box('door', 0, 0, 0, 2.0, DH, 0.1)); // the inside of the front door: E here leaves
  // a frame and a handle, so the door does not read as a wall
  out.push(box('frame', -1.0, -0.06, 0, 0.12, DH, 0.08), box('frame', 1.0, -0.06, 0, 0.12, DH, 0.08));
  out.push(box('frame', 0, -0.06, DH - 0.1, 2.12, 0.12, 0.08), box('frame', 0.75, -0.09, 1.0, 0.14, 0.05, 0.06));
  if (H > DH) out.push(box('wall', 0, 0, DH, 2.0, H - DH, 0.1));
  for (const f of plan.fixtures) {
    const solid = f.solid !== false;
    if (f.tipped) out.push(box('fixture', f.x, f.z, 0, f.h, f.w, f.d, solid));
    else out.push(box('fixture', f.x, f.z, f.y || 0, f.w, f.h ?? 1, f.d, solid));
  }
  return { size: plan.size, boxes: out };
}

const CLOCK_MODES = new Set(['rest', 'walk', 'work', 'heavy']);

// Only home, houses and places keep what you put down. Elsewhere (the street) a drop would lose it.
const KEEPS = new Set(['home', 'house', 'place']);
function noDrop() {
  if (KEEPS.has(state.location.kind)) return false;
  log(state, 'There is nowhere safe to put things down on the street. Keep it in your pack.');
  return true;
}

const LL = {
  setPlaces(src) { const win = {}; new Function('window', src)(win); setPlaces(win.LL_PLACES || []); return out((win.LL_PLACES || []).length); },
  newGame(seed) { state = makeGame(Number(seed)); gridPos = { pack: {}, here: {} }; return out(view()); },
  act(kind, a, b, c) { need(); if (kind === 'drop' && noDrop()) return out(view()); perform(state, kind, a ?? undefined, b ?? undefined, c ?? undefined); return out(view()); },
  // mode: what the player did in that time (game/movemath.py activity): rest, walk, work or heavy (run);
  // metres: walked in that time; counts in stats.miles (no more than a fast run: 10 m/s).
  advance(minutes, mode, metres) {
    need();
    if (state.dead) return out(view());
    const n = Number(minutes), m = Number(metres);
    if (Number.isFinite(m) && m > 0 && m <= n * 600) state.stats.miles += m / 1609.344;
    advanceTime(state, n, CLOCK_MODES.has(mode) ? mode : 'rest');
    return out(view());
  },
  view() { return out(view()); },
  // A street door: d = {id, kind, street, place, home}. Houses use the web game's rules.
  door(json) {
    need();
    const d = JSON.parse(json);
    const n0 = state.log.length;
    let visited = false;
    if (state.dead) return out({ inside: false, visited: false, text: [] });
    if (d.home) {
      state.location = { kind: 'home' };
    } else if (HOUSE_KINDS.includes(d.kind) && !d.place && !d.name) {
      const id = `b:${d.id}`;
      visited = !!state.houses[id];
      // QA H10: a locked door asks first (d.how: 'kick' or 'window'); no game dice for the lock itself
      const lock = houseLock(state, id);
      if (lock && lock.locked) {
        if (!d.how) return out({ inside: false, visited: false, locked: true, kick: lock.kick, text: ['The door is locked.'] });
        if (!forceHouseDoor(state, d.how)) return out({ inside: false, visited: false, locked: true, kick: houseLock(state, id).kick, text: newLines(n0) });
      } else if (lock) {
        log(state, LOCK_TEXT[lock.how]);
      }
      enterHouse(state, id, d.street ? `House on ${d.street}` : 'House', null, { walkMinutes: 1, rooms: d.rooms, unlocked: !!lock });
    } else {
      return out({ inside: false, visited: false, text: ['The door is locked.'] });
    }
    gridPos.here = {};
    return out({ inside: isInside() && !state.dead, visited, text: newLines(n0) });
  },
  room() { need(); return out(roomBoxes(roomPlan())); },
  // Rooms of the house you are in: {rooms: [names], done: [indices]}, or null (not in a house).
  rooms() { need(); return out(houseSearch(state)); },
  // Search room i of the house: {ok, text: new log lines, found: {item: count}}.
  search(i) {
    need();
    const n0 = state.log.length;
    delete state.lastFound;
    perform(state, 'action', 'room', Number(i));
    const found = state.lastFound || {};
    delete state.lastFound;
    return out({ ok: state.log.length > n0, text: newLines(n0), found });
  },
  // The player is on the street (start of the game, or a save made outside the 3D insides).
  outside() { need(); if (state.location.kind !== 'house') { enterStreet(state); gridPos.here = {}; } return out(view()); },
  visited(id) { need(); return out(!!state.houses[`b:${id}`]); },
  leave() {
    need();
    const n0 = state.log.length;
    if (state.location.kind === 'house') leaveHouse(state);
    enterStreet(state); // out of a house or the home: on the street (weather, no home storage)
    gridPos.here = {};
    return out({ inside: false, text: newLines(n0) });
  },
  // ---------- animals (design/animals.md) ----------
  kinds() { return out(KINDS); },
  // json: {"i_j": 64 land letters} of the cells near the player.
  animals(json) { need(); return out(animalsNear(state, JSON.parse(json))); },
  meet(id, n) { need(); return out(meet(state, id, Number(n) || 1)); },
  bite(id) { need(); return out(bite(state, id)); },
  strike(json) { need(); return out(strike(state, JSON.parse(json))); },
  clean(id) { need(); return out(cleanBody(state, id)); },
  pet(id) { need(); return out(petHere(state, id ?? null)); },
  petDo(what, json) { need(); return out(petDo(state, what, JSON.parse(json || '{}'))); },
  move(which, key, x, y, rot) { need(); const ok = place(which, key, x, y, rot); return out({ ok, ...view() }); },
  // Drag from one grid to the other: drop (pack -> here) or take (here -> pack), then place it.
  transfer(from, key, x, y, rot) {
    need();
    const t = layoutOf(from).tiles.find((e) => e.key === key);
    if (!t) return out({ ok: false, ...view() });
    if (from === 'pack' && noDrop()) return out({ ok: false, ...view() });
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
