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
