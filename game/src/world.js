// Ember Isle — the island itself: terrain tiles, resource nodes and the structures the
// player builds. Terrain is generated once from the seed; resources are live objects with
// hit points that regrow or vanish when harvested.
import { makeRng } from './rng.js';

export const TILE = 48;
export const WORLD_TILES = 64;
export const WORLD_PX = WORLD_TILES * TILE;

// Tile kinds: 0 deep water, 1 sand, 2 grass, 3 pond (fresh water, also blocks walking).
export function generateIsland(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
  const cx = WORLD_TILES / 2;
  const cy = WORLD_TILES / 2;

  // A lumpy island: radius wobbles with angle so the shore is a coastline, not a circle.
  const wobble = [];
  for (let i = 0; i < 16; i++) wobble.push(rng.range(0.82, 1.18));
  for (let ty = 0; ty < WORLD_TILES; ty++) {
    for (let tx = 0; tx < WORLD_TILES; tx++) {
      const dx = tx - cx;
      const dy = ty - cy;
      const dist = Math.hypot(dx, dy);
      const ang = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
      const seg = Math.floor((ang / (Math.PI * 2)) * 16) % 16;
      const radius = 27 * wobble[seg];
      if (dist > radius) tiles[ty * WORLD_TILES + tx] = 0;
      else if (dist > radius - 2.5) tiles[ty * WORLD_TILES + tx] = 1;
      else tiles[ty * WORLD_TILES + tx] = 2;
    }
  }

  // One pond, off-centre, ringed with sand.
  const pondX = cx + rng.range(-9, 9);
  const pondY = cy + rng.range(-9, 9);
  for (let ty = 0; ty < WORLD_TILES; ty++) {
    for (let tx = 0; tx < WORLD_TILES; tx++) {
      const d = Math.hypot(tx - pondX, ty - pondY);
      if (d < 3.2 && tiles[ty * WORLD_TILES + tx] === 2) tiles[ty * WORLD_TILES + tx] = 3;
      else if (d < 4.2 && tiles[ty * WORLD_TILES + tx] === 2) tiles[ty * WORLD_TILES + tx] = 1;
    }
  }

  const world = {
    seed,
    tiles,
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    mushrooms: [],
    structures: [],
    clouds: [],
  };

  const onGrass = (tx, ty) => tiles[ty * WORLD_TILES + tx] === 2;
  const scatter = (count, minEdge, place) => {
    let made = 0;
    let guard = 0;
    while (made < count && guard++ < count * 40) {
      const tx = rng.int(minEdge, WORLD_TILES - 1 - minEdge);
      const ty = rng.int(minEdge, WORLD_TILES - 1 - minEdge);
      if (!onGrass(tx, ty)) continue;
      place(tx * TILE + TILE / 2 + rng.range(-10, 10), ty * TILE + TILE / 2 + rng.range(-10, 10));
      made++;
    }
  };

  scatter(64, 4, (x, y) => world.trees.push(makeTree(x, y, rng)));
  scatter(26, 4, (x, y) => world.rocks.push({ x, y, hp: 3, maxHp: 3, kind: 'rock', r: 20 }));
  scatter(22, 4, (x, y) => world.bushes.push({ x, y, hp: 3, maxHp: 3, kind: 'bush', r: 18, regrow: 0 }));
  scatter(30, 4, (x, y) => world.tufts.push({ x, y, hp: 1, maxHp: 1, kind: 'tuft', r: 14 }));
  scatter(70, 3, (x, y) => world.flowers.push({ x, y, hue: rng.pick([8, 42, 320, 200]), sway: rng.range(0, 6) }));
  scatter(12, 4, (x, y) => world.mushrooms.push({ x, y, hue: rng.pick([20, 0]) }));
  for (let i = 0; i < 5; i++) {
    world.clouds.push({
      x: rng.range(0, WORLD_PX),
      y: rng.range(0, WORLD_PX),
      speed: rng.range(6, 14),
      scale: rng.range(90, 170),
    });
  }
  return world;
}

export function makeTree(x, y, rng) {
  return {
    x,
    y,
    hp: 3,
    maxHp: 3,
    kind: 'tree',
    r: 20,
    pine: rng ? rng.chance(0.45) : false,
    lean: rng ? rng.range(-0.08, 0.08) : 0,
    shade: rng ? rng.range(0.85, 1.1) : 1,
  };
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return 0;
  return world.tiles[ty * WORLD_TILES + tx];
}

export function tileAtPx(world, x, y) {
  return tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
}

// Water and pond block walking; everything else is open ground.
export function isWalkable(world, x, y) {
  if (x < TILE || y < TILE || x > WORLD_PX - TILE || y > WORLD_PX - TILE) return false;
  const t = tileAtPx(world, x, y);
  return t === 1 || t === 2;
}

export function allResources(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.tufts];
}

// The nearest harvestable node within range, or null.
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const node of allResources(world)) {
    if (node.hp <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.r;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

// Move a circle out of solid tiles and solid nodes; returns the corrected position.
export function collideCircle(world, x, y, r) {
  let nx = x;
  let ny = y;
  const probe = (px, py) => {
    const t = tileAtPx(world, px, py);
    return t === 0 || t === 3;
  };
  if (probe(nx - r, ny) || probe(nx + r, ny)) nx = x;
  if (probe(nx, ny - r) || probe(nx, ny + r)) ny = y;
  for (const node of [...world.trees, ...world.rocks]) {
    if (node.hp <= 0) continue;
    const dx = nx - node.x;
    const dy = ny - node.y;
    const d = Math.hypot(dx, dy);
    const min = r + node.r * 0.7;
    if (d > 0.01 && d < min) {
      nx = node.x + (dx / d) * min;
      ny = node.y + (dy / d) * min;
    }
  }
  for (const s of world.structures) {
    if (s.type !== 'wall' || s.hp <= 0) continue;
    const dx = nx - s.x;
    const dy = ny - s.y;
    const d = Math.hypot(dx, dy);
    const min = r + 22;
    if (d > 0.01 && d < min) {
      nx = s.x + (dx / d) * min;
      ny = s.y + (dy / d) * min;
    }
  }
  return { x: nx, y: ny };
}
