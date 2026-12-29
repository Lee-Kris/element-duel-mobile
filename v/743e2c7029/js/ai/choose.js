import { SLOTS } from '../engine/cards.js';
import { attackPower } from '../engine/combat.js';
import { other } from '../engine/effects.js';
import { legalActions, resolveAction, startTurn } from '../engine/rules.js';
import { evaluate } from './evaluate.js';
/** @import {State, SideIndex, Action} from '../engine/types.js' */
/** @import {Rng} from '../engine/rng.js' */
/** @typedef {'easy'|'normal'|'hard'} Level */

export const TUNING = { easyRandom: 0.5, normalNoise: 8, hardBeam: 12 };

/** 가장 점수가 높은 행동. 동점이면 앞쪽을 고른다. @param {State} s @param {SideIndex} me */
function greedy(s, me) {
  let best = null;
  let bestScore = -Infinity;
  for (const action of legalActions(s)) {
    const state = resolveAction(s, action, true).state;
    const score = evaluate(state, me);
    if (score > bestScore) { bestScore = score; best = { action, state, score }; }
  }
  return /** @type {{action: Action, state: State, score: number}} */ (best);
}

/** 쉬움이 쓰는 단순 점수: 준 피해와 내 소환수 크기 @param {State} s @param {SideIndex} me */
function simpleScore(s, me) {
  let v = -s.sides[other(me)].hp;
  for (let i = 0; i < SLOTS; i++) {
    v -= s.sides[other(me)].slots[i]?.hp ?? 0;
    const mine = s.sides[me].slots[i];
    if (mine) v += (attackPower(s, me, i) + mine.hp) / 2;
  }
  return v;
}

/** 후보마다 상대의 탐욕 응수 하나, 내 탐욕 후속 하나를 두어 본다. @param {State} s @param {SideIndex} me */
function lookAhead(s, me) {
  if (s.phase === 'over') return evaluate(s, me);
  const opened = startTurn(s, true).state;
  if (opened.phase === 'over') return evaluate(opened, me);
  const replied = greedy(opened, other(me)).state;
  if (replied.phase === 'over') return evaluate(replied, me);
  const mine = startTurn(replied, true).state;
  return mine.phase === 'over' ? evaluate(mine, me) : greedy(mine, me).score;
}

/**
 * viewFor로 가린 상태와 AI 난수만 보고 한 수를 고른다.
 * @param {State} view @param {Level} level @param {Rng} rng @returns {Action}
 */
export function chooseAction(view, level, rng) {
  const me = view.active;
  const actions = legalActions(view);
  if (actions.length === 1) return actions[0];
  if (level === 'easy' && rng.next() < TUNING.easyRandom) return actions[rng.int(actions.length - 1)]; // 마지막은 넘기기
  let scored = actions.map((action) => {
    const state = resolveAction(view, action, true).state;
    let score = level === 'easy' ? simpleScore(state, me) : evaluate(state, me);
    if (level === 'normal') score += (rng.next() * 2 - 1) * TUNING.normalNoise;
    return { action, state, score, tie: rng.next() };
  });
  /** @param {{score: number, tie: number}} a @param {{score: number, tie: number}} b */
  const order = (a, b) => b.score - a.score || b.tie - a.tie;
  scored.sort(order);
  if (level === 'hard') {
    scored = scored.slice(0, TUNING.hardBeam).map((x) => ({ ...x, score: lookAhead(x.state, me) }));
    scored.sort(order);
  }
  return scored[0].action;
}
