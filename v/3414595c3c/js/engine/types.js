// 여러 모듈이 함께 쓰는 형식 정의. 실행되는 코드는 없다.

/** @typedef {'fire'|'water'|'wind'|'earth'} Basic */
/** 직업. 다섯 번째 속성 자리를 채운다 @typedef {'moon'|'flower'|'song'|'star'} Job */
/** @typedef {Basic|Job} Element */
/** @typedef {0|1} SideIndex */
/** 한쪽은 기본 네 속성과 자기 직업의 마나만 가진다 @typedef {Record<Element, number>} Mana */
/** 고정값, 지금 마나에 비례, 내 소환수 수(자신 포함)에 비례 @typedef {number | {mana: Element, coef: 1|0.5, add: number} | {allies: number, add: number}} Amount */
/** @typedef {'chosenEnemy'|'chosenAlly'|'oppositeEnemy'|'allEnemies'|'allAllies'|'otherAllies'|'neighbors'|'enemyMage'|'selfMage'|'self'} Target */
/**
 * @typedef {Object} Effect
 * @property {'onPlay'|'onTurnStart'} when
 * @property {'damage'|'heal'|'mana'|'buffAttack'|'maxLife'|'stun'} op
 * @property {Target} target
 * @property {Amount} [amount]
 * @property {boolean} [ambush] 무방비한 적에게 피해 2배
 * @property {Element[]} [elements] mana 동작에서 늘어나는 속성
 */
/**
 * @typedef {Object} Card
 * @property {string} id
 * @property {string} name
 * @property {Element} element
 * @property {number} cost
 * @property {'creature'|'spell'} kind
 * @property {number} [attack]
 * @property {number} [life]
 * @property {boolean} [attackFromMana]
 * @property {number} [armor]
 * @property {boolean} [swift]
 * @property {number} [adjacentAttack]
 * @property {boolean} [ambush] 무방비한 적을 공격하면 피해 2배
 * @property {Effect[]} effects
 */
/**
 * @typedef {Object} Creature
 * @property {number} uid
 * @property {string} card
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} bonus
 * @property {boolean} stunned
 * @property {number} summonedTurn
 */
/**
 * @typedef {Object} Side
 * @property {Job} job
 * @property {number} hp
 * @property {Mana} mana
 * @property {string[]} hand
 * @property {string[]} seen
 * @property {number} fatigue
 * @property {(Creature|null)[]} slots
 */
/** @typedef {{winner: SideIndex|null, reason: 'hp'|'limit'|'left'}} Result */
/**
 * @typedef {Object} State
 * @property {number} v
 * @property {number} turn
 * @property {SideIndex} active
 * @property {'start'|'action'|'over'} phase
 * @property {number} nextUid
 * @property {number|null} seed
 * @property {number|null} rng
 * @property {[Side, Side]} sides
 * @property {Result|null} result
 */
/** @typedef {{side: SideIndex, slot: number}} SlotRef */
/** @typedef {{type:'play', side: SideIndex, card: string, slot?: number, target?: SlotRef}} PlayAction */
/** @typedef {PlayAction | {type:'pass', side: SideIndex}} Action */
/** @typedef {'gameOver'|'notYourTurn'|'wrongPhase'|'notInHand'|'noMana'|'boardFull'|'slotFull'|'badSlot'|'noTarget'|'badTarget'} Reason */
/**
 * 화면이 순서대로 재생하는 기록. slot이 null이면 마법사를 뜻한다. snap은 그 순간의 전체 상태다.
 * @typedef {Object} GameEvent
 * @property {'turnStart'|'mana'|'fatigue'|'cardPlayed'|'pass'|'summon'|'attack'|'damage'|'heal'|'buff'|'stun'|'stunEnd'|'death'|'gameOver'} type
 * @property {SideIndex} side
 * @property {number|null} [slot]
 * @property {number} [amount]
 * @property {number} [before]
 * @property {number} [after]
 * @property {string} [card]
 * @property {'income'|'effect'} [source]
 * @property {Element[]} [elements]
 * @property {SlotRef|{side: SideIndex, slot: null}} [to]
 * @property {State} [snap]
 */
export {};
