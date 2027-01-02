import { CHILL_MAX, JOBS, SCHOOL, SLOTS, START_HP, cardOf, chosenTarget } from '../engine/cards.js';
import { adjacentBonus, armorOf, attackPower, isExposed, isReady, rageOf } from '../engine/combat.js';
import { other } from '../engine/effects.js';
import { checkAction } from '../engine/rules.js';
import { CARD_ART, UI_ART } from './art-manifest.js';
import { elementIcon, emblem } from './emblem.js';
import { LEVELS } from './save.js';
import { channelOn, playSound } from './sound.js';
import { isAmbush, ELEMENT_NAME, JOB_ABOUT, JOB_NAME, LEVEL_NAME, fullText } from './text.js';
/** @import {Element, Job, SideIndex, State, GameEvent} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */
/** @import {Channel, Pick} from './save.js' */

/** 사람은 항상 0번 자리 */
export const ME = 0;
/** @typedef {{tab: Element, selected: string|null, confirmPass: boolean, locked: boolean, message: string}} View */

/** @param {string} html @returns {HTMLElement} */
function node(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return /** @type {HTMLElement} */ (t.content.firstElementChild);
}
/** @param {ParentNode} root @param {string} sel @returns {HTMLElement} */
const $ = (root, sel) => /** @type {HTMLElement} */ (root.querySelector(sel));
/** 값이 바뀔 때만 고친다 @param {HTMLElement} el @param {string} text */
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/** 문양을 깔고 그림이 있으면 덮는다. 그림을 못 받으면 문양이 남는다. @param {HTMLElement} box @param {string|null} id */
export function setArt(box, id) {
  if ((box.dataset.art ?? '') === (id ?? '')) return;
  box.dataset.art = id ?? '';
  box.innerHTML = id ? emblem(id) : '';
  if (!id || !CARD_ART[id]) return;
  const img = new Image();
  img.alt = '';
  img.onerror = () => img.remove();
  img.src = CARD_ART[id];
  box.append(img);
}

const app = () => /** @type {HTMLElement} */ (document.getElementById('app'));
/** @param {string} src @param {string} cls */
const uiImg = (src, cls) => `<img class="${cls}" src="${src}" alt="">`;

/** @param {Channel} c */
const channelLabel = (c) => `${c === 'sound' ? '효과음' : '음악'} ${channelOn(c) ? '끄기' : '켜기'}`;
const soundButtons = () => /** @type {Channel[]} */ (['music', 'sound']).map((c) => `<button class="btn" data-do="${c}">${channelLabel(c)}</button>`).join('');
/** 음악과 효과음 단추의 글자를 지금 상태에 맞춘다 @param {Channel} c */
export const refreshChannel = (c) => document.querySelectorAll(`[data-do="${c}"]`).forEach((x) => { x.textContent = channelLabel(c); });

/** 직업을 대표하는 카드 그림 @type {Record<Job, string>} */
const FACE = { moon: 'moon7', flower: 'flower6', song: 'song8', star: 'star8', frost: 'frost8', shadow: 'shadow8', gear: 'gear8', blood: 'blood8' };
/** @param {Job} on */
const jobPicker = (on) => `<div class="pick"><h2>내 직업</h2><div class="jobs">${JOBS.map((j) =>
  `<button class="job${j === on ? ' on' : ''}" data-job="${j}" data-el="${j}" aria-pressed="${j === on}"><div class="face"><div class="art"></div></div><b>${JOB_NAME[j]}</b></button>`).join('')}</div><p class="about">${JOB_ABOUT[on]}</p></div>`;
/** @param {string} html @param {string} cls */
function titlePage(html, cls = '') {
  app().replaceChildren(node(`<section class="title ${cls}">${uiImg(UI_ART.grove, 'grove')}<h1>원소의 결투</h1>${html}</section>`));
  for (const j of JOBS) { const box = document.querySelector(`[data-job="${j}"] .art`); if (box) setArt(/** @type {HTMLElement} */ (box), FACE[j]); }
}
/** @param {Level} level */
const startHint = (level) => `인공지능 상대 · ${LEVEL_NAME[level]}`;

/** friend: 친구 대전 단추. 서버가 없으면 숨기고, 하던 방이 있으면 돌아가는 단추가 된다 @param {{pick: Pick, resume: boolean, friend: 'none'|'new'|'back'}} o */
export function showTitle({ pick, resume, friend }) {
  titlePage(`
    <div class="pick"><h2>난이도</h2><div class="levels">${LEVELS.map((l) => `<button class="btn${l === pick.level ? ' on' : ''}" data-level="${l}" aria-pressed="${l === pick.level}">${LEVEL_NAME[l]}</button>`).join('')}</div></div>
    ${jobPicker(pick.job)}
    <div class="go"><button class="btn main" data-do="start">결투 시작<small>${startHint(pick.level)}</small></button>
      ${resume ? '<button class="btn" data-do="resume">이어하기</button>' : ''}
      ${friend === 'none' ? '' : `<button class="btn" data-do="friend">${friend === 'back' ? '친구 방으로' : '친구와 결투'}</button>`}</div>
    <div class="extra"><button class="btn" data-do="rules">하는 법</button>${soundButtons()}</div>`);
}
/** 고른 것만 바꿔 그린다. 다시 그리면 그림이 깜빡인다 @param {Pick} pick */
export function markPick(pick) {
  document.querySelectorAll('[data-level], [data-job]').forEach((x) => {
    const { level, job } = /** @type {HTMLElement} */ (x).dataset;
    const on = level ? level === pick.level : job === pick.job;
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', String(on));
  });
  put($(app(), '.about'), JOB_ABOUT[pick.job]);
  const start = /** @type {HTMLElement|null} */ (document.querySelector('[data-do="start"]'));
  if (start) { delete start.dataset.sure; put($(start, 'small'), startHint(pick.level)); }
}
/** 초대 주소로 들어온 사람의 첫 화면 @param {Job} job */
export function showInvite(job) {
  titlePage(`<p>친구가 결투를 신청했습니다.<br>직업을 고르고 들어가세요</p>${jobPicker(job)}
    <div class="go"><button class="btn main" data-do="join">결투 받아들이기</button><button class="btn" data-do="decline">처음 화면으로</button></div>
    <div class="extra"><button class="btn" data-do="rules">하는 법</button>${soundButtons()}</div>`);
}
/** 친구를 기다리는 화면. url이 없으면 아직 연결하는 중이다 @param {string} [url] */
export function showWait(url) {
  titlePage(url ? `<p role="status">방을 만들었습니다.<br>아래 초대 주소를 친구에게 보내 주세요</p>
    <input class="link" readonly aria-label="초대 주소" value="${url}">
    <div class="go"><button class="btn main" data-do="share">초대 보내기</button><button class="btn" data-do="copy">주소 복사</button></div>
    <p class="about">친구가 들어오면 바로 시작합니다.<br>다른 앱에 다녀와도 방은 남아 있습니다</p>
    <div class="extra"><button class="btn" data-do="cancel-room">방 없애기</button></div>`
    : `<p role="status">친구 방에 연결하고 있습니다</p><div class="extra"><button class="btn" data-do="title">처음 화면으로</button></div>`, 'wait');
}
/** 방에 들어가지 못한 까닭 @param {string} text */
export function showNotice(text) { overlay('notice', `<div class="sheet"><h2>친구와 결투</h2><p role="alert">${text}</p><button class="btn main" data-do="close-notice">확인</button></div>`); }
/** 단추 글자를 잠깐 바꾼다 @param {string} what @param {string} text */
export function flashButton(what, text) {
  const b = /** @type {HTMLElement|null} */ (document.querySelector(`[data-do="${what}"]`));
  if (!b) return;
  const old = b.dataset.old ??= b.textContent ?? '';
  b.textContent = text;
  setTimeout(() => { b.textContent = old; }, 1500);
}

/** 하던 판이 있으면 새 판을 시작하기 전에 한 번 더 묻는다 @param {HTMLElement} button */
export function askNewGame(button) {
  button.dataset.sure = '1';
  put($(button, 'small'), '한 번 더 누르면 하던 판을 지웁니다');
}

/** @param {SideIndex} side */
const slotsHtml = (side) => `<div class="slots" data-side="${side}">${Array.from({ length: SLOTS }, (_, i) =>
  `<button class="slot" data-side="${side}" data-slot="${i}"><div class="art"></div><div class="badges"></div><div class="nums"></div></button>`).join('')}</div>`;

/** 결투 화면의 뼈대를 한 번 만들고, 이후에는 renderBattle이 값만 바꾼다. @param {State} s */
export function buildBattle(s) {
  const [mine, foe] = s.sides.map((x) => SCHOOL[x.job]);
  app().replaceChildren(node(`<section class="battle">
    <header class="mage foe" data-mage="1">${uiImg(UI_ART.foe, 'face')}
      <div class="who"><div class="hp"><b></b><div class="bar"><i></i></div><small>${JOB_NAME[s.sides[1].job]}</small></div><div class="chips">${foe.map((e) => `<span data-mana="${e}">${elementIcon(e)}<em style="font-style:normal"></em></span>`).join('')}</div></div>
      <button class="menu" data-do="menu" aria-label="메뉴"><i></i><i></i><i></i></button></header>
    ${slotsHtml(1)}
    <div class="info" role="status"><b></b><span></span></div>
    ${slotsHtml(0)}
    <div class="mage me" data-mage="0">${uiImg(UI_ART.player, 'face')}
      <div class="who"><div class="hp"><b></b><div class="bar"><i></i></div></div></div>
      <button class="btn act" data-do="act"></button></div>
    <nav class="tabs">${mine.map((e) => `<button class="tab" data-tab="${e}" data-el="${e}">${elementIcon(e)}<div><small>${ELEMENT_NAME[e]}</small><b></b></div></button>`).join('')}</nav>
    <div class="hand">${'<button class="card"><div class="pic"><div class="art"></div><b class="cost"></b></div><div class="name"></div><div class="foot"></div></button>'.repeat(4)}</div>
  </section>`));
}

/** 지금 선택한 카드로 누를 수 있는 칸인가 @param {State} s @param {View} v @param {SideIndex} side @param {number} slot */
export function isTarget(s, v, side, slot) {
  if (!v.selected || v.locked) return false;
  const c = cardOf(v.selected);
  if (c.kind === 'creature') return side === ME && checkAction(s, { type: 'play', side: ME, card: c.id, slot }).ok;
  return chosenTarget(c) !== null && checkAction(s, { type: 'play', side: ME, card: c.id, target: { side, slot } }).ok;
}
/** 대상 없이 바로 쓰는 카드인가 @param {string|null} id */
export const isInstant = (id) => !!id && cardOf(id).kind === 'spell' && chosenTarget(cardOf(id)) === null;

const SHIELD = '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 1l8 3v6c0 5-3.400 9-8 11-4.600-2-8-6-8-11V4z" fill="currentColor"/></svg>';

/** 이번 차례에 기습이 나올 수 있는가. 상대 손패는 모르므로 직업으로 본다 @param {State} s */
const mayAmbush = (s) => (s.active === ME ? s.sides[ME].hand.some((id) => isAmbush(cardOf(id))) : s.sides[s.active].job === 'moon');

/** @param {State} s @param {SideIndex} side @param {number} slot @returns {{cls: string, short: string, full: string}[]} */
export function statusOf(s, side, slot) {
  const c = s.sides[side].slots[slot];
  if (!c) return [];
  const out = [];
  if (c.stunned) out.push({ cls: 'stun', short: '기절', full: '기절: 다음 공격을 한 번 쉽니다' });
  else if (side !== s.active && isExposed(s, c) && mayAmbush(s)) out.push({ cls: 'open', short: '빈틈', full: '빈틈: 방금 소환되어 기습에 두 배로 다칩니다' });
  if (side === s.active && !isReady(s, c)) out.push({ cls: 'wait', short: '대기', full: '대기: 다음 내 턴부터 공격합니다' });
  const armor = armorOf(c);
  if (armor) out.push({ cls: 'armor', short: SHIELD + armor, full: `보호 ${armor}: 받는 피해가 매번 ${armor} 줄어듭니다` });
  const adj = adjacentBonus(s, side, slot);
  const rage = rageOf(s, side, c);
  const up = c.bonus + adj + rage;
  if (up) out.push({ cls: 'buff', short: '+' + up, full: `강화 +${up} (영구 ${c.bonus}, 양옆 ${adj}${rage ? `, 분노 ${rage}` : ''})` });
  if (c.chill) out.push({ cls: 'chill', short: '냉' + c.chill, full: `냉기 ${c.chill}: 공격력이 ${c.chill} 줄고, ${CHILL_MAX}이 되면 기절합니다` });
  const card = cardOf(c.card);
  if (card.drain) out.push({ cls: 'drain', short: '흡혈', full: '흡혈: 공격으로 깎은 만큼 회복합니다' });
  if (card.effects.some((e) => e.when === 'onDeath') && !c.reborn) out.push({ cls: 'words', short: '유언', full: '유언: 쓰러질 때 효과가 나옵니다' });
  return out;
}

/** 마지막으로 그린 상태 @type {State|null} */
let last = null;
/** @type {View|null} */
let lastView = null;
export const shown = () => last;
/** 연출 중에도 다른 속성의 카드를 볼 수 있게 탭만 바꾼다 @param {Element} tab */
export function markTab(tab) { if (last && lastView) renderBattle(last, { ...lastView, tab }); }

/** @param {State} s @param {View} v */
export function renderBattle(s, v) {
  last = s;
  lastView = v;
  const root = $(app(), '.battle');
  for (const side of /** @type {SideIndex[]} */ ([0, 1])) {
    const own = s.sides[side];
    const mage = $(root, `[data-mage="${side}"]`);
    const hp = Math.max(0, own.hp);
    put($(mage, '.hp b'), String(hp));
    $(mage, '.bar i').style.width = Math.min(1, hp / START_HP) * 100 + '%';
    $(mage, '.hp').classList.toggle('beyond', hp > START_HP);
    mage.setAttribute('aria-label', `${side === ME ? '나' : '상대'}, ${JOB_NAME[own.job]}, 생명력 ${hp}`);
    for (let i = 0; i < SLOTS; i++) {
      const el = $(root, `.slot[data-side="${side}"][data-slot="${i}"]`);
      const c = own.slots[i];
      const can = isTarget(s, v, side, i);
      el.classList.toggle('can', can);
      el.classList.toggle('empty', !c);
      el.classList.toggle('stunned', !!c?.stunned);
      setArt($(el, '.art'), c?.card ?? null);
      const where = `${side === ME ? '내' : '상대'} ${i + 1}번 칸`;
      if (!c) {
        el.removeAttribute('data-el');
        const parts = own.parts[i];
        $(el, '.badges').innerHTML = parts ? `<i class="badge parts" style="font-style:normal">${elementIcon('gear')}${parts}</i>` : '';
        $(el, '.nums').innerHTML = '';
        el.setAttribute('aria-label', where + ' 비어 있음' + (parts ? `, 부품 ${parts}` : ''));
        continue;
      }
      const card = cardOf(c.card);
      const status = statusOf(s, side, i);
      el.dataset.el = card.element;
      const power = attackPower(s, side, i);
      $(el, '.badges').innerHTML = status.map((x) => `<i class="badge ${x.cls}" style="font-style:normal">${x.short}</i>`).join('');
      $(el, '.nums').innerHTML = `<b class="atk">${power}</b><b class="life${c.hp < c.maxHp ? ' hurt' : ''}">${Math.max(0, c.hp)}</b>`;
      el.setAttribute('aria-label', [where, card.name, `공격력 ${power}`, `생명력 ${c.hp}`, ...status.map((x) => x.full)].join(', '));
    }
  }
  const foe = s.sides[other(ME)];
  for (const e of SCHOOL[foe.job]) put($(root, `[data-mana="${e}"] em`), String(foe.mana[e]));
  for (const e of SCHOOL[s.sides[ME].job]) {
    const tab = $(root, `[data-tab="${e}"]`);
    put($(tab, 'b'), String(s.sides[ME].mana[e]));
    tab.classList.toggle('on', v.tab === e);
    tab.setAttribute('aria-label', `${ELEMENT_NAME[e]} 카드 보기, 마나 ${s.sides[ME].mana[e]}`);
    tab.setAttribute('aria-pressed', String(v.tab === e));
  }
  put($(root, '.info b'), `${s.turn}턴`);
  put($(root, '.info span'), v.message);
  const act = $(root, '.act');
  put(act, isInstant(v.selected) ? '사용' : v.confirmPass ? '정말 넘기기' : '턴 넘기기');
  act.classList.toggle('warn', v.confirmPass);
  act.classList.toggle('main', isInstant(v.selected));
  act.style.opacity = v.locked ? '.45' : '';
  act.setAttribute('aria-disabled', String(v.locked));

  const ids = s.sides[ME].hand.filter((id) => cardOf(id).element === v.tab);
  root.querySelectorAll('.card').forEach((x, i) => {
    const el = /** @type {HTMLElement} */ (x);
    const id = ids[i];
    el.style.visibility = id ? '' : 'hidden';
    if (!id) return;
    const c = cardOf(id);
    const afford = s.sides[ME].mana[c.element] >= c.cost;
    el.classList.toggle('off', !afford);
    el.classList.toggle('sel', v.selected === id);
    if (el.dataset.card === id) return;
    el.dataset.card = id;
    el.dataset.el = c.element;
    setArt($(el, '.art'), id);
    put($(el, '.cost'), String(c.cost));
    put($(el, '.name'), c.name);
    $(el, '.foot').innerHTML = c.kind === 'spell' ? '<div class="kind">주문</div>'
      : `<div class="nums"><b class="atk">${c.attackFromMana ? '마나' : c.attack}</b><b class="life">${c.life}</b></div>`;
    el.setAttribute('aria-label', [c.name, `${ELEMENT_NAME[c.element]} 비용 ${c.cost}`, ...fullText(c)].join(', '));
  });
}

/** @param {string} cls @param {string} html */
function overlay(cls, html) {
  closeOverlay(cls);
  const el = node(`<div class="over ${cls}" role="dialog" aria-modal="true">${html}</div>`);
  document.body.append(el);
  return el;
}
/** @param {string} [cls] 비우면 모두 닫는다 */
export function closeOverlay(cls) { document.querySelectorAll(cls ? '.over.' + cls : '.over').forEach((x) => x.remove()); }

/** 사람이 연 창(설명, 메뉴, 하는 법)이 떠 있는가 */
export const sheetOpen = () => document.querySelector('.over.detail, .over.pause, .over.rules, .over.notice') !== null;

/** @param {string} id @param {string} attack @param {string} life */
const cardMeta = (id, attack, life) => {
  const c = cardOf(id);
  return `<div class="meta"><span>${elementIcon(c.element)}${ELEMENT_NAME[c.element]}</span><span>비용 ${c.cost}</span>${c.kind === 'spell' ? '<span>주문</span>' : `<span>공격력 ${attack}</span><span>생명력 ${life}</span>`}</div>`;
};
/** 큰 그림과 효과 전문. 필드의 소환수면 현재 상태도 보인다. @param {string} id @param {{s: State, side: SideIndex, slot: number}} [at] */
export function showDetail(id, at) {
  const c = cardOf(id);
  const live = at?.s.sides[at.side].slots[at.slot];
  const printed = c.attackFromMana ? '마나만큼' : String(c.attack);
  const power = at && live ? String(attackPower(at.s, at.side, at.slot)) : printed;
  const attack = live && power !== printed ? `${power} (원래 ${printed})` : printed;
  const life = live ? `${live.hp}/${live.maxHp}` : String(c.life);
  const status = at ? statusOf(at.s, at.side, at.slot) : [];
  const el = overlay('detail', `<div class="sheet" data-el="${c.element}"><div class="big"><div class="art"></div></div><h2>${c.name}</h2>${cardMeta(id, attack, life)}
    <ul>${fullText(c).map((t) => `<li>${t}</li>`).join('')}</ul>
    ${status.length ? `<ul class="state">${status.map((x) => `<li>${x.full}</li>`).join('')}</ul>` : ''}
    <button class="btn" data-do="close">닫기</button></div>`);
  setArt($(el, '.art'), id);
}
/** 상대가 쓴 카드를 잠깐 보여 준다 @param {string} id */
export function showPlayed(id) {
  const c = cardOf(id);
  const el = overlay('played', `<div class="sheet" data-el="${c.element}"><p class="who">상대가 카드를 썼습니다</p><div class="big"><div class="art"></div></div><h2>${c.name}</h2>
    <ul>${fullText(c).map((t) => `<li>${t}</li>`).join('')}</ul></div>`);
  setArt($(el, '.art'), id);
}
/** 결과 창. 친구 대전이면 level과 seed 대신 null을 준다 @param {State} s @param {{level: Level, seed: number}|null} ai */
export function showResult(s, ai) {
  const w = s.result?.winner;
  const why = s.result?.reason;
  playSound(w === null ? 'draw' : w === ME ? 'win' : 'lose');
  overlay('end', `<div class="sheet"><h2 class="result">${w === null ? '무승부' : w === ME ? '승리!' : '패배'}</h2>
    <p>${why === 'limit' ? '100턴이 지나 남은 생명력으로 판정했습니다' : why === 'left' ? (w === ME ? '친구가 기권했습니다' : '기권했습니다') : w === null ? '둘 다 동시에 쓰러졌습니다' : w === ME ? '상대의 생명력이 다했습니다' : '내 생명력이 다했습니다'}</p>
    <div class="meta"><span>${JOB_NAME[s.sides[ME].job]} 대 ${JOB_NAME[s.sides[1].job]}</span><span>${ai ? '난이도 ' + LEVEL_NAME[ai.level] : '친구와 결투'}</span><span>${s.turn}턴</span>${ai ? `<span>판 번호 ${ai.seed}</span>` : ''}</div>
    ${ai ? '' : '<p class="again" role="status"></p>'}
    <button class="btn main" data-do="again">재대결</button><button class="btn" data-do="${ai ? 'title' : 'leave'}">${ai ? '난이도와 직업 바꾸기' : '처음 화면으로'}</button></div>`);
}
/** 재대결에 대한 두 사람의 뜻을 보인다 @param {{mine: boolean, foe: boolean, left: boolean, peer: boolean, up: boolean}} o */
export function markRematch({ mine, foe, left, peer, up }) {
  const end = document.querySelector('.over.end');
  if (!end) return;
  put($(end, '.again'), left ? '친구가 방을 나갔습니다' : !up ? '연결이 끊겨 다시 잇고 있습니다' : mine ? '친구의 답을 기다리고 있습니다' : foe ? '친구가 재대결을 원합니다' : peer ? '' : '친구의 연결이 끊겼습니다');
  $(end, '[data-do="again"]').style.display = left || mine ? 'none' : '';
}
/** @param {boolean} [friend] 친구 대전이면 기권 단추가 붙는다 */
export function showMenu(friend = false) {
  overlay('pause', `<div class="sheet"><h2>메뉴</h2><button class="btn main" data-do="close">계속하기</button><button class="btn" data-do="rules">하는 법</button><div class="pair">${soundButtons()}</div><button class="btn" data-do="title">처음 화면으로</button>${friend ? '<button class="btn" data-do="give-up">기권하기</button>' : ''}</div>`);
}
/** 되돌릴 수 없는 일은 한 번 더 묻는다 @param {HTMLElement} button @param {string} text */
export function askAgain(button, text) { button.dataset.sure = '1'; button.classList.add('warn'); put(button, text); }
export function showRules() {
  overlay('rules', `<div class="sheet"><h2>하는 법</h2><ul class="rules">
    <li>상대의 생명력 60을 먼저 0으로 만들면 이깁니다. 내 생명력은 회복하면 60을 넘을 수 있습니다.</li>
    <li>불, 물, 바람, 땅과 내 직업의 마나가 내 턴마다 1씩 늘어납니다.</li>
    <li>카드 스무 장은 판마다 무작위로 나뉩니다. 주문은 한 속성에 두 장까지입니다.</li>
    <li>한 턴에 카드를 한 장 씁니다. 쓴 카드도 마나가 있으면 다음 턴에 또 쓸 수 있습니다.</li>
    <li>소환수는 내 빈 칸에 놓고, 다음 내 턴부터 자동으로 공격합니다.</li>
    <li>맞은편에 소환수가 있으면 그 소환수를, 비어 있으면 상대 마법사를 때립니다.</li>
    <li>카드나 소환수를 길게 누르면 자세한 설명이 나옵니다.</li>
    <li>51턴부터는 턴마다 점점 큰 피해를 받습니다.</li></ul>
    <button class="btn main" data-do="close-rules">닫기</button></div>`);
}
export function showHint() {
  hideHint();
  $(app(), '.battle').append(node('<div class="hint" role="note">카드를 길게 누르면 자세히 볼 수 있어요</div>'));
}
export function hideHint() { document.querySelector('.hint')?.remove(); }

/** 사건 하나의 짧은 표시 @param {GameEvent} e */
export function playFx(e) {
  const at = e.slot === null || e.slot === undefined ? `[data-mage="${e.side}"]` : `.slot[data-side="${e.side}"][data-slot="${e.slot}"]`;
  const el = /** @type {HTMLElement|null} */ (document.querySelector('.battle ' + at));
  if (!el) return;
  /** @param {string} cls */
  const flash = (cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 320); };
  /** @param {string} cls @param {string} text */
  const float = (cls, text) => { const f = node(`<div class="float ${cls}">${text}</div>`); el.append(f); setTimeout(() => f.remove(), 800); };
  switch (e.type) {
    case 'attack': flash(e.side === ME ? 'up' : 'down'); break;
    case 'damage': flash('hit'); float('damage', e.amount ? '-' + e.amount : '막음'); break;
    case 'heal': if (e.amount) float('heal', '+' + e.amount); break;
    case 'buff': float('buff', '공격 +' + e.amount); break;
    case 'stun': float('stun', '기절'); break;
    case 'chill': float('chill', '냉기 +' + e.amount); break;
    case 'parts': float('parts', '부품 +' + e.amount); break;
    case 'lastWords': float('words', '유언'); break;
    case 'stunEnd': float('stun', '쉬는 중'); break;
    case 'summon': flash('born'); break;
    case 'mana': if (e.source === 'effect') float('mana', '마나 +' + e.amount); break;
  }
}
/** @param {string[]} ids */
export function preload(ids) { for (const id of new Set(ids)) if (CARD_ART[id]) new Image().src = CARD_ART[id]; }
