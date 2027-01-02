import { cardOf } from '../engine/cards.js';
/** @import {Element} from '../engine/types.js' */

/** @type {Record<Element, {dark: string, main: string, glyph: string}>} */
export const LOOK = {
  fire: { dark: '#3a130c', main: '#ff9a62', glyph: 'M50 20c4 14 20 20 20 38a20 20 0 0 1-40 0c0-9 5-14 9-20 2 6 5 8 8 8 0-10-2-17 3-26z' },
  water: { dark: '#0b2740', main: '#6fc8f0', glyph: 'M50 20c10 16 20 26 20 38a20 20 0 0 1-40 0c0-12 10-22 20-38z' },
  wind: { dark: '#0d332f', main: '#8ee8cf', glyph: 'M22 42h38a9 9 0 1 0-9-9h6a3 3 0 1 1 3 3H22zm0 10h50a9 9 0 1 1-9 9h6a3 3 0 1 0 3-3H22zm0 10h28a8 8 0 1 1-8 8h6a2 2 0 1 0 2-2H22z' },
  earth: { dark: '#26300f', main: '#c3d66b', glyph: 'M18 72 42 30l11 18 7-10 22 34z' },
  moon: { dark: '#231a45', main: '#c9b6ff', glyph: 'M58 22a29 29 0 1 0 20 42A25 25 0 0 1 58 22z' },
  flower: { dark: '#3a1229', main: '#ff9ecb', glyph: 'M50 42a13 13 0 1 1 11 6 13 13 0 1 1-4 14 13 13 0 1 1-14 0 13 13 0 1 1-4-14 13 13 0 1 1 11-6z' },
  song: { dark: '#33260a', main: '#ffd76a', glyph: 'M42 24l32-7v43a11 9 0 1 1-6-8V33l-20 4v31a11 9 0 1 1-6-8z' },
  star: { dark: '#101c46', main: '#9db8ff', glyph: 'M50 18l9 22 24 2-18 16 6 24-21-13-21 13 6-24-18-16 24-2z' },
  frost: { dark: '#16323f', main: '#dcf4ff', glyph: 'M51.3 47.7L80.7 64.7L78.1 69.3L48.7 52.3zM67.8 58.6L70.0 71.4L65.7 72.2L63.4 59.4zM64.8 56.9L77.1 52.5L78.6 56.6L66.3 61.1zM52.6 50.0L52.6 84.0L47.4 84.0L47.4 50.0zM51.4 69.7L41.5 78.0L38.6 74.7L48.6 66.3zM51.4 66.3L61.4 74.7L58.5 78.0L48.6 69.7zM51.3 52.3L21.9 69.3L19.3 64.7L48.7 47.7zM33.7 61.1L21.4 56.6L22.9 52.5L35.2 56.9zM36.6 59.4L34.3 72.2L30.0 71.4L32.2 58.6zM48.7 52.3L19.3 35.3L21.9 30.7L51.3 47.7zM32.2 41.4L30.0 28.6L34.3 27.8L36.6 40.6zM35.2 43.1L22.9 47.5L21.4 43.4L33.7 38.9zM47.4 50.0L47.4 16.0L52.6 16.0L52.6 50.0zM48.6 30.3L58.5 22.0L61.4 25.3L51.4 33.7zM48.6 33.7L38.6 25.3L41.5 22.0L51.4 30.3zM48.7 47.7L78.1 30.7L80.7 35.3L51.3 52.3zM66.3 38.9L78.6 43.4L77.1 47.5L64.8 43.1zM63.4 40.6L65.7 27.8L70.0 28.6L67.8 41.4z' },
  shadow: { dark: '#26102f', main: '#d98bff', glyph: 'M50 18c-16 0-24 12-24 28v36l8-7 8 7 8-7 8 7 8-7 8 7V46c0-16-8-28-24-28zM37 46a4.500 6 0 1 1 9 0a4.500 6 0 1 1-9 0zM54 46a4.500 6 0 1 1 9 0a4.500 6 0 1 1-9 0z' },
  gear: { dark: '#2f2413', main: '#dcb07a', glyph: 'M73.3 44.2L82.6 44.8L82.6 55.2L73.3 55.8L70.6 62.4L76.7 69.4L69.4 76.7L62.4 70.6L55.8 73.3L55.2 82.6L44.8 82.6L44.2 73.3L37.6 70.6L30.6 76.7L23.3 69.4L29.4 62.4L26.7 55.8L17.4 55.2L17.4 44.8L26.7 44.2L29.4 37.6L23.3 30.6L30.6 23.3L37.6 29.4L44.2 26.7L44.8 17.4L55.2 17.4L55.8 26.7L62.4 29.4L69.4 23.3L76.7 30.6L70.6 37.6zM50 39a11 11 0 1 0 0 22a11 11 0 1 0 0-22z' },
  blood: { dark: '#3a0d16', main: '#ff7186', glyph: 'M50 12l6 9v37h13v7H55v13h4v7H41v-7h4V65H31v-7h13V21z' },
};

/** @param {Element} e */
export const elementIcon = (e) => `<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><path fill="${LOOK[e].main}" d="${LOOK[e].glyph}"/></svg>`;

/** 그림이 없을 때 쓰는 문양. 속성 색과 글리프, 종류별 틀, 비용만큼의 별로 카드마다 다르다. @param {string} id */
export function emblem(id) {
  const c = cardOf(id);
  const { dark, main, glyph } = LOOK[c.element];
  const frame = c.kind === 'creature'
    ? `<circle cx="50" cy="50" r="38" fill="none" stroke="${main}" stroke-width="1.5" opacity=".6"/>`
    : `<path d="M50 8 92 50 50 92 8 50z" fill="none" stroke="${main}" stroke-width="1.5" opacity=".6"/>`;
  let stars = '';
  for (let i = 0; i < c.cost; i++) {
    const a = (Math.PI * 2 * i) / c.cost - Math.PI / 2;
    stars += `<circle cx="${(50 + 38 * Math.cos(a)).toFixed(1)}" cy="${(50 + 38 * Math.sin(a)).toFixed(1)}" r="3.4" fill="${main}"/>`;
  }
  return `<svg class="emblem" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${dark}"/>${frame}${stars}<g transform="translate(50 50) scale(.62) rotate(${c.cost * 9 - 40}) translate(-50 -50)"><path d="${glyph}" fill="${main}"/></g></svg>`;
}
