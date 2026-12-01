// Ember Isle — rendering: the camera, the island, its creatures and the day-night light.
// Everything is drawn on one canvas; the night is a darkness layer with light cut out
// around fires, the torch and the player, so the screenshots read at a glance.
import { TILE, WORLD_PX, tileAt } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 800;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// 0 = deep night, 1 = full noon. The day is 150 s: dawn 0-0.08, day to 0.5, dusk, night.
export function daylightFactor(timeOfDay) {
  const t = timeOfDay;
  if (t < 0.06) return 0.25 + (t / 0.06) * 0.65;
  if (t < 0.45) return 0.9 + Math.sin(((t - 0.06) / 0.39) * Math.PI) * 0.1;
  if (t < 0.55) return 0.9 - ((t - 0.45) / 0.1) * 0.72;
  if (t < 0.94) return 0.18;
  return 0.18 + ((t - 0.94) / 0.06) * 0.72;
}

export function isNight(timeOfDay) {
  return timeOfDay >= 0.55 && timeOfDay < 0.94;
}

export function drawWorld(ctx, game) {
  const world = game.world;
  const cam = game.camera;
  const now = game.elapsed;
  const light = daylightFactor(game.timeOfDay);

  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawTerrain(ctx, world, cam, now);
  drawStructures(ctx, game, now);
  drawResources(ctx, game, now);
  drawWolves(ctx, game, now);
  drawPlayer(ctx, game, now);
  drawParticles(ctx, game);
  drawWeather(ctx, game, now);
  ctx.restore();

  drawNight(ctx, game, light);
}

function drawTerrain(ctx, world, cam, now) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(63, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(63, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(world, tx, ty);
      const px = tx * TILE;
      const py = ty * TILE;
      const wob = ((tx * 7 + ty * 13) % 5) * 0.02;
      if (t === 0) {
        const shimmer = Math.sin(now * 0.8 + tx * 0.6 + ty * 0.4) * 0.03;
        ctx.fillStyle = shade('#1f5f8a', 0.92 + shimmer + wob);
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        ctx.moveTo(px + 6, py + 12 + Math.sin(now + tx) * 3);
        ctx.lineTo(px + 26, py + 12 + Math.sin(now + tx) * 3);
        ctx.stroke();
      } else if (t === 1) {
        ctx.fillStyle = shade('#e3c98a', 0.96 + wob);
        ctx.fillRect(px, py, TILE, TILE);
      } else if (t === 3) {
        ctx.fillStyle = shade('#3f8f7a', 0.95 + Math.sin(now * 0.7 + tx) * 0.03);
        ctx.fillRect(px, py, TILE, TILE);
      } else {
        ctx.fillStyle = shade('#69a84f', 0.94 + wob);
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        ctx.fillRect(px + 10, py + 26, 3, 8);
        ctx.fillRect(px + 30, py + 8, 3, 7);
      }
    }
  }
  for (const f of world.flowers) {
    if (!onScreen(f, cam)) continue;
    const sway = Math.sin(now * 1.4 + f.sway) * 2;
    ctx.strokeStyle = '#3d7a34';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + sway, f.y - 9);
    ctx.stroke();
    ctx.fillStyle = `hsl(${f.hue},75%,62%)`;
    ctx.beginPath();
    ctx.arc(f.x + sway, f.y - 11, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of world.mushrooms) {
    if (!onScreen(m, cam)) continue;
    ctx.fillStyle = '#e8dcc8';
    ctx.fillRect(m.x - 1.5, m.y - 6, 3, 6);
    ctx.fillStyle = `hsl(${m.hue},70%,48%)`;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 6, 5, Math.PI, 0);
    ctx.fill();
  }
}

function onScreen(o, cam) {
  return o.x > cam.x - 60 && o.x < cam.x + VIEW_W + 60 && o.y > cam.y - 60 && o.y < cam.y + VIEW_H + 60;
}

function drawResources(ctx, game, now) {
  const world = game.world;
  const cam = game.camera;
  for (const rock of world.rocks) {
    if (rock.hp <= 0 || !onScreen(rock, cam)) continue;
    ctx.fillStyle = '#8a9299';
    ctx.beginPath();
    ctx.moveTo(rock.x - 18, rock.y + 10);
    ctx.lineTo(rock.x - 8, rock.y - 14);
    ctx.lineTo(rock.x + 10, rock.y - 16);
    ctx.lineTo(rock.x + 18, rock.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab2b8';
    ctx.beginPath();
    ctx.moveTo(rock.x - 8, rock.y - 14);
    ctx.lineTo(rock.x + 10, rock.y - 16);
    ctx.lineTo(rock.x + 4, rock.y - 2);
    ctx.closePath();
    ctx.fill();
    drawHpBar(ctx, rock);
  }
  for (const bush of world.bushes) {
    if (bush.hp <= 0) continue;
    if (!onScreen(bush, cam)) continue;
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(bush.x - 8, bush.y, 11, 0, Math.PI * 2);
    ctx.arc(bush.x + 8, bush.y - 2, 11, 0, Math.PI * 2);
    ctx.arc(bush.x, bush.y - 9, 11, 0, Math.PI * 2);
    ctx.fill();
    if (bush.hp >= 2) {
      ctx.fillStyle = '#e33e4f';
      for (const [bx, by] of [[-8, -2], [6, -8], [0, 4], [10, 2]]) {
        ctx.beginPath();
        ctx.arc(bush.x + bx, bush.y + by, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawHpBar(ctx, bush);
  }
  for (const tuft of world.tufts) {
    if (tuft.hp <= 0 || !onScreen(tuft, cam)) continue;
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(tuft.x + i * 5, tuft.y + 4);
      ctx.quadraticCurveTo(tuft.x + i * 7, tuft.y - 8, tuft.x + i * 9, tuft.y - 13);
      ctx.stroke();
    }
  }
  for (const tree of world.trees) {
    if (tree.hp <= 0 || !onScreen(tree, cam)) continue;
    const sway = Math.sin(now * 0.9 + tree.x * 0.05) * 1.5;
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(tree.x - 4 + tree.lean * 20, tree.y - 2, 8, 18);
    if (tree.pine) {
      ctx.fillStyle = shade('#2c6b34', tree.shade);
      for (let i = 0; i < 3; i++) {
        const w = 30 - i * 8;
        const y = tree.y - 8 - i * 13;
        ctx.beginPath();
        ctx.moveTo(tree.x + sway - w / 2, y + 12);
        ctx.lineTo(tree.x + sway, y - 10);
        ctx.lineTo(tree.x + sway + w / 2, y + 12);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = shade('#4d8f3a', tree.shade);
      ctx.beginPath();
      ctx.arc(tree.x + sway - 12, tree.y - 22, 14, 0, Math.PI * 2);
      ctx.arc(tree.x + sway + 12, tree.y - 22, 14, 0, Math.PI * 2);
      ctx.arc(tree.x + sway, tree.y - 34, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7cbf5a';
      ctx.beginPath();
      ctx.arc(tree.x + sway - 6, tree.y - 30, 7, 0, Math.PI * 2);
      ctx.arc(tree.x + sway + 8, tree.y - 26, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawHpBar(ctx, tree);
  }
}

function drawHpBar(ctx, node) {
  if (node.hp >= node.maxHp) return;
  const w = 26;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(node.x - w / 2, node.y - 52, w, 5);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(node.x - w / 2, node.y - 52, (w * node.hp) / node.maxHp, 5);
}

function drawStructures(ctx, game, now) {
  for (const s of game.world.structures) {
    if (!onScreen(s, game.camera)) continue;
    if (s.type === 'campfire') {
      ctx.fillStyle = '#5a5a5a';
      ctx.beginPath();
      ctx.arc(s.x - 10, s.y + 8, 7, 0, Math.PI * 2);
      ctx.arc(s.x + 10, s.y + 8, 7, 0, Math.PI * 2);
      ctx.arc(s.x, s.y + 10, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(s.x - 16, s.y + 4, 32, 5);
      ctx.fillRect(s.x - 16, s.y + 8, 32, 4);
      const fl = 1 + Math.sin(now * 9 + s.x) * 0.15;
      ctx.fillStyle = '#ff8c1a';
      ctx.beginPath();
      ctx.moveTo(s.x - 9, s.y + 4);
      ctx.quadraticCurveTo(s.x - 4, s.y - 20 * fl, s.x, s.y - 26 * fl);
      ctx.quadraticCurveTo(s.x + 4, s.y - 20 * fl, s.x + 9, s.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(s.x - 5, s.y + 4);
      ctx.quadraticCurveTo(s.x, s.y - 12 * fl, s.x + 5, s.y + 4);
      ctx.closePath();
      ctx.fill();
    } else if (s.type === 'wall') {
      ctx.fillStyle = '#8a6a3d';
      ctx.fillRect(s.x - 22, s.y - 14, 44, 26);
      ctx.fillStyle = '#a8844f';
      ctx.fillRect(s.x - 22, s.y - 14, 44, 6);
      ctx.strokeStyle = '#5d4526';
      ctx.lineWidth = 2;
      for (const ox of [-11, 0, 11]) {
        ctx.beginPath();
        ctx.moveTo(s.x + ox, s.y - 14);
        ctx.lineTo(s.x + ox, s.y + 12);
        ctx.stroke();
      }
      if (s.hp < s.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(s.x - 22, s.y - 22, 44, 5);
        ctx.fillStyle = '#ff8c1a';
        ctx.fillRect(s.x - 22, s.y - 22, (44 * s.hp) / s.maxHp, 5);
      }
    }
  }
}

function drawWolves(ctx, game, now) {
  for (const w of game.wolves) {
    if (!onScreen(w, game.camera)) continue;
    const bob = Math.sin(w.phase) * 2;
    ctx.fillStyle = w.flash > 0 ? '#8a8f96' : '#2b2b33';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = Math.sign(game.player.x - w.x) || 1;
    ctx.beginPath();
    ctx.arc(w.x + dir * 16, w.y - 6 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 12, w.y - 12 + bob);
    ctx.lineTo(w.x + dir * 16, w.y - 22 + bob);
    ctx.lineTo(w.x + dir * 20, w.y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5340';
    ctx.beginPath();
    ctx.arc(w.x + dir * 19, w.y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(w.x + dir * 13, w.y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b2b33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w.x - 16, w.y + 4);
    ctx.lineTo(w.x - 26, w.y - 2 + bob);
    ctx.stroke();
    if (w.hp < 68) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(w.x - 16, w.y - 26, 32, 4);
      ctx.fillStyle = '#ff5340';
      ctx.fillRect(w.x - 16, w.y - 26, (32 * w.hp) / 68, 4);
    }
  }
}

function drawPlayer(ctx, game, now) {
  const p = game.player;
  if (p.dead) return;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  const blink = p.hurtCooldown > 0.5 && Math.floor(now * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#c65a2e';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 12);
  ctx.quadraticCurveTo(p.x - 13, p.y - 4, p.x, p.y - 8);
  ctx.quadraticCurveTo(p.x + 13, p.y - 4, p.x + 11, p.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4a22';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 8.5, Math.PI, 0);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = p.swing > 0 ? (0.25 - p.swing) / 0.25 : 0;
  const armAng = p.facing + (swing > 0 ? -1.4 + swing * 2.4 : -0.3);
  const hx = p.x + Math.cos(armAng) * 16;
  const hy = p.y - 2 + Math.sin(armAng) * 16;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * 6, p.y);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath();
  ctx.arc(hx, hy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand.
  if (p.torch > 0) {
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(p.facing) * 10, p.y - 4, 3 + Math.sin(now * 10) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const ft of game.floatTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, game, now) {
  // Drifting clouds throw soft moving shade on the island.
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const c of game.world.clouds) {
    const cx = ((c.x + now * c.speed) % (WORLD_PX + 400)) - 200;
    ctx.beginPath();
    ctx.ellipse(cx - game.camera.x, c.y - game.camera.y, c.scale, c.scale * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - game.camera.x + c.scale * 0.6, c.y - game.camera.y + 10, c.scale * 0.7, c.scale * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Rain at night, in streaks.
  if (isNight(game.timeOfDay) && game.rain > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(180,200,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) {
      const rx = ((i * 137 + now * 320) % (VIEW_W + 40)) - 20;
      const ry = ((i * 89 + now * 520) % (VIEW_H + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

let nightCanvas = null;

function drawNight(ctx, game, light) {
  const darkness = Math.max(0, Math.min(1, 1 - light));
  if (darkness < 0.03) return;
  const p = game.player;
  const cam = game.camera;
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW_W;
    nightCanvas.height = VIEW_H;
  }
  const night = nightCanvas;
  const nctx = night.getContext('2d');
  nctx.globalCompositeOperation = 'source-over';
  nctx.clearRect(0, 0, VIEW_W, VIEW_H);
  nctx.fillStyle = `rgba(8,12,40,${0.82 * darkness})`;
  nctx.fillRect(0, 0, VIEW_W, VIEW_H);
  nctx.globalCompositeOperation = 'destination-out';
  const cut = (x, y, r, a) => {
    const g = nctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(x, y, r, 0, Math.PI * 2);
    nctx.fill();
  };
  cut(p.x - cam.x, p.y - cam.y, 130, 0.85);
  if (p.torch > 0) cut(p.x - cam.x, p.y - cam.y, 190, 0.9);
  for (const s of game.world.structures) {
    if (s.type === 'campfire' && s.lit) {
      const flick = 225 + Math.sin(game.elapsed * 9 + s.x) * 18;
      cut(s.x - cam.x, s.y - cam.y, flick, 0.95);
    }
  }
  ctx.drawImage(night, 0, 0);
}
