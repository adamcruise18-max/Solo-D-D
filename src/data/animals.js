// Animals of the world (design/animals.md). Data only: the rules are in src/engine/animals.js,
// the movement in game/animalbrain.py.
//
// REGIONS: each region of the world has its own list, so a world at another place on Earth
// gets its own animals. kinds: how often each kind is there (see `often`), waters: fish.
//
// One kind:
//   land     letters of the land where it lives (tools/wildlife/habitat.py)
//   often    chance that a 256 m cell full of its land has one group
//   group    [min, max] animals; young: { kind, p } one more animal, a young one
//   stay     days until the cell gets a new roll
//   months   0 = January; no list = all year. from: day of the game it first comes
//   day      share of the groups that show by day (1 = all). night: share at night
//   near     metres: closer than this it moves away. speed: [walk, run] in m/s
//   sight    metres: a hunter sees you from here. hunter: true for animals that can attack
//   bold     chance that it attacks (see boldness() in the rules). nerve: points until it gives up
//   biteDc   d20 to pull free. shoutDc: d20 to drive it back. dc: d20 to hit it. hp: 1 to 3
//   meat, clean  pounds and minutes (the hunting rules); no meat = you cannot eat it
//   air      true: it flies up when you come near
//   coats    number of colours
export const KINDS = {
  deer: { name: 'black-tailed deer', land: 'wgfh', often: 0.22, group: [1, 2], young: { kind: 'fawn', p: 0.6 }, stay: 2, day: 0.6, night: 0.8, near: 22, speed: [0.9, 9], dc: 13, hp: 1, meat: 40, clean: 120 },
  fawn: { name: 'fawn', land: '', often: 0, group: [1, 1], stay: 2, near: 22, speed: [1.0, 8], dc: 14, hp: 1, meat: 15, clean: 60 },
  cow: { name: 'cow', land: 'fg', often: 0.12, group: [2, 4], stay: 6, day: 1, night: 1, near: 4, speed: [0.6, 4], dc: 8, hp: 2, meat: 60, clean: 180 },
  rabbit: { name: 'rabbit', land: 'gwf', often: 0.4, group: [1, 2], stay: 3, day: 0.6, night: 0.6, near: 9, speed: [0.6, 8], dc: 13, hp: 1, meat: 2, clean: 20, coats: 2 },
  raccoon: { name: 'raccoon', land: 'hwt', often: 0.22, group: [1, 2], stay: 3, day: 0.05, night: 0.9, near: 8, speed: [0.7, 4], dc: 12, hp: 1 },
  crow: { name: 'crow', land: 'hgrf', often: 0.4, group: [3, 7], stay: 1, day: 1, night: 0, near: 9, speed: [0.4, 9], air: true, dc: 17, hp: 1 },
  goose: { name: 'Canada goose', land: 'gfta', often: 0.3, group: [4, 9], stay: 2, months: [8, 9, 10, 11, 0, 1, 2, 3], day: 1, night: 0.4, near: 7, speed: [0.5, 11], air: true, dc: 14, hp: 1, meat: 4, clean: 30 },

  coyote: { name: 'coyote', land: 'wgfht', often: 0.14, group: [1, 3], stay: 3, day: 0.35, night: 0.9, near: 25, speed: [1.2, 5.2], hunter: true, sight: 45, bold: 0.12, nerve: 2, biteDc: 11, shoutDc: 9, dc: 13, hp: 1 },
  wild_dog: { name: 'wild dog', land: 'hrg', often: 0.13, group: [2, 4], stay: 3, day: 0.8, night: 0.8, near: 18, speed: [1.2, 5.0], hunter: true, sight: 40, bold: 0.35, nerve: 3, biteDc: 12, shoutDc: 11, dc: 12, hp: 1, coats: 4 },
  cougar: { name: 'cougar', land: 'w', often: 0.05, group: [1, 1], stay: 5, day: 0.3, night: 1, near: 20, speed: [1.1, 6.5], hunter: true, sight: 50, bold: 0.3, nerve: 2, biteDc: 14, shoutDc: 12, dc: 14, hp: 2 },
  bear: { name: 'black bear', land: 'w', often: 0.05, group: [1, 1], stay: 4, months: [2, 3, 4, 5, 6, 7, 8, 9, 10], from: 90, day: 0.8, night: 0.8, near: 25, speed: [1.0, 6], hunter: true, sight: 30, bold: 0.12, nerve: 3, biteDc: 15, shoutDc: 11, dc: 11, hp: 3, meat: 60, clean: 180 },
  wolf: { name: 'wolf', land: 'wfgt', often: 0.06, group: [3, 5], stay: 4, from: 120, day: 0.4, night: 1, near: 30, speed: [1.3, 5.6], hunter: true, sight: 60, bold: 0.4, nerve: 4, biteDc: 14, shoutDc: 13, dc: 14, hp: 1, coats: 2 },

  // Not in a region list: pets, and the dog that walks with you.
  dog: { name: 'dog', land: '', often: 0, group: [1, 1], stay: 1, near: 2, speed: [1.6, 5], dc: 99, hp: 1, coats: 4 },
  cat: { name: 'cat', land: '', often: 0, group: [1, 1], stay: 1, near: 3, speed: [0.8, 6], dc: 99, hp: 1, coats: 3 },
};

export const REGIONS = {
  pnw: {
    name: 'Pacific Northwest',
    kinds: ['deer', 'cow', 'rabbit', 'raccoon', 'crow', 'goose', 'coyote', 'wild_dog', 'cougar', 'bear', 'wolf'],
    fish: ['cutthroat trout', 'rainbow trout', 'largemouth bass', 'catfish', 'salmon'],
  },
};
export const DEFAULT_REGION = 'pnw';

// When a hunter may attack: never in the first days, and with a rest after each attack.
export const ATTACK = { firstDays: 2, restHours: [18, 48], rerollHours: 12 };

// Weapons, best first. need: all of these in the pack (rounds and arrows are counted by the rules).
export const WEAPONS = [
  { id: 'rifle', need: ['rifle'], ammo: 'rounds', reach: 120, perStep: 30, mod: 3, harm: 2, nerve: 3, loud: true },
  { id: 'bow', need: ['bow'], ammo: 'arrows', reach: 30, perStep: 8, mod: 0, harm: 1, nerve: 2 },
  { id: 'pry bar', need: ['pry_bar'], reach: 2.5, perStep: 9, mod: 3, harm: 1, nerve: 2 },
  { id: 'knife', need: ['knife'], reach: 2.5, perStep: 9, mod: 1, harm: 1, nerve: 2 },
];
export const SHOUT = { reach: 20, nerve: 1 };
export const LOUD_SCARES = 200; // metres: a rifle shot drives away every animal nearer than this

// Pets left in houses: one house in `oneIn` has one.
export const PETS = {
  dog: { oneIn: 100, names: ['Biscuit', 'Maple', 'Otis', 'Pepper', 'Rosie', 'Scout', 'Juniper', 'Bear', 'Hazel', 'Moose', 'Olive', 'Ziggy'], food: ['dog_food', 'jerky', 'canned_food', 'raw_meat', 'snacks', 'peanut_butter'] },
  cat: { oneIn: 70, names: ['Smokey', 'Pickle', 'Luna', 'Beans', 'Mochi', 'Socks'], food: ['canned_food', 'jerky', 'raw_meat', 'dog_food', 'snacks'] },
};
export const PET_TEXT = {
  dog: 'Something moves in the next room. A thin dog looks at you from behind the furniture.',
  cat: 'Two eyes look at you from under the furniture. A cat still lives here.',
};
