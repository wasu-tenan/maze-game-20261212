// The forge: carves a district out of solid stone with a seeded backtracker,
// braids in a few loops so a wrong turn is a choice rather than a sentence,
// then hides the Dawn Gate, its key, shards, doors, snares and wardens —
// and proves the gate can be reached before Wren ever steps inside.

import { mulberry32, KEY_NAMES } from "./levels.js";
import { distanceField, farthestCell, findPath, cellKey } from "./pathfinding.js";

export const WALL = 1;
export const FLOOR = 0;

function carvePassages(grid, cols, rows, rng) {
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  const visited = new Set([cellKey(1, 1)]);
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const step of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = cell.x + step[0];
      const ny = cell.y + step[1];
      if (nx < 1 || ny < 1 || nx >= cols - 1 || ny >= rows - 1) continue;
      if (visited.has(cellKey(nx, ny))) continue;
      options.push({ x: nx, y: ny, wx: cell.x + step[0] / 2, wy: cell.y + step[1] / 2 });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rng() * options.length)];
    grid[next.wy][next.wx] = FLOOR;
    grid[next.y][next.x] = FLOOR;
    visited.add(cellKey(next.x, next.y));
    stack.push({ x: next.x, y: next.y });
  }
}

function braidLoops(grid, cols, rows, rng, braidShare) {
  let opened = 0;
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] !== WALL) continue;
      const horizontal = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
      const vertical = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
      if ((horizontal || vertical) && rng() < braidShare) {
        grid[y][x] = FLOOR;
        opened += 1;
      }
    }
  }
  return opened;
}

function floorCells(grid, cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (grid[y][x] === FLOOR) cells.push({ x, y });
    }
  }
  return cells;
}

function openNeighbours(grid, cell) {
  let count = 0;
  for (const step of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (grid[cell.y + step[1]][cell.x + step[0]] === FLOOR) count += 1;
  }
  return count;
}

function shuffled(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const held = copy[i];
    copy[i] = copy[j];
    copy[j] = held;
  }
  return copy;
}

export function forgeDistrict(district, seed, districtIndex) {
  const rng = mulberry32(seed + districtIndex * 7919);
  const { cols, rows } = district;
  const grid = [];
  for (let y = 0; y < rows; y += 1) grid.push(new Array(cols).fill(WALL));
  carvePassages(grid, cols, rows, rng);
  const loopsOpened = braidLoops(grid, cols, rows, rng, district.braid);

  const start = { x: 1, y: 1 };
  const isFloor = (g, x, y) => g[y][x] === FLOOR;
  const fromStart = distanceField(grid, cols, rows, start, isFloor);
  const exitInfo = farthestCell(fromStart, cols, rows);
  const exit = exitInfo.cell;
  const solution = findPath(grid, cols, rows, start, exit, isFloor) || [start, exit];
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const floors = floorCells(grid, cols, rows);
  const deadEnds = floors.filter((c) => openNeighbours(grid, c) === 1);

  function claim(candidates) {
    for (const cell of candidates) {
      const key = cellKey(cell.x, cell.y);
      if (!taken.has(key)) {
        taken.add(key);
        return cell;
      }
    }
    return null;
  }

  // The Brass Gate-Key hides far from the start, off the direct road if it can.
  const keyCandidates = shuffled(floors.filter((c) => {
    const d = fromStart.get(cellKey(c.x, c.y)) || 0;
    return d > exitInfo.distance * 0.45 && !onSolution.has(cellKey(c.x, c.y));
  }), rng);
  const gateKey = claim(keyCandidates) || claim(shuffled(floors, rng));

  // Locked doors guard side passages only: the road to the gate and to the
  // gate-key stays open with every door shut, which the forge verifies.
  const doors = [];
  const doorCandidates = shuffled(floors.filter((c) =>
    !onSolution.has(cellKey(c.x, c.y)) && openNeighbours(grid, c) === 2), rng);
  for (const candidate of doorCandidates) {
    if (doors.length >= district.doors) break;
    if (taken.has(cellKey(candidate.x, candidate.y))) continue;
    const blocked = new Set(doors.map((d) => cellKey(d.x, d.y)));
    blocked.add(cellKey(candidate.x, candidate.y));
    const reachable = distanceField(grid, cols, rows, start,
      (g, x, y) => g[y][x] === FLOOR && !blocked.has(cellKey(x, y)));
    if (!reachable.has(cellKey(exit.x, exit.y))) continue;
    if (gateKey && !reachable.has(cellKey(gateKey.x, gateKey.y))) continue;
    doors.push({
      x: candidate.x, y: candidate.y, open: false,
      name: KEY_NAMES[doors.length % KEY_NAMES.length].replace("Key", "Door"),
      keyName: KEY_NAMES[doors.length % KEY_NAMES.length],
    });
    taken.add(cellKey(candidate.x, candidate.y));
  }

  // A named key for every door, each one reachable with all doors shut.
  const doorKeys = [];
  for (const door of doors) {
    const cell = claim(shuffled(floors.filter((c) =>
      (fromStart.get(cellKey(c.x, c.y)) || 0) > 6), rng));
    if (cell) doorKeys.push({ x: cell.x, y: cell.y, name: door.keyName, taken: false });
  }

  const shards = [];
  const shardPool = shuffled(deadEnds.concat(floors), rng);
  for (const cell of shardPool) {
    if (shards.length >= district.shards) break;
    const claimed = claim([cell]);
    if (claimed) shards.push({ x: claimed.x, y: claimed.y, taken: false, id: shards.length });
  }

  const snares = [];
  for (const cell of shuffled(floors.filter((c) => onSolution.has(cellKey(c.x, c.y))), rng)) {
    if (snares.length >= district.snares) break;
    const claimed = claim([cell]);
    if (claimed) snares.push({ x: claimed.x, y: claimed.y, sprung: false });
  }

  const flasks = [];
  for (const cell of shuffled(floors, rng)) {
    if (flasks.length >= district.flasks) break;
    const claimed = claim([cell]);
    if (claimed) flasks.push({ x: claimed.x, y: claimed.y, taken: false });
  }

  const wardens = [];
  const wardenPool = shuffled(floors.filter((c) =>
    (fromStart.get(cellKey(c.x, c.y)) || 0) > exitInfo.distance * 0.55), rng);
  for (let i = 0; i < district.wardens; i += 1) {
    const cell = claim(wardenPool) || { x: cols - 2, y: rows - 2 };
    wardens.push({
      name: district.wardenNames[i % district.wardenNames.length],
      x: cell.x + 0.5, y: cell.y + 0.5, home: { x: cell.x, y: cell.y },
      path: [], repathIn: i * 0.4, speed: 2.05 + districtIndex * 0.22 + i * 0.15,
      wanderTarget: null,
    });
  }

  // Wall torches: decoration the renderer lights, chosen once, seeded.
  const torches = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] !== WALL) continue;
      const touchesFloor = openNeighbours(grid, { x, y }) > 0;
      if (touchesFloor && rng() < 0.10) torches.push({ x, y, phase: rng() * 6.28 });
    }
  }

  return {
    district, grid, cols, rows, start, exit, gateKey, doors, doorKeys,
    shards, snares, flasks, wardens, torches, solution,
    solutionSteps: solution.length - 1,
    floorCount: floors.length,
    deadEndCount: deadEnds.length,
    loopsOpened,
  };
}
