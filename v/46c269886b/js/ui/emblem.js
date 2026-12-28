import { cardOf } from '../engine/cards.js';
/** @import {Element} from '../engine/types.js' */

/** @type {Record<Element, {dark: string, main: string, glyph: string}>} */
export const LOOK = {
  fire: { dark: '#3a130c', main: '#ff9a62', glyph: 'M50 20c4 14 20 20 20 38a20 20 0 0 1-40 0c0-9 5-14 9-20 2 6 5 8 8 8 0-10-2-17 3-26z' },
  water: { dark: '#0b2740', main: '#6fc8f0', glyph: 'M50 20c10 16 20 26 20 38a20 20 0 0 1-40 0c0-12 10-22 20-38z' },
  wind: { dark: '#0d332f', main: '#8ee8cf', glyph: 'M22 42h38a9 9 0 1 0-9-9h6a3 3 0 1 1 3 3H22zm0 10h50a9 9 0 1 1-9 9h6a3 3 0 1 0 3-3H22zm0 10h28a8 8 0 1 1-8 8h6a2 2 0 1 0 2-2H22z' },
  earth: { dark: '#26300f', main: '#c3d66b', glyph: 'M18 72 42 30l11 18 7-10 22 34z' },
  moon: { dark: '#231a45', main: '#c9b6ff', glyph: 'M58 22a29 29 0 1 0 20 42A25 25 0 0 1 58 22z' },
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
