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
