// Ember Isle — the player: Ash, a castaway. Movement, gathering, fighting, eating and
// the slow drain of hunger. One swing does context work: gather the nearest node, or hit
// the nearest gloomwolf, whichever is closer.
import { collideCircle, nearestResource } from './world.js';
import { tryCook, tryCraft } from './craft.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: 14,
    facing: 0,
    moving: false,
    walkPhase: 0,
    speed: 175,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, roast: 0 },
    gathered: 0,
    swing: 0,
    swingCooldown: 0,
    hurtCooldown: 0,
    torch: 0,
    dead: false,
  };
}

const YIELDS = {
  tree: { item: 'wood', label: 'Wood', amount: 1 },
  rock: { item: 'stone', label: 'Stone', amount: 1 },
  bush: { item: 'berry', label: 'Berries', amount: 1 },
  tuft: { item: 'fiber', label: 'Fiber', amount: 1 },
};

export function updatePlayer(game, dt) {
  const p = game.player;
  const input = game.input;
  if (p.dead || game.state !== 'playing') return;

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) my -= 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) my += 1;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) mx -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) mx += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
    p.moving = true;
    p.walkPhase += dt * 10;
    const pos = collideCircle(game.world, p.x + mx * p.speed * dt, p.y + my * p.speed * dt, p.r);
    p.x = pos.x;
    p.y = pos.y;
  } else {
    p.moving = false;
  }

  // --- clocks ---
  p.swing = Math.max(0, p.swing - dt);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.hurtCooldown = Math.max(0, p.hurtCooldown - dt);
  p.torch = Math.max(0, p.torch - dt);

  // Hunger drains; an empty belly eats health instead. A full belly slowly heals.
  p.hunger = Math.max(0, p.hunger - dt * 0.42);
  if (p.hunger <= 0) {
    p.health = Math.max(0, p.health - dt * 1.6);
  } else if (p.hunger > 60 && p.health < p.maxHealth) {
    p.health = Math.min(p.maxHealth, p.health + dt * 2);
  }
  if (p.health <= 0) {
    p.dead = true;
    game.state = 'over';
    game.sfx('gameover');
    return;
  }

  // --- actions ---
  if (input.wasPressed('KeyE') || input.mouse.clicked) swingAt(game);
  if (input.wasPressed('KeyQ')) eatBerry(game);
  if (input.wasPressed('KeyF')) game.toast(tryCook(game));
  if (input.wasPressed('Digit1')) game.toast(tryCraft(game, 0));
  if (input.wasPressed('Digit2')) game.toast(tryCraft(game, 1));
  if (input.wasPressed('Digit3')) game.toast(tryCraft(game, 2));
  if (input.wasPressed('KeyC')) game.showCraft = !game.showCraft;
  if (input.wasPressed('KeyR') && game.state === 'over') game.restart();
}

function swingAt(game) {
  const p = game.player;
  if (p.swingCooldown > 0) return;
  p.swingCooldown = 0.38;
  p.swing = 0.25;

  // Nearest wolf inside swing range wins over a resource node.
  let wolf = null;
  let wolfD = 95;
  for (const w of game.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    p.facing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    wolf.hp -= 34;
    wolf.flash = 0.15;
    wolf.x += Math.cos(p.facing) * 26;
    wolf.y += Math.sin(p.facing) * 26;
    game.burst(wolf.x, wolf.y, '#ffd34d', 8);
    game.sfx('hit');
    if (wolf.hp <= 0) {
      game.toast('Gloomwolf driven off!');
      game.score += 15;
    }
    return;
  }

  const node = nearestResource(game.world, p.x, p.y, 78);
  if (!node) {
    game.sfx('swing');
    return;
  }
  p.facing = Math.atan2(node.y - p.y, node.x - p.x);
  node.hp -= 1;
  const gain = YIELDS[node.kind];
  p.inventory[gain.item] = (p.inventory[gain.item] || 0) + gain.amount;
  p.gathered += gain.amount;
  game.score += 2;
  game.floatText(node.x, node.y - 24, `+${gain.amount} ${gain.label}`, '#ffe9a8');
  game.burst(node.x, node.y, node.kind === 'tree' ? '#7ec850' : '#cfd6dd', 6);
  game.sfx(node.kind === 'tree' ? 'chop' : 'pick');
  if (node.hp <= 0) {
    if (node.kind === 'bush') node.regrow = 60;
    if (node.kind === 'tree') game.floatText(node.x, node.y - 44, 'Timber!', '#b9f29a');
  }
}

function eatBerry(game) {
  const p = game.player;
  if ((p.inventory.roast || 0) > 0) {
    p.inventory.roast -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 55);
    game.toast('Roast eaten. Warm all the way down.');
    game.sfx('eat');
    return;
  }
  if ((p.inventory.berry || 0) > 0) {
    p.inventory.berry -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 22);
    game.toast('Berry eaten. Tart, but it counts.');
    game.sfx('eat');
    return;
  }
  game.toast('Nothing to eat. Gather berries first (E near a bush).');
}

export function hurtPlayer(game, amount) {
  const p = game.player;
  if (p.hurtCooldown > 0 || p.dead) return;
  p.hurtCooldown = 0.9;
  p.health = Math.max(0, p.health - amount);
  game.burst(p.x, p.y, '#ff5a4d', 10);
  game.sfx('hurt');
  if (p.health <= 0) {
    p.dead = true;
    game.state = 'over';
    game.sfx('gameover');
  }
}
