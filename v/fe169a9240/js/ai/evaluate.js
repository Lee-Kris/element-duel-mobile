import { CARDS, SCHOOL, SLOTS, cardOf } from '../engine/cards.js';
import { armorOf, attackPower } from '../engine/combat.js';
import { other } from '../engine/effects.js';
/** @import {State, SideIndex} from '../engine/types.js' */

export const WEIGHTS = { attack: 0.8, life: 0.5, mana: 0.3, horizon: 4, words: 0.5, part: 2, drain: 0.5, fallen: 0.3 };

/** 살아 있는 소환수가 품은 유언과 부품의 대략적인 값어치 @type {Map<string, number>} */
const LEGACY = new Map(CARDS.map((c) => {
  let v = (c.parts ?? 0) * 2;
  for (const e of c.effects) {
    if (e.when !== 'onDeath') continue;
    const n = typeof e.amount === 'number' ? e.amount : 0;
    v += n * (e.target === 'oppositeEnemy' ? 0.5 : 1);
  }
  return [c.id, v];
}));

/** @param {State} s @param {SideIndex} side */
function sideValue(s, side) {
  const foe = other(side);
  const own = s.sides[side];
  let v = own.hp;
  for (const e of SCHOOL[own.job]) v += Math.min(own.mana[e], 10) * WEIGHTS.mana;
  for (let i = 0; i < SLOTS; i++) {
    const c = own.slots[i];
    if (!c) { v += own.parts[i] * WEIGHTS.part; continue; }
    const facing = s.sides[foe].slots[i];
    const threat = facing ? Math.max(0, attackPower(s, foe, i) - armorOf(c)) : 0;
    let turns = threat > 0 ? Math.ceil(c.hp / threat) : WEIGHTS.horizon;
    if (facing?.stunned) turns += 1;
    turns = Math.min(WEIGHTS.horizon, turns) - (c.stunned ? 1 : 0);
    const card = cardOf(c.card);
    const power = attackPower(s, side, i) * turns;
    v += power * WEIGHTS.attack + c.hp * WEIGHTS.life;
    if (card.drain) v += power * WEIGHTS.drain;
    if (!c.reborn) v += (LEGACY.get(c.card) ?? 0) * WEIGHTS.words;
  }
  if (own.job === 'shadow') v += Math.min(10, own.fallen) * WEIGHTS.fallen;
  return v;
}

/** me에게 얼마나 유리한가 @param {State} s @param {SideIndex} me */
export function evaluate(s, me) {
  if (s.result) return s.result.winner === null ? 0 : s.result.winner === me ? 1000 : -1000;
  return sideValue(s, me) - sideValue(s, other(me));
}
