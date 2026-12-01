// Ember Isle — boot and the game loop. Owns the game state, the day clock, the camera,
// particles, toasts and the ?shot= staging presets the screenshots are taken from.
import { createInput } from './input.js';
import { generateIsland, WORLD_PX, TILE } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { spawnNightWolves, updateWolves } from './creatures.js';
import { drawWorld, isNight } from './render.js';
import { drawHud, drawTitle, drawGameOver } from './hud.js';
import { createAudio } from './audio.js';
import { makeRng } from './rng.js';

const DAY_LENGTH = 150; // seconds per full day/night cycle

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 7);
  const shot = params.get('shot') || '';

  const game = {
    canvas,
    ctx,
    seed,
    rng: makeRng(seed),
    world: generateIsland(seed),
    worldWidth: WORLD_PX,
    worldHeight: WORLD_PX,
    player: null,
    wolves: [],
    particles: [],
    floatTexts: [],
    toasts: [],
    camera: { x: 0, y: 0 },
    input: createInput(canvas),
    audio: createAudio(),
    elapsed: 0,
    timeOfDay: 0.08,
    day: 1,
    score: 0,
    rain: 0,
    state: 'title',
    started: false,
    showCraft: false,
    nightSpawned: false,
    sfx(name) {
      this.audio.play(name);
    },
    toast(text) {
      if (!text) return;
      this.toasts.push({ text, life: 3.2, maxLife: 3.2 });
      if (this.toasts.length > 3) this.toasts.shift();
    },
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        this.particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 140,
          vy: (Math.random() - 0.5) * 140,
          life: 0.5,
          maxLife: 0.5,
          color,
        });
      }
    },
    floatText(x, y, text, color) {
      this.floatTexts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
    },
    restart() {
      const g = this;
      g.world = generateIsland(g.seed);
      g.wolves = [];
      g.particles = [];
      g.floatTexts = [];
      g.toasts = [];
      g.elapsed = 0;
      g.timeOfDay = 0.08;
      g.day = 1;
      g.score = 0;
      g.rain = 0;
      g.nightSpawned = false;
      g.player = createPlayer(g.worldWidth / 2, g.worldHeight / 2);
      g.state = 'playing';
      g.started = true;
      g.toast('Day 1. The isle is yours — for now.');
    },
  };

  game.player = createPlayer(WORLD_PX / 2, WORLD_PX / 2);
  game.restart = game.restart.bind(game);

  // --- screenshot staging: ?shot=day | night | craft jumps the game to a staged scene ---
  function stageShot(name) {
    const p = game.player;
    if (name === 'day') {
      game.timeOfDay = 0.22;
      p.inventory.wood = 14;
      p.inventory.stone = 6;
      p.inventory.berry = 5;
      p.inventory.fiber = 3;
      p.x = WORLD_PX / 2 + 260;
      p.y = WORLD_PX / 2 - 120;
      game.toast('Midday. The trees are full of wood.');
    } else if (name === 'night') {
      game.timeOfDay = 0.72;
      game.day = 2;
      p.inventory.wood = 9;
      p.inventory.stone = 4;
      p.inventory.berry = 2;
      p.inventory.fiber = 1;
      p.torch = 60;
      game.world.structures.push(
        { type: 'campfire', x: p.x + 60, y: p.y + 30, hp: 999, lit: true, flicker: 0 },
        { type: 'wall', x: p.x - 90, y: p.y - 40, hp: 50, maxHp: 50 },
        { type: 'wall', x: p.x - 90, y: p.y + 60, hp: 38, maxHp: 50 },
      );
      for (let i = 0; i < 3; i++) {
        game.wolves.push({
          x: p.x + 320 + i * 60,
          y: p.y - 120 + i * 90,
          r: 15,
          hp: 68,
          speed: 92,
          flash: 0,
          biteCooldown: 0,
          phase: i * 2,
          state: 'hunt',
        });
      }
      game.rain = 1;
      game.toast('Night 2. The gloomwolves are circling the fire.');
    } else if (name === 'craft') {
      game.timeOfDay = 0.5;
      game.showCraft = true;
      p.inventory.wood = 12;
      p.inventory.stone = 7;
      p.inventory.berry = 4;
      p.inventory.fiber = 2;
      game.world.structures.push(
        { type: 'campfire', x: p.x + 70, y: p.y + 20, hp: 999, lit: true, flicker: 0 },
        { type: 'wall', x: p.x - 80, y: p.y + 50, hp: 50, maxHp: 50 },
      );
      game.toast('Dusk. Build now — the dark is coming.');
    }
  }

  if (shot) {
    game.state = 'playing';
    game.started = true;
    stageShot(shot);
  }

  let last = performance.now();
  function frame(nowMs) {
    const dt = Math.max(0, Math.min(0.05, (nowMs - last) / 1000));
    last = nowMs;
    step(game, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__game = game;
  return game;
}

function step(game, dt) {
  const input = game.input;
  if (game.state === 'title') {
    if (input.wasPressed('Enter')) {
      game.state = 'playing';
      game.started = true;
      game.audio.ensure();
      game.toast('Day 1. The isle is yours — for now.');
    }
    drawWorld(game.ctx, game);
    drawHud(game.ctx, game);
    drawTitle(game.ctx, game);
    input.endFrame();
    return;
  }
  if (game.state === 'over') {
    if (input.wasPressed('KeyR')) game.restart();
    drawWorld(game.ctx, game);
    drawHud(game.ctx, game);
    drawGameOver(game.ctx, game);
    input.endFrame();
    return;
  }

  game.elapsed += dt;

  // --- day clock ---
  const before = game.timeOfDay;
  game.timeOfDay = (game.timeOfDay + dt / DAY_LENGTH) % 1;
  if (before < 0.5 && game.timeOfDay >= 0.5 && !game.nightSpawned) {
    game.nightSpawned = true;
    spawnNightWolves(game);
  }
  if (before > game.timeOfDay) {
    // A new dawn: a new day begins.
    game.day += 1;
    game.nightSpawned = false;
    game.rain = game.rng.chance(0.4) ? 1 : 0;
    game.toast(`Day ${game.day}. You made it through the night.`);
    game.sfx('dawn');
    game.score += 50;
  }

  // Berry bushes regrow a minute after being picked bare.
  for (const bush of game.world.bushes) {
    if (bush.hp <= 0 && bush.regrow > 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.hp = bush.maxHp;
    }
  }
  // Dead wolves and spent structures fade out of the lists.
  game.world.structures = game.world.structures.filter((s) => s.hp > 0);

  updatePlayer(game, dt);
  updateWolves(game, dt);

  // Particles and floating texts age out.
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const ft of game.floatTexts) {
    ft.life -= dt;
    ft.y -= 28 * dt;
  }
  game.floatTexts = game.floatTexts.filter((ft) => ft.life > 0);
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  // Camera follows the player, clamped to the island.
  const p = game.player;
  game.camera.x = Math.max(0, Math.min(WORLD_PX - 1280, p.x - 640));
  game.camera.y = Math.max(0, Math.min(WORLD_PX - 800, p.y - 400));

  drawWorld(game.ctx, game);
  drawHud(game.ctx, game);
  input.endFrame();
}

// Boot from the page.
const canvas = document.getElementById('game');
if (canvas) startGame(canvas);
