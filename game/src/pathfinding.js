// Breadth-first paths over the maze grid: used for click-to-move, for the
// wardens' hunting, for the "steps to the Dawn Gate" counter, and to prove
// every district can actually be finished before it is handed to Wren.

export function cellKey(x, y) {
  return x + "," + y;
}

export function findPath(grid, cols, rows, start, goal, passable) {
  const cameFrom = new Map();
  const queue = [start];
  const seen = new Set([cellKey(start.x, start.y)]);
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head];
    head += 1;
    if (cell.x === goal.x && cell.y === goal.y) {
      const path = [cell];
      let cursor = cell;
      while (cameFrom.has(cellKey(cursor.x, cursor.y))) {
        cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
        path.push(cursor);
      }
      return path.reverse();
    }
    for (const step of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + step[0];
      const ny = cell.y + step[1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (seen.has(cellKey(nx, ny))) continue;
      if (!passable(grid, nx, ny)) continue;
      seen.add(cellKey(nx, ny));
      cameFrom.set(cellKey(nx, ny), cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function distanceField(grid, cols, rows, start, passable) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head];
    head += 1;
    const here = dist.get(cellKey(cell.x, cell.y));
    for (const step of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + step[0];
      const ny = cell.y + step[1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist.has(cellKey(nx, ny))) continue;
      if (!passable(grid, nx, ny)) continue;
      dist.set(cellKey(nx, ny), here + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function farthestCell(dist, cols, rows) {
  let best = { x: 1, y: 1 };
  let bestDist = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist.get(cellKey(x, y));
      if (d !== undefined && d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist };
}
