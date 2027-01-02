import { chooseAction } from '../ai/choose.js';
import { JOBS, cardOf } from '../engine/cards.js';
import { makeRng } from '../engine/rng.js';
import { applyAction, checkAction, legalActions, newGame, startTurn } from '../engine/rules.js';
import { viewFor } from '../engine/view.js';
import { cancel, play, skip } from './animate.js';
import { listen } from './input.js';
import { SERVER, connect, invited, inviteUrl, newCode, newToken } from './net.js';
import * as screen from './render.js';
import { clearGame, hintSeen, loadGame, loadLeaving, loadPick, loadRoom, markHint, saveGame, saveLeaving, savePick, saveRoom } from './save.js';
import { playSound, toggleChannel, wakeSound } from './sound.js';
import { reasonText, shortText } from './text.js';
/** @import {Action, Element as Mana, Job, SideIndex, State, GameEvent} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */
/** @import {View} from './render.js' */
/** @import {Link, Message, Sync, Ticket, Trouble} from './net.js' */

const { ME } = screen;
/** 인공지능과 두는 판에만 있는 것 @typedef {{level: Level, seed: number, jobs: [Job, Job], log: Action[], rng: ReturnType<typeof makeRng>}} Solo */
/**
 * 친구와 두는 판. n은 내 화면까지 반영한 행동 수, pending은 보냈지만 서버가 아직 답하지 않은 내 행동,
 * queue는 앞 연출이 끝나기를 기다리는 사건, again은 내가 재대결을 눌렀는지다.
 * @typedef {{round: number, n: number, pending: Action|null, queue: GameEvent[][], running: boolean, again: boolean, sync: Sync}} Duel
 */
/** @typedef {{state: State, solo: Solo, duel: null} | {state: State, solo: null, duel: Duel}} Game */
/** @type {Game|null} */
let game = null;
/** @type {View} */
let view = freshView();
/** 지금 화면에 보이는 상태. 연출 중에는 game.state보다 늦다. @returns {View} */
function freshView() { return { tab: 'fire', selected: null, confirmPass: false, locked: true, message: '' }; }

/** 연출을 넘기려던 연타가 새로 나온 단추를 누르지 않게 하는 시각 */
let guardUntil = 0;
let pick = loadPick();
/** 친구 방과 이어진 연결 @type {{link: Link, ticket: Ticket, up: boolean, met: boolean}|null} */
let room = null;
/** @param {number} ms */
const guard = (ms) => { guardUntil = performance.now() + ms; };

function title() {
  cancel();
  hangUp();
  game = null;
  screen.closeOverlay();
  const code = SERVER ? invited() : null;
  const mine = SERVER ? loadRoom() : null;
  if (code && mine?.code === code) return enter(mine);
  if (code) return screen.showInvite(pick.job);
  screen.showTitle({ pick, resume: loadGame() !== null, friend: !SERVER ? 'none' : mine ? 'back' : 'new' });
}
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;

/** @param {Level} level @param {Job} job */
function start(level, job) {
  const seed = newSeed();
  const rng = makeRng(seed ^ 0x5bd1e995);
  /** @type {[Job, Job]} */
  const jobs = [job, JOBS[rng.int(JOBS.length)]];
  const first = startTurn(newGame({ seed, jobs }));
  open({ state: first.state, solo: { level, seed, jobs, log: [], rng }, duel: null }, first.events);
}
function resume() {
  const saved = loadGame();
  if (!saved) return title();
  const { state, level, seed, jobs, log } = saved;
  open({ state, solo: { level, seed, jobs, log, rng: makeRng(saved.ai) }, duel: null }, []);
}
/** @param {Game} g @param {GameEvent[]} events */
function open(g, events) {
  cancel();
  game = g;
  view = freshView();
  screen.closeOverlay();
  screen.buildBattle(g.state);
  screen.preload([...g.state.sides[0].hand, ...g.state.sides[1].hand]);
  screen.renderBattle(events[0]?.snap ?? g.state, view);
  if (!hintSeen()) screen.showHint();
  store();
  void run(events);
}
function store() {
  if (!game?.solo) return;
  if (game.state.phase === 'over') return clearGame();
  const { seed, level, jobs, log, rng } = game.solo;
  saveGame({ seed, level, jobs, log, ai: rng.state });
}

/** 연출을 재생하고, 상대 차례면 이어서 두거나 친구를 기다린다 @param {GameEvent[]} events */
async function run(events) {
  const mine = game;
  if (!mine) return;
  view.locked = true;
  view.selected = null;
  view.confirmPass = false;
  if (mine.duel) mine.duel.running = true;
  for (;;) {
    if (!(await play(events, view)) || game !== mine) return;
    const next = mine.duel?.queue.shift();
    if (next) { events = next; continue; }
    if (mine.state.phase === 'over') {
      screen.renderBattle(mine.state, view);
      screen.showResult(mine.state, mine.solo);
      guard(700);
      break;
    }
    if (mine.state.active === ME) { view.locked = false; break; }
    if (mine.duel) break;
    events = commit(chooseAction(viewFor(mine.state, mine.state.active), mine.solo.level, mine.solo.rng));
  }
  if (mine.duel) mine.duel.running = false;
  if (mine.state.phase === 'over') return showDuel();
  idle();
}
/** 연출이 없는 동안의 안내 */
function idle() {
  if (!game) return;
  const { turn, active } = game.state;
  if (room && !room.up) view.message = '연결이 끊겨 다시 잇고 있습니다';
  else if (active !== ME) view.message = game.duel?.sync.peer === false ? '친구의 연결이 끊겼습니다. 돌아오기를 기다립니다' : '친구의 차례입니다';
  else view.message = turn >= 45 && turn < 51 ? '달이 기웁니다. 51턴부터 턴마다 피해를 받습니다' : '내 차례입니다. 카드를 고르세요';
  screen.renderBattle(game.state, view);
}
/** @param {Action} action */
function commit(action) {
  const g = /** @type {Game} */ (game);
  const step = applyAction(g.state, action);
  g.state = step.state;
  if (g.solo) { g.solo.log.push(action); store(); }
  else {
    room?.link.send({ t: 'act', round: g.duel.round, n: g.duel.n, action });
    g.duel.pending = action;
    g.duel.n += 1;
  }
  return step.events;
}

// ── 친구 대전 ──
/** @type {Record<Trouble, string>} */
const TROUBLE = {
  gone: '방이 없습니다. 이미 끝났거나 하루가 지나 사라진 방입니다. 새로 초대해 주세요', full: '이미 두 사람이 결투하고 있는 방입니다', bad: '초대 주소가 올바르지 않습니다',
  update: '게임이 새로 바뀌었습니다. 두 사람 모두 화면을 새로고침한 뒤 다시 초대해 주세요', replaced: '다른 창에서 같은 결투를 열어 이 창은 멈췄습니다',
};
/** 초대 주소를 지워 새로고침해도 다시 묻지 않게 한다 */
const forgetInvite = () => { if (invited()) history.replaceState(null, '', location.pathname + location.search); };
function hangUp() { room?.link.close(); room = null; }

/** @param {Ticket} ticket */
function enter(ticket) {
  cancel();
  hangUp();
  game = null;
  screen.closeOverlay();
  screen.showWait();
  if (ticket.create) saveRoom(ticket);
  const link = connect(ticket, {
    message: (m) => {
      if (room?.link !== link) return;
      if (m.t !== 'error' && !room.met) settleIn(ticket);
      room.met = true;
      receive(m);
    },
    status: (up) => {
      if (room?.link !== link || room.up === up) return;
      room.up = up;
      if (!game?.duel || game.duel.running) return;
      if (game.state.phase === 'over') showDuel();
      else if (!view.selected) idle();
    },
  });
  room = { link, ticket, up: false, met: false };
}
/** 서버가 받아 준 뒤에야 이 방을 내 방으로 적는다. 전에 있던 다른 방에는 떠난다고 알린다 @param {Ticket} ticket */
function settleIn(ticket) {
  const old = loadRoom();
  if (old && old.code !== ticket.code) sayBye(old);
  saveRoom({ ...ticket, create: false });
  forgetInvite();
}
/** 떠난다는 말은 연결이 끊겨 있어도 반드시 전해지게, 적어 두고 될 때까지 알린다 @param {Ticket} ticket */
function sayBye(ticket) {
  saveLeaving([...loadLeaving().filter((t) => t.code !== ticket.code), ticket]);
  const link = connect({ ...ticket, create: false }, {
    message: (m) => {
      if (m.t !== 'error' && !(m.t === 'sync' && m.left)) return link.send({ t: 'leave' });
      link.close();
      saveLeaving(loadLeaving().filter((t) => t.code !== ticket.code));
    },
    status() {},
  });
}
/** @param {Message} m */
function receive(m) {
  if (!room) return;
  if (m.t === 'error') {
    if (m.why !== 'replaced' && loadRoom()?.code === room.ticket.code) saveRoom(null);
    forgetInvite();
    title();
    return screen.showNotice(TROUBLE[m.why]);
  }
  if (m.t === 'wait') { if (!game) screen.showWait(inviteUrl(room.ticket.code)); return; }
  const duel = game?.duel;
  if (!game || !duel || duel.round !== m.round) {
    playSound('myTurn');
    return open({ state: m.view, solo: null, duel: { round: m.round, n: m.n, pending: null, queue: [], running: false, again: false, sync: m } }, []);
  }
  const changed = duel.sync.peer !== m.peer;
  duel.sync = m;
  if (duel.again && m.view.phase === 'over' && !m.rematch[0]) room.link.send({ t: 'rematch' }); // 끊긴 사이 누른 재대결
  // 끊긴 사이 전해지지 않은 내 행동을 다시 보낸다
  if (duel.pending && !m.reset && m.n === duel.n - 1 && m.view.phase !== 'over') return room.link.send({ t: 'act', round: m.round, n: m.n, action: duel.pending });
  duel.pending = null;
  if (m.n === duel.n + 1 && m.last) {
    const events = replay(game.state, m.last);
    game.state = m.view;
    duel.n = m.n;
    if (duel.running) duel.queue.push(events);
    else void run(events);
  } else if (m.n !== duel.n || (m.view.phase === 'over' && game.state.phase !== 'over')) {
    // 놓친 것이 많거나 상대가 기권했다. 지금 상태로 바로 맞춘다
    duel.queue = [];
    duel.n = m.n;
    game.state = m.view;
    cancel();
    void run([]);
  } else if (m.view.phase === 'over') showDuel();
  else if (changed && !duel.running && !view.selected && !view.confirmPass) idle();
}
/** 친구의 행동을 내 화면에서 다시 두어 연출을 얻는다 @param {State} s @param {Action} a */
function replay(s, a) {
  try {
    const [me, foe] = s.sides;
    const hand = a.type === 'play' && !foe.hand.includes(a.card) ? [...foe.hand, a.card] : foe.hand;
    return applyAction({ ...s, sides: [me, { ...foe, hand }] }, a).events;
  } catch { return []; }
}
function showDuel() {
  const d = game?.duel;
  if (d) screen.markRematch({ mine: d.again, foe: d.sync.rematch[1], left: d.sync.left, peer: d.sync.peer, up: !!room?.up });
}
/** 방을 완전히 떠난다 */
function leaveRoom() {
  const ticket = room?.ticket;
  saveRoom(null);
  forgetInvite();
  title();
  if (ticket) sayBye(ticket);
}
/** @param {'share'|'copy'} how */
async function invite(how) {
  if (!room) return;
  const url = inviteUrl(room.ticket.code);
  try {
    if (how === 'share' && navigator.share) return await navigator.share({ title: '원소의 결투', text: '원소의 결투 한 판 어때?', url });
    await navigator.clipboard.writeText(url);
    screen.flashButton(how, '주소를 복사했습니다');
  } catch (e) {
    /** @type {HTMLInputElement|null} */ (document.querySelector('.link'))?.select();
    if (how === 'share' && e instanceof DOMException && e.name === 'AbortError') return; // 보내기를 취소함
    screen.flashButton(how, '주소를 길게 눌러 복사');
  }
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
  say(shortText(c, s));
}

/** @param {Element} el @returns {{side: SideIndex, slot: number}|null} */
function slotOf(el) {
  const x = /** @type {HTMLElement|null} */ (el.closest('.slot'));
  return x ? { side: /** @type {SideIndex} */ (Number(x.dataset.side)), slot: Number(x.dataset.slot) } : null;
}

/** @param {Element} el */
function tap(el) {
  const button = /** @type {HTMLElement|null} */ (el.closest('[data-do], [data-level], [data-job]'));
  const what = button?.dataset.do;
  if (el.closest('.over.end') && performance.now() < guardUntil) return;
  if (button?.dataset.level || button?.dataset.job) {
    pick = { level: /** @type {Level} */ (button.dataset.level ?? pick.level), job: /** @type {Job} */ (button.dataset.job ?? pick.job) };
    savePick(pick);
    playSound('select');
    return screen.markPick(pick);
  }
  if (what === 'start' && button) {
    if (!button.dataset.sure && document.querySelector('[data-do="resume"]')) return screen.askNewGame(button);
    return start(pick.level, pick.job);
  }
  if (what === 'friend') { const mine = loadRoom(); return enter(mine ? { ...mine, job: pick.job } : { code: newCode(), token: newToken(), job: pick.job, create: true }); }
  if (what === 'join' && button && !button.dataset.sure && loadRoom()) return screen.askAgain(button, '한 번 더 누르면 전에 하던 친구 방을 떠납니다');
  if (what === 'join') { const code = invited(); return code ? enter({ code, token: newToken(), job: pick.job, create: false }) : title(); }
  if (what === 'decline') { forgetInvite(); return title(); }
  if (what === 'share' || what === 'copy') return void invite(what);
  if (what === 'cancel-room' || what === 'leave') return leaveRoom();
  if (what === 'give-up' && button) return button.dataset.sure ? leaveRoom() : screen.askAgain(button, '한 번 더 누르면 기권합니다');
  if (what === 'close-notice') return screen.closeOverlay('notice');
  if (what === 'resume') return resume();
  if (what === 'rules') return screen.showRules();
  if (what === 'close-rules') return screen.closeOverlay('rules');
  if (what === 'sound' || what === 'music') { toggleChannel(what); return screen.refreshChannel(what); }
  if (what === 'menu') return screen.showMenu(!!game?.duel && game.state.phase !== 'over');
  if (what === 'title') { forgetInvite(); return title(); }
  if (what === 'again' && game?.solo) return start(game.solo.level, game.solo.jobs[0]);
  if (what === 'again' && game?.duel) { game.duel.again = true; room?.link.send({ t: 'rematch' }); return showDuel(); }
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
window.addEventListener('hashchange', () => { if (invited()) title(); });
title();
if (SERVER) loadLeaving().forEach(sayBye);
