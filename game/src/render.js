// Painting Emberwick: stone, lantern-light, fog, the filling map, and every
// counter Wren is judged by — timer, steps, shards, score, map percentage.
// The first screenshot must read at a glance, so the HUD names things and
// counts them: "Dawn Gate · 142 steps NE", "Ember shards 7/12", "Map 68%".

import { DISTRICTS, KEEPER, formatClock } from "./levels.js";
import { cellKey } from "./pathfinding.js";

export const VIEW = { x: 14, y: 66, w: 748, h: 528, tile: 44 };
export const PANEL = { x: 776, y: 66, w: 362, h: 528 };
export const START_BUTTON = { x: 96, y: 520, w: 300, h: 54 };
export const NEXT_BUTTON = { x: 426, y: 520, w: 300, h: 54 };

function speckle(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || "rgba(16,20,42,0.92)";
  ctx.strokeStyle = "rgba(201,150,60,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = (weight || "") + " " + size + "px Georgia, serif";
  ctx.fillStyle = color;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x, y);
}

export function cameraFor(game) {
  const level = game.level;
  const viewCols = VIEW.w / VIEW.tile;
  const viewRows = VIEW.h / VIEW.tile;
  const camX = Math.max(0, Math.min(level.cols - viewCols, game.player.x - viewCols / 2));
  const camY = Math.max(0, Math.min(level.rows - viewRows, game.player.y - viewRows / 2));
  return { x: camX, y: camY };
}

function drawTile(ctx, game, cx, cy, px, py, explored, near) {
  const level = game.level;
  const district = level.district;
  const tile = VIEW.tile;
  const isWall = level.grid[cy][cx] === 1;
  if (!explored) {
    ctx.fillStyle = isWall ? "#1a2044" : "#121836";
    ctx.fillRect(px, py, tile, tile);
    if (isWall) {
      ctx.fillStyle = "rgba(120,134,200,0.28)";
      ctx.fillRect(px + 3, py + 3, tile - 6, 5);
    }
    return;
  }
  if (isWall) {
    ctx.fillStyle = district.wall;
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = district.wallTop;
    ctx.fillRect(px, py, tile, 11);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(px, py + tile - 7, tile, 7);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    ctx.beginPath();
    ctx.moveTo(px + 4 + speckle(cx, cy, 1) * 18, py + 20);
    ctx.lineTo(px + tile - 6, py + 20);
    ctx.moveTo(px + 6, py + 33);
    ctx.lineTo(px + 18 + speckle(cx, cy, 2) * 20, py + 33);
    ctx.stroke();
    if (speckle(cx, cy, 3) > 0.62) {
      ctx.fillStyle = "rgba(110,190,120,0.5)";
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(px + 7 + speckle(cx, cy, 10 + i) * 30, py + 24 + speckle(cx, cy, 20 + i) * 14, 2.4, 0, 6.29);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = (cx + cy) % 2 === 0 ? district.floorA : district.floorB;
    ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    if (speckle(cx, cy, 4) > 0.55) {
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      const ox = px + 8 + speckle(cx, cy, 5) * 24;
      const oy = py + 8 + speckle(cx, cy, 6) * 24;
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + 9, oy + 5);
      ctx.lineTo(ox + 5, oy + 13);
      ctx.stroke();
    }
    if (speckle(cx, cy, 7) > 0.8) {
      ctx.fillStyle = "rgba(255,205,120,0.16)";
      ctx.beginPath();
      ctx.arc(px + 12 + speckle(cx, cy, 8) * 20, py + 12 + speckle(cx, cy, 9) * 20, 3, 0, 6.29);
      ctx.fill();
    }
  }
  if (!near) {
    ctx.fillStyle = "rgba(5,7,20,0.20)";
    ctx.fillRect(px, py, tile, tile);
  }
}

function drawShard(ctx, px, py, time, id) {
  const bob = Math.sin(time * 3 + id * 1.7) * 3;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, 20);
  glow.addColorStop(0, "rgba(255,190,80,0.85)");
  glow.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py + bob, 20, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.strokeStyle = "#fff3c4";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(px, py - 11 + bob);
  ctx.lineTo(px + 7, py + bob);
  ctx.lineTo(px, py + 11 + bob);
  ctx.lineTo(px - 7, py + bob);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
}

function drawKey(ctx, px, py, time, color) {
  const bob = Math.sin(time * 2.4) * 2.5;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, 22);
  glow.addColorStop(0, "rgba(255,220,130,0.8)");
  glow.addColorStop(1, "rgba(255,200,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py + bob, 22, 0, 6.29); ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(px - 7, py + bob, 6, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - 2, py + bob);
  ctx.lineTo(px + 13, py + bob);
  ctx.moveTo(px + 8, py + bob);
  ctx.lineTo(px + 8, py + 7 + bob);
  ctx.moveTo(px + 13, py + bob);
  ctx.lineTo(px + 13, py + 8 + bob);
  ctx.stroke();
}

function drawExitGate(ctx, game, px, py, time) {
  const tile = VIEW.tile;
  const pulse = 0.72 + Math.sin(time * 2.6) * 0.28;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, 58);
  glow.addColorStop(0, "rgba(255,236,170," + (0.95 * pulse) + ")");
  glow.addColorStop(0.55, "rgba(255,180,70,0.38)");
  glow.addColorStop(1, "rgba(255,160,50,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, 58, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(255,244,200,0.95)";
  ctx.beginPath();
  ctx.moveTo(px - 15, py + 19);
  ctx.lineTo(px - 15, py - 8);
  ctx.quadraticCurveTo(px, py - 27, px + 15, py - 8);
  ctx.lineTo(px + 15, py + 19);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#c9963c";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = "#8a5a1d";
  ctx.beginPath(); ctx.arc(px, py + 1, 4.5, 0, 6.29); ctx.fill();
  for (let i = 0; i < 6; i += 1) {
    const angle = time * 1.4 + i * 1.047;
    ctx.fillStyle = "rgba(255,220,140,0.9)";
    ctx.beginPath();
    ctx.arc(px + Math.cos(angle) * 21, py + Math.sin(angle) * 15, 2.2, 0, 6.29);
    ctx.fill();
  }
  text(ctx, game.hasGateKey ? "DAWN GATE — OPEN" : "DAWN GATE · LOCKED",
    px, py - tile / 2 - 6, 12.5, "#ffe9a8", "center", "bold");
}

function drawDoor(ctx, door, px, py) {
  const tile = VIEW.tile;
  ctx.fillStyle = door.open ? "rgba(120,90,50,0.35)" : "#6e4a22";
  ctx.fillRect(px - tile / 2 + 4, py - tile / 2 + 2, tile - 8, tile - 4);
  ctx.strokeStyle = "#c9963c";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(px - tile / 2 + 4, py - tile / 2 + 2, tile - 8, tile - 4);
  ctx.beginPath();
  for (let i = 1; i < 4; i += 1) {
    ctx.moveTo(px - tile / 2 + 4 + i * (tile - 8) / 4, py - tile / 2 + 3);
    ctx.lineTo(px - tile / 2 + 4 + i * (tile - 8) / 4, py + tile / 2 - 3);
  }
  ctx.stroke();
  if (!door.open) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(px, py, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#5a3a10";
    ctx.beginPath(); ctx.arc(px, py - 1.5, 2.4, 0, 6.29); ctx.fill();
    ctx.fillRect(px - 1.4, py - 1, 2.8, 6);
  }
}

function drawKeeper(ctx, game, px, py, time) {
  const player = game.player;
  const bob = Math.abs(Math.sin(player.walkPhase)) * 2.4;
  const glow = ctx.createRadialGradient(px, py - 6, 2, px, py - 6, 76);
  glow.addColorStop(0, "rgba(255,205,110,0.5)");
  glow.addColorStop(1, "rgba(255,170,60,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py - 6, 76, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath(); ctx.ellipse(px, py + 17, 13, 4.5, 0, 0, 6.29); ctx.fill();
  const flicker = player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.globalAlpha = flicker ? 0.45 : 1;
  ctx.fillStyle = "#b33a3a";
  ctx.beginPath();
  ctx.moveTo(px, py - 20 - bob);
  ctx.quadraticCurveTo(px + 14, py - 2 - bob, px + 11, py + 16);
  ctx.lineTo(px - 11, py + 16);
  ctx.quadraticCurveTo(px - 14, py - 2 - bob, px, py - 20 - bob);
  ctx.fill();
  ctx.fillStyle = "#8c2b2b";
  ctx.beginPath();
  ctx.moveTo(px, py - 20 - bob);
  ctx.quadraticCurveTo(px + 14, py - 2 - bob, px + 11, py + 16);
  ctx.lineTo(px + 2, py + 16);
  ctx.quadraticCurveTo(px + 5, py - 4 - bob, px, py - 20 - bob);
  ctx.fill();
  ctx.fillStyle = "#f2c99b";
  ctx.beginPath(); ctx.arc(px, py - 13 - bob, 7.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#5a3418";
  ctx.beginPath(); ctx.arc(px, py - 17 - bob, 7.5, Math.PI, 6.29); ctx.fill();
  const lx = px + player.facingX * 15 + 9;
  const ly = py + 2 - bob + Math.sin(time * 5) * 1.6;
  ctx.strokeStyle = "#3a2a12";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 7, py - 4 - bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  ctx.strokeStyle = "#8a5a1d";
  ctx.fillRect(lx - 5, ly - 8, 10, 14);
  ctx.strokeRect(lx - 5, ly - 8, 10, 14);
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(lx, ly - 1, 3.2, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;
  text(ctx, "Wren · keeper", px, py - 30 - bob, 11.5, "#ffe9c4", "center", "bold");
}

function drawWarden(ctx, warden, px, py, time) {
  const sway = Math.sin(time * 2.2 + warden.home.x) * 2;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, 44);
  glow.addColorStop(0, "rgba(150,80,255,0.34)");
  glow.addColorStop(1, "rgba(120,60,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, 44, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath(); ctx.ellipse(px, py + 17, 13, 4.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#241a3d";
  ctx.beginPath();
  ctx.moveTo(px + sway, py - 23);
  ctx.quadraticCurveTo(px + 16, py - 6, px + 12, py + 17);
  ctx.lineTo(px + 6, py + 11);
  ctx.lineTo(px, py + 17);
  ctx.lineTo(px - 6, py + 11);
  ctx.lineTo(px - 12, py + 17);
  ctx.quadraticCurveTo(px - 16, py - 6, px + sway, py - 23);
  ctx.fill();
  ctx.strokeStyle = "rgba(190,140,255,0.65)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#0d0a1c";
  ctx.beginPath(); ctx.arc(px + sway, py - 13, 8.5, 0, 6.29); ctx.fill();
  const blink = Math.sin(time * 0.9 + warden.home.y) > 0.96;
  if (!blink) {
    ctx.fillStyle = "#ff5a5a";
    ctx.beginPath(); ctx.arc(px + sway - 3.4, py - 13, 1.9, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(px + sway + 3.4, py - 13, 1.9, 0, 6.29); ctx.fill();
  }
  text(ctx, warden.name, px, py - 32, 11.5, "#d9b8ff", "center", "bold");
}

function drawMazeView(ctx, game, time) {
  const level = game.level;
  const cam = cameraFor(game);
  const tile = VIEW.tile;
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.fillStyle = "#0a0e22";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const startCx = Math.max(0, Math.floor(cam.x));
  const startCy = Math.max(0, Math.floor(cam.y));
  const endCx = Math.min(level.cols - 1, Math.ceil(cam.x + VIEW.w / tile));
  const endCy = Math.min(level.rows - 1, Math.ceil(cam.y + VIEW.h / tile));
  const lightRadius = game.flareTime > 0 ? 8.5 : 6.2;
  for (let cy = startCy; cy <= endCy; cy += 1) {
    for (let cx = startCx; cx <= endCx; cx += 1) {
      const px = VIEW.x + (cx - cam.x) * tile;
      const py = VIEW.y + (cy - cam.y) * tile;
      const explored = game.explored.has(cellKey(cx, cy));
      const dist = Math.hypot(cx + 0.5 - game.player.x, cy + 0.5 - game.player.y);
      drawTile(ctx, game, cx, cy, px, py, explored, dist <= lightRadius);
    }
  }
  const toScreen = (wx, wy) => ({
    x: VIEW.x + (wx - cam.x) * tile,
    y: VIEW.y + (wy - cam.y) * tile,
  });

  for (const torch of level.torches) {
    if (!game.explored.has(cellKey(torch.x, torch.y))) continue;
    const p = toScreen(torch.x + 0.5, torch.y + 0.72);
    if (p.x < VIEW.x - 30 || p.x > VIEW.x + VIEW.w + 30) continue;
    const flick = 0.8 + Math.sin(time * 11 + torch.phase) * 0.2;
    const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 34 * flick);
    glow.addColorStop(0, "rgba(255,180,80,0.55)");
    glow.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, 34 * flick, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffcf7d";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.4, 6 * flick, 0, 0, 6.29); ctx.fill();
  }

  if (game.clickPath && game.clickPath.length > 1) {
    ctx.strokeStyle = "rgba(140,230,255,0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    game.clickPath.forEach((cell, i) => {
      const p = toScreen(cell.x + 0.5, cell.y + 0.5);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const goal = game.clickPath[game.clickPath.length - 1];
    const gp = toScreen(goal.x + 0.5, goal.y + 0.5);
    ctx.strokeStyle = "#8ce6ff";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(gp.x, gp.y, 11 + Math.sin(time * 6) * 2.5, 0, 6.29); ctx.stroke();
  }

  for (const mark of game.chalkMarks) {
    const [mx, my] = mark.split(",").map(Number);
    const p = toScreen(mx + 0.5, my + 0.5);
    ctx.strokeStyle = "rgba(245,245,230,0.9)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - 7); ctx.lineTo(p.x + 7, p.y + 7);
    ctx.moveTo(p.x + 7, p.y - 7); ctx.lineTo(p.x - 7, p.y + 7);
    ctx.stroke();
  }

  for (const snare of level.snares) {
    if (snare.sprung || !game.explored.has(cellKey(snare.x, snare.y))) continue;
    const p = toScreen(snare.x + 0.5, snare.y + 0.5);
    ctx.strokeStyle = "#7dd87d";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i += 1) {
      const angle = i * 1.257 + 0.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 8);
      ctx.quadraticCurveTo(p.x + Math.cos(angle) * 9, p.y - 4,
        p.x + Math.cos(angle) * 13, p.y - 12 + Math.sin(angle) * 4);
      ctx.stroke();
    }
    text(ctx, "thorn snare", p.x, p.y + 20, 9.5, "rgba(160,230,160,0.85)", "center");
  }

  for (const flask of level.flasks) {
    if (flask.taken || !game.explored.has(cellKey(flask.x, flask.y))) continue;
    const p = toScreen(flask.x + 0.5, flask.y + 0.5);
    ctx.fillStyle = "#ffb84d";
    ctx.strokeStyle = "#8a5a1d";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(p.x - 6, p.y - 4, 12, 15, 4); ctx.fill(); ctx.stroke();
    ctx.fillRect(p.x - 3, p.y - 10, 6, 7);
    text(ctx, "oil", p.x, p.y + 22, 9.5, "#ffcf7d", "center", "bold");
  }

  for (const shard of level.shards) {
    if (shard.taken || !game.explored.has(cellKey(shard.x, shard.y))) continue;
    const p = toScreen(shard.x + 0.5, shard.y + 0.5);
    drawShard(ctx, p.x, p.y, time, shard.id);
  }

  for (const door of level.doors) {
    if (!game.explored.has(cellKey(door.x, door.y))) continue;
    const p = toScreen(door.x + 0.5, door.y + 0.5);
    drawDoor(ctx, door, p.x, p.y);
    if (!door.open) text(ctx, "locked door", p.x, p.y - 27, 10, "#ffd166", "center", "bold");
  }

  for (const keyItem of level.doorKeys) {
    if (keyItem.taken || !game.explored.has(cellKey(keyItem.x, keyItem.y))) continue;
    const p = toScreen(keyItem.x + 0.5, keyItem.y + 0.5);
    drawKey(ctx, p.x, p.y, time, "#7dd8c8");
    text(ctx, "door key", p.x, p.y + 24, 10, "#a8ecdc", "center", "bold");
  }

  if (level.gateKey && !game.hasGateKey && game.explored.has(cellKey(level.gateKey.x, level.gateKey.y))) {
    const p = toScreen(level.gateKey.x + 0.5, level.gateKey.y + 0.5);
    drawKey(ctx, p.x, p.y, time, "#ffd166");
    text(ctx, "BRASS GATE-KEY", p.x, p.y + 26, 11, "#ffe9a8", "center", "bold");
  }

  const exitP = toScreen(level.exit.x + 0.5, level.exit.y + 0.5);
  if (exitP.x > VIEW.x - 70 && exitP.x < VIEW.x + VIEW.w + 70 &&
      exitP.y > VIEW.y - 70 && exitP.y < VIEW.y + VIEW.h + 70) {
    const beacon = ctx.createLinearGradient(0, exitP.y - 190, 0, exitP.y);
    beacon.addColorStop(0, "rgba(255,220,140,0)");
    beacon.addColorStop(1, "rgba(255,220,140,0.34)");
    ctx.fillStyle = beacon;
    ctx.fillRect(exitP.x - 13, exitP.y - 190, 26, 190);
    drawExitGate(ctx, game, exitP.x, exitP.y, time);
  }

  for (const particle of game.particles) {
    const p = toScreen(particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, particle.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const warden of level.wardens) {
    const cellX = Math.floor(warden.x);
    const cellY = Math.floor(warden.y);
    if (!game.explored.has(cellKey(cellX, cellY))) continue;
    const p = toScreen(warden.x, warden.y);
    drawWarden(ctx, warden, p.x, p.y, time);
  }

  const playerP = toScreen(game.player.x, game.player.y);
  drawKeeper(ctx, game, playerP.x, playerP.y, time);

  for (const floater of game.floaters) {
    const p = toScreen(floater.x, floater.y);
    ctx.globalAlpha = Math.min(1, floater.life);
    text(ctx, floater.text, p.x, p.y, 15, floater.color, "center", "bold");
  }
  ctx.globalAlpha = 1;

  const vignette = ctx.createRadialGradient(
    playerP.x, playerP.y, 130, playerP.x, playerP.y, 520);
  vignette.addColorStop(0, "rgba(4,6,18,0)");
  vignette.addColorStop(1, "rgba(4,6,18,0.36)");
  ctx.fillStyle = vignette;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  if (game.nearestWarden && game.nearestWarden.distance < 4.2) {
    const alpha = 0.16 + Math.sin(time * 7) * 0.07;
    ctx.strokeStyle = "rgba(255,70,70," + (alpha + 0.25) + ")";
    ctx.lineWidth = 14;
    ctx.strokeRect(VIEW.x + 7, VIEW.y + 7, VIEW.w - 14, VIEW.h - 14);
    panel(ctx, VIEW.x + 10, VIEW.y + VIEW.h - 46, 356, 36, "rgba(60,12,20,0.9)");
    text(ctx, "⚠ " + game.nearestWarden.name + " is " +
      game.nearestWarden.distance.toFixed(1) + " paces away!",
      VIEW.x + 188, VIEW.y + VIEW.h - 22, 16, "#ffb3b3", "center", "bold");
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(201,150,60,0.8)";
  ctx.lineWidth = 2;
  ctx.strokeRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);

  // Compass chip: the way out is always marked, with its counted distance.
  const dx = level.exit.x + 0.5 - game.player.x;
  const dy = level.exit.y + 0.5 - game.player.y;
  const angle = Math.atan2(dy, dx);
  const compass = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const bearing = compass[Math.round(((angle * 180 / Math.PI) + 360) / 45) % 8];
  panel(ctx, VIEW.x + VIEW.w - 252, VIEW.y + VIEW.h - 46, 242, 36, "rgba(16,20,42,0.9)");
  const ax = VIEW.x + VIEW.w - 226;
  const ay = VIEW.y + VIEW.h - 28;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-7, -6); ctx.lineTo(-3, 0); ctx.lineTo(-7, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, "Dawn Gate · " + game.stepsToGate + " steps " + bearing,
    ax + 20, ay + 6, 15.5, "#ffe9a8", "left", "bold");
}

function drawMinimap(ctx, game, time) {
  const level = game.level;
  const boxX = PANEL.x + 12;
  const boxY = PANEL.y + 34;
  const boxW = PANEL.w - 24;
  const boxH = 178;
  const cell = Math.min(boxW / level.cols, boxH / level.rows);
  const mapW = cell * level.cols;
  const mapH = cell * level.rows;
  const ox = boxX + (boxW - mapW) / 2;
  const oy = boxY + (boxH - mapH) / 2;
  ctx.fillStyle = "#0a0e22";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  for (let cy = 0; cy < level.rows; cy += 1) {
    for (let cx = 0; cx < level.cols; cx += 1) {
      const explored = game.explored.has(cellKey(cx, cy));
      if (!explored) {
        ctx.fillStyle = level.grid[cy][cx] === 1 ? "#141a38" : "#0e1230";
      } else {
        ctx.fillStyle = level.grid[cy][cx] === 1 ? "#7d86b8" : "#e8d9ae";
      }
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const shard of level.shards) {
    if (shard.taken || !game.explored.has(cellKey(shard.x, shard.y))) continue;
    ctx.fillStyle = "#ff9d2e";
    ctx.beginPath();
    ctx.arc(ox + (shard.x + 0.5) * cell, oy + (shard.y + 0.5) * cell, 2.6, 0, 6.29);
    ctx.fill();
  }
  if (level.gateKey && !game.hasGateKey) {
    ctx.fillStyle = "#ffd166";
    ctx.strokeStyle = "#8a5a1d";
    const kx = ox + (level.gateKey.x + 0.5) * cell;
    const ky = oy + (level.gateKey.y + 0.5) * cell;
    ctx.beginPath(); ctx.arc(kx, ky, 4.4, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  for (const warden of level.wardens) {
    if (!game.explored.has(cellKey(Math.floor(warden.x), Math.floor(warden.y)))) continue;
    ctx.fillStyle = "#c77dff";
    ctx.beginPath();
    ctx.arc(ox + warden.x * cell, oy + warden.y * cell, 3.6, 0, 6.29);
    ctx.fill();
  }
  const exitX = ox + (level.exit.x + 0.5) * cell;
  const exitY = oy + (level.exit.y + 0.5) * cell;
  const pulse = 6 + Math.sin(time * 4) * 2;
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(exitX, exitY, pulse, 0, 6.29); ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 6 : 2.6;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const sx = exitX + Math.cos(angle) * radius;
    const sy = exitY + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill();
  text(ctx, "EXIT", exitX, exitY - 11, 10.5, "#ffe9a8", "center", "bold");
  const playerX = ox + game.player.x * cell;
  const playerY = oy + game.player.y * cell;
  ctx.fillStyle = "#ff5a5a";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(playerX, playerY, 4.6, 0, 6.29); ctx.fill(); ctx.stroke();
  text(ctx, "Wren", playerX + 8, playerY + 4, 10.5, "#ffb3b3", "left", "bold");
  ctx.strokeStyle = "rgba(201,150,60,0.65)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(boxX, boxY, boxW, boxH);
}

function drawSidePanel(ctx, game, time) {
  const level = game.level;
  const district = level.district;
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  text(ctx, "MAP OF " + district.name.toUpperCase(), PANEL.x + 14, PANEL.y + 24, 15, "#ffe9a8", "left", "bold");
  text(ctx, game.exploredPercent + "% charted", PANEL.x + PANEL.w - 14, PANEL.y + 24, 15, "#8ce6ff", "right", "bold");
  drawMinimap(ctx, game, time);
  const barY = PANEL.y + 218;
  ctx.fillStyle = "#1a2044";
  ctx.fillRect(PANEL.x + 14, barY, PANEL.w - 28, 12);
  ctx.fillStyle = "#8ce6ff";
  ctx.fillRect(PANEL.x + 14, barY, (PANEL.w - 28) * game.exploredPercent / 100, 12);
  ctx.strokeStyle = "rgba(201,150,60,0.6)";
  ctx.strokeRect(PANEL.x + 14, barY, PANEL.w - 28, 12);
  text(ctx, "The map fills as Wren walks — " + game.explored.size + " of " +
    (level.cols * level.rows) + " cells charted",
    PANEL.x + PANEL.w / 2, barY + 28, 12.5, "#c6cdea", "center");

  let y = barY + 50;
  text(ctx, "TONIGHT'S ERRANDS", PANEL.x + 14, y, 14.5, "#ffe9a8", "left", "bold");
  y += 20;
  const errands = [
    [game.hasGateKey, "Take the Brass Gate-Key" + (game.hasGateKey ? " ✓" : "")],
    [game.shardsHeld >= Math.ceil(district.shards / 2),
      "Gather ember shards — " + game.shardsHeld + "/" + district.shards +
      " (half lights the gate)"],
    [false, "Reach the Dawn Gate — " + game.stepsToGate + " steps away"],
    [game.exploredPercent >= 80, "Chart 80% of " + district.name + " — now " + game.exploredPercent + "%"],
  ];
  for (const [done, label] of errands) {
    ctx.strokeStyle = done ? "#7dd87d" : "#c9963c";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(PANEL.x + 16, y - 11, 13, 13);
    if (done) {
      ctx.strokeStyle = "#7dd87d";
      ctx.beginPath();
      ctx.moveTo(PANEL.x + 18, y - 5);
      ctx.lineTo(PANEL.x + 22, y - 1);
      ctx.lineTo(PANEL.x + 28, y - 10);
      ctx.stroke();
    }
    text(ctx, label, PANEL.x + 38, y, 13.5, done ? "#a8e6a8" : "#e6e9f7");
    y += 19;
  }

  y += 2;
  text(ctx, "WREN'S SATCHEL", PANEL.x + 14, y, 14.5, "#ffe9a8", "left", "bold");
  y += 19;
  const satchel = "🗝 door keys " + game.doorKeysHeld +
    "   ·   🧪 lantern oil " + game.oil +
    "   ·   ✕ chalk " + game.chalkLeft;
  text(ctx, satchel, PANEL.x + 14, y, 13.5, "#e6e9f7");
  y += 18;
  text(ctx, "◆ shards " + game.shardsHeld + "/" + district.shards +
    "   ·   ♥ hearts " + game.hearts + "/3" +
    "   ·   ⚡ dash " + Math.round(game.stamina) + "%",
    PANEL.x + 14, y, 13.5, "#e6e9f7");
  y += 22;
  text(ctx, "LEGEND  ◆ shard   ★ Dawn Gate   ● Wren   ● warden   ● gate-key",
    PANEL.x + 14, y, 11.5, "#9aa3c7");
  y += 21;
  text(ctx, "KEEPER'S LOG", PANEL.x + 14, y, 14.5, "#ffe9a8", "left", "bold");
  y += 18;
  for (const entry of game.log.slice(-3)) {
    text(ctx, "· " + entry, PANEL.x + 14, y, 12.5, "#c6cdea");
    y += 17;
  }
}

function drawTopBar(ctx, game) {
  const district = game.level.district;
  panel(ctx, 14, 10, 1124, 48);
  text(ctx, "🏮 LANTERN KEEPER", 28, 41, 17, "#ffe9a8", "left", "bold");
  text(ctx, "District " + (game.districtIndex + 1) + "/5 · " + district.name +
    " · " + district.cols + "×" + district.rows,
    478, 41, 14.5, "#c6cdea", "center", "bold");
  const stats = [
    ["⏱ " + formatClock(game.elapsed), "par " + formatClock(district.parSeconds)],
    ["👣 " + game.steps + " steps", "best " + (game.bestTime ? formatClock(game.bestTime) : "—")],
    ["◆ " + game.shardsHeld + "/" + district.shards, "score " + game.score],
    ["♥".repeat(Math.max(0, game.hearts)) + "♡".repeat(Math.max(0, 3 - game.hearts)), "map " + game.exploredPercent + "%"],
  ];
  let x = 700;
  for (const [big, small] of stats) {
    text(ctx, big, x, 34, 16.5, "#ffffff", "left", "bold");
    text(ctx, small, x, 51, 11, "#9aa3c7");
    x += 112;
  }
}

function drawBottomBar(ctx, game) {
  panel(ctx, 14, 604, 1124, 102);
  text(ctx, game.banner, 28, 634, 17.5, "#ffe9c4", "left", "bold");
  text(ctx, "WASD / ←↑↓→ move · CLICK a corridor to pathfind · SHIFT dash · SPACE drop chalk (" +
    game.chalkLeft + " left) · F lantern flare (1 oil) · P pause · R restart district · M " +
    (game.audio.muted ? "unmute" : "mute") + " · seed " + game.seed,
    28, 662, 14, "#c6cdea");
  const district = game.level.district;
  text(ctx, district.keeperNote + "  Wardens tonight: " +
    game.level.wardens.map((w) => w.name).join(" + ") +
    " — a touch costs 1 heart and +5.0s. Thorn snares cost +3.0s. Wrong turns are never free.",
    28, 688, 13.5, "#9aa3c7");
}

function drawTitleOverlay(ctx, game, time) {
  ctx.fillStyle = "rgba(6,8,22,0.62)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  panel(ctx, 56, 92, 664, 470, "rgba(14,18,40,0.96)");
  text(ctx, "🏮 THE LANTERN KEEPER", 388, 152, 40, "#ffe9a8", "center", "bold");
  text(ctx, "OF EMBERWICK", 388, 192, 40, "#ffd166", "center", "bold");
  text(ctx, "Wren Halloway must light 5 districts before dawn — every run timed,",
    388, 224, 16, "#e6e9f7", "center");
  text(ctx, "every step counted, every corridor charted on a map that fills as she walks.",
    388, 246, 16, "#e6e9f7", "center");
  const features = [
    "5 seeded districts, 21×15 → 37×23, each harder for a reason",
    "Find the Brass Gate-Key, gather ember shards, reach the Dawn Gate",
    "Locked doors + named keys · thorn snares (+3.0s) · lantern oil + flares",
    "Wardens hunt by shortest path — a touch costs 1 heart and +5.0s",
    "Click-to-pathfind, chalk marks, dash stamina, fog-of-war minimap",
  ];
  let y = 276;
  for (const feature of features) {
    text(ctx, "◆  " + feature, 108, y, 15.5, "#c6cdea");
    y += 24;
  }
  y += 4;
  DISTRICTS.forEach((district, i) => {
    text(ctx, (i + 1) + ". " + district.name + "  " + district.cols + "×" + district.rows +
      "  ·  " + district.shards + " shards  ·  " + district.wardens +
      (district.wardens === 1 ? " warden" : " wardens") + "  ·  par " + formatClock(district.parSeconds),
      108, y, 14.5, i === 0 ? "#ffe9a8" : "#9aa3c7", "left", i === 0 ? "bold" : "");
    y += 20;
  });
  const pulse = 0.85 + Math.sin(time * 4) * 0.15;
  ctx.fillStyle = "rgba(201,120,40," + pulse + ")";
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(START_BUTTON.x + 140, START_BUTTON.y - 34, START_BUTTON.w, START_BUTTON.h, 12);
  ctx.fill(); ctx.stroke();
  text(ctx, "▶  LIGHT THE LANTERN — ENTER", 386, START_BUTTON.y, 19, "#fff6d8", "center", "bold");
}

function drawCompleteOverlay(ctx, game, final) {
  ctx.fillStyle = "rgba(6,8,22,0.58)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  panel(ctx, 96, 104, 584, 452, "rgba(14,18,40,0.97)");
  const district = game.level.district;
  text(ctx, final ? "🌅 DAWN OVER EMBERWICK" : "★ DAWN GATE REACHED ★",
    388, 162, 33, "#ffe9a8", "center", "bold");
  text(ctx, final
    ? "All 5 districts lit. Wren hangs Old Mother Glow by the door."
    : district.name + " is lit. " + DISTRICTS[game.districtIndex + 1].name + " waits in the dark.",
    388, 192, 15.5, "#e6e9f7", "center");
  const rows = game.lastBreakdown;
  let y = 232;
  for (const [label, value] of rows) {
    text(ctx, label, 150, y, 16, "#c6cdea");
    text(ctx, value, 626, y, 16, "#ffffff", "right", "bold");
    ctx.strokeStyle = "rgba(201,150,60,0.3)";
    ctx.beginPath(); ctx.moveTo(150, y + 8); ctx.lineTo(626, y + 8); ctx.stroke();
    y += 32;
  }
  text(ctx, "TOTAL SCORE  " + game.score, 388, y + 16, 25, "#ffd166", "center", "bold");
  ctx.fillStyle = "rgba(201,120,40,0.95)";
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(NEXT_BUTTON.x - 150, NEXT_BUTTON.y - 34, NEXT_BUTTON.w, NEXT_BUTTON.h, 12);
  ctx.fill(); ctx.stroke();
  text(ctx, final ? "↻  PLAY AGAIN — NEW SEED" : "▶  NEXT DISTRICT — ENTER",
    426, NEXT_BUTTON.y, 18, "#fff6d8", "center", "bold");
}

function drawPauseOverlay(ctx, game) {
  ctx.fillStyle = "rgba(6,8,22,0.66)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  panel(ctx, 196, 216, 384, 220, "rgba(14,18,40,0.97)");
  text(ctx, "⏸ LANTERN DIMMED", 388, 282, 30, "#ffe9a8", "center", "bold");
  text(ctx, "Paused at " + formatClock(game.elapsed) + " · " + game.steps +
    " steps · map " + game.exploredPercent + "%", 388, 318, 16, "#e6e9f7", "center");
  text(ctx, "P or click to relight · R restart district", 388, 352, 15, "#9aa3c7", "center");
  text(ctx, "The wardens wait. They are good at waiting.", 388, 384, 14.5, "#c6cdea", "center");
}

function drawGameOverOverlay(ctx, game) {
  ctx.fillStyle = "rgba(20,4,10,0.66)";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  panel(ctx, 156, 196, 464, 252, "rgba(30,10,22,0.97)");
  text(ctx, "🕯 THE LANTERN GUTTERS", 388, 262, 30, "#ffb3b3", "center", "bold");
  text(ctx, "The wardens of " + game.level.district.name + " found Wren at " +
    formatClock(game.elapsed) + ".", 388, 298, 15.5, "#e6e9f7", "center");
  text(ctx, game.steps + " steps · " + game.shardsHeld + " shards · map " +
    game.exploredPercent + "% charted · score " + game.score,
    388, 328, 15.5, "#c6cdea", "center");
  text(ctx, "ENTER — relight and retry this district", 388, 376, 17, "#ffe9a8", "center", "bold");
}

export function drawGame(ctx, game, time) {
  ctx.fillStyle = "#0a0d1a";
  ctx.fillRect(0, 0, 1152, 720);
  drawTopBar(ctx, game);
  drawMazeView(ctx, game, time);
  drawSidePanel(ctx, game, time);
  drawBottomBar(ctx, game);
  if (game.mode === "title") drawTitleOverlay(ctx, game, time);
  if (game.mode === "paused") drawPauseOverlay(ctx, game);
  if (game.mode === "complete") drawCompleteOverlay(ctx, game, false);
  if (game.mode === "won") drawCompleteOverlay(ctx, game, true);
  if (game.mode === "gameover") drawGameOverOverlay(ctx, game);
}
