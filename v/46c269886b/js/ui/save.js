import { applyAction, newGame, startTurn } from '../engine/rules.js';
/** @import {Action, State} from '../engine/types.js' */
/** @import {Level} from '../ai/choose.js' */
/** @typedef {{version: string, seed: number, level: Level, log: Action[], ai: number}} SaveData */

/** 배포본은 v/{버전}/ 폴더에서 실행된다 */
export const VERSION = import.meta.url.match(/\/v\/([^/]+)\//)?.[1] ?? 'dev';
const KEY = 'element-duel';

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
    if (data.version !== VERSION || !['easy', 'normal', 'hard'].includes(data.level)) throw new Error('다른 버전');
    let state = startTurn(newGame({ seed: data.seed }), true).state;
    for (const action of data.log) state = applyAction(state, action, true).state;
    if (state.phase !== 'action') throw new Error('끝난 판');
    return { ...data, state };
  } catch { clearGame(); return null; }
}
export const hintSeen = () => read(KEY + '-hint') === '1';
export const markHint = () => write(KEY + '-hint', '1');
/** @typedef {'sound'|'music'} Channel */
/** @param {Channel} c */
export const channelSaved = (c) => read(`${KEY}-${c}`) !== 'off';
/** @param {Channel} c @param {boolean} on */
export const saveChannel = (c, on) => write(`${KEY}-${c}`, on ? 'on' : 'off');
