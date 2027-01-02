import { cardOf } from '../engine/cards.js';
import { ME, closeOverlay, playFx, renderBattle, sheetOpen, showPlayed } from './render.js';
import { eventSound } from './sound.js';
/** @import {GameEvent} from '../engine/types.js' */
/** @import {View} from './render.js' */

/** @type {(() => void)|null} */
let wake = null;
let fast = false;
let showing = false;
let token = 0;

/** 화면을 누르면 호출된다. 상대 카드를 보는 중이면 그것만, 아니면 남은 연출을 빠르게 넘긴다. */
export function skip() {
  if (!showing) fast = true;
  wake?.();
}
/** 화면을 떠날 때 진행 중인 연출을 버린다 */
export function cancel() { token++; wake?.(); closeOverlay('played'); }

/** @param {number} ms */
const wait = (ms) => new Promise((ok) => {
  const done = () => { clearTimeout(t); wake = null; ok(undefined); };
  const t = setTimeout(done, ms);
  wake = done;
});

/** 한꺼번에 보여 줄 사건 @type {Set<GameEvent['type']>} */
const TOGETHER = new Set(['damage', 'heal', 'stun', 'buff', 'death', 'chill', 'parts']);
/** @type {Partial<Record<GameEvent['type'], number>>} */
const TIME = { turnStart: 350, mana: 0, fatigue: 500, cardPlayed: 60, pass: 0, summon: 260, attack: 170, damage: 230, heal: 260, buff: 300, stun: 300, stunEnd: 260, death: 160, chill: 260, parts: 260, lastWords: 420, gameOver: 500 };

/** 사건을 순서대로 재생한다. 끝까지 갔으면 true @param {GameEvent[]} events @param {View} v @returns {Promise<boolean>} */
export async function play(events, v) {
  const mine = ++token;
  fast = false;
  for (let i = 0; i < events.length; i++) {
    // 설명이나 메뉴를 보는 동안에는 멈춰서, 상대가 한 일을 놓치지 않게 한다
    while (sheetOpen()) { await wait(100); if (mine !== token) return false; }
    const group = [events[i]];
    while (TOGETHER.has(events[i].type) && events[i + 1]?.type === events[i].type) group.push(events[++i]);
    const e = group[group.length - 1];
    if (e.type === 'turnStart') v.message = e.side === ME ? '내 차례입니다. 카드를 고르세요' : '상대가 생각하고 있습니다';
    if (e.type === 'fatigue') v.message = `달이 기울어 ${e.side === ME ? '내가' : '상대가'} 피해를 ${e.amount} 받습니다`;
    if (e.type === 'pass') v.message = e.side === ME ? '턴을 넘겼습니다' : '상대가 턴을 넘겼습니다';
    if (e.type === 'cardPlayed') v.message = `${e.side === ME ? '내' : '상대의'} ${cardOf(e.card ?? '').name}`;
    if (e.type === 'lastWords') v.message = `${cardOf(e.card ?? '').name}의 유언`;
    if (e.snap) renderBattle(e.snap, v);
    for (const x of group) eventSound(x, ME);
    const foeAct = e.side !== ME && (e.type === 'cardPlayed' || e.type === 'pass');
    if (foeAct) {
      if (e.type === 'cardPlayed') { showing = true; showPlayed(e.card ?? ''); }
      await wait(e.type === 'pass' ? 700 : 1100);
      showing = false;
      closeOverlay('played');
    } else {
      for (const x of group) playFx(x);
      const ms = e.type === 'mana' && e.source === 'effect' ? 260 : TIME[e.type] ?? 0;
      if (ms) await wait(fast ? 15 : ms);
    }
    if (mine !== token) return false;
  }
  return true;
}
