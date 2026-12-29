import { FATIGUE_TURN, HANDICAP, LAST_TURN, SCHOOL, SLOTS, START_HP, START_MANA, cardOf, chosenTarget } from './cards.js';
import { attackPower, isExposed, isReady } from './combat.js';
import { dealHand } from './deal.js';
import { applyEffect, damageCreature, damageMage, other, settle } from './effects.js';
import { makeRng } from './rng.js';
/** @import {State, Side, SideIndex, Action, PlayAction, Reason, GameEvent, Job, Mana} from './types.js' */
/** @typedef {{state: State, events: GameEvent[]}} Step */

/** @param {Side} s @returns {Side} */
const cloneSide = (s) => ({
  job: s.job, hp: s.hp, mana: { ...s.mana }, hand: s.hand, seen: s.seen, fatigue: s.fatigue,
  slots: s.slots.map((c) => (c ? { ...c } : null)),
});
/** hand와 seen은 제자리에서 고치지 않으므로 공유해도 된다. @param {State} s @returns {State} */
export const cloneState = (s) => ({ ...s, sides: [cloneSide(s.sides[0]), cloneSide(s.sides[1])] });

/**
 * 배분만 끝난 1턴 시작 직전 상태. 부르는 쪽이 startTurn을 한 번 실행한다.
 * @param {{seed: number, handicap?: Mana, hands?: [string[], string[]], jobs?: [Job, Job]}} opt
 * @returns {State}
 */
export function newGame({ seed, handicap = HANDICAP, hands, jobs = ['moon', 'moon'] }) {
  const rng = makeRng(seed);
  const active = /** @type {SideIndex} */ (rng.int(2));
  const dealt = [dealHand(rng, jobs[0]), dealHand(rng, jobs[1])];
  /** @param {SideIndex} i @returns {Side} */
  const side = (i) => {
    const mana = /** @type {Mana} */ ({});
    for (const e of SCHOOL[jobs[i]]) mana[e] = START_MANA[e] + (i === active ? 0 : handicap[e]);
    return { job: jobs[i], hp: START_HP, mana, hand: (hands ?? dealt)[i], seen: [], fatigue: 0, slots: Array(SLOTS).fill(null) };
  };
  return { v: 1, turn: 1, active, phase: 'start', nextUid: 1, seed, rng: rng.state, sides: [side(0), side(1)], result: null };
}

/** @param {State} s @param {boolean} quiet */
function recorder(s, quiet) {
  /** @type {GameEvent[]} */
  const events = [];
  /** @param {GameEvent} e */
  const emit = quiet ? (/** @type {GameEvent} */ _e) => {} : (/** @type {GameEvent} */ e) => { e.snap = cloneState(s); events.push(e); };
  return { events, emit };
}

/** 기본 수입 → 소진 피해 → 내 턴 시작 시 효과 @param {State} state @param {boolean} [quiet] @returns {Step} */
export function startTurn(state, quiet = false) {
  if (state.phase !== 'start') throw new Error('턴을 시작할 단계가 아님');
  const s = cloneState(state);
  const { events, emit } = recorder(s, quiet);
  const me = s.active;
  const own = s.sides[me];
  s.phase = 'action';
  emit({ type: 'turnStart', side: me });
  for (const e of SCHOOL[own.job]) own.mana[e] += 1;
  emit({ type: 'mana', side: me, slot: null, source: 'income', elements: SCHOOL[own.job], amount: 1 });
  if (s.turn >= FATIGUE_TURN) {
    own.fatigue += 1;
    emit({ type: 'fatigue', side: me, amount: own.fatigue });
    damageMage(s, me, own.fatigue, emit);
    if (settle(s, emit)) return { state: s, events };
  }
  for (let i = 0; i < SLOTS; i++) {
    const c = own.slots[i];
    if (!c) continue;
    for (const e of cardOf(c.card).effects) {
      if (e.when !== 'onTurnStart') continue;
      applyEffect(s, me, e, { slot: i, targetUid: null }, emit);
      if (settle(s, emit)) return { state: s, events };
    }
  }
  return { state: s, events };
}

/** @param {State} s @param {Action} a @returns {{ok: true, reason: null} | {ok: false, reason: Reason}} */
export function checkAction(s, a) {
  /** @param {Reason} reason @returns {{ok: false, reason: Reason}} */
  const no = (reason) => ({ ok: false, reason });
  if (s.phase === 'over') return no('gameOver');
  if (a.side !== s.active) return no('notYourTurn');
  if (s.phase !== 'action') return no('wrongPhase');
  if (a.type === 'pass') return { ok: true, reason: null };
  const own = s.sides[a.side];
  if (!own.hand.includes(a.card)) return no('notInHand');
  const card = cardOf(a.card);
  if (own.mana[card.element] < card.cost) return no('noMana');
  if (card.kind === 'creature') {
    if (own.slots.every(Boolean)) return no('boardFull');
    if (a.slot === undefined || !Number.isInteger(a.slot) || a.slot < 0 || a.slot >= SLOTS) return no('badSlot');
    if (own.slots[a.slot]) return no('slotFull');
    return { ok: true, reason: null };
  }
  const want = chosenTarget(card);
  if (want) {
    const side = want === 'chosenEnemy' ? other(a.side) : a.side;
    if (!s.sides[side].slots.some(Boolean)) return no('noTarget');
    if (!a.target || a.target.side !== side || !s.sides[side].slots[a.target.slot]) return no('badTarget');
  }
  return { ok: true, reason: null };
}

/** @param {State} s @returns {Action[]} */
export function legalActions(s) {
  if (s.phase !== 'action') return [];
  const side = s.active;
  const own = s.sides[side];
  /** @type {Action[]} */
  const out = [];
  for (const id of own.hand) {
    const card = cardOf(id);
    if (own.mana[card.element] < card.cost) continue;
    if (card.kind === 'creature') {
      for (let slot = 0; slot < SLOTS; slot++) if (!own.slots[slot]) out.push({ type: 'play', side, card: id, slot });
      continue;
    }
    const want = chosenTarget(card);
    if (!want) { out.push({ type: 'play', side, card: id }); continue; }
    const at = want === 'chosenEnemy' ? other(side) : side;
    for (let slot = 0; slot < SLOTS; slot++) {
      if (s.sides[at].slots[slot]) out.push({ type: 'play', side, card: id, target: { side: at, slot } });
    }
  }
  out.push({ type: 'pass', side });
  return out;
}

/** @param {State} s @param {PlayAction} a @param {(e: GameEvent) => void} emit @returns {boolean} 끝났으면 true */
function playCard(s, a, emit) {
  const me = a.side;
  const own = s.sides[me];
  const card = cardOf(a.card);
  own.mana[card.element] -= card.cost;
  if (!own.seen.includes(card.id)) own.seen = [...own.seen, card.id];
  emit({ type: 'cardPlayed', side: me, card: card.id, to: a.target });
  const ctx = {
    slot: /** @type {number|null} */ (null),
    targetUid: a.target ? s.sides[a.target.side].slots[a.target.slot]?.uid ?? null : null,
  };
  if (card.kind === 'creature') {
    const slot = /** @type {number} */ (a.slot);
    const life = card.life ?? 1;
    own.slots[slot] = { uid: s.nextUid++, card: card.id, hp: life, maxHp: life, bonus: 0, stunned: false, summonedTurn: s.turn };
    ctx.slot = slot;
    emit({ type: 'summon', side: me, slot, card: card.id });
  }
  for (const e of card.effects) {
    if (e.when !== 'onPlay') continue;
    applyEffect(s, me, e, ctx, emit);
    if (settle(s, emit)) return true;
  }
  return false;
}

/** @param {State} s @param {(e: GameEvent) => void} emit @returns {boolean} 끝났으면 true */
function combat(s, emit) {
  const me = s.active;
  const foe = other(me);
  for (let i = 0; i < SLOTS; i++) {
    const c = s.sides[me].slots[i];
    if (!c || !isReady(s, c)) continue;
    if (c.stunned) {
      c.stunned = false;
      emit({ type: 'stunEnd', side: me, slot: i });
      continue;
    }
    const facing = s.sides[foe].slots[i];
    const blocked = !!facing;
    const power = attackPower(s, me, i) * (facing && cardOf(c.card).ambush && isExposed(s, facing) ? 2 : 1);
    if (power <= 0) continue;
    emit({ type: 'attack', side: me, slot: i, amount: power, to: blocked ? { side: foe, slot: i } : { side: foe, slot: null } });
    if (blocked) damageCreature(s, foe, i, power, emit);
    else damageMage(s, foe, power, emit);
    if (settle(s, emit)) return true;
  }
  return false;
}

/**
 * 행동과 전투까지 처리하고 차례를 넘긴다. 다음 턴의 수입은 포함하지 않는다.
 * @param {State} state @param {Action} action @param {boolean} [quiet] @returns {Step}
 */
export function resolveAction(state, action, quiet = false) {
  const check = checkAction(state, action);
  if (!check.ok) throw new Error('둘 수 없는 행동: ' + check.reason);
  const s = cloneState(state);
  const { events, emit } = recorder(s, quiet);
  if (action.type === 'play') {
    if (playCard(s, action, emit)) return { state: s, events };
  } else emit({ type: 'pass', side: action.side });
  if (combat(s, emit)) return { state: s, events };
  if (s.turn >= LAST_TURN) {
    const [a, b] = s.sides;
    s.phase = 'over';
    s.result = { winner: a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1, reason: 'limit' };
    emit({ type: 'gameOver', side: s.active });
    return { state: s, events };
  }
  s.active = other(s.active);
  s.turn += 1;
  s.phase = 'start';
  return { state: s, events };
}

/** 행동을 처리하고, 끝나지 않았으면 상대 턴까지 연다. @param {State} state @param {Action} action @param {boolean} [quiet] @returns {Step} */
export function applyAction(state, action, quiet = false) {
  const first = resolveAction(state, action, quiet);
  if (first.state.phase === 'over') return first;
  const next = startTurn(first.state, quiet);
  return { state: next.state, events: [...first.events, ...next.events] };
}
