/**
 * mulberry32. 같은 시드에서 항상 같은 수열을 만든다.
 * @param {number} seed
 */
export function makeRng(seed) {
  let s = seed >>> 0;
  return {
    /** 0 이상 1 미만 */
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** @param {number} n 0 이상 n 미만의 정수 */
    int(n) { return Math.floor(this.next() * n); },
    get state() { return s; },
  };
}
/** @typedef {ReturnType<typeof makeRng>} Rng */
