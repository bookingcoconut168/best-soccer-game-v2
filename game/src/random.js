// random.js — one tiny seeded generator so the whole match is reproducible.
// Every random choice in the game (crowd, flowers, kickoff bounce, AI wobble)
// comes from this stream, never from Math.random, so a staged scene renders
// the same way every time it is opened.

// mulberry32: a small, fast, well-tested 32-bit seeded PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // Pick one element of an array.
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
  };
}
