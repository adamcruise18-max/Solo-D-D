// The UPBGE rules bundle (game/rules.js, game/README.md) runs with no Node or browser globals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import vm from 'node:vm';

const bundle = () => {
  if (!existsSync('game/rules.js')) execSync('npm run -s build:rules');
  return readFileSync('game/rules.js', 'utf8');
};

test('rules bundle: new game, actions, time, save and load with no Node globals', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  assert.ok(JSON.parse(LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'))) > 0);
  let v = JSON.parse(LL.newGame(42));
  assert.equal(v.pack.cols, 6);
  assert.ok(v.clock && v.needs.food > 0);
  for (const t of v.pack.tiles) assert.ok(t.x + t.w <= v.pack.cols && t.y + t.h <= v.pack.rows + 99);
  v = JSON.parse(LL.advance(120));
  const saved = LL.save();
  const back = JSON.parse(LL.load(saved));
  assert.equal(back.time, v.time);
  v = JSON.parse(LL.act('takeall', null, null, null));
  assert.ok(Array.isArray(v.actions) && v.actions.length > 0);
  const items = JSON.parse(LL.items());
  assert.ok(items.canned_beans || Object.keys(items).length > 50);
});

test('rules bundle: move a tile in the pack and drag between grids', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  let v = JSON.parse(LL.newGame(42));
  // home storage has things: take one into the pack at 0,0
  assert.ok(v.here.tiles.length > 0, 'home storage has items');
  const t = v.here.tiles.find((e) => e.w === 1 && e.h === 1) || v.here.tiles[0];
  const n0 = v.pack.tiles.length;
  v = JSON.parse(LL.transfer('here', t.key, null, null, false));
  assert.ok(v.ok && v.pack.tiles.length > n0, 'take put a tile in the pack');
  // move a pack tile to a free corner
  const p = v.pack.tiles[v.pack.tiles.length - 1];
  const spot = [[5, 3], [0, 3], [5, 0], [0, 0]].find(([x, y]) => !v.pack.tiles.some((e) => e.key !== p.key && x < e.x + e.w && e.x < x + p.w && y < e.y + e.h && e.y < y + p.h) && x + p.w <= v.pack.cols && y + p.h <= v.pack.rows);
  v = JSON.parse(LL.move('pack', p.key, spot[0], spot[1], p.rot));
  assert.ok(v.ok);
  const moved = v.pack.tiles.find((e) => e.key === p.key);
  assert.deepEqual([moved.x, moved.y], spot);
  // a spot off the grid is refused
  assert.equal(JSON.parse(LL.move('pack', p.key, 99, 0, false)).ok, false);
  // drop it back
  v = JSON.parse(LL.transfer('pack', p.key, null, null, false));
  assert.ok(v.ok);
});

test('rules bundle: outside() and leave() put the player on the street, not at home (QA B2/B3)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  let v = JSON.parse(LL.newGame(42));
  assert.equal(v.location.kind, 'home');
  v = JSON.parse(LL.outside());
  assert.equal(v.location.kind, 'street', 'start of the game on the street');
  assert.equal(v.here.tiles.length, 0, 'home storage does not open on the street');
  // home door, then out again
  JSON.parse(LL.door(JSON.stringify({ id: 'h', kind: 0, home: true })));
  assert.equal(JSON.parse(LL.view()).location.kind, 'home');
  JSON.parse(LL.leave());
  assert.equal(JSON.parse(LL.view()).location.kind, 'street', 'leave home: street');
  // a house entered from the street, then out
  let r = JSON.parse(LL.door(JSON.stringify({ id: 'abc123', kind: 0, street: 'SW Test St' })));
  if (r.locked) r = JSON.parse(LL.door(JSON.stringify({ id: 'abc123', kind: 0, street: 'SW Test St', how: 'window' })));
  assert.equal(r.inside, true);
  JSON.parse(LL.leave());
  assert.equal(JSON.parse(LL.view()).location.kind, 'street', 'leave house: street');
  // a save on the street loads on the street
  v = JSON.parse(LL.load(LL.save()));
  assert.equal(v.location.kind, 'street');
});

test('rules bundle: advance() takes the clock mode, run costs more energy than rest (QA B4)', () => {
  const run = (mode) => {
    const ctx = vm.createContext({});
    vm.runInContext(bundle(), ctx);
    ctx.LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
    ctx.LL.newGame(42);
    ctx.LL.outside();
    return JSON.parse(ctx.LL.advance(60, mode)).needs.energy;
  };
  const rest = run('rest');
  assert.equal(run(undefined), rest, 'no mode: rest');
  assert.equal(run('fly'), rest, 'an unknown mode: rest');
  assert.ok(run('walk') < rest && run('heavy') < run('walk'), 'walk and run use more energy');
});

test('rules bundle: no drop on the street, the item stays in the pack (QA review of PR 113)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  let v = JSON.parse(LL.newGame(42));
  const t = v.here.tiles[0];
  v = JSON.parse(LL.transfer('here', t.key, null, null, false));
  assert.ok(v.ok, 'take one thing at home');
  v = JSON.parse(LL.outside());
  const n = v.pack.tiles.length;
  const key = v.pack.tiles[0].key;
  v = JSON.parse(LL.transfer('pack', key, null, null, false));
  assert.equal(v.ok, false, 'drop refused');
  assert.equal(v.pack.tiles.length, n, 'nothing lost');
  v = JSON.parse(LL.act('drop', v.pack.tiles[0].id, 1, null));
  assert.equal(v.pack.tiles.length, n, 'act drop refused too');
  assert.ok(v.log.some((e) => /nowhere|street/i.test(e.text)), 'a message says why');
});

test('rules bundle: advance() adds the metres walked to stats.miles (QA review)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  LL.newGame(42);
  LL.outside();
  const miles = () => JSON.parse(LL.save()).game.stats.miles;
  const m0 = miles();
  LL.advance(3, 'walk', 1609.344);
  assert.ok(Math.abs(miles() - m0 - 1) < 1e-9, 'one mile');
  LL.advance(1, 'walk', -5); LL.advance(1, 'walk', 'x'); LL.advance(1, 'walk', 1e9);
  assert.ok(Math.abs(miles() - m0 - 1) < 1e-9, 'bad or huge numbers are not counted');
});

test('rules bundle: the view tells how long the fire at home still burns', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  assert.equal(JSON.parse(LL.newGame(42)).fire, 0);
  const g = JSON.parse(LL.save());
  g.game.home.storage.firewood = 2;
  LL.load(JSON.stringify(g));
  const v = JSON.parse(LL.act('action', 'add_wood', null, null));
  assert.ok(v.fire > 0);
  assert.ok(JSON.parse(LL.advance(30, 'rest')).fire < v.fire, 'the fire burns down');
});

test('rules bundle: view().light tells if the flashlight is on (QA H9)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  let v = JSON.parse(LL.newGame(42));
  assert.deepEqual(v.light, { has: false, on: false, hours: v.light.hours });
  const t = v.here.tiles.find((e) => e.id === 'flashlight');
  JSON.parse(LL.transfer('here', t.key, null, null, false));
  v = JSON.parse(LL.view());
  assert.equal(v.light.has, true);
  const was = v.light.on;
  v = JSON.parse(LL.act('action', 'flashlight', null, null));
  assert.equal(v.light.on, !was, 'L toggles it');
});

test('rules bundle: a locked house door gives choices first: kick with odds, window, leave (QA H10)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(bundle(), ctx);
  const LL = ctx.LL;
  LL.setPlaces(readFileSync('docs/data/places.js', 'utf8'));
  LL.newGame(42);
  LL.outside();
  const door = (id, how) => JSON.parse(LL.door(JSON.stringify({ id, kind: 0, street: 'Elm', ...(how ? { how } : {}) })));
  let locked = null, open = null;
  for (let i = 0; i < 60 && !(locked && open); i++) {
    const id = `h${i}`;
    const st = JSON.parse(LL.save());
    const r = door(id);
    if (r.locked && !locked) locked = { id, r };
    if (!r.locked && r.inside && !open) open = id;
    LL.load(JSON.stringify(st));
  }
  assert.ok(locked && open, 'some doors are locked, some are not');
  assert.equal(locked.r.inside, false, 'a locked door does not open by itself');
  assert.ok(locked.r.kick > 0 && locked.r.kick < 100, 'kick odds in %');
  assert.equal(door(locked.id).locked, true, 'asking again: still locked, same answer');
  const w = door(locked.id, 'window');
  assert.equal(w.inside, true, 'the window always gets you in');
  LL.leave();
  assert.equal(door(locked.id).inside, true, 'a second visit goes back in');
});
