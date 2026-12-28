import { chooseAction } from '../ai/choose.js';
import { cardOf } from '../engine/cards.js';
import { makeRng } from '../engine/rng.js';
import { applyAction, checkAction, legalActions, newGame, startTurn } from '../engine/rules.js';
import { viewFor } from '../engine/view.js';
import { cancel, play, skip } from './animate.js';
import { listen } from './input.js';
import * as screen from './render.js';
import { clearGame, hintSeen, loadGame, markHint, saveGame } from './save.js';
import { playSound, toggleChannel, wakeSound } from './sound.js';
import { reasonText, shortText } from './text.js';
/** @import {Action, Element as Mana, SideIndex, State, GameEvent} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */
/** @import {View} from './render.js' */

const { ME } = screen;
/** @typedef {{state: State, level: Level, seed: number, log: Action[], ai: ReturnType<typeof makeRng>}} Game */
/** @type {Game|null} */
let game = null;
/** @type {View} */
let view = freshView();
/** 지금 화면에 보이는 상태. 연출 중에는 game.state보다 늦다. @returns {View} */
function freshView() { return { tab: 'fire', selected: null, confirmPass: false, locked: true, message: '' }; }

/** 연출을 넘기려던 연타가 새로 나온 단추를 누르지 않게 하는 시각 */
let guardUntil = 0;
/** @param {number} ms */
const guard = (ms) => { guardUntil = performance.now() + ms; };

function title() {
  cancel();
  game = null;
  screen.closeOverlay();
  screen.showTitle(loadGame() !== null);
}
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;

/** @param {Level} level */
function start(level) {
  const seed = newSeed();
  const first = startTurn(newGame({ seed }));
  open({ state: first.state, level, seed, log: [], ai: makeRng(seed ^ 0x5bd1e995) }, first.events);
}
function resume() {
  const saved = loadGame();
  if (!saved) return title();
  open({ state: saved.state, level: saved.level, seed: saved.seed, log: saved.log, ai: makeRng(saved.ai) }, []);
}
/** @param {Game} g @param {GameEvent[]} events */
function open(g, events) {
  cancel();
  game = g;
  view = freshView();
  screen.closeOverlay();
  screen.buildBattle();
  screen.preload([...g.state.sides[0].hand, ...g.state.sides[1].hand]);
  screen.renderBattle(events[0]?.snap ?? g.state, view);
  if (!hintSeen()) screen.showHint();
  store();
  void run(events);
}
function store() {
  if (!game) return;
  if (game.state.phase === 'over') clearGame();
  else saveGame({ seed: game.seed, level: game.level, log: game.log, ai: game.ai.state });
}

/** 연출을 재생하고, 상대 차례면 이어서 둔다 @param {GameEvent[]} events */
async function run(events) {
  const mine = game;
  view.locked = true;
  view.selected = null;
  view.confirmPass = false;
  for (;;) {
    if (!(await play(events, view)) || !game || game !== mine) return;
    if (game.state.phase === 'over') {
      screen.renderBattle(game.state, view);
      screen.showResult(game.state, game.level, game.seed);
      guard(700);
      return;
    }
    if (game.state.active === ME) break;
    const action = chooseAction(viewFor(game.state, game.state.active), game.level, game.ai);
    events = commit(action);
  }
  view.locked = false;
  view.message = game.state.turn >= 45 && game.state.turn < 51 ? '달이 기웁니다. 51턴부터 턴마다 피해를 받습니다' : '내 차례입니다. 카드를 고르세요';
  screen.renderBattle(game.state, view);
}
/** @param {Action} action */
function commit(action) {
  const g = /** @type {Game} */ (game);
  const step = applyAction(g.state, action);
  g.state = step.state;
  g.log.push(action);
  store();
  return step.events;
}
/** @param {Action} action */
function act(action) {
  if (!game) return;
  const check = checkAction(game.state, action);
  if (!check.ok) playSound('deny');
  if (!check.ok) return say(reasonText(check.reason, game.state, action));
  void run(commit(action));
}
/** @param {string} message */
function say(message) {
  view.message = message;
  if (game) screen.renderBattle(game.state, view);
}

/** @param {string} id */
function select(id) {
  if (!game) return;
  view.confirmPass = false;
  if (view.selected === id) { view.selected = null; return say('카드를 고르세요'); }
  const c = cardOf(id);
  view.selected = null;
  const s = game.state;
  // 어느 칸이든 하나라도 쓸 수 있는지 보고, 안 되면 까닭을 알려 준다
  if (!legalActions(s).some((a) => a.type === 'play' && a.card === id)) {
    /** @type {Action} */
    const probe = { type: 'play', side: ME, card: id, slot: 0 };
    const { reason } = checkAction(s, probe);
    playSound('deny');
    return say(reason ? reasonText(reason, s, probe) : '지금은 쓸 수 없습니다');
  }
  view.selected = id;
  playSound('select');
  say(shortText(c));
}

/** @param {Element} el @returns {{side: SideIndex, slot: number}|null} */
function slotOf(el) {
  const x = /** @type {HTMLElement|null} */ (el.closest('.slot'));
  return x ? { side: /** @type {SideIndex} */ (Number(x.dataset.side)), slot: Number(x.dataset.slot) } : null;
}

/** @param {Element} el */
function tap(el) {
  const button = /** @type {HTMLElement|null} */ (el.closest('[data-do], [data-level]'));
  const what = button?.dataset.do;
  if (el.closest('.over.end') && performance.now() < guardUntil) return;
  if (button?.dataset.level && !button.dataset.sure && document.querySelector('[data-do="resume"]')) return screen.askNewGame(button);
  if (button?.dataset.level) return start(/** @type {Level} */ (button.dataset.level));
  if (what === 'resume') return resume();
  if (what === 'rules') return screen.showRules();
  if (what === 'close-rules') return screen.closeOverlay('rules');
  if (what === 'sound' || what === 'music') { toggleChannel(what); return screen.refreshChannel(what); }
  if (what === 'menu') return screen.showMenu();
  if (what === 'title') return title();
  if (what === 'again' && game) return start(game.level);
  if (el.closest('.over.detail')) return screen.closeOverlay('detail');
  if (what === 'close') return screen.closeOverlay('pause');
  if (!game || el.closest('.over')) return;

  const tab = /** @type {HTMLElement|null} */ (el.closest('.tab'));
  if (tab) {
    view.tab = /** @type {Mana} */ (tab.dataset.tab);
    if (!view.locked) { view.selected = null; view.confirmPass = false; say('카드를 고르세요'); }
    else screen.markTab(view.tab);
    return;
  }
  if (view.locked) return;
  const card = /** @type {HTMLElement|null} */ (el.closest('.card'));
  if (card?.dataset.card) return select(card.dataset.card);
  if (what === 'act') {
    if (screen.isInstant(view.selected)) return act({ type: 'play', side: ME, card: /** @type {string} */ (view.selected) });
    if (!view.confirmPass && legalActions(game.state).length > 1) {
      view.confirmPass = true;
      guard(350);
      view.selected = null;
      return say('한 번 더 누르면 턴을 넘깁니다');
    }
    if (view.confirmPass && performance.now() < guardUntil) return;
    return act({ type: 'pass', side: ME });
  }
  const at = slotOf(el);
  if (!at) return;
  if (!view.selected) return say(game.state.sides[at.side].slots[at.slot] ? '길게 누르면 소환수를 자세히 볼 수 있습니다' : '먼저 카드를 고르세요');
  const c = cardOf(view.selected);
  if (c.kind === 'creature') {
    if (at.side !== ME) return say('소환수는 내 칸에 놓습니다');
    return act({ type: 'play', side: ME, card: c.id, slot: at.slot });
  }
  if (screen.isInstant(c.id)) return say('사용 버튼을 누르면 바로 씁니다');
  act({ type: 'play', side: ME, card: c.id, target: at });
}

/** 길게 누르기: 상세창 @param {Element} el */
function hold(el) {
  if (!game || el.closest('.over')) return false;
  const card = /** @type {HTMLElement|null} */ (el.closest('.card'));
  if (card?.dataset.card) { screen.showDetail(card.dataset.card); return true; }
  const at = slotOf(el);
  const s = screen.shown() ?? game.state;
  const c = at && s.sides[at.side].slots[at.slot];
  if (!at || !c) return false;
  screen.showDetail(c.card, { s, ...at });
  return true;
}

listen({
  tap, hold,
  any() {
    wakeSound();
    if (document.querySelector('.hint')) { screen.hideHint(); markHint(); }
    if (view.locked && game && !screen.sheetOpen()) skip();
  },
});
title();
