// rng.js — seeded randomness so a maze can be replayed from its seed word.

/** Hash a seed word ("senja-42") into a 32-bit integer. */
export function hashSeed(word) {
  let h = 2166136261 >>> 0;
  const s = String(word);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small deterministic generator (mulberry32) with handy helpers. */
export function makeRng(seedWord) {
  let a = hashSeed(seedWord) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [0, n). */
    int(n) { return Math.floor(next() * n); },
    /** Float in [lo, hi). */
    range(lo, hi) { return lo + next() * (hi - lo); },
    /** One element of a list. */
    pick(list) { return list[Math.floor(next() * list.length)]; },
    /** In-place Fisher–Yates shuffle, returns the list. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
  };
}

/** A friendly seed word for a fresh run, e.g. "kunang-731". */
export function freshSeedWord(rng) {
  const roots = ['kunang', 'senja', 'lentera', 'kabut', 'rembulan', 'pinus', 'embun', 'bintang'];
  return `${rng.pick(roots)}-${100 + rng.int(900)}`;
}
