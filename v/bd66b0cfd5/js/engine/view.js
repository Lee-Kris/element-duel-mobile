import { cloneState } from './rules.js';
import { other } from './effects.js';
/** @import {State, SideIndex} from './types.js' */

/** 한쪽이 알 수 있는 것만 남긴 상태. 모양은 State와 같아 엔진 함수에 그대로 넣을 수 있다. @param {State} state @param {SideIndex} side @returns {State} */
export function viewFor(state, side) {
  const s = cloneState(state);
  const foe = s.sides[other(side)];
  foe.hand = foe.seen;
  s.seed = null;
  s.rng = null;
  return s;
}
