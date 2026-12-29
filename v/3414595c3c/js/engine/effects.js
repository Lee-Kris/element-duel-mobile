import { START_HP, SLOTS } from './cards.js';
import { armorOf, isExposed } from './combat.js';
/** @import {State, SideIndex, Effect, Amount, Creature, GameEvent} from './types.js' */

/** @typedef {(event: GameEvent) => void} Emit */
/** @typedef {{slot: number|null, targetUid: number|null}} EffectContext 효과를 낸 소환수의 칸, 선택한 대상 */

/** @param {number} i @returns {SideIndex} */
export const other = (i) => (i === 0 ? 1 : 0);

/** @param {State} s @param {SideIndex} side @param {Amount} amount */
export function amountOf(s, side, amount) {
  if (typeof amount === 'number') return amount;
  if ('allies' in amount) return s.sides[side].slots.filter(Boolean).length * amount.allies + amount.add;
  return Math.floor(s.sides[side].mana[amount.mana] * amount.coef) + amount.add;
}

/** @param {State} s @param {SideIndex} side @param {number} n @param {Emit} emit */
export function damageMage(s, side, n, emit) {
  if (n <= 0) return;
  const own = s.sides[side];
  const before = own.hp;
  own.hp -= n;
  emit({ type: 'damage', side, slot: null, amount: n, before, after: own.hp });
}

/** @param {State} s @param {SideIndex} side @param {number} slot @param {number} n @param {Emit} emit */
export function damageCreature(s, side, slot, n, emit) {
  const c = s.sides[side].slots[slot];
  if (!c) return;
  const amount = Math.max(0, n - armorOf(c));
  const before = c.hp;
  c.hp -= amount;
  emit({ type: 'damage', side, slot, amount, before, after: c.hp });
}

/**
 * 처리 단위 하나가 끝난 뒤의 정리. 죽은 소환수를 치우고 승부를 본다. 끝났으면 true.
 * @param {State} s @param {Emit} emit
 */
export function settle(s, emit) {
  for (const side of /** @type {SideIndex[]} */ ([0, 1])) {
    const slots = s.sides[side].slots;
    for (let i = 0; i < SLOTS; i++) {
      const c = slots[i];
      if (c && c.hp <= 0) {
        slots[i] = null;
        emit({ type: 'death', side, slot: i, card: c.card });
      }
    }
  }
  const dead0 = s.sides[0].hp <= 0;
  const dead1 = s.sides[1].hp <= 0;
  if (!dead0 && !dead1) return false;
  s.phase = 'over';
  s.result = { winner: dead0 && dead1 ? null : dead0 ? 1 : 0, reason: 'hp' };
  emit({ type: 'gameOver', side: s.active });
  return true;
}

/** @param {State} s @param {SideIndex} me @param {Effect} e @param {EffectContext} ctx @returns {{side: SideIndex, slot: number|null}[]} */
function targetsOf(s, me, e, ctx) {
  const foe = other(me);
  /** @param {SideIndex} side @param {(c: Creature, i: number) => boolean} ok */
  const pick = (side, ok) => {
    const out = [];
    const slots = s.sides[side].slots;
    for (let i = 0; i < SLOTS; i++) {
      const c = slots[i];
      if (c && ok(c, i)) out.push({ side, slot: i });
    }
    return out;
  };
  switch (e.target) {
    case 'enemyMage': return [{ side: foe, slot: null }];
    case 'selfMage': return [{ side: me, slot: null }];
    case 'allEnemies': return pick(foe, () => true);
    case 'allAllies': return pick(me, () => true);
    case 'self': return pick(me, (_, i) => i === ctx.slot);
    case 'otherAllies': return pick(me, (_, i) => i !== ctx.slot);
    case 'neighbors': return pick(me, (_, i) => ctx.slot !== null && Math.abs(i - ctx.slot) === 1);
    case 'oppositeEnemy': return pick(foe, (_, i) => i === ctx.slot);
    // 앞 효과로 죽었거나 사라진 대상은 uid가 맞지 않아 자연히 빠진다.
    case 'chosenEnemy': return pick(foe, (c) => c.uid === ctx.targetUid);
    case 'chosenAlly': return pick(me, (c) => c.uid === ctx.targetUid);
  }
}

/** 효과 한 항목을 처리한다. 정리는 부르는 쪽이 한다. @param {State} s @param {SideIndex} me @param {Effect} e @param {EffectContext} ctx @param {Emit} emit */
export function applyEffect(s, me, e, ctx, emit) {
  const n = e.amount === undefined ? 0 : amountOf(s, me, e.amount);
  if (e.op === 'mana') {
    const elements = e.elements ?? [];
    for (const el of elements) s.sides[me].mana[el] += n;
    emit({ type: 'mana', side: me, slot: ctx.slot, source: 'effect', elements, amount: n });
    return;
  }
  for (const t of targetsOf(s, me, e, ctx)) {
    if (t.slot === null) {
      if (e.op === 'damage') damageMage(s, t.side, n, emit);
      else if (e.op === 'heal') {
        const own = s.sides[t.side];
        const before = own.hp;
        own.hp = Math.min(START_HP, own.hp + n);
        emit({ type: 'heal', side: t.side, slot: null, amount: own.hp - before, before, after: own.hp });
      }
      continue;
    }
    const c = s.sides[t.side].slots[t.slot];
    if (!c) continue;
    if (e.op === 'damage') damageCreature(s, t.side, t.slot, e.ambush && isExposed(s, c) ? n * 2 : n, emit);
    else if (e.op === 'heal') {
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + n);
      if (c.hp !== before) emit({ type: 'heal', side: t.side, slot: t.slot, amount: c.hp - before, before, after: c.hp });
    } else if (e.op === 'maxLife') {
      c.maxHp += n;
      c.hp += n;
      emit({ type: 'heal', side: t.side, slot: t.slot, amount: n, before: c.hp - n, after: c.hp });
    } else if (e.op === 'buffAttack') {
      c.bonus += n;
      emit({ type: 'buff', side: t.side, slot: t.slot, amount: n, before: c.bonus - n, after: c.bonus });
    } else if (e.op === 'stun') {
      c.stunned = true;
      emit({ type: 'stun', side: t.side, slot: t.slot });
    }
  }
}
