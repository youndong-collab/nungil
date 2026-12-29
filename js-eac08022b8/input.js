/* 조작 : 기울이기(자이로), 손가락, 자판. 어느 것이든 steer(-1 왼쪽 ~ 1 오른쪽)와 tuck(몸 숙이기)만 내놓는다 */
import { clamp } from './course.js';

globalThis.matchMedia ??= () => ({ matches: false }); globalThis.addEventListener ??= () => {};   // 화면 없이 시험할 때만 쓰인다
const FULL = [31, 23, 16];              // 끝까지 꺾이는 기울기(도) : 둔하게, 보통, 민감하게
const DEAD = 1.4;                       // 손떨림으로 보고 무시하는 기울기(도)

export const input = {
  mode: 'key', want: 'tilt', steer: 0, tuck: false, sens: 1, tilt: 0, zero: 0, live: false, why: '',
  touch: matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0,
};
let raw = 0, last = 0, keys = new Set(), drag = null, hold = new Set(), kx = 0;

/* 화면의 가로축이 수평에서 얼마나 기울었는가(도). 오른쪽이 내려가면 +.
   중력 방향으로 재므로 세워 들든 눕혀 들든, 세로든 가로든 같은 값이 나온다 */
export function tiltOf(beta, gamma, turn) {
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180, t = turn * Math.PI / 180;
  const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
  return Math.asin(clamp(-(ux * Math.cos(t) - uy * Math.sin(t)), -1, 1)) * 180 / Math.PI;
}
const turned = () => screen.orientation?.angle ?? (window.orientation || 0);
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  raw = tiltOf(e.beta, e.gamma, turned()); last = performance.now(); input.live = true;
}

/* 단추를 누른 순간에 불러야 한다. 아이폰은 이때만 허락을 물을 수 있다 */
export async function startTilt() {
  input.why = '';
  if (input.want !== 'tilt') { input.mode = input.touch ? 'touch' : 'key'; return input.mode; }
  const D = window.DeviceOrientationEvent;
  if (!input.touch) { input.mode = 'key'; return 'key'; }
  if (!window.isSecureContext) input.why = '보안 주소(https)가 아니어서 기울기를 읽을 수 없어요';
  else if (!D) input.why = '이 기기에는 기울기 센서가 없어요';
  else {
    try {
      if (D.requestPermission && await D.requestPermission() !== 'granted') input.why = '기울기 센서를 허락하지 않았어요';
      else {
        window.removeEventListener('deviceorientation', onTilt); window.addEventListener('deviceorientation', onTilt); input.live = false;
        for (let i = 0; i < 12 && !input.live; i++) await new Promise(r => setTimeout(r, 70));
        if (!input.live) input.why = '기울기 센서가 대답하지 않아요';
      }
    } catch { input.why = '기울기 센서를 켜지 못했어요'; }
  }
  input.mode = input.why ? 'touch' : 'tilt';
  return input.mode;
}
/* 편하게 든 자세를 가운데로 삼는다. 너무 비스듬하면 12도까지만 인정한다 */
export function center0() { input.zero = clamp(input.mode === 'tilt' ? raw : 0, -12, 12); }

export function readInput(dt) {
  if (input.mode === 'tilt') {
    if (performance.now() - last > 1500) input.live = false;
    input.tilt += (raw - input.zero - input.tilt) * Math.min(1, dt * 26);
    const a = Math.abs(input.tilt), full = FULL[input.sens];
    input.steer = a < DEAD ? 0 : Math.sign(input.tilt) * clamp((a - DEAD) / (full - DEAD)) ** 1.12;
    input.tuck = hold.size > 0 || keys.has('tuck');
  } else if (input.mode === 'touch') {
    const t = drag ? clamp(drag.d / 62, -1, 1) : 0;
    input.steer += (t - input.steer) * Math.min(1, dt * 16); input.tuck = hold.size > 0;
  } else {
    const t = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    kx += (t - kx) * Math.min(1, dt * (t ? 7 : 11)); input.steer = Math.abs(kx) < .01 ? 0 : kx; input.tuck = keys.has('tuck');
  }
}

const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'tuck', KeyW: 'tuck', Space: 'tuck', ShiftLeft: 'tuck' };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k) return; keys.add(k); if (input.mode === 'touch') input.mode = 'key'; if (e.target === document.body) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(KEY[e.code]));
export function releaseAll() { keys.clear(); hold.clear(); drag = null; }
addEventListener('blur', releaseAll);

/* 기울이기로 할 때는 화면 어디든 누르면 몸을 숙인다. 손가락으로 할 때는 왼쪽을 밀어 방향, 오른쪽을 눌러 몸 숙이기 */
export function bindTouch(el) {
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && input.mode === 'key') return;
    try { el.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ }
    if (input.mode === 'touch' && !drag && e.clientX < innerWidth * .62) drag = { id: e.pointerId, x: e.clientX, d: 0 };
    else hold.add(e.pointerId);
  });
  el.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) { drag.d = e.clientX - drag.x; if (Math.abs(drag.d) > 74) drag.x = e.clientX - Math.sign(drag.d) * 74; } });
  const up = e => { if (drag?.id === e.pointerId) drag = null; hold.delete(e.pointerId); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
