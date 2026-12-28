/**
 * 배경음악. 이 게임을 위해 만든 8마디 곡을 기기에서 바로 연주한다(음원 파일 없음).
 * 첫 바퀴는 반주만, 다음 바퀴는 선율까지 나온다. 음 높이는 미디 번호(69 = 440Hz)다.
 */
const BEAT = 60 / 72;
export const BAR = BEAT * 4;
/** @type {{bass: number, chord: number[], tune: [beat: number, note: number, beats: number][]}[]} */
const SONG = [
  { bass: 38, chord: [57, 60, 62, 65], tune: [[0, 81, 2], [2, 77, 1], [3, 76, 1]] },
  { bass: 34, chord: [58, 62, 65, 69], tune: [[0, 74, 3]] },
  { bass: 41, chord: [57, 60, 64, 67], tune: [[0, 76, 1.5], [1.5, 79, 1.5], [3, 76, 1]] },
  { bass: 36, chord: [55, 60, 62, 64], tune: [[0, 72, 3]] },
  { bass: 43, chord: [58, 62, 65, 67], tune: [[0, 74, 1], [1, 77, 1], [2, 82, 2]] },
  { bass: 38, chord: [57, 60, 62, 65], tune: [[0, 81, 3]] },
  { bass: 34, chord: [58, 62, 65, 69], tune: [[0, 77, 1], [1, 74, 1], [2, 77, 2]] },
  { bass: 33, chord: [57, 62, 64, 67], tune: [[0, 76, 2], [2, 74, 2]] },
];
export const BARS = SONG.length * 2;
const HARP = [0, 2, 1, 3, 2, 3, 1, 2];

/** @param {BaseAudioContext} ctx @param {AudioNode} out @param {number} note @param {number} t @param {number} d @param {number} v @param {number} rise @param {OscillatorType} type */
function voice(ctx, out, note, t, d, v, rise, type) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(v, t + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + d + 0.02);
}

/** 연주 소리가 모이는 곳. 부드럽게 거르고 메아리를 더한다. @param {BaseAudioContext} ctx @param {AudioNode} out */
export function musicBus(ctx, out) {
  const bus = ctx.createGain();
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 2600;
  const echo = ctx.createDelay(2);
  echo.delayTime.value = BEAT * 0.75;
  const again = ctx.createGain();
  again.gain.value = 0.34;
  bus.connect(soft).connect(out);
  soft.connect(echo).connect(again).connect(echo);
  again.connect(out);
  return bus;
}

/** 한 마디를 예약한다 @param {BaseAudioContext} ctx @param {AudioNode} out @param {number} index @param {number} when */
export function scheduleBar(ctx, out, index, when) {
  const bar = SONG[index % SONG.length];
  const withTune = index % BARS >= SONG.length;
  voice(ctx, out, bar.bass, when, BAR, 0.2, 0.05, 'sine');
  voice(ctx, out, bar.bass + 12, when, BAR * 0.9, 0.07, 0.05, 'triangle');
  for (const note of bar.chord) voice(ctx, out, note, when, BAR * 1.25, 0.045, BEAT * 1.2, 'triangle');
  HARP.forEach((k, i) => {
    if (i % 4 !== 0 && Math.random() < 0.3) return; // 매번 조금씩 다르게
    voice(ctx, out, bar.chord[k] + 12, when + i * BEAT / 2, 1.3, 0.055 + Math.random() * 0.02, 0.008, 'triangle');
  });
  if (withTune) for (const [beat, note, beats] of bar.tune) voice(ctx, out, note, when + beat * BEAT, beats * BEAT + 0.9, 0.1, 0.03, 'sine');
}

/** 다음 마디를 조금 앞서 예약해 끊기지 않게 이어 간다 @param {AudioContext} ctx @param {AudioNode} out */
export function startMusic(ctx, out) {
  const bus = musicBus(ctx, out);
  const from = ctx.currentTime;
  bus.gain.setValueAtTime(0.0001, from);
  bus.gain.linearRampToValueAtTime(1, from + 1.5);
  let index = 0;
  let next = from + 0.1;
  const tick = () => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1; // 휴대폰이 잠시 멈췄다 돌아온 경우
    while (next < ctx.currentTime + 1.5) { scheduleBar(ctx, bus, index++, next); next += BAR; }
  };
  tick();
  const timer = setInterval(tick, 400);
  return () => {
    clearInterval(timer);
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => bus.disconnect(), 1200);
  };
}
