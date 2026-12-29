import { CARDS, SCHOOL } from './cards.js';
/** @import {Job} from './types.js' */
/** @import {Rng} from './rng.js' */

/** 비용 {1,2} {3,4} {5,6} {7,8} 묶음에서 한 장씩, 속성당 4장 @param {Rng} rng @param {Job} job @returns {string[]} */
export function dealHand(rng, job) {
  const hand = [];
  for (const element of SCHOOL[job]) {
    const pool = CARDS.filter((c) => c.element === element).sort((a, b) => a.cost - b.cost);
    for (let i = 0; i < pool.length; i += 2) hand.push(pool[i + rng.int(2)].id);
  }
  return hand;
}
