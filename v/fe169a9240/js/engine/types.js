// 여러 모듈이 함께 쓰는 형식 정의. 실행되는 코드는 없다.

/** @typedef {'fire'|'water'|'wind'|'earth'} Basic */
/** 직업. 다섯 번째 속성 자리를 채운다 @typedef {'moon'|'flower'|'song'|'star'|'frost'|'shadow'|'gear'|'blood'} Job */
/** @typedef {Basic|Job} Element */
/** @typedef {0|1} SideIndex */
/** 한쪽은 기본 네 속성과 자기 직업의 마나만 가진다 @typedef {Record<Element, number>} Mana */
/** 고정값, 지금 마나에 비례, 내 소환수 수(자신 포함)에 비례, 이번 판에 쓰러진 내 소환수나 내 칸의 부품 수만큼 더하기(max까지) @typedef {number | {mana: Element, coef: 1|0.5, add: number} | {allies: number, add: number} | {count: 'fallen'|'parts', max: number, add: number}} Amount */
/** @typedef {'chosenEnemy'|'chosenAlly'|'oppositeEnemy'|'allEnemies'|'allAllies'|'otherAllies'|'neighbors'|'enemyMage'|'selfMage'|'self'} Target */
/**
 * @typedef {Object} Effect
 * @property {'onPlay'|'onTurnStart'|'onDeath'} when onDeath는 유언
 * @property {'damage'|'heal'|'mana'|'buffAttack'|'maxLife'|'stun'|'chill'|'sacrifice'|'revive'|'parts'|'strike'} op
 * @property {Target} target
 * @property {Amount} [amount]
 * @property {boolean} [ambush] 무방비한 적에게 피해 2배
 * @property {Element[]} [elements] mana 동작에서 늘어나는 속성
 * @property {number} [perChill] 대상의 냉기 1마다 더하는 피해
 * @property {boolean} [drain] 실제로 깎은 생명력만큼 나를 회복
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
 * @property {boolean} [drain] 흡혈: 공격으로 깎은 생명력만큼 나를 회복
 * @property {number} [chillHit] 공격한 적 소환수에게 쌓는 냉기
 * @property {number} [price] 대가: 쓸 때 내는 내 생명력
 * @property {number} [parts] 쓰러진 칸에 남기는 부품
 * @property {number} [grief] 다른 아군 소환수가 쓰러질 때마다 오르는 공격력
 * @property {{below: number, attack: number}} [rage] 내 생명력이 below 이하이면 오르는 공격력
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
 * @property {number} chill 냉기. 1마다 공격력이 1 줄고 CHILL_MAX가 되면 기절로 바뀐다
 * @property {boolean} reborn 이미 한 번 되살아났는가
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
 * @property {number[]} parts 칸마다 놓인 부품
 * @property {number} fallen 이번 판에 쓰러진 내 소환수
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
/** @typedef {'gameOver'|'notYourTurn'|'wrongPhase'|'notInHand'|'noMana'|'boardFull'|'slotFull'|'badSlot'|'noTarget'|'badTarget'|'noLife'} Reason */
/**
 * 화면이 순서대로 재생하는 기록. slot이 null이면 마법사를 뜻한다. snap은 그 순간의 전체 상태다.
 * @typedef {Object} GameEvent
 * @property {'turnStart'|'mana'|'fatigue'|'cardPlayed'|'pass'|'summon'|'attack'|'damage'|'heal'|'buff'|'stun'|'stunEnd'|'death'|'chill'|'parts'|'lastWords'|'gameOver'} type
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
