(() => {
  // src/rng.js
  function mulberry32(a) {
    return function next2() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashString(str) {
    let h2 = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h2 ^= str.charCodeAt(i);
      h2 = Math.imul(h2, 16777619);
    }
    return h2 >>> 0;
  }
  function rand(state2) {
    let a = state2.rngState | 0;
    a = a + 1831565813 | 0;
    state2.rngState = a;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function randInt(state2, min, max) {
    return min + Math.floor(rand(state2) * (max - min + 1));
  }
  function chance(state2, p) {
    return rand(state2) < p;
  }
  function weightedPick(rng, entries) {
    const total = entries.reduce((s, e) => s + e.w, 0);
    let r = rng() * total;
    for (const e of entries) {
      r -= e.w;
      if (r <= 0) return e;
    }
    return entries[entries.length - 1];
  }

  // src/data/items.js
  var ITEMS = {
    canned_food: { name: "Canned food", unit: "can", weight: 1, kind: "food", cal: 400, portion: 1 },
    dry_food: { name: "Rice or pasta (bag)", unit: "bag", weight: 2, kind: "food", cal: 3e3, portion: 0.25, needsCooking: true },
    peanut_butter: { name: "Peanut butter", unit: "jar", weight: 1, kind: "food", cal: 2600, portion: 0.25 },
    snacks: { name: "Snacks (crackers, bars)", unit: "pack", weight: 0.5, kind: "food", cal: 600, portion: 0.5 },
    formula: { name: "Liquid nutrition bag", unit: "bag", weight: 1, kind: "food", cal: 250, water: 8, portion: 1 },
    dog_food: { name: "Dog food bag", unit: "bag", weight: 15, kind: "dogfood", portion: 1 / 15 },
    energy_bar: { name: "Energy bar", unit: "bar", weight: 0.15, kind: "food", cal: 250, portion: 1 },
    canned_fruit: { name: "Canned fruit", unit: "can", weight: 1, kind: "food", cal: 300, water: 6, portion: 1 },
    instant_noodles: { name: "Instant noodles", unit: "pack", weight: 0.2, kind: "food", cal: 380, portion: 1 },
    chips: { name: "Bag of chips", unit: "bag", weight: 0.6, kind: "food", cal: 1400, portion: 0.5 },
    // From store cold cases, only until the store's fridges fail (decay row store_fridges).
    waxed_cheese: { name: "Waxed hard cheese", unit: "block", weight: 1, kind: "food", cal: 1600, portion: 0.25 },
    jerky: { name: "Beef jerky", unit: "pack", weight: 0.2, kind: "food", cal: 400, portion: 0.5 },
    // Fresh food spoils (perish: days at room temperature; engine/food.js). From fishing and hunting.
    fresh_fish: { name: "Fresh fish", unit: "fish", weight: 1.5, kind: "food", cal: 700, portion: 1, needsCooking: true, perish: 2 },
    raw_meat: { name: "Raw meat", unit: "lb", weight: 1, kind: "food", cal: 900, portion: 1, needsCooking: true, perish: 2 },
    // From the garden (engine/garden.js, data/crops.js). Fresh: they spoil.
    kale: { name: "Kale (bunch)", unit: "bunch", weight: 0.5, kind: "food", cal: 100, portion: 1, perish: 7 },
    potatoes: { name: "Potatoes (lb)", unit: "lb", weight: 1, kind: "food", cal: 350, portion: 1, needsCooking: true, perish: 60 },
    green_beans: { name: "Green beans (lb)", unit: "lb", weight: 1, kind: "food", cal: 140, portion: 1, perish: 6 },
    squash: { name: "Winter squash", unit: "squash", weight: 3, kind: "food", cal: 450, portion: 0.5, needsCooking: true, perish: 90 },
    salad_greens: { name: "Salad greens (bag)", unit: "bag", weight: 0.3, kind: "food", cal: 30, portion: 1, perish: 5 },
    fava_beans: { name: "Fava beans (lb)", unit: "lb", weight: 1, kind: "food", cal: 340, portion: 1, needsCooking: true, perish: 7 },
    garlic: { name: "Garlic (head)", unit: "head", weight: 0.1, kind: "food", cal: 60, portion: 1, perish: 120 },
    oatmeal: { name: "Oatmeal (canister)", unit: "can", weight: 2.6, kind: "food", cal: 4500, portion: 0.1, needsCooking: true },
    water_bottle: { name: "Bottled water (1 gal)", unit: "gal", weight: 8.3, kind: "drink", water: 25, portion: 0.25 },
    saline: { name: "Saline bag (sterile)", unit: "bag", weight: 2.2, kind: "drink", water: 27, portion: 1 },
    ors: { name: "Oral rehydration salts", unit: "pack", weight: 0.1, kind: "med", med: "ors", portion: 1 },
    soda: { name: "Soda (2 liter)", unit: "bottle", weight: 4.6, kind: "drink", water: 25, portion: 0.5 },
    sports_drink: { name: "Sports drink", unit: "bottle", weight: 1.8, kind: "drink", water: 20, portion: 1 },
    first_aid: { name: "First aid kit", unit: "kit", weight: 1, kind: "med", med: "bandage", portion: 0.2 },
    antibiotics: { name: "Antibiotics (one course)", unit: "course", weight: 0.1, kind: "med", med: "antibiotics", portion: 1 },
    pain_pills: { name: "Pain pills", unit: "bottle", weight: 0.2, kind: "med", med: "pain", portion: 0.1 },
    bandages: { name: "Bandages and gauze", unit: "box", weight: 0.3, kind: "med", med: "bandage", portion: 0.25 },
    ibuprofen: { name: "Ibuprofen", unit: "bottle", weight: 0.2, kind: "med", med: "pain", portion: 0.1 },
    flashlight: { name: "Flashlight", unit: "pc", weight: 0.5, kind: "tool" },
    batteries: { name: "Batteries (1 set)", unit: "set", weight: 0.2, kind: "batteries", portion: 1 },
    pry_bar: { name: "Pry bar", unit: "pc", weight: 3, kind: "tool" },
    backpack: { name: "Backpack", unit: "pc", weight: 1, kind: "wear", slot: "back", warmth: 0, short: "backpack" },
    winter_coat: { name: "Winter coat (down)", unit: "pc", weight: 3, kind: "wear", slot: "mid", warmth: 18, wind: 0.5, wetWarm: false, short: "winter coat" },
    winter_hat: { name: "Winter hat (wool)", unit: "pc", weight: 0.3, kind: "wear", slot: "hat", warmth: 4, wetWarm: true, short: "hat" },
    gloves: { name: "Winter gloves", unit: "pair", weight: 0.3, kind: "wear", slot: "gloves", warmth: 3, wetWarm: false, short: "gloves" },
    boots: { name: "Winter boots", unit: "pair", weight: 2.5, kind: "wear", slot: "boots", warmth: 4, wetWarm: true, short: "boots" },
    rain_jacket: { name: "Rain jacket", unit: "pc", weight: 1, kind: "wear", slot: "shell", warmth: 3, wind: 0.8, wetWarm: true, waterproof: true, short: "rain jacket" },
    thermal_underwear: { name: "Thermal underwear (synthetic)", unit: "set", weight: 0.5, kind: "wear", slot: "base", warmth: 6, wetWarm: true, short: "thermals" },
    fleece_jacket: { name: "Fleece jacket", unit: "pc", weight: 1, kind: "wear", slot: "mid", warmth: 10, wind: 0.2, wetWarm: true, short: "fleece" },
    wool_sweater: { name: "Wool sweater", unit: "pc", weight: 1.2, kind: "wear", slot: "mid", warmth: 9, wind: 0.2, wetWarm: true, short: "wool sweater" },
    cotton_hoodie: { name: "Cotton hoodie", unit: "pc", weight: 1, kind: "wear", slot: "mid", warmth: 6, wind: 0.1, wetWarm: false, short: "hoodie" },
    windbreaker: { name: "Windbreaker", unit: "pc", weight: 0.6, kind: "wear", slot: "shell", warmth: 2, wind: 0.7, wetWarm: true, short: "windbreaker" },
    firewood: { name: "Firewood bundle", unit: "bundle", weight: 20, kind: "fuel" },
    // Gasoline goes stale (decay row stale_gas): an old can may not start the generator.
    gas_can: { name: "Gas can (1 gal)", unit: "can", weight: 7, kind: "fuel" },
    generator: { name: "Small generator", unit: "pc", weight: 32, kind: "tool" },
    propane_1lb: { name: "Propane cylinder (1 lb)", unit: "can", weight: 1.5, kind: "misc" },
    tarp: { name: "Tarp", unit: "pc", weight: 3, kind: "misc" },
    bleach: { name: "Unscented bleach", unit: "jug", weight: 8, kind: "misc" },
    water_filter: { name: "Water filter (squeeze)", unit: "pc", weight: 0.3, kind: "misc" },
    n95: { name: "N95 mask", unit: "pc", weight: 0.05, kind: "misc" },
    flea_spray: { name: "Flea spray", unit: "can", weight: 1, kind: "misc" },
    seeds: { name: "Seed packet", unit: "pack", weight: 0.05, kind: "misc" },
    lighter: { name: "Lighter", unit: "pc", weight: 0.05, kind: "misc" },
    comfort: { name: "Book or deck of cards", unit: "pc", weight: 1, kind: "comfort", comfortText: "You read and play cards for a while. Your mind is calmer." },
    radio: { name: "Hand-crank radio", unit: "pc", weight: 1.2, kind: "comfort", comfortText: "You turn the crank and scan the bands. Only static and an old emergency loop. Still, a voice helps." },
    // Supplies with no use of their own yet (more uses come with crafting and home projects).
    candles: { name: "Candles", unit: "box", weight: 0.8, kind: "comfort", portion: 0.1, comfortText: "You light a candle and sit by the small flame for a while. The dark feels less heavy." },
    matches: { name: "Matches", unit: "box", weight: 0.1, kind: "misc" },
    duct_tape: { name: "Duct tape", unit: "roll", weight: 0.6, kind: "part" },
    rope: { name: "Rope (50 ft)", unit: "coil", weight: 2, kind: "misc" },
    fishing_rod: { name: "Fishing rod and reel", unit: "pc", weight: 1.5, kind: "tool" },
    fishing_line: { name: "Fishing line and hooks", unit: "kit", weight: 0.2, kind: "tool" },
    bow: { name: "Hunting bow", unit: "pc", weight: 4, kind: "tool" },
    arrows: { name: "Arrows (set of 6)", unit: "set", weight: 0.6, kind: "tool" },
    rifle: { name: "Hunting rifle", unit: "pc", weight: 8, kind: "tool" },
    rifle_rounds: { name: "Rifle rounds (box of 20)", unit: "box", weight: 1, kind: "tool" },
    snare_wire: { name: "Snare wire", unit: "coil", weight: 0.2, kind: "tool" },
    phone: { name: "Smartphone (charged)", unit: "pc", weight: 0.4, kind: "tool" },
    knife: { name: "Folding knife", unit: "pc", weight: 0.3, kind: "misc" },
    multitool: { name: "Multitool", unit: "pc", weight: 0.5, kind: "misc" },
    can_opener: { name: "Can opener", unit: "pc", weight: 0.2, kind: "misc" },
    cooking_pot: { name: "Cooking pot", unit: "pc", weight: 2, kind: "misc" },
    blanket: { name: "Wool blanket", unit: "pc", weight: 3, kind: "misc", sleepWarm: 8 },
    sleeping_bag: { name: "Sleeping bag (winter)", unit: "pc", weight: 4, kind: "misc", sleepWarm: 15 },
    hand_warmers: { name: "Hand warmers", unit: "pair", weight: 0.1, kind: "warm", warmth: 15, portion: 1 },
    wool_socks: { name: "Wool socks", unit: "pair", weight: 0.2, kind: "wear", slot: "socks", warmth: 2, wetWarm: true, short: "wool socks" },
    trash_bags: { name: "Trash bags (box)", unit: "box", weight: 1, kind: "misc" },
    paper_map: { name: "Paper map of Portland", unit: "pc", weight: 0.2, kind: "misc" },
    toilet_paper: { name: "Toilet paper", unit: "roll", weight: 0.3, kind: "misc" },
    soap: { name: "Bar of soap", unit: "bar", weight: 0.25, kind: "comfort", portion: 0.1, comfortText: "You wash with soap and cold water. You feel more like yourself." },
    toothpaste: { name: "Toothpaste", unit: "tube", weight: 0.25, kind: "misc" },
    water_tablets: { name: "Water purification tablets", unit: "pack", weight: 0.05, kind: "misc", portion: 0.1 },
    vitamins: { name: "Vitamins", unit: "bottle", weight: 0.3, kind: "misc" },
    // Books teach a skill once (kind 'book', skill: a key of SKILLS in engine/skills.js).
    book_first_aid: { name: "First-aid handbook", unit: "pc", weight: 0.8, kind: "book", skill: "first_aid" },
    book_repair: { name: "Home repair manual", unit: "pc", weight: 1, kind: "book", skill: "tinkering" },
    book_cooking: { name: "Camp cooking book", unit: "pc", weight: 0.8, kind: "book", skill: "cooking" },
    book_survival: { name: "Wilderness survival guide", unit: "pc", weight: 0.8, kind: "book", skill: "survival" },
    // Parts for home base projects (kind 'part': no use on their own).
    toolkit: { name: "Tool kit", unit: "kit", weight: 6, kind: "tool" },
    // Junk: worth little as it is; take it apart for parts (src/data/salvage.js).
    broken_radio: { name: "Broken clock radio", unit: "pc", weight: 1.5, kind: "junk" },
    old_toaster: { name: "Old toaster", unit: "pc", weight: 3, kind: "junk" },
    desk_lamp: { name: "Desk lamp", unit: "pc", weight: 2, kind: "junk" },
    extension_cord: { name: "Extension cord", unit: "pc", weight: 1.5, kind: "junk" },
    wooden_chair: { name: "Wooden chair", unit: "pc", weight: 9, kind: "junk" },
    garden_hose: { name: "Garden hose", unit: "pc", weight: 5, kind: "junk" },
    broken_bike: { name: "Broken bicycle", unit: "pc", weight: 25, kind: "junk" },
    car_battery: { name: "Car battery (12 V)", unit: "pc", weight: 35, kind: "part" },
    scrap_wood: { name: "Lumber and plywood", unit: "pc", weight: 6, kind: "part" },
    hardware_parts: { name: "Nails, screws and brackets", unit: "box", weight: 1, kind: "part" },
    wiring: { name: "Electrical wire and connectors", unit: "roll", weight: 2, kind: "part" },
    pipe_fittings: { name: "Pipe, hose and fittings", unit: "set", weight: 2, kind: "part" },
    plastic_sheet: { name: "Plastic sheeting", unit: "roll", weight: 3, kind: "part" },
    insulation: { name: "Foam board insulation", unit: "pack", weight: 4, kind: "part" },
    metal_bin: { name: "Metal can with lid", unit: "pc", weight: 8, kind: "part" },
    rain_barrel: { name: "Rain barrel (55 gal, empty)", unit: "pc", weight: 15, kind: "part" },
    stove_kit: { name: "Wood stove and pipe kit", unit: "kit", weight: 40, kind: "part" },
    battery_module: { name: "Home battery module", unit: "pc", weight: 40, kind: "part" }
  };
  function itemName(id) {
    return ITEMS[id] ? ITEMS[id].name : id;
  }

  // src/sun.js
  var HOME_LAT = 45.4826;
  var HOME_LON = -122.8738;
  var RAD = Math.PI / 180;
  var EPOCH_UTC_MS = Date.UTC(2026, 10, 24, 8, 0, 0);
  function sunTimes(day, lat = HOME_LAT, lon = HOME_LON) {
    const localNoonMs = EPOCH_UTC_MS + day * 864e5 + 12 * 36e5;
    const jd = localNoonMs / 864e5 + 24405875e-1;
    const n = Math.round(jd - 2451545 + 8e-4);
    const jStar = n - lon / 360;
    const M = (357.5291 + 0.98560028 * jStar) % 360;
    const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 3e-4 * Math.sin(3 * M * RAD);
    const lambda = (M + C + 180 + 102.9372) % 360;
    const jTransit = 2451545 + jStar + 53e-4 * Math.sin(M * RAD) - 69e-4 * Math.sin(2 * lambda * RAD);
    const sinDec = Math.sin(lambda * RAD) * Math.sin(23.44 * RAD);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
    const w = Math.acos(Math.max(-1, Math.min(1, cosW))) / RAD;
    const toLocalMin = (j) => ((j - 24405875e-1) * 864e5 - (EPOCH_UTC_MS + day * 864e5)) / 6e4;
    return { rise: toLocalMin(jTransit - w / 360), set: toLocalMin(jTransit + w / 360) };
  }

  // src/data/climate.js
  var CLIMATE = [
    { high: 48, low: 36, rainDays: 18, solar: 5 },
    { high: 52, low: 37, rainDays: 15, solar: 9 },
    { high: 57, low: 40, rainDays: 17, solar: 15 },
    { high: 62, low: 43, rainDays: 15, solar: 22 },
    { high: 69, low: 48, rainDays: 11, solar: 27 },
    { high: 74, low: 53, rainDays: 7, solar: 30 },
    { high: 82, low: 57, rainDays: 2, solar: 34 },
    { high: 82, low: 58, rainDays: 3, solar: 30 },
    { high: 76, low: 53, rainDays: 6, solar: 22 },
    { high: 64, low: 46, rainDays: 12, solar: 12 },
    { high: 52, low: 40, rainDays: 18, solar: 6 },
    { high: 47, low: 36, rainDays: 19, solar: 4 }
  ];
  var WEATHER_TYPES = {
    clear: { label: "Clear", solar: 1.4 },
    cloudy: { label: "Cloudy", solar: 0.8 },
    fog: { label: "Fog", solar: 0.6 },
    rain: { label: "Rain", solar: 0.5, wetAfter: 30 },
    heavy_rain: { label: "Heavy rain", solar: 0.3, wetAfter: 10 },
    windstorm: { label: "Windstorm", solar: 0.5, wetAfter: 30 },
    snow: { label: "Snow", solar: 0.1, speed: 0.6 },
    // Rare weather spells (src/engine/rareweather.js).
    ice_storm: { label: "Ice storm", solar: 0.2, wetAfter: 20, speed: 0.5 },
    heat_wave: { label: "Heat wave", solar: 1.5 },
    smoke: { label: "Wildfire smoke", solar: 0.4 }
  };

  // src/engine/hazards.js
  var HAZARDS = {
    feral_dogs: { label: "loose dogs, you take side streets", walk: 0.9 },
    black_ice: { label: "black ice", walk: 0.8 },
    road_blocked: { label: "fallen trees and lines on the roads", walk: 0.9 },
    flood: { label: "flooded low streets", walk: 0.85 },
    cold_snap: { label: "cold snap", colder: 12 }
  };
  function startHazard(state2, id, hours) {
    var _a;
    if (!HAZARDS[id]) throw new Error(`Unknown hazard "${id}"`);
    state2.flags || (state2.flags = {});
    clearOldHazards(state2);
    const hz = (_a = state2.flags).hazards || (_a.hazards = {});
    hz[id] = Math.max(hz[id] || 0, state2.time + hours * 60);
  }
  function hazardOn(state2, id, t = state2.time) {
    const end = state2.flags?.hazards?.[id];
    return end != null && t < end;
  }
  function activeHazards(state2, t = state2.time) {
    const hz = state2.flags?.hazards || {};
    return Object.keys(hz).filter((id) => HAZARDS[id] && t < hz[id]).map((id) => ({ id, ...HAZARDS[id], endsAt: hz[id] }));
  }
  function hazardColder(state2, t = state2.time) {
    return activeHazards(state2, t).reduce((a, h2) => a + (h2.colder || 0), 0);
  }
  function clearOldHazards(state2) {
    const hz = state2.flags?.hazards;
    if (!hz) return;
    for (const id of Object.keys(hz)) if (state2.time >= hz[id]) delete hz[id];
  }

  // src/engine/world.js
  var dayOf = (t) => Math.floor(t / 1440);
  function monthOfDay(day) {
    return new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  }
  function rollType(state2, month, prevType) {
    const c = CLIMATE[month];
    const winter = month >= 10 || month <= 2;
    if (winter && prevType && rand(state2) < 0.6) return prevType === "windstorm" ? "rain" : prevType;
    if (winter && rand(state2) < 0.04) return "windstorm";
    if (rand(state2) < c.rainDays / 30) return rand(state2) < 0.2 ? "heavy_rain" : "rain";
    const r = rand(state2);
    return r < 0.35 ? "clear" : r < 0.85 ? "cloudy" : "fog";
  }
  function windFor(state2, type) {
    if (type === "windstorm") return randInt(state2, 30, 60);
    if (type === "rain" || type === "heavy_rain") return randInt(state2, 5, 20);
    return randInt(state2, 0, 10);
  }
  function finishDay(state2, w, month) {
    if ((w.type === "rain" || w.type === "heavy_rain") && w.low <= 32 && (month === 11 || month <= 1)) {
      w.type = "snow";
      w.snowInches = randInt(state2, 1, 6);
    } else if (w.type === "snow") {
      if (w.low > 34 || !(month === 11 || month <= 1)) {
        w.type = "rain";
        delete w.snowInches;
      } else if (w.snowInches == null) w.snowInches = randInt(state2, 1, 6);
    }
    if (w.type === "clear") w.nextLow -= 5;
    w.nextLow = Math.min(w.nextLow, w.high - 3);
    return w;
  }
  function initWeather(state2) {
    const day = 0;
    const month = monthOfDay(day);
    const c = CLIMATE[month];
    const delta = randInt(state2, -6, 6);
    const type = rollType(state2, month, null);
    state2.weather = finishDay(state2, {
      day,
      type,
      wind: windFor(state2, type),
      low: c.low + delta,
      high: c.high + delta,
      prevHigh: c.high + delta,
      nextLow: c.low + randInt(state2, -8, 8)
    }, month);
  }
  function rollWeather(state2, day) {
    const month = monthOfDay(day);
    const c = CLIMATE[month];
    const old = state2.weather;
    const type = rollType(state2, month, old.baseType || old.type);
    const low = old.nextLow;
    state2.weather = finishDay(state2, {
      day,
      type,
      wind: windFor(state2, type),
      low,
      high: low + (c.high - c.low) + randInt(state2, -3, 3),
      prevHigh: old.high,
      nextLow: c.low + randInt(state2, -8, 8)
    }, month);
  }
  function sunFor(t) {
    return sunTimes(dayOf(t));
  }
  function isNight(t) {
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    return m < s.rise || m > s.set;
  }
  function airTemp(state2, t) {
    return baseAirTemp(state2, t) - hazardColder(state2, t);
  }
  function baseAirTemp(state2, t) {
    const w = state2.weather;
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    const peak = 15 * 60;
    const ease = (a, b, f) => a + (b - a) * (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, f)))) / 2;
    if (m < s.rise) {
      const span2 = 1440 - peak + s.rise;
      const f = (m + 1440 - peak) / span2;
      return Math.floor(t / 1440) === w.day ? ease(w.prevHigh, w.low, f) : ease(w.high, w.nextLow, f);
    }
    if (m <= peak) return ease(w.low, w.high, (m - s.rise) / (peak - s.rise));
    const span = 1440 - peak + s.rise;
    return ease(w.high, w.nextLow, (m - peak) / span);
  }
  function weatherInfo(state2) {
    return WEATHER_TYPES[state2.weather.type];
  }
  function isBadWeather(state2) {
    return ["heavy_rain", "windstorm", "snow", "ice_storm", "smoke"].includes(state2.weather.type);
  }
  function solarToday(state2) {
    const month = monthOfDay(state2.weather.day);
    return CLIMATE[month].solar * WEATHER_TYPES[state2.weather.type].solar;
  }

  // src/engine/skills.js
  var SKILLS = {
    scavenging: {
      name: "Scavenging",
      how: "Take items, search shelves and rooms, open boxes.",
      perLevel: "Searches take 8% less time per level.",
      notice: ["", "You notice how many items are near you.", "You hear how many items are in a closed box.", "You notice items a little further away.", "", "You see loot from far away."]
    },
    tinkering: {
      name: "Tinkering",
      how: "Force doors and gates, break furniture for wood.",
      perLevel: "+1 to force doors and gates per level.",
      notice: []
    },
    first_aid: {
      name: "First aid",
      how: "Bandage wounds, treat illness.",
      perLevel: "A bandaged wound heals 8% faster per level. Wound infection risk is 10% lower per level.",
      notice: []
    },
    cooking: {
      name: "Cooking",
      how: "Cook hot meals, boil and treat water.",
      perLevel: "Hot meals give +1 morale per level. Boiling takes 10% less time per level.",
      notice: []
    },
    survival: {
      name: "Survival",
      how: "Keep a fire, collect and filter water.",
      perLevel: "Firewood burns 6% longer per level. Stomach bug risk from raw water is 10% lower per level.",
      notice: []
    },
    fishing: {
      name: "Fishing",
      how: "Fish from a river, creek or lake bank.",
      perLevel: "+1 to fishing rolls per level.",
      notice: ["", "", "You can read the water: where the fish hold.", "", "", ""]
    },
    hunting: {
      name: "Hunting",
      how: "Hunt with a bow or rifle, set and check snares.",
      perLevel: "+1 to shots per level. Snares catch more.",
      notice: ["", "You notice tracks and droppings on the trails.", "", "You can tell how fresh a track is.", "", ""]
    }
  };
  var LEVEL_XP = [0, 15, 40, 80, 140, 220];
  var MAX_LEVEL = 5;
  var BOOK_XP = 25;
  var READ_MINUTES = 120;
  function skillsOf(state2) {
    if (!state2.skills || typeof state2.skills !== "object") state2.skills = {};
    const s = state2.skills;
    if (!s.xp || typeof s.xp !== "object") s.xp = {};
    if (!Array.isArray(s.books)) s.books = [];
    return s;
  }
  function levelFor(xp) {
    let lvl = 0;
    for (let i = 1; i <= MAX_LEVEL; i++) if (xp >= LEVEL_XP[i]) lvl = i;
    return lvl;
  }
  function skillLevel(state2, key) {
    const xp = state2.skills && state2.skills.xp ? state2.skills.xp[key] || 0 : 0;
    return levelFor(xp);
  }
  var DAILY_FULL = 20;
  function practice(state2, key, amount = 1, { book = false } = {}) {
    if (!SKILLS[key] || !(amount > 0)) return skillLevel(state2, key);
    const s = skillsOf(state2);
    if (!book) {
      const day = dayIndex(state2.time);
      if (!s.today || s.today.day !== day) s.today = { day, uses: {} };
      const n = (s.today.uses[key] || 0) + 1;
      s.today.uses[key] = n;
      if (n > DAILY_FULL) amount /= 2;
    }
    amount *= xpFactor(state2);
    const before = levelFor(s.xp[key] || 0);
    s.xp[key] = (s.xp[key] || 0) + amount;
    const after = levelFor(s.xp[key]);
    if (after > before) {
      const sk = SKILLS[key];
      const extra = sk.notice[after] ? ` ${sk.notice[after]}` : "";
      log(state2, `${sk.name} skill is now level ${after}. ${sk.perLevel}${extra}`, "good");
    }
    return after;
  }
  function hasRead(state2, bookId) {
    return !!(state2.skills && Array.isArray(state2.skills.books) && state2.skills.books.includes(bookId));
  }
  function searchTimeFactor(state2) {
    return 1 - 0.08 * skillLevel(state2, "scavenging");
  }
  function forceBonus(state2) {
    const l = skillLevel(state2, "tinkering");
    return l ? [["tinkering", l]] : [];
  }
  function bandageHealFactor(state2) {
    return 1 - 0.08 * skillLevel(state2, "first_aid");
  }
  function infectRiskFactor(state2) {
    return 1 - 0.1 * skillLevel(state2, "first_aid");
  }
  function cookMoraleBonus(state2) {
    return skillLevel(state2, "cooking");
  }
  function boilTimeFactor(state2) {
    return 1 - 0.1 * skillLevel(state2, "cooking");
  }
  function fireBonusFactor(state2) {
    return 1 + 0.06 * skillLevel(state2, "survival");
  }
  function rawWaterRiskFactor(state2) {
    return 1 - 0.1 * skillLevel(state2, "survival");
  }

  // src/data/projects.js
  var PROJECTS = [
    // ---- Power ----
    {
      id: "led_lights",
      wing: "power",
      name: "LED lights on the battery",
      effect: "Light at home after dark. Morale +3 each day.",
      needs: { wiring: 1, hardware_parts: 1 },
      tools: ["toolkit"],
      hours: 2
    },
    {
      id: "second_battery",
      wing: "power",
      name: "Second battery",
      effect: "Battery storage 13.5 \u2192 27 kWh.",
      needs: { battery_module: 1, wiring: 2 },
      tools: ["toolkit"],
      requires: ["led_lights"],
      hours: 8
    },
    // ---- Water ----
    {
      id: "rain_barrels",
      wing: "water",
      name: "Rain barrel system",
      effect: "Rain fills 2 barrels from the gutter (110 gal). Boil or filter it before you drink.",
      needs: { rain_barrel: 2, pipe_fittings: 1 },
      tools: [],
      hours: 3
    },
    {
      id: "filter_station",
      wing: "water",
      name: "Water filter station",
      effect: "Each night it filters up to 12 gal of rain water into clean water by itself (tank holds 40 gal). You can also filter 2 gal by hand in 10 min, with no fire or power.",
      needs: { water_filter: 1, pipe_fittings: 1, scrap_wood: 1 },
      tools: [],
      requires: ["rain_barrels"],
      hours: 2
    },
    // ---- Garden ----
    {
      id: "garden_beds",
      wing: "food",
      name: "Raised garden beds",
      effect: "Four beds in the back yard. Plant seeds, water them, and harvest fresh food.",
      needs: { scrap_wood: 4, hardware_parts: 1 },
      tools: [],
      hours: 6
    },
    // ---- Heat ----
    {
      id: "insulate_living",
      wing: "heat",
      name: "Insulate the living room",
      effect: "The house loses heat half as fast.",
      needs: { insulation: 2, plastic_sheet: 1, hardware_parts: 1 },
      tools: [],
      hours: 4
    },
    {
      id: "wood_stove",
      wing: "heat",
      name: "Wood stove",
      effect: "Fire gives more heat (+30 \xB0F), and one bundle burns 4 h, not 2 h.",
      needs: { stove_kit: 1, pipe_fittings: 1, hardware_parts: 2 },
      tools: ["toolkit"],
      requires: ["insulate_living"],
      hours: 16
    },
    // ---- Medical ----
    {
      id: "sick_room",
      wing: "medical",
      name: "Clean sick room",
      effect: "When you sleep at home, injuries heal 50% faster and you get back more Health.",
      needs: { bleach: 1, plastic_sheet: 1, first_aid: 1 },
      tools: [],
      hours: 2
    },
    {
      id: "med_cabinet",
      wing: "medical",
      name: "Locked medicine cabinet",
      effect: "Medicine is sorted and ready: pain pills work 9 h, not 6 h.",
      needs: { scrap_wood: 2, hardware_parts: 1 },
      tools: ["toolkit"],
      requires: ["sick_room"],
      hours: 3
    },
    // ---- Food ----
    {
      id: "rocket_stove",
      wing: "food",
      name: "Rocket stove in the garage",
      effect: "Cook and boil water with scrap wood: no fire in the fireplace and no battery power needed.",
      needs: { metal_bin: 1, hardware_parts: 1, scrap_wood: 1 },
      tools: [],
      hours: 3
    },
    {
      id: "sealed_store",
      wing: "food",
      name: "Sealed food store",
      effect: "Morale +5 one time. Then Morale +2 each day while 10 or more food items are in storage.",
      needs: { metal_bin: 3 },
      tools: [],
      requires: ["rocket_stove"],
      hours: 1
    }
  ];
  var PROJECT_BY_ID = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));

  // src/core/rng.js
  function next(pos) {
    let a = pos + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return { pos: a, value: ((t ^ t >>> 14) >>> 0) / 4294967296 };
  }
  function stream(state2, name) {
    if (!name || typeof name !== "string") throw new Error("A random stream needs a name");
    if (state2.seed == null) throw new Error("A random stream needs a game seed");
    const start = () => hashString(`${state2.seed}:stream:${name}`) | 0;
    return function rng() {
      const all = state2.rngStreams = state2.rngStreams || {};
      const r = next(all[name] ?? start());
      all[name] = r.pos;
      return r.value;
    };
  }
  var streamInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

  // src/engine/vitals.js
  var CAL_PER_FOOD_POINT = 70;
  var WATER_PER_QUART = 25;
  var NEED_PACE = 0.85;
  var FOOD_LOSS_PER_HOUR = 1.5 * NEED_PACE;
  var WATER_LOSS_PER_HOUR = 2.5 * NEED_PACE;
  var WORK_FACTOR = 1.5;
  var SLEEP_FACTOR = 0.75;
  var ENERGY_LOSS = { rest: 3 * NEED_PACE, work: 5 * NEED_PACE, walk: 6 * NEED_PACE, heavy: 9 * NEED_PACE };
  var REST_ENERGY_PER_HOUR = 0.25;
  var INJURY_RATE = 0.75;
  var STARVING_DAMAGE = 0.2;
  var DEHYDRATED_DAMAGE = 2;
  var SEARCH_INJURY_CHANCE = 0.03;

  // src/engine/rareweather.js
  var monthOfDay2 = (day) => new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  var SPELLS = {
    ice_storm: {
      months: [11, 0, 1],
      fits: (w) => ["rain", "heavy_rain", "snow"].includes(w.type) && w.low <= 34,
      chance: 0.02,
      days: [1, 2],
      shape: (w, r) => {
        w.high = Math.min(w.high, 33);
        w.nextLow = Math.min(w.nextLow, 28);
        w.wind = 15 + Math.floor(r() * 21);
        delete w.snowInches;
      },
      start: "Freezing rain. Every branch and wire wears a coat of ice. Trees and power lines will come down, and the roads are glass."
    },
    heat_wave: {
      months: [6, 7],
      fits: (w) => ["clear", "cloudy"].includes(w.type),
      chance: 0.012,
      days: [3, 5],
      shape: (w, r) => {
        w.high = 98 + Math.floor(r() * 9);
        w.nextLow = Math.max(w.nextLow, 64);
        w.wind = Math.floor(r() * 6);
      },
      start: "A heat wave. It will be over 100\xB0F in the afternoon. Drink more, and stay in the shade from noon to evening."
    },
    smoke: {
      months: [7, 8],
      fits: (w) => ["clear", "cloudy", "fog"].includes(w.type),
      chance: 0.012,
      days: [3, 7],
      shape: (w) => {
        w.high -= 4;
      },
      start: "Wildfire smoke. The sky is orange and the sun is a red disc. The air burns your throat outside; an N95 mask helps."
    }
  };
  var pickInt = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));
  var SNOW_KEEP = 0.28;
  function rollSpell(state2, day, old = {}) {
    const prev = old.spell;
    const w = state2.weather;
    const r = stream(state2, "weather-rare");
    const month = monthOfDay2(day);
    if (w.type === "snow") {
      const keep = old.type === "snow" || r() < SNOW_KEEP;
      if (!keep) {
        w.type = "rain";
        delete w.snowInches;
      }
    }
    let spell = null;
    if (prev && prev.daysLeft > 1) spell = { id: prev.id, daysLeft: prev.daysLeft - 1, started: false };
    else {
      for (const [id, s] of Object.entries(SPELLS)) {
        if (!s.months.includes(month) || !s.fits(w)) continue;
        if (r() < s.chance) {
          spell = { id, daysLeft: pickInt(r, s.days), started: true };
          break;
        }
      }
    }
    if (!spell) return null;
    w.baseType = w.type;
    w.type = spell.id;
    SPELLS[spell.id].shape(w, r);
    w.nextLow = Math.min(w.nextLow, w.high - 3);
    w.spell = { id: spell.id, daysLeft: spell.daysLeft, first: spell.started };
    return spell;
  }
  function spellStartText(id) {
    return SPELLS[id]?.start || "";
  }

  // src/engine/home.js
  function homeStep(state2, dt, env) {
    const h2 = state2.home;
    const air = env.air;
    let heat = 0;
    if (h2.fireHours > 0) {
      heat += fireHeat(state2);
      h2.fireHours = Math.max(0, h2.fireHours - dt);
      if (h2.fireHours === 0 && state2.location.kind === "home") log(state2, "The fire in the fireplace burns out.");
    }
    if (h2.heaterOn) {
      h2.battery -= 1.5 * dt;
      heat += 20;
      if (h2.battery <= 0) {
        h2.battery = 0;
        h2.heaterOn = false;
        log(state2, "The home battery is empty. The electric heater stops.", "warn");
      }
    }
    const passive = air + 6;
    const lw = windowLoss(h2, "living");
    const target = Math.min(75, passive + heat / lw);
    const rate = heat > 0 ? 0.25 : Math.min(0.9, 0.05 * heatLossFactor(state2) * lw);
    h2.indoorTemp += (target - h2.indoorTemp) * (1 - Math.pow(1 - rate, dt));
    roomsStep(h2, passive, dt);
    const m = (state2.time % 1440 + 1440) % 1440;
    const s = sunFor(state2.time);
    if (m > s.rise && m < s.set) {
      const hours = (s.set - s.rise) / 60;
      h2.battery = Math.min(h2.batteryMax, h2.battery + solarToday(state2) / hours * dt);
    }
    if (built(state2, "rain_barrels") && h2.rawGal < 110) {
      const t = state2.weather.type;
      const perH = t === "heavy_rain" ? 5 : t === "rain" || t === "windstorm" ? 2 : 0;
      if (perH) h2.rawGal = Math.min(110, h2.rawGal + perH * dt);
    }
    if (h2.tapWorks && (air < 25 || dayIndex(state2.time) >= h2.tapStopDay)) {
      h2.tapWorks = false;
      log(state2, air < 25 ? "Hard freeze. The water pipes are frozen. The kitchen tap stops." : "The kitchen tap coughs and stops. The city water is gone now.", "warn");
    }
  }
  var ROOMS = [
    { id: "living", label: "Living room" },
    { id: "kitchen", label: "Kitchen" },
    { id: "bedroom", label: "Bedroom" },
    { id: "bath", label: "Bathroom" }
  ];
  var OUT_RATE = 0.05;
  var DOOR_OPEN = 0.15;
  var DOOR_CLOSED = 0.02;
  var BROKEN = 1.5;
  var BOARDED = 0.3;
  function ensureRooms(h2) {
    if (!h2.rooms) {
      h2.rooms = {};
      for (const r of ROOMS) if (r.id !== "living") h2.rooms[r.id] = { temp: h2.indoorTemp };
    }
    if (!h2.windows) h2.windows = {};
    if (!h2.doorsClosed) h2.doorsClosed = {};
    return h2;
  }
  function windowLoss(h2, room) {
    const w = h2.windows?.[room];
    if (!w) return 1;
    return 1 + BROKEN * Math.max(0, (w.broken || 0) - (w.boarded || 0)) + BROKEN * BOARDED * (w.boarded || 0);
  }
  var LIVING_SHARE = 1 / 3;
  function roomsStep(h2, passive, dt) {
    ensureRooms(h2);
    for (const [id, r] of Object.entries(h2.rooms)) {
      const kDoor = (h2.doorsClosed[id] ? DOOR_CLOSED : DOOR_OPEN) * LIVING_SHARE;
      h2.indoorTemp += (r.temp - h2.indoorTemp) * (1 - Math.pow(1 - kDoor, dt));
    }
    for (const [id, r] of Object.entries(h2.rooms)) {
      const kOut = OUT_RATE * windowLoss(h2, id);
      const kDoor = h2.doorsClosed[id] ? DOOR_CLOSED : DOOR_OPEN;
      const target = (kOut * passive + kDoor * h2.indoorTemp) / (kOut + kDoor);
      const rate = Math.min(0.9, kOut + kDoor);
      r.temp += (target - r.temp) * (1 - Math.pow(1 - rate, dt));
    }
  }
  function roomTemp(state2, room) {
    const h2 = state2.home;
    if (room === "living" || !h2.rooms?.[room]) return h2.indoorTemp;
    return h2.rooms[room].temp;
  }
  function breakWindow(state2, room) {
    var _a;
    const h2 = ensureRooms(state2.home);
    const w = (_a = h2.windows)[room] || (_a[room] = { broken: 0, boarded: 0 });
    w.broken += 1;
  }
  function boardWindow(state2, room) {
    const h2 = ensureRooms(state2.home);
    const w = h2.windows[room];
    if (!w || (w.boarded || 0) >= (w.broken || 0)) return false;
    w.boarded = (w.boarded || 0) + 1;
    return true;
  }
  var SLEEP_SPOTS = { bedroom: { label: "Bedroom", bed: 10 }, living: { label: "By the fire", bed: 6 } };
  function sleepSpot(state2) {
    return SLEEP_SPOTS[state2.home.sleepSpot] ? state2.home.sleepSpot : "bedroom";
  }
  function setSleepSpot(state2, spot) {
    if (!SLEEP_SPOTS[spot]) return false;
    state2.home.sleepSpot = spot;
    return true;
  }
  function sleepTemp(state2) {
    const spot = sleepSpot(state2);
    return { temp: roomTemp(state2, spot), bed: SLEEP_SPOTS[spot].bed, spot };
  }
  function setDoor(state2, room, closed) {
    const h2 = ensureRooms(state2.home);
    if (!h2.rooms[room]) return false;
    h2.doorsClosed[room] = !!closed;
    return true;
  }
  var WINDOW_BREAK = { windstorm: 0.08, ice_storm: 0.1, heavy_rain: 0.01 };
  var WINDOW_ROOMS = ["living", "kitchen", "bedroom", "bath"];
  function stormWindows(state2) {
    const p = WINDOW_BREAK[state2.weather?.type];
    if (!p) return null;
    const r = stream(state2, "home");
    if (r() >= p) return null;
    const room = WINDOW_ROOMS[Math.floor(r() * WINDOW_ROOMS.length)];
    breakWindow(state2, room);
    const label = ROOMS.find((x) => x.id === room)?.label?.toLowerCase() || room;
    log(state2, `A crash in the night: the storm broke a window in the ${label}. Cold air pours in. Board it up.`, "warn");
    return room;
  }
  var WATER_WARN = [10, 3];
  function waterWarning(state2) {
    const h2 = state2.home;
    if (h2.tapWorks) return null;
    const gal = (h2.tankGal || 0) + (h2.safeGal || 0);
    const lvl = WATER_WARN.filter((x) => gal < x).pop() ?? null;
    if (lvl == null) {
      delete h2.waterWarned;
      return null;
    }
    if (h2.waterWarned != null && h2.waterWarned <= lvl) return null;
    h2.waterWarned = lvl;
    log(state2, lvl <= 3 ? `Only ${gal.toFixed(1)} gal of clean water left. Find water today: rain, a creek to boil, or bottles in stores.` : `The stored water is getting low (${gal.toFixed(1)} gal). Rain barrels and a filter would keep it full.`, lvl <= 3 ? "danger" : "warn");
    return lvl;
  }
  function homeDaily(state2) {
    stormWindows(state2);
    waterWarning(state2);
    const filtered = runAutoFilter(state2);
    if (filtered >= 0.25) log(state2, `The filter station cleaned ${filtered.toFixed(1)} gal of rain water overnight.`, "good");
  }
  var homeSystem = {
    id: "home",
    label: "Home base",
    order: 1005,
    // right after the legacy rules, before the dog: the same order as before
    version: 1,
    legacy: true,
    // state.home was in saves before the engine; newGame() makes it
    owns: ["home"],
    // The fire and the battery run out inside a day.
    catchUp: "event",
    step: (state2, dtHours, ctx) => homeStep(state2, dtHours, environment(state2, ctx.mode)),
    daily: (state2) => homeDaily(state2)
  };

  // src/data/places.js
  var CATEGORIES = {
    supermarket: {
      label: "Supermarket",
      color: "#d9a441",
      stock: 0.85,
      zones: 8,
      zoneMinutes: 12,
      dark: true,
      zoneName: "aisle",
      loot: [
        { id: "canned_food", w: 30 },
        { id: "dry_food", w: 18 },
        { id: "water_bottle", w: 10 },
        { id: "peanut_butter", w: 8 },
        { id: "snacks", w: 10 },
        { id: "dog_food", w: 6 },
        { id: "batteries", w: 6 },
        { id: "bleach", w: 3 },
        { id: "pain_pills", w: 3 },
        { id: "flea_spray", w: 2 },
        { id: "lighter", w: 3 },
        { id: "comfort", w: 2 },
        { id: "canned_fruit", w: 8 },
        { id: "instant_noodles", w: 8 },
        { id: "chips", w: 5 },
        { id: "oatmeal", w: 5 },
        { id: "soda", w: 4 },
        { id: "sports_drink", w: 4 },
        { id: "candles", w: 2 },
        { id: "matches", w: 2 },
        { id: "trash_bags", w: 2 },
        { id: "toilet_paper", w: 3 },
        { id: "soap", w: 2 },
        { id: "toothpaste", w: 2 },
        { id: "can_opener", w: 1 },
        { id: "cooking_pot", w: 1 },
        { id: "vitamins", w: 1 },
        { id: "book_cooking", w: 0.6 },
        { id: "waxed_cheese", w: 5, fridge: true },
        { id: "cotton_hoodie", w: 0.8 }
      ],
      entryText: "The doors are open. The air smells of rotten food. It is dark inside."
    },
    convenience: {
      label: "Convenience store",
      color: "#c98b3c",
      stock: 0.75,
      zones: 2,
      zoneMinutes: 8,
      zoneName: "shelf area",
      loot: [
        { id: "snacks", w: 30 },
        { id: "water_bottle", w: 15 },
        { id: "canned_food", w: 10 },
        { id: "batteries", w: 12 },
        { id: "lighter", w: 12 },
        { id: "pain_pills", w: 5 },
        { id: "energy_bar", w: 10 },
        { id: "jerky", w: 8 },
        { id: "chips", w: 10 },
        { id: "soda", w: 8 },
        { id: "sports_drink", w: 6 },
        { id: "instant_noodles", w: 5 },
        { id: "matches", w: 3 },
        { id: "ibuprofen", w: 3 },
        { id: "hand_warmers", w: 2 },
        { id: "waxed_cheese", w: 3, fridge: true }
      ],
      entryText: "The glass door is broken. Shelves are half empty."
    },
    gas: {
      label: "Gas station",
      color: "#9c6b3a",
      stock: 0.75,
      zones: 2,
      zoneMinutes: 10,
      zoneName: "shop area",
      loot: [
        { id: "snacks", w: 30 },
        { id: "water_bottle", w: 12 },
        { id: "lighter", w: 12 },
        { id: "batteries", w: 8 },
        { id: "propane_1lb", w: 8 },
        { id: "tarp", w: 3 },
        { id: "wiring", w: 4 },
        { id: "pipe_fittings", w: 3 },
        { id: "metal_bin", w: 3 },
        { id: "energy_bar", w: 8 },
        { id: "jerky", w: 8 },
        { id: "chips", w: 8 },
        { id: "soda", w: 6 },
        { id: "sports_drink", w: 5 },
        { id: "duct_tape", w: 3 },
        { id: "paper_map", w: 4 },
        { id: "hand_warmers", w: 2 },
        { id: "gas_can", w: 6 }
      ],
      entryText: "The pumps have no power. The small shop is still closed."
    },
    pharmacy: {
      label: "Pharmacy",
      color: "#5fb3a6",
      stock: 0.4,
      zones: 4,
      zoneMinutes: 20,
      dark: true,
      zoneName: "section",
      lockedZone: { dc: 12, name: "pharmacy counter" },
      loot: [
        { id: "pain_pills", w: 15 },
        { id: "first_aid", w: 15 },
        { id: "antibiotics", w: 8 },
        { id: "ors", w: 10 },
        { id: "snacks", w: 10 },
        { id: "water_bottle", w: 6 },
        { id: "n95", w: 8 },
        { id: "batteries", w: 6 },
        { id: "flea_spray", w: 3 },
        { id: "bandages", w: 12 },
        { id: "ibuprofen", w: 10 },
        { id: "vitamins", w: 5 },
        { id: "sports_drink", w: 4 },
        { id: "energy_bar", w: 4 },
        { id: "soap", w: 3 },
        { id: "toothpaste", w: 3 },
        { id: "toilet_paper", w: 3 },
        { id: "water_tablets", w: 2 },
        { id: "hand_warmers", w: 2 },
        { id: "book_first_aid", w: 1.5 }
      ],
      entryText: "The store is dark. The pharmacy counter at the back has a metal gate."
    },
    clinic: {
      label: "Clinic",
      color: "#4f9c92",
      stock: 0.7,
      zones: 3,
      zoneMinutes: 20,
      zoneName: "room",
      bodies: true,
      loot: [
        { id: "first_aid", w: 20 },
        { id: "antibiotics", w: 3 },
        { id: "n95", w: 15 },
        { id: "pain_pills", w: 10 },
        { id: "saline", w: 10 },
        { id: "ors", w: 6 },
        { id: "bandages", w: 15 },
        { id: "ibuprofen", w: 6 },
        { id: "soap", w: 3 },
        { id: "book_first_aid", w: 1.5 }
      ],
      entryText: "Notices about the outbreak cover the door."
    },
    hospital: {
      label: "Hospital",
      color: "#7fd1c4",
      stock: 0.7,
      zones: 12,
      zoneMinutes: 30,
      dark: true,
      zoneName: "ward",
      bodies: true,
      entryMorale: -5,
      loot: [
        { id: "first_aid", w: 18 },
        { id: "antibiotics", w: 6 },
        { id: "saline", w: 15 },
        { id: "pain_pills", w: 12 },
        { id: "n95", w: 12 },
        { id: "ors", w: 8 },
        { id: "snacks", w: 5 },
        { id: "bandages", w: 15 },
        { id: "ibuprofen", w: 6 },
        { id: "blanket", w: 4 },
        { id: "sports_drink", w: 3 },
        { id: "book_first_aid", w: 1 }
      ],
      entryText: "The hospital is dark and silent. Many people came here at the end."
    },
    hardware: {
      label: "Hardware store",
      color: "#8a8f99",
      stock: 0.7,
      zones: 8,
      zoneMinutes: 20,
      dark: true,
      zoneName: "aisle",
      loot: [
        { id: "tarp", w: 15 },
        { id: "pry_bar", w: 6 },
        { id: "propane_1lb", w: 12 },
        { id: "batteries", w: 10 },
        { id: "flashlight", w: 6 },
        { id: "gloves", w: 8 },
        { id: "seeds", w: 8 },
        { id: "bleach", w: 5 },
        { id: "lighter", w: 6 },
        { id: "firewood", w: 4 },
        { id: "toolkit", w: 6 },
        { id: "scrap_wood", w: 12 },
        { id: "hardware_parts", w: 14 },
        { id: "wiring", w: 10 },
        { id: "pipe_fittings", w: 10 },
        { id: "plastic_sheet", w: 10 },
        { id: "insulation", w: 8 },
        { id: "metal_bin", w: 6 },
        { id: "rain_barrel", w: 5 },
        { id: "stove_kit", w: 2 },
        { id: "water_filter", w: 3 },
        { id: "snare_wire", w: 4 },
        { id: "duct_tape", w: 10 },
        { id: "rope", w: 6 },
        { id: "multitool", w: 3 },
        { id: "knife", w: 3 },
        { id: "candles", w: 3 },
        { id: "matches", w: 3 },
        { id: "trash_bags", w: 5 },
        { id: "radio", w: 2 },
        { id: "book_repair", w: 1.5 },
        { id: "gas_can", w: 3 },
        { id: "generator", w: 1.2 }
      ],
      entryText: "Long dark aisles. The tool racks are partly empty."
    },
    outdoor: {
      label: "Outdoor store",
      color: "#6f9a5b",
      stock: 0.5,
      zones: 4,
      zoneMinutes: 20,
      zoneName: "section",
      loot: [
        { id: "water_filter", w: 10 },
        { id: "winter_coat", w: 8 },
        { id: "winter_hat", w: 10 },
        { id: "gloves", w: 10 },
        { id: "boots", w: 8 },
        { id: "rain_jacket", w: 10 },
        { id: "propane_1lb", w: 8 },
        { id: "flashlight", w: 6 },
        { id: "snacks", w: 6 },
        { id: "backpack", w: 3 },
        { id: "plastic_sheet", w: 6 },
        { id: "sleeping_bag", w: 6 },
        { id: "wool_socks", w: 8 },
        { id: "hand_warmers", w: 8 },
        { id: "rope", w: 6 },
        { id: "knife", w: 5 },
        { id: "multitool", w: 4 },
        { id: "cooking_pot", w: 4 },
        { id: "water_tablets", w: 6 },
        { id: "energy_bar", w: 6 },
        { id: "jerky", w: 5 },
        { id: "paper_map", w: 3 },
        { id: "radio", w: 3 },
        { id: "matches", w: 4 },
        { id: "book_survival", w: 2 },
        { id: "book_cooking", w: 1 },
        { id: "fishing_rod", w: 5 },
        { id: "fishing_line", w: 6 },
        { id: "bow", w: 4 },
        { id: "arrows", w: 6 },
        { id: "snare_wire", w: 4 },
        { id: "rifle_rounds", w: 1.5 },
        { id: "rifle", w: 0.5 },
        { id: "thermal_underwear", w: 6 },
        { id: "fleece_jacket", w: 6 },
        { id: "wool_sweater", w: 3 },
        { id: "windbreaker", w: 3 }
      ],
      entryText: "Racks of jackets and boots. This place has good winter gear."
    },
    fire: {
      label: "Fire station",
      color: "#c0584a",
      stock: 0.9,
      zones: 3,
      zoneMinutes: 20,
      zoneName: "room",
      locked: true,
      loot: [
        { id: "first_aid", w: 20 },
        { id: "n95", w: 15 },
        { id: "pry_bar", w: 6 },
        { id: "flashlight", w: 8 },
        { id: "batteries", w: 8 },
        { id: "water_bottle", w: 10 },
        { id: "gloves", w: 6 },
        { id: "toolkit", w: 8 },
        { id: "bandages", w: 12 },
        { id: "blanket", w: 6 },
        { id: "rope", w: 6 },
        { id: "radio", w: 3 },
        { id: "energy_bar", w: 6 },
        { id: "book_first_aid", w: 1 },
        { id: "book_survival", w: 0.5 },
        { id: "thermal_underwear", w: 1 }
      ],
      entryText: "The engine bay is empty. The crews went out on calls and did not come back."
    },
    house: {
      label: "House",
      color: "#aaaaaa",
      stock: 0.8,
      zones: 6,
      zoneMinutes: 18,
      zoneName: "room",
      loot: [
        { id: "canned_food", w: 10 },
        { id: "dry_food", w: 4 },
        { id: "snacks", w: 4 },
        { id: "broken_radio", w: 1 },
        { id: "old_toaster", w: 1 },
        { id: "desk_lamp", w: 1.25 },
        { id: "extension_cord", w: 1.5 },
        { id: "wooden_chair", w: 0.75 },
        { id: "garden_hose", w: 0.75 },
        { id: "broken_bike", w: 0.25 },
        { id: "peanut_butter", w: 2.5 },
        { id: "water_bottle", w: 5 },
        { id: "pain_pills", w: 6 },
        { id: "first_aid", w: 4 },
        { id: "antibiotics", w: 2 },
        { id: "batteries", w: 6 },
        { id: "winter_hat", w: 4 },
        { id: "gloves", w: 4 },
        { id: "rain_jacket", w: 3 },
        { id: "comfort", w: 5 },
        { id: "firewood", w: 4 },
        { id: "dog_food", w: 2 },
        { id: "lighter", w: 4 },
        { id: "toolkit", w: 2 },
        { id: "scrap_wood", w: 3 },
        { id: "hardware_parts", w: 3 },
        { id: "wiring", w: 2 },
        { id: "pipe_fittings", w: 2 },
        { id: "metal_bin", w: 2 },
        { id: "rain_barrel", w: 1 },
        { id: "battery_module", w: 0.6 },
        { id: "gas_can", w: 1.5 },
        { id: "generator", w: 0.4 },
        { id: "canned_fruit", w: 2.5 },
        { id: "instant_noodles", w: 2 },
        { id: "oatmeal", w: 1.5 },
        { id: "chips", w: 1.5 },
        { id: "soda", w: 3 },
        { id: "bandages", w: 3 },
        { id: "ibuprofen", w: 3 },
        { id: "candles", w: 4 },
        { id: "matches", w: 3 },
        { id: "blanket", w: 4 },
        { id: "wool_socks", w: 3 },
        { id: "toilet_paper", w: 4 },
        { id: "soap", w: 3 },
        { id: "toothpaste", w: 2 },
        { id: "can_opener", w: 2 },
        { id: "cooking_pot", w: 2 },
        { id: "duct_tape", w: 2 },
        { id: "knife", w: 1 },
        { id: "radio", w: 1 },
        { id: "book_first_aid", w: 0.6 },
        { id: "book_repair", w: 0.6 },
        { id: "book_cooking", w: 0.8 },
        { id: "book_survival", w: 0.4 },
        { id: "thermal_underwear", w: 2 },
        { id: "wool_sweater", w: 3 },
        { id: "cotton_hoodie", w: 4 },
        { id: "fleece_jacket", w: 2 },
        { id: "windbreaker", w: 1 },
        { id: "fishing_rod", w: 1.5 },
        { id: "fishing_line", w: 1 },
        { id: "rifle", w: 0.3 },
        { id: "rifle_rounds", w: 0.4 },
        { id: "phone", w: 1.5 },
        { id: "bow", w: 0.3 },
        { id: "arrows", w: 0.4 },
        { id: "backpack", w: 1 }
      ]
    }
  };
  var BIG_BRANDS = ["Costco", "WinCo", "Fred Meyer", "Walmart", "Home Depot", "Lowe's", "Target"];
  var HOUSE_ROOMS = ["kitchen", "living room", "bedroom", "bathroom", "second bedroom", "garage"];

  // src/engine/placesdb.js
  var LIST = [];
  var INDEX = {};
  function setPlaces(list) {
    LIST = list;
    INDEX = Object.fromEntries(list.map((p) => [p.id, p]));
  }
  var getPlace = (id) => INDEX[id];

  // src/engine/season.js
  var SEASONS = {
    winter: { label: "Winter", months: [10, 11, 0, 1] },
    // Nov to Feb: cold, wet, dark
    spring: { label: "Spring", months: [2, 3, 4] },
    summer: { label: "Summer", months: [5, 6, 7] },
    fall: { label: "Fall", months: [8, 9] }
  };
  function seasonOf(t) {
    const m = calendar(t).month;
    return Object.keys(SEASONS).find((k) => SEASONS[k].months.includes(m));
  }
  function overgrowth(t) {
    const days = Math.max(0, dayIndex(t));
    return Math.min(1, 0.08 + days / 730);
  }
  var SEASON_START_TEXT = {
    spring: "Spring. The days are longer. Green shoots push up through the cracks in the roads.",
    summer: "Summer. The city is green and quiet. Grass grows tall in the streets and on the lawns.",
    fall: "Fall. The leaves turn and drop. They pile up on the cars and fill the gutters.",
    winter: "Winter. Cold rain and short days. Dead weeds bend over the sidewalks."
  };
  var GROWTH_TEXT = [
    "Moss grows on the north side of the parked cars.",
    "Weeds come up in the cracks of the parking lots.",
    "Blackberry vines climb over the fences on your street.",
    "Ivy covers the walls of the stores. Some windows are green now.",
    "Small trees grow in the gutters and on the flat roofs.",
    "The lawns are fields now. Deer walk down the middle of the street.",
    "Grass hides the road lines. Some side streets look like trails.",
    "Young alder trees stand in the parking lots, taller than the cars."
  ];
  function seasonDaily(state2, day) {
    const t = day * 1440;
    const prev = state2.season || seasonOf(t);
    const now = seasonOf(t);
    if (now !== prev) log(state2, SEASON_START_TEXT[now], "story");
    state2.season = now;
    if (calendar(t).date === 24 && day > 0) {
      const n = Math.round(day / 30.4) - 1;
      log(state2, GROWTH_TEXT[Math.min(GROWTH_TEXT.length - 1, Math.max(0, n))], "story");
    }
  }
  var LEAF = { winter: 0.4, spring: 0.8, summer: 1, fall: 0.7 };
  function overgrowthWalk(t) {
    const og = overgrowth(t);
    if (og <= 0.25) return 1;
    return 1 - 0.15 * ((og - 0.25) / 0.75) * LEAF[seasonOf(t)];
  }
  function animalCover(t) {
    return Math.min(1, overgrowth(t) * LEAF[seasonOf(t)] * 1.2);
  }

  // src/core/activity.js
  var source = { sys: null, hook: null };
  function currentSource() {
    return source;
  }
  function withSource(src, fn) {
    const old = source;
    source = { ...old, ...src };
    try {
      return fn();
    } finally {
      source = old;
    }
  }
  var SPLIT = /* @__PURE__ */ new Set(["player", "home", "location", "dog", "weather", "stats", "places", "houses", "houseAreas", "flags", "world", "systemVersions", "rngStreams"]);
  var SKIP = /* @__PURE__ */ new Set(["log", "journal"]);
  var h = (v) => hashString(JSON.stringify(v ?? null)).toString(36);
  function fieldHashes(s) {
    const out2 = {};
    for (const [k, v] of Object.entries(s)) {
      if (SKIP.has(k)) continue;
      if (SPLIT.has(k) && v && typeof v === "object" && !Array.isArray(v)) {
        for (const [k2, v2] of Object.entries(v)) out2[`${k}.${k2}`] = h(v2);
      } else out2[k] = h(v);
    }
    return out2;
  }
  function changedPaths(before, after) {
    const keys = /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].filter((k) => before[k] !== after[k]).sort();
  }
  function createActivity({ limit = 100 } = {}) {
    const records = [];
    let open = null;
    let snap = null;
    let n = 0;
    let deep = false;
    function begin(state2, action) {
      if (open) end(state2);
      open = {
        n: ++n,
        action,
        t0: state2.time,
        t1: state2.time,
        minutes: 0,
        lines: [],
        rng: { shared: false, streams: [] },
        changed: null
      };
      snap = {
        rngState: state2.rngState,
        streams: { ...state2.rngStreams || {} },
        fields: deep ? fieldHashes(state2) : null
      };
      return open;
    }
    function end(state2) {
      if (!open) return null;
      const r = open;
      r.t1 = state2.time;
      r.minutes = r.t1 - r.t0;
      r.rng.shared = state2.rngState !== snap.rngState;
      const now = state2.rngStreams || {};
      r.rng.streams = Object.keys(now).filter((k) => now[k] !== snap.streams[k]).sort();
      if (snap.fields) r.changed = changedPaths(snap.fields, fieldHashes(state2));
      records.push(r);
      if (records.length > limit) records.splice(0, records.length - limit);
      open = null;
      snap = null;
      return r;
    }
    function line(state2, entry) {
      const src = currentSource();
      const l = { t: entry.t, text: entry.text, kind: entry.kind, sys: src.sys || null, hook: src.hook || null };
      if (open) open.lines.push(l);
      else {
        records.push({ n: ++n, action: "other", t0: entry.t, t1: entry.t, minutes: 0, lines: [l], rng: null, changed: null });
        if (records.length > limit) records.splice(0, records.length - limit);
      }
    }
    return {
      begin,
      end,
      line,
      records: (count2 = limit) => records.slice(-count2),
      clear: () => {
        records.length = 0;
        open = null;
        snap = null;
      },
      setDeep: (on) => {
        deep = !!on;
      },
      isDeep: () => deep
    };
  }

  // src/core/systems.js
  var HOOKS = ["init", "step", "daily"];
  var KNOWN = /* @__PURE__ */ new Set(["id", "order", "version", "migrations", "label", "legacy", "owns", "effects", "catchUp", ...HOOKS]);
  var CATCH_UP = ["exact", "approx", "event"];
  function defineSystem(sys) {
    if (!sys || typeof sys.id !== "string" || !sys.id) throw new Error("A system needs an id");
    for (const k of Object.keys(sys)) {
      if (!KNOWN.has(k)) throw new Error(`System "${sys.id}": unknown field "${k}"`);
    }
    for (const h2 of HOOKS) {
      if (sys[h2] != null && typeof sys[h2] !== "function") throw new Error(`System "${sys.id}": ${h2} must be a function`);
    }
    const version = sys.version ?? 1;
    if (!Number.isInteger(version) || version < 1) throw new Error(`System "${sys.id}": version must be a whole number from 1`);
    if (sys.owns != null && (!Array.isArray(sys.owns) || sys.owns.some((f) => typeof f !== "string" || !f))) {
      throw new Error(`System "${sys.id}": owns must be a list of state field names`);
    }
    if (sys.catchUp != null && !CATCH_UP.includes(sys.catchUp)) {
      throw new Error(`System "${sys.id}": catchUp must be one of ${CATCH_UP.join(", ")}`);
    }
    const migrations = sys.migrations || {};
    for (let v = 2; v <= version; v++) {
      if (typeof migrations[v] !== "function") throw new Error(`System "${sys.id}": no migration to version ${v}`);
    }
    return Object.freeze({ order: 100, ...sys, version, migrations });
  }
  function createSystems(list = [], { dev = false } = {}) {
    const byId2 = /* @__PURE__ */ new Map();
    const owner = /* @__PURE__ */ new Map();
    let ordered = [];
    function add(sys) {
      const s = defineSystem(sys);
      if (byId2.has(s.id)) throw new Error(`System "${s.id}" is already in the list`);
      for (const f of s.owns || []) {
        if (owner.has(f)) throw new Error(`Field "${f}" is owned by both "${owner.get(f)}" and "${s.id}"`);
      }
      for (const f of s.owns || []) owner.set(f, s.id);
      byId2.set(s.id, s);
      ordered = [...byId2.values()].sort((a, b) => a.order - b.order);
      return s;
    }
    for (const s of list) add(s);
    const snapOthers = (state2, id) => {
      const allowed = new Set(byId2.get(id)?.effects || []);
      const out2 = {};
      for (const [f, who] of owner) if (who !== id && !allowed.has(f)) out2[f] = JSON.stringify(state2[f] ?? null);
      return out2;
    };
    function run2(hook, state2, arg, ctx) {
      for (const s of ordered) {
        if (!s[hook]) continue;
        const call = () => s[hook](state2, arg, ctx);
        if (!dev || !owner.size) {
          withSource({ sys: s.id, hook }, call);
          continue;
        }
        const before = snapOthers(state2, s.id);
        withSource({ sys: s.id, hook }, call);
        for (const [f, v] of Object.entries(before)) {
          if (JSON.stringify(state2[f] ?? null) !== v) {
            throw new Error(`Dual write: system "${s.id}" changed "${f}" in ${hook}(), but "${owner.get(f)}" owns it`);
          }
        }
      }
    }
    return {
      add,
      get: (id) => byId2.get(id),
      ids: () => ordered.map((s) => s.id),
      ownerOf: (field) => owner.get(field) || null,
      // Systems that have not said how they catch up: reduced or abstract
      // simulation must not skip time for these.
      missingCatchUp: () => ordered.filter((s) => !s.catchUp).map((s) => s.id),
      list: () => ordered.slice(),
      init: (state2, ctx) => {
        run2("init", state2, void 0, ctx);
        state2.systemVersions = Object.fromEntries(ordered.map((s) => [s.id, s.version]));
      },
      step: (state2, dtHours, ctx) => run2("step", state2, dtHours, ctx),
      daily: (state2, day, ctx) => run2("daily", state2, day, ctx)
    };
  }

  // src/core/clock.js
  var STEP_MINUTES = 10;
  var DAY_START_MINUTE = 5 * 60;
  var dayIndex2 = (t) => Math.floor(t / 1440);
  var gameDay = (t) => dayIndex2(t - DAY_START_MINUTE);
  function sendDeath(state2, events) {
    if (!state2.dead || !events || state2.deathSent) return;
    state2.deathSent = true;
    events.emit("player.died", { cause: state2.dead.cause, days: state2.dead.days, time: state2.time });
  }
  function createClock({ systems, events = null, stepMinutes = STEP_MINUTES } = {}) {
    if (!systems) throw new Error("The clock needs a systems list");
    let running = false;
    function advance(state2, minutes, mode = "rest") {
      if (!(minutes >= 0)) throw new Error(`Bad number of minutes: ${minutes}`);
      if (running) throw new Error("Time was moved inside a clock step (time charged twice)");
      running = true;
      try {
        return run2(state2, minutes, mode);
      } finally {
        running = false;
      }
    }
    function run2(state2, minutes, mode) {
      let left = minutes;
      const ctx = { mode, events, clock: api };
      api.lastStopped = false;
      while (left > 1e-4 && !state2.dead) {
        const step = Math.min(stepMinutes, left);
        const before = state2.time;
        state2.time += step;
        left -= step;
        const dBefore = gameDay(before);
        const dAfter = gameDay(state2.time);
        for (let d = dBefore + 1; d <= dAfter; d++) {
          systems.daily(state2, d, ctx);
          events?.emit("day.start", { day: d, time: state2.time });
        }
        systems.step(state2, step / 60, ctx);
        if (state2._stop) {
          delete state2._stop;
          api.lastStopped = true;
          break;
        }
      }
      sendDeath(state2, events);
      return state2;
    }
    const api = { advance, stepMinutes, lastStopped: false };
    return api;
  }

  // src/core/save.js
  function migrate(state2, { version, gameMigrations = {}, systems = null } = {}) {
    let s = structuredCloneSafe(state2);
    if (s.version == null) s.version = 1;
    s.version = Number(s.version);
    if (!Number.isInteger(s.version) || s.version < 1) throw new Error(`Bad save version: ${state2.version}`);
    if (version != null) {
      if (s.version > version) throw new Error(`This save is from a newer game (v${s.version}). Update the game first.`);
      while (s.version < version) {
        const to = s.version + 1;
        const fn = gameMigrations[to];
        if (typeof fn !== "function") throw new Error(`No upgrade from save v${s.version} to v${to}`);
        s = fn(s) || s;
        s.version = to;
      }
    }
    if (systems) {
      if (!s.systemVersions) {
        s.systemVersions = Object.fromEntries(systems.list().filter((sys) => sys.legacy).map((sys) => [sys.id, 1]));
      }
      for (const sys of systems.list()) {
        let v = s.systemVersions[sys.id];
        if (v == null) {
          if (sys.init) sys.init(s, {});
          s.systemVersions[sys.id] = sys.version;
          continue;
        }
        if (v > sys.version) throw new Error(`Save has ${sys.id} v${v}, game has v${sys.version}`);
        while (v < sys.version) {
          v += 1;
          s = sys.migrations[v](s) || s;
        }
        s.systemVersions[sys.id] = v;
      }
    }
    return s;
  }
  function structuredCloneSafe(o) {
    return typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o));
  }

  // src/core/profiler.js
  var FRAME_BUDGET_MS = 1e3 / 30;

  // src/core/cells.js
  var M_PER_DEG_LAT = 111320;
  var DEFAULT_CELL_METERS = 256;
  function createGrid({ origin, cellMeters = DEFAULT_CELL_METERS, radiusMiles = 15 } = {}) {
    if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) throw new Error("The grid needs an origin { lat, lon }");
    if (!(cellMeters > 0)) throw new Error("cellMeters must be above 0");
    const mPerDegLon = M_PER_DEG_LAT * Math.cos(origin.lat * Math.PI / 180);
    const radiusM = radiusMiles * 1609.344;
    const maxCell = Math.ceil(radiusM / cellMeters);
    const toMeters = ({ lat, lon }) => ({ x: (lon - origin.lon) * mPerDegLon, z: (origin.lat - lat) * M_PER_DEG_LAT });
    const toLatLon = ({ x, z }) => ({ lat: origin.lat - z / M_PER_DEG_LAT, lon: origin.lon + x / mPerDegLon });
    const keyOf = (cx, cz) => `${cx},${cz}`;
    const parse = (key) => {
      const [cx, cz] = key.split(",").map(Number);
      return { cx, cz };
    };
    function cellAt(pos) {
      const m = toMeters(pos);
      const cx = Math.floor(m.x / cellMeters);
      const cz = Math.floor(m.z / cellMeters);
      return { cx, cz, key: keyOf(cx, cz) };
    }
    function center(key) {
      const { cx, cz } = parse(key);
      return toLatLon({ x: (cx + 0.5) * cellMeters, z: (cz + 0.5) * cellMeters });
    }
    function inArea(key) {
      const { cx, cz } = parse(key);
      const x = (cx + 0.5) * cellMeters;
      const z = (cz + 0.5) * cellMeters;
      return Math.hypot(x, z) <= radiusM + cellMeters;
    }
    function bucket(list) {
      const out2 = /* @__PURE__ */ new Map();
      for (const it of list) {
        const k = cellAt(it).key;
        if (!out2.has(k)) out2.set(k, []);
        out2.get(k).push(it);
      }
      return out2;
    }
    return { origin, cellMeters, radiusM, maxCell, toMeters, toLatLon, keyOf, parse, cellAt, center, inArea, bucket };
  }

  // src/core/changes.js
  var CHANGE_KINDS = ["taken", "opened", "closed", "emptied", "moved", "damaged", "discovered", "set"];
  function log2(state2) {
    state2.world = state2.world || {};
    state2.world.changes = state2.world.changes || {};
    return state2.world.changes;
  }
  function recordChange(state2, locKey, change) {
    if (!locKey) throw new Error("A change needs a location key");
    if (!change || !change.o) throw new Error("A change needs an object id (o)");
    if (!CHANGE_KINDS.includes(change.k)) throw new Error(`Unknown change kind "${change.k}"`);
    const list = log2(state2)[locKey] = log2(state2)[locKey] || [];
    const rec = { o: String(change.o), k: change.k };
    if (change.v !== void 0) rec.v = change.v;
    if (state2.time != null) rec.t = Math.round(state2.time);
    const same = (r) => r.o === rec.o && (r.k === rec.k || ["opened", "closed"].includes(r.k) && ["opened", "closed"].includes(rec.k));
    const i = list.findIndex(same);
    if (i >= 0) {
      const old = list.splice(i, 1)[0];
      if (rec.k === "set" && old.v && typeof old.v === "object" && rec.v && typeof rec.v === "object") rec.v = { ...old.v, ...rec.v };
    }
    list.push(rec);
    return rec;
  }
  var changesFor = (state2, locKey) => state2.world?.changes?.[locKey] || [];
  var hasChange = (state2, locKey, o, k) => changesFor(state2, locKey).some((r) => r.o === String(o) && r.k === k);

  // src/data/events.js
  var raining = (s) => ["rain", "heavy_rain", "windstorm", "ice_storm"].includes(s.weather?.type);
  var dogWithYou = (s) => s.dog?.stage === "joined";
  var inHouse = (s) => s.location?.kind === "house";
  var calMonth = (s) => new Date(Date.UTC(2026, 10, 24) + Math.floor(s.time / 1440) * 864e5).getUTCMonth();
  var isWinter = (s) => [11, 0, 1].includes(calMonth(s));
  var isColdSeason = (s) => [10, 11, 0, 1, 2].includes(calMonth(s));
  var isRainySeason = (s) => [9, 10, 11, 0, 1, 2, 3].includes(calMonth(s));
  var EVENTS = [
    { id: "geese", size: "small", where: "outside", months: [3, 99], text: "A long line of geese flies over, very low and loud. Then it is quiet again." },
    { id: "frost_windows", size: "small", where: "home", months: [3, 99], when: isColdSeason, text: "Frost makes ferns on the inside of the windows." },
    { id: "car_alarm_dies", size: "small", where: "any", months: [3, 5], text: "Far away, a car alarm that has cried for days goes weak, then stops." },
    { id: "shelf_falls", size: "small", where: "inside", months: [3, 99], text: "Somewhere in the building, a shelf gives way with a crash. You hold still until the dust settles." },
    { id: "wind_chimes", size: "small", where: "home", months: [3, 99], text: "A neighbor\u2019s wind chimes ring in the wind. For a moment it sounds like a normal street." },
    { id: "crows", size: "small", where: "outside", months: [3, 99], text: "A crowd of crows lifts off a yard as you pass, shouting at you." },
    { id: "distant_smoke", size: "medium", where: "any", months: [3, 99], text: "A column of smoke rises far to the east. Something is burning, and nobody will put it out." },
    { id: "dogs_howl", size: "medium", where: "any", months: [3, 99], text: "A pack of dogs howls not far away. They sound hungry." },
    { id: "night_crash", size: "small", where: "asleep", months: [3, 99], text: "A crash in the night wakes you. A gutter, or a tree limb. You listen for a long time, then sleep again." },
    { id: "night_owls", size: "small", where: "asleep", months: [3, 99], text: "Owls call to each other outside. You wake, and lie listening until they stop." },
    { id: "night_dogs", size: "medium", where: "asleep", months: [3, 99], text: "Dogs fight somewhere in the street. The noise wakes you, and your heart pounds for a while." },
    { id: "ice_trees_down", size: "medium", where: "any", months: [3, 99], when: (s) => s.weather?.type === "ice_storm", apply: (s) => startHazard(s, "road_blocked", 72), text: "All night and day, branches heavy with ice crack and fall. A big tree comes down across a road near you, and takes the power lines with it." },
    { id: "power_line_down", size: "big", where: "any", months: [3, 99], apply: (s) => startHazard(s, "road_blocked", 48), text: "A loud crack and a crash: a power pole goes down somewhere close. Walking anywhere takes longer for two days." },
    // ---- small ----
    { id: "dog_bone", size: "small", where: "home", months: [3, 99], when: dogWithYou, apply: (s) => {
      s.dog.bond = Math.min(100, s.dog.bond + 3);
    }, text: "The dog comes in proud, with an old bone from a yard. It lies at your feet to chew it. (Bond +3)" },
    { id: "pipe_burst", size: "small", where: "inside", months: [3, 99], when: isColdSeason, text: "A pipe has burst somewhere above. Water runs down a wall and across the floor. You step around it." },
    { id: "crows_porch", size: "small", where: "outside", months: [3, 99], text: "Crows gather on a porch down the street. You know what they found there, and you do not look." },
    { id: "cat_watches", size: "small", where: "outside", months: [3, 99], text: "A thin cat watches you from under a car. When you stop, it is gone." },
    { id: "rain_gutter", size: "small", where: "home", months: [3, 99], when: raining, text: "Rain pours over a blocked gutter in a sheet. It is loud, and somehow it helps." },
    { id: "radio_static", size: "small", where: "home", months: [3, 99], text: "You try the old radio again. Only static on every band. You turn it off." },
    { id: "deer_street", size: "small", where: "outside", months: [4, 99], text: "Two deer stand in the middle of the road, eating the grass in the cracks. They look at you, then walk away slowly." },
    // ---- medium ----
    { id: "feral_dogs", size: "medium", where: "outside", months: [3, 99], apply: (s) => startHazard(s, "feral_dogs", 24), text: "A pack of loose dogs blocks the street ahead, heads low. You back away and go around. For a day you keep to the side streets (walking is slower)." },
    { id: "roof_leak", size: "medium", where: "home", months: [3, 99], when: raining, apply: (s) => {
      s.home.rawGal = (s.home.rawGal || 0) + 2;
      s.home.indoorTemp -= 3;
    }, text: "Water drips through the ceiling in the hall. You put a pot under it: 2 gal of rain water to filter, but the house is colder." },
    { id: "gas_smell", size: "medium", where: "inside", months: [3, 14], when: inHouse, text: "A strong smell of gas in this house. You open a window, and you do not light anything in here." },
    { id: "black_ice", size: "medium", where: "outside", months: [3, 99], when: (s) => isColdSeason(s) && (s.weather?.low ?? 40) < 33, apply: (s) => startHazard(s, "black_ice", 18), text: "Your boot slides on clear ice. Black ice on every road this morning. You walk slowly until it melts." },
    { id: "house_fire_far", size: "medium", where: "any", months: [3, 99], when: (s) => !raining(s), text: "To the south, the sky glows orange under a column of smoke. A house burns there, and the next one catches. The smell reaches you an hour later." },
    // ---- big ----
    { id: "cold_snap", size: "big", where: "any", months: [3, 99], when: isWinter, apply: (s) => startHazard(s, "cold_snap", 72), text: "The air turns hard and dry. A cold snap from the north: the next three days are about 12 \xB0F colder. Keep the fire going." },
    { id: "flood_low_streets", size: "big", where: "any", months: [3, 99], when: (s) => isRainySeason(s) && s.weather?.type === "heavy_rain", apply: (s) => startHazard(s, "flood", 24), text: "The creeks are over their banks. Low streets are under brown water, and you must go around them for a day." },
    { id: "bridge_debris", size: "big", where: "outside", months: [4, 99], apply: (s) => startHazard(s, "road_blocked", 48), text: "A pile-up of cars and a fallen sign block an overpass. You must find other ways for a while." }
  ];

  // src/engine/status.js
  var STAGES = {
    food: [
      [50, "", ""],
      [25, "Hungry", "Below 25: wounds heal at half speed and health stops refilling."],
      [0.01, "Very hungry", "Wounds heal at half speed. Health does not refill. Sleep rests you less."],
      [0, "Starving", "You lose health every hour."]
    ],
    water: [
      [50, "", ""],
      [25, "Thirsty", "Below 25: \u22122 on d20 rolls and health stops refilling."],
      [0.01, "Very thirsty", "\u22122 on d20 rolls. Wounds heal at half speed. Health does not refill."],
      [0, "Dehydrated", "You lose 2 health every hour."]
    ],
    warmth: [
      [50, "", ""],
      [25, "Cold", "You get hungry and tired faster."],
      [0.01, "Hypothermia", "\u22123 on d20 rolls. Health does not refill."],
      [0, "Freezing", "You lose 5 health every hour."]
    ],
    energy: [
      [50, "", ""],
      [25, "Tired", "\u22122 on d20 rolls."],
      [0.01, "Exhausted", "\u22122 on d20 rolls. Sleep soon."],
      [0, "Asleep", "You fall asleep where you are."]
    ],
    health: [
      [50, "", ""],
      [25, "Hurt", "Sleep rests you less."],
      [0.01, "Badly hurt", "\u22123 on d20 rolls. Sleep rests you less."],
      [0, "Dead", ""]
    ],
    morale: [
      [50, "", ""],
      [25, "Low", "Sleep rests you less."],
      [0.01, "Despair", "\u22122 on d20 rolls. Sleep rests you less."],
      [0, "Despair", "\u22122 on d20 rolls. Sleep rests you less."]
    ]
  };
  function statStage(key, v) {
    const rows = STAGES[key];
    for (let i = 0; i < rows.length; i++) if (v >= rows[i][0]) return { stage: i, word: rows[i][1], effect: rows[i][2] };
    const last = rows.length - 1;
    return { stage: last, word: rows[last][1], effect: rows[last][2] };
  }
  function needWarnings(state2) {
    const p = state2.player;
    return Object.keys(STAGES).map((key) => ({ key, ...statStage(key, p[key]) })).filter((s) => s.stage > 0 && s.word).sort((a, b) => b.stage - a.stage);
  }
  function risks(state2) {
    const p = state2.player;
    const out2 = [];
    if (!p.illness.infection) {
      const open = p.injuries.filter((i) => !i.bandaged && i.infectRisk);
      if (open.length) {
        const pct = Math.round((1 - open.reduce((q, i) => q * (1 - i.infectRisk), 1)) * 100);
        out2.push({ id: "infection", text: `Infection risk ${pct}% a day: bandage the open wound${open.length > 1 ? "s" : ""}` });
      }
    }
    const rate = warmthRate(feltTemp(state2, "rest"));
    if (p.warmth >= 25 && p.warmth < 60 && rate < 0) {
      const h2 = (p.warmth - 25) / -rate;
      out2.push({ id: "hypothermia", text: `Hypothermia in about ${h2 < 1 ? `${Math.max(5, Math.round(h2 * 60 / 5) * 5)} min` : `${Math.round(h2)} h`} here: get warm` });
    }
    if (p.wetness >= 50 && feltTemp(state2, "rest") < 60) out2.push({ id: "wet", text: `Wet clothes (${Math.round(p.wetness)}%): you lose heat fast. Dry them inside, best by a fire` });
    if (p.water >= 25 && p.water < 40) out2.push({ id: "dehydration", text: "Water is low: drink soon" });
    if (p.food >= 25 && p.food < 35) out2.push({ id: "hunger", text: "Food is low: eat soon" });
    return out2;
  }
  var RAW_WATER_SICK = 0.3;

  // src/engine/pacer.js
  var START_MONTH = 3;
  var RISE_PER_HOUR = 0.3;
  var RISE_OUTSIDE = 0.3;
  var THRESHOLD = 20;
  var SLOPE = 200;
  var WEIGHT = { small: 25, medium: 50, big: 100 };
  var QUIET_LIMIT_HOURS = 96;
  var BIG_GAP_DAYS = 3;
  var REPEAT_GAP_DAYS = 2;
  var MAX_SMALL_CHANCE = 0.12;
  var monthOf = (t) => START_MONTH + Math.floor(Math.max(0, gameDay(t)) / 30);
  function initPacer(state2) {
    state2.pacer = { tension: 0, hourAcc: 0, quietHours: 0, lastEventDay: null, lastBigDay: null, recent: [], count: 0 };
  }
  function whereNow(state2, mode) {
    if (mode === "sleep") return "asleep";
    const k = state2.location?.kind;
    if (mode === "walk" || k === "wild" || k === "street") return "outside";
    if (k === "home") return "home";
    return "inside";
  }
  function eventChance(tension) {
    return Math.max(0, Math.min(MAX_SMALL_CHANCE, (tension - THRESHOLD) / SLOPE));
  }
  function inTrouble(state2) {
    const fresh = (state2.player.injuries || []).some((i) => (i.ageH ?? 99) < 24);
    return fresh || needWarnings(state2).length >= 2;
  }
  function candidates(state2, mode, events = EVENTS) {
    const p = state2.pacer;
    const day = gameDay(state2.time);
    const month = monthOf(state2.time);
    const where = whereNow(state2, mode);
    return events.filter((e) => {
      if (e.where !== where && !(e.where === "any" && where !== "asleep")) return false;
      if (e.months && (month < e.months[0] || month > e.months[1])) return false;
      if (p.recent.some((r) => r.id === e.id && day - r.day < REPEAT_GAP_DAYS)) return false;
      if (e.size === "big" && p.lastBigDay != null && day - p.lastBigDay < BIG_GAP_DAYS) return false;
      if (e.when && !e.when(state2, { mode })) return false;
      return true;
    });
  }
  function pick(state2, list, rng) {
    const mercy = inTrouble(state2);
    const w = (e) => (e.size === "big" ? mercy ? 0.5 : 1 : e.size === "medium" ? 3 : 8) * (e.w ?? 1);
    const total = list.reduce((a, e) => a + w(e), 0);
    let r = rng() * total;
    for (const e of list) {
      r -= w(e);
      if (r < 0) return e;
    }
    return list[list.length - 1];
  }
  function fire(state2, e, rng, mode) {
    const p = state2.pacer;
    const day = gameDay(state2.time);
    if (e.apply) e.apply(state2, { rng, mode });
    log(state2, e.text, e.kind || (e.size === "big" ? "warn" : "story"));
    p.tension = Math.max(0, p.tension - WEIGHT[e.size]);
    p.lastEventDay = day;
    if (e.size === "big") p.lastBigDay = day;
    p.recent.push({ id: e.id, day });
    if (p.recent.length > 10) p.recent.shift();
    p.count += 1;
    p.quietHours = 0;
  }
  var ASLEEP_RATE = 0.4;
  function pacerHour(state2, mode, events = EVENTS) {
    const p = state2.pacer;
    p.tension = Math.min(100, p.tension + RISE_PER_HOUR + (mode === "walk" ? RISE_OUTSIDE : 0));
    p.quietHours = (p.quietHours || 0) + 1;
    const rng = stream(state2, "pacer");
    const overdue = p.quietHours >= QUIET_LIMIT_HOURS;
    const rate = mode === "sleep" ? ASLEEP_RATE : 1;
    if (rng() >= eventChance(p.tension) * rate && !overdue) return null;
    let list = candidates(state2, mode, events);
    if (overdue) list = list.filter((e2) => e2.size === "small");
    if (!list.length) return null;
    const e = pick(state2, list, rng);
    fire(state2, e, rng, mode);
    return e;
  }
  var pacerSystem = {
    id: "pacer",
    label: "Event pacer",
    order: 1100,
    // after the rules: the mercy rule reads this step's vitals
    version: 1,
    owns: ["pacer"],
    // Event effects (src/data/events.js apply) may change these on purpose:
    // a roof leak (home), the dog finds a bone (dog).
    effects: ["home", "dog"],
    // Hour by hour with thresholds: time must be played, not skipped.
    catchUp: "event",
    init: (state2) => initPacer(state2),
    step: (state2, dtHours, ctx) => {
      if (!state2.pacer) initPacer(state2);
      const p = state2.pacer;
      p.hourAcc += dtHours;
      while (p.hourAcc >= 1 - 1e-9 && !state2.dead) {
        p.hourAcc -= 1;
        pacerHour(state2, ctx.mode);
      }
    }
  };

  // src/data/decay.js
  var DECAY = [
    { id: "water_pressure", month: 3, chanceByDay: 0.08, text: "Taps on the hills are dry now. Low streets still trickle, for a while." },
    { id: "cell_towers", month: 4, chanceByDay: 0.15, text: "The last cell towers on backup power have gone dark. Phones are only lights and cameras now." },
    { id: "store_fridges", month: 4, chanceByDay: 0.05, text: "Store fridges are past saving. Nothing fresh is left in them, only the smell." },
    { id: "stale_gas", month: 6, chanceByDay: 0.04, text: "Old gasoline is going bad. A can from a car may not start an engine now." },
    { id: "roof_leaks", month: 6, chanceByDay: 0.01, text: "Clogged gutters and leaking roofs: more buildings are open to the rain each month." },
    { id: "battery_drain", month: 12, chanceByDay: 0.02, text: "Batteries you find now are often half empty." },
    { id: "trees_on_roads", month: 12, chanceByDay: 5e-3, text: "Storms have put trees across some roads. Nobody clears them." },
    { id: "old_medicine", month: 24, chanceByDay: 0.01, text: "Most medicine is past its date now. It still works, but less." }
  ];

  // src/engine/decay.js
  var byId = new Map(DECAY.map((r) => [r.id, r]));
  var monthStartDay = (m) => (m - START_MONTH) * 30;
  function failDay(state2, row, area) {
    const u = ((hashString(`${state2.seed}:decay:${row.id}:${area}`) >>> 0) + 0.5) / 4294967296;
    const wait = row.chanceByDay >= 1 ? 0 : Math.floor(Math.log(u) / Math.log(1 - row.chanceByDay));
    return Math.max(0, monthStartDay(row.month)) + wait;
  }
  function decayActive(state2, id, area, t = state2.time) {
    const row = byId.get(id);
    if (!row) throw new Error(`Unknown decay row "${id}"`);
    return gameDay(t) >= failDay(state2, row, area);
  }
  function decayShare(state2, id, t = state2.time) {
    const row = byId.get(id);
    if (!row) throw new Error(`Unknown decay row "${id}"`);
    const days = gameDay(t) - monthStartDay(row.month) + 1;
    return days <= 0 ? 0 : 1 - (1 - row.chanceByDay) ** days;
  }
  function initDecay(state2) {
    state2.decay = { started: {} };
  }
  function decayDaily(state2, day, rows = DECAY) {
    if (!state2.decay) initDecay(state2);
    const st = state2.decay.started;
    for (const row of rows) {
      if (st[row.id] != null) continue;
      const days = day - monthStartDay(row.month) + 1;
      if (days <= 0) continue;
      if (1 - (1 - row.chanceByDay) ** days < 0.02) continue;
      st[row.id] = day;
      log(state2, row.text, row.kind || "story");
    }
  }
  var decaySystem = {
    id: "decay",
    label: "Slow breakdown",
    order: 20,
    // after the weather, before the old daily rules
    version: 1,
    owns: ["decay"],
    catchUp: "exact",
    // fail days come from a hash: skipping days changes nothing
    init: (state2) => initDecay(state2),
    daily: (state2, day) => decayDaily(state2, day)
  };

  // src/engine/dog.js
  var clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function dogStep(state2, dt, sleeping) {
    const d = state2.dog;
    if (d.stage !== "joined") return;
    d.food = clamp(d.food - 4 * dt, 0, 100);
    d.water = 80;
    if (d.food <= 0) d.health -= 1 * dt;
    else if (sleeping && !d.sick) d.health = Math.min(100, d.health + 1 * dt);
    if (d.sick) d.health -= SICK_PER_HOUR * dt;
    if (!sleeping && d.health > 0) {
      feralWarning(state2, d);
      sniff(state2, d, dt);
    }
    if (d.health <= 50 && d.warned < 1) {
      d.warned = 1;
      log(state2, `${d.name} is weak. Feed ${d.name} and let ${d.name} rest.`, "warn");
    }
    if (d.health <= 25 && d.warned < 2) {
      d.warned = 2;
      log(state2, `${d.name} is very sick. ${d.name} needs food or medicine now.`, "danger");
    }
    if (d.health > 60) d.warned = 0;
    if (d.health <= 0) {
      d.health = 0;
      d.stage = "dead";
      log(state2, `${d.name} lies down and does not get up again. ${d.name} is gone.`, "danger");
      state2.player.morale = Math.max(0, state2.player.morale - 25);
    }
  }
  var SICK_PER_HOUR = 0.25;
  var FIND_BOND = 40;
  var FINDS = [
    ["canned_food", 3],
    ["jerky", 2],
    ["snacks", 2],
    ["dog_food", 1],
    ["rope", 1],
    ["gloves", 1],
    ["wool_socks", 1],
    ["batteries", 1],
    ["raw_meat", 1]
  ];
  var able = (d) => d.stage === "joined" && !d.sick && d.health > 50;
  function dogWarns(state2) {
    const d = state2.dog;
    return !!d && d.stage === "joined" && d.bond >= 30 && d.health > 25;
  }
  function feralWarning(state2, d) {
    if (!dogWarns(state2) || !hazardOn(state2, "feral_dogs")) return;
    const end = state2.flags.hazards.feral_dogs;
    if (d.feralWarned === end) return;
    d.feralWarned = end;
    log(state2, `${d.name} stops and growls low at the street ahead. Loose dogs. You turn early and keep to the side streets.`, "warn");
  }
  function sniff(state2, d, dt) {
    const loc = state2.location;
    if (!able(d) || d.bond < FIND_BOND || !loc || loc.kind !== "place" && loc.kind !== "house") return;
    const key = `${loc.kind}:${loc.id}:${Math.floor(state2.time / 1440)}`;
    if (d.foundAt === key) return;
    const r = stream(state2, "dog");
    if (r() >= 0.12 * (d.bond / 100) * dt) return;
    d.foundAt = key;
    const total = FINDS.reduce((a, [, w]) => a + w, 0);
    let x = r() * total;
    const [id] = FINDS.find(([, w]) => (x -= w) < 0) || FINDS[0];
    addItem(state2.carried, id, 1);
    d.finds = (d.finds || 0) + 1;
    log(state2, `${d.name} digs under a shelf and comes back with something: ${id.replace(/_/g, " ")}. Good dog.`, "good");
  }
  function dogSickDaily(state2, day) {
    const d = state2.dog;
    if (d.stage !== "joined") return;
    const r = stream(state2, "dog");
    if (d.sick) {
      if (day - d.sick.since >= 4 && d.food >= 25 && r() < 0.4) {
        d.sick = null;
        log(state2, `${d.name} eats with interest again. The sickness is over.`, "good");
      }
      return;
    }
    const w = state2.weather || {};
    let p = 0.012;
    if (d.food < 25) p += 0.03;
    if (w.low <= 35 && ["rain", "heavy_rain", "snow", "ice_storm"].includes(w.type)) p += 0.015;
    if (r() < p) {
      d.sick = { since: day };
      log(state2, `${d.name} will not eat this morning and lies by the door, shaking. ${d.name} is sick.`, "warn");
    }
  }
  function canTreatDog(state2) {
    const d = state2.dog;
    if (!d || d.stage !== "joined") return "No dog";
    if (!d.sick) return `${d.name} is not sick`;
    if (!has(state2, "antibiotics")) return "You need antibiotics";
    return null;
  }
  function treatDog(state2) {
    const why = canTreatDog(state2);
    if (why) {
      log(state2, why + ".");
      return false;
    }
    const d = state2.dog;
    const bag = (state2.carried.antibiotics || 0) > 0 ? state2.carried : state2.home.storage;
    addItem(bag, "antibiotics", -1);
    d.sick = null;
    d.health = Math.min(100, d.health + 10);
    log(state2, `You push the pills into a bit of food. ${d.name} swallows them. By evening ${d.name} looks better.`, "good");
    return true;
  }
  function dogBondDaily(state2) {
    const d = state2.dog;
    if (d.stage !== "joined") return;
    if (d.food >= 25) d.bond += 3;
    else d.bond -= 10;
    d.bond = clamp(d.bond, 0, 100);
  }
  function dogDaily(state2, day) {
    const d = state2.dog;
    const lastFed = d.feedDays.length ? d.feedDays[d.feedDays.length - 1] : null;
    if (d.stage === "none" && day >= d.arriveDay) {
      d.stage = "visiting";
      d.visitStart = day;
      log(state2, "A thin dog watches the house from the street. It does not come near.", "story");
    } else if (d.stage === "visiting") {
      const since = lastFed == null ? day - d.visitStart : day - lastFed;
      if (since > 3) {
        if (!d.revisitUsed) {
          d.stage = "away";
          d.revisitUsed = true;
          d.revisitDay = day + randInt(state2, 5, 8);
          log(state2, "The dog is not in the street today.");
        } else {
          d.stage = "gone";
          log(state2, "The dog does not come back.");
        }
      }
    } else if (d.stage === "away" && day >= d.revisitDay) {
      d.stage = "visiting";
      d.visitStart = day;
      d.feedDays = [];
      log(state2, "The thin dog is back in the street. It looks at your door.", "story");
    }
  }
  var dogSystem = {
    id: "dog",
    label: "Dog",
    order: 1010,
    // right after the legacy rules: the same order as before
    version: 1,
    legacy: true,
    // state.dog was in saves before the engine; newGame() makes it
    owns: ["dog"],
    // Thresholds (weak, sick, death) happen inside a day; the stray's visits are days.
    catchUp: "event",
    step: (state2, dtHours, ctx) => dogStep(state2, dtHours, ctx.mode === "sleep"),
    daily: (state2, day) => {
      dogBondDaily(state2);
      dogDaily(state2, day);
      dogSickDaily(state2, day);
    }
  };

  // src/data/crops.js
  var CROPS = {
    // Kale overwinters in Portland: sown Feb-Apr or Jul-Oct; after a harvest the plant
    // grows new leaves (regrow: growth it keeps; up to `cuts` harvests).
    kale: { name: "Kale", plant: [1, 2, 3, 6, 7, 8, 9], days: 55, frostF: null, minF: 40, yield: ["kale", 8], regrow: 0.5, cuts: 4 },
    potatoes: { name: "Potatoes", plant: [2, 3, 4, 5], days: 100, frostF: 26, minF: 40, yield: ["potatoes", 15] },
    beans: { name: "Green beans", plant: [4, 5, 6], days: 60, frostF: 32, minF: 55, yield: ["green_beans", 6] },
    squash: { name: "Winter squash", plant: [4, 5], days: 80, frostF: 32, minF: 50, yield: ["squash", 4] },
    // Winter greens (lettuce, mache, arugula): hardy to about 20°F, slow but steady in a
    // Portland winter; cut-and-come-again. Small calories, but fresh food in the dark months.
    greens: { name: "Winter greens", plant: [0, 1, 9, 10, 11], days: 45, frostF: 20, minF: 32, yield: ["salad_greens", 5], regrow: 0.55, cuts: 3 },
    // Fava beans: sow Oct-Nov (ready about May) or Feb-Mar (ready in about 100 days).
    fava: { name: "Fava beans", plant: [1, 2, 9, 10], days: 90, frostF: 15, minF: 36, yield: ["fava_beans", 8] },
    garlic: { name: "Garlic", plant: [8, 9, 10, 11], days: 220, frostF: null, minF: 35, yield: ["garlic", 20] }
  };

  // src/engine/food.js
  var STALE_AT = 0.5;
  var RISK = { fresh: 0, stale: 0.1, spoiled: 0.5 };
  var WARM_FED_HOURS = 6;
  function isPerishable(id) {
    return !!(ITEMS[id] && ITEMS[id].perish);
  }
  function spoilRate(tempF) {
    if (tempF <= 34) return 0.14;
    if (tempF >= 75) return 1.5;
    if (tempF >= 65) return 1 + (tempF - 65) * 0.05;
    return 0.14 + (tempF - 34) / (65 - 34) * 0.86;
  }
  function freshOf(state2) {
    if (!state2.fresh || typeof state2.fresh !== "object") state2.fresh = {};
    return state2.fresh;
  }
  function stageOf(state2, id) {
    if (!isPerishable(id)) return "keeps";
    const s = freshOf(state2)[id] || 0;
    return s >= 1 ? "spoiled" : s >= STALE_AT ? "stale" : "fresh";
  }
  function addFresh(state2, bags2, id, qty, spoil = 0) {
    if (!isPerishable(id)) return;
    const f = freshOf(state2);
    const have = bags2.reduce((n, b) => n + (b[id] || 0), 0);
    f[id] = have + qty > 0 ? ((f[id] || 0) * have + spoil * qty) / (have + qty) : spoil;
  }
  function ageFood(state2, dt, tempAt) {
    const f = freshOf(state2);
    for (const id of Object.keys(ITEMS)) {
      if (!isPerishable(id)) continue;
      const c = state2.carried[id] || 0;
      const st = state2.home && state2.home.storage[id] || 0;
      if (c + st <= 0) {
        delete f[id];
        continue;
      }
      const temp = st > c ? tempAt("storage") : tempAt("carried");
      f[id] = (f[id] || 0) + dt / 24 / ITEMS[id].perish * spoilRate(temp);
    }
  }
  function eatRisk(state2, id, cooked = false) {
    const r = RISK[stageOf(state2, id)] || 0;
    return cooked ? r / 2 : r;
  }
  function stageLabel(state2, id) {
    const st = stageOf(state2, id);
    return st === "keeps" ? "" : st === "fresh" ? "Fresh" : st === "stale" ? "Stale" : "Spoiled";
  }

  // src/engine/garden.js
  var BEDS = 4;
  var ROT_DAYS = 30;
  var WATER_GAL = 2;
  var DRY_PER_DAY = 0.35;
  var RAIN = /* @__PURE__ */ new Set(["rain", "heavy_rain", "windstorm", "snow", "ice_storm"]);
  var monthOfDay3 = (day) => new Date(Date.UTC(2026, 10, 24) + day * 864e5).getUTCMonth();
  function initGarden(state2) {
    state2.garden = { beds: [] };
  }
  function garden(state2) {
    if (!state2.garden) initGarden(state2);
    return state2.garden;
  }
  function bedCount(state2) {
    return built(state2, "garden_beds") ? BEDS : 0;
  }
  function dayGrowth(crop, meanF, water) {
    const c = CROPS[crop];
    let warm = 0;
    if (meanF >= c.minF + 15) warm = meanF > 92 ? 0.5 : 1;
    else if (meanF >= c.minF + 7) warm = 0.7;
    else if (meanF >= c.minF) warm = 0.3;
    const wet = water > 0.2 ? 1 : 0.2;
    return warm * wet / c.days;
  }
  function gardenDaily(state2, day) {
    const g = garden(state2);
    if (!g.beds.length) return;
    const w = state2.weather;
    const mean = (w.high + w.low) / 2;
    const rained = RAIN.has(w.type);
    for (const b of g.beds) {
      if (!b.crop || b.dead) continue;
      const c = CROPS[b.crop];
      if (c.frostF != null && w.low <= c.frostF) {
        b.dead = true;
        log(state2, `Frost in the night. The ${c.name.toLowerCase()} in the garden is dead.`, "warn");
        continue;
      }
      b.water = rained ? 1 : Math.max(0, b.water - DRY_PER_DAY * (w.type === "heat_wave" ? 1.7 : 1));
      if (b.growth < 1) {
        b.growth = Math.min(1, b.growth + dayGrowth(b.crop, mean, b.water));
        if (b.growth >= 1 - 1e-9) {
          b.growth = 1;
          b.ripeDay = day;
          log(state2, `The ${c.name.toLowerCase()} in the garden is ready to harvest.`, "good");
        }
      } else if (b.ripeDay != null && day - b.ripeDay >= ROT_DAYS) {
        b.dead = true;
        log(state2, `The ${c.name.toLowerCase()} was left too long and has gone bad.`, "warn");
      }
    }
  }
  function canPlant(state2, cropId) {
    const c = CROPS[cropId];
    if (!c) return "No such crop";
    if (!bedCount(state2)) return "Build the garden beds first";
    if (!has(state2, "seeds")) return "You need a seed packet";
    const g = garden(state2);
    const free = g.beds.filter((b) => b.crop && !b.dead).length < bedCount(state2);
    if (!free) return "All beds are in use";
    if (!c.plant.includes(monthOfDay3(dayIndex(state2.time)))) return `Not the season to sow ${c.name.toLowerCase()}`;
    return null;
  }
  function plant(state2, cropId) {
    const why = canPlant(state2, cropId);
    if (why) {
      log(state2, why + ".");
      return false;
    }
    const g = garden(state2);
    g.beds = g.beds.filter((b) => b.crop && !b.dead);
    g.beds.push({ crop: cropId, day: dayIndex(state2.time), growth: 0, water: 0.6, ripeDay: null, dead: false });
    const bag = (state2.carried.seeds || 0) > 0 ? state2.carried : state2.home.storage;
    addItem(bag, "seeds", -1);
    log(state2, `You sow ${CROPS[cropId].name.toLowerCase()} in a garden bed.`, "good");
    return true;
  }
  function waterGarden(state2) {
    const g = garden(state2);
    const beds = g.beds.filter((b) => b.crop && !b.dead && b.growth < 1 && b.water < 1);
    if (!beds.length) {
      log(state2, "The beds do not need water.");
      return 0;
    }
    const h2 = state2.home;
    let n = 0;
    for (const b of beds) {
      if (h2.rawGal >= WATER_GAL) h2.rawGal -= WATER_GAL;
      else if (h2.tankGal >= WATER_GAL) h2.tankGal -= WATER_GAL;
      else break;
      b.water = 1;
      n++;
    }
    log(state2, n ? `You water ${n} garden bed${n > 1 ? "s" : ""} (${n * WATER_GAL} gal).` : "You have no water to spare for the garden.");
    return n;
  }
  function harvest(state2) {
    const g = garden(state2);
    const ripe = g.beds.filter((b) => b.crop && !b.dead && b.growth >= 1);
    if (!ripe.length) {
      log(state2, "Nothing in the garden is ready.");
      return {};
    }
    const got = {};
    for (const b of ripe) {
      const [id, qty] = CROPS[b.crop].yield;
      addFresh(state2, [state2.home.storage, state2.carried], id, qty, 0);
      addItem(state2.home.storage, id, qty);
      got[id] = (got[id] || 0) + qty;
      const c = CROPS[b.crop];
      b.cuts = (b.cuts || 0) + 1;
      if (c.regrow && b.cuts < (c.cuts || 1)) {
        b.growth = c.regrow;
        b.ripeDay = null;
      } else b.dead = true;
    }
    g.beds = g.beds.filter((b) => !b.dead);
    log(state2, `You harvest the garden: ${Object.entries(got).map(([id, q]) => `${q} ${id.replace("_", " ")}`).join(", ")}. It goes into storage.`, "good");
    return got;
  }
  var gardenSystem = {
    id: "garden",
    label: "Garden",
    order: 1008,
    // after the home, before the dog
    version: 1,
    owns: ["garden"],
    // One step per day, in order: skipping days must run each day (exact).
    catchUp: "exact",
    init: (state2) => initGarden(state2),
    daily: (state2, day) => gardenDaily(state2, day)
  };

  // src/data/animals.js
  var KINDS = {
    deer: { name: "black-tailed deer", land: "wgfh", often: 0.22, group: [1, 2], young: { kind: "fawn", p: 0.6 }, stay: 2, day: 0.6, night: 0.8, near: 22, speed: [0.9, 9], dc: 13, hp: 1, meat: 40, clean: 120 },
    fawn: { name: "fawn", land: "", often: 0, group: [1, 1], stay: 2, near: 22, speed: [1, 8], dc: 14, hp: 1, meat: 15, clean: 60 },
    cow: { name: "cow", land: "fg", often: 0.12, group: [2, 4], stay: 6, day: 1, night: 1, near: 4, speed: [0.6, 4], dc: 8, hp: 2, meat: 60, clean: 180 },
    rabbit: { name: "rabbit", land: "gwf", often: 0.4, group: [1, 2], stay: 3, day: 0.6, night: 0.6, near: 9, speed: [0.6, 8], dc: 13, hp: 1, meat: 2, clean: 20, coats: 2 },
    raccoon: { name: "raccoon", land: "hwt", often: 0.22, group: [1, 2], stay: 3, day: 0.05, night: 0.9, near: 8, speed: [0.7, 4], dc: 12, hp: 1 },
    crow: { name: "crow", land: "hgrf", often: 0.4, group: [3, 7], stay: 1, day: 1, night: 0, near: 9, speed: [0.4, 9], air: true, dc: 17, hp: 1 },
    goose: { name: "Canada goose", land: "gfta", often: 0.3, group: [4, 9], stay: 2, months: [8, 9, 10, 11, 0, 1, 2, 3], day: 1, night: 0.4, near: 7, speed: [0.5, 11], air: true, dc: 14, hp: 1, meat: 4, clean: 30 },
    coyote: { name: "coyote", land: "wgfht", often: 0.14, group: [1, 3], stay: 3, day: 0.35, night: 0.9, near: 25, speed: [1.2, 5.2], hunter: true, sight: 45, bold: 0.12, nerve: 2, biteDc: 11, shoutDc: 9, dc: 13, hp: 1 },
    wild_dog: { name: "wild dog", land: "hrg", often: 0.13, group: [2, 4], stay: 3, day: 0.8, night: 0.8, near: 18, speed: [1.2, 5], hunter: true, sight: 40, bold: 0.35, nerve: 3, biteDc: 12, shoutDc: 11, dc: 12, hp: 1, coats: 4 },
    cougar: { name: "cougar", land: "w", often: 0.05, group: [1, 1], stay: 5, day: 0.3, night: 1, near: 20, speed: [1.1, 6.5], hunter: true, sight: 50, bold: 0.3, nerve: 2, biteDc: 14, shoutDc: 12, dc: 14, hp: 2 },
    bear: { name: "black bear", land: "w", often: 0.05, group: [1, 1], stay: 4, months: [2, 3, 4, 5, 6, 7, 8, 9, 10], from: 90, day: 0.8, night: 0.8, near: 25, speed: [1, 6], hunter: true, sight: 30, bold: 0.12, nerve: 3, biteDc: 15, shoutDc: 11, dc: 11, hp: 3, meat: 60, clean: 180 },
    wolf: { name: "wolf", land: "wfgt", often: 0.06, group: [3, 5], stay: 4, from: 120, day: 0.4, night: 1, near: 30, speed: [1.3, 5.6], hunter: true, sight: 60, bold: 0.4, nerve: 4, biteDc: 14, shoutDc: 13, dc: 14, hp: 1, coats: 2 },
    // Not in a region list: pets, and the dog that walks with you.
    dog: { name: "dog", land: "", often: 0, group: [1, 1], stay: 1, near: 2, speed: [1.6, 5], dc: 99, hp: 1, coats: 4 },
    cat: { name: "cat", land: "", often: 0, group: [1, 1], stay: 1, near: 3, speed: [0.8, 6], dc: 99, hp: 1, coats: 3 }
  };
  var REGIONS = {
    pnw: {
      name: "Pacific Northwest",
      kinds: ["deer", "cow", "rabbit", "raccoon", "crow", "goose", "coyote", "wild_dog", "cougar", "bear", "wolf"],
      fish: ["cutthroat trout", "rainbow trout", "largemouth bass", "catfish", "salmon"]
    }
  };
  var DEFAULT_REGION = "pnw";
  var ATTACK = { firstDays: 2, restHours: [18, 48], rerollHours: 12 };
  var WEAPONS = [
    { id: "rifle", need: ["rifle"], ammo: "rounds", reach: 120, perStep: 30, mod: 3, harm: 2, nerve: 3, loud: true },
    { id: "bow", need: ["bow"], ammo: "arrows", reach: 30, perStep: 8, mod: 0, harm: 1, nerve: 2 },
    { id: "pry bar", need: ["pry_bar"], reach: 2.5, perStep: 9, mod: 3, harm: 1, nerve: 2 },
    { id: "knife", need: ["knife"], reach: 2.5, perStep: 9, mod: 1, harm: 1, nerve: 2 }
  ];
  var SHOUT = { reach: 20, nerve: 1 };
  var PETS = {
    dog: { oneIn: 100, names: ["Biscuit", "Maple", "Otis", "Pepper", "Rosie", "Scout", "Juniper", "Bear", "Hazel", "Moose", "Olive", "Ziggy"], food: ["dog_food", "jerky", "canned_food", "raw_meat", "snacks", "peanut_butter"] },
    cat: { oneIn: 70, names: ["Smokey", "Pickle", "Luna", "Beans", "Mochi", "Socks"], food: ["canned_food", "jerky", "raw_meat", "dog_food", "snacks"] }
  };
  var PET_TEXT = {
    dog: "Something moves in the next room. A thin dog looks at you from behind the furniture.",
    cat: "Two eyes look at you from under the furniture. A cat still lives here."
  };

  // src/engine/checks.js
  function standardMods(state2, { outside = false } = {}) {
    const p = state2.player;
    const mods = [];
    if (p.energy < 50 && p.energy >= 25) mods.push(["tired", -2]);
    if (p.water < 25) mods.push(["very thirsty", -2]);
    if (p.warmth < 25) mods.push(["hypothermia", -3]);
    if (p.health < 25) mods.push(["badly hurt", -3]);
    if (p.morale < 25) mods.push(["despair", -2]);
    return mods;
  }
  var RAIN2 = ["rain", "heavy_rain", "windstorm", "ice_storm"];
  function edges(state2, opts = {}) {
    const p = state2.player;
    const adv = [...opts.adv || []];
    const dis = [...opts.dis || []];
    if (opts.outside && !isNight(state2.time)) adv.push("daylight");
    const d = state2.dog;
    if (opts.outside && d && d.stage === "joined" && d.withPlayer && d.bond >= 50) adv.push(`${d.name || "dog"} helps`);
    const limb = p.injuries.some((i) => i.type === "sprain" || i.type === "deep_cut");
    if (limb && p.painH <= 0) dis.push("injured");
    if (opts.outside && state2.weather && RAIN2.includes(state2.weather.type)) dis.push("rain");
    if (opts.outside && isNight(state2.time)) dis.push("night");
    if (p.energy < 25) dis.push("very tired");
    const mode = adv.length && !dis.length ? "adv" : dis.length && !adv.length ? "dis" : "normal";
    return { mode, adv, dis };
  }
  function check(state2, label, dc, extraMods = [], opts = {}) {
    const mods = [...standardMods(state2, opts), ...extraMods];
    const e = edges(state2, opts);
    const a = randInt(state2, 1, 20);
    const b = e.mode === "normal" ? a : randInt(state2, 1, 20);
    const roll = e.mode === "adv" ? Math.max(a, b) : e.mode === "dis" ? Math.min(a, b) : a;
    const total = roll + mods.reduce((s, m) => s + m[1], 0);
    const success = roll === 20 ? true : roll === 1 ? false : total >= dc;
    const modText = mods.map(([n, v]) => ` ${v >= 0 ? "+" : "\u2212"} ${Math.abs(v)} (${n})`).join("");
    const edgeText = e.mode === "adv" ? ` [adv.: ${e.adv.join(", ")}; ${a} and ${b}]` : e.mode === "dis" ? ` [disadv.: ${e.dis.join(", ")}; ${a} and ${b}]` : "";
    const note = roll === 20 ? " natural 20!" : roll === 1 ? " natural 1!" : "";
    log(state2, `\u{1F3B2} ${label}: d20 ${roll}${edgeText}${modText} = ${total} vs DC ${dc} \u2192 ${success ? "SUCCESS" : "FAIL"}${note}`, success ? "roll-ok" : "roll-fail");
    return { roll, total, dc, success, mode: e.mode };
  }
  function odds(state2, dc, extraMods = [], opts = {}) {
    const mods = [...standardMods(state2, opts), ...extraMods];
    const e = edges(state2, opts);
    const sum = mods.reduce((s, m) => s + m[1], 0);
    let ok = 0;
    for (let roll = 1; roll <= 20; roll++) if (roll === 20 || roll !== 1 && roll + sum >= dc) ok += 1;
    const p1 = ok / 20;
    const p = e.mode === "adv" ? 1 - (1 - p1) ** 2 : e.mode === "dis" ? p1 * p1 : p1;
    return { dc, mods, sum, pct: Math.round(p * 100), mode: e.mode, adv: e.adv, dis: e.dis };
  }
  function oddsText(o) {
    const top = [...o.mods].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const shown = top.slice(0, 3).map(([n, v]) => ` ${v >= 0 ? "+" : "\u2212"}${Math.abs(v)} ${n}`).join("");
    const more = top.length > 3 ? ` (+${top.length - 3} more)` : "";
    const edge = o.mode === "adv" ? ` adv. (${o.adv.join(", ")})` : o.mode === "dis" ? ` disadv. (${o.dis.join(", ")})` : "";
    return `d20${edge}${shown}${more} vs DC ${o.dc} \xB7 ${o.pct}%`;
  }

  // src/data/wild.js
  var SPOTS = {
    tualatin_rood: { name: "Tualatin River at Rood Bridge Park", lat: 45.4905, lon: -122.9505, kind: "fish", fish: ["largemouth bass", "catfish", "cutthroat trout"], quality: 1 },
    tualatin_cook: { name: "Tualatin River at Cook Park", lat: 45.3975, lon: -122.77, kind: "fish", fish: ["largemouth bass", "crappie", "catfish"], quality: 1 },
    fanno_creek: { name: "Fanno Creek", lat: 45.43, lon: -122.774, kind: "fish", fish: ["cutthroat trout"], quality: 0.6 },
    commonwealth_lake: { name: "Commonwealth Lake", lat: 45.5076, lon: -122.799, kind: "fish", fish: ["rainbow trout", "bluegill", "largemouth bass"], quality: 0.8 },
    willamette_park: { name: "Willamette River at Willamette Park", lat: 45.477, lon: -122.67, kind: "fish", fish: ["smallmouth bass", "walleye"], runs: [{ months: [2, 3, 4, 8, 9], fish: "salmon", n: 4 }, { months: [11, 0, 1, 2], fish: "winter steelhead", n: 3 }], quality: 1.1 },
    nature_park: { name: "Tualatin Hills Nature Park", lat: 45.502, lon: -122.837, kind: "hunt", game: ["rabbit", "deer", "duck"] },
    cooper_mountain: { name: "Cooper Mountain Nature Park", lat: 45.451, lon: -122.874, kind: "hunt", game: ["rabbit", "deer"] },
    jackson_bottom: { name: "Jackson Bottom Wetlands", lat: 45.501, lon: -122.989, kind: "hunt", game: ["duck", "goose", "deer", "rabbit"] },
    fernhill: { name: "Fernhill Wetlands", lat: 45.5075, lon: -123.09, kind: "hunt", game: ["duck", "goose"] },
    tualatin_refuge: { name: "Tualatin River Wildlife Refuge", lat: 45.388, lon: -122.829, kind: "hunt", game: ["duck", "goose", "deer", "rabbit"] },
    forest_park: { name: "Forest Park", lat: 45.56, lon: -122.76, kind: "hunt", game: ["deer", "rabbit"] }
  };
  var GAME = {
    rabbit: { name: "rabbit", dc: 13, meat: 2, clean: 20, w: 4, snare: true },
    duck: { name: "duck", dc: 14, meat: 1.5, clean: 20, w: 3, months: [9, 10, 11, 0, 1, 2] },
    goose: { name: "Canada goose", dc: 14, meat: 4, clean: 30, w: 2, months: [9, 10, 11, 0, 1, 2] },
    deer: { name: "black-tailed deer", dc: 16, meat: 40, clean: 120, w: 1.5, dawnDusk: true }
  };
  var GEAR = {
    fish: [["fishing_rod"], ["fishing_line"]],
    bow: ["bow", "arrows"],
    rifle: ["rifle", "rifle_rounds"],
    snare: ["snare_wire"],
    clean: ["knife", "multitool"]
  };

  // src/data/gridsize.js
  var SIZE = {
    // small, stack many
    energy_bar: [1, 1, 6],
    jerky: [1, 1, 5],
    instant_noodles: [1, 1, 4],
    garlic: [1, 1, 6],
    ors: [1, 1, 6],
    antibiotics: [1, 1, 3],
    pain_pills: [1, 1, 2],
    ibuprofen: [1, 1, 2],
    batteries: [1, 1, 4],
    n95: [1, 1, 10],
    seeds: [1, 1, 10],
    lighter: [1, 1, 4],
    matches: [1, 1, 4],
    water_tablets: [1, 1, 10],
    hand_warmers: [1, 1, 6],
    wool_socks: [1, 1, 3],
    soap: [1, 1, 3],
    toothpaste: [1, 1, 2],
    vitamins: [1, 1, 2],
    rifle_rounds: [1, 1, 3],
    snare_wire: [1, 1, 3],
    fishing_line: [1, 1, 3],
    salad_greens: [1, 1, 2],
    // small, one or two per tile
    canned_food: [1, 1, 2],
    canned_fruit: [1, 1, 2],
    peanut_butter: [1, 1, 1],
    snacks: [1, 1, 3],
    toilet_paper: [1, 1, 1],
    bandages: [1, 1, 2],
    flashlight: [1, 1, 1],
    knife: [1, 1, 1],
    multitool: [1, 1, 1],
    can_opener: [1, 1, 1],
    phone: [1, 1, 1],
    water_filter: [1, 1, 1],
    gloves: [1, 1, 1],
    winter_hat: [1, 1, 1],
    paper_map: [1, 1, 2],
    duct_tape: [1, 1, 1],
    hardware_parts: [1, 1, 1],
    kale: [1, 1, 2],
    // tall or long
    soda: [1, 2, 1],
    sports_drink: [1, 2, 1],
    propane_1lb: [1, 2, 1],
    flea_spray: [1, 2, 1],
    chips: [1, 2, 1],
    candles: [1, 2, 1],
    trash_bags: [1, 2, 1],
    toothbrush: [1, 2, 1],
    book_first_aid: [1, 2, 1],
    book_repair: [1, 2, 1],
    book_cooking: [1, 2, 1],
    book_survival: [1, 2, 1],
    pry_bar: [1, 4, 1],
    fishing_rod: [1, 5, 1],
    bow: [1, 5, 1],
    arrows: [1, 4, 1],
    rifle: [1, 5, 1],
    radio: [2, 1, 1],
    thermal_underwear: [2, 1, 1],
    windbreaker: [2, 1, 1],
    fresh_fish: [2, 1, 1],
    raw_meat: [2, 1, 1],
    potatoes: [2, 1, 2],
    green_beans: [2, 1, 2],
    fava_beans: [2, 1, 2],
    saline: [2, 1, 1],
    extension_cord: [2, 1, 1],
    wiring: [2, 1, 1],
    pipe_fittings: [2, 1, 1],
    // medium
    water_bottle: [2, 2, 1],
    first_aid: [2, 2, 1],
    dry_food: [2, 2, 1],
    oatmeal: [1, 2, 1],
    cooking_pot: [2, 2, 1],
    rope: [2, 2, 1],
    boots: [2, 2, 1],
    rain_jacket: [2, 2, 1],
    fleece_jacket: [2, 2, 1],
    wool_sweater: [2, 2, 1],
    cotton_hoodie: [2, 2, 1],
    blanket: [2, 2, 1],
    tarp: [2, 2, 1],
    bleach: [2, 2, 1],
    formula: [2, 2, 1],
    waxed_cheese: [1, 1, 1],
    squash: [2, 2, 1],
    comfort: [2, 2, 1],
    broken_radio: [2, 1, 1],
    desk_lamp: [2, 2, 1],
    plastic_sheet: [2, 2, 1],
    insulation: [2, 2, 1],
    // big
    winter_coat: [2, 3, 1],
    sleeping_bag: [2, 3, 1],
    toolkit: [3, 2, 1],
    backpack: [3, 3, 1],
    gas_can: [3, 3, 1],
    firewood: [3, 2, 1],
    dog_food: [3, 3, 1],
    old_toaster: [2, 2, 1],
    scrap_wood: [1, 4, 1],
    garden_hose: [3, 3, 1],
    metal_bin: [3, 3, 1],
    car_battery: [3, 2, 1],
    wooden_chair: [3, 4, 1],
    rain_barrel: [4, 4, 1],
    generator: [4, 4, 1],
    broken_bike: [5, 4, 1],
    stove_kit: [4, 4, 1],
    battery_module: [4, 3, 1]
  };
  function sizeOf(id) {
    const s = SIZE[id];
    if (s) return { w: s[0], h: s[1], stack: s[2] || 1 };
    const wt = ITEMS[id]?.weight ?? 1;
    if (wt <= 0.35) return { w: 1, h: 1, stack: 3 };
    if (wt <= 1.2) return { w: 1, h: 2, stack: 1 };
    if (wt <= 4) return { w: 2, h: 2, stack: 1 };
    if (wt <= 10) return { w: 2, h: 3, stack: 1 };
    return { w: 3, h: 4, stack: 1 };
  }
  var GRID_COLS = 6;
  function packRows(hasBackpack) {
    return hasBackpack ? 10 : 4;
  }

  // src/engine/packgrid.js
  function tilesFor(bag, order = Object.keys(bag)) {
    const out2 = [];
    for (const id of order) {
      let q = bag[id] || 0;
      if (q <= 1e-9) continue;
      const s = sizeOf(id);
      let n = 0;
      while (q > 1e-9) {
        const take = Math.min(s.stack, q);
        out2.push({ key: `${id}#${n}`, id, q: Math.round(take * 1e3) / 1e3, w: s.w, h: s.h });
        q -= take;
        n++;
        if (n > 60) break;
      }
    }
    return out2;
  }
  function layoutGrid(tiles, cols, rows, saved = {}) {
    const occ = [];
    const free = (x, y, w, h2) => {
      if (x < 0 || y < 0 || x + w > cols) return false;
      for (let j = y; j < y + h2; j++) for (let i = x; i < x + w; i++) if (occ[j]?.[i]) return false;
      return true;
    };
    const mark = (x, y, w, h2, key) => {
      for (let j = y; j < y + h2; j++) {
        occ[j] || (occ[j] = []);
        for (let i = x; i < x + w; i++) occ[j][i] = key;
      }
    };
    const placed = [];
    const rest2 = [];
    for (const t of tiles) {
      const s = saved[t.key];
      if (s) {
        const rot = !!s[2];
        const w = rot ? t.h : t.w;
        const h2 = rot ? t.w : t.h;
        if (w <= cols && s[1] + h2 <= rows && free(s[0], s[1], w, h2)) {
          mark(s[0], s[1], w, h2, t.key);
          placed.push({ ...t, x: s[0], y: s[1], w, h: h2, rot });
          continue;
        }
      }
      rest2.push(t);
    }
    const order = rest2.map((t, i) => [t, i]).sort((a, b) => b[0].w * b[0].h - a[0].w * a[0].h || a[1] - b[1]).map((e) => e[0]);
    for (const t of order) {
      let spot = null;
      for (let y = 0; !spot && y < rows + 400; y++) {
        for (let x = 0; x < cols && !spot; x++) {
          if (t.w <= cols && free(x, y, t.w, t.h) && (y + t.h <= rows || y >= rows)) spot = { x, y, w: t.w, h: t.h, rot: false };
          else if (t.h <= cols && t.w !== t.h && free(x, y, t.h, t.w) && (y + t.w <= rows || y >= rows)) spot = { x, y, w: t.h, h: t.w, rot: true };
        }
        if (!spot && t.w > cols && t.h > cols && y >= rows) spot = { x: 0, y, w: Math.min(cols, t.w), h: t.h, rot: false };
      }
      if (!spot) continue;
      mark(spot.x, spot.y, spot.w, spot.h, t.key);
      placed.push({ ...t, ...spot });
    }
    const used = placed.reduce((m, p) => Math.max(m, p.y + p.h), 0);
    const overflow = placed.filter((p) => p.y + p.h > rows).length;
    return { tiles: placed, cols, rows, height: Math.max(rows, used), overflow };
  }
  function fitsAt(layout, key, x, y, w, h2) {
    if (x < 0 || y < 0 || x + w > layout.cols || y + h2 > layout.rows) return false;
    return !layout.tiles.some((t) => t.key !== key && x < t.x + t.w && t.x < x + w && y < t.y + t.h && t.y < y + h2);
  }
  var legacyPack = (state2) => state2.player?.worn?.back === void 0 && (state2.carried.backpack || 0) > 0;
  function wearsPack(state2) {
    return state2.player?.worn?.back === "backpack" || legacyPack(state2);
  }
  function gridBag(state2, bag = state2.carried) {
    if (!legacyPack(state2)) return bag;
    const b = { ...bag };
    b.backpack = (b.backpack || 0) - 1;
    if (b.backpack <= 0) delete b.backpack;
    return b;
  }
  function packSize(state2, pack = wearsPack(state2)) {
    return { cols: GRID_COLS, rows: packRows(pack) };
  }
  function bagFits(state2, bag, pack) {
    const { cols, rows } = packSize(state2, pack);
    return layoutGrid(tilesFor(gridBag(state2, bag)), cols, rows).overflow === 0;
  }
  function roomFor(state2, id, want) {
    if (!(want > 0)) return 0;
    const bag = { ...state2.carried };
    const test = (n) => {
      bag[id] = (state2.carried[id] || 0) + n;
      return bagFits(state2, bag);
    };
    if (test(want)) return want;
    let lo = 0;
    let hi = Math.floor(want);
    if (hi >= 1 && !test(1)) return 0;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (test(mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  function packLayout(state2) {
    const { cols, rows } = packSize(state2);
    return layoutGrid(tilesFor(gridBag(state2)), cols, rows);
  }
  function packUse(state2) {
    const L = packLayout(state2);
    const used = L.tiles.reduce((a, t) => a + t.w * t.h, 0);
    return { used, total: L.cols * L.rows, over: L.overflow > 0 };
  }
  function canTakeOffPack(state2) {
    const bag = { ...gridBag(state2), backpack: (gridBag(state2).backpack || 0) + 1 };
    return layoutGrid(tilesFor(bag), GRID_COLS, packRows(false)).overflow === 0;
  }
  function pocketsFit(state2) {
    return layoutGrid(tilesFor(gridBag(state2)), GRID_COLS, packRows(false)).overflow === 0;
  }

  // src/engine/clothes.js
  var SLOTS = ["base", "mid", "shell", "hat", "gloves", "boots", "socks", "back"];
  var NORMAL_CLOTHES = { warmth: 10, wind: 0.1, wetWarm: false };
  var OLD = { coat: ["mid", "winter_coat"], rain: ["shell", "rain_jacket"], hat: ["hat", "winter_hat"], gloves: ["gloves", "gloves"], boots: ["boots", "boots"], socks: ["socks", "wool_socks"] };
  var WET_LIMIT = 50;
  function normalizeWorn(p) {
    const w = p.worn || {};
    if (!w._v) {
      const next2 = { _v: 2 };
      for (const s of SLOTS) next2[s] = false;
      for (const [old, [slot, id]] of Object.entries(OLD)) if (w[old] === true) next2[slot] = id;
      for (const s of SLOTS) if (typeof w[s] === "string" && ITEMS[w[s]]) next2[s] = w[s];
      p.worn = next2;
    }
    if (typeof p.wetness !== "number") p.wetness = p.wet ? 80 : 0;
    return p.worn;
  }
  function wornItems(p) {
    const w = normalizeWorn(p);
    return SLOTS.filter((s) => w[s]).map((s) => ({ slot: s, id: w[s], it: ITEMS[w[s]] }));
  }
  function clothingWarmth(p) {
    const wet = Math.min(1, (p.wetness ?? (p.wet ? 80 : 0)) / 100);
    const part = (warmth, wetWarm) => warmth * (wetWarm ? 1 - 0.15 * wet : 1 - 0.5 * wet);
    let r = part(NORMAL_CLOTHES.warmth, false);
    for (const { it } of wornItems(p)) r += part(it.warmth || 0, !!it.wetWarm);
    return r;
  }
  function windBlock(p) {
    return Math.max(NORMAL_CLOTHES.wind, ...wornItems(p).map(({ it }) => it.wind || 0));
  }
  function wetGainPerHour(p, weatherType, wetAfter) {
    if (!wetAfter) return 0;
    const base2 = WET_LIMIT / wetAfter * 60;
    const shell = wornItems(p).find(({ slot }) => slot === "shell");
    if (shell && shell.it.waterproof) return base2 * (weatherType === "heavy_rain" ? 0.4 : 0.1);
    return base2;
  }
  function dryPerHour(temp, byFire) {
    if (byFire) return 40;
    if (temp >= 55) return 15;
    if (temp >= 40) return 6;
    return 2;
  }
  function putOn(p, id) {
    const it = ITEMS[id];
    if (!it || it.kind !== "wear" || !SLOTS.includes(it.slot)) return null;
    const w = normalizeWorn(p);
    const old = w[it.slot] || null;
    w[it.slot] = id;
    return old;
  }
  function takeOff(p, slot) {
    const w = normalizeWorn(p);
    const old = w[slot] || null;
    w[slot] = false;
    return old;
  }

  // src/engine/loot.js
  function placeState(state2, place2) {
    let ps = state2.places[place2.id];
    if (!ps) {
      const r = mulberry32(hashString(`${state2.seed}:${place2.id}:init`));
      const cat = CATEGORIES[place2.cat];
      const big = BIG_BRANDS.some((b) => (place2.name || "").includes(b));
      const empty = r() < 0.2;
      ps = state2.places[place2.id] = {
        zonesDone: 0,
        zones: cat.zones + (big ? 2 : 0),
        stock: Math.min(0.95, cat.stock * (big ? 1.25 : 1) * (empty ? 0.15 : 1)),
        emptyHint: empty,
        unlocked: !cat.locked,
        counterOpen: !cat.lockedZone,
        leftovers: {},
        visited: false
      };
    }
    return ps;
  }
  var SOAKS = /* @__PURE__ */ new Set(["book_first_aid", "book_repair", "book_cooking", "book_survival", "matches", "toilet_paper", "comfort", "paper_map"]);
  function rollZone(state2, key, catId, stock, zone, extraRolls = 0) {
    const r = mulberry32(hashString(`${state2.seed}:${key}:zone${zone}`));
    const cat = CATEGORIES[catId];
    const n = 2 + Math.floor(r() * 4) + extraRolls;
    const fridgesGone = cat.loot.some((e) => e.fridge) && decayActive(state2, "store_fridges", key);
    const leaking = decayActive(state2, "roof_leaks", key);
    const found = {};
    for (let i = 0; i < n; i++) {
      if (r() >= stock) continue;
      const e = weightedPick(r, cat.loot);
      if (e.fridge && fridgesGone) continue;
      if (leaking && SOAKS.has(e.id)) continue;
      found[e.id] = (found[e.id] || 0) + 1;
    }
    return found;
  }

  // src/engine/travel.js
  var ROUTE_FACTOR = 1.25;
  function straightMiles(a, b) {
    const R = 3958.8;
    const toR = Math.PI / 180;
    const dLat = (b.lat - a.lat) * toR;
    const dLon = (b.lon - a.lon) * toR;
    const h2 = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h2));
  }
  var routeMiles = (a, b) => straightMiles(a, b) * ROUTE_FACTOR;
  function walkSpeed(state2, t = state2.time) {
    const p = state2.player;
    let mph = 3;
    const why = [];
    const apply = (f, w) => {
      mph *= f;
      why.push(w);
    };
    if (p.weak) apply(0.7, "weak");
    if (isNight(t) && !hasLight(state2)) apply(0.6, "dark, no light");
    const wx = WEATHER_TYPES[state2.weather.type];
    if (wx?.speed) apply(wx.speed, wx.label.toLowerCase());
    if (packUse(state2).over) apply(0.7, "pack over full");
    const legF = injuryFactor(state2, "leg");
    if (legF < 1) apply(legF, "sprained ankle");
    if (p.warmth < 25) apply(0.8, "hypothermia");
    if (p.energy < 25) apply(0.7, "exhausted");
    if (p.health < 25) apply(0.7, "badly hurt");
    if (walkSpeedFactor(state2) < 1) apply(walkSpeedFactor(state2), "bad knees");
    const og = overgrowthWalk(t);
    if (og < 0.99) apply(og, "overgrown streets");
    for (const h2 of activeHazards(state2, t)) {
      if (!h2.walk) continue;
      if (h2.id === "feral_dogs" && dogWarns(state2)) apply(0.96, "loose dogs, your dog warns you early");
      else apply(h2.walk, h2.label);
    }
    return { mph, why };
  }
  var TREE_DETOUR = 1.3;
  var TREE_DETOUR_PHONE = 1.1;
  function roadBlocked(state2, dest) {
    return !!(dest && dest.id && decayActive(state2, "trees_on_roads", `road:${dest.id}`));
  }
  function tripMiles(state2, dest) {
    const m = routeMiles(state2.pos, dest);
    return roadBlocked(state2, dest) ? m * (phoneSignal(state2) ? TREE_DETOUR_PHONE : TREE_DETOUR) : m;
  }
  function phoneSignal(state2, pos = state2.pos) {
    if (!has(state2, "phone")) return false;
    const cell = `tower:${Math.round(pos.lat * 20)}:${Math.round(pos.lon * 20)}`;
    return !decayActive(state2, "cell_towers", cell);
  }
  function lerp(a, b, f) {
    return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f };
  }
  function travel(state2, dest, destLabel) {
    const start = { ...state2.pos };
    const total = tripMiles(state2, dest);
    log(state2, `You walk toward ${destLabel} (${total.toFixed(1)} mi).`, "travel");
    if (roadBlocked(state2, dest)) {
      const key = `road:${dest.id}`;
      const seen = hasChange(state2, key, "tree", "set");
      if (!seen) recordChange(state2, key, { o: "tree", k: "set", v: { blocked: true } });
      log(state2, phoneSignal(state2) ? "Your phone map shows the road ahead blocked by a fallen tree. You take the way around." : `${seen ? "The fallen tree still blocks the road." : "A big fallen tree lies across the road, with power lines tangled in it."} You go around by the side streets.`, "travel");
    }
    let done = 0;
    while (done < total - 1e-6 && !state2.dead) {
      const seg = Math.min(1, total - done);
      const { mph } = walkSpeed(state2);
      advanceTime(state2, seg / mph * 60, "walk");
      done += seg;
      state2.stats.miles += seg;
      state2.pos = lerp(start, dest, done / total);
      if (seg >= 0.5 && !state2.dead) roadEvent(state2);
      if (!state2.dead && state2.player.energy <= 0) {
        log(state2, "You are too tired to walk on. You sit down by a wall and sleep.", "warn");
        advanceTime(state2, 180, "sleep");
      }
    }
    if (state2.dead) return false;
    state2.pos = { ...dest };
    const fromHome = straightMiles(HOME, dest);
    if (fromHome > MAP_RADIUS_MILES) log(state2, "You are past the edge of the known area. There is nothing to search here.", "warn");
    return true;
  }
  function dogWithPlayer(state2) {
    return state2.dog.stage === "joined" && state2.dog.withPlayer;
  }
  function loseRandomItem(state2, filter = () => true) {
    const ids = Object.keys(state2.carried).filter((id2) => id2 !== "backpack" && filter(id2));
    if (!ids.length) return;
    const id = ids[randInt(state2, 0, ids.length - 1)];
    addItem(state2.carried, id, -1);
    log(state2, `You lose: ${itemName(id)}.`, "warn");
  }
  function roadEvent(state2) {
    let roll = randInt(state2, 1, 100);
    if (isNight(state2.time)) roll += 10;
    if (isBadWeather(state2)) roll += 10;
    roll = Math.min(roll, 100);
    if (roll <= 80) return;
    const dog = dogWithPlayer(state2);
    const warn = dog && state2.dog.bond >= 40;
    const animalMods = [];
    if (warn) animalMods.push(["dog warned you", 4]);
    const out2 = { outside: true };
    if (roll <= 85) {
      log(state2, "Broken glass and debris cover the road.");
      if (!check(state2, "Step past the debris", 8, [], out2).success) addInjury(state2, "small_cut");
    } else if (roll <= 88) {
      log(state2, "Water floods the street ahead.");
      const r = check(state2, "Cross the flooded street", 12, [], out2);
      if (!r.success) {
        state2.player.wet = true;
        log(state2, "You slip and fall in the cold water. You are wet.", "warn");
        loseRandomItem(state2);
      }
    } else if (roll <= 91) {
      log(state2, "A fallen tree and a downed line block the road.");
      if (!check(state2, "Climb over the tree", 10, [], out2).success) addInjury(state2, "sprain", { part: "ankle" });
    } else if (roll <= 95) {
      log(state2, "A pack of loose dogs runs at you, barking.", "danger");
      const mods = [...animalMods];
      if (hasLight(state2) && isNight(state2.time)) mods.push(["light", 3]);
      if (dog) mods.push([`${state2.dog.name} stands with you`, 3]);
      if (!check(state2, "Scare off the dog pack", 13, mods, out2).success) {
        addInjury(state2, "bite");
        if (dog) {
          state2.dog.health -= 15;
          log(state2, `${state2.dog.name} fights them off but is bitten (dog Health \u221215).`, "warn");
        }
      } else log(state2, "The pack runs away.");
    } else if (roll <= 99) {
      log(state2, "Coyotes follow you along the road.", "danger");
      if (!check(state2, "Make the coyotes go away", 11, animalMods, out2).success) {
        if (chance(state2, 0.5)) addInjury(state2, "bite");
        else {
          log(state2, "A coyote runs off with some of your food.", "warn");
          loseRandomItem(state2, (id) => ["canned_food", "snacks", "peanut_butter", "dry_food", "dog_food"].includes(id));
        }
      } else log(state2, "The coyotes go away.");
    } else {
      const found = rollZone(state2, `road${state2.time}`, "house", 0.9, 0, 1);
      const names = [];
      for (const [id, q] of Object.entries(found)) {
        addItem(state2.carried, id, q);
        names.push(`${itemName(id)}${q > 1 ? " \xD7" + q : ""}`);
      }
      log(state2, `You find an abandoned backpack by the road. Inside: ${names.join(", ") || "nothing useful"}.`, "good");
      if (!wearsPack(state2)) {
        putOn(state2.player, "backpack");
        log(state2, "You put the backpack on. Your pack grid is much bigger now.", "good");
      }
    }
  }

  // src/engine/wild.js
  var FISH_MINUTES = 120;
  var HUNT_MINUTES = 180;
  var SNARE_SET_MINUTES = 30;
  var SNARE_CHECK_MINUTES = 20;
  var SCARED_HOURS = 24;
  var FISH_DC = 12;
  var PRESSURE_PER_TRIP = 1;
  var PRESSURE_RECOVER_PER_DAY = 0.25;
  var PRESSURE_CATCH = 0.15;
  var WINTER_CATCH = 0.5;
  var FISH_CLEAN = 5;
  function wildOf(state2) {
    if (!state2.wild || typeof state2.wild !== "object") state2.wild = {};
    const w = state2.wild;
    w.scared || (w.scared = {});
    w.snares || (w.snares = {});
    w.pressure || (w.pressure = {});
    return w;
  }
  var bags = (state2) => [state2.carried, state2.home.storage];
  var hasAll = (state2, ids) => ids.every((id) => has(state2, id));
  var hasKnife = (state2) => GEAR.clean.some((id) => has(state2, id));
  function useOne(state2, id) {
    const bag = (state2.carried[id] || 0) > 0 ? state2.carried : state2.home.storage;
    addItem(bag, id, -1);
  }
  function dawnOrDusk(t) {
    const m = (t % 1440 + 1440) % 1440;
    const s = sunFor(t);
    return Math.abs(m - s.rise) <= 90 || Math.abs(m - s.set) <= 90;
  }
  function spotHere(state2) {
    const loc = state2.location;
    return loc && loc.kind === "wild" ? { id: loc.id, ...SPOTS[loc.id] } : null;
  }
  function waterText(state2) {
    const w = state2.weather || {};
    const month = new Date(Date.UTC(2026, 10, 24) + Math.floor(state2.time / 1440) * 864e5).getUTCMonth();
    if (w.type === "rain" || w.type === "heavy_rain" || w.type === "windstorm") return "The water is high and brown with rain.";
    if (w.type === "snow" || w.low <= 28) return "Thin ice at the edges; the water is slow and dark.";
    if (month >= 6 && month <= 8) return "The water is low and clear. Fish hold in the shade.";
    if (month >= 3 && month <= 5) return "The water runs fast and green with spring melt.";
    return "The water runs cold and grey-green.";
  }
  function goToSpot(state2, id) {
    const s = SPOTS[id];
    if (!s) {
      log(state2, "No such place.");
      return false;
    }
    if (!travel(state2, s, s.name)) return false;
    state2.location = { kind: "wild", id };
    log(state2, `You reach ${s.name}. ${s.kind === "fish" ? waterText(state2) : "Brush, tall grass and the edge of the trees."}`, "travel");
    return true;
  }
  function spotPressure(state2, id, t = state2.time) {
    const e = state2.wild?.pressure?.[id];
    if (!e) return 0;
    return Math.max(0, e.p - (t - e.t) / 1440 * PRESSURE_RECOVER_PER_DAY);
  }
  function catchFactor(state2, id) {
    const month = calendar(state2.time).month;
    const season = [11, 0, 1].includes(month) ? WINTER_CATCH : 1;
    return Math.max(0.2, 1 - PRESSURE_CATCH * spotPressure(state2, id)) * season;
  }
  function canFish(state2) {
    const s = spotHere(state2);
    if (!s || s.kind !== "fish") return "Go to a river, creek or lake first";
    if (!GEAR.fish.some((ids) => hasAll(state2, ids))) return "You need a fishing rod, or line and hooks";
    return null;
  }
  function fishSetup(state2) {
    const s = spotHere(state2) || {};
    const month = calendar(state2.time).month;
    const mods = [];
    const adv = [];
    const dis = [];
    const lvl = skillLevel(state2, "fishing");
    if (lvl) mods.push(["fishing skill", lvl]);
    if (dawnOrDusk(state2.time)) mods.push(["dawn or dusk", 2]);
    const run2 = (s.runs || []).find((x) => x.months.includes(month)) || null;
    if (run2) mods.push([`${run2.fish} run`, 3]);
    if ([11, 0, 1].includes(month)) mods.push(["cold water", -2]);
    if ((s.quality ?? 1) < 0.7) mods.push(["small creek", -2]);
    if (!has(state2, "fishing_rod")) mods.push(["hand line", -1]);
    const pr = Math.round(spotPressure(state2, s.id));
    if (pr >= 2) mods.push(["fished out", -Math.min(4, pr - 1)]);
    if ((state2.weather?.low ?? 40) <= 30) mods.push(["frozen ground, no worms", -2]);
    return { mods, adv, dis, run: run2, spot: s };
  }
  function fishOdds(state2) {
    const f = fishSetup(state2);
    return odds(state2, FISH_DC, f.mods, { outside: true, adv: f.adv, dis: f.dis });
  }
  function fish(state2) {
    const why = canFish(state2);
    if (why) {
      log(state2, why + ".");
      return { ok: false, fish: 0 };
    }
    const f = fishSetup(state2);
    log(state2, `You fish from the bank at ${f.spot.name} for two hours.`);
    if (advanceTime(state2, FISH_MINUTES, "rest", { stopAtDanger: true }) || state2.dead) return { ok: false, fish: 0, stopped: !state2.dead };
    const r = check(state2, "Fishing", FISH_DC, f.mods, { outside: true, adv: f.adv, dis: f.dis });
    let n = 0;
    let what = "";
    if (r.success) {
      const k = catchFactor(state2, f.spot.id);
      if (f.run && chance(state2, 0.5)) {
        n = f.run.n;
        what = f.run.fish;
      } else {
        const base2 = Math.min(3, 1 + Math.max(0, Math.floor((r.total - FISH_DC) / 6)));
        n = Math.max(1, Math.floor(base2 * k + randInt(state2, 0, 99) / 100));
        what = f.spot.fish[randInt(state2, 0, f.spot.fish.length - 1)];
      }
      const clean = (hasKnife(state2) ? FISH_CLEAN : 15) * n;
      advanceTime(state2, clean, "rest");
      addFresh(state2, bags(state2), "fresh_fish", n, 0);
      addItem(state2.carried, "fresh_fish", n);
      log(state2, what === f.run?.fish ? `A ${what}! It fights for a long time. You land it and clean it on the bank (${clean} min).` : `You catch ${n} ${what}. You clean ${n > 1 ? "them" : "it"} on the bank (${clean} min${hasKnife(state2) ? "" : ", slow with no knife"}).`, "good");
    } else log(state2, "Nothing bites. You wind in the line.");
    const w = wildOf(state2);
    w.pressure[f.spot.id] = { p: spotPressure(state2, f.spot.id) + PRESSURE_PER_TRIP, t: state2.time };
    practice(state2, "fishing", r.success ? 4 : 2);
    return { ok: r.success, fish: n, what };
  }
  var count = (state2, id) => (state2.carried[id] || 0) + (state2.home.storage[id] || 0);
  function arrowsLeft(state2) {
    return (state2.wild?.arrows || 0) + 6 * count(state2, "arrows");
  }
  function roundsLeft(state2) {
    return (state2.wild?.rounds || 0) + 20 * count(state2, "rifle_rounds");
  }
  var canBow = (state2) => has(state2, "bow") && arrowsLeft(state2) > 0;
  var canRifle = (state2) => has(state2, "rifle") && roundsLeft(state2) > 0;
  function huntMethods(state2) {
    const m = [];
    if (canBow(state2)) m.push("bow");
    if (canRifle(state2)) m.push("rifle");
    return m;
  }
  function canHunt(state2, method) {
    const s = spotHere(state2);
    if (!s || s.kind !== "hunt") return "Go to a park, wetland or the edge of the woods first";
    if (method === "bow" && !canBow(state2)) return "You need a bow and arrows";
    if (method === "rifle" && !canRifle(state2)) return "You need a rifle and rounds";
    if (method !== "bow" && method !== "rifle") return "Hunt with a bow or a rifle";
    return null;
  }
  function gameHere(state2) {
    const s = spotHere(state2);
    if (!s || !s.game) return [];
    const month = calendar(state2.time).month;
    return s.game.filter((id) => !GAME[id].months || GAME[id].months.includes(month)).map((id) => ({ id, ...GAME[id], w: GAME[id].w * (GAME[id].dawnDusk && dawnOrDusk(state2.time) ? 2 : 1) }));
  }
  function isScared(state2, spotId = state2.location?.id) {
    const until = state2.wild?.scared?.[spotId];
    return until != null && state2.time < until;
  }
  function findChance(state2) {
    let p = 0.5 + animalCover(state2.time) * 0.3;
    if (dawnOrDusk(state2.time)) p += 0.15;
    if (isNight(state2.time)) p *= 0.3;
    if (isScared(state2)) p *= 0.4;
    if (!gameHere(state2).length) p = 0;
    return Math.min(0.95, p);
  }
  function shotSetup(state2, method, g) {
    const mods = [];
    const adv = [];
    const dis = [];
    const lvl = skillLevel(state2, "hunting");
    if (lvl) mods.push(["hunting skill", lvl]);
    if (method === "rifle") mods.push(["rifle", 3]);
    if (animalCover(state2.time) > 0.6) mods.push(["thick brush", -1]);
    if (g?.dawnDusk && dawnOrDusk(state2.time)) mods.push(["deer move at dawn", 1]);
    if (isScared(state2)) dis.push("game is wary");
    return { mods, adv, dis };
  }
  function huntOdds(state2, method) {
    const list = gameHere(state2);
    const g = list.length ? list.reduce((a, b) => b.w > a.w ? b : a) : GAME.rabbit;
    const s = shotSetup(state2, method, g);
    return { find: Math.round(findChance(state2) * 100), animal: g.name, shot: odds(state2, g.dc, s.mods, { outside: true, adv: s.adv, dis: s.dis }) };
  }
  function useRound(state2) {
    const w = wildOf(state2);
    if (!(w.rounds > 0)) {
      useOne(state2, "rifle_rounds");
      w.rounds = 20;
    }
    w.rounds--;
  }
  function spendShot(state2, method) {
    if (method !== "rifle") return;
    useRound(state2);
    wildOf(state2).scared[state2.location.id] = state2.time + SCARED_HOURS * 60;
  }
  function useArrow(state2) {
    const w = wildOf(state2);
    if (!(w.arrows > 0)) {
      useOne(state2, "arrows");
      w.arrows = 6;
    }
    w.arrows--;
  }
  function takeMeat(state2, g, spoil = 0) {
    const knife = hasKnife(state2);
    const lb = knife ? g.meat : Math.max(1, Math.round(g.meat * 0.4));
    const min = g.clean * (knife ? 1 : 2);
    advanceTime(state2, min, "work");
    addFresh(state2, bags(state2), "raw_meat", lb, spoil);
    addItem(state2.carried, "raw_meat", lb);
    log(state2, `You clean the ${g.name} (${min} min${knife ? "" : ", hard work with no knife"}) and take ${lb} lb of meat.${lb >= 20 ? " It is a heavy load." : ""}`, "good");
    return lb;
  }
  function hunt(state2, method) {
    const why = canHunt(state2, method);
    if (why) {
      log(state2, why + ".");
      return { ok: false };
    }
    const s = spotHere(state2);
    log(state2, `You move slowly through ${s.name} with the ${method}, and wait.`);
    const findP = findChance(state2);
    if (advanceTime(state2, HUNT_MINUTES, "work", { stopAtDanger: true }) || state2.dead) return { ok: false, stopped: !state2.dead };
    const list = gameHere(state2);
    if (!list.length || !chance(state2, findP)) {
      log(state2, isScared(state2) ? "Nothing moves. The game here is still wary after the shot." : "You see tracks and droppings, but no animal comes in range.");
      practice(state2, "hunting", 1);
      return { ok: false, seen: null };
    }
    const total = list.reduce((a, b) => a + b.w, 0);
    let x = randInt(state2, 0, 999) / 1e3 * total;
    const g = list.find((e) => (x -= e.w) < 0) || list[0];
    const sh = shotSetup(state2, method, g);
    spendShot(state2, method);
    const r = check(state2, `Shoot the ${g.name} (${method})`, g.dc, sh.mods, { outside: true, adv: sh.adv, dis: sh.dis });
    if (method === "rifle") log(state2, "The shot cracks across the open ground. Every animal near here will be wary for a day.", "warn");
    practice(state2, "hunting", r.success ? 5 : 3);
    if (!r.success) {
      if (method === "bow" && chance(state2, 0.4)) {
        useArrow(state2);
        log(state2, `You miss. The ${g.name} is gone, and so is the arrow.`);
      } else log(state2, `You miss. The ${g.name} is gone.`);
      return { ok: false, seen: g.id };
    }
    const lb = takeMeat(state2, g);
    return { ok: true, seen: g.id, meat: lb };
  }
  function canSetSnare(state2) {
    const s = spotHere(state2);
    if (!s || s.kind !== "hunt" || !s.game.includes("rabbit")) return "Snares need a place with rabbits";
    if (!has(state2, "snare_wire")) return "You need snare wire";
    if (wildOf(state2).snares[s.id] != null) return "Your snares are already set here";
    return null;
  }
  function setSnare(state2) {
    const why = canSetSnare(state2);
    if (why) {
      log(state2, why + ".");
      return false;
    }
    advanceTime(state2, SNARE_SET_MINUTES, "work");
    wildOf(state2).snares[state2.location.id] = state2.time;
    log(state2, "You set a line of wire snares on the rabbit runs at the edge of the brush. Come back tomorrow.");
    practice(state2, "hunting", 1);
    return true;
  }
  function checkSnare(state2) {
    const s = spotHere(state2);
    const w = wildOf(state2);
    const set = s ? w.snares[s.id] : null;
    if (set == null) {
      log(state2, "You have no snares here.");
      return { ok: false };
    }
    const hours = (state2.time - set) / 60;
    if (hours < 12) {
      log(state2, "Too soon. Give the snares a night.");
      return { ok: false };
    }
    advanceTime(state2, SNARE_CHECK_MINUTES, "work");
    const days = Math.min(3, Math.max(1, Math.floor(hours / 24)));
    const p = Math.min(0.8, 0.3 + 0.08 * skillLevel(state2, "hunting") + animalCover(state2.time) * 0.2);
    let caught = 0;
    for (let i = 0; i < days; i++) if (chance(state2, p)) caught++;
    w.snares[s.id] = state2.time;
    practice(state2, "hunting", caught ? 3 : 1);
    if (!caught) {
      log(state2, "The snares are empty. One is pulled loose; you set it again.");
      return { ok: false, rabbits: 0 };
    }
    log(state2, `${caught} rabbit${caught > 1 ? "s" : ""} in the snares.`, "good");
    let lb = 0;
    for (let i = 0; i < caught; i++) lb += takeMeat(state2, GAME.rabbit, Math.min(0.6, hours / 24 * 0.15));
    return { ok: true, rabbits: caught, meat: lb };
  }
  function takeUpSnare(state2) {
    const s = spotHere(state2);
    const w = wildOf(state2);
    if (!s || w.snares[s.id] == null) return false;
    delete w.snares[s.id];
    log(state2, "You take up your snares.");
    return true;
  }

  // src/engine/animals.js
  var CELL = 256;
  var STEP = 32;
  var ROW = CELL / STEP;
  var FULL_FIT = 0.25;
  var BODY_DAYS = 3;
  var KEEP_DAYS = 8;
  var MAX_FREE = 12;
  var OUTSIDE = /* @__PURE__ */ new Set(["street", "wild"]);
  function initAnimals(state2) {
    state2.animals = { gone: {}, met: {}, bodies: [], pets: {}, free: [], nextAttack: ATTACK.firstDays * 1440 };
  }
  function own(state2) {
    if (!state2.animals) initAnimals(state2);
    return state2.animals;
  }
  var isOutside = (state2) => OUTSIDE.has(state2.location?.kind);
  var kindOf = (groupId) => String(groupId).split("@")[0];
  var region = (state2) => REGIONS[state2.region] || REGIONS[DEFAULT_REGION];
  var dogAlong = (state2) => state2.dog.stage === "joined" && state2.dog.withPlayer && state2.dog.health > 0;
  var article = (name) => (/^[aeiou]/i.test(name) ? "an " : "a ") + name;
  function rollGroup(state2, kind, key, land) {
    const k = KINDS[kind];
    const day = dayIndex(state2.time);
    if (k.from != null && day < k.from) return null;
    if (k.months && !k.months.includes(calendar(state2.time).month)) return null;
    const spots = [];
    for (let i = 0; i < land.length; i++) if (k.land.includes(land[i])) spots.push(i);
    if (!spots.length) return null;
    const h2 = hashString(`${state2.seed}:animals:${kind}:${key}`);
    const period = Math.floor((day + h2 % k.stay) / k.stay);
    const r = mulberry32(hashString(`${h2}:${period}`));
    let p = k.often * Math.min(1, spots.length / land.length / FULL_FIT);
    if (kind === "wild_dog" && hazardOn(state2, "feral_dogs")) p *= 4;
    if (r() >= p) return null;
    if (r() >= (isNight(state2.time) ? k.night : k.day)) return null;
    const id = `${kind}@${key}@${period}`;
    let n = k.group[0] + Math.floor(r() * (k.group[1] - k.group[0] + 1));
    const young = k.young && r() < k.young.p ? 1 : 0;
    const at = spots[Math.floor(r() * spots.length)];
    const [ci, cj] = key.split("_").map(Number);
    const x = ci * CELL + (at % ROW + 0.2 + 0.6 * r()) * STEP;
    const z = cj * CELL + (Math.floor(at / ROW) + 0.2 + 0.6 * r()) * STEP;
    const coat = Math.floor(r() * (k.coats || 1));
    const g = state2.animals?.gone[id];
    if (g?.ran) return null;
    if (young) n = Math.min(n, k.group[1]);
    n -= g?.dead || 0;
    if (n + young <= 0) return null;
    return { id, kind, n: n + young, young: young ? k.young.kind : null, x: Math.round(x * 10) / 10, y: Math.round(-z * 10) / 10, coat };
  }
  function groupsIn(state2, key, land) {
    return region(state2).kinds.map((kind) => rollGroup(state2, kind, key, land)).filter(Boolean);
  }
  function animalsNear(state2, cells) {
    const a = own(state2);
    const inCells = (e) => `${Math.floor(e.x / CELL)}_${Math.floor(-e.y / CELL)}` in cells;
    const groups = Object.entries(cells).flatMap(([key, land]) => groupsIn(state2, key, land));
    for (const f of a.free) if (inCells(f)) groups.push({ id: f.id, kind: f.kind, n: 1, young: null, x: f.x, y: f.y, coat: f.coat, pet: true, name: f.name });
    const d = state2.dog;
    return {
      groups,
      bodies: a.bodies.filter(inCells),
      dog: dogAlong(state2) ? { name: d.name, coat: a.dogCoat || 0, weak: d.health <= 50 } : null,
      stray: d.stage === "visiting",
      aim: !!weaponFor(state2, 10)
      // a loaded rifle or bow: the game shows the aim dot
    };
  }
  function boldness(state2, kind, n) {
    let p = KINDS[kind].bold + 0.06 * (n - 1);
    if (isNight(state2.time)) p += 0.2;
    if ([11, 0, 1].includes(calendar(state2.time).month)) p += 0.1;
    if (state2.player.health < 40) p += 0.15;
    if (dogAlong(state2)) p -= 0.2;
    if (hasLight(state2) && isNight(state2.time)) p -= 0.1;
    return Math.max(0.02, Math.min(0.9, p));
  }
  var WATCH = {
    coyote: "A coyote stops and looks at you. It does not run.",
    wild_dog: "Wild dogs. They put their heads down and growl.",
    cougar: "You feel eyes on you. A cougar is low in the grass.",
    bear: "A black bear stands up and blows air through its nose.",
    wolf: "Wolves. They spread out and watch you."
  };
  function meet(state2, id, n = 1) {
    const a = own(state2);
    const kind = kindOf(id);
    const k = KINDS[kind];
    if (!k?.hunter) return { mood: "shy", nerve: 0, text: [] };
    const old = a.met[id];
    if (old && state2.time - old.t < ATTACK.rerollHours * 60) return { mood: old.mood, nerve: old.nerve, text: [] };
    const r = stream(state2, "animals");
    const may = isOutside(state2) && state2.time >= a.nextAttack;
    const bold = may && r() < boldness(state2, kind, n);
    a.met[id] = { mood: bold ? "bold" : "shy", nerve: k.nerve, hurt: old?.hurt || 0, t: state2.time };
    if (!bold) return { mood: "shy", nerve: k.nerve, text: [] };
    a.nextAttack = state2.time + 60 * streamInt(r, ATTACK.restHours[0], ATTACK.restHours[1]);
    log(state2, `${WATCH[kind]} Go to a door, or stand and fight.`, "danger");
    return { mood: "bold", nerve: k.nerve, text: [WATCH[kind], "Go to a door, or stand and fight."] };
  }
  function loseNerve(state2, id, points) {
    const a = own(state2);
    const m = a.met[id];
    if (!m) return 0;
    m.nerve = Math.max(0, m.nerve - points);
    if (!m.nerve) a.gone[id] = { ...a.gone[id] || { dead: 0 }, ran: true, t: state2.time };
    return m.nerve;
  }
  function bite(state2, id) {
    const m = own(state2).met[id];
    const kind = kindOf(id);
    const k = KINDS[kind];
    if (state2.dead || !isOutside(state2) || !m || m.mood !== "bold" || !m.nerve) return { refused: true, hurt: false, nerve: m?.nerve || 0, text: [] };
    const n0 = state2.log.length;
    const mods = [];
    const dog = dogAlong(state2);
    if (dog) mods.push([`${state2.dog.name} fights with you`, 3]);
    if (state2.carried.pry_bar > 0) mods.push(["pry bar", 2]);
    const pass = check(state2, `Push the ${k.name} off`, k.biteDc, mods, { outside: true }).success;
    if (pass) log(state2, `The ${k.name} snaps at you, but you push it off.`);
    else addInjury(state2, "bite", { always: true });
    if (dog && stream(state2, "animals")() < 0.25) {
      state2.dog.health = Math.max(1, state2.dog.health - 10);
      log(state2, `${state2.dog.name} is bitten in the fight.`, "warn");
    }
    const nerve = loseNerve(state2, id, 1);
    if (!nerve && !state2.dead) log(state2, `The ${k.name} turns and runs.`, "good");
    return { refused: false, hurt: !pass, nerve, text: lines(state2, n0) };
  }
  var lines = (state2, n0) => state2.log.slice(n0).filter((e) => !/^roll/.test(e.kind)).map((e) => e.text);
  var roundsIn = (state2) => (state2.wild?.rounds || 0) + 20 * (state2.carried.rifle_rounds || 0);
  var arrowsIn = (state2) => (state2.wild?.arrows || 0) + 6 * (state2.carried.arrows || 0);
  function weaponFor(state2, metres) {
    return WEAPONS.find((w) => metres <= w.reach && w.need.every((i) => state2.carried[i] > 0) && (w.ammo !== "rounds" || roundsIn(state2) > 0) && (w.ammo !== "arrows" || arrowsIn(state2) > 0)) || null;
  }
  function strike(state2, { id, metres, aimed, x = 0, y = 0 }) {
    var _a, _b;
    const a = own(state2);
    const kind = kindOf(id);
    const k = KINDS[kind];
    const none = { weapon: null, hit: false, kill: false, loud: false, nerve: a.met[id]?.nerve ?? 0, text: [] };
    if (!k || state2.dead || !isOutside(state2) || kind === "dog" || kind === "cat" || a.gone[id]?.ran) return none;
    const n0 = state2.log.length;
    const w = aimed ? weaponFor(state2, metres) : null;
    if (!w) {
      if (!k.hunter || metres > SHOUT.reach) return none;
      const mods2 = [];
      if (hasLight(state2) && isNight(state2.time)) mods2.push(["light", 2]);
      if (dogAlong(state2)) mods2.push([`${state2.dog.name} barks`, 2]);
      const ok = check(state2, `Shout at the ${k.name}`, k.shoutDc, mods2, { outside: true }).success;
      log(state2, ok ? `You shout and wave your arms. The ${k.name} steps back.` : `You shout. The ${k.name} does not care.`);
      const nerve2 = a.met[id] && ok ? loseNerve(state2, id, SHOUT.nerve) : none.nerve;
      return { ...none, weapon: "shout", hit: ok, nerve: nerve2, text: lines(state2, n0) };
    }
    const mods = [];
    const lvl = skillLevel(state2, "hunting");
    if (lvl) mods.push(["hunting skill", lvl]);
    if (w.mod) mods.push([w.id, w.mod]);
    const far = Math.floor(metres / w.perStep);
    if (far) mods.push(["distance", -far]);
    if (w.ammo === "rounds") useRound(state2);
    const hit = check(state2, `Hit the ${k.name} (${w.id})`, k.dc, mods, { outside: true }).success;
    if (w.ammo === "arrows" && !hit && stream(state2, "animals")() < 0.4) useArrow(state2);
    if (w.ammo) practice(state2, "hunting", hit ? 5 : 3);
    const m = (_a = a.met)[id] || (_a[id] = { mood: "shy", nerve: k.nerve || 1, hurt: 0, t: state2.time });
    let kill = false;
    if (hit) {
      m.hurt += w.harm;
      if (m.hurt >= k.hp) {
        kill = true;
        m.hurt = 0;
        const g = (_b = a.gone)[id] || (_b[id] = { dead: 0, t: state2.time });
        g.dead += 1;
        g.t = state2.time;
        const n = (a.bodies.length ? Number(a.bodies[a.bodies.length - 1].id.slice(4)) : 0) + 1;
        a.bodies.push({ id: `body${n}`, kind, x, y, t: state2.time });
      }
    }
    log(state2, kill ? `The ${k.name} falls.` : hit ? `You hit the ${k.name}.` : `You miss the ${k.name}.`, kill ? "good" : "info");
    if (w.loud) log(state2, "The shot is loud in the empty streets.", "warn");
    const nerve = hit || w.loud ? loseNerve(state2, id, hit ? w.nerve : 1) : m.nerve;
    return { weapon: w.id, hit, kill, loud: !!w.loud, nerve, text: lines(state2, n0) };
  }
  function cleanBody(state2, bodyId) {
    const a = own(state2);
    const i = a.bodies.findIndex((b2) => b2.id === bodyId);
    if (i < 0) return { ok: false, meat: 0, text: [] };
    const n0 = state2.log.length;
    const b = a.bodies[i];
    const k = KINDS[b.kind];
    if (!k.meat) {
      log(state2, `You do not eat ${article(k.name)}.`);
      return { ok: false, meat: 0, text: lines(state2, n0) };
    }
    a.bodies.splice(i, 1);
    const meat = takeMeat(state2, k, Math.min(0.6, (state2.time - b.t) / 1440 * 0.3));
    return { ok: true, meat, text: lines(state2, n0) };
  }
  function petOf(state2, houseId) {
    const r = mulberry32(hashString(`${state2.seed}:pet:${houseId}`));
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
  function findPet(state2, id) {
    const a = own(state2);
    const f = a.free.find((e) => e.id === id);
    if (f) return { ...f, free: true };
    const loc = state2.location;
    if (loc?.kind !== "house" || id != null && id !== `pet@${loc.id}`) return null;
    const p = petOf(state2, loc.id);
    if (!p || a.pets[loc.id] === "left") return null;
    return { ...p, fed: a.pets[loc.id] === "fed", free: false };
  }
  var foodFor = (state2, kind) => PETS[kind].food.find((id) => (state2.carried[id] || 0) > 0);
  function petOptions(state2, p) {
    const food = foodFor(state2, p.kind);
    const out2 = [];
    if (!p.fed) out2.push({ what: "feed", label: food ? `Give it food (${itemName(food).toLowerCase()})` : "Give it food", disabled: food ? false : "You have no food in your pack" });
    else if (p.kind === "dog") out2.push({ what: "come", label: `Ask ${p.name} to come with you`, disabled: state2.dog.stage === "joined" ? "You have a dog" : false });
    if (!p.free) out2.push({ what: "free", label: "Open the door and let it go", disabled: false });
    return out2;
  }
  function petHere(state2, id = null) {
    const p = findPet(state2, id);
    if (!p) return null;
    return { id: p.id, kind: p.kind, coat: p.coat, name: p.name, fed: !!p.fed, free: p.free, text: PET_TEXT[p.kind], options: petOptions(state2, p) };
  }
  function petDo(state2, what, { id = null, x = 0, y = 0 } = {}) {
    const a = own(state2);
    const n0 = state2.log.length;
    const done = (ok) => ({ ok, text: lines(state2, n0) });
    const p = findPet(state2, id);
    const o = p && !state2.dead && petOptions(state2, p).find((e) => e.what === what);
    if (!o) return done(false);
    if (o.disabled) {
      log(state2, `${o.disabled}.`);
      return done(false);
    }
    const freeOne = a.free.find((e) => e.id === p.id);
    const house = state2.location.id;
    const drop = () => {
      if (freeOne) a.free = a.free.filter((e) => e !== freeOne);
      else a.pets[house] = "left";
    };
    if (what === "feed") {
      const food = foodFor(state2, p.kind);
      addItem(state2.carried, food, -Math.min(state2.carried[food], ITEMS[food].portion));
      if (freeOne) freeOne.fed = true;
      else a.pets[house] = "fed";
      state2.player.morale = Math.min(100, state2.player.morale + 2);
      log(state2, `It eats fast and looks at you. The tag on its neck says ${p.name}.`, "good");
    } else if (what === "come") {
      const d = state2.dog;
      Object.assign(d, { stage: "joined", name: p.name, food: 45, water: 80, health: 65, bond: 30 + dogBondBonus(state2), withPlayer: true, warned: 0, sick: null });
      a.dogCoat = p.coat;
      drop();
      state2.player.morale = Math.min(100, state2.player.morale + 5);
      log(state2, `${p.name} walks to your side and stays there.`, "good");
    } else {
      drop();
      a.free.push({ id: `free@${house}`, kind: p.kind, name: p.name, coat: p.coat, x, y, day: dayIndex(state2.time), fed: !!p.fed });
      if (a.free.length > MAX_FREE) a.free.shift();
      log(state2, `You open the door. The ${p.kind} runs out into the street. It stops once and looks back.`, "story");
    }
    return done(true);
  }
  function animalsDaily(state2) {
    const a = own(state2);
    const old = (days) => state2.time - days * 1440;
    for (const f of ["gone", "met"]) for (const [id, e] of Object.entries(a[f])) if (e.t < old(KEEP_DAYS)) delete a[f][id];
    a.bodies = a.bodies.filter((b) => b.t >= old(BODY_DAYS));
  }
  var animalsSystem = {
    id: "animals",
    label: "Animals",
    order: 1012,
    // after the dog
    version: 1,
    owns: ["animals"],
    catchUp: "exact",
    // only old records go, by their time
    init: (state2) => initAnimals(state2),
    daily: (state2) => animalsDaily(state2)
  };

  // src/engine/systems.js
  var weatherSystem = {
    id: "weather",
    label: "Weather",
    order: 10,
    version: 1,
    legacy: true,
    // state.weather was in saves before the engine
    owns: ["weather"],
    // One roll per game day from the shared game rng; nothing changes inside a day.
    // Then rare weather (ice storm, heat wave, smoke) from its own stream
    // (src/engine/rareweather.js). Skipping days must still roll each day in order,
    // so the result is exact.
    catchUp: "exact",
    init: (state2) => initWeather(state2),
    daily: (state2, day) => {
      const old = state2.weather;
      rollWeather(state2, day);
      rollSpell(state2, day, old);
    }
  };
  var legacySystem = {
    id: "legacy",
    label: "Rules not yet moved into systems",
    order: 1e3,
    version: 1,
    legacy: true,
    // Death checks, wounds and illness thresholds happen inside a day.
    catchUp: "event",
    step: (state2, dtHours, ctx) => tickStep(state2, dtHours, ctx.mode),
    daily: (state2, day) => dailyRollover(state2, day)
  };
  var GAME_SYSTEMS = [weatherSystem, decaySystem, legacySystem, homeSystem, gardenSystem, dogSystem, animalsSystem, pacerSystem];
  var devChecks = false;
  var cached = null;
  function gameSystems() {
    return (cached || (cached = createGameSystems({ dev: devChecks }))).systems;
  }
  function gameClock() {
    return (cached || (cached = createGameSystems({ dev: devChecks }))).clock;
  }
  function createGameSystems({ dev = false, events = null } = {}) {
    const systems = createSystems(GAME_SYSTEMS, { dev });
    const clock = createClock({ systems, events });
    return { systems, clock };
  }

  // src/data/roomloot.js
  var ANY_CHANCE = 0.08;
  var ROOM_LOOT = [
    {
      type: "kitchen",
      match: /kitchen|dining|pantry/i,
      items: [
        "canned_food",
        "dry_food",
        "snacks",
        "peanut_butter",
        "water_bottle",
        "canned_fruit",
        "instant_noodles",
        "oatmeal",
        "chips",
        "soda",
        "can_opener",
        "cooking_pot",
        "knife",
        "matches",
        "lighter",
        "candles",
        "book_cooking",
        "old_toaster",
        "dog_food"
      ]
    },
    {
      type: "bathroom",
      match: /bath/i,
      items: ["pain_pills", "first_aid", "antibiotics", "bandages", "ibuprofen", "toilet_paper", "soap", "toothpaste"]
    },
    {
      type: "closet",
      match: /closet/i,
      items: [
        "winter_hat",
        "gloves",
        "rain_jacket",
        "blanket",
        "wool_socks",
        "backpack",
        "fleece_jacket",
        "windbreaker",
        "wool_sweater",
        "toilet_paper"
      ]
    },
    {
      type: "bedroom",
      match: /bedroom/i,
      items: [
        "winter_hat",
        "gloves",
        "wool_socks",
        "blanket",
        "thermal_underwear",
        "wool_sweater",
        "cotton_hoodie",
        "fleece_jacket",
        "windbreaker",
        "rain_jacket",
        "phone",
        "comfort",
        "book_survival",
        "backpack",
        "batteries",
        "pain_pills",
        "snacks"
      ]
    },
    {
      type: "garage",
      match: /garage|utility|storage|laundry|mud|hobby|craft|shed/i,
      items: [
        "toolkit",
        "scrap_wood",
        "hardware_parts",
        "wiring",
        "pipe_fittings",
        "duct_tape",
        "extension_cord",
        "garden_hose",
        "broken_bike",
        "gas_can",
        "generator",
        "battery_module",
        "metal_bin",
        "rain_barrel",
        "firewood",
        "fishing_rod",
        "fishing_line",
        "rifle",
        "rifle_rounds",
        "bow",
        "arrows",
        "batteries",
        "soap",
        "dog_food"
      ]
    },
    {
      type: "office",
      match: /office|study|library/i,
      items: [
        "book_first_aid",
        "book_repair",
        "book_cooking",
        "book_survival",
        "desk_lamp",
        "batteries",
        "phone",
        "radio",
        "broken_radio",
        "extension_cord",
        "comfort"
      ]
    },
    {
      type: "living",
      match: /living|family|den|sitting|bonus|game/i,
      items: [
        "comfort",
        "candles",
        "matches",
        "book_survival",
        "book_repair",
        "radio",
        "broken_radio",
        "desk_lamp",
        "batteries",
        "blanket",
        "phone",
        "wooden_chair",
        "snacks",
        "chips",
        "soda",
        "firewood",
        "lighter"
      ]
    }
  ];
  function roomLootOf(name) {
    if (!name) return null;
    return ROOM_LOOT.find((r) => r.match.test(name)) || null;
  }

  // src/engine/loot.js
  function placeState(state2, place2) {
    let ps = state2.places[place2.id];
    if (!ps) {
      const r = mulberry32(hashString(`${state2.seed}:${place2.id}:init`));
      const cat = CATEGORIES[place2.cat];
      const big = BIG_BRANDS.some((b) => (place2.name || "").includes(b));
      const empty = r() < 0.2;
      ps = state2.places[place2.id] = {
        zonesDone: 0,
        zones: cat.zones + (big ? 2 : 0),
        stock: Math.min(0.95, cat.stock * (big ? 1.25 : 1) * (empty ? 0.15 : 1)),
        emptyHint: empty,
        unlocked: !cat.locked,
        counterOpen: !cat.lockedZone,
        leftovers: {},
        visited: false
      };
    }
    return ps;
  }
  var SOAKS = /* @__PURE__ */ new Set(["book_first_aid", "book_repair", "book_cooking", "book_survival", "matches", "toilet_paper", "comfort", "paper_map"]);
  function rollZone(state2, key, catId, stock, zone, extraRolls = 0, room = void 0) {
    const r = mulberry32(hashString(`${state2.seed}:${key}:zone${zone}`));
    const cat = CATEGORIES[catId];
    const n = 2 + Math.floor(r() * 4) + extraRolls;
    const fridgesGone = cat.loot.some((e) => e.fridge) && decayActive(state2, "store_fridges", key);
    const leaking = decayActive(state2, "roof_leaks", key);
    const found = {};
    const type = roomLootOf(room);
    const roomLoot = type ? cat.loot.filter((e) => type.items.includes(e.id)) : null;
    for (let i = 0; i < n; i++) {
      if (r() >= stock) continue;
      const e = weightedPick(r, roomLoot && roomLoot.length && r() >= ANY_CHANCE ? roomLoot : cat.loot);
      if (e.fridge && fridgesGone) continue;
      if (leaking && SOAKS.has(e.id)) continue;
      found[e.id] = (found[e.id] || 0) + 1;
    }
    return found;
  }

  // src/engine/tick.js
  var clamp2 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function clothingRating(state2) {
    return clothingWarmth(state2.player);
  }
  function environment(state2, mode, t = state2.time) {
    const air = airTemp(state2, t);
    const night = isNight(t);
    if (mode === "walk" || state2.location.kind === "wild" || state2.location.kind === "street") {
      return { outside: true, temp: air, wind: state2.weather.wind, precip: !!weatherInfo(state2).wetAfter, dark: night, air };
    }
    if (state2.location.kind === "home") {
      return { outside: false, temp: state2.home.indoorTemp, wind: 0, precip: false, dark: night && !built(state2, "led_lights"), air, home: true };
    }
    let dark = night;
    if (state2.location.kind === "place") {
      const p = getPlace(state2.location.id);
      if (p && CATEGORIES[p.cat]?.dark) dark = true;
    }
    const key = state2.location.kind === "place" || state2.location.kind === "house" ? state2.location.id : null;
    const leak = !!(key && weatherInfo(state2).wetAfter && decayActive(state2, "roof_leaks", key, t));
    return { outside: false, temp: air + (leak ? 1 : 5), wind: 0, precip: false, dark, air, leak };
  }
  function feltTemp(state2, mode, env = environment(state2, mode)) {
    const sleepHome = mode === "sleep" && env.home ? sleepTemp(state2) : null;
    let felt = (sleepHome ? sleepHome.temp : env.temp) + CLOTHES_SHARE * clothingRating(state2);
    if (env.outside) felt -= env.wind / 10 * 7 * (1 - windBlock(state2.player));
    if (env.outside && (state2.player.wetness || 0) >= 50) felt -= WET_OUTSIDE;
    felt += ACTIVITY_HEAT[mode] || 0;
    if (mode === "sleep") {
      if (sleepHome) felt += sleepHome.bed;
      felt += Math.max(0, ...Object.keys(ITEMS).filter((id) => ITEMS[id].sleepWarm && has(state2, id)).map((id) => ITEMS[id].sleepWarm));
      const d = state2.dog;
      if (d.stage === "joined" && d.bond >= 80) felt += 5;
    }
    return felt;
  }
  var CLOTHES_SHARE = 0.8;
  var LEAK_WET = 0.25;
  var WET_OUTSIDE = 8;
  var ACTIVITY_HEAT = { walk: 8, work: 6, heavy: 8 };
  var WARMTH_CURVE = [[5, -28], [15, -22], [28, -12], [40, -6], [50, -2.5], [60, 2], [72, 10]];
  function warmthRate(felt) {
    const c = WARMTH_CURVE;
    if (felt <= c[0][0]) return c[0][1];
    if (felt >= c[c.length - 1][0]) return c[c.length - 1][1];
    for (let i = 1; i < c.length; i++) {
      if (felt <= c[i][0]) {
        const [x0, y0] = c[i - 1];
        const [x1, y1] = c[i];
        return y0 + (felt - x0) / (x1 - x0) * (y1 - y0);
      }
    }
    return 0;
  }
  function damage(state2, amount, cause) {
    if (amount <= 0) return;
    state2.player.health -= amount;
    state2._damage = state2._damage || {};
    state2._damage[cause] = (state2._damage[cause] || 0) + amount;
  }
  function advanceTime(state2, minutes, mode = "rest", opts = {}) {
    if (!(minutes > 0)) return false;
    if (mode === "walk" || mode !== "sleep" && !opts.stopAtDanger) {
      gameClock().advance(state2, minutes, mode);
      return false;
    }
    const p = state2.player;
    state2._sleepFrom = { food: p.food, water: p.water, warmth: p.warmth, health: p.health, energy: p.energy, mode };
    if (opts.restPerHour) state2._restPerHour = opts.restPerHour;
    const t0 = state2.time;
    try {
      gameClock().advance(state2, minutes, mode);
    } finally {
      delete state2._sleepFrom;
      delete state2._restPerHour;
    }
    return !state2.dead && (gameClock().lastStopped || state2.time - t0 < minutes - 0.01);
  }
  var WAKE_AT = { water: 15, food: 10, warmth: 30, health: 30 };
  var STOP_AT = { water: 15, food: 10, warmth: 25, health: 30, energy: 10 };
  var STOP_TEXT = {
    water: "You stop. Your mouth is dry and your head pounds. You need water.",
    food: "You stop, weak with hunger. You need to eat.",
    warmth: "You stop. You are shaking with cold and your hands do not work. Get warm now.",
    health: "You stop. You feel worse; this is not the time to go on.",
    energy: "You stop. You are too tired to go on; you need to rest."
  };
  var WAKE_TEXT = {
    water: "You wake with a dry mouth and a pounding head. You need water now.",
    food: "You wake, weak and shaking with hunger. You need to eat.",
    warmth: "You wake up shivering hard. You are too cold to sleep.",
    health: "You wake in pain. Something is wrong; you feel worse."
  };
  function checkWake(state2) {
    const from = state2._sleepFrom;
    if (!from || state2.dead) return;
    const p = state2.player;
    const asleep = from.mode === "sleep";
    const lines2 = asleep ? WAKE_AT : STOP_AT;
    for (const k of Object.keys(lines2)) {
      if (from[k] >= lines2[k] && p[k] < lines2[k]) {
        log(state2, (asleep ? WAKE_TEXT : STOP_TEXT)[k], "danger");
        state2._stop = true;
        delete state2._sleepFrom;
        return;
      }
    }
  }
  function tickStep(state2, dt, mode) {
    const p = state2.player;
    const env = environment(state2, mode);
    const sleeping = mode === "sleep";
    const working = mode === "walk" || mode === "work" || mode === "heavy";
    const wx = weatherInfo(state2);
    normalizeWorn(p);
    const wasWet = p.wetness >= WET_LIMIT;
    if ((env.outside || env.leak) && wx.wetAfter) p.wetness = clamp2(p.wetness + wetGainPerHour(p, state2.weather.type, wx.wetAfter) * dt * (env.outside ? 1 : LEAK_WET), 0, 100);
    else if (!env.outside) p.wetness = clamp2(p.wetness - dryPerHour(env.temp, env.home && state2.home.fireHours > 0) * dt, 0, 100);
    p.wet = p.wetness >= WET_LIMIT;
    if (p.wet && !wasWet) log(state2, "Your clothes are wet through. Cotton and down keep little heat when wet; wool and fleece keep most.", "warn");
    if (!p.wet && wasWet) log(state2, "Your clothes are dry again.");
    const felt = feltTemp(state2, mode, env);
    let wr = warmthRate(felt);
    if (p.warmFedH > 0) {
      if (wr < 0) wr *= 0.5;
      p.warmFedH = Math.max(0, p.warmFedH - dt);
    }
    p.warmth = clamp2(p.warmth + wr * dt, 0, 100);
    ageFood(state2, dt, (where) => where === "storage" ? state2.home.indoorTemp : env.temp);
    const cold = p.warmth < 50;
    const pace = working ? WORK_FACTOR : sleeping ? SLEEP_FACTOR : 1;
    let foodLoss = FOOD_LOSS_PER_HOUR * pace * (cold ? 1.3 : 1) * foodLossFactor(state2);
    let waterLoss = WATER_LOSS_PER_HOUR * pace * (p.illness.stomachH > 0 ? 2 : 1);
    if (felt > 90 && working) waterLoss *= 2;
    if (state2.weather.type === "heat_wave" && env.outside && !env.dark) waterLoss *= 1.5;
    p.food = clamp2(p.food - foodLoss * dt, 0, 100);
    p.water = clamp2(p.water - waterLoss * dt, 0, 100);
    if (sleeping) {
      let gain = felt >= 55 ? 10 : 6;
      if (p.morale < 50) gain *= 0.75;
      if (p.health < 50) gain *= 0.75;
      if (p.food < 25) gain *= 0.75;
      gain *= sleepGainFactor(state2);
      p.energy = clamp2(p.energy + gain * dt, 0, p.energyMax);
    } else if (mode === "rest" && state2._restPerHour) {
      p.energy = clamp2(p.energy + state2._restPerHour * p.energyMax * dt, 0, p.energyMax);
    } else {
      let loss = ENERGY_LOSS[mode] || ENERGY_LOSS.rest;
      if (cold) loss *= 1.5;
      loss *= energyUseFactor(state2, mode);
      p.energy = clamp2(p.energy - loss * dt, 0, p.energyMax);
    }
    if (p.food <= 0) damage(state2, STARVING_DAMAGE * dt, "starvation");
    if (p.water <= 0) damage(state2, DEHYDRATED_DAMAGE * dt, "dehydration");
    if (p.warmth <= 0) damage(state2, 5 * dt, "hypothermia");
    if (state2.weather.type === "smoke" && env.outside && !has(state2, "n95")) damage(state2, SMOKE_DAMAGE_PER_HOUR * dt, "smoke");
    for (const inj of p.injuries) {
      if (inj.type === "deep_cut" && !inj.bandaged) damage(state2, Math.min(2 * dt, Math.max(0, p.health - BLEED_FLOOR)), "bleeding");
      inj.ageH += dt;
      let slow = p.food < 25 || p.water < 25 ? 0.5 : 1;
      if (sleeping && state2.location.kind === "home" && built(state2, "sick_room")) slow *= 1.5;
      inj.healH -= dt * slow;
      if (!inj.infectRolled && inj.ageH >= 6 && inj.infectRisk) {
        inj.infectRolled = true;
        const risk = inj.bandaged ? (INJURY_DATA[inj.type]?.bandagedRisk || 0) * infectRiskFactor(state2) : inj.infectRisk;
        if (risk > 0 && chance(state2, risk)) startInfection(state2, inj.type);
      }
    }
    const healed = p.injuries.filter((i) => i.healH <= 0);
    for (const i of healed) log(state2, `Your ${injuryName(i).toLowerCase()} has healed.`, "good");
    p.injuries = p.injuries.filter((i) => i.healH > 0);
    const inf = p.illness.infection;
    if (inf) {
      inf.ageH += dt;
      if (inf.ageH >= 48 && !CUTS.has(inf.from) && inf.abxH == null) damage(state2, 1 * dt, "infection");
      if (inf.abxH != null) {
        inf.abxH += dt;
        if (inf.abxH >= 72) {
          p.illness.infection = null;
          log(state2, "The fever is gone. The antibiotics worked.", "good");
        }
      }
    }
    if (p.illness.stomachH > 0) {
      p.illness.stomachH = Math.max(0, p.illness.stomachH - dt);
      if (p.illness.stomachH === 0) log(state2, "Your stomach is better now.", "good");
    }
    if (p.painH > 0) p.painH = Math.max(0, p.painH - dt);
    const treated = !p.illness.infection || p.illness.infection.abxH != null;
    const ok = p.food >= 25 && p.water >= 25 && p.warmth >= 25 && treated && p.illness.stomachH <= 0;
    const sickRoom = sleeping && state2.location.kind === "home" && built(state2, "sick_room");
    if (ok) p.health += (sleeping ? sickRoom ? 1.5 : 1 : 0.25) * dt;
    p.health = Math.min(100, p.health);
    if (p.weak && p.food > 50 && p.water > 50) p.weakGoodHours += dt;
    if (env.dark && !sleeping && hasLight(state2) && (mode === "walk" || state2.location.kind !== "home")) {
      p.lightHours = Math.max(0, p.lightHours - dt);
      if (p.lightHours === 0) log(state2, "The flashlight goes dark. The batteries are empty.", "warn");
    }
    checkWake(state2);
    if (p.health <= 0) {
      p.health = 0;
      const causes = Object.entries(state2._damage || {}).sort((a, b) => b[1] - a[1]);
      die(state2, causes.length ? causes[0][0] : "unknown");
    }
    state2._damage = {};
  }
  function dailyRollover(state2, day) {
    const p = state2.player;
    seasonDaily(state2, day);
    log(state2, `A new day. Weather: ${weatherInfo(state2).label}, high ${Math.round(state2.weather.high)}\xB0F, low ${Math.round(state2.weather.low)}\xB0F.`, "day");
    if (state2.weather.type === "snow") log(state2, `Snow: ${state2.weather.snowInches} inches. Walking is slow today.`, "warn");
    if (state2.weather.type === "windstorm") log(state2, `Windstorm. Wind ${state2.weather.wind} mph. Stay inside if you can.`, "warn");
    const spell = state2.weather.spell;
    if (spell?.first) log(state2, spellStartText(spell.id), "warn");
    else if (spell) log(state2, `${weatherInfo(state2).label} again today.`, "warn");
    p.morale -= 2;
    if (p.food < 50) p.morale -= 5;
    if (state2.location.kind === "home" && state2.home.indoorTemp < 50) p.morale -= 5;
    if (built(state2, "led_lights")) p.morale += 3;
    if (built(state2, "sealed_store") && foodItemsStored(state2) >= 10) p.morale += 2;
    if (state2.dog.stage === "joined") p.morale += 8;
    p.morale = clamp2(p.morale, 0, 100);
    if (p.weak) {
      if (p.weakGoodHours >= 12) {
        const before = p.energyMax;
        p.energyMax = Math.min(100, p.energyMax + 2);
        if (Math.floor(p.energyMax / 10) > Math.floor(before / 10) && p.energyMax < 100) log(state2, `Your body is stronger: you can do more before you tire (${p.energyMax} of 100).`, "good");
      }
      p.weakGoodHours = 0;
      if (p.energyMax >= 100) {
        p.weak = false;
        log(state2, "You are strong again. The weakness from the coma is gone.", "good");
      }
    }
    for (const inj of p.injuries) {
      if (!inj.bandaged && inj.infectRisk && chance(state2, inj.infectRisk)) startInfection(state2, inj.type);
    }
  }
  var INJURY_NAMES = {
    small_cut: "Small cut",
    deep_cut: "Deep cut",
    sprain: "Sprain",
    bite: "Animal bite"
  };
  var INJURY_DATA = {
    small_cut: { hp: 2, healH: 36, infectRisk: 0.2 },
    deep_cut: { hp: 12, healH: 168, infectRisk: 0.2 },
    sprain: { hp: 4, healH: 120, infectRisk: 0 },
    // Research (year sim): bites 25% if left open 6 h, 10% even when bandaged in time.
    bite: { hp: 10, healH: 168, infectRisk: 0.25, bandagedRisk: 0.1 }
  };
  var SEVERITY = [
    { id: "minor", w: 0.6, hp: 0.5, heal: 0.5, slow: 0.9 },
    { id: "moderate", w: 0.3, hp: 1, heal: 1, slow: 0.75 },
    { id: "serious", w: 0.1, hp: 1.8, heal: 1.6, slow: 0.6 }
  ];
  var SPRAIN_PART = { ankle: "Sprained ankle", wrist: "Sprained wrist" };
  function injuryName(inj) {
    const base2 = inj.type === "sprain" ? SPRAIN_PART[inj.part] || "Sprain" : INJURY_NAMES[inj.type] || inj.type;
    return inj.severity && inj.severity !== "moderate" ? `${base2} (${inj.severity})` : base2;
  }
  function injuryFactor(state2, limb) {
    let f = 1;
    for (const i of state2.player.injuries) {
      if (i.type !== "sprain") continue;
      const part = i.part || (limb === "leg" ? "ankle" : "wrist");
      if (limb === "leg" !== (part === "ankle")) continue;
      f = Math.min(f, SEVERITY.find((s) => s.id === i.severity)?.slow ?? 0.7);
    }
    return f;
  }
  function addInjury(state2, type, opts = {}) {
    const d = INJURY_DATA[type];
    const r = stream(state2, "injury");
    if (!opts.always && r() >= INJURY_RATE) {
      log(state2, type === "bite" ? "Teeth snap at you, but you pull free unhurt." : "A close call. You are not hurt.");
      return null;
    }
    let sev = opts.severity ? SEVERITY.find((s) => s.id === opts.severity) : null;
    if (!sev) {
      const x = r();
      let acc = 0;
      sev = SEVERITY.find((s) => (acc += s.w) > x) || SEVERITY[0];
    }
    const part = type === "sprain" ? opts.part || (r() < 0.5 ? "ankle" : "wrist") : void 0;
    const inj = { type, severity: sev.id, bandaged: false, ageH: 0, healH: d.healH * sev.heal, infectRisk: d.infectRisk * infectRiskFactor(state2), infectRolled: false };
    if (part) inj.part = part;
    state2.player.injuries.push(inj);
    const full = d.hp * sev.hp;
    const hp = CUTS.has(type) ? Math.min(full, Math.max(0, state2.player.health - 1)) : full;
    damage(state2, hp, type === "bite" ? "an animal attack" : "an injury");
    log(state2, `Injury: ${injuryName(inj)} (Health \u2212${Math.round(hp)}).` + (type === "deep_cut" ? " It bleeds. Bandage it fast." : ""), "danger");
    if (state2.player.health <= 0) die(state2, type === "bite" ? "an animal attack" : "an injury");
    return inj;
  }
  var CUTS = /* @__PURE__ */ new Set(["small_cut", "deep_cut"]);
  var BLEED_FLOOR = 10;
  function startInfection(state2, from = null) {
    if (state2.player.illness.infection) return;
    state2.player.illness.infection = { ageH: 0, abxH: null, from };
    log(state2, "A wound is red, hot and swollen. It is infected. You need antibiotics.", "danger");
  }
  function startStomachBug(state2) {
    if (state2.player.illness.stomachH > 0) return;
    state2.player.illness.stomachH = 48;
    state2.player.energy = Math.max(0, state2.player.energy - 20);
    log(state2, "Stomach cramps. The water was bad. You have a stomach bug.", "danger");
  }
  var SMOKE_DAMAGE_PER_HOUR = 1.5;
  var CAUSE_TEXT = {
    starvation: "starvation",
    dehydration: "dehydration (no water)",
    hypothermia: "the cold",
    bleeding: "blood loss",
    smoke: "wildfire smoke",
    infection: "an infected wound",
    "an injury": "an injury",
    "an animal attack": "an animal attack",
    unknown: "unknown causes"
  };
  function die(state2, cause) {
    if (state2.dead) return;
    const p = state2.player;
    p.health = Math.max(0, p.health);
    if (cause === "an injury" || cause === "an animal attack") {
      if (p.water <= 0) cause = "dehydration";
      else if (p.food <= 0) cause = "starvation";
      else if (p.warmth <= 0) cause = "hypothermia";
    }
    state2.dead = {
      cause: CAUSE_TEXT[cause] || cause,
      time: state2.time,
      days: dayIndex(state2.time) + 1
    };
    log(state2, `You died of ${state2.dead.cause}.`, "danger");
  }

  // src/engine/base.js
  var WORK_BLOCK_H = 2;
  var MIN_WORK_ENERGY = 15;
  function base(state2) {
    const h2 = state2.home;
    if (!h2.projects) h2.projects = {};
    if (!h2.work) h2.work = {};
    return h2;
  }
  function built(state2, id) {
    return !!(state2.home.projects && state2.home.projects[id]);
  }
  function haveQty(state2, id) {
    return (state2.home.storage[id] || 0) + (state2.carried[id] || 0);
  }
  function projectStatus(state2, proj) {
    const h2 = base(state2);
    const started = h2.work[proj.id] != null;
    const doneH = h2.work[proj.id] || 0;
    const parts = Object.entries(proj.needs).map(([id, need2]) => ({ id, need: need2, have: haveQty(state2, id) }));
    const tools = (proj.tools || []).map((id) => ({ id, have: haveQty(state2, id) > 0 }));
    const missingReq = (proj.requires || []).filter((r) => !built(state2, r));
    const partsOk = started || parts.every((x) => x.have >= x.need);
    const toolsOk = tools.every((t) => t.have);
    let blocked = null;
    if (built(state2, proj.id)) blocked = "Built";
    else if (missingReq.length) blocked = `Build first: ${missingReq.map((r) => PROJECT_BY_ID[r].name).join(", ")}`;
    else if (!partsOk) blocked = "Missing parts";
    else if (!toolsOk) blocked = `Needs ${tools.filter((t) => !t.have).map((t) => itemName(t.id).toLowerCase()).join(", ")}`;
    else if (state2.location.kind !== "home") blocked = "Go home to work on it";
    else if (state2.player.energy < MIN_WORK_ENERGY) blocked = `Too tired (Energy ${MIN_WORK_ENERGY}+)`;
    return {
      built: built(state2, proj.id),
      started,
      doneH,
      leftH: Math.max(0, proj.hours - doneH),
      parts,
      tools,
      missingReq,
      blocked,
      canWork: !blocked
    };
  }
  function takeParts(state2, needs) {
    for (const [id, need2] of Object.entries(needs)) {
      let left = need2;
      for (const bag of [state2.home.storage, state2.carried]) {
        const take = Math.min(left, bag[id] || 0);
        if (take > 0) addItem(bag, id, -take);
        left -= take;
      }
    }
  }
  function workOnProject(state2, id) {
    const proj = PROJECT_BY_ID[id];
    if (!proj) return;
    const h2 = base(state2);
    const st = projectStatus(state2, proj);
    if (!st.canWork) {
      log(state2, `You cannot work on "${proj.name}": ${st.blocked}.`, "warn");
      return;
    }
    if (!st.started) {
      takeParts(state2, proj.needs);
      h2.work[id] = 0;
      log(state2, `You start a project: ${proj.name}. You lay out the parts.`);
    }
    let hours = Math.min(WORK_BLOCK_H, st.leftH);
    const t0 = state2.time;
    const stopped = advanceTime(state2, Math.round(hours * 60), "heavy", { stopAtDanger: true });
    if (state2.dead) return;
    if (stopped) hours = Math.max(0, (state2.time - t0) / 60);
    h2.work[id] += hours;
    if (h2.work[id] >= proj.hours - 1e-9) {
      delete h2.work[id];
      h2.projects[id] = true;
      finishProject(state2, proj);
    } else {
      log(state2, `You work on ${proj.name.toLowerCase()} for ${formatDuration(hours * 60)}. ${formatDuration((proj.hours - h2.work[id]) * 60)} of work left.`);
    }
  }
  function finishProject(state2, proj) {
    const h2 = state2.home;
    const p = state2.player;
    if (proj.id === "second_battery") h2.batteryMax = 27;
    let morale = 5;
    if (proj.id === "sealed_store") morale += 5;
    p.morale = Math.min(100, p.morale + morale);
    log(state2, `Project done: ${proj.name}. ${proj.effect}`, "good");
  }
  var fireHoursPerBundle = (state2) => built(state2, "wood_stove") ? 4 : 2;
  var fireHeat = (state2) => built(state2, "wood_stove") ? 30 : 20;
  var heatLossFactor = (state2) => built(state2, "insulate_living") ? 0.5 : 1;
  var painPillHours = (state2) => built(state2, "med_cabinet") ? 9 : 6;
  var AUTO_FILTER_GAL_PER_DAY = 12;
  var SAFE_TANK_GAL = 40;
  function autoFilterToday(state2) {
    const h2 = state2.home;
    if (!built(state2, "rain_barrels") || !built(state2, "filter_station")) return 0;
    return Math.max(0, Math.min(AUTO_FILTER_GAL_PER_DAY, h2.rawGal, SAFE_TANK_GAL - h2.safeGal));
  }
  function runAutoFilter(state2) {
    const g = autoFilterToday(state2);
    if (g <= 0) return 0;
    state2.home.rawGal -= g;
    state2.home.safeGal += g;
    return g;
  }
  function foodItemsStored(state2) {
    return Object.entries(state2.home.storage).filter(([id]) => ITEMS[id] && ITEMS[id].kind === "food").reduce((n, [, q]) => n + q, 0);
  }

  // src/engine/legacy.js
  var MAX_SLOTS = 3;
  var LEGACY = {
    long_haul: {
      name: "Long haul",
      deed: "Live 30 days in one run.",
      bonus: "Start with 3 more cans of food.",
      earned: (r) => r.best.days >= 30,
      progress: (r) => `${Math.min(30, r.best.days)} / 30 days`
    },
    road_legs: {
      name: "Road legs",
      deed: "Walk 100 miles over all runs.",
      bonus: "Walking uses 5% less energy.",
      earned: (r) => r.totals.miles >= 100,
      progress: (r) => `${Math.floor(Math.min(100, r.totals.miles))} / 100 mi`
    },
    sharp_eyes: {
      name: "Sharp eyes",
      deed: "Search 50 places over all runs.",
      bonus: "Searching takes 5% less time.",
      earned: (r) => r.totals.places >= 50,
      progress: (r) => `${Math.min(50, r.totals.places)} / 50 places`
    },
    handy: {
      name: "Handy",
      deed: "Build 5 home projects in one run.",
      bonus: "Start with a box of nails and screws and a pipe fittings set.",
      earned: (r) => r.best.built >= 5,
      progress: (r) => `${Math.min(5, r.best.built)} / 5 projects`
    },
    old_friend: {
      name: "Old friend",
      deed: "Have a dog join you.",
      bonus: "The dog trusts you a little sooner (+10 bond).",
      earned: (r) => r.dogJoined,
      progress: (r) => r.dogJoined ? "done" : "not yet"
    }
  };
  function applyLegacy(state2, ids) {
    state2.player.legacy = Object.keys(LEGACY).filter((k) => (ids || []).includes(k)).slice(0, MAX_SLOTS);
    const st = state2.home.storage;
    const add = (id, n) => {
      st[id] = (st[id] || 0) + n;
    };
    if (hasLegacy(state2, "long_haul")) add("canned_food", 3);
    if (hasLegacy(state2, "handy")) {
      add("hardware_parts", 1);
      add("pipe_fittings", 1);
    }
  }
  function hasLegacy(state2, id) {
    return !!(state2.player && Array.isArray(state2.player.legacy) && state2.player.legacy.includes(id));
  }

  // src/engine/background.js
  var JOBS = {
    nurse: {
      name: "Nurse",
      text: "Twelve years on a hospital ward.",
      skills: { first_aid: 2 },
      item: ["bandages", 2],
      weakness: "Bad back from lifting patients: hard work uses 15% more energy."
    },
    tow_driver: {
      name: "Tow-truck driver",
      text: "You pulled cars out of ditches on Highway 26.",
      skills: { tinkering: 2 },
      item: ["pry_bar", 1],
      weakness: "Years in a truck cab: walking uses 15% more energy."
    },
    fishing_guide: {
      name: "Fishing guide",
      text: "You took clients out on the Willamette and the Sandy.",
      skills: { survival: 2 },
      item: ["water_filter", 1],
      weakness: "Not at home in town: searching takes 10% longer."
    },
    line_cook: {
      name: "Line cook",
      text: "Ten years on the grill in a busy Portland kitchen.",
      skills: { cooking: 2 },
      item: ["knife", 1],
      weakness: "Big appetite: you get hungry 10% faster."
    },
    roofer: {
      name: "Roofer",
      text: "You put roofs on houses all over Washington County.",
      skills: { tinkering: 1, scavenging: 1 },
      item: ["tarp", 1],
      weakness: "Bad knees from ladders: you walk 10% slower."
    }
  };
  var FREE_POINTS = 1;
  var TRAITS = {
    fast_learner: { name: "Fast learner", cost: 2, text: "+30% skill xp.", not: ["slow_learner"] },
    dog_person: { name: "Dog person", cost: 1, text: "A dog finds you on day 2 and trusts you sooner." },
    slow_learner: { name: "Slow learner", cost: -2, text: "\u221230% skill xp.", not: ["fast_learner"] },
    light_sleeper: { name: "Light sleeper", cost: -1, text: "Sleep gives 15% less energy." },
    asthmatic: { name: "Asthmatic", cost: -2, text: "Walking and hard work use 20% more energy." }
  };
  function jobOf(state2) {
    return state2.player && JOBS[state2.player.job] ? state2.player.job : null;
  }
  function hasTrait(state2, id) {
    return !!(state2.player && Array.isArray(state2.player.traits) && state2.player.traits.includes(id));
  }
  function pointsLeft(traits) {
    return FREE_POINTS - traits.reduce((n, t) => n + (TRAITS[t] ? TRAITS[t].cost : 0), 0);
  }
  function validTraits(traits) {
    const out2 = [];
    for (const t of traits || []) {
      if (!TRAITS[t] || out2.includes(t)) continue;
      if ((TRAITS[t].not || []).some((x) => out2.includes(x))) continue;
      out2.push(t);
    }
    return pointsLeft(out2) >= 0 ? out2 : [];
  }
  function applyBackground(state2, job, traits) {
    const p = state2.player;
    p.job = JOBS[job] ? job : null;
    p.traits = validTraits(traits);
    if (p.job) {
      const J = JOBS[p.job];
      if (!state2.skills) state2.skills = { xp: {}, books: [] };
      for (const [k, lvl] of Object.entries(J.skills)) state2.skills.xp[k] = Math.max(state2.skills.xp[k] || 0, LEVEL_XP[lvl]);
      const [id, n] = J.item;
      state2.home.storage[id] = (state2.home.storage[id] || 0) + n;
    }
    if (p.traits.includes("dog_person")) state2.dog.arriveDay = 1;
  }
  function xpFactor(state2) {
    return hasTrait(state2, "fast_learner") ? 1.3 : hasTrait(state2, "slow_learner") ? 0.7 : 1;
  }
  function walkSpeedFactor(state2) {
    return jobOf(state2) === "roofer" ? 0.9 : 1;
  }
  function searchJobFactor(state2) {
    return (jobOf(state2) === "fishing_guide" ? 1.1 : 1) * (hasLegacy(state2, "sharp_eyes") ? 0.95 : 1);
  }
  function foodLossFactor(state2) {
    return jobOf(state2) === "line_cook" ? 1.1 : 1;
  }
  function sleepGainFactor(state2) {
    return hasTrait(state2, "light_sleeper") ? 0.85 : 1;
  }
  function energyUseFactor(state2, mode) {
    let f = 1;
    if (mode === "walk" && jobOf(state2) === "tow_driver") f *= 1.15;
    if (mode === "heavy" && jobOf(state2) === "nurse") f *= 1.15;
    if (mode === "walk" && hasLegacy(state2, "road_legs")) f *= 0.95;
    if ((mode === "walk" || mode === "work" || mode === "heavy") && hasTrait(state2, "asthmatic")) f *= 1.2;
    return f;
  }
  function dogBondBonus(state2) {
    return (hasTrait(state2, "dog_person") ? 20 : 0) + (hasLegacy(state2, "old_friend") ? 10 : 0);
  }

  // src/engine/activity.js
  var activity = createActivity({ limit: 100 });

  // src/engine/state.js
  var SAVE_VERSION = 2;
  var START_MINUTE = 9 * 60 + 5;
  var HOME = { lat: HOME_LAT, lon: HOME_LON };
  var MAP_RADIUS_MILES = 15;
  var homeOf = (state2) => state2.homePos || HOME;
  function newGame(seed = Math.floor(Math.random() * 2 ** 31), opts = {}) {
    const homePos = opts.home ? { lat: +opts.home.lat, lon: +opts.home.lon } : { ...HOME };
    const r = mulberry32(hashString("setup" + seed));
    const state2 = {
      version: SAVE_VERSION,
      seed,
      rngState: seed,
      time: START_MINUTE,
      player: {
        food: 40,
        water: 35,
        warmth: 60,
        energy: 40,
        health: 70,
        morale: 40,
        energyMax: 60,
        weak: true,
        weakGoodHours: 0,
        wet: false,
        wetMinutes: 0,
        dryMinutes: 0,
        goals: { picked: [], done: {}, changedDay: null, since: {} },
        // Legacy board (engine/goals.js); since[goalId] = { day, miles, places, houses, books } when chosen
        worn: { _v: 2, base: false, mid: false, shell: false, hat: false, gloves: false, boots: false, socks: false, back: false },
        wetness: 0,
        injuries: [],
        illness: { stomachH: 0, infection: null },
        painH: 0,
        lightHours: 10,
        lastComfortDay: -1,
        bodySeenDay: -1,
        lastDogPlayDay: -1
      },
      homePos,
      homeLabel: opts.homeLabel || null,
      pos: { ...homePos },
      location: { kind: "home" },
      carried: {},
      // no backpack at the start: find one (outdoor stores, abandoned packs by the road)
      home: {
        storage: {
          formula: 4,
          saline: 2,
          first_aid: 1,
          antibiotics: 1,
          pain_pills: 1,
          canned_food: 6,
          snacks: 1,
          dry_food: 1,
          flashlight: 1,
          winter_coat: 1,
          firewood: 3,
          snare_wire: 1
          // a coil in the garage (research: common in a suburban garage)
        },
        indoorTemp: 47,
        fireHours: 0,
        heaterOn: false,
        battery: 5.4,
        batteryMax: 13.5,
        tapWorks: true,
        tapStopDay: 9 + Math.floor(r() * 21),
        // day 10 to 30
        tankGal: 40,
        toiletGal: 3,
        rawGal: 0,
        safeGal: 0,
        furniture: 12,
        fridgeOpened: false,
        projects: {},
        // built home base projects (see data/projects.js)
        work: {}
        // hours of work done on started projects
      },
      places: {},
      houses: {},
      houseAreas: {},
      wild: {},
      // hunting and fishing: scared spots, snares, spot pressure (engine/wild.js)
      cars: {},
      streetWalk: { m: 0, eventMiles: 0 },
      // 3D street walking: distance not yet turned into minutes (engine/streetwalk.js) // abandoned cars: { [id]: { lat, lon, searched, siphoned, battery, wire } } (engine/cars.js)
      dog: {
        stage: "none",
        arriveDay: 1 + Math.floor(r() * 4),
        // day 2 to 5
        revisitUsed: false,
        revisitDay: null,
        feedDays: [],
        name: null,
        food: 60,
        water: 80,
        health: 80,
        bond: 30,
        withPlayer: true,
        warned: 0
      },
      weather: null,
      stats: { miles: 0, placesSearched: 0, zonesSearched: 0, housesSearched: 0 },
      flags: {},
      log: [],
      dead: null,
      pendingPrompt: null
    };
    initWeather(state2);
    initNewSystems(state2);
    state2.systemVersions = systemVersions();
    applyBackground(state2, opts.job, opts.traits);
    applyLegacy(state2, opts.legacy);
    if (opts.homeLabel) log(state2, `This run starts in a different house: ${opts.homeLabel}. It is your home now.`, "story");
    log(state2, "You wake up in a hospital bed in your own living room. The feeding pump beeps. Its bag is empty.", "story");
    log(state2, "The house is cold and silent. Nobody comes when you call out.", "story");
    log(state2, "Hint: drink, eat, and get the house warm before the first night.", "hint");
    return state2;
  }
  var dayIndex = (t) => Math.floor(t / 1440);
  var minuteOfDay2 = (t) => (t % 1440 + 1440) % 1440;
  function formatClock(t) {
    const m = Math.floor(minuteOfDay2(t));
    let h2 = Math.floor(m / 60);
    const mm = String(m % 60).padStart(2, "0");
    const ampm = h2 >= 12 ? "PM" : "AM";
    h2 = h2 % 12 || 12;
    return `${h2}:${mm} ${ampm}`;
  }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function calendar(t) {
    const d = new Date(Date.UTC(2026, 10, 24) + dayIndex(t) * 864e5);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth(), date: d.getUTCDate(), weekday: d.getUTCDay() };
  }
  function formatDate(t) {
    const c = calendar(t);
    return `${DAYS[c.weekday]} ${c.date} ${MONTHS[c.month]} ${c.year}`;
  }
  function formatDuration(min) {
    min = Math.round(min);
    const h2 = Math.floor(min / 60);
    const m = min % 60;
    if (h2 && m) return `${h2} h ${m} min`;
    if (h2) return `${h2} h`;
    return `${m} min`;
  }
  function addItem(bag, id, qty = 1) {
    bag[id] = Math.round(((bag[id] || 0) + qty) * 1e3) / 1e3;
    if (bag[id] <= 1e-4) delete bag[id];
  }
  function has(state2, id) {
    return (state2.carried[id] || 0) > 0 || state2.location.kind === "home" && (state2.home.storage[id] || 0) > 0;
  }
  function hasLight(state2) {
    return (state2.carried.flashlight || 0) > 0 && state2.player.lightHours > 0 && !state2.player.lightOff;
  }
  function log(state2, text, kind = "info") {
    const entry = { t: state2.time, text, kind };
    state2.log.push(entry);
    activity.line(state2, entry);
    if (state2.log.length > 300) state2.log.splice(0, state2.log.length - 300);
    journalNote(state2, text, kind);
  }
  function journalNote(state2, text, kind) {
    if (!state2.journal) state2.journal = [];
    const day = dayIndex(state2.time);
    let d = state2.journal[state2.journal.length - 1];
    if (!d || d.day !== day) {
      d = { day, places: [], taken: 0, searched: 0, events: [] };
      state2.journal.push(d);
    }
    const arrive = /^You arrive at (.+)\.$/.exec(text) || /^You reach ([^.]+)\./.exec(text);
    if (arrive) {
      if (!d.places.includes(arrive[1])) d.places.push(arrive[1]);
      return;
    }
    if (/^You walk to a house/.test(text)) {
      if (!d.places.includes("a house")) d.places.push("a house");
      return;
    }
    if (/^You take: /.test(text)) {
      d.taken += 1;
      return;
    }
    if (/^You search the /.test(text)) {
      d.searched = (d.searched || 0) + 1;
      return;
    }
    if ((kind === "danger" || kind === "good" || kind === "warn") && d.events.length < 8 && !d.events.includes(text)) d.events.push(text);
  }

  // src/engine/breakdown.js
  function batteryHours(state2) {
    return Math.max(3, Math.round(10 * (1 - 0.7 * decayShare(state2, "battery_drain"))));
  }
  function medicineFactor(state2) {
    return 1 - 0.3 * decayShare(state2, "old_medicine");
  }
  function gasStartChance(state2) {
    return 1 - 0.7 * decayShare(state2, "stale_gas");
  }
  var GEN_KWH_PER_GAL = 3;

  // src/data/salvage.js
  var SALVAGE = {
    broken_radio: { parts: { wiring: 0.25, hardware_parts: 0.25 }, tools: ["multitool", "toolkit", "knife"], min: 15, what: "wire and screws" },
    old_toaster: { parts: { wiring: 0.25, hardware_parts: 0.25 }, tools: ["multitool", "toolkit"], min: 15, what: "wire and screws" },
    desk_lamp: { parts: { wiring: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "wire" },
    extension_cord: { parts: { wiring: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "wire" },
    wooden_chair: { parts: { scrap_wood: 1, hardware_parts: 0.25 }, tools: ["toolkit", "pry_bar"], min: 30, what: "wood and screws" },
    garden_hose: { parts: { pipe_fittings: 0.5 }, tools: ["multitool", "toolkit", "knife"], min: 10, what: "hose and fittings" },
    broken_bike: { parts: { hardware_parts: 0.5, pipe_fittings: 0.25, wiring: 0.25 }, tools: ["toolkit", "multitool"], min: 30, what: "screws, tube and cable" }
  };

  // src/engine/cars-loot.js
  var TABLE = [
    ["paper_map", 6],
    ["first_aid", 4],
    ["rain_jacket", 4],
    ["snacks", 6],
    ["water_bottle", 4],
    ["flashlight", 3],
    ["batteries", 4],
    ["lighter", 3],
    ["blanket", 2],
    ["pain_pills", 3],
    ["multitool", 1],
    ["toolkit", 0.6],
    ["extension_cord", 1],
    ["gloves", 3],
    ["tarp", 1.5]
  ];
  function rollTable(state2) {
    const total = TABLE.reduce((a, [, w]) => a + w, 0);
    const n = chance(state2, 0.15) ? 0 : randInt(state2, 1, 3);
    const out2 = [];
    for (let i = 0; i < n; i++) {
      let x = randInt(state2, 0, 9999) / 1e4 * total;
      const hit = TABLE.find(([, w]) => (x -= w) < 0) || TABLE[0];
      out2.push(hit[0]);
    }
    return out2;
  }

  // src/engine/cars.js
  var CAR_SEARCH_MIN = 15;
  var SIPHON_MIN = 20;
  var BATTERY_MIN = 25;
  var WIRE_MIN = 20;
  var CAR_BATTERY_KWH = 0.5;
  var MAX_CAR_BATTERIES = 4;
  function carsOf(state2) {
    if (!state2.cars || typeof state2.cars !== "object") state2.cars = {};
    return state2.cars;
  }
  function carHere(state2) {
    const loc = state2.location;
    return loc && loc.kind === "car" ? carsOf(state2)[loc.id] || null : null;
  }
  function goToCar(state2, id, lat, lon) {
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    const cars = carsOf(state2);
    if (!cars[id]) cars[id] = { lat, lon };
    if (!travel(state2, { lat, lon }, "the car")) return false;
    state2.location = { kind: "car", id };
    log(state2, "You reach the abandoned car. Leaves and dust cover the glass.", "travel");
    return true;
  }
  var whole = (state2, id) => (state2.carried[id] || 0) >= 1 || state2.location.kind === "home" && (state2.home.storage[id] || 0) >= 1;
  var hasAny = (state2, ids) => ids.find((t) => whole(state2, t)) || null;
  var SIPHON_TOOLS = ["garden_hose", "pipe_fittings"];
  var WRENCH_TOOLS = ["toolkit", "multitool"];
  function searchCar(state2) {
    const c = carHere(state2);
    if (!c || c.searched) return;
    if (advanceTime(state2, CAR_SEARCH_MIN, "work", { stopAtDanger: true }) || state2.dead) return;
    c.searched = true;
    const found = rollTable(state2);
    for (const id of found) addItem(state2.carried, id, 1);
    practice(state2, "scavenging", 1);
    log(state2, found.length ? `You search the glovebox and the trunk (${CAR_SEARCH_MIN} min): ${found.map((id) => ITEMS[id].name.toLowerCase()).join(", ")}.` : `You search the glovebox and the trunk (${CAR_SEARCH_MIN} min). Nothing useful.`, found.length ? "good" : void 0);
  }
  function siphonGas(state2) {
    const c = carHere(state2);
    if (!c || c.siphoned) return;
    if (!hasAny(state2, SIPHON_TOOLS)) {
      log(state2, "You need a hose to siphon gas.");
      return;
    }
    if (advanceTime(state2, SIPHON_MIN, "work", { stopAtDanger: true }) || state2.dead) return;
    c.siphoned = true;
    const gal = chance(state2, 0.35) ? 0 : randInt(state2, 1, 3);
    if (!gal) {
      log(state2, "You feed the hose into the tank. It is dry.");
      return;
    }
    addItem(state2.carried, "gas_can", gal);
    const stale = decayShare(state2, "stale_gas");
    log(state2, `You siphon ${gal} gal of gas into cans (${SIPHON_MIN} min).${stale > 0.3 ? " It smells sour. Old gas: it may not start an engine." : ""}`, "good");
  }
  function takeCarBattery(state2) {
    const c = carHere(state2);
    if (!c || c.battery) return;
    const tool = hasAny(state2, WRENCH_TOOLS);
    if (!tool) {
      log(state2, "You need a wrench (tool kit or multitool) to take the battery out.");
      return;
    }
    if (advanceTime(state2, BATTERY_MIN, "work", { stopAtDanger: true }) || state2.dead) return;
    c.battery = true;
    addItem(state2.carried, "car_battery", 1);
    practice(state2, "tinkering", 2);
    log(state2, `You open the hood and take out the 12 V battery with your ${ITEMS[tool].name.toLowerCase()} (${BATTERY_MIN} min). It is heavy.`, "good");
  }
  function stripCarWire(state2) {
    const c = carHere(state2);
    if (!c || c.wire) return;
    const tool = hasAny(state2, ["toolkit", "multitool", "knife"]);
    if (!tool) {
      log(state2, "You need a knife or a tool to cut the wire.");
      return;
    }
    if (advanceTime(state2, WIRE_MIN, "work", { stopAtDanger: true }) || state2.dead) return;
    c.wire = true;
    addItem(state2.carried, "wiring", 0.5);
    addItem(state2.carried, "hardware_parts", 0.25);
    practice(state2, "tinkering", 2);
    log(state2, `You pull wire from under the dash and take the mirror and its screws (${WIRE_MIN} min).`, "good");
  }
  function addCarBattery(state2, bag) {
    const h2 = state2.home;
    h2.carBatteries = h2.carBatteries || 0;
    if (!((bag.car_battery || 0) >= 1)) return;
    if (h2.carBatteries >= MAX_CAR_BATTERIES) {
      log(state2, "The bank has no room for more car batteries.");
      return;
    }
    addItem(bag, "car_battery", -1);
    h2.carBatteries += 1;
    h2.batteryMax += CAR_BATTERY_KWH;
    advanceTime(state2, 30, "work");
    log(state2, `You wire the car battery into the home battery bank (+${CAR_BATTERY_KWH} kWh of storage, ${h2.carBatteries} of ${MAX_CAR_BATTERIES}).`, "good");
  }

  // src/engine/actions.js
  var tapRuns = (state2) => state2.home.tapWorks && !decayActive(state2, "water_pressure", "home");
  var COOK_ORDER = () => [...Object.keys(ITEMS).filter((id) => isPerishable(id) && ITEMS[id].kind === "food"), "dry_food", "oatmeal", "canned_food"];
  var COOK_NEEDS_WATER = /* @__PURE__ */ new Set(["dry_food", "oatmeal"]);
  var cookWater = (h2, carried = {}) => h2.safeGal >= 0.125 ? "safeGal" : h2.rawGal >= 0.125 ? "rawGal" : h2.tankGal >= 0.125 ? "tankGal" : (h2.storage.water_bottle || 0) >= 0.125 ? "storage" : (carried.water_bottle || 0) >= 0.125 ? "carried" : null;
  function useCookWater(state2) {
    const h2 = state2.home;
    const w = cookWater(h2, state2.carried);
    if (w === "storage") addItem(h2.storage, "water_bottle", -0.125);
    else if (w === "carried") addItem(state2.carried, "water_bottle", -0.125);
    else h2[w] -= 0.125;
  }
  function cookPick(state2) {
    const h2 = state2.home;
    const water = cookWater(h2, state2.carried);
    return COOK_ORDER().find((f) => ((h2.storage[f] || 0) > 0 || (state2.carried[f] || 0) > 0) && (water || !COOK_NEEDS_WATER.has(f)));
  }
  var clamp3 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  var SCAV_XP = 0.5;
  function source2(state2, from) {
    return from === "storage" ? state2.home.storage : from === "here" ? hereBag(state2) : state2.carried;
  }
  function hereBag(state2) {
    const loc = state2.location;
    if (loc.kind === "home") return state2.home.storage;
    if (loc.kind === "place") return placeState(state2, getPlace(loc.id)).leftovers;
    if (loc.kind === "house") return state2.houses[loc.id].leftovers;
    return {};
  }
  function locationLabel(state2) {
    const loc = state2.location;
    if (loc.kind === "home") return "Home (Aloha)";
    if (loc.kind === "place") return getPlace(loc.id)?.name || "Unknown place";
    if (loc.kind === "house") return loc.label;
    if (loc.kind === "wild") return spotHere(state2)?.name || "Outside";
    if (loc.kind === "car") return "Abandoned car";
    if (loc.kind === "street") return "On the street";
    return "";
  }
  function canHeat(state2, kwh) {
    return state2.home.fireHours > 0 || built(state2, "rocket_stove") || state2.home.battery >= kwh;
  }
  function useHeat(state2, kwh) {
    if (state2.home.fireHours > 0) return "on the fire";
    if (built(state2, "rocket_stove")) return "on the rocket stove";
    state2.home.battery -= kwh;
    return "on the electric hot plate";
  }
  function seeBody(state2, text) {
    const p = state2.player;
    const day = dayIndex(state2.time);
    log(state2, text, "story");
    if (p.bodySeenDay !== day) {
      p.bodySeenDay = day;
      p.morale = clamp3(p.morale - (day >= 30 ? 1 : 3), 0, 100);
    }
  }
  function addFood(state2, points) {
    const p = state2.player;
    if (p.illness.stomachH > 0) points /= 2;
    p.food = clamp3(p.food + points, 0, 100);
  }
  function addWater(state2, points) {
    state2.player.water = clamp3(state2.player.water + points, 0, 100);
  }
  function itemUses(state2, id) {
    const it = ITEMS[id];
    if (!it) return [];
    const uses = [];
    if (it.kind === "food" && !it.needsCooking) uses.push({ verb: "eat", label: id === "formula" ? "Drink" : "Eat" });
    if (it.kind === "drink") uses.push({ verb: "drink", label: "Drink" });
    if (it.kind === "med") uses.push({ verb: "med", label: "Use" });
    if (it.kind === "wear") uses.push({ verb: "wear", label: "Wear" });
    if (it.kind === "batteries") {
      const noLamp = !has2(state2, "flashlight");
      uses.push({ verb: "batteries", label: "Put in flashlight", disabled: noLamp, note: noLamp ? "Needs a flashlight (you have none)" : void 0 });
    }
    if (it.kind === "comfort") uses.push({ verb: "comfort", label: "Use" });
    if (it.kind === "warm") uses.push({ verb: "warm", label: "Use" });
    if (it.kind === "book") {
      const dark = environment(state2, "work").dark && !hasLight(state2);
      uses.push({
        verb: "read",
        label: hasRead(state2, id) ? "Read again" : "Read",
        disabled: dark,
        note: dark ? "Too dark: needs a light (flashlight with batteries, candle or lamp)" : `${READ_MINUTES / 60} h \xB7 ${SKILLS[it.skill].name}`
      });
    }
    if (it.kind === "food" && state2.dog.stage === "joined") uses.push({ verb: "feeddog", label: "Give to dog" });
    if (it.kind === "dogfood" && state2.dog.stage === "joined") uses.push({ verb: "feeddog", label: "Feed dog" });
    if (id === "car_battery" && state2.location.kind === "home") {
      const n = state2.home.carBatteries || 0;
      uses.push({ verb: "carbattery", label: "Wire into the home battery", note: `+0.5 kWh storage \xB7 ${n}/${MAX_CAR_BATTERIES}`, disabled: n >= MAX_CAR_BATTERIES });
    }
    const sv = SALVAGE[id];
    if (sv) {
      const tool = salvageTool(state2, id);
      uses.push({ verb: "salvage", label: "Take apart", note: tool ? `${salvageMinutes(state2, id)} min \xB7 ${sv.what}` : `needs ${sv.tools.map((t) => itemName(t).toLowerCase()).join(" or ")}`, disabled: !tool });
    }
    return uses;
  }
  function salvageTool(state2, id) {
    const sv = SALVAGE[id];
    if (!sv) return null;
    const order = ["toolkit", ...sv.tools.filter((t) => t !== "toolkit")];
    return order.find((t) => sv.tools.includes(t) && has2(state2, t)) || null;
  }
  function salvageMinutes(state2, id) {
    const sv = SALVAGE[id];
    const tool = salvageTool(state2, id);
    const lvl = skillLevel(state2, "tinkering");
    return Math.round(sv.min * (tool === "toolkit" ? 0.75 : 1) * (1 - 0.06 * lvl));
  }
  function salvage(state2, id, bag) {
    const sv = SALVAGE[id];
    const tool = salvageTool(state2, id);
    if (!tool) {
      log(state2, `You need a ${sv.tools.map((t) => itemName(t).toLowerCase()).join(" or a ")} to take this apart.`);
      return;
    }
    const min = salvageMinutes(state2, id);
    if (advanceTime(state2, min, "work", { stopAtDanger: true }) || state2.dead) return;
    addItem(bag, id, -1);
    for (const [pid, q] of Object.entries(sv.parts)) addItem(bag, pid, q);
    practice(state2, "tinkering", 2);
    log(state2, `You take apart the ${ITEMS[id].name.toLowerCase()} with your ${itemName(tool).toLowerCase()} (${min} min): ${Object.entries(sv.parts).map(([pid, q]) => partText(pid, q)).join(", ")}.`, "good");
  }
  var endDot = (t) => /[.!?]$/.test(t) ? t : `${t}.`;
  var plainName = (id) => ITEMS[id].name.replace(/\s*\([^)]*\)/g, "");
  var QTY_WORDS = { 0.25: "a quarter", 0.5: "half a", 0.75: "three quarters of a" };
  function partText(pid, q) {
    const it = ITEMS[pid];
    const w = QTY_WORDS[q];
    return w ? `${w} ${it.unit} of ${it.name.toLowerCase()}` : `${q} ${it.unit} of ${it.name.toLowerCase()}`;
  }
  var sleepWhere = (state2) => sleepSpot(state2) !== "living" ? "in your bed" : state2.home.fireHours > 0 ? "by the fire" : "on the couch";
  function useItem(state2, id, verb, from = "carried") {
    const bag = source2(state2, from);
    const it = ITEMS[id];
    if (!bag[id] || !it) return;
    const p = state2.player;
    switch (verb) {
      case "eat": {
        if (id === "canned_food" && chance(state2, 0.05)) {
          addItem(bag, id, -1);
          log(state2, "This can is swollen. The food is bad. You throw it away.", "warn");
          advanceTime(state2, 2);
          return;
        }
        const risk = eatRisk(state2, id);
        addItem(bag, id, -it.portion);
        addFood(state2, it.cal * it.portion / CAL_PER_FOOD_POINT);
        if (it.water) addWater(state2, it.water);
        log(state2, `You eat: ${plainName(id)}${it.portion < 1 ? " (one portion)" : ""}.`);
        advanceTime(state2, 15);
        if (risk > 0 && chance(state2, risk)) {
          log(state2, "It tasted off. Your stomach turns.", "warn");
          startStomachBug(state2);
        }
        return;
      }
      case "drink": {
        addItem(bag, id, -it.portion);
        addWater(state2, it.water);
        log(state2, `You drink: ${it.name}${it.portion < 1 ? " (1 quart)" : ""}.`);
        advanceTime(state2, 5);
        return;
      }
      case "med":
        return useMed(state2, id, bag);
      case "salvage":
        return salvage(state2, id, bag);
      case "carbattery":
        if (state2.location.kind !== "home") {
          log(state2, "You can wire the car battery into the bank only at home.");
          return;
        }
        return addCarBattery(state2, bag);
      case "wear": {
        addItem(bag, id, -1);
        const old = putOn(p, id);
        if (old) addItem(bag, old, 1);
        log(state2, old ? `You take off the ${itemName(old).toLowerCase()} and put on the ${it.name.toLowerCase()}.` : `You put on the ${it.name.toLowerCase()}.`);
        advanceTime(state2, 3);
        return;
      }
      case "batteries": {
        if (!has2(state2, "flashlight")) {
          log(state2, "You need a flashlight first.");
          return;
        }
        addItem(bag, id, -1);
        p.lightHours = batteryHours(state2);
        log(state2, p.lightHours >= 10 ? "You put new batteries in the flashlight (10 h of light)." : `You put new batteries in the flashlight. They are old stock and half drained (${p.lightHours} h of light).`);
        advanceTime(state2, 2);
        return;
      }
      case "comfort": {
        const day = dayIndex(state2.time);
        if (p.lastComfortDay === day) {
          log(state2, "You already did that today. It does not help again.");
          return;
        }
        p.lastComfortDay = day;
        p.morale = clamp3(p.morale + 5, 0, 100);
        if (it.portion) addItem(bag, id, -it.portion);
        log(state2, it.comfortText || "You rest your mind for a while.", "good");
        advanceTime(state2, 60);
        return;
      }
      case "warm": {
        addItem(bag, id, -1);
        p.warmth = clamp3(p.warmth + it.warmth, 0, 100);
        log(state2, `You open the ${it.name.toLowerCase()}. Warmth +${it.warmth}.`, "good");
        advanceTime(state2, 1);
        return;
      }
      case "feeddog":
        return feedDog(state2, id, bag);
      case "read":
        return readBook(state2, id);
      default:
    }
  }
  function has2(state2, id) {
    return (state2.carried[id] || 0) > 0 || state2.location.kind === "home" && (state2.home.storage[id] || 0) > 0;
  }
  function readBook(state2, id) {
    const it = ITEMS[id];
    if (!it || it.kind !== "book") return false;
    const env = environment(state2, "work");
    if (env.dark && !hasLight(state2)) {
      log(state2, "It is too dark to read. Use a light.");
      return false;
    }
    const s = skillsOf(state2);
    const first = !s.books.includes(id);
    advanceTime(state2, READ_MINUTES);
    if (state2.dead) return true;
    if (first) {
      s.books.push(id);
      log(state2, `You read the ${it.name.toLowerCase()} and take notes.`, "good");
      practice(state2, it.skill, BOOK_XP, { book: true });
    } else {
      log(state2, `You read the ${it.name.toLowerCase()} again. You know it well now. It passes the time.`);
      state2.player.morale = clamp3(state2.player.morale + 2, 0, 100);
    }
    return true;
  }
  function useMed(state2, id, bag) {
    const p = state2.player;
    const it = ITEMS[id];
    if (it.med === "bandage") {
      const order = ["deep_cut", "bite", "small_cut", "sprain"];
      const open = p.injuries.filter((i) => !i.bandaged).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
      if (!open.length) {
        log(state2, "You have no wound that needs a bandage.");
        return;
      }
      const inj = open[0];
      addItem(bag, id, -it.portion);
      inj.bandaged = true;
      inj.healH *= bandageHealFactor(state2);
      practice(state2, "first_aid", 3);
      log(state2, `You clean and bandage the ${injuryName(inj).toLowerCase()}.`, "good");
      advanceTime(state2, 15);
      return;
    }
    if (it.med === "antibiotics") {
      const inf = p.illness.infection;
      if (!inf) {
        log(state2, "You have no infection. Keep the antibiotics for later.");
        return;
      }
      if (inf.abxH != null) {
        log(state2, "You already take a course of antibiotics.");
        return;
      }
      addItem(bag, id, -1);
      inf.abxH = 0;
      practice(state2, "first_aid", 2);
      log(state2, "You start a 3-day course of antibiotics.", "good");
      advanceTime(state2, 2);
      return;
    }
    if (it.med === "pain") {
      addItem(bag, id, -it.portion);
      p.painH = Math.max(1, Math.round(painPillHours(state2) * medicineFactor(state2)));
      log(state2, `You take pain pills. The pain is less for ${p.painH} hours.${medicineFactor(state2) < 0.95 ? " They are past their date and work less well." : ""}`);
      advanceTime(state2, 2);
      return;
    }
    if (it.med === "ors") {
      if (p.illness.stomachH <= 0) {
        log(state2, "You do not need this now.");
        return;
      }
      addItem(bag, id, -1);
      p.illness.stomachH = Math.min(p.illness.stomachH, 24);
      practice(state2, "first_aid", 2);
      addWater(state2, WATER_PER_QUART / 2);
      log(state2, "You drink the rehydration salts. You feel a little better.", "good");
      advanceTime(state2, 5);
    }
  }
  function takeItem(state2, id, qty) {
    const bag = hereBag(state2);
    const have = bag[id] || 0;
    if (!have) return;
    if (wearPackFrom(state2, bag, id)) {
      advanceTime(state2, 2);
      return;
    }
    let want = Math.min(qty ?? have, have);
    if (["part", "tool", "wear"].includes(ITEMS[id].kind)) want = Math.floor(want + 1e-9);
    const n = roomFor(state2, id, want);
    if (n <= 0) {
      log(state2, `No room in your pack for the ${itemName(id).toLowerCase()}.`, "warn");
      return;
    }
    addItem(bag, id, -n);
    addItem(state2.carried, id, n);
    advanceTime(state2, 1);
  }
  function wearPackFrom(state2, bag, id) {
    if (id !== "backpack" || wearsPack(state2) || !(bag[id] >= 1)) return false;
    addItem(bag, id, -1);
    putOn(state2.player, "backpack");
    log(state2, "You put the backpack on. Your pack grid is much bigger now.", "good");
    return true;
  }
  function takeAll(state2) {
    const bag = hereBag(state2);
    wearPackFrom(state2, bag, "backpack");
    const cells = (id) => {
      const z = sizeOf(id);
      return z.w * z.h / z.stack;
    };
    const ids = Object.keys(bag).sort((a, b) => cells(a) - cells(b) || (a < b ? -1 : 1));
    const took = [];
    let left = false;
    for (const id of ids) {
      const before = bag[id];
      const n = roomFor(state2, id, before < 1 ? before : Math.floor(before));
      if (n > 0) {
        addItem(bag, id, -n);
        addItem(state2.carried, id, n);
        took.push(itemName(id).toLowerCase());
      }
      if (bag[id]) left = true;
    }
    if (took.length) log(state2, `You take: ${took.join(", ")}.`);
    if (left) log(state2, "Your pack is full. Some items stay here.", "warn");
    advanceTime(state2, 2);
  }
  function dropItem(state2, id, qty) {
    const have = state2.carried[id] || 0;
    if (!have) return;
    if (id === "backpack" && state2.player.worn?.back !== "backpack" && !pocketsFit(state2)) {
      log(state2, "Your things do not fit in your pockets. Take some out of the backpack first.", "warn");
      return;
    }
    const n = Math.min(qty ?? have, have);
    addItem(state2.carried, id, -n);
    addItem(hereBag(state2), id, n);
    if (state2.location.kind !== "home") log(state2, `You leave the ${itemName(id).toLowerCase()} here.`);
    advanceTime(state2, 1);
  }
  function storeAll(state2) {
    for (const [id, q] of Object.entries(state2.carried)) {
      if (id === "backpack" || id === "flashlight") continue;
      addItem(state2.carried, id, -q);
      addItem(state2.home.storage, id, q);
    }
    log(state2, "You put your supplies away in the house.");
    advanceTime(state2, 5);
  }
  function rest(state2, hours) {
    log(state2, `You rest for ${hours} h.`);
    advanceTime(state2, hours * 60, "rest", { stopAtDanger: true, restPerHour: REST_ENERGY_PER_HOUR });
  }
  function sleep(state2, hours) {
    const k = state2.location.kind;
    const where = k === "home" ? sleepWhere(state2) : k === "wild" ? "on the ground" : k === "car" ? "in the car" : "on the floor";
    log(state2, `You sleep ${where} for ${hours} h.`);
    advanceTime(state2, hours * 60, "sleep");
    if (!state2.dead) log(state2, "You wake up.");
  }
  function homeAction(state2, id) {
    const h2 = state2.home;
    const p = state2.player;
    switch (id) {
      case "drink_tank":
        h2.tankGal = Math.max(0, h2.tankGal - 0.25);
        addWater(state2, WATER_PER_QUART);
        log(state2, "You drain water from the water heater tank and drink a quart. It is clean.");
        advanceTime(state2, 10);
        return;
      case "fill_jug": {
        const fromSafe = h2.safeGal >= 1;
        if (fromSafe) h2.safeGal -= 1;
        else h2.tankGal -= 1;
        addItem(state2.carried, "water_bottle", 1);
        log(state2, `You fill a 1-gallon jug with clean water from the ${fromSafe ? "boiled water pot" : "water heater tank"}.`);
        advanceTime(state2, 10);
        return;
      }
      case "collect_tap":
        if (!tapRuns(state2)) {
          h2.tapWorks = false;
          log(state2, "You open the tap. It coughs air, and then nothing. The water pressure is gone here.", "warn");
          return;
        }
        h2.rawGal += 2;
        log(state2, "The tap gives a weak flow. You fill two jugs (2 gal). This water is not safe to drink before you boil it.");
        advanceTime(state2, 15);
        practice(state2, "survival", 1);
        return;
      case "collect_toilet":
        h2.rawGal += h2.toiletGal;
        log(state2, `You take the water from the toilet tanks (${h2.toiletGal} gal). Boil it before you drink it.`);
        h2.toiletGal = 0;
        advanceTime(state2, 10);
        return;
      case "drink_raw":
        h2.rawGal = Math.max(0, h2.rawGal - 0.25);
        addWater(state2, WATER_PER_QUART);
        log(state2, "You drink a quart of water that you did not boil.", "warn");
        advanceTime(state2, 5);
        if (chance(state2, RAW_WATER_SICK * rawWaterRiskFactor(state2))) startStomachBug(state2);
        return;
      case "boil": {
        const how = useHeat(state2, 0.4);
        const g = Math.min(1, h2.rawGal);
        h2.rawGal -= g;
        h2.safeGal += g;
        log(state2, `You boil ${g} gal of water ${how}. It is safe to drink now.`);
        advanceTime(state2, Math.round(20 * boilTimeFactor(state2)));
        practice(state2, "cooking", 2);
        return;
      }
      case "purify": {
        const bag = (state2.carried.water_tablets || 0) > 0 ? state2.carried : h2.storage;
        const g = Math.min(1, h2.rawGal);
        addItem(bag, "water_tablets", -ITEMS.water_tablets.portion);
        h2.rawGal -= g;
        h2.safeGal += g;
        log(state2, `You drop a tablet in ${g} gal of water and wait. It is safe to drink now.`);
        advanceTime(state2, 30);
        practice(state2, "cooking", 1);
        return;
      }
      case "filter_water": {
        const g = Math.min(2, h2.rawGal);
        h2.rawGal -= g;
        h2.safeGal += g;
        log(state2, `You run ${g.toFixed(1)} gal of water through the filter station. It is safe to drink now.`);
        advanceTime(state2, 10);
        practice(state2, "survival", 1);
        return;
      }
      case "drink_safe":
        h2.safeGal = Math.max(0, h2.safeGal - 0.25);
        addWater(state2, WATER_PER_QUART);
        log(state2, "You drink a quart of boiled water.");
        advanceTime(state2, 5);
        return;
      case "cook": {
        const food = cookPick(state2);
        if (!food) {
          log(state2, "You have nothing you can cook now.");
          return;
        }
        const bag = (h2.storage[food] || 0) > 0 ? h2.storage : state2.carried;
        const it = ITEMS[food];
        if (COOK_NEEDS_WATER.has(food)) useCookWater(state2);
        const how = useHeat(state2, 0.5);
        const risk = eatRisk(state2, food, true);
        const stage = stageLabel(state2, food);
        addItem(bag, food, -it.portion);
        addFood(state2, it.cal * it.portion / CAL_PER_FOOD_POINT);
        p.warmth = clamp3(p.warmth + 10, 0, 100);
        p.morale = clamp3(p.morale + 5 + cookMoraleBonus(state2), 0, 100);
        p.warmFedH = WARM_FED_HOURS;
        practice(state2, "cooking", 3);
        log(state2, `You cook a hot meal (${plainName(food).toLowerCase()}${stage && stage !== "Fresh" ? `, ${stage.toLowerCase()}` : ""}) ${how}. Warm and fed: you lose heat slower for ${WARM_FED_HOURS} h.`, "good");
        advanceTime(state2, 30);
        if (risk > 0 && chance(state2, risk)) {
          log(state2, "The food was bad. Your stomach turns.", "warn");
          startStomachBug(state2);
        }
        return;
      }
      case "add_wood": {
        const bag = (h2.storage.firewood || 0) > 0 ? h2.storage : state2.carried;
        addItem(bag, "firewood", -1);
        const lit = h2.fireHours > 0;
        const per = Math.round(fireHoursPerBundle(state2) * fireBonusFactor(state2) * 10) / 10;
        const where = built(state2, "wood_stove") ? "wood stove" : "fireplace";
        h2.fireHours += per;
        log(state2, lit ? `You put more wood on the fire (+${per} h).` : `You light a fire in the ${where}. One bundle burns for about ${per} hours.`, "good");
        advanceTime(state2, lit ? 5 : 15);
        practice(state2, "survival", lit ? 1 : 2);
        return;
      }
      case "run_generator": {
        const bag = (h2.storage.gas_can || 0) > 0 ? h2.storage : state2.carried;
        if (advanceTime(state2, 120, "work", { stopAtDanger: true }) || state2.dead) return;
        addItem(bag, "gas_can", -1);
        if (!chance(state2, gasStartChance(state2))) {
          log(state2, "You pull the cord again and again. The old gas will not start the engine. That gallon is no good now.", "warn");
          p.morale = clamp3(p.morale - 2, 0, 100);
          return;
        }
        const kwh = Math.min(GEN_KWH_PER_GAL, h2.batteryMax - h2.battery);
        h2.battery += kwh;
        log(state2, `You run the generator outside the back door, away from the windows. The battery gets +${kwh.toFixed(1)} kWh.`, "good");
        practice(state2, "tinkering", 1);
        return;
      }
      case "break_furniture":
        if (advanceTime(state2, 60, "heavy", { stopAtDanger: true }) || state2.dead) return;
        h2.furniture -= 1;
        addItem(h2.storage, "firewood", 1);
        log(state2, "You break up old furniture into firewood (+1 bundle). It is hard work.");
        practice(state2, "tinkering", 2);
        return;
      case "heater":
        h2.heaterOn = !h2.heaterOn;
        log(state2, h2.heaterOn ? "You turn on the electric space heater. It uses the battery fast (1.5 kWh per hour)." : "You turn off the electric heater.");
        advanceTime(state2, 1);
        return;
      case "dry_clothes":
        p.wet = false;
        p.wetness = 0;
        p.wetMinutes = 0;
        p.dryMinutes = 0;
        log(state2, "You change into dry clothes and hang the wet ones up.");
        advanceTime(state2, 10);
        return;
      case "fridge":
        h2.fridgeOpened = true;
        p.morale = clamp3(p.morale - 2, 0, 100);
        log(state2, "You open the fridge. Everything inside is rotten. You close it fast.", "warn");
        advanceTime(state2, 2);
        return;
      case "store_all":
        return storeAll(state2);
      case "feed_stray":
        return feedStray(state2);
      default:
    }
  }
  function anyFood(state2) {
    const all = { ...state2.home.storage };
    for (const [k, v] of Object.entries(state2.carried)) all[k] = (all[k] || 0) + v;
    return ["dog_food", "canned_food", "snacks", "peanut_butter", "formula"].find((f) => (all[f] || 0) > 0);
  }
  function feedStray(state2) {
    const d = state2.dog;
    const day = dayIndex(state2.time);
    const food = anyFood(state2);
    if (!food) {
      log(state2, "You have no food to give the dog.");
      return;
    }
    const bag = (state2.home.storage[food] || 0) > 0 ? state2.home.storage : state2.carried;
    addItem(bag, food, -ITEMS[food].portion);
    d.feedDays.push(day);
    advanceTime(state2, 10);
    const days = new Set(d.feedDays).size;
    if (days >= 3) {
      d.stage = "joined";
      d.food = 70;
      d.bond = 30 + dogBondBonus(state2);
      log(state2, "The dog walks past you, into the house, and lies down near the fireplace. It stays.", "good");
      state2.pendingPrompt = "name_dog";
    } else if (days === 1) {
      log(state2, "You put food on the porch and go back inside. Later, the bowl is empty.", "story");
    } else {
      log(state2, "The dog eats while you watch from the door. It comes a little closer today.", "story");
    }
  }
  function feedDog(state2, id, bag) {
    const d = state2.dog;
    const it = ITEMS[id];
    addItem(bag, id, -it.portion);
    const points = it.kind === "dogfood" ? 100 : it.cal * it.portion / 10;
    d.food = clamp3(d.food + points, 0, 100);
    d.bond = clamp3(d.bond + 1, 0, 100);
    log(state2, `You feed ${d.name}.`);
    advanceTime(state2, 5);
  }
  function nameDog(state2, name) {
    const clean = String(name || "").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 20) || "Dog";
    state2.dog.name = clean;
    state2.pendingPrompt = null;
    log(state2, `You call the dog ${clean}. ${clean} wags once.`, "good");
  }
  function playWithDog(state2) {
    const d = state2.dog;
    const p = state2.player;
    const day = dayIndex(state2.time);
    if (p.lastDogPlayDay === day) {
      log(state2, `${d.name} is resting. You already played today.`);
      return;
    }
    p.lastDogPlayDay = day;
    d.bond = clamp3(d.bond + 2, 0, 100);
    p.morale = clamp3(p.morale + 3, 0, 100);
    log(state2, `You play with ${d.name} for a while. For a moment, things feel normal.`, "good");
    advanceTime(state2, 20);
  }
  function toggleDogFollow(state2) {
    const d = state2.dog;
    d.withPlayer = !d.withPlayer;
    log(state2, d.withPlayer ? `${d.name} will come with you.` : `${d.name} will stay home and guard the house.`);
  }
  function enterPlace(state2, place2) {
    const ps = placeState(state2, place2);
    const cat = CATEGORIES[place2.cat];
    if (!ps.visited) {
      ps.visited = true;
      state2.stats.placesSearched += 1;
      log(state2, cat.entryText, "story");
      if (ps.emptyHint) log(state2, "Most shelves here are already empty. People took a lot in the first weeks.");
      if (cat.entryMorale) state2.player.morale = clamp3(state2.player.morale + cat.entryMorale, 0, 100);
    }
    if (cat.bodies && chance(state2, 0.5)) seeBody(state2, "There are bodies here, under sheets and in the chairs. You do not look long.");
  }
  function forceOpts(state2) {
    return has2(state2, "toolkit") ? { adv: ["tool kit"] } : {};
  }
  function forceEntry(state2) {
    const place2 = getPlace(state2.location.id);
    const ps = placeState(state2, place2);
    if (has2(state2, "pry_bar")) {
      ps.unlocked = true;
      log(state2, "You open the locked door with the pry bar.");
      advanceTime(state2, 5, "work");
      return;
    }
    state2.player.energy = clamp3(state2.player.energy - 5, 0, 100);
    advanceTime(state2, 5, "heavy");
    if (check(state2, "Kick open the locked door", 12, forceBonus(state2), forceOpts(state2)).success) {
      ps.unlocked = true;
      log(state2, "The door breaks open.");
      practice(state2, "tinkering", 4);
    } else {
      practice(state2, "tinkering", 2);
      if (chance(state2, 0.3)) addInjury(state2, "sprain", { part: "ankle" });
    }
  }
  function openCounter(state2) {
    const place2 = getPlace(state2.location.id);
    const ps = placeState(state2, place2);
    const lz2 = CATEGORIES[place2.cat].lockedZone;
    if (has2(state2, "pry_bar")) {
      ps.counterOpen = true;
      log(state2, `You open the ${lz2.name} gate with the pry bar.`);
      advanceTime(state2, 5, "work");
      return;
    }
    advanceTime(state2, 10, "heavy");
    if (check(state2, `Force the ${lz2.name} gate`, lz2.dc, forceBonus(state2), forceOpts(state2)).success) {
      ps.counterOpen = true;
      log(state2, "The gate bends open.");
      practice(state2, "tinkering", 4);
    } else {
      practice(state2, "tinkering", 2);
      if (chance(state2, 0.25)) addInjury(state2, "small_cut");
    }
  }
  function searchMinutes(state2, base2, dark) {
    const p = state2.player;
    let m = base2 * searchTimeFactor(state2) * searchJobFactor(state2);
    if (dark && !hasLight(state2)) m *= 2;
    if (p.water < 25) m *= 1.25;
    m /= injuryFactor(state2, "hand");
    return m;
  }
  function dogExtra(state2) {
    return state2.dog.stage === "joined" && state2.dog.withPlayer && state2.dog.bond >= 50 ? 1 : 0;
  }
  function zoneInjuryCheck(state2) {
    let p = SEARCH_INJURY_CHANCE;
    if (environment(state2, "work").dark && !hasLight(state2)) p *= 2;
    if (state2.player.energy < 25) p *= 1.5;
    if (chance(state2, p)) {
      log(state2, "You slip on broken glass in the dark corner.", "warn");
      addInjury(state2, chance(state2, 0.8) ? "small_cut" : "sprain");
    }
  }
  function reportFound(state2, found, where) {
    const names = Object.entries(found).map(([id, q]) => `${itemName(id)}${q > 1 ? " \xD7" + q : ""}`);
    if (names.length) log(state2, `You search the ${where}. You find: ${names.join(", ")}.`, "good");
    else log(state2, `You search the ${where}. You find nothing useful.`);
  }
  function zonesDoneList(ps, countKey = "zonesDone", listKey = "doneList") {
    if (!Array.isArray(ps[listKey])) ps[listKey] = Array.from({ length: ps[countKey] || 0 }, (_, i) => i);
    return ps[listKey];
  }
  function nextZone(ps, counterIdx = -1) {
    const done = zonesDoneList(ps);
    for (let i = 0; i < ps.zones; i++) if (i !== counterIdx && !done.includes(i)) return i;
    if (counterIdx >= 0 && !done.includes(counterIdx)) return counterIdx;
    return -1;
  }
  function counterIndex(place2, ps) {
    return CATEGORIES[place2.cat].lockedZone ? ps.zones - 1 : -1;
  }
  function zoneCtx(state2) {
    const loc = state2.location;
    if (loc.kind === "place") {
      const place2 = getPlace(loc.id);
      const ps = placeState(state2, place2);
      return { holder: ps, key: place2.id, catId: place2.cat, stock: ps.stock, zones: ps.zones, counterIdx: counterIndex(place2, ps), house: false, place: place2 };
    }
    if (loc.kind === "house") {
      const hs = state2.houses[loc.id];
      return { holder: hs, key: loc.id, catId: "house", stock: CATEGORIES.house.stock, zones: houseRooms(hs).length, counterIdx: -1, house: true, rooms: houseRooms(hs) };
    }
    return null;
  }
  function doneListOf(ctx) {
    return ctx.house ? zonesDoneList(ctx.holder, "roomsDone", "doneList") : zonesDoneList(ctx.holder);
  }
  function houseSearch(state2) {
    const ctx = zoneCtx(state2);
    if (!ctx || !ctx.house) return null;
    return { rooms: [...ctx.rooms], done: [...doneListOf(ctx)] };
  }
  function markZoneDone(ctx, zone) {
    const done = doneListOf(ctx);
    if (done.includes(zone)) return;
    done.push(zone);
    if (ctx.house) ctx.holder.roomsDone = done.length;
    else ctx.holder.zonesDone = done.length;
  }
  function zoneItemList(state2, ctx, zone) {
    const h2 = ctx.holder;
    if (!h2.zoneItems) h2.zoneItems = {};
    if (!h2.taken) h2.taken = [];
    if (!h2.zoneItems[zone]) {
      const found = rollZone(state2, ctx.key, ctx.catId, ctx.stock, zone, dogExtra(state2), ctx.house ? ctx.rooms?.[zone] : void 0);
      if (zone === ctx.counterIdx) found.antibiotics = (found.antibiotics || 0) + (ctx.stock > 0.2 ? 1 : 0);
      const list = [];
      for (const [item, q] of Object.entries(found)) for (let i = 0; i < q; i++) list.push({ pid: `z${zone}i${list.length}`, item });
      h2.zoneItems[zone] = list;
    }
    return h2.zoneItems[zone];
  }
  function zoneLeft(ctx, zone) {
    const list = ctx.holder.zoneItems && ctx.holder.zoneItems[zone] || [];
    return list.filter((it) => !ctx.holder.taken.includes(it.pid));
  }
  function touchZone(state2, ctx, zone) {
    const h2 = ctx.holder;
    if (!h2.touched) h2.touched = [];
    if (h2.touched.includes(zone)) return;
    h2.touched.push(zone);
    zoneInjuryCheck(state2);
    if (ctx.catId === "supermarket" && h2.touched.length === 1) {
      state2.player.morale = clamp3(state2.player.morale - 3, 0, 100);
      log(state2, "The fresh food section is black and rotten. Rats run under the shelves.", "warn");
    }
  }
  var PICKUP_MINUTES = 1;
  function pickUp(state2, pid) {
    const ctx = zoneCtx(state2);
    if (!ctx) return false;
    const zone = Number(String(pid).slice(1).split("i")[0]);
    if (ctx.place && !ctx.holder.unlocked) return false;
    if (zone === ctx.counterIdx && !ctx.holder.counterOpen) {
      log(state2, "It is behind the locked counter gate. Open the gate first.", "warn");
      return false;
    }
    const it = zoneItemList(state2, ctx, zone).find((x) => x.pid === pid);
    if (!it || ctx.holder.taken.includes(pid)) return false;
    const wearIt = it.item === "backpack" && !wearsPack(state2);
    if (!wearIt && roomFor(state2, it.item, 1) < 1) {
      log(state2, `No room in your pack for the ${itemName(it.item).toLowerCase()}.`, "warn");
      return false;
    }
    const env = environment(state2, "work");
    advanceTime(state2, PICKUP_MINUTES * (env.dark && !hasLight(state2) ? 2 : 1), "work");
    if (state2.dead) return true;
    touchZone(state2, ctx, zone);
    ctx.holder.taken.push(pid);
    if (wearIt) {
      putOn(state2.player, "backpack");
      log(state2, "You put the backpack on. Your pack grid is much bigger now.", "good");
    } else {
      addItem(state2.carried, it.item, 1);
      log(state2, `You take: ${itemName(it.item)}.`);
    }
    practice(state2, "scavenging", SCAV_XP);
    if (!zoneLeft(ctx, zone).length && !doneListOf(ctx).includes(zone)) {
      markZoneDone(ctx, zone);
      state2.stats.zonesSearched += 1;
    }
    return true;
  }
  function seeZone(state2, zone) {
    const ctx = zoneCtx(state2);
    if (!ctx || doneListOf(ctx).includes(zone)) return;
    if (zone === ctx.counterIdx && !ctx.holder.counterOpen) return;
    zoneItemList(state2, ctx, zone);
    if (!zoneLeft(ctx, zone).length) {
      markZoneDone(ctx, zone);
      state2.stats.zonesSearched += 1;
      log(state2, `The ${ctx.house ? ctx.rooms[zone] : `${CATEGORIES[ctx.catId].zoneName} ${zone + 1}`} is empty. Nothing useful is left.`);
    }
  }
  var CONTAINER_MINUTES = 1;
  function openContainer(state2, cid) {
    const ctx = zoneCtx(state2);
    if (!ctx || typeof cid !== "string" || !/^c\d+$/.test(cid)) return false;
    const h2 = ctx.holder;
    h2.opened || (h2.opened = []);
    if (h2.opened.includes(cid)) return false;
    const env = environment(state2, "work");
    advanceTime(state2, CONTAINER_MINUTES * (env.dark && !hasLight(state2) ? 2 : 1), "work");
    if (state2.dead) return true;
    h2.opened.push(cid);
    log(state2, "You open it and look inside.");
    practice(state2, "scavenging", SCAV_XP);
    return true;
  }
  function searchZone(state2, index) {
    const ctx = zoneCtx(state2);
    if (!ctx || ctx.house) return false;
    const { holder: ps, place: place2 } = ctx;
    const cat = CATEGORIES[place2.cat];
    if (!ps.unlocked) return false;
    const cIdx = ctx.counterIdx;
    const done = zonesDoneList(ps);
    const zone = index == null ? nextZone(ps, cIdx) : Number(index);
    if (!(zone >= 0 && zone < ps.zones) || done.includes(zone)) return false;
    const counterZone = zone === cIdx;
    if (counterZone && !ps.counterOpen) return false;
    const env = environment(state2, "work");
    advanceTime(state2, searchMinutes(state2, cat.zoneMinutes, env.dark), "work");
    if (state2.dead) return true;
    zoneItemList(state2, ctx, zone);
    touchZone(state2, ctx, zone);
    const found = {};
    for (const it of zoneLeft(ctx, zone)) {
      ps.taken.push(it.pid);
      found[it.item] = (found[it.item] || 0) + 1;
    }
    markZoneDone(ctx, zone);
    state2.stats.zonesSearched += 1;
    for (const [id, q] of Object.entries(found)) addItem(ps.leftovers, id, q);
    practice(state2, "scavenging", 2 * SCAV_XP);
    reportFound(state2, found, counterZone ? lz(cat) : `${cat.zoneName} ${zone + 1} (${ps.zonesDone} of ${ps.zones} done)`);
    state2.lastFound = found;
    return true;
  }
  var lz = (cat) => cat.lockedZone.name;
  var INSIDE_M_PER_MIN = 60;
  function walkInside(state2, meters) {
    const m = Number(meters);
    if (!(m > 0)) return;
    advanceTime(state2, m / INSIDE_M_PER_MIN, "work");
  }
  function toggleFlashlight(state2) {
    const p = state2.player;
    if (!(state2.carried.flashlight || 0)) {
      log(state2, "You have no flashlight.");
      return;
    }
    p.lightOff = !p.lightOff;
    if (!p.lightOff && p.lightHours <= 0) log(state2, "You switch on the flashlight. Nothing. The batteries are empty.", "warn");
    else log(state2, p.lightOff ? "You switch off the flashlight to save the batteries." : "You switch on the flashlight.");
  }
  function areaKey(state2) {
    return state2.location.kind === "place" ? state2.location.id : "home";
  }
  function nearbyHousesLeft(state2) {
    return 12 - (state2.houseAreas[areaKey(state2)] || 0);
  }
  function enterNearbyHouse(state2) {
    const key = areaKey(state2);
    const n = (state2.houseAreas[key] || 0) + 1;
    state2.houseAreas[key] = n;
    const id = `${key}#${n}`;
    const near = key === "home" ? "on your street" : `near ${getPlace(key)?.name || "here"}`;
    const label = `House ${n} ${near}`;
    newHouse(state2, id);
    const from = state2.pos;
    const ang = randInt(state2, 0, 359) * Math.PI / 180;
    const meters = randInt(state2, 80, 250);
    const pos = {
      lat: from.lat + meters * Math.sin(ang) / 111320,
      lon: from.lon + meters * Math.cos(ang) / (111320 * Math.cos(from.lat * Math.PI / 180))
    };
    enterHouse(state2, id, label, pos, { walkText: `You walk to a house ${near}`, newId: id });
  }
  function houseRooms(hs) {
    return hs && Array.isArray(hs.rooms) && hs.rooms.length ? hs.rooms : HOUSE_ROOMS;
  }
  function cleanRooms(rooms) {
    if (!Array.isArray(rooms) || rooms.length < 3 || rooms.length > 12) return null;
    if (!rooms.every((r) => typeof r === "string" && r.trim())) return null;
    return rooms.map((r) => r.trim().slice(0, 30));
  }
  function newHouse(state2, id) {
    const r = randInt(state2, 0, 999) / 1e3;
    state2.houses[id] = { roomsDone: 0, leftovers: {}, body: r < 0.6 };
    return state2.houses[id];
  }
  function enterHouse(state2, id, label, pos, opts = {}) {
    const first = !state2.houses[id] || id === opts.newId;
    const hs = state2.houses[id] || newHouse(state2, id);
    if (first && !hs.rooms) {
      const rooms = cleanRooms(opts.rooms);
      if (rooms) hs.rooms = rooms;
    }
    const parent = { ...state2.location, pos: { ...state2.pos } };
    if (pos) {
      hs.pos = { ...pos };
      state2.pos = { ...pos };
    }
    advanceTime(state2, opts.walkMinutes ?? 5, "walk");
    if (opts.walkText) log(state2, endDot(opts.walkText));
    if (!first) {
      state2.location = { kind: "house", id, label, parent };
      log(state2, "You go back into the house.");
      return;
    }
    if (opts.unlocked) {
    } else if (chance(state2, 0.7)) {
      if (has2(state2, "pry_bar")) {
        log(state2, "The door is locked. You open it with the pry bar.");
        advanceTime(state2, 5, "work");
      } else if (chance(state2, 0.1)) {
        log(state2, "The door is locked, but you find a spare key under a flower pot.");
        advanceTime(state2, 2);
      } else {
        state2.player.energy = clamp3(state2.player.energy - 5, 0, 100);
        if (!check(state2, "Kick open the locked door", 12, forceBonus(state2), forceOpts(state2)).success) {
          log(state2, "The door holds. You break a window and climb in.");
          if (chance(state2, 0.25)) addInjury(state2, "small_cut");
        }
        advanceTime(state2, 5, "heavy");
      }
    } else {
      log(state2, "The door is not locked.");
    }
    state2.stats.housesSearched += 1;
    state2.location = { kind: "house", id, label, parent };
    const hn = state2.stats.housesSearched;
    if (hs.body) seeBody(state2, BODY_LINES[hn % BODY_LINES.length]);
    else log(state2, EMPTY_LINES[hn % EMPTY_LINES.length]);
  }
  var BODY_LINES = [
    "Someone is in the bedroom. You close the door.",
    "Someone lies under a blanket on the couch. You do not look long.",
    "A door upstairs is shut, and the air is bad. You leave it shut."
  ];
  var EMPTY_LINES = [
    "The house is empty and cold. A family lived here.",
    "The house is quiet. Dust covers the table.",
    "Coats still hang by the door. Nobody is here.",
    "The rooms are cold and dark. The clocks have stopped.",
    "Toys lie on the floor. The house is empty."
  ];
  function searchRoom(state2, index) {
    const ctx = zoneCtx(state2);
    if (!ctx || !ctx.house) return false;
    const hs = ctx.holder;
    const done = doneListOf(ctx);
    const rooms = ctx.rooms;
    const room = index == null ? rooms.findIndex((_, i) => !done.includes(i)) : Number(index);
    if (!(room >= 0 && room < rooms.length) || done.includes(room)) return false;
    const env = environment(state2, "work");
    advanceTime(state2, searchMinutes(state2, CATEGORIES.house.zoneMinutes, env.dark), "work");
    if (state2.dead) return true;
    zoneItemList(state2, ctx, room);
    touchZone(state2, ctx, room);
    const found = {};
    for (const it of zoneLeft(ctx, room)) {
      hs.taken.push(it.pid);
      found[it.item] = (found[it.item] || 0) + 1;
    }
    markZoneDone(ctx, room);
    state2.stats.zonesSearched += 1;
    for (const [id, q] of Object.entries(found)) addItem(hs.leftovers, id, q);
    practice(state2, "scavenging", 2 * SCAV_XP);
    reportFound(state2, found, rooms[room]);
    state2.lastFound = found;
    return true;
  }
  function houseLock(state2, id) {
    if (state2.houses[id]) return null;
    const r = mulberry32(hashString(`${state2.seed}:${id}:lock`));
    const locked = r() < 0.7;
    const key = locked && r() < 0.1;
    if (!locked) return { locked: false, how: "open" };
    if (key) return { locked: false, how: "key" };
    if (has2(state2, "pry_bar")) return { locked: false, how: "pry" };
    return { locked: true, kick: odds(state2, 12, forceBonus(state2), forceOpts(state2)).pct };
  }
  var LOCK_TEXT = {
    open: "The door is not locked.",
    key: "The door is locked, but you find a spare key under a flower pot.",
    pry: "The door is locked. You open it with the pry bar."
  };
  function forceHouseDoor(state2, how) {
    if (how === "window") {
      log(state2, "You break a window and climb in.");
      if (chance(state2, 0.25)) addInjury(state2, "small_cut");
      advanceTime(state2, 10, "heavy");
      return true;
    }
    state2.player.energy = clamp3(state2.player.energy - 5, 0, 100);
    advanceTime(state2, 5, "heavy");
    if (check(state2, "Kick open the locked door", 12, forceBonus(state2), forceOpts(state2)).success) {
      log(state2, "The door breaks open.");
      practice(state2, "tinkering", 4);
      return true;
    }
    log(state2, "The door holds.");
    practice(state2, "tinkering", 2);
    if (chance(state2, 0.15)) addInjury(state2, "sprain", { part: "ankle" });
    return false;
  }
  function leaveHouse(state2) {
    const parent = state2.location.parent;
    state2.location = { kind: parent.kind, ...parent.id ? { id: parent.id } : {} };
    state2.pos = { ...parent.pos };
    log(state2, "You walk back.");
    advanceTime(state2, 5, "walk");
  }
  function goToPlace(state2, placeId) {
    const place2 = getPlace(placeId);
    if (!place2) return;
    const ok = travel(state2, place2, place2.name);
    if (!ok) return;
    state2.location = { kind: "place", id: placeId };
    log(state2, endDot(`You arrive at ${place2.name}`), "travel");
    enterPlace(state2, place2);
  }
  function goHome(state2) {
    const ok = travel(state2, homeOf(state2), "home");
    if (!ok) return;
    state2.location = { kind: "home" };
    log(state2, "You are home. You lock the door behind you.", "travel");
  }
  function listActions(state2) {
    const loc = state2.location;
    const p = state2.player;
    const h2 = state2.home;
    const acts = [];
    const add = (id, label, opts = {}) => acts.push({ id, label, ...opts });
    if (loc.kind === "home") {
      add("drink_tank", "Drink from the water heater tank", { disabled: h2.tankGal < 0.25 && "The tank is empty", note: `${h2.tankGal.toFixed(1)} gal left` });
      if (h2.safeGal >= 0.25) add("drink_safe", "Drink boiled water", { note: `${h2.safeGal.toFixed(1)} gal` });
      add("fill_jug", "Fill a 1 gal jug to carry", { disabled: h2.safeGal < 1 && h2.tankGal < 1 && "No clean water" });
      if (tapRuns(state2)) add("collect_tap", "Collect tap water (2 gal, unsafe)");
      if (h2.toiletGal > 0) add("collect_toilet", "Take water from the toilet tanks");
      if (h2.rawGal > 0) {
        add("boil", "Boil 1 gal of water", { disabled: !canHeat(state2, 0.4) && "Light a fire or charge the battery", note: `${h2.rawGal.toFixed(1)} gal unsafe` });
        if (built(state2, "filter_station")) add("filter_water", "Filter 2 gal of water (no fuel)", { note: "10 min" });
        if (has2(state2, "water_tablets")) add("purify", "Purify 1 gal with a tablet (no fuel)", { note: "30 min" });
        add("drink_raw", "Drink water without boiling", { note: `${Math.round(RAW_WATER_SICK * 100)}% stomach bug`, risk: true });
      }
      const fuel = (h2.storage.firewood || 0) + (state2.carried.firewood || 0);
      add("add_wood", h2.fireHours > 0 ? "Add wood to the fire" : `Light a fire in the ${built(state2, "wood_stove") ? "wood stove" : "fireplace"}`, { disabled: fuel < 1 && "No firewood", note: `${fuel} bundles` });
      if (has2(state2, "generator")) {
        const gas = (h2.storage.gas_can || 0) + (state2.carried.gas_can || 0);
        const startP = gasStartChance(state2);
        add("run_generator", "Run the generator to charge the battery (2 h)", { disabled: gas < 1 && "No gas" || h2.batteryMax - h2.battery < 0.1 && "Battery is full", note: `${gas} gal${startP < 0.99 ? ` \xB7 old gas: ${Math.round(startP * 100)}% it starts` : ""}`, risk: startP < 0.99 });
      }
      add("walk_in", "Walk around your home (first person)", { note: "see what you built" });
      add("walk_out", "Step outside (3D streets)", { note: "walk the real streets near home" });
      if (h2.furniture > 0) add("break_furniture", "Break furniture for firewood (1 h)", { note: `${h2.furniture} left` });
      add("heater", h2.heaterOn ? "Turn off the electric heater" : "Turn on the electric heater", { disabled: !h2.heaterOn && h2.battery < 1 && "Battery too low" });
      const cookId = cookPick(state2);
      const food = !!cookId;
      const onlyDry = !food && COOK_ORDER().some((f) => (h2.storage[f] || 0) > 0 || (state2.carried[f] || 0) > 0);
      const cr = cookId ? eatRisk(state2, cookId, true) : 0;
      add("cook", "Cook a hot meal", { note: cookId ? `${itemName(cookId).toLowerCase()}${cr ? ` \xB7 ${Math.round(cr * 100)}% food poisoning` : ""} \xB7 warm and fed ${WARM_FED_HOURS} h` : void 0, risk: cr > 0, disabled: onlyDry && "Need water to cook" || !food && "No food to cook" || !canHeat(state2, 0.5) && "Light a fire or charge the battery" });
      if (p.wet) add("dry_clothes", "Change into dry clothes");
      if (!h2.fridgeOpened) add("fridge", "Open the fridge");
      if (Object.keys(state2.carried).some((k) => k !== "backpack" && k !== "flashlight")) add("store_all", "Put away everything you carry");
      if (state2.dog.stage === "visiting") {
        const fedToday = state2.dog.feedDays.includes(dayIndex(state2.time));
        const night = isNight(state2.time);
        add("feed_stray", "Leave food outside for the dog", { disabled: fedToday && "You fed it today" || night && "The dog comes only in the day" || !anyFood(state2) && "You have no food to give" });
      }
      add("house", "Search a house on your street", { disabled: nearbyHousesLeft(state2) <= 0 && "No more houses near here" });
    }
    if (loc.kind === "place") {
      const place2 = getPlace(loc.id);
      const cat = CATEGORIES[place2.cat];
      const ps = placeState(state2, place2);
      if (!ps.unlocked) add("force", "Force the locked door", { note: has2(state2, "pry_bar") ? "pry bar: sure to work" : `${oddsText(odds(state2, 12, forceBonus(state2), forceOpts(state2)))} \xB7 fail: 30% sprain`, risk: !has2(state2, "pry_bar") });
      else if (ps.zonesDone < ps.zones) {
        if (nextZone(ps, counterIndex(place2, ps)) === counterIndex(place2, ps) && !ps.counterOpen) {
          add("counter", `Open the ${cat.lockedZone.name}`, { note: has2(state2, "pry_bar") ? "pry bar: sure to work" : `${oddsText(odds(state2, cat.lockedZone.dc, forceBonus(state2), forceOpts(state2)))} \xB7 fail: 25% cut`, risk: !has2(state2, "pry_bar") });
        } else {
          const env = environment(state2, "work");
          const min = searchMinutes(state2, cat.zoneMinutes, env.dark);
          add("search", `Search the next ${cat.zoneName}`, { note: `${ps.zonesDone}/${ps.zones} done \xB7 ${formatDuration(min)}${env.dark && !hasLight(state2) ? " (dark, no light)" : ""}` });
        }
      } else add("search", "Nothing left to search", { disabled: "You searched all of it" });
      if (ps.unlocked) add("walk_in", "Walk inside (first person)", { note: "look for loot yourself" });
      add("house", "Search a house nearby", { disabled: nearbyHousesLeft(state2) <= 0 && "No more houses near here" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "house") {
      const hs = state2.houses[loc.id];
      const rooms = houseRooms(hs);
      const nextRoom = rooms.findIndex((_, i) => !zonesDoneList(hs, "roomsDone", "doneList").includes(i));
      if (nextRoom >= 0) add("room", `Search the ${rooms[nextRoom]}`, { note: `${hs.roomsDone}/${rooms.length} rooms` });
      else add("room", "All rooms searched", { disabled: "Nothing left" });
      add("walk_in", "Walk inside (first person)", { note: "look for loot yourself" });
      add("leave_house", "Leave the house");
    }
    if (loc.kind === "car") {
      const c = carHere(state2) || {};
      const hasAny2 = (ids) => ids.some((t) => has2(state2, t));
      add("car_search", c.searched ? "Glovebox and trunk: searched" : `Search the glovebox and trunk (${CAR_SEARCH_MIN} min)`, { disabled: c.searched && "Done" });
      add("car_siphon", c.siphoned ? "Gas tank: done" : `Siphon gas (${SIPHON_MIN} min)`, { disabled: c.siphoned && "Done" || !hasAny2(SIPHON_TOOLS) && "You need a garden hose or pipe and fittings", note: c.siphoned ? void 0 : "many tanks are dry" });
      add("car_battery", c.battery ? "Battery: taken" : `Take the 12 V battery (${BATTERY_MIN} min, 35 lb)`, { disabled: c.battery && "Done" || !hasAny2(WRENCH_TOOLS) && "You need a tool kit or multitool", note: c.battery ? void 0 : "adds storage to the home battery" });
      add("car_wire", c.wire ? "Wire and mirror: taken" : `Take wire and the mirror (${WIRE_MIN} min)`, { disabled: c.wire && "Done" || !hasAny2(["toolkit", "multitool", "knife"]) && "You need a knife or a tool" });
      add("walk_out", "Back to the street (3D)", { note: "walk on from the car" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "street") {
      add("walk_out", "Walk the streets (3D)", { note: "time passes as you walk" });
      add("go_home", "Walk home");
    }
    if (loc.kind === "wild") {
      const spot = spotHere(state2);
      if (spot?.kind === "fish") {
        const why = canFish(state2);
        add("fish", `Fish from the bank (${FISH_MINUTES / 60} h)`, { disabled: why, note: why ? void 0 : oddsText(fishOdds(state2)) });
      }
      if (spot?.kind === "hunt") {
        const methods = huntMethods(state2);
        if (!methods.length) add("hunt_bow", `Hunt (${HUNT_MINUTES / 60} h)`, { disabled: "You need a bow and arrows, or a rifle and rounds" });
        for (const m of methods) {
          const o = huntOdds(state2, m);
          const why = canHunt(state2, m);
          add(`hunt_${m}`, `Hunt with the ${m} (${HUNT_MINUTES / 60} h)`, { disabled: why, note: `${o.find}% find game \xB7 ${o.shot.pct}% hit a ${o.animal}${m === "rifle" ? " \xB7 loud" : ""}${isScared(state2) ? " \xB7 game is wary" : ""}`, risk: m === "rifle" });
        }
        const w = state2.wild?.snares?.[spot.id];
        if (w != null) {
          const hours = (state2.time - w) / 60;
          add("check_snare", "Check your snares", { disabled: hours < 12 && `Set ${Math.floor(hours)} h ago: wait for 12 h`, note: `set ${Math.floor(hours)} h ago` });
          add("take_snare", "Take up your snares");
        } else if (spot.game?.includes("rabbit")) {
          const why = canSetSnare(state2);
          add("set_snare", "Set snares for rabbits (30 min)", { disabled: why, note: why ? void 0 : "check after a night" });
        }
      }
      add("go_home", "Walk home");
    }
    add("rest", "Rest 1 hour");
    add("sleep", state2.location.kind === "home" ? `Sleep ${sleepWhere(state2)}\u2026` : state2.location.kind === "wild" ? "Sleep here on the ground\u2026" : state2.location.kind === "car" ? "Sleep in the car\u2026" : state2.location.kind === "street" ? "Sleep here by a wall\u2026" : "Sleep here on the floor\u2026");
    if (state2.dog.stage === "joined") {
      add("play_dog", `Play with ${state2.dog.name}`);
      if (state2.dog.sick) {
        const why = canTreatDog(state2);
        add("treat_dog", `Treat ${state2.dog.name} (antibiotics)`, { disabled: why, note: why ? void 0 : "1 course of antibiotics" });
      }
      if (loc.kind === "home") add("dog_follow", state2.dog.withPlayer ? `${state2.dog.name}: stay home` : `${state2.dog.name}: come with me`);
    }
    return acts;
  }
  function takeOffSlot(state2, slot) {
    if (slot === "back" && state2.player.worn?.back && !canTakeOffPack(state2)) {
      log(state2, "Your things will not fit in your pockets. Put some down before you take off the backpack.", "warn");
      return false;
    }
    const old = takeOff(state2.player, slot);
    if (!old) return false;
    addItem(state2.carried, old, 1);
    log(state2, `You take off the ${itemName(old).toLowerCase()}.`);
    advanceTime(state2, 2);
    return true;
  }
  function doAction(state2, id, arg) {
    if (state2.dead) return;
    switch (id) {
      case "rest":
        return rest(state2, 1);
      case "sleep":
        return sleep(state2, Number(arg) || 8);
      case "search":
        return searchZone(state2, arg);
      case "force":
        return forceEntry(state2);
      case "counter":
        return openCounter(state2);
      case "house":
        return enterNearbyHouse(state2);
      case "room":
        return searchRoom(state2, arg);
      case "walk_inside":
        return walkInside(state2, arg);
      // Garden and heat (engine garden.js and home.js rules; the time cost is here).
      case "garden_plant":
        if (state2.location.kind === "home" && plant(state2, String(arg))) advanceTime(state2, 30, "work");
        return;
      case "garden_water":
        if (state2.location.kind === "home" && waterGarden(state2) > 0) advanceTime(state2, 15, "work");
        return;
      case "garden_harvest":
        if (state2.location.kind === "home" && Object.keys(harvest(state2)).length) advanceTime(state2, 30, "work");
        return;
      case "sleep_spot":
        if (setSleepSpot(state2, String(arg))) log(state2, arg === "living" ? "You will sleep by the fire." : "You will sleep in the bedroom.");
        return;
      case "board_window": {
        if (state2.location.kind !== "home") return;
        const bag = (state2.home.storage.scrap_wood || 0) > 0 ? state2.home.storage : (state2.carried.scrap_wood || 0) > 0 ? state2.carried : null;
        if (!bag) {
          log(state2, "You need scrap wood to board up a window.");
          return;
        }
        if (!boardWindow(state2, String(arg))) return;
        addItem(bag, "scrap_wood", -1);
        log(state2, "You nail scrap wood over the broken window. Less cold gets in.", "good");
        advanceTime(state2, 30, "work");
        return;
      }
      case "door": {
        const [room, closed] = String(arg).split(":");
        if (state2.location.kind === "home" && setDoor(state2, room, closed === "1")) {
          log(state2, closed === "1" ? "You close the door." : "You open the door.");
          advanceTime(state2, 1);
        }
        return;
      }
      case "flashlight":
        return toggleFlashlight(state2);
      case "pickup":
        return pickUp(state2, arg);
      case "see_zone":
        return seeZone(state2, Number(arg));
      case "open_container":
        return openContainer(state2, String(arg));
      case "take_off":
        return takeOffSlot(state2, String(arg));
      case "leave_house":
        return leaveHouse(state2);
      case "go_home":
        return goHome(state2);
      case "go_place":
        return goToPlace(state2, arg);
      case "go_spot":
        return goToSpot(state2, arg);
      case "treat_dog": {
        const ok = treatDog(state2);
        if (ok) advanceTime(state2, 10);
        return;
      }
      case "go_car": {
        const [cid, la, lo] = String(arg).split("|");
        return goToCar(state2, cid, Number(la), Number(lo));
      }
      case "car_search":
        return searchCar(state2);
      case "car_siphon":
        return siphonGas(state2);
      case "car_battery":
        return takeCarBattery(state2);
      case "car_wire":
        return stripCarWire(state2);
      case "fish":
        return fish(state2);
      case "hunt_bow":
        return hunt(state2, "bow");
      case "hunt_rifle":
        return hunt(state2, "rifle");
      case "set_snare":
        return setSnare(state2);
      case "check_snare":
        return checkSnare(state2);
      case "take_snare":
        return takeUpSnare(state2);
      case "play_dog":
        return playWithDog(state2);
      case "dog_follow":
        return toggleDogFollow(state2);
      case "build":
        return workOnProject(state2, arg);
      default:
        return homeAction(state2, id);
    }
  }

  // src/engine/game.js
  function perform(state2, kind, a, b, c) {
    if (state2.dead) return;
    activity.begin(state2, [kind, a, b].filter((v) => v != null && typeof v !== "object").join(":"));
    try {
      run(state2, kind, a, b, c);
    } finally {
      activity.end(state2);
    }
  }
  function run(state2, kind, a, b, c) {
    switch (kind) {
      case "action":
        doAction(state2, a, b);
        break;
      case "use":
        useItem(state2, a, b, c);
        break;
      case "take":
        takeItem(state2, a, b);
        break;
      case "takeall":
        takeAll(state2);
        break;
      case "drop":
        dropItem(state2, a, b);
        break;
      case "namedog":
        nameDog(state2, a);
        break;
      default:
    }
    afterAction(state2);
  }
  function afterAction(state2) {
    const p = state2.player;
    if (!state2.dead && p.energy <= 0) {
      log(state2, "You are too tired to stay awake. You fall asleep where you are.", "warn");
      advanceTime(state2, 240, "sleep");
    }
  }

  // src/engine/worldgrid.js
  var WORLD_CELL_METERS = DEFAULT_CELL_METERS;
  var WORLD_GRID = createGrid({ origin: HOME, cellMeters: WORLD_CELL_METERS, radiusMiles: MAP_RADIUS_MILES });
  var cellKeyAt = (pos) => WORLD_GRID.cellAt(pos).key;

  // src/engine/streetwalk.js
  function walkState(state2) {
    if (!state2.streetWalk || typeof state2.streetWalk !== "object") state2.streetWalk = { m: 0, eventMiles: 0 };
    return state2.streetWalk;
  }
  function enterStreet(state2) {
    if (state2.dead) return null;
    const cell = cellKeyAt(state2.pos);
    state2.location = { kind: "street", cell };
    walkState(state2);
    return cell;
  }

  // src/engine/interior.js
  var T = 0.2;
  var HALL = {
    supermarket: { len: 18, front: 6, fixture: "shelf" },
    hardware: { len: 18, front: 5, fixture: "rack" },
    pharmacy: { len: 9, front: 5, fixture: "shelf" },
    outdoor: { len: 10, front: 5, fixture: "clothes" },
    convenience: { len: 6, front: 4, fixture: "shelf" },
    gas: { len: 5, front: 4, fixture: "shelf" }
  };
  var HOUSE_FURNITURE = {
    kitchen: ["counter", "fridge", "table"],
    "living room": ["sofa", "table", "cabinet"],
    bedroom: ["bed", "dresser"],
    bathroom: ["tub", "cabinet"],
    "second bedroom": ["bed", "dresser"],
    garage: ["rack", "bench"]
  };
  function buildInterior(cat, key, zones, opts = {}) {
    const r = mulberry32(hashString(`interior:${key}`));
    const plan = HALL[cat] ? hallPlan(cat, zones, r) : roomsPlan(cat, zones, r, opts);
    plan.cat = cat;
    plan.dark = !!CATEGORIES[cat]?.dark;
    addDebris(plan, r);
    plan.exposed = exposure(cat, key, plan);
    return plan;
  }
  var EXPOSED_CHANCE = { house: 0.12, hardware: 0.15, fire: 0.1 };
  function exposure(cat, key, plan) {
    const r = mulberry32(hashString(`exposed:${key}`));
    if (r() >= (EXPOSED_CHANCE[cat] ?? 0.1)) return null;
    const { w, d } = plan.size;
    if (r() < 0.6) return { kind: "window", x: (r() - 0.5) * w * 0.6, z: -0.2 };
    return { kind: "roof", x: (r() - 0.5) * w * 0.4, z: -d * (0.35 + r() * 0.4), w: 1.6 + r() * 1.4, d: 1.4 + r() * 1.2 };
  }
  function wallBox(x1, z1, x2, z2) {
    return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: Math.max(T, Math.abs(x2 - x1)), d: Math.max(T, Math.abs(z2 - z1)) };
  }
  function outerWalls(W, D) {
    const h2 = W / 2;
    return [
      wallBox(-h2, 0, -1, 0),
      wallBox(1, 0, h2, 0),
      // front, with door gap
      wallBox(-h2, -D, h2, -D),
      // back
      wallBox(-h2, 0, -h2, -D),
      wallBox(h2, 0, h2, -D)
      // sides
    ];
  }
  function hallPlan(cat, zones, r) {
    const cfg = HALL[cat];
    const counter = !!CATEGORIES[cat].lockedZone;
    const aisles = counter ? zones - 1 : zones;
    const AISLE = 2.4;
    const SHELF = 1;
    const W = Math.max(8, aisles * AISLE + (aisles + 1) * SHELF + 6);
    const back = counter ? 5 : 3;
    const D = cfg.front + cfg.len + back;
    const plan = { kind: "hall", size: { w: W, d: D, h: cat === "convenience" || cat === "gas" ? 3 : 5 }, walls: outerWalls(W, D), fixtures: [], spots: [], bodies: [], debris: [] };
    const rowZ = -(cfg.front + cfg.len / 2);
    const total = aisles * AISLE + (aisles + 1) * SHELF;
    const mid = Math.floor((aisles - 1) / 2);
    let x = -(mid * (SHELF + AISLE) + SHELF + AISLE / 2);
    for (let i = 0; i <= aisles; i++) {
      const cx = x + SHELF / 2;
      const tipped = cat !== "gas" && cat !== "convenience" && r() < 0.08;
      plan.fixtures.push({ type: cfg.fixture, x: cx, z: rowZ, w: SHELF, d: cfg.len, h: cfg.fixture === "clothes" ? 1.5 : 2, leftZone: i - 1 >= 0 ? i - 1 : null, rightZone: i < aisles ? i : null, tipped, solid: true });
      if (cfg.fixture === "shelf" && !tipped) plan.fixtures.push({ type: "endcap", x: cx, z: rowZ + cfg.len / 2 + 0.28, w: SHELF, d: 0.55, h: 1.7, solid: true });
      if (i < aisles) {
        const ax = cx + SHELF / 2 + AISLE / 2;
        plan.spots.push({ zone: i, x: ax, z: rowZ, label: `${CATEGORIES[cat].zoneName} ${i + 1}`, area: { x1: ax - AISLE / 2, x2: ax + AISLE / 2, z1: rowZ - cfg.len / 2 - 0.5, z2: rowZ + cfg.len / 2 + 0.5 } });
      }
      x += SHELF + AISLE;
    }
    const nReg = Math.max(1, Math.min(4, Math.floor(W / 6)));
    for (let i = 0; i < nReg; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const k = Math.floor(i / 2);
      plan.fixtures.push({ type: "checkout", x: side * (2.6 + k * 2.6), z: -cfg.front / 2, w: 0.9, d: 2.2, h: 1, solid: true });
    }
    if (cat === "supermarket") {
      plan.fixtures.push({ type: "coolers", x: 0, z: -D + 0.7, w: W - 2, d: 1, h: 2.1, solid: true });
      for (let i = 0; i < 3; i++) plan.debris.push({ kind: "cart", x: (r() - 0.5) * (W - 3), z: -1.5 - r() * (cfg.front - 2.5), rot: r() * 6.28 });
    }
    if (counter) {
      const lz2 = CATEGORIES[cat].lockedZone;
      const cz = -D + 2.2;
      plan.fixtures.push({ type: "rx_counter", x: 0, z: cz, w: W - 4, d: 0.9, h: 1.1, solid: true });
      plan.fixtures.push({ type: "gate", x: 0, z: cz + 0.6, w: W - 4, d: 0.1, h: 2.6, zone: zones - 1, solid: false });
      plan.spots.push({ zone: zones - 1, x: 0, z: cz + 1.4, label: lz2.name, counter: true });
    }
    plan.exit = { x: 0, z: 0.6 };
    plan.start = { x: 0, z: -1.2, yaw: 0 };
    plan.windows = "front";
    return plan;
  }
  function roomsPlan(cat, zones, r, opts) {
    const house = cat === "house";
    const RW = house ? 4.2 : 4.6;
    const RD = house ? 4.2 : 4.6;
    const HALLW = house ? 1.6 : 2.4;
    const rows = Math.ceil(zones / 2);
    const ENTRY = house ? 2.2 : 3.4;
    const W = HALLW + 2 * RW;
    const D = ENTRY + rows * RD;
    const plan = { kind: "rooms", size: { w: W, d: D, h: house ? 2.6 : 3 }, walls: outerWalls(W, D), fixtures: [], spots: [], bodies: [], debris: [] };
    const hx = HALLW / 2;
    const DOOR = 1.1;
    const names = house ? Array.isArray(opts.rooms) && opts.rooms.length === zones ? opts.rooms : HOUSE_ROOMS : null;
    for (let i = 0; i < zones; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z1 = -(ENTRY + row * RD);
      const z2 = z1 - RD;
      const zc = (z1 + z2) / 2;
      const xin = side * hx;
      const xout = side * (hx + RW);
      plan.walls.push(wallBox(xin, z1, xin, zc + DOOR / 2), wallBox(xin, zc - DOOR / 2, xin, z2));
      if (row === 0) plan.walls.push(wallBox(xin, z1, xout, z1));
      plan.walls.push(wallBox(xin, z2, xout, z2));
      const rcx = (xin + xout) / 2;
      const name = names ? names[i] : `${CATEGORIES[cat].zoneName} ${i + 1}`;
      plan.spots.push({ zone: i, x: xin + side * 1, z: zc, label: name, area: { x1: Math.min(xin, xout), x2: Math.max(xin, xout), z1: z2, z2: z1 } });
      furnishRoom(plan, cat, name, i, { cx: rcx, cz: zc, side, RW, RD, xout }, r, opts);
    }
    if (zones % 2 === 1) {
      const z1 = -(ENTRY + (rows - 1) * RD);
      plan.walls.push(wallBox(hx, z1, hx, z1 - RD));
      plan.fixtures.push({ type: "cabinet", x: hx + 0.4, z: z1 - RD / 2, w: 0.6, d: 1.2, h: 1.8, solid: true });
    }
    if (cat === "clinic" || cat === "hospital") plan.fixtures.push({ type: "desk", x: -hx - RW + 1.6, z: -ENTRY / 2, w: 2.4, d: 0.8, h: 1.1, solid: true });
    if (cat === "fire") plan.fixtures.push({ type: "bench", x: hx + 1.5, z: -ENTRY / 2, w: 2.4, d: 0.5, h: 0.5, solid: true });
    plan.exit = { x: 0, z: 0.6 };
    plan.start = { x: 0, z: -1, yaw: 0 };
    plan.windows = "rooms";
    return plan;
  }
  var ROOM_WORDS = [
    [/bed/, "bedroom"],
    [/bath|toilet|wash/, "bathroom"],
    [/kitchen/, "kitchen"],
    [/living|family|lounge|den/, "living room"],
    [/garage|shop|utility|laundry|storage/, "garage"]
  ];
  function houseFurniture(name) {
    const n = String(name).toLowerCase();
    const base2 = n.replace(/\s*\d+$/, "");
    const word = ROOM_WORDS.find(([re]) => re.test(n));
    return HOUSE_FURNITURE[n] || HOUSE_FURNITURE[base2] || word && HOUSE_FURNITURE[word[1]] || ["cabinet"];
  }
  function furnishRoom(plan, cat, name, zone, room, r, opts) {
    const { cx, cz, side, RW, RD, xout } = room;
    const wallX = xout - side * 0.55;
    const zMin = cz - RD / 2 + 0.15;
    const zMax = cz + RD / 2 - 0.15;
    const hits = (x, z, w, d) => plan.fixtures.some((f) => f.zone === zone && f.solid && Math.abs(x - f.x) < (w + f.w) / 2 - 0.02 && Math.abs(z - f.z) < (d + f.d) / 2 - 0.02);
    const put = (type, x, z, w, d, h2, extra = {}) => {
      let zz = z;
      if (hits(x, zz, w, d)) {
        const tries = [];
        for (let k = 1; k <= 12; k++) tries.push(z + k * 0.25, z - k * 0.25);
        zz = tries.find((t) => t - d / 2 >= zMin && t + d / 2 <= zMax && !hits(x, t, w, d));
        if (zz == null) return;
      }
      plan.fixtures.push({ type, x, z: zz, w, d, h: h2, zone, solid: true, ...extra });
    };
    let items;
    if (cat === "house") items = houseFurniture(name);
    else if (cat === "hospital") items = ["bed", "bed", "cart"];
    else if (cat === "clinic") items = ["bed", "cabinet"];
    else items = zone === 0 ? ["locker", "locker", "bench"] : ["bed", "locker"];
    let slot = 0;
    for (const it of items) {
      const zz = cz + (slot === 0 ? RD / 4 : slot === 1 ? -RD / 4 : 0);
      slot += 1;
      if (it === "bed") {
        put("bed", cx + side * 0.6, zz, 2, 1, 0.6);
        const bodyHere = cat === "hospital" || cat === "clinic" ? r() < 0.45 : cat === "house" && opts.body && slot === 1 && plan.bodies.length === 0 && /bed/.test(String(name).toLowerCase());
        if (bodyHere) plan.bodies.push({ x: cx + side * 0.6, z: zz, y: 0.6, rot: 0 });
      } else if (it === "fridge") put("fridge", wallX, cz - RD / 3, 0.8, 0.8, 1.8);
      else if (it === "counter") put("counter", wallX, cz + RD / 6, 0.7, RD * 0.6, 0.95);
      else if (it === "sofa") put("sofa", wallX, zz, 0.9, 2, 0.8);
      else if (it === "tub") put("tub", wallX, zz, 0.8, 1.7, 0.6);
      else if (it === "rack") put("rack", wallX, zz, 0.6, 2.2, 1.9);
      else if (it === "locker") put("locker", wallX, zz, 0.5, 1.6, 1.9);
      else if (it === "dresser") put("dresser", wallX, zz, 0.5, 1.2, 1);
      else if (it === "cart") put("cart", cx - side * 0.6, zz, 0.6, 0.9, 1);
      else if (it === "table") put("table", cx, zz, 1.2, 1.2, 0.75);
      else if (it === "bench") put("bench", wallX, zz, 0.6, 2, 0.9);
      else put("cabinet", wallX, zz, 0.6, 1, 1.4);
    }
  }
  function addDebris(plan, r) {
    const { w, d } = plan.size;
    const n = Math.round(w * d / (plan.kind === "hall" ? 10 : 7));
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * (w - 1);
      const z = -0.8 - r() * (d - 1.6);
      if (Math.abs(x) < 1.2 && z > -2.5) continue;
      const kind = r() < 0.5 ? "box" : r() < 0.6 ? "can" : "paper";
      plan.debris.push({ kind, x, z, s: 0.15 + r() * 0.35, rot: r() * 6.28 });
    }
  }
  var HOME_PROJECT_SLOTS = {
    wood_stove: { room: "living room", slot: "A", w: 0.9, d: 0.9, h: 1 },
    insulate_living: { room: "living room", slot: "W", w: 3, d: 0.12, h: 2.2 },
    led_lights: { room: "living room", slot: "C", w: 1.4, d: 0.3, h: 0.08 },
    filter_station: { room: "kitchen", slot: "A", w: 0.7, d: 0.6, h: 1.5 },
    sealed_store: { room: "kitchen", slot: "B", w: 1, d: 0.6, h: 1 },
    rocket_stove: { room: "garage", slot: "A", w: 0.6, d: 0.6, h: 0.8 },
    rain_barrels: { room: "garage", slot: "B", w: 1.4, d: 0.7, h: 1.1 },
    second_battery: { room: "garage", slot: "W", w: 0.6, d: 0.3, h: 0.8, dx: 0.75 },
    sick_room: { room: "second bedroom", slot: "A", w: 1, d: 0.9, h: 1.9 },
    med_cabinet: { room: "bathroom", slot: "A", w: 0.6, d: 0.3, h: 0.8, y: 1 }
  };
  function buildHome(built2) {
    const r = mulberry32(hashString("interior:home"));
    const plan = roomsPlan("house", HOUSE_ROOMS.length, r, {});
    plan.cat = "house";
    plan.home = true;
    plan.dark = false;
    plan.exposed = null;
    plan.projects = [];
    const roomOf = (name) => plan.spots.find((s) => s.label === name);
    for (const [id, s] of Object.entries(HOME_PROJECT_SLOTS)) {
      const sp = roomOf(s.room);
      if (!sp) continue;
      const a = sp.area;
      const side = sp.x > 0 ? 1 : -1;
      const xin = side > 0 ? a.x1 : a.x2;
      const cx = (a.x1 + a.x2) / 2;
      let x;
      let z;
      if (s.slot === "A" || s.slot === "B") {
        x = xin + side * (s.w / 2 + 0.15);
        const gap = s.y ? 0.02 : 0.15;
        z = s.slot === "A" ? a.z2 - s.d / 2 - gap : a.z1 + s.d / 2 + gap;
      } else if (s.slot === "W") {
        x = cx + (s.dx || 0) * side;
        z = a.z1 + s.d / 2 + 0.02;
      } else {
        x = cx;
        z = (a.z1 + a.z2) / 2;
      }
      const isBuilt = !!built2(id);
      const flat = s.slot === "W" || s.slot === "C";
      const f = { type: "proj", proj: id, built: isBuilt, x, z, w: s.w, d: s.d, h: s.h, y: s.slot === "C" ? 2.45 : s.y || 0, zone: sp.zone, solid: isBuilt && !flat && !s.y };
      plan.fixtures.push(f);
      plan.projects.push({ id, x, z, room: s.room, built: isBuilt, y: f.y, h: s.h });
    }
    const g = roomOf("garage");
    if (g) {
      const a = g.area;
      plan.fixtures.push({ type: "proj", proj: "home_battery", built: true, x: (a.x1 + a.x2) / 2 + 0.05 * (g.x > 0 ? 1 : -1), z: a.z1 + 0.1, w: 0.5, d: 0.16, h: 0.7, y: 0, zone: g.zone, solid: true });
    }
    return plan;
  }

  // src/engine/save.js
  var GAME_MIGRATIONS = { 2: (s) => s };
  function parseSave(raw) {
    const st = JSON.parse(raw);
    if (!st || !st.player || !st.home || !Number.isInteger(st.version) || st.version < 1) throw new Error("Not a Last Light save file");
    if (st.version > SAVE_VERSION) throw new Error(`This save is from a newer game (v${st.version}). Update the game first.`);
    for (const k of ["wild", "cars"]) if (!st[k] || typeof st[k] !== "object") st[k] = {};
    if (!st.streetWalk || typeof st.streetWalk !== "object") st.streetWalk = { m: 0, eventMiles: 0 };
    return migrate(st, { version: SAVE_VERSION, gameMigrations: GAME_MIGRATIONS, systems: gameSystems() });
  }

  // src/bridge/api.js
  var state = null;
  var gridPos = { pack: {}, here: {} };
  var out = (v) => JSON.stringify(v);
  var need = () => {
    if (!state) throw new Error("No game: call LL.newGame or LL.load first");
  };
  function grid(bag, cols, rows, saved) {
    const L = layoutGrid(tilesFor(bag), cols, rows, saved);
    return { cols: L.cols, rows: L.rows, height: L.height, overflow: L.overflow, tiles: L.tiles };
  }
  var hereRowsOf = (here) => Math.max(4, Math.ceil(Object.keys(here).length / 2));
  function layoutOf(which) {
    if (which === "pack") {
      const { cols, rows } = packSize(state);
      return grid(gridBag(state), cols, rows, gridPos.pack);
    }
    const here = hereBag(state);
    return grid(here, GRID_COLS, hereRowsOf(here), gridPos.here);
  }
  var other = (which) => which === "pack" ? "here" : "pack";
  function place(which, key, x, y, rot) {
    const L = layoutOf(which);
    const t = L.tiles.find((e) => e.key === key);
    if (!t) return false;
    const turn = !!rot !== !!t.rot;
    const w = turn ? t.h : t.w;
    const h2 = turn ? t.w : t.h;
    if (!fitsAt(L, key, x, y, w, h2)) return false;
    gridPos[which][key] = [x, y, !!rot];
    return true;
  }
  function view() {
    need();
    const p = state.player;
    const { cols, rows } = packSize(state);
    const here = hereBag(state);
    const hereRows = hereRowsOf(here);
    const ids = /* @__PURE__ */ new Set([...Object.keys(state.carried), ...Object.keys(here)]);
    return {
      time: state.time,
      clock: formatClock(state.time),
      date: formatDate(state.time),
      dead: state.dead || null,
      needs: { food: p.food, water: p.water, warmth: p.warmth, energy: p.energy, health: p.health, morale: p.morale },
      stages: Object.fromEntries(["food", "water", "warmth", "energy", "health", "morale"].map((k) => [k, statStage(k, p[k])])),
      risks: risks(state),
      location: { ...state.location, label: locationLabel(state) },
      weather: state.weather || null,
      light: { has: (state.carried.flashlight || 0) > 0, on: hasLight(state), hours: p.lightHours },
      // flashlight (QA H9)
      fire: state.home.fireHours || 0,
      // hours the fire at home still burns (sound, light)
      pack: { ...grid(gridBag(state), cols, rows, gridPos.pack), ...packUse(state) },
      here: grid(here, GRID_COLS, hereRows, gridPos.here),
      uses: Object.fromEntries([...ids].map((id) => [id, itemUses(state, id)])),
      actions: listActions(state).map(({ id, label, disabled, note }) => ({ id, label, disabled: disabled || false, note: note || "" })),
      log: (state.log || []).slice(-8)
    };
  }
  var HOUSE_KINDS = [0, 3];
  var newLines = (n0) => state.log.slice(n0).map((e) => e.text);
  var isInside = () => state.location.kind === "house" || state.location.kind === "home";
  function roomPlan() {
    const loc = state.location;
    if (loc.kind === "house") {
      const hs = state.houses[loc.id];
      const rooms = houseRooms(hs);
      return buildInterior("house", loc.id, rooms.length, { body: !!hs?.body, rooms });
    }
    return buildHome((id) => built(state, id));
  }
  function roomBoxes(plan) {
    const { w: W, d: D, h: H } = plan.size;
    const box = (kind, x, z, y0, w, h2, d, solid = true) => ({ kind, x, z, y0, w, h: h2, d, solid });
    const out2 = [box("floor", 0, -D / 2, -0.1, W + 0.2, 0.1, D + 0.2), box("ceiling", 0, -D / 2, H, W + 0.2, 0.1, D + 0.2)];
    for (const b of plan.walls) out2.push(box("wall", b.x, b.z, 0, b.w, H, b.d));
    const DH = Math.min(2.2, H);
    out2.push(box("door", 0, 0, 0, 2, DH, 0.1));
    out2.push(box("frame", -1, -0.06, 0, 0.12, DH, 0.08), box("frame", 1, -0.06, 0, 0.12, DH, 0.08));
    out2.push(box("frame", 0, -0.06, DH - 0.1, 2.12, 0.12, 0.08), box("frame", 0.75, -0.09, 1, 0.14, 0.05, 0.06));
    if (H > DH) out2.push(box("wall", 0, 0, DH, 2, H - DH, 0.1));
    for (const f of plan.fixtures) {
      const solid = f.solid !== false;
      if (f.tipped) out2.push(box("fixture", f.x, f.z, 0, f.h, f.w, f.d, solid));
      else out2.push(box("fixture", f.x, f.z, f.y || 0, f.w, f.h ?? 1, f.d, solid));
    }
    return { size: plan.size, boxes: out2 };
  }
  var CLOCK_MODES = /* @__PURE__ */ new Set(["rest", "walk", "work", "heavy"]);
  var KEEPS = /* @__PURE__ */ new Set(["home", "house", "place"]);
  function noDrop() {
    if (KEEPS.has(state.location.kind)) return false;
    log(state, "There is nowhere safe to put things down on the street. Keep it in your pack.");
    return true;
  }
  var LL = {
    setPlaces(src) {
      const win = {};
      new Function("window", src)(win);
      setPlaces(win.LL_PLACES || []);
      return out((win.LL_PLACES || []).length);
    },
    newGame(seed) {
      state = newGame(Number(seed));
      gridPos = { pack: {}, here: {} };
      return out(view());
    },
    act(kind, a, b, c) {
      need();
      if (kind === "drop" && noDrop()) return out(view());
      perform(state, kind, a ?? void 0, b ?? void 0, c ?? void 0);
      return out(view());
    },
    // mode: what the player did in that time (game/movemath.py activity): rest, walk, work or heavy (run);
    // metres: walked in that time; counts in stats.miles (no more than a fast run: 10 m/s).
    advance(minutes, mode, metres) {
      need();
      if (state.dead) return out(view());
      const n = Number(minutes), m = Number(metres);
      if (Number.isFinite(m) && m > 0 && m <= n * 600) state.stats.miles += m / 1609.344;
      advanceTime(state, n, CLOCK_MODES.has(mode) ? mode : "rest");
      return out(view());
    },
    view() {
      return out(view());
    },
    // A street door: d = {id, kind, street, place, home}. Houses use the web game's rules.
    door(json) {
      need();
      const d = JSON.parse(json);
      const n0 = state.log.length;
      let visited = false;
      if (state.dead) return out({ inside: false, visited: false, text: [] });
      if (d.home) {
        state.location = { kind: "home" };
      } else if (HOUSE_KINDS.includes(d.kind) && !d.place && !d.name) {
        const id = `b:${d.id}`;
        visited = !!state.houses[id];
        const lock = houseLock(state, id);
        if (lock && lock.locked) {
          if (!d.how) return out({ inside: false, visited: false, locked: true, kick: lock.kick, text: ["The door is locked."] });
          if (!forceHouseDoor(state, d.how)) return out({ inside: false, visited: false, locked: true, kick: houseLock(state, id).kick, text: newLines(n0) });
        } else if (lock) {
          log(state, LOCK_TEXT[lock.how]);
        }
        enterHouse(state, id, d.street ? `House on ${d.street}` : "House", null, { walkMinutes: 1, rooms: d.rooms, unlocked: !!lock });
      } else {
        return out({ inside: false, visited: false, text: ["The door is locked."] });
      }
      gridPos.here = {};
      return out({ inside: isInside() && !state.dead, visited, text: newLines(n0) });
    },
    room() {
      need();
      return out(roomBoxes(roomPlan()));
    },
    // Rooms of the house you are in: {rooms: [names], done: [indices]}, or null (not in a house).
    rooms() {
      need();
      return out(houseSearch(state));
    },
    // Search room i of the house: {ok, text: new log lines, found: {item: count}}.
    search(i) {
      need();
      const n0 = state.log.length;
      delete state.lastFound;
      perform(state, "action", "room", Number(i));
      const found = state.lastFound || {};
      delete state.lastFound;
      return out({ ok: state.log.length > n0, text: newLines(n0), found });
    },
    // The player is on the street (start of the game, or a save made outside the 3D insides).
    outside() {
      need();
      if (state.location.kind !== "house") {
        enterStreet(state);
        gridPos.here = {};
      }
      return out(view());
    },
    visited(id) {
      need();
      return out(!!state.houses[`b:${id}`]);
    },
    leave() {
      need();
      const n0 = state.log.length;
      if (state.location.kind === "house") leaveHouse(state);
      enterStreet(state);
      gridPos.here = {};
      return out({ inside: false, text: newLines(n0) });
    },
    // ---------- animals (design/animals.md) ----------
    kinds() {
      return out(KINDS);
    },
    // json: {"i_j": 64 land letters} of the cells near the player.
    animals(json) {
      need();
      return out(animalsNear(state, JSON.parse(json)));
    },
    meet(id, n) {
      need();
      return out(meet(state, id, Number(n) || 1));
    },
    bite(id) {
      need();
      return out(bite(state, id));
    },
    strike(json) {
      need();
      return out(strike(state, JSON.parse(json)));
    },
    clean(id) {
      need();
      return out(cleanBody(state, id));
    },
    pet(id) {
      need();
      return out(petHere(state, id ?? null));
    },
    petDo(what, json) {
      need();
      return out(petDo(state, what, JSON.parse(json || "{}")));
    },
    move(which, key, x, y, rot) {
      need();
      const ok = place(which, key, x, y, rot);
      return out({ ok, ...view() });
    },
    // Drag from one grid to the other: drop (pack -> here) or take (here -> pack), then place it.
    transfer(from, key, x, y, rot) {
      need();
      const t = layoutOf(from).tiles.find((e) => e.key === key);
      if (!t) return out({ ok: false, ...view() });
      if (from === "pack" && noDrop()) return out({ ok: false, ...view() });
      const to = other(from);
      const before = new Set(layoutOf(to).tiles.filter((e) => e.id === t.id).map((e) => e.key));
      perform(state, from === "pack" ? "drop" : "take", t.id, t.q);
      delete gridPos[from][key];
      const added = layoutOf(to).tiles.filter((e) => e.id === t.id && !before.has(e.key));
      const ok = added.length > 0;
      if (ok && x != null) place(to, added[0].key, x, y, rot);
      return out({ ok, ...view() });
    },
    setGridPos(which, json) {
      gridPos[which] = JSON.parse(json || "{}");
      return out(view());
    },
    items() {
      return out(Object.fromEntries(Object.keys(ITEMS).map((id) => [id, { name: itemName(id), kind: ITEMS[id].kind, ...sizeOf(id) }])));
    },
    save() {
      need();
      return JSON.stringify({ game: state, gridPos });
    },
    load(text) {
      const d = JSON.parse(text);
      state = parseSave(JSON.stringify(d.game ?? d));
      gridPos = d.gridPos || { pack: {}, here: {} };
      return out(view());
    }
  };
  globalThis.LL = LL;
  var api_default = LL;
})();
