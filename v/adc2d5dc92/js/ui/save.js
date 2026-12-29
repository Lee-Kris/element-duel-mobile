import { JOBS } from '../engine/cards.js';
import { applyAction, newGame, startTurn } from '../engine/rules.js';
/** @import {Action, Job, State} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */
/** @import {Ticket} from './net.js' */
/** @typedef {{level: Level, job: Job}} Pick 시작 화면에서 고른 난이도와 직업 */
/** @typedef {{version: string, seed: number, level: Level, jobs: [Job, Job], log: Action[], ai: number}} SaveData */

/** 배포본은 v/{버전}/ 폴더에서 실행된다 */
export const VERSION = import.meta.url.match(/\/v\/([^/]+)\//)?.[1] ?? 'dev';
const KEY = 'element-duel';
/** @type {Level[]} */
export const LEVELS = ['easy', 'normal', 'hard'];

/** @param {string} key */
function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
/** @param {string} key @param {string|null} value */
function write(key, value) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* 저장이 막혀도 게임은 된다 */ }
}

/** @param {Omit<SaveData, 'version'>} data */
export const saveGame = (data) => write(KEY, JSON.stringify({ version: VERSION, ...data }));
export const clearGame = () => write(KEY, null);
/** 저장된 행동을 처음부터 다시 두어 상태를 되살린다 @returns {(SaveData & {state: State})|null} */
export function loadGame() {
  const raw = read(KEY);
  if (!raw) return null;
  try {
    /** @type {SaveData} */
    const data = JSON.parse(raw);
    if (data.version !== VERSION || !LEVELS.includes(data.level) || !data.jobs.every((j) => JOBS.includes(j))) throw new Error('다른 버전');
    let state = startTurn(newGame({ seed: data.seed, jobs: data.jobs }), true).state;
    for (const action of data.log) state = applyAction(state, action, true).state;
    if (state.phase !== 'action') throw new Error('끝난 판');
    return { ...data, state };
  } catch { clearGame(); return null; }
}
export const hintSeen = () => read(KEY + '-hint') === '1';
export const markHint = () => write(KEY + '-hint', '1');
/** 지난번에 고른 난이도와 직업 @returns {Pick} */
export function loadPick() {
  const [level, job] = (read(KEY + '-pick') ?? '').split(' ');
  return { level: LEVELS.find((x) => x === level) ?? 'easy', job: JOBS.find((x) => x === job) ?? 'moon' };
}
/** @param {Pick} p */
export const savePick = (p) => write(KEY + '-pick', `${p.level} ${p.job}`);
/** @param {Ticket|null} t */
const isTicket = (t) => !!t && /^[a-z0-9]{12}$/.test(t.code) && /^[0-9a-f]{32}$/.test(t.token) && JOBS.includes(t.job);
/** 친구와 하던 방 @returns {Ticket|null} */
export function loadRoom() {
  try { const t = JSON.parse(read(KEY + '-room') ?? 'null'); return isTicket(t) ? t : null; } catch { return null; }
}
/** 떠난다고 아직 서버에 알리지 못한 방들 @returns {Ticket[]} */
export function loadLeaving() {
  try { return JSON.parse(read(KEY + '-leaving') ?? '[]').filter(isTicket); } catch { return []; }
}
/** @param {Ticket[]} list */
export const saveLeaving = (list) => write(KEY + '-leaving', list.length ? JSON.stringify(list.slice(-5)) : null);
/** @param {Ticket|null} t */
export const saveRoom = (t) => write(KEY + '-room', t && JSON.stringify(t));
/** @typedef {'sound'|'music'} Channel */
/** @param {Channel} c */
export const channelSaved = (c) => read(`${KEY}-${c}`) !== 'off';
/** @param {Channel} c @param {boolean} on */
export const saveChannel = (c, on) => write(`${KEY}-${c}`, on ? 'on' : 'off');
