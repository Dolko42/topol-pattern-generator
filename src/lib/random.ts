// Deterministic, seedable pseudo-random number generation.
//
// The whole generator draws from a single RNG instance seeded from the config's
// seed string, so identical seed + identical config always produces identical art.

/** Hash an arbitrary string into a 32-bit unsigned integer (xfnv1a). */
export function hashStringToInt(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small, fast, well-distributed PRNG. Returns a function yielding floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convenience wrapper bundling the common derived random helpers. */
export interface Rng {
  /** float in [0, 1) */
  next(): number;
  /** integer in [min, max] inclusive */
  int(min: number, max: number): number;
  /** true with probability p */
  chance(p: number): boolean;
  /** random element of an array */
  pick<T>(items: readonly T[]): T;
  /** approximately-gaussian value via central limit (mean 0, ~unit spread) */
  gaussian(): number;
}

export function createRng(seedStr: string): Rng {
  const rand = mulberry32(hashStringToInt(seedStr));
  return {
    next: rand,
    int: (min, max) => min + Math.floor(rand() * (max - min + 1)),
    chance: (p) => rand() < p,
    pick: (items) => items[Math.floor(rand() * items.length)],
    gaussian: () => (rand() + rand() + rand() + rand() - 2) / 2,
  };
}

const SEED_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Generate a short, human-friendly random seed string (uses Math.random — not seeded). */
export function randomSeed(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  }
  return out;
}
