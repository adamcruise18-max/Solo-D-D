// Data for procedural houses (design/house-generation.md, schema design/house-dna-schema.md).
// Content only: the rules that use it are in src/engine/housedna.js.
// Weights are relative numbers. Change them here to tune the area.

// Eras: style weights for houses of that time in the Portland west side suburbs.
export const ERAS = {
  '1900-1945': { from: 1905, to: 1945, styles: { craftsman: 35, bungalow: 30, cottage: 15, traditional: 10, farmhouse: 10 } },
  '1946-1964': { from: 1946, to: 1964, styles: { ranch: 45, cape_cod: 15, mid_century: 15, bungalow: 10, traditional: 15 } },
  '1965-1980': { from: 1965, to: 1980, styles: { ranch: 45, split_level: 25, traditional: 15, contemporary: 10, mid_century: 5 } },
  '1981-1999': { from: 1981, to: 1999, styles: { traditional: 35, contemporary: 20, ranch: 20, split_level: 10, craftsman: 10, colonial: 5 } },
  '2000-2025': { from: 2000, to: 2024, styles: { craftsman: 30, contemporary: 20, modern: 15, farmhouse: 15, traditional: 20 } },
};

// Era odds by street pattern (no year-built data yet: see design/house-generation.md, question 2).
export const STREET_ERAS = {
  culdesac: { '1965-1980': 45, '1981-1999': 40, '2000-2025': 10, '1946-1964': 5 },   // Court, Place, Circle, Loop, Lane, Terrace, Way
  grid: { '1946-1964': 30, '1965-1980': 40, '1981-1999': 20, '2000-2025': 5, '1900-1945': 5 },   // Street, Avenue, Road
  none: { '1965-1980': 40, '1981-1999': 35, '1946-1964': 15, '2000-2025': 10 },
};
export const CULDESAC = /\b(court|place|circle|loop|lane|terrace|way)\b/i;

// Neighbourhood mix (Adam's spec): share of houses that follow the street template, and outliers.
export const NEIGHBOURHOOD = { inherit: 0.55, remodeled: 0.10, outlier: 0.05 };

// Styles. stories: allowed storey counts. roofs: roof types that fit (map data decides gable,
// hip or flat). split: can be split-level. garage: odds of attached/carport/none.
export const STYLES = {
  ranch: { stories: [1], roofs: ['gable', 'hip', 'cross_gable', 'cross_hip'], pitch: [18, 26], overhang: 0.5, materials: { siding_lap_wood: 30, siding_t111: 25, siding_lap_vinyl: 20, brick_veneer: 15, siding_batten: 10 }, windows: ['slider', 'single_hung', 'picture'], entrance: 'recessed', decoration: [0.1, 0.35], symmetry: 'asymmetric', garage: { attached: 70, carport: 15, none: 15 } },
  split_level: { stories: [2], split: true, roofs: ['gable', 'hip', 'cross_gable'], pitch: [18, 26], overhang: 0.55, materials: { siding_t111: 30, siding_lap_wood: 30, siding_lap_vinyl: 20, brick_veneer: 20 }, windows: ['slider', 'single_hung'], entrance: 'stoop', decoration: [0.1, 0.3], symmetry: 'asymmetric', garage: { attached: 85, none: 15 } },
  traditional: { stories: [1, 2], roofs: ['gable', 'hip', 'cross_gable', 'cross_hip'], pitch: [24, 34], overhang: 0.4, materials: { siding_lap_vinyl: 35, siding_lap_wood: 45, brick_veneer: 20 }, windows: ['double_hung', 'single_hung'], entrance: 'covered_stoop', decoration: [0.3, 0.6], symmetry: 'near', garage: { attached: 85, none: 15 } },
  craftsman: { stories: [1, 2], roofs: ['gable', 'cross_gable'], pitch: [22, 32], overhang: 0.7, materials: { siding_lap_wood: 60, siding_shingle: 25, stone_veneer: 15 }, windows: ['double_hung', 'casement'], entrance: 'covered_porch', decoration: [0.5, 0.85], symmetry: 'asymmetric', garage: { attached: 60, detached: 25, none: 15 } },
  bungalow: { stories: [1], roofs: ['gable', 'hip', 'cross_gable'], pitch: [22, 30], overhang: 0.6, materials: { siding_lap_wood: 50, siding_shingle: 30, stucco: 20 }, windows: ['double_hung'], entrance: 'covered_porch', decoration: [0.4, 0.7], symmetry: 'near', garage: { detached: 45, none: 40, carport: 15 } },
  cottage: { stories: [1, 2], roofs: ['gable', 'cross_gable'], pitch: [30, 42], overhang: 0.3, materials: { siding_shingle: 40, siding_lap_wood: 40, stucco: 20 }, windows: ['double_hung', 'casement'], entrance: 'covered_stoop', decoration: [0.5, 0.8], symmetry: 'asymmetric', garage: { none: 55, detached: 30, carport: 15 } },
  cape_cod: { stories: [2], roofs: ['gable'], pitch: [38, 45], overhang: 0.25, materials: { siding_lap_wood: 45, siding_shingle: 30, siding_lap_vinyl: 25 }, windows: ['double_hung'], entrance: 'stoop', decoration: [0.35, 0.6], symmetry: 'symmetric', garage: { attached: 40, detached: 30, none: 30 } },
  mid_century: { stories: [1], roofs: ['gable', 'flat', 'shed', 'butterfly'], pitch: [8, 16], overhang: 0.9, materials: { siding_batten: 30, siding_lap_wood: 25, brick_veneer: 25, siding_t111: 20 }, windows: ['picture', 'slider', 'clerestory'], entrance: 'recessed', decoration: [0.15, 0.4], symmetry: 'asymmetric', garage: { carport: 40, attached: 45, none: 15 } },
  contemporary: { stories: [1, 2], roofs: ['gable', 'shed', 'flat', 'cross_gable'], pitch: [14, 30], overhang: 0.5, materials: { siding_t111: 30, siding_lap_wood: 50, stucco: 20 }, windows: ['slider', 'casement', 'picture'], entrance: 'recessed', decoration: [0.15, 0.4], symmetry: 'asymmetric', garage: { attached: 90, none: 10 } },
  modern: { stories: [1, 2], roofs: ['flat', 'shed', 'butterfly', 'gable'], pitch: [4, 14], overhang: 0.3, materials: { siding_lap_wood: 35, metal_panel: 25, stucco: 25, siding_batten: 15 }, windows: ['casement', 'picture', 'clerestory'], entrance: 'recessed', decoration: [0.05, 0.25], symmetry: 'asymmetric', garage: { attached: 80, none: 20 } },
  farmhouse: { stories: [1, 2], roofs: ['gable', 'cross_gable'], pitch: [30, 42], overhang: 0.4, materials: { siding_batten: 45, siding_lap_wood: 55 }, windows: ['double_hung', 'casement'], entrance: 'covered_porch', decoration: [0.35, 0.65], symmetry: 'near', garage: { attached: 70, detached: 20, none: 10 } },
  colonial: { stories: [2], roofs: ['gable', 'hip'], pitch: [30, 40], overhang: 0.3, materials: { siding_lap_vinyl: 40, siding_lap_wood: 30, brick_veneer: 30 }, windows: ['double_hung'], entrance: 'portico', decoration: [0.45, 0.75], symmetry: 'symmetric', garage: { attached: 80, none: 20 } },
};

// Wall materials: keys are the texture contract (art/textures/dna-materials.json; fibre-cement lap
// looks like painted wood lap, so it uses siding_lap_wood). era: first year it is common. cost: 1 cheap .. 3 dear.
export const MATERIALS = {
  siding_lap_wood: { era: 1900, cost: 2 },
  siding_lap_vinyl: { era: 1975, cost: 1 },
  siding_t111: { era: 1965, cost: 1 },
  siding_shingle: { era: 1900, cost: 3 },
  brick_veneer: { era: 1946, cost: 3 },
  stone_veneer: { era: 1990, cost: 3 },
  stucco: { era: 1920, cost: 2 },
  siding_batten: { era: 1900, cost: 2 },
  metal_panel: { era: 2005, cost: 3 },
  concrete: { era: 1950, cost: 2 },
};
// Materials that go well as a lower band or entry accent on a main material.
export const ACCENTS = ['brick_veneer', 'stone_veneer', 'siding_shingle', 'siding_batten'];

// Roof types. data: the map roof code they fit (0 flat, 1 gabled, 2 hipped).
export const ROOFS = {
  gable: { data: 1 }, cross_gable: { data: 1, wings: true }, gambrel: { data: 1 }, shed: { data: 0 },
  hip: { data: 2 }, cross_hip: { data: 2, wings: true }, mansard: { data: 2 },
  flat: { data: 0 }, butterfly: { data: 0 },
};
// Keys are the texture contract of the textures thread (art/textures/dna-materials.json).
export const ROOFING = {
  roof_comp: { era: 1946, low: 18 }, roof_shake: { era: 1900, low: 22 }, roof_metal: { era: 2000, low: 6 },
  roof_tile: { era: 1920, low: 20 }, roof_membrane: { era: 1960, low: 0 },
};

// Colour families: wall, trim and door colours (sRGB). PNW suburbs lean grey, green and earth.
export const COLOUR_FAMILIES = {
  earth: { wall: ['#8c7b63', '#9a8566', '#7d6a52', '#a8936f'], trim: ['#e8e2d4', '#f1ede2', '#3d3a33'], door: ['#5a2e24', '#3b2a1e', '#6b4a2b'] },
  grey: { wall: ['#8a8d8f', '#6f7376', '#a3a6a5', '#5c6063'], trim: ['#f4f4f0', '#2b2d2f'], door: ['#8b1e1e', '#1f3b57', '#2b2d2f'] },
  green: { wall: ['#6b7a5e', '#58664f', '#8a9478', '#4f5d4a'], trim: ['#efeadc', '#d9d2bd'], door: ['#7a3b1f', '#2e2a24', '#b08a3e'] },
  blue: { wall: ['#5f7385', '#7a8e9e', '#4c5f70', '#9aaab5'], trim: ['#f6f4ee', '#e6e1d3'], door: ['#a33a2a', '#d0a23f', '#26323d'] },
  cream: { wall: ['#d9cfb6', '#e4dcc6', '#cbbf9f'], trim: ['#ffffff', '#4a4038'], door: ['#2d4a3a', '#5a2e24', '#1f3b57'] },
  red: { wall: ['#8a4b3c', '#7a3e33', '#9c5a46'], trim: ['#f1ede2', '#e2dccb'], door: ['#2e2a24', '#1f3b57'] },
  white: { wall: ['#eceae4', '#f3f1ec', '#dedbd3'], trim: ['#2b2d2f', '#eceae4'], door: ['#2b2d2f', '#8b1e1e', '#6b4a2b'] },
};
export const STYLE_COLOURS = {
  ranch: { earth: 35, grey: 20, green: 20, blue: 15, cream: 10 },
  split_level: { earth: 40, green: 20, grey: 20, blue: 10, red: 10 },
  traditional: { grey: 30, blue: 25, cream: 20, earth: 15, white: 10 },
  craftsman: { green: 35, earth: 25, blue: 20, grey: 10, red: 10 },
  bungalow: { green: 30, cream: 25, earth: 20, red: 15, blue: 10 },
  cottage: { white: 30, cream: 30, blue: 20, green: 20 },
  cape_cod: { white: 35, grey: 30, blue: 25, red: 10 },
  mid_century: { earth: 35, grey: 25, white: 20, green: 20 },
  contemporary: { earth: 35, grey: 35, green: 15, blue: 15 },
  modern: { grey: 45, white: 35, earth: 20 },
  farmhouse: { white: 55, grey: 30, earth: 15 },
  colonial: { white: 30, red: 25, blue: 25, grey: 20 },
};

// Size classes (Adam's spec), in heated floor area. beds: [min, max] bedrooms.
export const SIZE_CLASSES = {
  small: { max: 93, beds: [1, 2], baths: 1 },          // 400-1,000 ft2
  medium: { max: 232, beds: [2, 4], baths: 2 },        // 1,000-2,500 ft2
  large: { max: 465, beds: [3, 6], baths: 3 },         // 2,500-5,000 ft2
  luxury: { max: Infinity, beds: [4, 7], baths: 4 },   // 5,000 ft2 and up
};

// Value levels (independent of maintenance).
export const VALUES = ['economical', 'working', 'middle', 'upper_middle', 'luxury'];

// Room sizes in metres: [min side, good area m2]. Used to plan and to check.
export const ROOM_SIZES = {
  living: [3.0, 18], family: [3.0, 16], kitchen: [2.4, 11], dining: [2.6, 10], bedroom: [2.4, 11],
  main_bedroom: [3.0, 15], bathroom: [1.5, 5], half_bath: [1.0, 2.5], laundry: [1.5, 4],
  office: [2.2, 8], utility: [1.2, 3], closet: [0.9, 1.5], hall: [0.9, 0], entry: [1.2, 4],
  garage: [3.0, 22], storage: [1.0, 3], mudroom: [1.5, 4], stairs: [0.9, 3],
};

// Window per room kind: width, height, sill. null: no window.
export const ROOM_WINDOWS = {
  living: [1.8, 1.3, 0.75], family: [1.6, 1.2, 0.8], kitchen: [1.2, 1.0, 1.05], dining: [1.4, 1.2, 0.8],
  bedroom: [1.2, 1.2, 0.85], office: [1.0, 1.2, 0.85], bathroom: [0.6, 0.6, 1.4], half_bath: [0.5, 0.5, 1.5],
  laundry: [0.6, 0.6, 1.3], garage: [0.8, 0.5, 1.5], entry: null, hall: null, closet: null, utility: null,
  storage: null, mudroom: [0.6, 0.9, 1.1], stairs: null,
};

// Generation limits.
export const LIMITS = { grid: 0.5, maxAttempts: 6, nearest: 15, similar: 0.85, minWing: 8, floorH: 2.7, foundation: 0.45, hall: 1.1 };

// Score weights (Adam's spec, %).
export const SCORE_WEIGHTS = { silhouette: 0.25, roof: 0.20, openings: 0.15, details: 0.15, materials: 0.10, proportions: 0.10, colours: 0.05 };
