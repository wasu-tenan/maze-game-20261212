// Wren's night shift: input, movement, wardens, pickups, the clock, and the
// staged ?shot= states the screenshots are taken from. The forge builds the
// stone, render.js paints it — this file is the keeper walking between them.

import { DISTRICTS, KEEPER, formatClock, hashSeed } from "./levels.js";
import { forgeDistrict } from "./maze-forge.js";
import { findPath, cellKey } from "./pathfinding.js";
import { LanternAudio } from "./sound.js";
import { drawGame, cameraFor, VIEW } from "./render.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const shotMode = params.get("shot");
const seedParam = params.get("seed");
const runSeed = seedParam !== null
  ? (Number(seedParam) >>> 0 || hashSeed(seedParam))
  : (Date.now() % 900000) + 1000;

const game = {
  mode: "title",
  seed: runSeed,
  districtIndex: 0,
  level: null,
  player: { x: 1.5, y: 1.5, facingX: 1, walkPhase: 0, invulnerable: 0, slowed: 0 },
  explored: new Set(),
  exploredFloor: 0,
  exploredPercent: 0,
  elapsed: 0,
  steps: 0,
  score: 0,
  districtStartScore: 0,
  hearts: 3,
  shardsHeld: 0,
  doorKeysHeld: 0,
  hasGateKey: false,
  oil: 2,
  chalkLeft: 20,
  chalkMarks: new Set(),
  stamina: 100,
  flareTime: 0,
  clickPath: null,
  particles: [],
  floaters: [],
  log: [],
  banner: "",
  stepsToGate: 0,
  nearestWarden: null,
  lastBreakdown: [],
  bestTime: readBestTime(),
  audio: new LanternAudio(),
  totalTime: 0,
  totalSteps: 0,
  totalShards: 0,
  lockedWarnAt: 0,
  doorWarnAt: 0,
  gateCheckIn: 0,
  lastCell: "",
};

function readBestTime() {
  try {
    const value = window.localStorage.getItem("emberwick-best-district");
    return value ? Number(value) : 0;
  } catch (error) {
    return 0;
  }
}

function saveBestTime(seconds) {
  try {
    if (!game.bestTime || seconds < game.bestTime) {
      game.bestTime = seconds;
      window.localStorage.setItem("emberwick-best-district", String(seconds));
    }
  } catch (error) {
    // A hosted page may refuse storage; the run still counts without it.
  }
}

function logEvent(message) {
  game.log.push(message);
  if (game.log.length > 6) game.log.shift();
}

function setBanner(message) {
  game.banner = message;
}

function isSolidCell(cx, cy) {
  const level = game.level;
  if (cx < 0 || cy < 0 || cx >= level.cols || cy >= level.rows) return true;
  if (level.grid[cy][cx] === 1) return true;
  for (const door of level.doors) {
    if (!door.open && door.x === cx && door.y === cy) return true;
  }
  return false;
}

function passableForPath(grid, x, y) {
  if (grid[y][x] === 1) return false;
  for (const door of game.level.doors) {
    if (!door.open && door.x === x && door.y === y) return game.doorKeysHeld > 0;
  }
  return true;
}

function markExploredAround(cx, cy, radius) {
  const level = game.level;
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
      if (Math.hypot(x + 0.5 - (cx + 0.5), y + 0.5 - (cy + 0.5)) > radius) continue;
      const key = cellKey(x, y);
      if (!game.explored.has(key)) {
        game.explored.add(key);
        if (level.grid[y][x] === 0) game.exploredFloor += 1;
      }
    }
  }
  game.exploredPercent = Math.min(100,
    Math.round(game.exploredFloor / level.floorCount * 100));
}

function refreshStepsToGate() {
  const level = game.level;
  const here = { x: Math.floor(game.player.x), y: Math.floor(game.player.y) };
  let path = findPath(level.grid, level.cols, level.rows, here, level.exit, passableForPath);
  if (!path) {
    path = findPath(level.grid, level.cols, level.rows, here, level.exit,
      (grid, x, y) => grid[y][x] === 0);
  }
  game.stepsToGate = path ? path.length - 1 : 0;
}

function spawnParticles(x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random() * 0.9) * (speed || 1.6);
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.7,
      life: 0.7 + Math.random() * 0.7,
      maxLife: 1.4,
      color,
      size: 1.6 + Math.random() * 2.6,
    });
  }
}

function addFloater(x, y, textValue, color) {
  game.floaters.push({ x, y, text: textValue, color, life: 1.5 });
}

function startDistrict(index, keepScore) {
  game.districtIndex = index;
  game.level = forgeDistrict(DISTRICTS[index], game.seed, index);
  game.player.x = game.level.start.x + 0.5;
  game.player.y = game.level.start.y + 0.5;
  game.player.invulnerable = 0;
  game.player.slowed = 0;
  game.explored = new Set();
  game.exploredFloor = 0;
  game.elapsed = 0;
  game.steps = 0;
  game.hearts = 3;
  game.shardsHeld = 0;
  game.doorKeysHeld = 0;
  game.hasGateKey = false;
  game.oil = 2;
  game.chalkLeft = 20;
  game.chalkMarks = new Set();
  game.stamina = 100;
  game.flareTime = 0;
  game.clickPath = null;
  game.particles = [];
  game.floaters = [];
  if (!keepScore) game.score = 0;
  game.districtStartScore = game.score;
  game.lastCell = cellKey(game.level.start.x, game.level.start.y);
  markExploredAround(game.level.start.x, game.level.start.y, 3.1);
  refreshStepsToGate();
  const district = DISTRICTS[index];
  setBanner("District " + (index + 1) + "/5 · " + district.name + " — find the Brass Gate-Key, " +
    "gather " + Math.ceil(district.shards / 2) + "+ of " + district.shards +
    " ember shards, reach the Dawn Gate (" + game.level.solutionSteps + " steps by the true road).");
  logEvent("Entered " + district.name + " (" + district.cols + "×" + district.rows + ")");
  logEvent(game.level.wardens.map((w) => w.name).join(" + ") + " on patrol");
}

function completeDistrict() {
  const district = DISTRICTS[game.districtIndex];
  const parBonus = Math.max(0, Math.round((district.parSeconds - game.elapsed) * 10));
  const shardBonus = game.shardsHeld * 150;
  const mapBonus = game.exploredPercent * 5;
  const heartBonus = game.hearts * 250;
  const districtScore = 1000 + parBonus + shardBonus + mapBonus + heartBonus;
  game.score = game.districtStartScore + districtScore;
  game.totalTime += game.elapsed;
  game.totalSteps += game.steps;
  game.totalShards += game.shardsHeld;
  saveBestTime(game.elapsed);
  game.lastBreakdown = [
    ["District lit — " + district.name, "1,000"],
    ["Time " + formatClock(game.elapsed) + " vs par " + formatClock(district.parSeconds),
      "+" + parBonus.toLocaleString("en-US")],
    ["Ember shards " + game.shardsHeld + "/" + district.shards,
      "+" + shardBonus.toLocaleString("en-US")],
    ["Map charted " + game.exploredPercent + "% · " + game.steps + " steps",
      "+" + mapBonus.toLocaleString("en-US")],
    ["Hearts kept " + game.hearts + "/3", "+" + heartBonus.toLocaleString("en-US")],
  ];
  if (game.districtIndex === DISTRICTS.length - 1) {
    game.lastBreakdown.push(["All 5 districts · " + formatClock(game.totalTime) +
      " · " + game.totalSteps + " steps · " + game.totalShards + " shards", "★"]);
    game.mode = "won";
  } else {
    game.mode = "complete";
  }
  game.audio.gate();
  spawnParticles(game.level.exit.x + 0.5, game.level.exit.y + 0.5, "#ffd166", 70, 2.6);
  logEvent("Dawn Gate reached in " + formatClock(game.elapsed));
}

function collectAtPlayer() {
  const level = game.level;
  const px = game.player.x;
  const py = game.player.y;
  for (const shard of level.shards) {
    if (shard.taken) continue;
    if (Math.hypot(shard.x + 0.5 - px, shard.y + 0.5 - py) < 0.55) {
      shard.taken = true;
      game.shardsHeld += 1;
      game.score += 150;
      game.audio.shard();
      spawnParticles(shard.x + 0.5, shard.y + 0.5, "#ffb84d", 16, 1.8);
      addFloater(shard.x + 0.5, shard.y, "+150 ember shard " +
        game.shardsHeld + "/" + level.district.shards, "#ffd166");
      logEvent("Ember shard " + game.shardsHeld + "/" + level.district.shards + " gathered");
      setBanner("Ember shard " + game.shardsHeld + "/" + level.district.shards +
        (game.shardsHeld >= Math.ceil(level.district.shards / 2)
          ? " — enough to light the Dawn Gate." : " — the gate wants " +
            Math.ceil(level.district.shards / 2) + "."));
    }
  }
  for (const keyItem of level.doorKeys) {
    if (keyItem.taken) continue;
    if (Math.hypot(keyItem.x + 0.5 - px, keyItem.y + 0.5 - py) < 0.55) {
      keyItem.taken = true;
      game.doorKeysHeld += 1;
      game.score += 200;
      game.audio.key();
      addFloater(keyItem.x + 0.5, keyItem.y, "+200 " + keyItem.name, "#a8ecdc");
      logEvent("Took the " + keyItem.name);
      setBanner("Took the " + keyItem.name + " — it opens one locked door.");
    }
  }
  if (level.gateKey && !game.hasGateKey &&
      Math.hypot(level.gateKey.x + 0.5 - px, level.gateKey.y + 0.5 - py) < 0.55) {
    game.hasGateKey = true;
    game.score += 400;
    game.audio.key();
    game.audio.bell();
    spawnParticles(level.gateKey.x + 0.5, level.gateKey.y + 0.5, "#ffe9a8", 30, 2.2);
    addFloater(level.gateKey.x + 0.5, level.gateKey.y, "+400 BRASS GATE-KEY", "#ffe9a8");
    logEvent("Brass Gate-Key in hand — " + game.stepsToGate + " steps to the gate");
    setBanner("The Brass Gate-Key is yours. The Dawn Gate is " + game.stepsToGate +
      " steps away — follow the gold arrow.");
  }
  for (const flask of level.flasks) {
    if (flask.taken) continue;
    if (Math.hypot(flask.x + 0.5 - px, flask.y + 0.5 - py) < 0.55) {
      flask.taken = true;
      game.oil += 1;
      game.score += 50;
      game.audio.flare();
      addFloater(flask.x + 0.5, flask.y, "+50 lantern oil (" + game.oil + ")", "#ffcf7d");
      logEvent("Lantern oil flask — " + game.oil + " in the satchel");
    }
  }
  for (const snare of level.snares) {
    if (snare.sprung) continue;
    if (Math.floor(px) === snare.x && Math.floor(py) === snare.y) {
      snare.sprung = true;
      game.elapsed += 3;
      game.player.slowed = 1.3;
      game.audio.snare();
      spawnParticles(px, py, "#7dd87d", 14, 1.5);
      addFloater(px, py - 0.6, "thorn snare! +3.0s", "#a8e6a8");
      logEvent("Thorn snare sprung — +3.0s, slowed");
      setBanner("A thorn snare! +3.0s on the clock and Wren limps for a moment.");
    }
  }
  for (const door of level.doors) {
    if (door.open) continue;
    const distance = Math.hypot(door.x + 0.5 - px, door.y + 0.5 - py);
    if (distance < 1.05 && game.doorKeysHeld > 0) {
      door.open = true;
      game.doorKeysHeld -= 1;
      game.score += 250;
      game.audio.door();
      spawnParticles(door.x + 0.5, door.y + 0.5, "#c9963c", 22, 1.7);
      addFloater(door.x + 0.5, door.y - 0.4, "+250 door opened", "#ffd166");
      logEvent("Opened the " + door.name);
      setBanner("The " + door.keyName + " turns. The " + door.name + " swings wide (+250).");
      refreshStepsToGate();
    } else if (distance < 1.05 && game.elapsed - game.doorWarnAt > 2.5) {
      game.doorWarnAt = game.elapsed;
      game.audio.locked();
      setBanner("Locked — the " + door.name + " wants its " + door.keyName + ".");
    }
  }
  if (Math.floor(px) === level.exit.x && Math.floor(py) === level.exit.y) {
    const enoughShards = game.shardsHeld >= Math.ceil(level.district.shards / 2);
    if (game.hasGateKey && enoughShards) {
      completeDistrict();
    } else if (game.elapsed - game.lockedWarnAt > 2.5) {
      game.lockedWarnAt = game.elapsed;
      game.audio.locked();
      setBanner(!game.hasGateKey
        ? "The Dawn Gate is locked — Wren needs the Brass Gate-Key first."
        : "The gate is dim — gather " + Math.ceil(level.district.shards / 2) +
          " ember shards (now " + game.shardsHeld + ") to light it.");
    }
  }
}

function movePlayer(dx, dy, dt) {
  const radius = 0.32;
  const tryX = game.player.x + dx * dt;
  const tryY = game.player.y + dy * dt;
  const blocked = (x, y) =>
    isSolidCell(Math.floor(x - radius), Math.floor(y - radius)) ||
    isSolidCell(Math.floor(x + radius), Math.floor(y - radius)) ||
    isSolidCell(Math.floor(x - radius), Math.floor(y + radius)) ||
    isSolidCell(Math.floor(x + radius), Math.floor(y + radius));
  if (!blocked(tryX, game.player.y)) game.player.x = tryX;
  if (!blocked(game.player.x, tryY)) game.player.y = tryY;
  if (dx !== 0) game.player.facingX = dx > 0 ? 1 : -1;
  game.player.walkPhase += dt * 11;
}

function updateWardens(dt) {
  const level = game.level;
  game.nearestWarden = null;
  for (const warden of level.wardens) {
    const distanceToPlayer = Math.hypot(warden.x - game.player.x, warden.y - game.player.y);
    if (!game.nearestWarden || distanceToPlayer < game.nearestWarden.distance) {
      game.nearestWarden = { name: warden.name, distance: distanceToPlayer };
    }
    warden.repathIn -= dt;
    if (warden.repathIn <= 0) {
      warden.repathIn = 0.65;
      const here = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
      let goal;
      if (distanceToPlayer < 7.5) {
        goal = { x: Math.floor(game.player.x), y: Math.floor(game.player.y) };
      } else if (warden.wanderTarget &&
          Math.hypot(warden.wanderTarget.x + 0.5 - warden.x,
            warden.wanderTarget.y + 0.5 - warden.y) > 1) {
        goal = warden.wanderTarget;
      } else {
        const floors = [];
        for (let y = 1; y < level.rows - 1; y += 1) {
          for (let x = 1; x < level.cols - 1; x += 1) {
            if (level.grid[y][x] === 0) floors.push({ x, y });
          }
        }
        warden.wanderTarget = floors[Math.floor(Math.random() * floors.length)];
        goal = warden.wanderTarget;
      }
      const path = findPath(level.grid, level.cols, level.rows, here, goal,
        (grid, x, y) => grid[y][x] === 0 &&
          !level.doors.some((d) => !d.open && d.x === x && d.y === y));
      warden.path = path ? path.slice(1) : [];
    }
    if (warden.path.length > 0) {
      const target = warden.path[0];
      const tx = target.x + 0.5;
      const ty = target.y + 0.5;
      const dx = tx - warden.x;
      const dy = ty - warden.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.08) {
        warden.path.shift();
      } else {
        const speed = warden.speed * (distanceToPlayer < 7.5 ? 1 : 0.62);
        warden.x += dx / length * speed * dt;
        warden.y += dy / length * speed * dt;
      }
    }
    if (distanceToPlayer < 0.58 && game.player.invulnerable <= 0 && game.mode === "playing") {
      game.hearts -= 1;
      game.elapsed += 5;
      game.player.invulnerable = 2.2;
      game.audio.hurt();
      spawnParticles(game.player.x, game.player.y, "#ff5a5a", 26, 2.2);
      addFloater(game.player.x, game.player.y - 0.8,
        warden.name + " caught Wren! −1 heart, +5.0s", "#ffb3b3");
      logEvent(warden.name + " caught Wren — " + game.hearts + " hearts left");
      const awayX = game.player.x - warden.x;
      const awayY = game.player.y - warden.y;
      const awayLength = Math.hypot(awayX, awayY) || 1;
      movePlayer(awayX / awayLength * 6, awayY / awayLength * 6, 0.16);
      warden.path = [];
      warden.repathIn = 1.2;
      if (game.hearts <= 0) {
        game.mode = "gameover";
        setBanner("The lantern gutters out in " + level.district.name + ".");
      } else {
        setBanner(warden.name + " caught Wren! −1 heart, +5.0s. " +
          game.hearts + " hearts remain — dash (SHIFT) to break away.");
      }
    }
  }
}

const keysDown = new Set();

function updatePlaying(dt) {
  game.elapsed += dt;
  game.player.invulnerable = Math.max(0, game.player.invulnerable - dt);
  game.player.slowed = Math.max(0, game.player.slowed - dt);
  game.flareTime = Math.max(0, game.flareTime - dt);

  let dx = 0;
  let dy = 0;
  if (keysDown.has("arrowleft") || keysDown.has("a")) dx -= 1;
  if (keysDown.has("arrowright") || keysDown.has("d")) dx += 1;
  if (keysDown.has("arrowup") || keysDown.has("w")) dy -= 1;
  if (keysDown.has("arrowdown") || keysDown.has("s")) dy += 1;

  const dashing = (keysDown.has("shift")) && game.stamina > 1 && (dx !== 0 || dy !== 0);
  if (dashing) game.stamina = Math.max(0, game.stamina - dt * 42);
  else game.stamina = Math.min(100, game.stamina + dt * 20);

  if (dx !== 0 || dy !== 0) {
    game.clickPath = null;
    const length = Math.hypot(dx, dy);
    const speed = (dashing ? 7.4 : 4.7) * (game.player.slowed > 0 ? 0.55 : 1);
    movePlayer(dx / length * speed, dy / length * speed, dt);
    if (Math.random() < dt * 5) game.audio.step();
  } else if (game.clickPath && game.clickPath.length > 0) {
    const target = game.clickPath[0];
    const tx = target.x + 0.5;
    const ty = target.y + 0.5;
    const ddx = tx - game.player.x;
    const ddy = ty - game.player.y;
    const length = Math.hypot(ddx, ddy);
    if (length < 0.09) {
      game.clickPath.shift();
      if (game.clickPath.length === 0) game.clickPath = null;
    } else {
      const speed = 4.7 * (game.player.slowed > 0 ? 0.55 : 1);
      movePlayer(ddx / length * speed, ddy / length * speed, dt);
    }
  }

  const cellNow = cellKey(Math.floor(game.player.x), Math.floor(game.player.y));
  if (cellNow !== game.lastCell) {
    game.lastCell = cellNow;
    game.steps += 1;
    markExploredAround(Math.floor(game.player.x), Math.floor(game.player.y),
      game.flareTime > 0 ? 5.2 : 3.1);
    refreshStepsToGate();
  }
  collectAtPlayer();
  if (game.mode === "playing") updateWardens(dt);
}

function updateParticles(dt) {
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= dt * 1.1;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const floater of game.floaters) {
    floater.y -= dt * 0.55;
    floater.life -= dt;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
}

function advanceFromOverlay() {
  game.audio.wake();
  if (game.mode === "title") {
    game.mode = "playing";
    setBanner("District 1/5 · Emberwick Gate — the Brass Gate-Key glints somewhere east. " +
      "Follow the gold Dawn Gate arrow, but the key comes first.");
    logEvent("Old Mother Glow lit — dawn in 5 districts");
  } else if (game.mode === "complete") {
    startDistrict(game.districtIndex + 1, true);
    game.mode = "playing";
  } else if (game.mode === "won") {
    game.seed = (Date.now() % 900000) + 1000;
    game.totalTime = 0;
    game.totalSteps = 0;
    game.totalShards = 0;
    game.log = [];
    startDistrict(0, false);
    game.mode = "playing";
  } else if (game.mode === "gameover") {
    game.score = game.districtStartScore;
    startDistrict(game.districtIndex, true);
    game.mode = "playing";
  } else if (game.mode === "paused") {
    game.mode = "playing";
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  game.audio.wake();
  keysDown.add(key === " " ? "space" : key);
  if (key === "enter" && game.mode !== "playing") advanceFromOverlay();
  if (key === "p" || key === "escape") {
    if (game.mode === "playing") game.mode = "paused";
    else if (game.mode === "paused") game.mode = "playing";
  }
  if (key === "m") {
    const muted = game.audio.toggleMute();
    setBanner(muted ? "Sound off — Old Mother Glow hums silently." : "Sound on.");
  }
  if (key === "r" && (game.mode === "playing" || game.mode === "paused")) {
    game.score = game.districtStartScore;
    startDistrict(game.districtIndex, true);
    game.mode = "playing";
    logEvent("District restarted — clock back to 0:00.0");
  }
  if (key === " " && game.mode === "playing") {
    const here = cellKey(Math.floor(game.player.x), Math.floor(game.player.y));
    if (game.chalkMarks.has(here)) {
      game.chalkMarks.delete(here);
      game.chalkLeft += 1;
      setBanner("Chalk mark wiped away. " + game.chalkLeft + " chalk left.");
    } else if (game.chalkLeft > 0) {
      game.chalkMarks.add(here);
      game.chalkLeft -= 1;
      game.audio.chalk();
      setBanner("Chalk ✕ dropped — " + game.chalkLeft +
        " left. Marked corridors are corridors already tried.");
    }
  }
  if (key === "f" && game.mode === "playing") {
    if (game.oil > 0 && game.flareTime <= 0) {
      game.oil -= 1;
      game.flareTime = 4;
      game.audio.flare();
      markExploredAround(Math.floor(game.player.x), Math.floor(game.player.y), 6.2);
      spawnParticles(game.player.x, game.player.y, "#ffd98a", 36, 2.4);
      setBanner("Lantern flare! The map drinks in the light — now " +
        game.exploredPercent + "% charted. Oil left: " + game.oil + ".");
      logEvent("Lantern flare — map " + game.exploredPercent + "% charted");
    } else if (game.oil <= 0) {
      setBanner("No lantern oil left — flasks hide in the side passages.");
    }
  }
});

window.addEventListener("keyup", (event) => {
  keysDown.delete(event.key.toLowerCase());
});

canvas.addEventListener("click", (event) => {
  game.audio.wake();
  const rect = canvas.getBoundingClientRect();
  const clickX = (event.clientX - rect.left) / rect.width * 1152;
  const clickY = (event.clientY - rect.top) / rect.height * 720;
  if (game.mode !== "playing") {
    advanceFromOverlay();
    return;
  }
  if (clickX < VIEW.x || clickX > VIEW.x + VIEW.w ||
      clickY < VIEW.y || clickY > VIEW.y + VIEW.h) return;
  const cam = cameraFor(game);
  const cellX = Math.floor(cam.x + (clickX - VIEW.x) / VIEW.tile);
  const cellY = Math.floor(cam.y + (clickY - VIEW.y) / VIEW.tile);
  const level = game.level;
  if (cellX < 0 || cellY < 0 || cellX >= level.cols || cellY >= level.rows) return;
  if (level.grid[cellY][cellX] === 1) {
    setBanner("Solid stone — click a corridor and Wren will pathfind there.");
    return;
  }
  const here = { x: Math.floor(game.player.x), y: Math.floor(game.player.y) };
  const path = findPath(level.grid, level.cols, level.rows, here,
    { x: cellX, y: cellY }, passableForPath);
  if (path && path.length > 1) {
    game.clickPath = path.slice(1);
    setBanner("Pathfinding — " + (path.length - 1) + " steps to the marked corridor. " +
      "WASD takes back control.");
  } else {
    setBanner("No open road there yet — a locked door may bar the way.");
  }
});

// Staged states for screenshots: real mid-run moments, built by walking the
// true road part-way, charting the map around it, and gathering some shards.
function stageRun(districtIndex, fraction, options) {
  startDistrict(districtIndex, false);
  const level = game.level;
  const road = level.solution;
  const stopAt = Math.max(2, Math.min(road.length - 2, Math.floor(road.length * fraction)));
  for (let i = 0; i <= stopAt; i += 1) {
    markExploredAround(road[i].x, road[i].y, options.exploreRadius || 3.4);
    if (i % 6 === 3) {
      markExploredAround(road[i].x, road[i].y, (options.exploreRadius || 3.4) + 1.6);
    }
  }
  const here = road[stopAt];
  game.player.x = here.x + 0.5;
  game.player.y = here.y + 0.5;
  game.player.facingX = 1;
  game.player.invulnerable = 999;
  game.lastCell = cellKey(here.x, here.y);

  const shardsByDistance = level.shards.slice().sort((a, b) =>
    Math.hypot(b.x - here.x, b.y - here.y) - Math.hypot(a.x - here.x, a.y - here.y));
  for (let i = 0; i < options.shards; i += 1) {
    if (shardsByDistance[i]) shardsByDistance[i].taken = true;
  }
  game.shardsHeld = options.shards;
  game.hasGateKey = Boolean(options.gateKey);
  game.doorKeysHeld = options.doorKeys || 0;
  if (level.doorKeys[0] && options.doorKeys) level.doorKeys[0].taken = true;
  game.hearts = options.hearts;
  game.elapsed = options.elapsed;
  game.steps = options.steps;
  game.score = options.score;
  game.oil = options.oil;
  game.chalkLeft = options.chalk;
  game.stamina = options.stamina;
  for (let i = 0; i < (options.chalkMarks || 0); i += 1) {
    const cell = road[Math.max(0, stopAt - 4 - i * 7)];
    if (cell) game.chalkMarks.add(cellKey(cell.x, cell.y));
  }
  if (level.wardens[0] && options.wardenAhead) {
    const spot = road[Math.min(road.length - 1, stopAt + options.wardenAhead)];
    level.wardens[0].x = spot.x + 0.5;
    level.wardens[0].y = spot.y + 0.5;
  }
  if (options.showPath) {
    game.clickPath = road.slice(stopAt + 1, stopAt + 14);
  }
  game.log = options.log.slice();
  setBanner(options.banner);
  refreshStepsToGate();
  game.nearestWarden = null;
  for (const warden of level.wardens) {
    const distance = Math.hypot(warden.x - game.player.x, warden.y - game.player.y);
    if (!game.nearestWarden || distance < game.nearestWarden.distance) {
      game.nearestWarden = { name: warden.name, distance };
    }
  }
  spawnParticles(game.player.x, game.player.y, "#ffd98a", 22, 1.5);
  spawnParticles(game.player.x + 1.4, game.player.y - 0.6, "#ffb84d", 12, 1.2);
}

function setupShot(name) {
  if (name === "play") {
    stageRun(2, 0.84, {
      exploreRadius: 4.6,
      shards: 7, gateKey: true, doorKeys: 1, hearts: 3,
      elapsed: 83.4, steps: 214, score: 2450, oil: 2, chalk: 14, stamina: 72,
      chalkMarks: 3, wardenAhead: 5, showPath: true,
      log: ["Brass Gate-Key in hand", "Ember shard 7/12 gathered",
        "Opened the Verdigris Door (+250)"],
      banner: "The Brasswood, district 3/5 — gate-key in hand, 7/12 shards lit, " +
        "Brother Hollow ahead. The gold arrow counts the road home.",
    });
    game.mode = "playing";
  } else if (name === "deep") {
    stageRun(3, 0.5, {
      shards: 5, gateKey: false, doorKeys: 1, hearts: 2,
      elapsed: 121.7, steps: 287, score: 1980, oil: 1, chalk: 9, stamina: 38,
      chalkMarks: 4, wardenAhead: 4, showPath: true, exploreRadius: 4.6,
      log: ["Thorn snare sprung — +3.0s", "Took the Vesper Key of the Ninth Bell",
        "Sister Brine caught Wren — 2 hearts left"],
      banner: "Vesperine Vaults, district 4/5 — no gate-key yet, 5/14 shards, " +
        "2 hearts. Sister Brine is hunting by shortest path.",
    });
    game.mode = "playing";
  } else if (name === "end") {
    stageRun(0, 0.97, {
      shards: 7, gateKey: true, doorKeys: 0, hearts: 3,
      elapsed: 64.2, steps: 158, score: 1050, oil: 3, chalk: 16, stamina: 100,
      chalkMarks: 2, exploreRadius: 4.4,
      log: ["Brass Gate-Key in hand", "Ember shard 7/8 gathered",
        "Dawn Gate reached in 1:04.2"],
      banner: "Emberwick Gate lit in 1:04.2 — under the 1:15.0 par.",
    });
    game.player.x = game.level.exit.x + 0.5;
    game.player.y = game.level.exit.y + 0.5;
    game.stepsToGate = 0;
    completeDistrict();
  } else {
    stageRun(0, 0.3, {
      shards: 2, gateKey: false, doorKeys: 0, hearts: 3,
      elapsed: 0, steps: 0, score: 0, oil: 2, chalk: 20, stamina: 100,
      log: ["Entered Emberwick Gate (21×15)", "Brother Hollow on patrol"],
      banner: "Five districts, one lantern, and dawn coming whether Wren is ready or not.",
    });
    game.mode = "title";
  }
}

if (shotMode) {
  setupShot(shotMode);
} else {
  startDistrict(0, false);
  game.mode = "title";
  setBanner("Five districts, one lantern, and dawn coming whether Wren is ready or not. " +
    "Press ENTER to light Old Mother Glow.");
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (game.mode === "playing" && !shotMode) updatePlaying(dt);
  updateParticles(dt);
  drawGame(ctx, game, timestamp / 1000);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);

// A tiny handle for play-testing in the console; harmless in the browser.
window.emberwick = { game, startDistrict, DISTRICTS, KEEPER };
