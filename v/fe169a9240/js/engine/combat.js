import { cardOf } from './cards.js';
/** @import {State, SideIndex, Creature} from './types.js' */

/** 지금 공격력. 마나, 양옆 강화, 냉기, 내 생명력이 바뀌면 함께 바뀐다. @param {State} s @param {SideIndex} side @param {number} slot */
export function attackPower(s, side, slot) {
  const own = s.sides[side];
  const c = own.slots[slot];
  if (!c) return 0;
  const card = cardOf(c.card);
  const base = card.attackFromMana ? own.mana[card.element] : card.attack ?? 0;
  return Math.max(0, base + c.bonus + adjacentBonus(s, side, slot) + rageOf(s, side, c) - c.chill);
}

/** 내 생명력이 낮을 때 오르는 공격력 @param {State} s @param {SideIndex} side @param {Creature} c */
export function rageOf(s, side, c) {
  const rage = cardOf(c.card).rage;
  return rage && s.sides[side].hp <= rage.below ? rage.attack : 0;
}

/** @param {State} s @param {SideIndex} side @param {number} slot */
export function adjacentBonus(s, side, slot) {
  const slots = s.sides[side].slots;
  const left = slots[slot - 1];
  const right = slots[slot + 1];
  return (left ? cardOf(left.card).adjacentAttack ?? 0 : 0) + (right ? cardOf(right.card).adjacentAttack ?? 0 : 0);
}

/** @param {Creature} c */
export const armorOf = (c) => cardOf(c.card).armor ?? 0;

/** 무방비: 기절했거나 바로 전 턴에 소환되어 기습에 두 배로 다친다 @param {State} s @param {Creature} c */
export const isExposed = (s, c) => c.stunned || c.summonedTurn === s.turn - 1;

/** 이번 전투에서 공격 순서가 오는가(기절은 따로 본다) @param {State} s @param {Creature} c */
export const isReady = (s, c) => c.summonedTurn !== s.turn || !!cardOf(c.card).swift;
