// Ember Isle — the HUD: health and hunger bars, the day clock, the inventory strip, the
// crafting panel and the title / game-over screens. Everything is drawn on the canvas so
// the screenshots show the whole game at a glance.
import { RECIPES, canAfford } from './craft.js';
import { daylightFactor } from './render.js';

const VIEW_W = 1280;
const VIEW_H = 800;

export function drawHud(ctx, game) {
  const p = game.player;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // --- top-left: health and hunger ---
  panel(ctx, 16, 14, 300, 74);
  bar(ctx, 30, 30, 200, 16, p.health / p.maxHealth, '#e33e4f', '#5a1f24');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('♥ Health', 238, 43);
  bar(ctx, 30, 54, 200, 16, p.hunger / p.maxHunger, '#f2a541', '#5a3a1f');
  ctx.fillText('🍖 Hunger', 238, 67);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Q eat · F cook at fire', 30, 82);

  // --- top-centre: day and time dial ---
  panel(ctx, VIEW_W / 2 - 130, 14, 260, 74);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${game.day}`, VIEW_W / 2, 40);
  const dialX = VIEW_W / 2;
  const dialY = 66;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
  ctx.stroke();
  const sunAng = -Math.PI / 2 + game.timeOfDay * Math.PI * 2;
  const sunX = dialX + Math.cos(sunAng) * 13;
  const sunY = dialY + Math.sin(sunAng) * 13;
  ctx.fillStyle = daylightFactor(game.timeOfDay) > 0.5 ? '#ffd34d' : '#cdd7ff';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cdd7ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(game.timeOfDay < 0.5 ? 'Daytime — gather' : game.timeOfDay < 0.55 ? 'Dusk — build!' : 'Night — hold the fire', dialX, 88);

  // --- top-right: score and wolves ---
  panel(ctx, VIEW_W - 236, 14, 220, 74);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${game.score}`, VIEW_W - 30, 40);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cdd7ff';
  ctx.fillText(`Gathered ${p.gathered} · Wolves ${game.wolves.length}`, VIEW_W - 30, 62);
  ctx.fillText(`Torch ${p.torch > 0 ? Math.ceil(p.torch) + 's' : '—'}`, VIEW_W - 30, 80);

  // --- bottom: inventory strip ---
  const items = [
    ['🪵', 'Wood', p.inventory.wood || 0],
    ['🪨', 'Stone', p.inventory.stone || 0],
    ['🫐', 'Berries', p.inventory.berry || 0],
    ['🌾', 'Fiber', p.inventory.fiber || 0],
    ['🍖', 'Roast', p.inventory.roast || 0],
  ];
  panel(ctx, VIEW_W / 2 - 260, VIEW_H - 64, 520, 50);
  ctx.textAlign = 'center';
  items.forEach(([icon, name, n], i) => {
    const x = VIEW_W / 2 - 208 + i * 104;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(icon, x, VIEW_H - 32);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${n}`, x + 24, VIEW_H - 30);
    ctx.fillStyle = '#cdd7ff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(name, x + 8, VIEW_H - 16);
  });

  // --- bottom-left: controls (kept short so it never reaches the inventory strip) ---
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · E / click gather · C craft', 16, VIEW_H - 16);

  // --- crafting panel ---
  if (game.showCraft) {
    const rows = RECIPES.length;
    panel(ctx, VIEW_W - 344, 108, 328, 34 + rows * 62);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Craft (press 1 / 2 / 3)', VIEW_W - 328, 134);
    RECIPES.forEach((r, i) => {
      const y = 158 + i * 62;
      const afford = canAfford(p.inventory, r.cost);
      ctx.fillStyle = afford ? '#ffe9a8' : '#8a8f96';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`${i + 1} · ${r.name}`, VIEW_W - 328, y);
      ctx.fillStyle = '#cdd7ff';
      ctx.font = '12px system-ui, sans-serif';
      const cost = Object.entries(r.cost)
        .map(([k, n]) => `${n} ${k}`)
        .join(' + ');
      ctx.fillText(cost, VIEW_W - 328, y + 16);
      ctx.fillText(r.desc, VIEW_W - 328, y + 32);
    });
  }

  // --- toast messages ---
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  game.toasts.forEach((t, i) => {
    const alpha = Math.max(0, t.life / t.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffe9a8';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    const y = 120 + i * 24;
    ctx.strokeText(t.text, VIEW_W / 2, y);
    ctx.fillText(t.text, VIEW_W / 2, y);
  });
  ctx.globalAlpha = 1;

  // --- low-health warning ---
  if (p.health > 0 && p.health < 30) {
    ctx.fillStyle = `rgba(227,62,79,${0.12 + Math.sin(game.elapsed * 5) * 0.06})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('You are hurt — eat something!', VIEW_W / 2, 150);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,32,0.55)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, back) {
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * frac), h, 4);
  ctx.fill();
}

export function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBER ISLE', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Gather by day. Build by dusk. Hold the dark.', VIEW_W / 2, 345);
  ctx.fillStyle = '#cdd7ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD to move · E or click to gather and fight · Q to eat · 1 / 2 / 3 to craft', VIEW_W / 2, 400);
  ctx.fillText('Berries feed you. Campfires keep the gloomwolves back. Survive as many days as you can.', VIEW_W / 2, 428);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(game.started ? 'Press Enter to begin again' : 'Press Enter to begin', VIEW_W / 2, 500);
  ctx.restore();
}

export function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,6,10,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The isle claims another', VIEW_W / 2, 320);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`You survived ${game.day} day${game.day === 1 ? '' : 's'} · Score ${game.score} · Gathered ${game.player.gathered}`, VIEW_W / 2, 370);
  ctx.fillStyle = '#cdd7ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to try again — the wolves will be waiting.', VIEW_W / 2, 415);
  ctx.restore();
}
