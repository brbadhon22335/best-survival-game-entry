// Ember Isle — crafting: the recipes, their costs and what they build. A campfire is the
// heart of the night: light, safety from gloomwolves and a place to cook. Walls buy time,
// a torch buys a pocket of light.
export const RECIPES = [
  {
    key: 'Digit1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Light, warmth, cooking. Wolves keep away.',
  },
  {
    key: 'Digit2',
    name: 'Torch',
    cost: { wood: 2, fiber: 1 },
    desc: 'Carried light for 75 seconds.',
  },
  {
    key: 'Digit3',
    name: 'Wall',
    cost: { wood: 4 },
    desc: 'A stout log wall. Wolves chew it slowly.',
  },
];

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function payCost(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) inventory[item] -= n;
}

// Try to craft by recipe index (0-based). Returns a message for the HUD, or null.
export function tryCraft(game, index) {
  const recipe = RECIPES[index];
  if (!recipe) return null;
  const inv = game.player.inventory;
  if (!canAfford(inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (inv[item] || 0) < n)
      .map(([item, n]) => `${n - (inv[item] || 0)} more ${item}`)
      .join(', ');
    return `Need ${missing} for a ${recipe.name}.`;
  }
  payCost(inv, recipe.cost);
  const p = game.player;
  if (recipe.name === 'Campfire') {
    game.world.structures.push({
      type: 'campfire',
      x: p.x + Math.cos(p.facing) * 56,
      y: p.y + Math.sin(p.facing) * 56,
      hp: 999,
      lit: true,
      flicker: 0,
    });
    game.sfx('craft');
    return 'Campfire lit. The dark keeps its distance now.';
  }
  if (recipe.name === 'Torch') {
    p.torch = 75;
    game.sfx('craft');
    return 'Torch lit. Seventy-five seconds of pocket daylight.';
  }
  if (recipe.name === 'Wall') {
    game.world.structures.push({
      type: 'wall',
      x: p.x + Math.cos(p.facing) * 56,
      y: p.y + Math.sin(p.facing) * 56,
      hp: 50,
      maxHp: 50,
    });
    game.sfx('craft');
    return 'Wall raised. It will hold — for a while.';
  }
  return null;
}

// Cook two berries into a roast at a lit campfire within reach.
export function tryCook(game) {
  const p = game.player;
  const fire = game.world.structures.find(
    (s) => s.type === 'campfire' && s.lit && Math.hypot(s.x - p.x, s.y - p.y) < 110,
  );
  if (!fire) return 'No campfire close by to cook on.';
  if ((p.inventory.berry || 0) < 2) return 'Cooking takes 2 berries.';
  p.inventory.berry -= 2;
  p.inventory.roast = (p.inventory.roast || 0) + 1;
  game.sfx('cook');
  return 'Roast cooked. Smells like surviving.';
}
