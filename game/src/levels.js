// The five districts of Emberwick, and the seeded dice that build them.
// Every run is reproducible from its seed: ?seed=4217 always forges the
// same five mazes, so a keeper can race a friend through identical stone.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export const KEEPER = {
  name: "Wren Halloway",
  title: "Lantern Keeper of Emberwick",
  lantern: "Old Mother Glow",
};

export const DISTRICTS = [
  {
    name: "Emberwick Gate",
    keeperNote: "Where every keeper earns the lantern.",
    cols: 21, rows: 15, shards: 8, wardens: 1, doors: 1,
    snares: 3, flasks: 2, parSeconds: 75, braid: 0.10,
    wall: "#5d669c", wallTop: "#8b94c4", floorA: "#303a66", floorB: "#283156",
    accent: "#ffb84d", wardenNames: ["Brother Hollow"],
  },
  {
    name: "The Saffron Cisterns",
    keeperNote: "Water remembers every wrong turn.",
    cols: 25, rows: 17, shards: 10, wardens: 1, doors: 2,
    snares: 5, flasks: 3, parSeconds: 105, braid: 0.12,
    wall: "#527682", wallTop: "#7fa8b4", floorA: "#29434e", floorB: "#223842",
    accent: "#ffd166", wardenNames: ["Sister Brine"],
  },
  {
    name: "The Brasswood",
    keeperNote: "Copper trees, and something patrolling them.",
    cols: 29, rows: 19, shards: 12, wardens: 2, doors: 2,
    snares: 7, flasks: 3, parSeconds: 140, braid: 0.14,
    wall: "#7d6547", wallTop: "#b09468", floorA: "#40331f", floorB: "#362a18",
    accent: "#ffcf7d", wardenNames: ["Brother Hollow", "Aunt Verdigris"],
  },
  {
    name: "Vesperine Vaults",
    keeperNote: "The bells here ring only for the lost.",
    cols: 33, rows: 21, shards: 14, wardens: 2, doors: 3,
    snares: 9, flasks: 4, parSeconds: 180, braid: 0.15,
    wall: "#6d5487", wallTop: "#9c7fb8", floorA: "#382a4e", floorB: "#302242",
    accent: "#e8b4ff", wardenNames: ["Sister Brine", "The Ninth Bell"],
  },
  {
    name: "Crown of Cinders",
    keeperNote: "The last gate. The first dawn.",
    cols: 37, rows: 23, shards: 16, wardens: 3, doors: 3,
    snares: 12, flasks: 5, parSeconds: 225, braid: 0.16,
    wall: "#855057", wallTop: "#ba767c", floorA: "#482a2e", floorB: "#3c2226",
    accent: "#ff9d6c", wardenNames: ["Brother Hollow", "Aunt Verdigris", "The Ninth Bell"],
  },
];

export const KEY_NAMES = [
  "Copper Key of the Cisterns",
  "Verdigris Key of the Brasswood",
  "Vesper Key of the Ninth Bell",
];

export const SHARD_NAMES = [
  "Ember Shard", "Cinder Heart", "Coal of Saint Brigid", "Spark of the First Hearth",
];

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  const tenths = Math.floor((totalSeconds - whole) * 10);
  return minutes + ":" + String(seconds).padStart(2, "0") + "." + tenths;
}
