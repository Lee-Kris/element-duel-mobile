import { cloneState } from './rules.js';
import { other } from './effects.js';
/** @import {Action, State, SideIndex} from './types.js' */

/** 한쪽이 알 수 있는 것만 남긴 상태. 모양은 State와 같아 엔진 함수에 그대로 넣을 수 있다. @param {State} state @param {SideIndex} side @returns {State} */
export function viewFor(state, side) {
  const s = cloneState(state);
  const foe = s.sides[other(side)];
  foe.hand = foe.seen;
  s.seed = null;
  s.rng = null;
  return s;
}

/** 1번 자리에서 본 모습. 누구나 자기를 0번으로 보게 양쪽을 바꾼다 @param {State} s @param {SideIndex} seat @returns {State} */
export function seatView(s, seat) {
  if (seat === 0) return s;
  const { result } = s;
  return {
    ...s, active: other(s.active), sides: [s.sides[1], s.sides[0]],
    result: result && { ...result, winner: result.winner === null ? null : other(result.winner) },
  };
}
/** 행동의 양쪽을 바꾼다. 두 번 바꾸면 원래대로다 @param {Action} a @param {SideIndex} seat @returns {Action} */
export function seatAction(a, seat) {
  if (seat === 0) return a;
  if (a.type === 'pass') return { type: 'pass', side: other(a.side) };
  return { ...a, side: other(a.side), ...(a.target && { target: { ...a.target, side: other(a.target.side) } }) };
}
