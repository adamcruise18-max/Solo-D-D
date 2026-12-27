// Animals: wild life, pets left in houses, and hunters (design/animals.md).
// Which animals are in a cell comes from the seed, the land and the date: no save data.
// The save keeps only changes, in state.animals:
//   gone:  { [groupId]: { dead, ran, t } }   animals killed, or driven off
//   met:   { [groupId]: { mood, nerve, hurt, t } }  hunters that saw you
//   bodies: [{ id, kind, x, y, t }]           dead animals that still have meat
//   pets:  { [houseId]: 'fed' | 'left' }      pets of houses you met
//   free:  [{ id, kind, name, coat, x, y, day, fed }]  pets you let go
//   nextAttack: game time before which no hunter attacks
// Positions are metres in the 3D world: x east, y north, 0 at the first home.
import { KINDS, REGIONS, DEFAULT_REGION, ATTACK, WEAPONS, SHOUT, PETS, PET_TEXT } from '../data/animals.js';
import { ITEMS, itemName } from '../data/items.js';
import { hashString, mulberry32 } from '../rng.js';
import { stream, streamInt } from '../core/rng.js';
import { log, addItem, calendar, dayIndex, hasLight } from './state.js';
import { isNight } from './world.js';
import { hazardOn } from './hazards.js';
import { check } from './checks.js';
import { addInjury } from './tick.js';
import { practice, skillLevel } from './skills.js';
import { dogBondBonus } from './background.js';
import { useRound, useArrow, takeMeat } from './wild.js';

export const CELL = 256;
const STEP = 32;
const ROW = CELL / STEP;
const FULL_FIT = 0.25; // a cell with this share of the right land has the full chance
const BODY_DAYS = 3;
const KEEP_DAYS = 8; // longer than the longest `stay`
const MAX_FREE = 12;
const OUTSIDE = new Set(['street', 'wild']);

export function initAnimals(state) {
  state.animals = { gone: {}, met: {}, bodies: [], pets: {}, free: [], nextAttack: ATTACK.firstDays * 1440 };
}
function own(state) {
  if (!state.animals) initAnimals(state);
  return state.animals;
}

const isOutside = (state) => OUTSIDE.has(state.location?.kind);
const kindOf = (groupId) => String(groupId).split('@')[0];
const region = (state) => REGIONS[state.region] || REGIONS[DEFAULT_REGION];
const dogAlong = (state) => state.dog.stage === 'joined' && state.dog.withPlayer && state.dog.health > 0;
const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;

// ---------- which animals are here ----------
function rollGroup(state, kind, key, land) {
  const k = KINDS[kind];
  const day = dayIndex(state.time);
  if (k.from != null && day < k.from) return null;
  if (k.months && !k.months.includes(calendar(state.time).month)) return null;
  const spots = [];
  for (let i = 0; i < land.length; i++) if (k.land.includes(land[i])) spots.push(i);
  if (!spots.length) return null;
  const h = hashString(`${state.seed}:animals:${kind}:${key}`);
  const period = Math.floor((day + (h % k.stay)) / k.stay); // cells do not all change on the same day
  const r = mulberry32(hashString(`${h}:${period}`));
  let p = k.often * Math.min(1, spots.length / land.length / FULL_FIT);
  if (kind === 'wild_dog' && hazardOn(state, 'feral_dogs')) p *= 4; // the pack the pacer told you about
  if (r() >= p) return null;
  if (r() >= (isNight(state.time) ? k.night : k.day)) return null;
  const id = `${kind}@${key}@${period}`;
  let n = k.group[0] + Math.floor(r() * (k.group[1] - k.group[0] + 1));
  const young = k.young && r() < k.young.p ? 1 : 0;
  const at = spots[Math.floor(r() * spots.length)];
  const [ci, cj] = key.split('_').map(Number);
  const x = ci * CELL + ((at % ROW) + 0.2 + 0.6 * r()) * STEP;
  const z = cj * CELL + (Math.floor(at / ROW) + 0.2 + 0.6 * r()) * STEP;
  const coat = Math.floor(r() * (k.coats || 1));
  const g = state.animals?.gone[id];
  if (g?.ran) return null;
  if (young) n = Math.min(n, k.group[1]);
  n -= g?.dead || 0;
  if (n + young <= 0) return null;
  return { id, kind, n: n + young, young: young ? k.young.kind : null, x: Math.round(x * 10) / 10, y: Math.round(-z * 10) / 10, coat };
}

// Groups in one cell ("i_j") now. land = its 64 letters. Changes nothing.
export function groupsIn(state, key, land) {
  return region(state).kinds.map((kind) => rollGroup(state, kind, key, land)).filter(Boolean);
}

// Everything the 3D world shows in these cells: { "i_j": letters }.
export function animalsNear(state, cells) {
  const a = own(state);
  const inCells = (e) => `${Math.floor(e.x / CELL)}_${Math.floor(-e.y / CELL)}` in cells;
  const groups = Object.entries(cells).flatMap(([key, land]) => groupsIn(state, key, land));
  for (const f of a.free) if (inCells(f)) groups.push({ id: f.id, kind: f.kind, n: 1, young: null, x: f.x, y: f.y, coat: f.coat, pet: true, name: f.name });
  const d = state.dog;
  return {
    groups,
    bodies: a.bodies.filter(inCells),
    dog: dogAlong(state) ? { name: d.name, coat: a.dogCoat || 0, weak: d.health <= 50 } : null,
    stray: d.stage === 'visiting',
    aim: !!weaponFor(state, 10), // a loaded rifle or bow: the game shows the aim dot
  };
}

// ---------- hunters ----------
// Chance that a group of n attacks (0..1).
export function boldness(state, kind, n) {
  let p = KINDS[kind].bold + 0.06 * (n - 1);
  if (isNight(state.time)) p += 0.2;
  if ([11, 0, 1].includes(calendar(state.time).month)) p += 0.1; // hungry in winter
  if (state.player.health < 40) p += 0.15;
  if (dogAlong(state)) p -= 0.2;
  if (hasLight(state) && isNight(state.time)) p -= 0.1;
  return Math.max(0.02, Math.min(0.9, p));
}

const WATCH = {
  coyote: 'A coyote stops and looks at you. It does not run.',
  wild_dog: 'Wild dogs. They put their heads down and growl.',
  cougar: 'You feel eyes on you. A cougar is low in the grass.',
  bear: 'A black bear stands up and blows air through its nose.',
  wolf: 'Wolves. They spread out and watch you.',
};

// A hunter group saw you: is it shy or bold? The answer holds for some hours.
export function meet(state, id, n = 1) {
  const a = own(state);
  const kind = kindOf(id);
  const k = KINDS[kind];
  if (!k?.hunter) return { mood: 'shy', nerve: 0, text: [] };
  const old = a.met[id];
  if (old && state.time - old.t < ATTACK.rerollHours * 60) return { mood: old.mood, nerve: old.nerve, text: [] };
  const r = stream(state, 'animals');
  const may = isOutside(state) && state.time >= a.nextAttack;
  const bold = may && r() < boldness(state, kind, n);
  a.met[id] = { mood: bold ? 'bold' : 'shy', nerve: k.nerve, hurt: old?.hurt || 0, t: state.time };
  if (!bold) return { mood: 'shy', nerve: k.nerve, text: [] };
  a.nextAttack = state.time + 60 * streamInt(r, ATTACK.restHours[0], ATTACK.restHours[1]);
  log(state, `${WATCH[kind]} Go to a door, or stand and fight.`, 'danger');
  return { mood: 'bold', nerve: k.nerve, text: [WATCH[kind], 'Go to a door, or stand and fight.'] };
}

function loseNerve(state, id, points) {
  const a = own(state);
  const m = a.met[id];
  if (!m) return 0;
  m.nerve = Math.max(0, m.nerve - points);
  if (!m.nerve) a.gone[id] = { ...(a.gone[id] || { dead: 0 }), ran: true, t: state.time };
  return m.nerve;
}

// One animal of the group reached you.
export function bite(state, id) {
  const m = own(state).met[id];
  const kind = kindOf(id);
  const k = KINDS[kind];
  if (state.dead || !isOutside(state) || !m || m.mood !== 'bold' || !m.nerve) return { refused: true, hurt: false, nerve: m?.nerve || 0, text: [] };
  const n0 = state.log.length;
  const mods = [];
  const dog = dogAlong(state);
  if (dog) mods.push([`${state.dog.name} fights with you`, 3]);
  if (state.carried.pry_bar > 0) mods.push(['pry bar', 2]);
  const pass = check(state, `Push the ${k.name} off`, k.biteDc, mods, { outside: true }).success;
  // `always`: hunters are rare already (nextAttack), so the "90% are only a scare" roll does not apply.
  if (pass) log(state, `The ${k.name} snaps at you, but you push it off.`);
  else addInjury(state, 'bite', { always: true });
  if (dog && stream(state, 'animals')() < 0.25) {
    state.dog.health = Math.max(1, state.dog.health - 10);
    log(state, `${state.dog.name} is bitten in the fight.`, 'warn');
  }
  const nerve = loseNerve(state, id, 1);
  if (!nerve && !state.dead) log(state, `The ${k.name} turns and runs.`, 'good');
  return { refused: false, hurt: !pass, nerve, text: lines(state, n0) };
}

// Log lines for the screen, without the dice lines (they stay in the log).
const lines = (state, n0) => state.log.slice(n0).filter((e) => !/^roll/.test(e.kind)).map((e) => e.text);

const roundsIn = (state) => (state.wild?.rounds || 0) + 20 * (state.carried.rifle_rounds || 0);
const arrowsIn = (state) => (state.wild?.arrows || 0) + 6 * (state.carried.arrows || 0);
export function weaponFor(state, metres) {
  return WEAPONS.find((w) => metres <= w.reach && w.need.every((i) => state.carried[i] > 0)
    && (w.ammo !== 'rounds' || roundsIn(state) > 0) && (w.ammo !== 'arrows' || arrowsIn(state) > 0)) || null;
}

// The left mouse button. aimed: the view is on the animal. Without a weapon for this
// distance you shout, which only works on hunters. x, y: where the animal is.
export function strike(state, { id, metres, aimed, x = 0, y = 0 }) {
  const a = own(state);
  const kind = kindOf(id);
  const k = KINDS[kind];
  const none = { weapon: null, hit: false, kill: false, loud: false, nerve: a.met[id]?.nerve ?? 0, text: [] };
  if (!k || state.dead || !isOutside(state) || kind === 'dog' || kind === 'cat' || a.gone[id]?.ran) return none;
  const n0 = state.log.length;
  const w = aimed ? weaponFor(state, metres) : null;
  if (!w) {
    if (!k.hunter || metres > SHOUT.reach) return none;
    const mods = [];
    if (hasLight(state) && isNight(state.time)) mods.push(['light', 2]);
    if (dogAlong(state)) mods.push([`${state.dog.name} barks`, 2]);
    const ok = check(state, `Shout at the ${k.name}`, k.shoutDc, mods, { outside: true }).success;
    log(state, ok ? `You shout and wave your arms. The ${k.name} steps back.` : `You shout. The ${k.name} does not care.`);
    const nerve = a.met[id] && ok ? loseNerve(state, id, SHOUT.nerve) : none.nerve;
    return { ...none, weapon: 'shout', hit: ok, nerve, text: lines(state, n0) };
  }
  const mods = [];
  const lvl = skillLevel(state, 'hunting');
  if (lvl) mods.push(['hunting skill', lvl]);
  if (w.mod) mods.push([w.id, w.mod]);
  const far = Math.floor(metres / w.perStep);
  if (far) mods.push(['distance', -far]);
  if (w.ammo === 'rounds') useRound(state);
  const hit = check(state, `Hit the ${k.name} (${w.id})`, k.dc, mods, { outside: true }).success;
  if (w.ammo === 'arrows' && !hit && stream(state, 'animals')() < 0.4) useArrow(state);
  if (w.ammo) practice(state, 'hunting', hit ? 5 : 3);
  const m = (a.met[id] ||= { mood: 'shy', nerve: k.nerve || 1, hurt: 0, t: state.time });
  let kill = false;
  if (hit) {
    m.hurt += w.harm;
    if (m.hurt >= k.hp) {
      kill = true;
      m.hurt = 0;
      const g = (a.gone[id] ||= { dead: 0, t: state.time });
      g.dead += 1; g.t = state.time;
      const n = (a.bodies.length ? Number(a.bodies[a.bodies.length - 1].id.slice(4)) : 0) + 1;
      a.bodies.push({ id: `body${n}`, kind, x, y, t: state.time });
    }
  }
  log(state, kill ? `The ${k.name} falls.` : hit ? `You hit the ${k.name}.` : `You miss the ${k.name}.`, kill ? 'good' : 'info');
  if (w.loud) log(state, 'The shot is loud in the empty streets.', 'warn');
  const nerve = hit || w.loud ? loseNerve(state, id, hit ? w.nerve : 1) : m.nerve;
  return { weapon: w.id, hit, kill, loud: !!w.loud, nerve, text: lines(state, n0) };
}

// Take the meat of a dead animal (the hunting rules: knife, time, fresh meat).
export function cleanBody(state, bodyId) {
  const a = own(state);
  const i = a.bodies.findIndex((b) => b.id === bodyId);
  if (i < 0) return { ok: false, meat: 0, text: [] };
  const n0 = state.log.length;
  const b = a.bodies[i];
  const k = KINDS[b.kind];
  if (!k.meat) { log(state, `You do not eat ${article(k.name)}.`); return { ok: false, meat: 0, text: lines(state, n0) }; }
  a.bodies.splice(i, 1);
  const meat = takeMeat(state, k, Math.min(0.6, ((state.time - b.t) / 1440) * 0.3));
  return { ok: true, meat, text: lines(state, n0) };
}

// ---------- pets ----------
// The pet that lived in this house from the start, or null. The same for every call.
export function petOf(state, houseId) {
  const r = mulberry32(hashString(`${state.seed}:pet:${houseId}`));
  const x = r();
  let from = 0;
  for (const [kind, p] of Object.entries(PETS)) {
    if (x < from + 1 / p.oneIn) {
      return { id: `pet@${houseId}`, kind, name: p.names[Math.floor(r() * p.names.length)], coat: Math.floor(r() * KINDS[kind].coats) };
    }
    from += 1 / p.oneIn;
  }
  return null;
}

function findPet(state, id) {
  const a = own(state);
  const f = a.free.find((e) => e.id === id);
  if (f) return { ...f, free: true };
  const loc = state.location;
  if (loc?.kind !== 'house' || (id != null && id !== `pet@${loc.id}`)) return null;
  const p = petOf(state, loc.id);
  if (!p || a.pets[loc.id] === 'left') return null;
  return { ...p, fed: a.pets[loc.id] === 'fed', free: false };
}

const foodFor = (state, kind) => PETS[kind].food.find((id) => (state.carried[id] || 0) > 0);

function petOptions(state, p) {
  const food = foodFor(state, p.kind);
  const out = [];
  if (!p.fed) out.push({ what: 'feed', label: food ? `Give it food (${itemName(food).toLowerCase()})` : 'Give it food', disabled: food ? false : 'You have no food in your pack' });
  else if (p.kind === 'dog') out.push({ what: 'come', label: `Ask ${p.name} to come with you`, disabled: state.dog.stage === 'joined' ? 'You have a dog' : false });
  if (!p.free) out.push({ what: 'free', label: 'Open the door and let it go', disabled: false });
  return out;
}

// The pet in the house you are in (id: or a pet you let go), with what you can do.
export function petHere(state, id = null) {
  const p = findPet(state, id);
  if (!p) return null;
  return { id: p.id, kind: p.kind, coat: p.coat, name: p.name, fed: !!p.fed, free: p.free, text: PET_TEXT[p.kind], options: petOptions(state, p) };
}

// what: 'feed', 'come' or 'free'. x, y: the street door (for 'free').
export function petDo(state, what, { id = null, x = 0, y = 0 } = {}) {
  const a = own(state);
  const n0 = state.log.length;
  const done = (ok) => ({ ok, text: lines(state, n0) });
  const p = findPet(state, id);
  const o = p && !state.dead && petOptions(state, p).find((e) => e.what === what);
  if (!o) return done(false);
  if (o.disabled) { log(state, `${o.disabled}.`); return done(false); }
  const freeOne = a.free.find((e) => e.id === p.id);
  const house = state.location.id;
  const drop = () => { if (freeOne) a.free = a.free.filter((e) => e !== freeOne); else a.pets[house] = 'left'; };
  if (what === 'feed') {
    const food = foodFor(state, p.kind);
    addItem(state.carried, food, -Math.min(state.carried[food], ITEMS[food].portion));
    if (freeOne) freeOne.fed = true; else a.pets[house] = 'fed';
    state.player.morale = Math.min(100, state.player.morale + 2);
    log(state, `It eats fast and looks at you. The tag on its neck says ${p.name}.`, 'good');
  } else if (what === 'come') {
    const d = state.dog;
    Object.assign(d, { stage: 'joined', name: p.name, food: 45, water: 80, health: 65, bond: 30 + dogBondBonus(state), withPlayer: true, warned: 0, sick: null });
    a.dogCoat = p.coat;
    drop();
    state.player.morale = Math.min(100, state.player.morale + 5);
    log(state, `${p.name} walks to your side and stays there.`, 'good');
  } else {
    drop();
    a.free.push({ id: `free@${house}`, kind: p.kind, name: p.name, coat: p.coat, x, y, day: dayIndex(state.time), fed: !!p.fed });
    if (a.free.length > MAX_FREE) a.free.shift();
    log(state, `You open the door. The ${p.kind} runs out into the street. It stops once and looks back.`, 'story');
  }
  return done(true);
}

// ---------- the system ----------
// Each day: drop records of groups that are gone by now, and old bodies.
export function animalsDaily(state) {
  const a = own(state);
  const old = (days) => state.time - days * 1440;
  for (const f of ['gone', 'met']) for (const [id, e] of Object.entries(a[f])) if (e.t < old(KEEP_DAYS)) delete a[f][id];
  a.bodies = a.bodies.filter((b) => b.t >= old(BODY_DAYS));
}

export const animalsSystem = {
  id: 'animals',
  label: 'Animals',
  order: 1012, // after the dog
  version: 1,
  owns: ['animals'],
  catchUp: 'exact', // only old records go, by their time
  init: (state) => initAnimals(state),
  daily: (state) => animalsDaily(state),
};
