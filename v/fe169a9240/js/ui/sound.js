import { cardOf } from '../engine/cards.js';
import { startMusic } from './music.js';
import { channelSaved, saveChannel } from './save.js';
/** @import {GameEvent, SideIndex} from '../engine/types.js' */
/** @import {Channel} from './save.js' */

/**
 * 효과음은 음원 파일 없이 기기에서 바로 만든다.
 * 음 하나: f 시작 높이, to 끝 높이, at 시작 시각, d 길이, v 크기. noise는 바람 같은 소리로 f/to가 거르는 높이다.
 * @typedef {{f: number, to?: number, at?: number, d: number, v: number, type?: OscillatorType, noise?: BiquadFilterType}} Note
 */
/** @param {number[]} fs @param {number} gap @param {number} d @param {number} v @param {OscillatorType} [type] @returns {Note[]} */
const run = (fs, gap, d, v, type = 'sine') => fs.map((f, i) => ({ f, at: i * gap, d, v, type }));

/** @type {Record<string, Note[]>} */
export const SOUNDS = {
  select: [{ f: 620, to: 840, d: 0.07, v: 0.16 }],
  deny: [{ f: 230, to: 170, d: 0.13, v: 0.22, type: 'triangle' }],
  myTurn: run([587, 880], 0.1, 0.32, 0.13),
  fire: [{ f: 350, to: 2200, d: 0.42, v: 0.4, noise: 'lowpass' }, { f: 95, to: 210, d: 0.3, v: 0.2, type: 'sawtooth' }],
  water: [{ f: 420, to: 860, d: 0.13, v: 0.22 }, { f: 560, to: 1150, at: 0.1, d: 0.14, v: 0.2 }, { f: 500, to: 980, at: 0.21, d: 0.18, v: 0.17 }],
  wind: [{ f: 500, to: 2600, d: 0.45, v: 0.55, noise: 'bandpass' }],
  earth: [{ f: 125, to: 52, d: 0.38, v: 0.5 }, { f: 260, to: 120, d: 0.25, v: 0.5, noise: 'lowpass' }],
  moon: run([523, 784, 1175], 0.08, 0.55, 0.13),
  flower: [...run([659, 988, 1319], 0.06, 0.4, 0.11), { f: 900, to: 2400, d: 0.35, v: 0.2, noise: 'bandpass' }],
  song: run([440, 554, 659, 880], 0.07, 0.42, 0.14, 'triangle'),
  star: [{ f: 1760, to: 700, d: 0.4, v: 0.1 }, ...run([1047, 1397, 2093], 0.1, 0.5, 0.09)],
  frost: [...run([1568, 2093, 2637], 0.05, 0.5, 0.08), { f: 3800, to: 1500, d: 0.4, v: 0.22, noise: 'bandpass' }],
  shadow: [{ f: 220, to: 98, d: 0.6, v: 0.28, type: 'triangle' }, { f: 700, to: 200, d: 0.5, v: 0.35, noise: 'lowpass' }],
  gear: [...run([740, 740, 988], 0.09, 0.07, 0.1, 'square'), { f: 180, to: 130, at: 0.18, d: 0.2, v: 0.2, type: 'triangle' }],
  blood: [{ f: 74, to: 62, d: 0.18, v: 0.5 }, { f: 74, to: 58, at: 0.22, d: 0.28, v: 0.45 }, { f: 300, to: 420, d: 0.45, v: 0.1, type: 'triangle' }],
  summon: [{ f: 170, to: 85, d: 0.16, v: 0.3 }],
  attack: [{ f: 2000, to: 600, d: 0.12, v: 0.4, noise: 'bandpass' }],
  damage: [{ f: 180, to: 60, d: 0.17, v: 0.45 }, { f: 1100, to: 300, d: 0.09, v: 0.3, noise: 'lowpass' }],
  blocked: [{ f: 1250, to: 1100, d: 0.1, v: 0.14, type: 'triangle' }],
  heal: run([523, 659, 784], 0.07, 0.26, 0.14),
  buff: run([392, 587, 784], 0.06, 0.2, 0.16, 'triangle'),
  stun: [{ f: 340, to: 250, d: 0.12, v: 0.1, type: 'square' }, { f: 290, to: 190, at: 0.13, d: 0.16, v: 0.1, type: 'square' }],
  mana: run([988, 1319], 0.06, 0.16, 0.1),
  death: [{ f: 330, to: 75, d: 0.36, v: 0.26, type: 'triangle' }],
  chill: run([2093, 1760], 0.05, 0.18, 0.08),
  parts: run([880, 660], 0.06, 0.06, 0.09, 'square'),
  lastWords: [{ f: 494, to: 247, d: 0.4, v: 0.16 }],
  fatigue: [{ f: 100, to: 55, d: 0.5, v: 0.45 }],
  win: run([523, 659, 784, 1047, 1319], 0.13, 0.5, 0.17, 'triangle'),
  lose: run([392, 330, 262, 196], 0.19, 0.5, 0.19, 'triangle'),
  draw: run([392, 440, 392], 0.18, 0.4, 0.16, 'triangle'),
};

/** 소리 하나를 예약한다 @param {BaseAudioContext} ctx @param {AudioNode} out @param {string} name @param {number} when */
export function schedule(ctx, out, name, when) {
  for (const n of SOUNDS[name]) {
    const t = when + (n.at ?? 0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(n.v, t + Math.min(0.012, n.d / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    gain.connect(out);
    if (n.noise) {
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * n.d), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = n.noise;
      filter.frequency.setValueAtTime(n.f, t);
      filter.frequency.exponentialRampToValueAtTime(n.to ?? n.f, t + n.d);
      source.connect(filter).connect(gain);
      source.start(t);
    } else {
      const osc = ctx.createOscillator();
      osc.type = n.type ?? 'sine';
      osc.frequency.setValueAtTime(n.f, t);
      osc.frequency.exponentialRampToValueAtTime(n.to ?? n.f, t + n.d);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + n.d + 0.02);
    }
  }
}

/** @type {AudioContext|null} */
let ctx = null;
/** @type {GainNode|null} */
let master = null;
/** @type {(() => void)|null} */
let stopMusic = null;
/** 효과음과 배경음악을 따로 켜고 끈다 */
const on = { sound: channelSaved('sound'), music: channelSaved('music') };
/** @type {Map<string, number>} */
const last = new Map();

/** @param {Channel} c */
export const channelOn = (c) => on[c];
/** @param {Channel} c */
export function toggleChannel(c) {
  on[c] = !on[c];
  saveChannel(c, on[c]);
  if (c === 'music' && !on.music) { stopMusic?.(); stopMusic = null; }
  wakeSound();
  if (c === 'sound') playSound('select');
}
/** 휴대폰은 화면을 누른 순간에만 소리를 켤 수 있다. 누를 때마다 부른다. */
export function wakeSound() {
  if (!on.sound && !on.music) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.7;
      const limit = ctx.createDynamicsCompressor(); // 여러 소리가 겹쳐도 찢어지지 않게
      master.connect(limit).connect(ctx.destination);
    }
    if (ctx.state !== 'running') void ctx.resume().then(playMusic).catch(() => {});
    else playMusic();
  } catch { ctx = null; /* 소리를 못 내는 브라우저에서도 게임은 된다 */ }
}
function playMusic() { if (on.music && !stopMusic && ctx && master) stopMusic = startMusic(ctx, master); }
// 다른 앱으로 가면 멈추고, 돌아오면 이어서 낸다
document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx?.suspend() : ctx?.resume())?.catch(() => {}); });

/** @param {string} name */
export function playSound(name) {
  if (!on.sound || !ctx || !master || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (now - (last.get(name) ?? -1) < 0.05) return; // 빨리 넘길 때 같은 소리가 뭉치지 않게
  last.set(name, now);
  schedule(ctx, master, name, now + 0.01);
}

/** 게임 사건에 맞는 소리. 결과 소리는 결과 화면이 낸다. @param {GameEvent} e @param {SideIndex} me */
export function eventSound(e, me) {
  switch (e.type) {
    case 'turnStart': if (e.side === me) playSound('myTurn'); break;
    case 'cardPlayed': playSound(cardOf(e.card ?? '').element); break;
    case 'damage': playSound(e.amount ? 'damage' : 'blocked'); break;
    case 'heal': if (e.amount) playSound('heal'); break;
    case 'mana': if (e.source === 'effect') playSound('mana'); break;
    case 'summon': case 'attack': case 'buff': case 'stun': case 'death': case 'chill': case 'parts': case 'lastWords': case 'fatigue': playSound(e.type); break;
  }
}
