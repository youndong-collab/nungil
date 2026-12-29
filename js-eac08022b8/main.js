/* 눈길 배달 본체 : 화면과 카메라, 한 걸음의 순서, 배달과 눈사태, 계기와 창 */
import * as THREE from 'three';
import { LEN, HOUSES, SWEETS, AVA, BARS, center, half, land, ground, lane, clamp, lerp, rng, stage, setStage, freshRun, windAt } from './course.js';
import { STAGES } from './stages.js';
import { Sled } from './sled.js';
import { buildWorld } from './world.js';
import { buildRide, CLOTH } from './ride.js';
import { buildFx } from './fx.js';
import { input, startTilt, center0, readInput, bindTouch, releaseAll } from './input.js';
import { SND } from './audio.js';

const $ = i => document.getElementById(i), TEST = false, SHOWFPS = false;
const save = (k, v) => { try { localStorage.setItem('snow-' + k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } }, load = (k, d) => { try { return JSON.parse(localStorage.getItem('snow-' + k)) ?? d; } catch { return d; } };
const PACK = 6, MISS = 5, MEDALS = [['금', 'gold'], ['은', 'silver'], ['동', 'bronze']];
const medalOf = (st, t) => t == null ? -1 : st.medal.findIndex(m => t <= m);                       // 0 금, 1 은, 2 동, -1 없음

/* ── 화면 ── */
const cv = $('cv'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .14, 1000), back = new THREE.PerspectiveCamera(44, 3, .5, 1000);
const W = buildWorld(scene), ride = buildRide(scene), fx = buildFx(scene, W), g = new Sled();
let dpr = Math.min(devicePixelRatio || 1, input.touch ? 1.75 : 2), VW = 1, VH = 1, tall = false;
function fit() { VW = innerWidth; VH = innerHeight; tall = VH > VW; renderer.setPixelRatio(dpr); renderer.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); document.body.classList.toggle('tall', tall); }
addEventListener('resize', fit); fit();

/* ── 상태 ── */
let state = 'title', G = null, clock = 0, acc = 0, before = 0, shake = 0, punch = 0, stop = 0, bests = load('bests', {}), pickN = Math.max(0, STAGES.findIndex(q => q.id === load('stage', 'ridge'))), fps = { n: 0, t: 0, v: 60, low: 0 };
const R = rng(9), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3(), V = { th: 0, y: 0, p: 0, duck: 0, dip: 0, dv: 0, roll: 0, fall: 0, side: 1, white: 0 }; let still = matchMedia('(prefers-reduced-motion:reduce)').matches;
{ const old = load('best', null); if (typeof old === 'number' && bests.ridge == null) { bests.ridge = old; save('bests', bests); } } // 길이 하나뿐일 때의 기록
input.sens = load('sens', 1); input.want = load('want', 'tilt');

/* 길 바꾸기 : 숫자를 펼치고 풍경을 새로 놓는다 */
function open(i) { pickN = (i + STAGES.length) % STAGES.length; setStage(STAGES[pickN]); W.load(); fx.mood(stage.look.air); SND.stage(stage.id); save('stage', stage.id); }
function fresh() {
  freshRun(); W.fresh(); g.reset(0); G = { t: 0, load: PACK, done: [], missed: [], crash: 0, top: 0, near: 0, sweets: new Set(), ava: { on: false, show: false, s: 0, fade: 0, v: 0 }, count: 3.2, end: 0, lastN: 9, under: 0, hint: 0 };
  ride.clear(); fx.clear(); fx.track(g, true); shake = punch = stop = 0; Object.assign(V, { th: 0, y: g.y, duck: 0, dip: 0, dv: 0, roll: 0, fall: 0, white: 0 }); acc = 0;
  W.gates.forEach(x => { x.m.visible = x.pad.material.visible = true; }); W.sweets.forEach(x => x.children.forEach(c => c.visible = true)); W.homes.forEach(h => h.lit.material.color.set('#fff')); $('veil').style.opacity = 0; packs();
}

/* ── 계기 ── */
const svg = (c, k = '') => `<svg viewBox="0 0 24 24" class="${k}"><path d="M4 11q0-3 3-3h10q3 0 3 3v6q0 4-4 4H8q-4 0-4-4z" fill="${c}"/><path d="M12 9Q5 9 5 4q5 0 7 5 2-5 7-5 0 5-7 5z" fill="${c}" stroke="#0003" stroke-width=".8"/><circle cx="12" cy="9" r="1.8" fill="#fff9"/></svg>`;
function packs() { $('packs').innerHTML = CLOTH.map((c, i) => svg(c, i < G.load ? '' : 'gone')).join(''); $('homes').innerHTML = HOUSES.map(h => `<i class="${G.done.includes(h.i) ? 'ok' : G.missed.includes(h.i) ? 'no' : ''}"></i>`).join(''); }
const clockText = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
let toastT = 0; function toast(t, k = '') { const e = $('toast'); e.textContent = t; e.className = 'on ' + k; toastT = 1.5; }
let hudT = 0;
function hud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = .06;
  $('time').textContent = clockText(G.t); $('kmh').textContent = Math.round(g.v * 3.6); $('bar').style.transform = `scaleX(${clamp(g.s / LEN)})`; $('speed').classList.toggle('hot', g.boost > 0);
  const h = HOUSES.find(h => h.s > g.s && !G.done.includes(h.i)), n = $('next');
  if (h && h.s - g.s < 260 && G.load) { const d = h.gx - lane(g.x, g.s).c - (center(h.s) - center(g.s)); n.innerHTML = `<b>${h.side < 0 ? '◀' : ''} ${h.name} ${h.side > 0 ? '▶' : ''}</b><span>${Math.round(h.s - g.s)}m</span>`; n.className = 'on' + (h.s - g.s < 90 ? ' soon' : ''); } else n.className = '';
  $('tiltbar').style.setProperty('--v', input.steer.toFixed(3)); $('btn').classList.toggle('on', input.tuck);
  /* 가로로 걸린 것이 다가오면 알려 준다. 옆바람은 불기 조금 전부터 */
  const v = Math.max(14, g.v), bar = BARS.some(b => b.s > g.s && b.s - g.s < v * 1.15 && Math.abs(g.x + Math.tan(g.th) * (b.s - g.s) - b.x) < b.w / 2 + .6); $('duck').className = bar ? g.tuck > .6 ? 'on ok' : 'on' : '';
  const wd = Math.abs(g.wind) > .8 ? g.wind : windAt(g.s, g.time + .55); $('wind').className = Math.abs(wd) > .6 ? 'on ' + (wd > 0 ? 'r' : 'l') : ''; $('wind').style.setProperty('--w', clamp(Math.abs(g.wind) / 12).toFixed(2));
  const a = G.ava, gap = g.s - a.s; $('ava').className = a.on ? 'on' + (gap < 34 ? ' hot' : '') : ''; if (a.on) $('avam').textContent = `눈사태 ${Math.max(0, Math.round(gap))}m`;
}

/* ── 놀이의 규칙 ── */
function rules(dt) {
  const s0 = G.ps ?? 0; G.ps = g.s; G.top = Math.max(G.top, g.v);
  for (const h of HOUSES) {
    if (G.done.includes(h.i) || g.s < h.s - 13 || s0 >= h.s) continue;
    /* 문 앞에서 이미 바르게 들어서고 있으면 그때 던진다. 짐이 날아가는 것이 눈앞에 보인다 */
    const left = Math.max(0, h.s - g.s), at = g.x + g.vx / Math.max(6, g.vs) * left, sure = g.s < h.s; if (sure && !(g.fall <= 0 && G.load > 0 && Math.abs(at - h.gx) < h.gw - .5 && Math.abs(g.x - h.gx) < h.gw + 1)) continue;
    const x = W.gates[h.i]; x.m.visible = x.pad.material.visible = false;
    if (sure || Math.abs(g.x - h.gx) < h.gw && g.fall <= 0 && G.load > 0) {
      W.homes[h.i].g.localToWorld(tmp2.set(0, 1, 3.6)); hand(h.side, tmp); tmp3.copy(tmp).add(tmp1.set(g.vx * .74 + Math.cos(g.th) * h.side * .9, 2.1, -g.vs * .74 + Math.sin(g.th) * h.side * .9)); ride.toss(tmp, tmp3, tmp2, G.load - 1, { size: 1.05, spin: 6, dur: 1.05 }); G.load--; G.done.push(h.i); SND.give(G.done.length - 1); toast(`${h.name} 배달 완료!`, 'good'); G.flash = { h: h.i, t: 0 }; shake = Math.max(shake, .15); navigator.vibrate?.(35);
    } else { G.missed.push(h.i); SND.miss(); toast(G.load ? `${h.name}을 지나쳤어요 +${MISS}초` : '전할 짐이 없어요', 'bad'); }
    packs();
  }
  if (G.flash) { G.flash.t += dt; const k = G.flash.t, m = W.homes[G.flash.h].lit.material.color; m.setScalar(1 + Math.max(0, 1.1 - k) * 1.2 * (.5 + .5 * Math.cos(k * 18))); if (k > 1.2) { m.setScalar(1.15); G.flash = null; } }
  for (const p of SWEETS) if (!G.sweets.has(p.i) && Math.abs(p.s - g.s) < 1.7 && Math.abs(p.x - g.x) < 1.75 && g.y - land(p.x, p.s) < 2.4 && g.fall <= 0) { G.sweets.add(p.i); W.sweets[p.i].children.forEach(c => c.visible = false); g.boost = 1.4; punch = 11; SND.sweet(); toast('군고구마! 후끈후끈', 'hot'); V.dv += .9; fx.burst(g, 16, 3, 4); }
  for (const [e, a] of g.ev) {
    if (e === 'crash') { G.crash++; G.hopT = -9; shake = 1; stop = .08; V.side = g.x < a.x ? -1 : 1; V.white = .85; SND.crash(); fx.burst(g, 60, 7, 8, 1.5); navigator.vibrate?.([70, 30, 90]); drop(); if (G.ava.on) G.ava.v = 15; }
    if (e === 'land') { const k = clamp(a.t / 1.4); shake = Math.max(shake, .18 + k * .42); SND.land(k); fx.burst(g, 10 + k * 34 | 0, 2 + k * 4, 3 + k * 5, 1 + k * .4); V.dv -= 1.6 + k * 3.4; G.hop = stage.steps && a.t > .22 && G.t - (G.hopT ?? -9) < 3.2 ? (G.hop ?? 1) + 1 : 1; G.hopT = G.t; if (G.hop > 1) { toast(`${G.hop}단 뛰기!`, G.hop > 3 ? 'good' : ''); if (G.hop === 5) { g.boost = Math.max(g.boost, 1); punch = 8; SND.sweet(); } } else if (a.t > .75) toast(`붕— ${a.t.toFixed(1)}초`, ''); navigator.vibrate?.(20); }
    if (e === 'bump') { shake = Math.max(shake, .5); V.dv -= 1; SND.bump(); fx.burst(g, 14, 3, 4); }
    if (e === 'close') { if (a.p.type === 'fir') { fx.burst(g, 16, 2, 3, .8); shake = Math.max(shake, .3); } G.near++; SND.close(); if (toastT < .7) toast('아슬아슬!', 'near'); punch = Math.max(punch, 3); }
    if (e === 'bar') { const cloth = a.type === 'laundry'; shake = Math.max(shake, .75); V.white = cloth ? .55 : .95; V.dv -= 1.4; SND.dump(cloth); toast(cloth ? '빨래에 걸렸어요!' : '눈벼락!', 'bad'); if (!cloth) fx.burst(g, 46, 5, 5, 1.4); navigator.vibrate?.(50); W.live?.hit?.(a); }
    if (e === 'under') { G.under++; punch = Math.max(punch, 4); SND.close(); if (toastT < .7) toast('쏙!', 'near'); W.live?.hit?.(a, true); }
    if (e === 'soft') { const m = W.soft.get(a); if (m) m.visible = false; shake = Math.max(shake, .5); V.dv -= .8; SND.soft(); fx.burst(g, 40, 5, 5, 1.1, a.type === 'stack' ? 1 : 0); if (toastT < .7) toast(a.type === 'stack' ? '볏가리를 뚫었다!' : '퍽!', 'near'); }
    if (e === 'scrape') { shake = Math.max(shake, clamp(a.hit / 9, .15, .6)); SND.scrape(clamp(a.hit / 9)); if (a.hit > 3) fx.burst(g, 10, 3, 3); }
    if (e === 'roll') { SND.warn(); if (toastT < .7) toast(`${a.side < 0 ? '왼쪽' : '오른쪽'}에서 눈덩이!`, 'hot'); }
    if (e === 'ball') { shake = .8; V.white = .8; V.dv -= 2; SND.crash(); toast('눈덩이에 부딪혔어요!', 'bad'); fx.burst(g, 60, 6, 7, 1.6); navigator.vibrate?.(60); }
    if (e === 'cliff') { G.crash++; shake = .8; V.side = a.x > g.x ? -1 : 1; V.white = .5; SND.crash(); toast('벼랑으로 미끄러졌어요!', 'bad'); }
    if (e === 'lost') { toast('길로 돌아갑니다'); G.jump = true; V.white = .9; }
  }
  g.ev.length = 0;
  /* 눈사태 */
  const a = G.ava;
  if (AVA && !a.on && !a.show && g.s > AVA.from && g.s < AVA.from + 60) { Object.assign(a, { on: true, show: true, s: g.s - 105, v: g.v + 7, fade: 0 }); SND.warn(); toast('눈사태다! 달려요!', 'bad'); shake = .5; }
  if (a.on) {
    const gap = g.s - a.s, want = gap > 62 ? g.v + 11 : gap > 34 ? Math.max(27, g.vs + 2.6) : 27 + (g.s - AVA.from) * .008; a.gap = gap; a.v += (want - a.v) * Math.min(1, dt * .9); a.s += a.v * dt;
    shake = Math.max(shake, clamp((46 - gap) / 46) * .34);
    if (gap < 1) { a.on = false; a.hit = 1; G.crash++; if (g.fall <= 0) { g.fall = 1.5; g.vx *= .3; g.vs *= .3; } drop(); SND.crash(); toast('눈에 파묻혔어요!', 'bad'); }
    else if (g.s > AVA.to) { a.on = false; toast('따돌렸다!', 'good'); SND.give(3); }
  } else if (a.show) { a.fade = Math.min(1, a.fade + dt * (a.hit ? .9 : .5)); a.v *= Math.exp(-dt * 1.2); a.s += a.v * dt; if (a.fade >= 1) a.show = false; }
}
/* 짐이 날아가기 시작하는 곳 : 눈의 옆, 조금 아래 */
const tmp1 = new THREE.Vector3(); function hand(d, o, up = -.42) { const c = Math.cos(g.th), n = Math.sin(g.th); return o.set(g.x + c * d * .42 + n * 1.9, g.y + SIT + up, -(g.s - n * d * .42 + c * 1.9)); }
function drop() { if (G.load <= 0) return; const d = R() < .5 ? -1 : 1, s = g.s + 8, x = g.x + d * (2 + R() * 2.4); hand(d, tmp, .4); ride.toss(tmp, tmp3.set(lerp(g.x, x, .5), g.y + 3.6, -g.s - 4), tmp2.set(x, land(x, s) + .3, -s), G.load - 1, { spin: 14, dur: .9 }); G.load--; packs(); $('packs').animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 90, iterations: 4 }); }

/* ── 카메라 : 썰매에 앉은 사람의 눈 ── */
const SIT = 1.12, LOW = .7;               // 앉은 눈높이와 몸을 숙인 눈높이(m)
const mix = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function camera(dt, snap) {
  const k = clamp(g.v / 46), ease = r => snap ? 1 : Math.min(1, dt * r), calm = still ? .3 : 1;
  shake = Math.max(0, shake - dt * 1.5); punch *= Math.exp(-dt / .5); const q = shake * shake * calm, n = o => Math.sin(clock * 47 + o * 9) * .6 + Math.sin(clock * 83 + o * 5) * .4;
  if (state === 'title') { // 첫 화면 : 산마루에 세워 둔 썰매를 둘러본다
    const q = stage.look.title, th = Math.sin(clock * .16) * (q ? .16 : .42) + (q ? g.th + q.th : 2.62), cx = g.x - Math.sin(th) * 4.6, cs = g.s - Math.cos(th) * 4.6; cam.position.set(cx, Math.max(g.y + 1.5, land(cx, cs) + .9), -cs); cam.up.set(0, 1, 0); cam.lookAt(g.x, g.y + .55, -g.s);
    V.duck = V.dip = V.dv = V.roll = V.white = 0; V.th = g.th; V.y = g.y; V.p = -.1; lens(tall ? 56 : 44, 1); return;
  }
  /* 몸 : 숙이기, 내려앉을 때의 출렁임, 다 와서는 일어선다 */
  V.duck += ((state === 'run' ? g.tuck : 0) - V.duck) * ease(8); V.dv += (-V.dip * 190 - V.dv * 17) * dt; V.dip += V.dv * dt; V.dip = clamp(V.dip, -.38, .16);
  const up = state === 'end' ? mix(1.2, 4, G.end) : 0, high = lerp(SIT, LOW, V.duck) + up * .5 + V.dip * lerp(1, .5, V.duck);
  /* 보는 방향 : 날이 먼저 돌고 눈길이 조금 늦게 따라간다 */
  const L = lane(g.x, g.s), want = lerp(Math.atan(L.d), g.th, state === 'end' ? .4 : .86); V.th += (want - V.th) * ease(9.5);
  const th = V.th + (state === 'end' ? Math.sin(Math.max(0, G.end - 1.6) * .3) * .3 * up : 0) + (V.side ?? 0) * V.fall * .35, sn = Math.sin(th), cs = Math.cos(th);
  V.y += (g.y - V.y) * (g.air || g.fall > 0 ? 1 : ease(30));
  const ah = 13 + k * 11, lx = g.x + sn * ah, ls = g.s + cs * ah, slope = Math.atan2(lerp(land(lx, ls), ground(lx, ls), .3) - V.y, ah), aim = slope * .92 + (tall ? -.07 : -.022) + V.duck * (tall ? .03 : .045) + (g.air ? -.07 : 0) - up * .02; V.p += (aim - V.p) * ease(7);
  /* 넘어지면 옆으로 구르고, 눈을 뒤집어쓴다 */
  const t = g.fall > 0 ? 1 - clamp(g.fall / 1.15) : 0, down = g.fall > 0 ? mix(0, .22, t) : 0; V.fall += (down - V.fall) * (snap ? 1 : Math.min(1, dt * (down ? 16 : 40)));
  V.white = G.ava.hit && !(G.ava.fade > .35) && G.ava.show ? 1 : Math.max(g.fall > 0 ? mix(.55, .92, t) : 0, V.white - dt * 1.7); $('veil').style.opacity = V.white.toFixed(3);
  const h = lerp(high, .34, V.fall), buzz = g.air || state !== 'run' ? 0 : (k * k * (.0045 + V.duck * .003) + (g.rattle ? .011 * clamp(g.v / 20) : 0)) * calm, side = q * .16 * n(1) + g.lean * .07 * (1 - V.duck * .5);
  cam.position.set(g.x + cs * side - sn * .16, Math.max(V.y + h + q * .12 * n(2) + (Math.sin(clock * 61) + Math.sin(clock * 97)) * buzz, ground(g.x, g.s) + .26), -(g.s - sn * side - cs * .16));
  /* 기울이기로 탈 때는 화면이 기운 만큼 지평선을 되돌려, 휴대폰을 기울여도 산이 덜 기울어 보이게 한다 */
  const lean = state !== 'run' ? 0 : input.mode === 'tilt' && !bot ? -clamp(input.tilt / 57.3, -.5, .5) * .5 : -input.steer * .085; if (g.wind && state === 'run') shake = Math.max(shake, Math.abs(g.wind) * .016); V.roll += (lean * calm - V.roll) * ease(12);
  cam.rotation.set(V.p + q * .03 * n(4) - V.fall * .1, -th, V.roll + q * .05 * n(3) - (V.side ?? 0) * V.fall * (still ? .35 : 1.15), 'YXZ');
  lens((tall ? 76 : 63) + k * k * 15 + V.duck * 5 + punch + (g.boost > 0 ? 4 : 0), ease(6));
}
function lens(f, e) {
  cam.fov += (f - cam.fov) * e; if (state === 'title' && !tall && VH <= 480) cam.setViewOffset(VW, VH, -VW * .24, 0, VW, VH); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); W.px.value = VH * dpr / (2 * Math.tan(cam.fov * Math.PI / 360));
}

/* ── 한 걸음 ── */
const DT = 1 / 120; let bot = null;
function advance(dt) {
  clock += dt; toastT -= dt; if (toastT < 0) $('toast').classList.remove('on'); readInput(dt); if (bot && state === 'run') Object.assign(input, bot(g, dt));
  if (state === 'ready') { G.count -= dt; const n = Math.ceil(G.count - .2); if (n !== G.lastN) { G.lastN = n; if (n > 0) { $('count').textContent = n; $('count').className = 'on'; void $('count').offsetWidth; $('count').className = 'on pop'; SND.go(1); } if (n === 1 || n === 0) center0(); } if (n <= 0) { state = 'run'; g.push(9); SND.go(0); SND.music(true); $('count').textContent = '출발!'; $('count').className = 'on pop start'; setTimeout(() => $('count').className = '', 700); $('level').classList.remove('on'); } }
  if (state === 'run') {
    let sd = dt; if (stop > 0) { stop -= dt; sd = dt * .06; } acc += sd;
    while (acc >= DT) { g.step(DT, input.steer, input.tuck); G.t += DT; acc -= DT; rules(DT); if (g.s >= LEN) { finish(); break; } }
  } else if (state === 'end') { G.end += dt; const L = lane(g.x, g.s); acc += dt; while (acc >= DT) { acc -= DT; const k = Math.exp(-DT * .95); if (g.v > 1) { g.vx *= k; g.vs *= k; g.step(DT, clamp((Math.atan2(L.c - g.x, 16) - g.th) * 2, -1, 1), false); if (g.v < 13) { g.vx *= .985; g.vs *= .985; } } else g.v = 0; g.ev.length = 0; } if (G.end > 1.5 && !G.shown) { G.shown = true; result(); } }
  const e = .7, nx = -(ground(g.x + e, g.s) - ground(g.x - e, g.s)) / (2 * e), ns = -(ground(g.x, g.s + e) - ground(g.x, g.s - e)) / (2 * e), k = g.air ? .3 : 1; N.lerp(tmp.set(nx * k, 1, -ns * k).normalize(), Math.min(1, dt * (g.air ? 3 : 13)));
  
  const jump = G.jump; G.jump = false; camera(dt, jump); ride.update(state === 'pause' ? 0 : dt, g, N.x, N.y, N.z, state === 'run' ? g.lean : 0, V.th, tall); ride.show(state !== 'title'); W.cull(g.s, state === 'run' && !G.ava.show ? 40 : 200); fx.update(state === 'pause' ? 0 : dt, g, cam, G.ava); W.update(g.s, cam, g.x, g.y, dt, g);
  if (state === 'run') { hud(dt); SND.ride(g, G.ava.on ? clamp((130 - (g.s - G.ava.s)) / 110) * .8 : 0); $('rush').style.opacity = clamp((g.v - 30) / 20) * .55 + (g.boost > 0 ? .3 : 0); }
}
const N = new THREE.Vector3(0, 1, 0);
function draw() {
  renderer.info.reset(); renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); renderer.render(scene, cam);
  const m = $('mirror'), show = state === 'run' && G.ava.show; m.classList.toggle('on', show); // 뒷거울 : 눈사태가 쫓아올 때만
  if (show) {
    const r = m.getBoundingClientRect(), y = VH - r.bottom; back.aspect = r.width / r.height; back.updateProjectionMatrix(); back.position.set(g.x, g.y + 3.6, -g.s - 1); back.lookAt(center(g.s - 40), land(center(g.s - 40), g.s - 40) + 5, -(g.s - 40)); const p = W.px.value; W.px.value = r.height * dpr / (2 * Math.tan(back.fov * Math.PI / 360));
    renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); renderer.setScissor(r.left, y, r.width, r.height); renderer.setViewport(r.left, y, r.width, r.height); ride.root.visible = false; renderer.render(scene, back); ride.root.visible = true; renderer.setScissorTest(false); renderer.shadowMap.autoUpdate = true; W.px.value = p;
  }
}
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - before) / 1000 || .016); before = t; if (state === 'pause') { draw(); return; } advance(dt); draw();
  fps.n++; fps.t += dt; if (fps.t > 1) { fps.v = fps.n / fps.t; fps.n = fps.t = 0; if (SHOWFPS) $('fps').textContent = `${fps.v.toFixed(0)}fps ${renderer.info.render.calls} ${(renderer.info.render.triangles / 1000).toFixed(0)}k x${dpr.toFixed(2)}`; if (state === 'run' && !TEST) { fps.low = fps.v < 48 ? fps.low + 1 : 0; if (fps.low >= 2 && dpr > 1) { dpr = Math.max(1, dpr - .25); fps.low = 0; fit(); } } }
}

/* ── 창 ── */
const panel = (h, k = '') => { $('panel').innerHTML = h; $('panel').className = 'on ' + k; }, shut = () => $('panel').className = '';
const HOW = () => input.touch ? (input.want === 'tilt' ? '휴대폰을 <b>좌우로 기울여</b> 방향을 잡고<br>화면을 <b>누르고 있으면</b> 몸을 숙여 빨라져요' : '왼손가락을 <b>좌우로 밀어</b> 방향을 잡고<br>오른쪽을 <b>누르고 있으면</b> 몸을 숙여 빨라져요') : '<b>← →</b> 방향, <b>스페이스</b>를 누르고 있으면 몸 숙이기';
const OPTS = () => `<div class="opts">${input.touch ? `<button data-a="want">조작 : ${input.want === 'tilt' ? '기울이기' : '손가락'}</button>` : ''}${input.touch && input.want === 'tilt' ? `<button data-a="sens">민감도 : ${['둔하게', '보통', '민감하게'][input.sens]}</button>` : ''}<button data-a="snd">소리 : ${SND.on ? '켬' : '끔'}</button></div>`;
const dots = () => `<div class="dots">${STAGES.map((q, i) => { const m = medalOf(q, bests[q.id]); return `<button data-a="n${i}" class="${i === pickN ? 'me' : ''} ${m >= 0 ? MEDALS[m][1] : bests[q.id] ? 'done' : ''}" aria-label="${q.name}"></button>`; }).join('')}</div>`;
function title() {
  state = 'title'; fresh(); { const t = stage.look.title; if (t) { g.reset(t.s); g.x += t.o ?? 0; g.y = ground(g.x, g.s); g.th = Math.atan(lane(g.x, g.s).d); fx.track(g, true); } } SND.music(false); SND.hush(); $('hud').className = ''; $('count').className = ''; $('level').classList.remove('on'); $('logo').className = 'on'; camera(0, true); const b = bests[stage.id], m = medalOf(stage, b);
  panel(`<div class="pick"><button data-a="prev" aria-label="앞 길">‹</button><div class="card"><small>${pickN + 1}번째 길</small><b>${stage.name}</b><span>${stage.sub}</span><i>${b ? `${m >= 0 ? MEDALS[m][0] + '메달 ' : ''}${clockText(b)}` : stage.tip}</i></div><button data-a="next" aria-label="다음 길">›</button></div>${dots()}<button class="go" data-a="go">배달 출발</button><p class="how">${HOW()}</p>${OPTS()}`, 'title');
}
/* 다른 길 보기 : 풍경을 새로 놓는 동안 눈으로 덮는다 */
let turning = false;
function turn(i, then = title) { if (turning) return; turning = true; const v = $('veil'); v.classList.add('slow'); v.style.opacity = 1; setTimeout(() => { open(i); then(); v.style.opacity = 1; advance(0); draw(); before = performance.now(); setTimeout(() => { v.style.opacity = 0; setTimeout(() => { v.classList.remove('slow'); turning = false; }, 220); }, 40); }, 200); }
async function begin() {
  SND.init(); $('panel').className = 'busy'; const m = await startTilt(); if (input.why) toast(input.why + '. 손가락으로 조종해요', 'long'); wake(); if (input.touch && !TEST) try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.(tall ? 'portrait' : 'landscape'); } catch { /* 아이폰은 전체 화면을 쓰지 못한다 */ }
  releaseAll(); fresh(); $('logo').className = ''; shut(); document.body.dataset.mode = m; $('hud').className = 'on'; state = 'ready'; $('level').innerHTML = `<b>${stage.tip}</b>${m === 'tilt' ? '<br>휴대폰을 편하게 드세요. 지금 자세가 가운데가 돼요' : ''}`; $('level').classList.add('on'); camera(0, true); hudT = 0; hud(0);
}
function pause() { if (state !== 'run' && state !== 'ready') return; G.was = state; state = 'pause'; toastT = 0; $('toast').className = ''; SND.music(false); SND.hush(); panel(`<h2>잠시 멈춤</h2><button class="go" data-a="on">이어서 달리기</button>${OPTS()}<div class="opts"><button data-a="go">처음부터</button><button data-a="title">길 고르기</button></div>`); }
async function resume() { await startTilt(); document.body.dataset.mode = input.mode; releaseAll(); shut(); if (G.was === 'ready') { state = 'ready'; return; } setTimeout(center0, 60); state = 'run'; SND.music(true); before = performance.now(); wake(); }
function finish() { state = 'end'; G.end = 0; SND.music(false); SND.hush(); SND.end(); $('hud').className = ''; $('rush').style.opacity = 0; $('mirror').classList.remove('on'); toast(stage.look.done ?? '마을에 도착!', 'good'); }
function result() {
  $('toast').className = '';
  const late = HOUSES.length - G.done.length, total = G.t + late * MISS, m = medalOf(stage, total), was = bests[stage.id], rec = was == null || total < was, up = m < 0 ? 2 : m - 1, nx = STAGES[pickN + 1]; if (rec) { bests[stage.id] = +total.toFixed(2); save('bests', bests); }
  panel(`<h2>${stage.name} ${late ? '도착' : '모두 배달!'}</h2><div class="medal ${m >= 0 ? MEDALS[m][1] : 'none'}"><b>${m >= 0 ? MEDALS[m][0] : '완주'}</b></div><p class="total">${clockText(total)}${rec ? '<em>새 기록!</em>' : ''}</p><table><tr><td>달린 시간</td><td>${clockText(G.t)}</td></tr><tr><td>배달한 집</td><td>${G.done.length} / ${HOUSES.length}${late ? ` <i>+${late * MISS}초</i>` : ''}</td></tr><tr><td>최고 속도</td><td>${Math.round(G.top * 3.6)} km/h</td></tr><tr><td>넘어진 횟수</td><td>${G.crash}번</td></tr></table><p class="best">${m === 0 ? '금메달 기록이에요' : `${MEDALS[up][0]}메달까지 ${Math.max(0, total - stage.medal[up]).toFixed(1)}초`}</p><button class="go" data-a="${nx ? 'nextgo' : 'go'}">${nx ? `다음 길 : ${nx.name}` : '다시 달리기'}</button><div class="opts">${nx ? '<button data-a="go">다시 달리기</button>' : ''}<button data-a="title">길 고르기</button></div>`, 'result');
}
let lock = null; async function wake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 화면 켜 두기를 못 하는 기기 */ } } // 기울이기로만 놀면 화면이 꺼질 수 있다
$('panel').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (!a) return; SND.init(); if (a === 'go') begin(); if (a === 'title') title(); if (a === 'on') resume(); if (a === 'prev') turn(pickN - 1); if (a === 'next') turn(pickN + 1); if (a === 'nextgo') turn(pickN + 1, begin); if (/^n\d$/.test(a) && +a[1] !== pickN) turn(+a[1]);
  if (a === 'snd') SND.toggle(); if (a === 'sens') { input.sens = (input.sens + 1) % 3; save('sens', input.sens); } if (a === 'want') { input.want = input.want === 'tilt' ? 'touch' : 'tilt'; save('want', input.want); }
  if (['snd', 'sens', 'want'].includes(a)) { if (state === 'title') title(); else { const w = G.was; state = w; pause(); } } });
$('pause').addEventListener('click', pause); bindTouch(cv); cv.addEventListener('contextmenu', e => e.preventDefault());
/* 첫 화면에서는 화면을 옆으로 밀거나 화살표를 눌러 길을 바꾼다 */
{ let x0 = null; for (const el of [cv, $('panel')]) { el.addEventListener('pointerdown', e => { x0 = state === 'title' ? e.clientX : null; }); el.addEventListener('pointerup', e => { if (x0 !== null && state === 'title' && Math.abs(e.clientX - x0) > 60) turn(pickN + (e.clientX < x0 ? 1 : -1)); x0 = null; }); } }
addEventListener('keydown', e => { if (state === 'title' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !e.repeat) turn(pickN + (e.code === 'ArrowRight' ? 1 : -1)); if (e.code === 'Escape' || e.code === 'KeyP') state === 'pause' ? resume() : pause(); if (e.code === 'Enter' && $('panel').classList.contains('on') && e.target.tagName !== 'BUTTON') $('panel').querySelector('.go')?.click(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); SND.sleep(true); } else SND.sleep(false); });

open(pickN); title(); $('load').remove(); if (SHOWFPS) $('fps').hidden = false;
requestAnimationFrame(frame);
