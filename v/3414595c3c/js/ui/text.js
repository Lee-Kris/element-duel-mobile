import { cardOf } from '../engine/cards.js';
/** @import {Card, Effect, Element, Job, Reason, Target, Amount, State, Action} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */

/** @type {Record<Element, string>} */
export const ELEMENT_NAME = { fire: '불', water: '물', wind: '바람', earth: '땅', moon: '달', flower: '꽃', song: '소리', star: '별' };
/** @type {Record<Job, string>} */
export const JOB_NAME = { moon: '달의 파수꾼', flower: '꽃의 정원사', song: '소리의 악사', star: '별의 항해사' };
/** @type {Record<Job, string>} */
export const JOB_ABOUT = {
  moon: '빈틈을 보인 적을 두 배로 기습하는 직업', flower: '매 턴 자라며 버티는 직업', song: '아군이 많을수록 강해지는 직업', star: '별 마나를 남겨 둘수록 강해지는 직업',
};
/** @type {Record<Level, string>} */
export const LEVEL_NAME = { easy: '쉬움', normal: '보통', hard: '어려움' };

/** @type {Record<Target, string>} */
const WHO = {
  chosenEnemy: '선택한 적 소환수', chosenAlly: '선택한 아군 소환수', oppositeEnemy: '맞은편 적 소환수',
  allEnemies: '모든 적 소환수', allAllies: '모든 아군 소환수', otherAllies: '자신을 뺀 모든 아군 소환수', neighbors: '양옆 아군 소환수',
  enemyMage: '상대 마법사', selfMage: '내 마법사', self: '자신',
};
/** @type {Record<Target, string>} */
const SHORT = {
  chosenEnemy: '적 하나', chosenAlly: '아군 하나', oppositeEnemy: '맞은편', allEnemies: '적 전체',
  allAllies: '아군 전체', otherAllies: '다른 아군', neighbors: '양옆', enemyMage: '상대', selfMage: '나', self: '자신',
};

/** @param {Amount|undefined} a @param {boolean} paid 비용을 치른 뒤에 셈하는가 */
const amountText = (a, paid) => {
  if (a === undefined) return '';
  if (typeof a === 'number') return String(a);
  if ('allies' in a) return a.allies === 1 && !a.add ? '(내 소환수 수만큼)' : `(${a.add} + 내 소환수 하나당 ${a.allies})`;
  return `(${paid ? '쓰고 남은 ' : ''}${ELEMENT_NAME[a.mana]} 마나${a.coef === 0.5 ? '의 절반' : ''} + ${a.add})`;
};
/** @param {Effect} e @param {Record<Target, string>} who */
function effectText(e, who) {
  const n = amountText(e.amount, e.when === 'onPlay');
  switch (e.op) {
    case 'damage': return `${who[e.target]}에게 피해 ${n}`;
    case 'heal': return `${who[e.target]} 생명력 ${n} 회복`;
    case 'mana': return `${(e.elements ?? []).map((x) => ELEMENT_NAME[x]).join('/')} 마나 +${n}`;
    case 'buffAttack': return `${who[e.target]} 공격력 +${n}`;
    case 'maxLife': return `${who[e.target]} 최대 생명력과 생명력 +${n}`;
    case 'stun': return `${who[e.target]} 기절`;
  }
}
/** 기습 카드인가 @param {Card} c */
export const isAmbush = (c) => c.ambush || c.effects.some((e) => e.ambush);
/** @param {Card} c @returns {string[]} */
function traits(c) {
  const out = [];
  if (c.attackFromMana) out.push(`공격력이 내 ${ELEMENT_NAME[c.element]} 마나와 같습니다`);
  if (c.swift) out.push('속공: 소환한 턴에 바로 공격합니다');
  if (c.armor) out.push(`보호 ${c.armor}: 받는 피해가 매번 ${c.armor} 줄어듭니다`);
  if (c.adjacentAttack) out.push(`양옆 아군 소환수의 공격력 +${c.adjacentAttack}`);
  return out;
}
/** 상세창에 쓰는 온전한 설명 @param {Card} c @returns {string[]} */
export function fullText(c) {
  const out = traits(c);
  for (const e of c.effects) {
    const when = e.when === 'onTurnStart' ? '내 턴 시작 시: ' : c.kind === 'creature' ? '소환 시: ' : '';
    out.push(when + effectText(e, WHO));
  }
  if (isAmbush(c)) out.push(`기습: 적이 ${c.kind === 'spell' ? '' : '기절했거나 '}바로 전 턴에 소환되었으면 피해가 2배입니다`);
  if (c.effects.some((e) => e.op === 'stun')) out.push('기절한 소환수는 다음 공격을 한 번 쉽니다');
  if (out.length === 0) out.push('특별한 효과가 없습니다');
  return out;
}
/** 안내줄에 쓰는 한 줄 요약 @param {Card} c */
export function shortText(c) {
  /** @type {string[]} */
  const out = [];
  if (c.attackFromMana) out.push(`공격력 = ${ELEMENT_NAME[c.element]} 마나`);
  if (c.swift) out.push('속공');
  if (c.armor) out.push(`보호 ${c.armor}`);
  if (c.adjacentAttack) out.push(`양옆 공격력 +${c.adjacentAttack}`);
  /** @type {string[]} */
  const now = c.effects.filter((e) => e.when === 'onPlay').map((e) => effectText(e, SHORT));
  if (now.length) out.push((c.kind === 'creature' ? '소환 시 ' : '') + now.join(', '));
  const each = c.effects.filter((e) => e.when === 'onTurnStart').map((e) => effectText(e, SHORT));
  if (each.length) out.push('매 턴 ' + each.join(', '));
  if (isAmbush(c)) out.push('빈틈에 2배');
  return out.join(' · ') || '특별한 효과 없음';
}

/** @param {Reason} reason @param {State} s @param {Action} a */
export function reasonText(reason, s, a) {
  if (reason === 'noMana' && a.type === 'play') {
    const c = cardOf(a.card);
    return `${ELEMENT_NAME[c.element]} 마나가 ${c.cost - s.sides[a.side].mana[c.element]} 부족합니다`;
  }
  /** @type {Record<Reason, string>} */
  const map = {
    gameOver: '이미 끝난 판입니다', notYourTurn: '상대 차례입니다', wrongPhase: '지금은 쓸 수 없습니다',
    notInHand: '가지고 있지 않은 카드입니다', noMana: '마나가 부족합니다', boardFull: '내 칸이 모두 찼습니다',
    slotFull: '이미 소환수가 있는 칸입니다', badSlot: '빈 칸을 골라 주세요', noTarget: '대상으로 삼을 소환수가 없습니다',
    badTarget: '빛나는 소환수를 골라 주세요',
  };
  return map[reason];
}
