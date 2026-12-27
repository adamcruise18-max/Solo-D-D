// Animals, pets and threats (design/animals.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame, addItem, dayIndex } from '../src/engine/state.js';
import { KINDS, REGIONS, ATTACK, WEAPONS, PETS } from '../src/data/animals.js';
import { ITEMS } from '../src/data/items.js';
import {
  groupsIn, animalsNear, meet, bite, strike, cleanBody, petOf, petHere, petDo, boldness, animalsDaily,
} from '../src/engine/animals.js';
import { parseSave } from '../src/engine/save.js';

const LAND = JSON.parse(readFileSync('game/world/habitat.json', 'utf8')).cells;
const NIGHT = 5 * 1440 + 23 * 60;
const NOON = 5 * 1440 + 12 * 60;
const street = (seed = 1, t = NIGHT) => {
  const s = newGame(seed);
  s.location = { kind: 'street' };
  s.time = t;
  return s;
};
// A hunter group somewhere on the map, and a state in which it is bold.
function hunt(kind = 'wild_dog', opts = {}) {
  for (let seed = opts.seed || 1; seed < 400; seed++) {
    const s = street(seed);
    s.animals.nextAttack = 0;
    for (const [key, land] of Object.entries(LAND).slice(0, 80)) {
      const g = groupsIn(s, key, land).find((e) => e.kind === kind);
      if (g && meet(s, g.id).mood === 'bold') return { s, g };
      s.animals.nextAttack = 0;
    }
  }
  throw new Error('no bold ' + kind);
}

test('animals: the data is complete', () => {
  for (const r of Object.values(REGIONS)) for (const k of r.kinds) assert.ok(KINDS[k], k);
  for (const [id, k] of Object.entries(KINDS)) {
    assert.ok(k.name && k.group[0] >= 1 && k.group[1] >= k.group[0] && k.speed.length === 2, id);
    if (k.young) assert.ok(KINDS[k.young.kind], id);
    if (k.hunter) for (const f of ['sight', 'bold', 'nerve', 'biteDc', 'shoutDc']) assert.ok(k[f] != null, `${id}.${f}`);
    if (k.meat) assert.ok(k.clean, id);
  }
  for (const w of WEAPONS) for (const id of w.need) assert.ok(ITEMS[id], id);
  for (const p of Object.values(PETS)) for (const id of p.food) assert.ok(ITEMS[id], id);
});

test('animals: the same seed and time give the same animals, and nothing is saved', () => {
  const a = street(7), b = street(7);
  const before = JSON.stringify(a);
  let n = 0;
  for (const [key, land] of Object.entries(LAND)) {
    const g = groupsIn(a, key, land);
    assert.deepEqual(g, groupsIn(b, key, land));
    n += g.length;
    const [i, j] = key.split('_').map(Number);
    for (const e of g) {
      assert.ok(e.x >= i * 256 && e.x < (i + 1) * 256 && -e.y >= j * 256 && -e.y < (j + 1) * 256, 'in its cell');
      const at = land[Math.floor((-e.y - j * 256) / 32) * 8 + Math.floor((e.x - i * 256) / 32)];
      assert.ok(KINDS[e.kind].land.includes(at), `${e.kind} on ${at}`);
      assert.ok(e.n >= 1 && e.n <= KINDS[e.kind].group[1] + 1);
    }
  }
  assert.ok(n > 50);
  assert.equal(JSON.stringify(a), before);
});

test('animals: the world is alive but not crowded', () => {
  // Mean over seeds of what is in the 3 x 3 cells round a cell, by day and by night.
  const rows = [];
  for (let seed = 1; seed <= 30; seed++) {
    for (const t of [NOON, NIGHT]) {
      const s = street(seed, t);
      const near = {};
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) near[`${i}_${j}`] = LAND[`${i}_${j}`];
      const g = animalsNear(s, near).groups;
      rows.push({ groups: g.length, hunters: g.filter((e) => KINDS[e.kind].hunter).length });
    }
  }
  const mean = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  const groups = mean((r) => r.groups), hunters = mean((r) => r.hunters);
  assert.ok(groups > 3 && groups < 12, `groups ${groups}`);
  assert.ok(hunters > 0.4 && hunters < 3, `hunters ${hunters}`);
});

test('animals: months, hours and first days', () => {
  const all = (s) => Object.entries(LAND).flatMap(([k, l]) => groupsIn(s, k, l)).map((g) => g.kind);
  const early = all(street(3));
  assert.ok(!early.includes('wolf') && !early.includes('bear'), 'wolves and bears come later');
  assert.ok(!early.includes('crow'), 'crows sleep at night');
  assert.ok(all(street(3, 200 * 1440 + 23 * 60)).includes('wolf'));
  assert.ok(!all(street(3, 400 * 1440 + 23 * 60)).includes('bear'), 'bears sleep in December');
});

test('animals: a hunter is shy before the first attack time and never attacks inside', () => {
  let bold = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = street(seed, 1440 + 60);
    for (const [k, l] of Object.entries(LAND).slice(0, 100)) {
      for (const g of groupsIn(s, k, l)) if (KINDS[g.kind].hunter && meet(s, g.id).mood === 'bold') bold++;
    }
  }
  assert.equal(bold, 0);
  const { s, g } = hunt();
  for (const loc of [{ kind: 'home' }, { kind: 'house', id: 'b:1' }, { kind: 'place', id: 'x' }]) {
    s.location = loc;
    const hp = s.player.health;
    const r = bite(s, g.id);
    assert.equal(r.refused, true);
    assert.equal(s.player.health, hp);
  }
});

test('animals: one attack, then a rest of 18 to 48 hours', () => {
  const { s, g } = hunt();
  const wait = (s.animals.nextAttack - s.time) / 60;
  assert.ok(wait >= ATTACK.restHours[0] && wait <= ATTACK.restHours[1], `${wait} h`);
  let others = 0;
  for (const [k, l] of Object.entries(LAND)) {
    for (const o of groupsIn(s, k, l)) if (o.id !== g.id && KINDS[o.kind].hunter && meet(s, o.id).mood === 'bold') others++;
  }
  assert.equal(others, 0);
});

test('animals: night, wounds and your dog change how bold a hunter is', () => {
  const s = street(1, NOON);
  const day = boldness(s, 'coyote', 1);
  s.time = NIGHT;
  const night = boldness(s, 'coyote', 1);
  assert.ok(night > day);
  s.dog.stage = 'joined'; s.dog.withPlayer = true;
  assert.ok(boldness(s, 'coyote', 1) < night);
});

test('animals: bites take nerve, then the group runs', () => {
  const { s, g } = hunt();
  s.player.health = 100;
  let bites = 0, hurt = 0, r;
  do { r = bite(s, g.id); bites++; hurt += r.hurt ? 1 : 0; } while (r.nerve > 0 && bites < 20);
  assert.equal(bites, KINDS.wild_dog.nerve);
  assert.equal(s.player.injuries.filter((i) => i.type === 'bite').length, hurt);
  assert.equal(bite(s, g.id).refused, true);
  assert.ok(!groupsIn(s, g.id.split('@')[1], LAND[g.id.split('@')[1]]).some((e) => e.id === g.id), 'it is gone');
});

test('animals: weapons by what is in the pack and the distance', () => {
  const { s, g } = hunt();
  s.carried = {};
  assert.equal(strike(s, { id: g.id, metres: 10, aimed: true }).weapon, 'shout');
  assert.equal(strike(s, { id: g.id, metres: 60, aimed: true }).weapon, null, 'too far to shout');
  addItem(s.carried, 'pry_bar', 1);
  assert.equal(strike(s, { id: g.id, metres: 10, aimed: true }).weapon, 'shout');
  assert.equal(strike(s, { id: g.id, metres: 2, aimed: true }).weapon, 'pry bar');
  addItem(s.carried, 'rifle', 1);
  assert.notEqual(strike(s, { id: g.id, metres: 50, aimed: true }).weapon, 'rifle', 'no rounds');
});

test('animals: a rifle uses rounds, can kill, leaves a body, and the body gives meat', () => {
  const s = street(5, 5 * 1440 + 8 * 60);
  addItem(s.carried, 'rifle', 1);
  addItem(s.carried, 'rifle_rounds', 1);
  addItem(s.carried, 'knife', 1);
  let g;
  for (const [k, l] of Object.entries(LAND)) if ((g = groupsIn(s, k, l).find((e) => e.kind === 'deer'))) break;
  let r, shots = 0;
  do { r = strike(s, { id: g.id, metres: 20, aimed: true, x: 3, y: 4 }); shots++; assert.equal(r.weapon, 'rifle'); assert.equal(r.loud, true); } while (!r.kill && shots < 20);
  assert.ok(r.kill);
  assert.equal(s.wild.rounds, 20 - shots);
  assert.equal(s.animals.bodies.length, 1);
  const b = s.animals.bodies[0];
  assert.deepEqual([b.kind, b.x, b.y], ['deer', 3, 4]);
  const c = cleanBody(s, b.id);
  assert.equal(c.meat, KINDS.deer.meat);
  assert.equal(s.carried.raw_meat, KINDS.deer.meat);
  assert.equal(s.animals.bodies.length, 0);
});

test('pets: about 1 house in 100 has a dog, always the same', () => {
  const s = street(9);
  let dogs = 0, cats = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const p = petOf(s, `b:${i}`);
    assert.deepEqual(p, petOf(s, `b:${i}`));
    if (p?.kind === 'dog') dogs++; else if (p) cats++;
  }
  assert.ok(Math.abs(dogs / N - 0.01) < 0.003, `${dogs}`);
  assert.ok(Math.abs(cats / N - 1 / 70) < 0.004, `${cats}`);
});

function inPetHouse(kind) {
  const s = street(9, NOON);
  let i = 0;
  while (petOf(s, `b:${i}`)?.kind !== kind) i++;
  s.location = { kind: 'house', id: `b:${i}`, parent: { kind: 'street', pos: { ...s.pos } } };
  s.carried = {};
  return s;
}

test('pets: feed a dog, then it comes with you with the name on its tag', () => {
  const s = inPetHouse('dog');
  let p = petHere(s);
  assert.equal(p.fed, false);
  assert.ok(p.options.find((o) => o.what === 'feed').disabled, 'no food in the pack');
  assert.equal(petDo(s, 'come', { id: p.id }).ok, false, 'not before food');
  addItem(s.carried, 'canned_food', 1);
  assert.equal(petDo(s, 'feed', { id: p.id }).ok, true);
  assert.ok(!(s.carried.canned_food >= 1));
  p = petHere(s);
  assert.equal(p.fed, true);
  assert.equal(petDo(s, 'come', { id: p.id }).ok, true);
  assert.equal(s.dog.stage, 'joined');
  assert.equal(s.dog.name, p.name);
  assert.equal(s.dog.withPlayer, true);
  assert.equal(petHere(s), null);
  assert.ok(animalsNear(s, {}).dog, 'it walks with you');
});

test('pets: let it go, meet it on the street, then ask it to come', () => {
  const s = inPetHouse('dog');
  const p = petHere(s);
  assert.equal(petDo(s, 'free', { id: p.id, x: 10, y: -20 }).ok, true);
  assert.equal(petHere(s), null);
  s.location = { kind: 'street' };
  const back = parseSave(JSON.stringify(s));
  const near = animalsNear(back, { '0_0': LAND['0_0'] });
  const f = near.groups.find((g) => g.pet);
  assert.ok(f && f.kind === 'dog' && f.x === 10 && f.y === -20);
  addItem(back.carried, 'dog_food', 1);
  assert.equal(petDo(back, 'feed', { id: f.id }).ok, true);
  assert.equal(petDo(back, 'come', { id: f.id }).ok, true);
  assert.equal(back.dog.stage, 'joined');
  assert.equal(animalsNear(back, { '0_0': LAND['0_0'] }).groups.some((g) => g.pet), false);
});

test('pets: one dog at a time; a cat can eat and go, not come', () => {
  const s = inPetHouse('dog');
  s.dog.stage = 'joined'; s.dog.name = 'Rex';
  addItem(s.carried, 'dog_food', 1);
  const p = petHere(s);
  petDo(s, 'feed', { id: p.id });
  assert.equal(petDo(s, 'come', { id: p.id }).ok, false);
  assert.equal(s.dog.name, 'Rex');
  const c = inPetHouse('cat');
  assert.ok(!petHere(c).options.some((o) => o.what === 'come'));
});

test('animals: you cannot hurt a pet', () => {
  const s = inPetHouse('dog');
  petDo(s, 'free', { id: petHere(s).id, x: 1, y: 1 });
  s.location = { kind: 'street' };
  addItem(s.carried, 'rifle', 1); addItem(s.carried, 'rifle_rounds', 1);
  assert.equal(strike(s, { id: s.animals.free[0].id, metres: 5, aimed: true }).weapon, null);
});

test('animals: old saves get the new field; old records are dropped each day', () => {
  const s = newGame(1);
  delete s.animals; delete s.systemVersions.animals;
  const b = parseSave(JSON.stringify(s));
  assert.deepEqual(b.animals.free, []);
  b.animals.met['deer@0_0@1'] = { mood: 'shy', nerve: 1, t: 0 };
  b.animals.gone['deer@0_0@1'] = { dead: 1, t: 0 };
  b.animals.bodies.push({ id: 'x', kind: 'deer', x: 0, y: 0, t: 0 });
  b.time = 20 * 1440;
  animalsDaily(b, dayIndex(b.time));
  assert.deepEqual([b.animals.met, b.animals.gone, b.animals.bodies], [{}, {}, []]);
});

test('animals: the aim dot shows only with a loaded rifle or bow', () => {
  const s = newGame(1);
  s.carried = { knife: 1, rifle: 1 };
  assert.equal(animalsNear(s, {}).aim, false);
  addItem(s.carried, 'rifle_rounds', 1);
  assert.equal(animalsNear(s, {}).aim, true);
});
