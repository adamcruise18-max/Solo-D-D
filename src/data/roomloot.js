// Loot by room type (QA H6). A house room whose name matches a type rolls from these house
// loot ids (weights from CATEGORIES.house.loot); ANY_CHANCE of the rolls still pick from the
// whole house table, so a surprise can turn up. Rooms with no match use the whole table.
export const ANY_CHANCE = 0.08;

export const ROOM_LOOT = [
  { type: 'kitchen', match: /kitchen|dining|pantry/i,
    items: ['canned_food', 'dry_food', 'snacks', 'peanut_butter', 'water_bottle', 'canned_fruit', 'instant_noodles',
      'oatmeal', 'chips', 'soda', 'can_opener', 'cooking_pot', 'knife', 'matches', 'lighter', 'candles',
      'book_cooking', 'old_toaster', 'dog_food'] },
  { type: 'bathroom', match: /bath/i,
    items: ['pain_pills', 'first_aid', 'antibiotics', 'bandages', 'ibuprofen', 'toilet_paper', 'soap', 'toothpaste'] },
  { type: 'closet', match: /closet/i,
    items: ['winter_hat', 'gloves', 'rain_jacket', 'blanket', 'wool_socks', 'backpack', 'fleece_jacket', 'windbreaker',
      'wool_sweater', 'toilet_paper'] },
  { type: 'bedroom', match: /bedroom/i,
    items: ['winter_hat', 'gloves', 'wool_socks', 'blanket', 'thermal_underwear', 'wool_sweater', 'cotton_hoodie',
      'fleece_jacket', 'windbreaker', 'rain_jacket', 'phone', 'comfort', 'book_survival', 'backpack', 'batteries',
      'pain_pills', 'snacks'] },
  { type: 'garage', match: /garage|utility|storage|laundry|mud|hobby|craft|shed/i,
    items: ['toolkit', 'scrap_wood', 'hardware_parts', 'wiring', 'pipe_fittings', 'duct_tape', 'extension_cord',
      'garden_hose', 'broken_bike', 'gas_can', 'generator', 'battery_module', 'metal_bin', 'rain_barrel', 'firewood',
      'fishing_rod', 'fishing_line', 'rifle', 'rifle_rounds', 'bow', 'arrows', 'batteries', 'soap', 'dog_food'] },
  { type: 'office', match: /office|study|library/i,
    items: ['book_first_aid', 'book_repair', 'book_cooking', 'book_survival', 'desk_lamp', 'batteries', 'phone',
      'radio', 'broken_radio', 'extension_cord', 'comfort'] },
  { type: 'living', match: /living|family|den|sitting|bonus|game/i,
    items: ['comfort', 'candles', 'matches', 'book_survival', 'book_repair', 'radio', 'broken_radio', 'desk_lamp',
      'batteries', 'blanket', 'phone', 'wooden_chair', 'snacks', 'chips', 'soda', 'firewood', 'lighter'] },
];

/** The room type entry for a house room name, or null. */
export function roomLootOf(name) {
  if (!name) return null;
  return ROOM_LOOT.find((r) => r.match.test(name)) || null;
}
