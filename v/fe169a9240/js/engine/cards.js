/** @import {Basic, Card, Effect, Element, Job, Mana, Amount, Target} from './types.js' */

/** @type {Basic[]} */
export const BASICS = ['fire', 'water', 'wind', 'earth'];
/** @type {Job[]} */
export const JOBS = ['moon', 'flower', 'song', 'star', 'frost', 'shadow', 'gear', 'blood'];
/** 직업마다 쓰는 다섯 속성 @type {Record<Job, Element[]>} */
export const SCHOOL = /** @type {Record<Job, Element[]>} */ (Object.fromEntries(JOBS.map((j) => [j, [...BASICS, j]])));
export const START_HP = 60;
export const SLOTS = 6;
export const FATIGUE_TURN = 51;
export const LAST_TURN = 100;
/** 냉기가 이만큼 쌓이면 기절로 바뀐다 */
export const CHILL_MAX = 3;
/** 한 칸에 쌓이는 부품의 한도와 부품 하나가 더하는 생명력(공격력은 1) */
export const PARTS_MAX = 3;
export const PART_LIFE = 3;
/** @type {Mana} */
export const START_MANA = { fire: 2, water: 2, wind: 2, earth: 2, moon: 1, flower: 1, song: 1, star: 1, frost: 1, shadow: 1, gear: 1, blood: 1 };
/** 후공이 더 받는 시작 마나 @type {Mana} */
export const HANDICAP = { fire: 1, water: 2, wind: 0, earth: 0, moon: 0, flower: 0, song: 0, star: 0, frost: 0, shadow: 0, gear: 0, blood: 0 };

/** @param {Target} target @param {Amount} amount @returns {Effect} */
const dmg = (target, amount) => ({ when: 'onPlay', op: 'damage', target, amount });
/** @param {Target} target @param {Amount} amount @returns {Effect} */
const heal = (target, amount) => ({ when: 'onPlay', op: 'heal', target, amount });
/** @param {Target} target @returns {Effect} */
const stun = (target) => ({ when: 'onPlay', op: 'stun', target });
/** @param {Target} target @param {number} amount @returns {Effect} */
const buff = (target, amount) => ({ when: 'onPlay', op: 'buffAttack', target, amount });
/** @param {Element[]} elements @param {number} amount @returns {Effect} */
const mana = (elements, amount) => ({ when: 'onPlay', op: 'mana', target: 'selfMage', elements, amount });
/** 남은 마나에 비례 @param {Element} element @param {1|0.5} coef @param {number} add @returns {Amount} */
const perMana = (element, coef, add) => ({ mana: element, coef, add });
/** 내 소환수 수에 비례 @param {number} allies @param {number} add @returns {Amount} */
const perAlly = (allies, add) => ({ allies, add });
/** 무방비한 적에게 두 배 @param {Effect} effect @returns {Effect} */
const ambush = (effect) => ({ ...effect, ambush: true });
/** @param {Target} target @param {number} amount @returns {Effect} */
const maxLife = (target, amount) => ({ when: 'onPlay', op: 'maxLife', target, amount });
/** @param {Target} target @param {number} amount @returns {Effect} */
const chill = (target, amount) => ({ when: 'onPlay', op: 'chill', target, amount });
/** 선택한 내 소환수를 쓰러뜨린다 @type {Effect} */
const SACRIFICE = { when: 'onPlay', op: 'sacrifice', target: 'chosenAlly' };
/** 내 빈 칸 모두에 부품을 놓는다 @param {number} amount @returns {Effect} */
const spread = (amount) => ({ when: 'onPlay', op: 'parts', target: 'selfMage', amount });
/** 유언 @param {Effect} effect @returns {Effect} */
const lastWords = (effect) => ({ ...effect, when: 'onDeath' });
/** @param {Effect} effect @returns {Effect} */
const eachTurn = (effect) => ({ ...effect, when: 'onTurnStart' });

/**
 * @param {Element} element @param {number} cost @param {string} name
 * @param {number} attack @param {number} life
 * @param {Partial<Card>} [extra]
 * @returns {Card}
 */
const creature = (element, cost, name, attack, life, extra = {}) =>
  ({ id: element + cost, name, element, cost, kind: 'creature', attack, life, effects: [], ...extra });
/** @param {Element} element @param {number} cost @param {string} name @param {...Effect} effects @returns {Card} */
const spell = (element, cost, name, ...effects) =>
  ({ id: element + cost, name, element, cost, kind: 'spell', effects });

/** @type {Card[]} */
export const CARDS = [
  creature('fire', 1, '불씨 들쥐', 3, 6),
  spell('fire', 2, '모닥불 투척', dmg('chosenEnemy', 8)),
  creature('fire', 3, '재투성이 여우', 5, 11, { effects: [dmg('enemyMage', 2)] }),
  creature('fire', 4, '화로지기 너구리', 3, 18, { effects: [eachTurn(mana(['fire'], 1))] }),
  spell('fire', 5, '들불 번짐', dmg('allEnemies', 6)),
  creature('fire', 6, '홍염 사자', 0, 30, { attackFromMana: true }),
  spell('fire', 7, '작열하는 유성비', dmg('enemyMage', { mana: 'fire', coef: 1, add: 10 })),
  creature('fire', 8, '용광 멧돼지', 8, 28, { effects: [dmg('oppositeEnemy', 8)] }),

  creature('water', 1, '이슬 개구리', 2, 9, { effects: [heal('selfMage', 3)] }),
  spell('water', 2, '안개 장막', dmg('chosenEnemy', 4), stun('chosenEnemy')),
  spell('water', 3, '달빛 파도', dmg('allEnemies', 3), heal('selfMage', 3)),
  creature('water', 4, '서리비늘 잉어', 4, 17, { armor: 1 }),
  creature('water', 5, '샘물지기 수달', 4, 20, { effects: [eachTurn(heal('selfMage', 2))] }),
  creature('water', 6, '심해 해파리', 0, 28, { attackFromMana: true }),
  spell('water', 7, '서리꽃 창', dmg('chosenEnemy', 20), dmg('enemyMage', 6)),
  creature('water', 8, '해일 고래', 7, 34, { effects: [dmg('allEnemies', 4)] }),

  spell('wind', 1, '반딧불 탄환', dmg('enemyMage', 4)),
  creature('wind', 2, '돌개바람 제비', 3, 7, { swift: true }),
  creature('wind', 3, '종이연 파수꾼', 3, 13, { adjacentAttack: 1 }),
  creature('wind', 4, '메아리 까마귀', 5, 14, { effects: [stun('oppositeEnemy')] }),
  spell('wind', 5, '갈라지는 뇌광', dmg('chosenEnemy', 12), dmg('enemyMage', 5)),
  creature('wind', 6, '구름갈기 말', 0, 27, { attackFromMana: true }),
  creature('wind', 7, '폭풍눈 올빼미', 8, 22, { swift: true }),
  spell('wind', 8, '하늘 가르기', dmg('enemyMage', 14), dmg('allEnemies', 5)),

  creature('earth', 1, '도토리 병정', 2, 11),
  spell('earth', 2, '고요한 숨결', heal('selfMage', 8), heal('allAllies', 4)),
  spell('earth', 3, '가시덩굴 수호', heal('chosenAlly', 8), buff('chosenAlly', 2)),
  creature('earth', 4, '이끼 바위곰', 4, 21),
  creature('earth', 5, '버섯 약초꾼', 3, 19, { effects: [eachTurn(heal('allAllies', 2))] }),
  creature('earth', 6, '고목 사슴', 0, 36, { attackFromMana: true }),
  spell('earth', 7, '산울림', dmg('allEnemies', 8)),
  creature('earth', 8, '수호석 호랑이', 7, 46, { armor: 2 }),

  creature('moon', 1, '그림자 고양이', 2, 7, { swift: true }),
  creature('moon', 2, '달맞이 나방', 2, 9, { effects: [stun('oppositeEnemy')] }),
  spell('moon', 3, '별샘의 광휘', heal('selfMage', 7), mana(['fire', 'water', 'wind', 'earth'], 2)),
  creature('moon', 4, '거울 나비', 5, 18, { ambush: true }),
  creature('moon', 5, '꿈먹는 맥', 4, 23, { effects: [eachTurn(dmg('oppositeEnemy', 3))] }),
  spell('moon', 6, '월식의 일격', ambush(dmg('chosenEnemy', 13)), heal('selfMage', 5)),
  creature('moon', 7, '보름달 늑대', 9, 32, { ambush: true }),
  spell('moon', 8, '그믐의 장막', dmg('allEnemies', 7), stun('allEnemies')),

  creature('flower', 1, '새싹 요정', 2, 8, { effects: [eachTurn(buff('self', 1))] }),
  spell('flower', 2, '꽃가루 바람', heal('selfMage', 4), maxLife('allAllies', 3)),
  creature('flower', 3, '꿀벌 정찰병', 3, 11, { effects: [eachTurn(buff('neighbors', 1))] }),
  creature('flower', 4, '장미 고슴도치', 3, 13, { armor: 2, effects: [eachTurn(heal('self', 2))] }),
  spell('flower', 5, '봄비의 축복', heal('allAllies', 5), buff('allAllies', 2)),
  creature('flower', 6, '해바라기 거인', 3, 27, { effects: [eachTurn(buff('self', 2))] }),
  spell('flower', 7, '만개의 폭풍', dmg('allEnemies', 7), heal('selfMage', 5)),
  creature('flower', 8, '천년 벚나무 수호자', 7, 39, { effects: [eachTurn(heal('allAllies', 3))] }),

  creature('song', 1, '귀뚜라미 연주자', 2, 7, { adjacentAttack: 1 }),
  spell('song', 2, '첫 북소리', buff('allAllies', 1)),
  creature('song', 3, '은방울 종달새', 2, 11, { adjacentAttack: 2 }),
  spell('song', 4, '깊은 자장가', dmg('chosenEnemy', perAlly(2, 4)), stun('chosenEnemy')),
  creature('song', 5, '하프 두루미', 4, 19, { effects: [eachTurn(heal('selfMage', perAlly(1, 0)))] }),
  creature('song', 6, '천둥북 코뿔소', 4, 19, { effects: [dmg('allEnemies', perAlly(1, 0))] }),
  spell('song', 7, '끝없는 합창', buff('allAllies', 3)),
  creature('song', 8, '숲의 지휘자', 5, 28, { effects: [buff('otherAllies', 1), stun('allEnemies')] }),

  creature('star', 1, '별가루 다람쥐', 2, 8, { effects: [eachTurn(mana(['star'], 1))] }),
  spell('star', 2, '길잡이 별', mana(['star'], 3), mana(BASICS, 1)),
  creature('star', 3, '나침반 거북', 4, 15, { effects: [mana(['star'], 2)] }),
  spell('star', 4, '별그물', dmg('chosenEnemy', perMana('star', 1, 7))),
  creature('star', 5, '은하수 가오리', 4, 23, { effects: [eachTurn(dmg('enemyMage', perMana('star', 0.5, 1)))] }),
  creature('star', 6, '혜성 토끼', 7, 18, { swift: true }),
  spell('star', 7, '떨어지는 별', dmg('enemyMage', { mana: 'star', coef: 1, add: 10 })),
  creature('star', 8, '별자리 용', 0, 40, { attackFromMana: true, effects: [eachTurn(mana(['star'], 2))] }),

  creature('frost', 1, '눈송이 족제비', 2, 9, { effects: [chill('oppositeEnemy', 1)] }),
  spell('frost', 2, '얼음 숨결', dmg('chosenEnemy', 7), chill('chosenEnemy', 2)),
  creature('frost', 3, '서리발톱 스라소니', 4, 15, { chillHit: 1 }),
  spell('frost', 4, '눈보라', dmg('allEnemies', 3), chill('allEnemies', 1)),
  creature('frost', 5, '빙하 순록', 5, 23, { effects: [eachTurn(chill('oppositeEnemy', 1))] }),
  spell('frost', 6, '산산조각', { ...dmg('chosenEnemy', 17), perChill: 4 }),
  creature('frost', 7, '눈사람 거인', 7, 34, { effects: [chill('allEnemies', 1)] }),
  creature('frost', 8, '만년설 매머드', 8, 45, { chillHit: 2 }),

  creature('shadow', 1, '등불 도깨비', 3, 7, { effects: [lastWords(dmg('enemyMage', 3))] }),
  spell('shadow', 2, '어둠의 거래', SACRIFICE, heal('selfMage', 6), mana(['shadow'], 3)),
  creature('shadow', 3, '무덤지기 두더지', 4, 14, { effects: [lastWords(dmg('oppositeEnemy', 6))] }),
  spell('shadow', 4, '혼불 폭발', SACRIFICE, dmg('allEnemies', 8)),
  creature('shadow', 5, '혼을 잣는 거미', 4, 23, { grief: 2 }),
  creature('shadow', 6, '밤의 불사조', 6, 22, { effects: [lastWords({ when: 'onDeath', op: 'revive', target: 'self', amount: 10 })] }),
  spell('shadow', 7, '망자의 행진', dmg('enemyMage', { count: 'fallen', max: 10, add: 8 })),
  creature('shadow', 8, '심연의 흑양', 9, 35, { effects: [lastWords(dmg('allEnemies', 8))] }),

  creature('gear', 1, '태엽 병아리', 3, 8, { parts: 1 }),
  spell('gear', 2, '부품 상자', spread(1)),
  creature('gear', 3, '톱니 집게게', 4, 15, { armor: 1, parts: 1 }),
  creature('gear', 4, '증기 하마', 4, 19, { parts: 1, effects: [eachTurn(heal('neighbors', 3))] }),
  spell('gear', 5, '태엽 감기', buff('chosenAlly', 3), { when: 'onPlay', op: 'strike', target: 'chosenAlly' }),
  creature('gear', 6, '청동 기린', 6, 28, { parts: 1, effects: [spread(1)] }),
  spell('gear', 7, '고철 폭풍', dmg('allEnemies', { count: 'parts', max: 5, add: 6 })),
  creature('gear', 8, '거대 태엽 코끼리', 7, 40, { armor: 1, parts: 3 }),

  creature('blood', 1, '진홍 박쥐', 2, 8, { drain: true }),
  { ...spell('blood', 2, '피의 서약', mana(['blood'], 4)), price: 5 },
  creature('blood', 3, '붉은 투구 사마귀', 6, 13, { price: 3 }),
  { ...spell('blood', 4, '진홍 창', dmg('chosenEnemy', 16)), price: 3 },
  creature('blood', 5, '찔레 사냥개', 5, 19, { drain: true }),
  creature('blood', 6, '성난 들소', 6, 28, { rage: { below: 30, attack: 4 } }),
  spell('blood', 7, '붉은 수확', { ...dmg('chosenEnemy', 15), drain: true }),
  creature('blood', 8, '핏빛 그리핀', 10, 34, { price: 6, drain: true }),
];

/** @type {Map<string, Card>} */
const BY_ID = new Map(CARDS.map((c) => [c.id, c]));

/** @param {string} id @returns {Card} */
export function cardOf(id) {
  const card = BY_ID.get(id);
  if (!card) throw new Error('없는 카드: ' + id);
  return card;
}

/** 주문이 고르는 대상. 없으면 null @param {Card} card @returns {'chosenEnemy'|'chosenAlly'|null} */
export function chosenTarget(card) {
  for (const e of card.effects) {
    if (e.target === 'chosenEnemy' || e.target === 'chosenAlly') return e.target;
  }
  return null;
}

/** 룰의 지문. 카드 숫자에 드러나지 않는 룰을 바꾸면 끝의 이름표도 바꾼다. 친구 대전에서 양쪽과 서버가 같은 카드를 쓰는지 확인한다 */
export const RULES = (() => {
  let h = 2166136261;
  for (const ch of JSON.stringify([CARDS, START_MANA, HANDICAP, START_HP, SLOTS, FATIGUE_TURN, LAST_TURN, CHILL_MAX, PARTS_MAX, PART_LIFE, 'heal-no-cap', 'last-words'])) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36);
})();
