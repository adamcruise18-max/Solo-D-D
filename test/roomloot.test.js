// QA H6: loot fits the room (src/data/roomloot.js, src/engine/loot.js rollZone with a room name).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollZone } from '../src/engine/loot.js';
import { roomLootOf, ROOM_LOOT } from '../src/data/roomloot.js';
import { CATEGORIES } from '../src/data/places.js';
import { newGame } from '../src/engine/state.js';

const roll = (room, n = 300) => {
  const out = {};
  for (let s = 0; s < n; s++) {
    const state = newGame(s);
    for (const [id, q] of Object.entries(rollZone(state, `b:t${s}`, 'house', 0.9, 0, 0, room))) out[id] = (out[id] || 0) + q;
  }
  return out;
};
const share = (found, ids) => {
  const all = Object.values(found).reduce((a, b) => a + b, 0);
  return Object.entries(found).filter(([id]) => ids.includes(id)).reduce((a, [, q]) => a + q, 0) / all;
};

test('room types match the house room names', () => {
  assert.equal(roomLootOf('kitchen').type, 'kitchen');
  assert.equal(roomLootOf('Main Bathroom').type, 'bathroom');
  assert.equal(roomLootOf('bedroom 3').type, 'bedroom');
  assert.equal(roomLootOf('half bath').type, 'bathroom');
  assert.equal(roomLootOf('laundry room').type, 'garage');
  assert.equal(roomLootOf('walk-in closet').type, 'closet');
  assert.equal(roomLootOf('throne room'), null, 'unknown room: the old house table');
  const ids = new Set(CATEGORIES.house.loot.map((e) => e.id));
  for (const r of ROOM_LOOT) for (const id of r.items) assert.ok(ids.has(id), `${r.type}: ${id} is house loot`);
});

test('a kitchen gives mostly food and kitchen things, a bathroom mostly medicine and soap', () => {
  const k = roll('kitchen');
  assert.ok(share(k, roomLootOf('kitchen').items) > 0.85, 'kitchen');
  assert.ok(!k.rifle || k.rifle < 3);
  const b = roll('bathroom');
  assert.ok(share(b, roomLootOf('bathroom').items) > 0.85, 'bathroom');
  assert.ok((b.cooking_pot || 0) <= 3, 'few pots in a bathroom');
});

test('same seed, same room: same loot; no room name: the old roll', () => {
  const s = newGame(7);
  assert.deepEqual(rollZone(s, 'b:x', 'house', 0.9, 2, 0, 'kitchen'), rollZone(s, 'b:x', 'house', 0.9, 2, 0, 'kitchen'));
  assert.deepEqual(rollZone(s, 'p1', 'grocery', 0.9, 1), rollZone(s, 'p1', 'grocery', 0.9, 1, 0, undefined));
});
