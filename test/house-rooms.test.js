// House rooms from the house DNA (ENGINE.md, "House rooms from the house DNA").
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, SAVE_VERSION } from '../src/engine/state.js';
import { enterHouse, leaveHouse, searchRoom, listActions, houseRooms, houseSearch } from '../src/engine/actions.js';
import { buildInterior } from '../src/engine/interior.js';
import { parseSave } from '../src/engine/save.js';
import { HOUSE_ROOMS } from '../src/data/places.js';

const ROOMS = ['kitchen', 'living room', 'office'];

test('a house keeps its own room list from the first visit', () => {
  const s = newGame(11);
  enterHouse(s, 'b:abc', 'House on Elm', null, { rooms: ROOMS });
  assert.deepEqual(s.houses['b:abc'].rooms, ROOMS);
  assert.deepEqual(houseRooms(s.houses['b:abc']), ROOMS);
  leaveHouse(s);
  enterHouse(s, 'b:abc', 'House on Elm', null, { rooms: ['garage', 'attic', 'den', 'loft'] });
  assert.deepEqual(s.houses['b:abc'].rooms, ROOMS, 'a later visit does not change the list');
});

test('search, actions and the empty line use the house rooms', () => {
  const s = newGame(12);
  enterHouse(s, 'b:r1', 'House', null, { rooms: ROOMS });
  if (s.dead) return;
  const a = listActions(s).find((e) => e.id === 'room');
  assert.ok(a, 'search a room action');
  assert.equal(a.label, 'Search the kitchen');
  assert.equal(a.note, '0/3 rooms');
  for (let i = 0; i < 3; i++) assert.equal(searchRoom(s), true, `room ${i}`);
  assert.equal(searchRoom(s), false, 'no fourth room');
  assert.equal(listActions(s).find((e) => e.id === 'room').label, 'All rooms searched');
  assert.ok(s.log.some((e) => /office/.test(e.text)), 'the office is named in the log');
});

test('houses without a list (old saves, random houses) keep the six rooms', () => {
  const s = newGame(13);
  enterHouse(s, 'b:old', 'House', null);
  assert.equal(s.houses['b:old'].rooms, undefined);
  assert.deepEqual(houseRooms(s.houses['b:old']), HOUSE_ROOMS);
  for (const bad of [['a', 'b'], 'kitchen', [1, 2, 3], Array(13).fill('room')]) {
    const t = newGame(14);
    enterHouse(t, 'b:x', 'House', null, { rooms: bad });
    assert.deepEqual(houseRooms(t.houses['b:x']), HOUSE_ROOMS, JSON.stringify(bad));
  }
  const t = newGame(15);
  enterHouse(t, 'b:y', 'House', null, { rooms: ['kitchen', ' bath ', 'x'.repeat(40)] });
  assert.deepEqual(t.houses['b:y'].rooms, ['kitchen', 'bath', 'x'.repeat(30)]);
});

test('the room plan has one room per name', () => {
  const p = buildInterior('house', 'b:r1', ROOMS.length, { rooms: ROOMS });
  assert.deepEqual(p.spots.filter((e) => e.zone != null).map((e) => e.label), ROOMS);
  const six = buildInterior('house', 'b:r1', 6, {});
  assert.deepEqual(six.spots.filter((e) => e.zone != null).map((e) => e.label), HOUSE_ROOMS);
});

test('save version 2; a version 1 save loads and keeps its houses', () => {
  assert.equal(SAVE_VERSION, 2);
  const s = newGame(16);
  enterHouse(s, 'b:v1', 'House', null);
  const old = JSON.parse(JSON.stringify(s));
  old.version = 1;
  const back = parseSave(JSON.stringify(old));
  assert.equal(back.version, 2);
  assert.deepEqual(back.houses['b:v1'], old.houses['b:v1']);
  assert.deepEqual(houseRooms(back.houses['b:v1']), HOUSE_ROOMS);
  const s2 = newGame(17);
  enterHouse(s2, 'b:v2', 'House', null, { rooms: ROOMS });
  assert.deepEqual(parseSave(JSON.stringify(s2)).houses['b:v2'].rooms, ROOMS);
  assert.throws(() => parseSave(JSON.stringify({ ...s2, version: 3 })), /newer|save/i);
});

test('the body lies in the first bedroom, whatever the case or number of the name', () => {
  const bodies = (rooms) => buildInterior('house', 'b:r1', rooms.length, { rooms, body: true }).bodies.length;
  assert.equal(bodies(['Kitchen', 'Bedroom', 'Bath']), 1);
  assert.equal(bodies(['kitchen', 'master bedroom', 'bedroom 2', 'office']), 1);
  assert.equal(bodies(['kitchen', 'office', 'garage']), 0, 'no bedroom: no body');
  assert.equal(buildInterior('house', 'b:r1', 6, { body: true }).bodies.length, 1, 'six rooms: one body');
  assert.equal(buildInterior('house', 'b:r1', 3, { rooms: ['Kitchen', 'Bedroom', 'Bath'] }).bodies.length, 0, 'no body flag: no body');
});

test('houseSearch: the rooms of the house you are in and which are searched (game rooms)', () => {
  const s = newGame(12);
  assert.equal(houseSearch(s), null, 'at home: none');
  enterHouse(s, 'b:r1', 'House', null, { rooms: ROOMS });
  if (s.dead) return;
  assert.deepEqual(houseSearch(s), { rooms: ROOMS, done: [] });
  searchRoom(s, 2);
  assert.deepEqual(houseSearch(s).done, [2]);
  leaveHouse(s);
  assert.equal(houseSearch(s), null);
});
