/**
 * 짧게 누르기와 길게 누르기를 나눈다. 길게 누른 뒤 손을 떼도 짧게 누르기로 이어지지 않는다.
 * @param {{tap: (el: Element) => void, hold: (el: Element) => boolean, any: () => void}} on
 */
export function listen(on) {
  const HOLD = 400;
  const MOVE = 10;
  /** @type {{x: number, y: number, timer: number}|null} */
  let press = null;
  let held = false;
  const cancel = () => { if (press) clearTimeout(press.timer); press = null; };
  document.addEventListener('pointerdown', (e) => {
    cancel();
    held = false;
    if (!e.isPrimary || e.button !== 0) return;
    const el = /** @type {Element} */ (e.target);
    press = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { held = on.hold(el); press = null; }, HOLD) };
  });
  document.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE) cancel(); });
  document.addEventListener('pointerup', cancel);
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('contextmenu', (e) => { if (!/** @type {Element} */ (e.target).closest('.link')) e.preventDefault(); });
  document.addEventListener('click', (e) => {
    if (held) { held = false; e.preventDefault(); return; }
    on.any();
    on.tap(/** @type {Element} */ (e.target));
  });
}
