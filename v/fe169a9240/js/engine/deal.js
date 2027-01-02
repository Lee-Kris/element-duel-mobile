import { CARDS, SCHOOL } from './cards.js';
/** @import {Job} from './types.js' */
/** @import {Rng} from './rng.js' */

/** 한 속성에 들어오는 주문의 최대 장수 */
export const MAX_SPELLS = 2;

/** 비용 {1,2} {3,4} {5,6} {7,8} 묶음에서 한 장씩, 속성당 4장. 주문이 너무 많으면 그 속성만 다시 뽑는다 @param {Rng} rng @param {Job} job @returns {string[]} */
export function dealHand(rng, job) {
  const hand = [];
  for (const element of SCHOOL[job]) {
    const pool = CARDS.filter((c) => c.element === element).sort((a, b) => a.cost - b.cost);
    let four;
    do {
      four = [];
      for (let i = 0; i < pool.length; i += 2) four.push(pool[i + rng.int(2)]);
    } while (four.filter((c) => c.kind === 'spell').length > MAX_SPELLS);
    hand.push(...four.map((c) => c.id));
  }
  return hand;
}
