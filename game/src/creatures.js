// Ember Isle — the threat: gloomwolves. They rise out of the dark at nightfall, hunt the
// player by scent, and shy away from firelight. A torch only slows them; a campfire turns
// them back. They chew through walls when a wall is all that stands between them and supper.
import { isWalkable } from './world.js';
import { hurtPlayer } from './player.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    r: 15,
    hp: 68,
    speed: 92,
    flash: 0,
    biteCooldown: 0,
    phase: Math.random() * 6.28,
    state: 'hunt',
  };
}

// How many wolves the coming night should bring: two, plus one per day survived, at most six.
export function wolvesForNight(day) {
  return Math.min(6, 2 + (day - 1));
}

export function spawnNightWolves(game) {
  const count = wolvesForNight(game.day);
  const p = game.player;
  for (let i = 0; i < count; i++) {
    const ang = game.rng.range(0, Math.PI * 2);
    const dist = game.rng.range(620, 780);
    let x = p.x + Math.cos(ang) * dist;
    let y = p.y + Math.sin(ang) * dist;
    x = Math.max(80, Math.min(game.worldWidth - 80, x));
    y = Math.max(80, Math.min(game.worldHeight - 80, y));
    if (isWalkable(game.world, x, y)) game.wolves.push(createWolf(x, y));
  }
  game.toast(`Night ${game.day}: ${count} gloomwolves on the prowl. Stay near the fire.`);
  game.sfx('wolves');
}

export function updateWolves(game, dt) {
  const p = game.player;
  const fires = game.world.structures.filter((s) => s.type === 'campfire' && s.lit);
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    w.flash = Math.max(0, w.flash - dt);
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.phase += dt * 6;

    const distToPlayer = Math.hypot(p.x - w.x, p.y - w.y);
    const nearFire = fires.some((f) => Math.hypot(f.x - w.x, f.y - w.y) < 210);

    // Firelight turns a wolf: it paces at the edge of the glow instead of closing in.
    let tx = p.x;
    let ty = p.y;
    if (nearFire && distToPlayer > 190) {
      const f = fires[0];
      const a = Math.atan2(w.y - f.y, w.x - f.x) + dt * 0.5;
      tx = f.x + Math.cos(a) * 215;
      ty = f.y + Math.sin(a) * 215;
    }
    // A lit torch makes the player a harder target: wolves circle at range.
    if (p.torch > 0 && distToPlayer < 150) {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      tx = p.x + Math.cos(a) * 165;
      ty = p.y + Math.sin(a) * 165;
    }

    const dx = tx - w.x;
    const dy = ty - w.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const step = Math.min(d, w.speed * dt);
      let nx = w.x + (dx / d) * step;
      let ny = w.y + (dy / d) * step;
      if (!isWalkable(game.world, nx, ny)) {
        nx = w.x;
        ny = w.y;
      }
      // Walls block wolves; a blocked wolf chews the wall instead.
      for (const s of game.world.structures) {
        if (s.type !== 'wall' || s.hp <= 0) continue;
        const wd = Math.hypot(nx - s.x, ny - s.y);
        if (wd < 34) {
          s.hp -= 6 * dt;
          nx = w.x;
          ny = w.y;
          if (s.hp <= 0) game.toast('A wall gave way!');
        }
      }
      w.x = nx;
      w.y = ny;
    }

    if (!p.dead && distToPlayer < 40 && w.biteCooldown <= 0 && !nearFire) {
      w.biteCooldown = 1.1;
      hurtPlayer(game, 12);
    }
  }
  game.wolves = game.wolves.filter((w) => w.hp > 0);
}
