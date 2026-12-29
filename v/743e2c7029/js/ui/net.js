import { RULES } from '../engine/cards.js';
/** @import {Action, Job, State} from '../engine/types.js' */
/** @typedef {{code: string, token: string, job: Job, create: boolean}} Ticket 방 번호와 내 자리를 증명하는 표 */
/** @typedef {{t: 'sync', round: number, n: number, last: Action|null, view: State, rematch: [boolean, boolean], left: boolean, peer: boolean, reset?: boolean}} Sync */
/** @typedef {'gone'|'full'|'bad'|'update'|'replaced'} Trouble */
/** @typedef {Sync | {t: 'wait'} | {t: 'error', why: Trouble}} Message */
/** @typedef {{send: (msg: object) => void, close: () => void}} Link */

/** 친구 대전 서버 주소. 비어 있으면 친구 대전 단추가 보이지 않는다 */
const PUBLIC = 'wss://element-duel.element-duel-mobile.workers.dev';
/** PC에서 시험할 때는 같은 PC의 서버를 쓴다 */
export const SERVER = location.hostname === '127.0.0.1' ? 'ws://127.0.0.1:8787' : PUBLIC;

/** @param {number} n */
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const newCode = () => hex(6);
export const newToken = () => hex(16);
/** @param {string} code */
export const inviteUrl = (code) => `${location.origin}${location.pathname}#r=${code}`;
/** 주소에 담긴 초대 */
export const invited = () => location.hash.match(/^#r=([a-z0-9]{12})$/)?.[1] ?? null;

/**
 * 끊기면 스스로 다시 잇는다. 휴대폰은 다른 앱에 다녀오면 연결이 죽어 있을 때가 많아 돌아올 때마다 확인한다.
 * @param {Ticket} ticket @param {{message: (m: Message) => void, status: (up: boolean) => void}} on @returns {Link}
 */
export function connect(ticket, on) {
  /** @type {WebSocket|null} */
  let ws = null;
  let tries = 0;
  let closed = false;
  let retry = 0;
  let doubt = 0;
  let { create } = ticket;

  function dial() {
    clearTimeout(retry);
    clearTimeout(doubt);
    const mine = new WebSocket(`${SERVER}/r/${ticket.code}`);
    ws = mine;
    doubt = window.setTimeout(lost, 10000);
    mine.onopen = () => mine.send(JSON.stringify({ t: 'hello', rules: RULES, token: ticket.token, job: ticket.job, create }));
    mine.onmessage = (e) => {
      if (mine !== ws) return;
      clearTimeout(doubt);
      doubt = 0;
      if (e.data === 'pong') return;
      /** @type {Message} */
      const msg = JSON.parse(e.data);
      if (msg.t === 'error') stop();
      else { tries = 0; create = false; on.status(true); }
      on.message(msg);
    };
    mine.onclose = (e) => {
      if (mine !== ws) return;
      if (e.code === 4001) { stop(); on.message({ t: 'error', why: 'replaced' }); } else lost();
    };
  }
  function lost() {
    const old = ws;
    ws = null;
    old?.close();
    clearTimeout(doubt);
    if (closed) return;
    on.status(false);
    clearTimeout(retry);
    retry = window.setTimeout(dial, Math.min(8000, 500 * 2 ** tries++));
  }
  /** @param {number} ms 이 안에 답이 없으면 끊긴 것으로 본다 */
  function probe(ms) {
    if (ws?.readyState !== WebSocket.OPEN) return;
    ws.send('ping');
    clearTimeout(doubt);
    doubt = window.setTimeout(lost, ms);
  }
  const beat = window.setInterval(() => probe(10000), 25000);
  const back = () => { if (document.hidden || closed) return; if (ws) probe(3000); else dial(); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('online', back);
  function stop() {
    closed = true;
    const old = ws;
    ws = null;
    old?.close();
    clearInterval(beat);
    clearTimeout(retry);
    clearTimeout(doubt);
    document.removeEventListener('visibilitychange', back);
    window.removeEventListener('online', back);
  }
  dial();
  return {
    send: (msg) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); },
    close: stop,
  };
}
