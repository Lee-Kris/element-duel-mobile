import { CHILL_MAX, PARTS_MAX, PART_LIFE, SLOTS, cardOf } from './cards.js';
import { armorOf, attackPower, isExposed } from './combat.js';
/** @import {State, SideIndex, Effect, Amount, Creature, GameEvent} from './types.js' */

/** @typedef {(event: GameEvent) => void} Emit */
/** @typedef {{slot: number|null, targetUid: number|null}} EffectContext 효과를 낸 소환수의 칸, 선택한 대상 */

/** @param {number} i @returns {SideIndex} */
export const other = (i) => (i === 0 ? 1 : 0);

/** @param {State} s @param {SideIndex} side @param {Amount} amount */
export function amountOf(s, side, amount) {
  if (typeof amount === 'number') return amount;
  const own = s.sides[side];
  if ('allies' in amount) return own.slots.filter(Boolean).length * amount.allies + amount.add;
  if ('count' in amount) return amount.add + Math.min(amount.max, amount.count === 'fallen' ? own.fallen : own.parts.reduce((a, b) => a + b, 0));
  return Math.floor(own.mana[amount.mana] * amount.coef) + amount.add;
}

/** 실제로 깎은 생명력을 돌려준다 @param {State} s @param {SideIndex} side @param {number} n @param {Emit} emit */
export function damageMage(s, side, n, emit) {
  if (n <= 0) return 0;
  const own = s.sides[side];
  const before = own.hp;
  own.hp -= n;
  emit({ type: 'damage', side, slot: null, amount: n, before, after: own.hp });
  return Math.min(Math.max(0, before), n);
}

/** 실제로 깎은 생명력을 돌려준다 @param {State} s @param {SideIndex} side @param {number} slot @param {number} n @param {Emit} emit */
export function damageCreature(s, side, slot, n, emit) {
  const c = s.sides[side].slots[slot];
  if (!c) return 0;
  const amount = Math.max(0, n - armorOf(c));
  const before = c.hp;
  c.hp -= amount;
  emit({ type: 'damage', side, slot, amount, before, after: c.hp });
  return Math.min(Math.max(0, before), amount);
}

/** @param {State} s @param {SideIndex} side @param {number} n @param {Emit} emit */
function healMage(s, side, n, emit) {
  const own = s.sides[side];
  const before = own.hp;
  own.hp += n; // 마법사의 회복에는 상한이 없다
  emit({ type: 'heal', side, slot: null, amount: n, before, after: own.hp });
}

/** 냉기를 쌓는다. 다 쌓이면 냉기가 사라지고 기절한다 @param {State} s @param {SideIndex} side @param {number} slot @param {number} n @param {Emit} emit */
function chillCreature(s, side, slot, n, emit) {
  const c = s.sides[side].slots[slot];
  if (!c || c.hp <= 0) return;
  c.chill += n;
  emit({ type: 'chill', side, slot, amount: n });
  if (c.chill < CHILL_MAX) return;
  c.chill = 0;
  c.stunned = true;
  emit({ type: 'stun', side, slot });
}

/** @param {State} s @param {SideIndex} side @param {number} slot @param {number} n @param {Emit} emit */
function addParts(s, side, slot, n, emit) {
  const parts = s.sides[side].parts;
  const before = parts[slot];
  parts[slot] = Math.min(PARTS_MAX, before + n);
  if (parts[slot] > before) emit({ type: 'parts', side, slot, amount: parts[slot] - before });
}

/** 소환수 하나가 맞은편을 한 번 때린다. 정리는 부르는 쪽이 한다 @param {State} s @param {SideIndex} me @param {number} slot @param {Emit} emit @returns {boolean} 때렸으면 true */
export function strike(s, me, slot, emit) {
  const c = s.sides[me].slots[slot];
  if (!c) return false;
  const foe = other(me);
  const card = cardOf(c.card);
  const facing = s.sides[foe].slots[slot];
  const power = attackPower(s, me, slot) * (facing && card.ambush && isExposed(s, facing) ? 2 : 1);
  if (power <= 0) return false;
  emit({ type: 'attack', side: me, slot, amount: power, to: { side: foe, slot: facing ? slot : null } });
  const lost = facing ? damageCreature(s, foe, slot, power, emit) : damageMage(s, foe, power, emit);
  if (card.drain && lost) healMage(s, me, lost, emit);
  if (card.chillHit) chillCreature(s, foe, slot, card.chillHit, emit);
  return true;
}

/** 한쪽이라도 쓰러졌으면 판을 끝낸다 @param {State} s @param {Emit} emit */
function finished(s, emit) {
  const dead0 = s.sides[0].hp <= 0;
  const dead1 = s.sides[1].hp <= 0;
  if (!dead0 && !dead1) return false;
  s.phase = 'over';
  s.result = { winner: dead0 && dead1 ? null : dead0 ? 1 : 0, reason: 'hp' };
  emit({ type: 'gameOver', side: s.active });
  return true;
}

/**
 * 처리 단위 하나가 끝난 뒤의 정리. 죽은 소환수를 모두 치우고 승부를 본 다음, 차례인 쪽의 왼쪽 칸부터 유언을 처리한다.
 * 유언으로 또 죽으면 되풀이한다. 끝났으면 true.
 * @param {State} s @param {Emit} emit
 */
export function settle(s, emit) {
  for (;;) {
    /** @type {{side: SideIndex, slot: number, c: Creature}[]} */
    const dead = [];
    for (const side of [s.active, other(s.active)]) {
      const own = s.sides[side];
      for (let slot = 0; slot < SLOTS; slot++) {
        const c = own.slots[slot];
        if (!c || c.hp > 0) continue;
        own.slots[slot] = null;
        own.fallen += 1;
        dead.push({ side, slot, c });
        emit({ type: 'death', side, slot, card: c.card });
      }
    }
    if (finished(s, emit)) return true;
    if (!dead.length) return false;
    for (const { side, slot, c } of dead) {
      const card = cardOf(c.card);
      if (card.parts) addParts(s, side, slot, card.parts, emit);
      for (let i = 0; i < SLOTS; i++) {
        const ally = s.sides[side].slots[i];
        const grief = ally && ally.hp > 0 ? cardOf(ally.card).grief : 0;
        if (!ally || !grief) continue;
        ally.bonus += grief;
        emit({ type: 'buff', side, slot: i, amount: grief, before: ally.bonus - grief, after: ally.bonus });
      }
    }
    for (const { side, slot, c } of dead) {
      for (const e of cardOf(c.card).effects) {
        if (e.when !== 'onDeath' || (e.op === 'revive' && c.reborn)) continue;
        emit({ type: 'lastWords', side, slot, card: c.card });
        if (e.op === 'revive') {
          s.sides[side].slots[slot] = { ...newCreature(s, c.card), hp: amountOf(s, side, e.amount ?? 1), reborn: true };
          emit({ type: 'summon', side, slot, card: c.card });
        } else applyEffect(s, side, e, { slot, targetUid: null }, emit);
        if (finished(s, emit)) return true;
      }
    }
  }
}

/** 막 소환된 소환수 @param {State} s @param {string} id @returns {Creature} */
export function newCreature(s, id) {
  const life = cardOf(id).life ?? 1;
  return { uid: s.nextUid++, card: id, hp: life, maxHp: life, bonus: 0, stunned: false, summonedTurn: s.turn, chill: 0, reborn: false };
}

/** 소환된 칸의 부품을 써서 강해진다 @param {State} s @param {SideIndex} side @param {number} slot @param {Emit} emit */
export function useParts(s, side, slot, emit) {
  const own = s.sides[side];
  const c = own.slots[slot];
  const n = own.parts[slot];
  if (!c || !n) return;
  own.parts[slot] = 0;
  c.bonus += n;
  emit({ type: 'buff', side, slot, amount: n, before: c.bonus - n, after: c.bonus });
  growLife(c, side, slot, n * PART_LIFE, emit);
}
/** 최대 생명력과 생명력을 함께 올린다 @param {Creature} c @param {SideIndex} side @param {number} slot @param {number} n @param {Emit} emit */
function growLife(c, side, slot, n, emit) {
  c.maxHp += n;
  c.hp += n;
  emit({ type: 'heal', side, slot, amount: n, before: c.hp - n, after: c.hp });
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
  if (e.op === 'parts') {
    for (let i = 0; i < SLOTS; i++) if (!s.sides[me].slots[i]) addParts(s, me, i, n, emit);
    return;
  }
  for (const t of targetsOf(s, me, e, ctx)) {
    if (t.slot === null) {
      if (e.op === 'damage') damageMage(s, t.side, n, emit);
      else if (e.op === 'heal') healMage(s, t.side, n, emit);
      continue;
    }
    const c = s.sides[t.side].slots[t.slot];
    if (!c) continue;
    if (e.op === 'damage') {
      const full = n + c.chill * (e.perChill ?? 0);
      const lost = damageCreature(s, t.side, t.slot, e.ambush && isExposed(s, c) ? full * 2 : full, emit);
      if (e.drain && lost) healMage(s, me, lost, emit);
    } else if (e.op === 'heal') {
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + n);
      if (c.hp !== before) emit({ type: 'heal', side: t.side, slot: t.slot, amount: c.hp - before, before, after: c.hp });
    } else if (e.op === 'maxLife') growLife(c, t.side, t.slot, n, emit);
    else if (e.op === 'chill') chillCreature(s, t.side, t.slot, n, emit);
    else if (e.op === 'sacrifice') c.hp = 0; // 쓰러지는 표시와 유언은 정리할 때 나온다
    else if (e.op === 'strike') { if (!c.stunned) strike(s, t.side, t.slot, emit); } else if (e.op === 'buffAttack') {
      c.bonus += n;
      emit({ type: 'buff', side: t.side, slot: t.slot, amount: n, before: c.bonus - n, after: c.bonus });
    } else if (e.op === 'stun') {
      c.stunned = true;
      emit({ type: 'stun', side: t.side, slot: t.slot });
    }
  }
}
