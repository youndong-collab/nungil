/* 모양 창고 : 재질, 나무와 바위, 집, 배달 문. 한 번 만든 모양은 길을 바꿔도 다시 쓴다(userData.keep) */
import * as THREE from 'three';
import { Kit, sheet, canvasTex } from './kit.js';

const prop = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
/* 눈앞을 스치는 가지는 성기게 비쳐서 앞을 가리지 않는다. 느린 재질이라 가까운 나무에만 쓴다 */
const brush = prop.clone(); brush.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  {float vd=length(vViewPosition);if(vd<3.4){float dz=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(dz>smoothstep(.9,3.4,vd))discard;}}`); };
const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
export { prop, brush, glow };
[prop, brush, glow].forEach(m => m.userData.keep = true);

const G = {}, make = {};
{ // 소나무 : 붉은 줄기가 굽고, 납작한 솔잎 구름에 눈이 얹힌다
  const k = new Kit(), bark = '#8a4a30';
  k.rod(.2, .3, 2.6, bark, { p: [0, 1.2, 0], r: [0, 0, .1] }, 6).rod(.14, .2, 2.4, '#a3583a', { p: [.05, 3.5, 0], r: [0, 0, -.18] }, 6).rod(.07, .12, 1.7, bark, { p: [-.55, 3.5, .1], r: [.2, 0, .95] }, 5).rod(.07, .11, 1.6, bark, { p: [.85, 4.1, -.1], r: [-.2, 0, -.95] }, 5);
  for (const [x, y, z, r] of [[.35, 5.1, 0, 1.55], [-1.25, 4.1, .2, 1.05], [1.45, 4.5, -.2, 1.05], [.3, 4.4, 1, .9], [.25, 4.5, -1, .9]]) k.ball(r, '#2f5a45', { p: [x, y, z], s: [1, .42, 1], snow: .62 });
  G.pine = k.build();
}
{ // 전나무
  const k = new Kit(); k.rod(.13, .2, 1.2, '#5a4238', { p: [0, .5, 0] }, 5);
  for (const [y, r, h] of [[1.7, 1.5, 1.9], [2.8, 1.2, 1.8], [3.9, .88, 1.6], [4.9, .54, 1.4]]) {
    k.add(new THREE.ConeGeometry(r, h, 8), '#2c5446', { p: [0, y, 0], r: [0, y, 0] }); k.add(new THREE.ConeGeometry(r * .8, h * .72, 8), '#f2f6ff', { p: [0, y + h * .19, 0], r: [0, y + .3, 0] });
  }
  G.fir = k.build();
}
{ // 자작나무
  const k = new Kit(); k.rod(.07, .15, 6, '#efece4', { p: [0, 3, 0], r: [0, 0, .03] }, 6);
  for (let i = 0; i < 9; i++) k.box(.2, .06, .1, '#3b3634', { p: [Math.sin(i * 2.4) * .09 - i * .015 + .06, .7 + i * .55, Math.cos(i * 2.4) * .1], r: [0, i, 0] });
  for (let i = 0; i < 8; i++) { const a = i * 2.4, y = 2.8 + i * .4; k.rod(.015, .04, 1.5 - i * .1, '#cfc8c4', { p: [Math.cos(a) * .5, y + .45, Math.sin(a) * .5], r: [Math.sin(a) * .85, 0, -Math.cos(a) * .85] }, 4); }
  G.birch = k.build();
}
{ // 바위
  const k = new Kit(); k.ball(1.15, '#6d7288', { p: [0, .42, 0], s: [1.1, .85, .95], r: [.3, .4, .1], snow: .55 }).ball(.6, '#5c6076', { p: [.95, .15, .35], r: [1, 0, .4], snow: .6 }); G.rock = k.build();
}
/* 이름으로 모양을 꺼낸다. 처음 쓸 때 만든다 */
export const shape = t => { const g = G[t] ??= make[t](); g.userData.keep = true; return g; };
export const define = (t, f) => { make[t] = f; };
/* 재질이 여럿인 모양 : [모양, 재질, 가까울 때의 재질] */
const PARTS = {};
export const parts = t => PARTS[t]?.() ?? [[shape(t), prop, brush]];
const DITHER = '{float vd=length(vViewPosition);if(vd<3.4){float dz=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(dz>smoothstep(.9,3.4,vd))discard;}}';

/* ── 대나무 : 마디는 재질이 그린다. ln은 줄기를 따라 잰 길이(m), 음수면 마디 없음 ── */
export const cane = new THREE.MeshLambertMaterial({ vertexColors: true });
cane.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ln;varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=ln;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DITHER)
    .replace('#include <color_fragment>', '#include <color_fragment>\n{float q=fract(vL/.46),w=fwidth(vL/.46)+.001;float a=smoothstep(.05+w,.02,q)+smoothstep(.95-w,.99,q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.66),a*.75*smoothstep(.5,.1,w));diffuseColor.rgb*=1.-.35*smoothstep(.1,.04,abs(q-.12))*smoothstep(.4,.1,w);}');
};
/* 점들을 따라가는 줄기 하나를 A에 이어 붙인다 */
export function stalk(A, pts, r0, r1, color, sides = 5, top = null) {
  const c0 = new THREE.Color(color), c1 = top ? new THREE.Color(top) : c0, T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), c = new THREE.Color(), P = pts.map(p => new THREE.Vector3(...p)), base = A.p.length / 3; let l = 0;
  P.forEach((p, i) => { T.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); N.set(Math.abs(T.y) > .9 ? 1 : 0, Math.abs(T.y) > .9 ? 0 : 1, 0).cross(T).normalize(); B.crossVectors(T, N); if (i) l += p.distanceTo(P[i - 1]); const k = i / (P.length - 1), r = r0 + (r1 - r0) * k; c.copy(c0).lerp(c1, k);
    for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; A.p.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); A.n.push(nx, ny, nz); A.c.push(c.r, c.g, c.b); A.l.push(l); } });
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; A.i.push(a, a + 1, b, a + 1, b + 1, b); }
  return A;
}
export const canes = () => ({ p: [], n: [], c: [], l: [], i: [] });
export function caneGeo(A) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.setAttribute('ln', new THREE.Float32BufferAttribute(A.l, 1)); g.setIndex(A.i); g.computeBoundingSphere(); return g; }
/* 댓잎 : 그림 한 장에 가지 하나. 위쪽 잎에는 눈이 얹혀 있다 */
let leafMat = null;
export function leaves() {
  if (leafMat) return leafMat; let a = 7; const R = () => (a = a * 16807 % 2147483647) / 2147483647;
  const map = canvasTex(256, 256, g => {
    const leaf = (x, y, r, l, w, c) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .3, -w, l, 0); g.quadraticCurveTo(l * .3, w, 0, 0); g.fill(); g.restore(); };
    g.strokeStyle = '#6d7f3e'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 70); g.quadraticCurveTo(120, 40, 236, 120); g.stroke();
    const G = ['#2f6b3c', '#3f8246', '#5a9a4c', '#27583a', '#79ad58'];
    for (let i = 0; i < 74; i++) { const t = R(), x = 8 + t * 226, y = 70 - 62 * t * (1 - t) * 1.4 + t * t * 50, up = R(); leaf(x, y, .35 + R() * 1.5, 44 + R() * 52, 5 + R() * 5, G[i % 5]); }
    for (let i = 0; i < 26; i++) { const t = R(), x = 6 + t * 222, y = 66 - 62 * t * (1 - t) * 1.4 + t * t * 50; leaf(x, y, -.1 + R() * 1.1, 34 + R() * 34, 6 + R() * 4, i % 3 ? '#f3f8ff' : '#d5e3f3'); }
  });
  map.generateMipmaps = true; map.anisotropy = 4;
  leafMat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: .42 });
  leafMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DITHER); };
  leafMat.userData.keep = true; map.userData.keep = true; return leafMat;
}
[cane].forEach(m => m.userData.keep = true);
/* 잎가지 한 장 : 끝이 처지게 두 번 꺾은 판. 자리, 도는 각, 크기, 처지는 정도 */
export function spray(L, x, y, z, ry, w, h, sag = .5, roll = 0) {
  const c = Math.cos(ry), n = Math.sin(ry), b = L.p.length / 3; for (let i = 0; i <= 2; i++) for (const v of [0, 1]) { const u = i / 2, a = u * w * (1 - sag * .25 * u), d = -sag * w * .55 * u * u, o = (v - .3) * h, zz = o * Math.sin(roll); L.p.push(x + c * a + n * zz, y + d - o * Math.cos(roll), z - n * a + c * zz); const nn = [n * .35, .9, c * .35]; L.n.push(...nn); L.u.push(u, 1 - v); }
  for (let i = 0; i < 2; i++) { const k = b + i * 2; L.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } return L;
}
export const sprays = () => ({ p: [], n: [], u: [], i: [] });
export function sprayGeo(L) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.u, 2)); g.setIndex(L.i); g.computeBoundingSphere(); return g; }
/* 대나무 한 무더기. +x 쪽으로 휘어 길 위에서 서로 맞닿는다 */
let BAMBOO = null;
PARTS.bamboo = () => {
  if (BAMBOO) return BAMBOO; const A = canes(), L = sprays(); let a = 11; const R = () => (a = a * 16807 % 2147483647) / 2147483647, C = ['#5f8f43', '#6f9c48', '#4d7f45', '#86a94e', '#5a8a4c'];
  for (let i = 0; i < 5; i++) {
    const an = i * 2.4 + .4, d = .22 + (i % 3) * .27, x = Math.cos(an) * d, z = Math.sin(an) * d * 1.3, h = 9.2 + R() * 3.4, bend = 1.2 + R() * 3, w = (R() - .5) * 2.2, pt = t => [x + bend * t ** 2.4, h * t * (1 - .1 * t * t), z + w * t * t];
    stalk(A, [0, .3, .58, .82, 1].map(pt), .075 + R() * .035, .02, C[i], 5, '#9dbb62');
    for (let j = 0; j < 4; j++) { const t = .52 + j * .15 + R() * .06, p = pt(Math.min(1, t)); spray(L, p[0], p[1], p[2], j * 2.1 + R() * 2, 2 + R() * .9, 1.5 + R() * .4, .7 + R() * .5, (R() - .5) * 1.4); }
  }
  const g = caneGeo(A), l = sprayGeo(L); g.userData.keep = l.userData.keep = true; return BAMBOO = [[g, cane, cane], [l, leaves(), leaves()]];
};

/* ── 산골 집 : 0 초가, 1 기와. 눈 쌓인 지붕, 불 켜진 창호 ── */
const HOMES = [], LATE = {};
export function homeOf(kind) {
  if (HOMES[kind]) return HOMES[kind];
  if (LATE[kind]) { const h = LATE[kind](); h.body.userData.keep = h.lit.userData.keep = true; return HOMES[kind] = h; }
const roofs = [
  [new Kit(), (u, v) => [u * 5, 2.55 + 2.1 * (1 - Math.abs(v) ** 2.3) * (1 - .42 * Math.abs(u) ** 5), v * 3.7]],
  [new Kit(), (u, v) => [u * 5.2, 2.7 + 2.15 * (1 - Math.abs(v)) ** 1.25 + .5 * Math.abs(u) ** 4 * (.3 + v * v), v * 3.9]],
];
const homes = roofs.map(([k, f], kind) => {
  const dark = kind ? '#3d4356' : '#a07c4c', wood = '#5b3a29', wall = kind ? '#eadfcd' : '#c9a57c', lit = new Kit();
  k.add(sheet(12, 10, (u, v) => { const q = f(u, v); q[1] += .3 * (1 - Math.max(Math.abs(u), Math.abs(v)) ** 6); return q; }), '#f6f9ff');
  k.add(sheet(12, 10, (u, v) => { const q = f(u, -v); q[1] -= .16; q[0] *= 1.02; q[2] *= 1.03; return q; }), dark); // 처마 아래
  for (const z of [-1, 1]) k.add(sheet(12, 1, (u, v) => { const q = f(u, z); return [q[0] * 1.015, q[1] - .1 + v * .17 * z, q[2] * 1.02]; }), dark);
  for (const x of [-1, 1]) k.add(sheet(10, 1, (u, v) => { const q = f(x, u); return [q[0] * 1.015, q[1] - .1 - v * .17 * x, q[2] * 1.02]; }), dark);
  if (kind) { k.box(9.6, .34, .4, '#4a5168', { p: [0, 4.95, 0], snow: .7 }); for (const x of [-1, 1]) k.box(.2, 2, 5.4, wall, { p: [x * 4.02, 3.1, 0] }); }
  k.box(8, 2.7, 4.8, wall, { p: [0, 1.35, 0] }).box(9, .5, 6.4, '#8d8f9e', { p: [0, 0, .3], snow: .7 }).box(8, .16, 1.1, '#9a6a43', { p: [0, .62, 2.9] });
  for (const x of [-4, -1.35, 1.35, 4]) k.box(.24, 2.8, .24, wood, { p: [x, 1.4, 2.5] }).box(.2, 2.6, .2, wood, { p: [x, 1.6, 3.4] });
  k.box(8.3, .24, .24, wood, { p: [0, 2.65, 2.5] }).box(8.3, .2, .2, wood, { p: [0, 2.75, 3.4] });
  for (const [x, w] of [[-2.65, 1.9], [0, 2.1], [2.65, 1.9]]) { // 창호 문
    lit.box(w, 1.72, .06, '#ffc873', { p: [x, 1.62, 2.47] });
    for (let i = 0; i <= 4; i++) k.box(.055, 1.76, .05, wood, { p: [x - w / 2 + w * i / 4, 1.62, 2.53] }); for (let i = 0; i <= 4; i++) k.box(w, .055, .05, wood, { p: [x, .76 + i * .43, 2.53] });
  }
  lit.box(1.1, .9, .06, '#ffbc62', { p: [-4.03, 1.8, 0], r: [0, Math.PI / 2, 0] }).box(1.1, .9, .06, '#ffbc62', { p: [4.03, 1.8, 0], r: [0, Math.PI / 2, 0] });
  k.box(.8, 3.7, .8, '#a8785a', { p: [4.8, 1.8, -1.6], snow: .7 }).box(1, .2, 1, '#5e5560', { p: [4.8, 3.7, -1.6], snow: .7 });
  for (const [x, z, r] of [[-5.6, 2.6, .55], [-6.6, 2.2, .45], [-6, 3.5, .4], [-6.9, 3.1, .5]]) k.ball(r, '#6b3f2c', { p: [x, r * .85 + .1, z], s: [1, 1.12, 1] }).rod(r * .72, r * .8, .2, '#f4f7ff', { p: [x, r * 1.95 + .1, z] }, 8); // 장독대
  for (let i = 0; i < 9; i++) k.ball(.42, i % 2 ? '#7d7f8f' : '#6b6c7d', { p: [5.8 + (i % 5) * .75, .25 + (i > 4 ? .5 : 0), 4.4 - i * .06], s: [1, .75, .8], r: [i, i * 2, 0], snow: .7 }); // 돌담
  return { body: k.build(), lit: lit.build() };
});
  homes.forEach((h, i) => { h.body.userData.keep = h.lit.userData.keep = true; h.chim = [4.8, 3.9, -1.6]; HOMES[i] = h; });
  return HOMES[kind];
}
export const addHome = (kind, f) => { LATE[kind] = f; };
make.persimmon = () => {
const persimmon = (() => { // 까치밥이 남은 감나무
  const k = new Kit(), bark = '#4d3d3a'; k.rod(.16, .28, 2.6, bark, { p: [0, 1.3, 0], r: [0, 0, .08] }, 6);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, l = 2.3 - i * .12, y = 2.3 + i * .28; k.rod(.03, .1, l, bark, { p: [Math.cos(a) * l * .38, y + l * .32, Math.sin(a) * l * .38], r: [Math.sin(a) * .8, 0, -Math.cos(a) * .8] }, 4); if (i % 7 < 6) for (const q of [.62, .86]) k.ball(.17, '#ff7a1f', { p: [Math.cos(a + q * .4) * l * q * .8, y + l * .55 * q, Math.sin(a + q * .4) * l * q * .8] }); }
  return k.build();
})();
  return persimmon;
};

/* ── 배달 자리 : 청사초롱 두 기둥과 색동 줄 ── */
const gateK = new Kit(), gateL = new Kit();
for (const x of [-1, 1]) {
  gateK.rod(.09, .12, 4.2, '#5b3a29', { p: [x * 3.3, 2.1, 0] }, 6).box(.9, .1, .1, '#5b3a29', { p: [x * 2.95, 4, 0] }).ball(.2, '#f4f7ff', { p: [x * 3.3, 4.25, 0] });
  gateL.rod(.3, .3, .42, '#ff4a3d', { p: [x * 2.6, 3.42, 0] }, 8).rod(.3, .3, .42, '#3f7bff', { p: [x * 2.6, 3, 0] }, 8).rod(.2, .2, .1, '#ffe08a', { p: [x * 2.6, 2.74, 0] }, 8).rod(.2, .2, .1, '#ffe08a', { p: [x * 2.6, 3.68, 0] }, 8);
}
const strip = ['#e8443a', '#ffd23f', '#2fae66', '#3f7bff', '#ffffff'];
for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1; gateL.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.2, 0, 0, .2, 0, 0, 0, -.55, 0, .2, 0, 0, -.2, 0, 0, 0, -.55, 0], 3)), strip[i % 5], { p: [u * 3, 3.95 - (1 - u * u) * .45, 0] }); }
G.gateK = gateK.build(); G.gateL = gateL.build();
export const mark = () => {
const mark = canvasTex(128, 160, g => { // 멀리서 보이는 배달 표시 : 보자기 짐과 화살표
  g.fillStyle = '#fff8ea'; g.beginPath(); g.roundRect(14, 8, 100, 100, 26); g.fill(); g.beginPath(); g.moveTo(44, 106); g.lineTo(84, 106); g.lineTo(64, 138); g.fill();
  g.fillStyle = '#e2433a'; g.beginPath(); g.roundRect(34, 46, 60, 46, 14); g.fill(); g.fillStyle = '#ffcf4a'; g.beginPath(); g.ellipse(50, 38, 15, 8, .5, 0, 7); g.ellipse(78, 38, 15, 8, -.5, 0, 7); g.fill(); g.beginPath(); g.arc(64, 44, 8, 0, 7); g.fill();
});
  return mark;
};
/* 섬마을 집 : 흰 벽에 바랜 파랑·주황 지붕. 눈이 반쯤 흘러내렸다 */
export const cottage = (roof, door) => () => {
  const k = new Kit(), lit = new Kit(), wall = '#f1ebdd', eave = '#c9c3b4', L = 4.3, D = 2.7, H = 2.7, top = 1.5;
  k.box(L * 2, H, D * 2 - .4, wall, { p: [0, H / 2, 0] }).box(L * 2 + .02, .55, D * 2 - .38, '#9aa3ad', { p: [0, .27, 0] }).box(L * 2 + 1, .4, D * 2 + 1.6, '#8d8f9e', { p: [0, 0, .3], snow: .7 });
  for (const x of [-1, 1]) k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x * L, H, -D + .2, x * L, H, D - .2, x * L, H + top * .92, 0], 3)), wall);
  for (const z of [-1, 1]) { // 골이 진 지붕과 그 위의 눈
    k.add(sheet(34, 4, (u, v) => { const t = (v + 1) / 2; return [u * (L + .45), H + top - t * (top + .38) + Math.abs(Math.sin(u * 53)) * .05, z * t * (D + .55)]; }), roof);
    k.add(sheet(26, 5, (u, v) => { const t = (v + 1) / 2 * (.66 + .14 * Math.sin(u * 5 + z) + .08 * Math.sin(u * 13)); return [u * (L + .4), H + top + .2 * (1 - t * .7) * (1 - Math.abs(u) ** 9) - t * (top + .38), z * t * (D + .55)]; }), '#f7faff');
    k.box(L * 2 + .9, .1, .1, eave, { p: [0, H - .36, z * (D + .52)] });
  }
  k.box(1.1, 2, .1, door, { p: [-.2, 1.25, D - .18] }).box(.08, .3, .06, '#e9d7a0', { p: [.2, 1.25, D - .1] }).box(1.4, .12, .9, eave, { p: [-.2, 2.42, D + .1], snow: .5 }).box(1.7, .22, .9, '#a7abb5', { p: [-.2, .3, D + .1], snow: .7 });
  for (const x of [-2.75, 2.1]) { lit.box(1.5, 1.05, .05, '#ffd38c', { p: [x, 1.65, D - .17] }); k.box(1.66, .1, .12, '#e8f0f4', { p: [x, 2.2, D - .16] }).box(1.66, .12, .2, '#e8f0f4', { p: [x, 1.1, D - .12], snow: .6 }).box(.07, 1.1, .1, '#e8f0f4', { p: [x, 1.65, D - .14] }).box(.07, 1.1, .1, '#e8f0f4', { p: [x - .78, 1.65, D - .14] }).box(.07, 1.1, .1, '#e8f0f4', { p: [x + .78, 1.65, D - .14] }); }
  k.rod(.16, .16, 1.5, '#9d5a43', { p: [2.8, H + 1.5, -1], snow: .8 }, 8).box(.6, .95, .5, '#4a90c2', { p: [3.6, .85, D + .15], snow: .7 });
  for (const [x, z, r] of [[-5.4, 2.6, .5], [-6.2, 2.1, .42], [-5.7, 3.4, .36]]) k.ball(r, '#6b3f2c', { p: [x, r * .85 + .1, z], s: [1, 1.12, 1] }).rod(r * .72, r * .8, .18, '#f4f7ff', { p: [x, r * 1.95 + .1, z] }, 8);
  for (let i = 0; i < 22; i++) k.ball(.36, ['#7b7a78', '#8b8881', '#6c6c70'][i % 3], { p: [-4.4 + (i % 11) * .92, .22 + (i > 10 ? .44 : 0), 5 + Math.sin(i * 2.7) * .08], s: [1.25, .72, .8], r: [i, i * 2, 0], snow: .75 }); // 돌담
  return { body: k.build(), lit: lit.build(), chim: [2.8, H + 2.4, -1] };
};
addHome(2, cottage('#3f86b8', '#d9583e')); addHome(3, cottage('#d9703f', '#2f7f9c'));

/* 고갯길 산장 : 통나무 벽에 가파른 눈지붕 */
addHome(4, () => {
  const k = new Kit(), lit = new Kit(), log = ['#7a5036', '#6b452f', '#875b3d'], L = 4, D = 3, H = 2.6, top = 2.7;
  for (let i = 0; i < 8; i++) { const y = .3 + i * .33; for (const z of [-1, 1]) k.rod(.18, .18, L * 2 + .9, log[i % 3], { p: [0, y, z * D], r: [0, 0, Math.PI / 2] }, 7); for (const x of [-1, 1]) k.rod(.18, .18, D * 2 + .9, log[(i + 1) % 3], { p: [x * L, y + .1, 0], r: [Math.PI / 2, 0, 0] }, 7); }
  k.box(L * 2, H, D * 2, '#5b3b29', { p: [0, H / 2, 0] }); for (const x of [-1, 1]) k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x * (L + .02), H, -D, x * (L + .02), H, D, x * (L + .02), H + top, 0], 3)), '#7a5036');
  for (const z of [-1, 1]) { k.add(sheet(14, 5, (u, v) => { const t = (v + 1) / 2; return [u * (L + .75), H + top + .42 * (1 - Math.abs(u) ** 8) * (1 - t ** 6) - t * (top + .6), z * t * (D + 1)]; }), '#f3f7ff'); k.add(sheet(6, 1, (u, v) => { const t = (v + 1) / 2; return [u * (L + .72), H + top - .1 - t * (top + .62), z * t * (D + .98)]; }), '#4a3226'); }
  for (let i = 0; i < 15; i++) k.add(new THREE.ConeGeometry(.05, .3 + (i * 7 % 5) * .1, 4), '#cfe4f7', { p: [-L - .4 + i * .62, H - .9, D + 1], r: [Math.PI, 0, 0] }); // 고드름
  k.box(1.25, 2.1, .16, '#8d3b2c', { p: [0, 1.2, D + .14] }); for (const x of [-2.5, 2.5]) { lit.box(1.35, 1.1, .1, '#ffc46a', { p: [x, 1.6, D + .16] }); k.box(.08, 1.2, .1, '#4a3226', { p: [x, 1.6, D + .24] }).box(1.5, .08, .1, '#4a3226', { p: [x, 1.6, D + .24] }).box(1.6, .14, .3, '#4a3226', { p: [x, 1, D + .28], snow: .5 }); }
  lit.box(.1, 1, 1.3, '#ffc46a', { p: [-L - .16, 1.6, 0] }).box(.1, 1, 1.3, '#ffc46a', { p: [L + .16, 1.6, 0] });
  k.box(.95, 2.6, .95, '#74727c', { p: [-2.4, H + 2, -.9], snow: .7 }).box(L * 2 + 1, .5, D * 2 + 2.4, '#85889a', { p: [0, 0, .5], snow: .6 });
  for (let i = 0; i < 18; i++) k.rod(.17, .17, 1.1, i % 2 ? '#b98a5d' : '#8a5f40', { p: [L + 1.5 + (i % 6) * .36 - Math.floor(i / 6) * -.18, .3 + Math.floor(i / 6) * .32, 1.6], r: [Math.PI / 2, 0, 0], snow: i > 11 ? .5 : 0 }, 7); // 장작
  return { body: k.build(), lit: lit.build(), chim: [-2.4, H + 3.4, -.9] };
});
/* 돌탑 */
make.cairn = () => { const k = new Kit(); let y = 0; for (let i = 0; i < 9; i++) { const r = .98 - i * .098; k.ball(r, ['#6d7288', '#7d8195', '#5c6076', '#888b9c'][i % 4], { p: [Math.sin(i * 2.3) * .1, y + r * .36, Math.cos(i * 1.7) * .1], s: [1, .44, .92], r: [.06 * Math.sin(i), i * 1.3, .07 * Math.cos(i * 2)], snow: .72 }); y += r * .56; } return k.build(); };
/* 고갯길 등불 기둥 */
make.lampK = () => new Kit().rod(.07, .1, 3, '#5a3d2c', { p: [0, 1.4, 0] }, 6).box(.8, .08, .08, '#5a3d2c', { p: [-.3, 2.8, 0], snow: .6 }).rod(.24, .2, .07, '#33303a', { p: [-.6, 2.62, 0] }, 8).add(new THREE.ConeGeometry(.3, .2, 8), '#3b3742', { p: [-.6, 2.72, 0], snow: .4 }).rod(.2, .22, .08, '#33303a', { p: [-.6, 2.1, 0] }, 8).box(.34, .16, .04, '#e23c33', { p: [.18, 2.4, 0] }).build();
make.lampL = () => new Kit().rod(.19, .19, .46, '#ffb044', { p: [-.6, 2.36, 0] }, 8).build();

/* ── 달동네의 물건들 ── */
/* 연탄 더미 : 새 연탄과 다 탄 연탄 */
make.coal = () => { const k = new Kit(), one = (x, y, z, c) => { k.rod(.155, .155, .28, c, { p: [x, y, z] }, 10).rod(.1, .1, .01, c === '#23222a' ? '#4a4852' : '#8d7f74', { p: [x, y + .143, z] }, 8); }; for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - (y > 2 ? 1 : 0); i++) for (let j = 0; j < 2; j++) one((i - 1.5) * .33, .14 + y * .285, (j - .5) * .33, (i * 3 + j * 5 + y) % 5 === 0 ? '#c9b49f' : '#23222a'); k.ball(.6, '#f5f8ff', { p: [-.1, 1.12, 0], s: [1, .2, .55] }).box(1.5, .06, .8, '#7a5a42', { p: [0, .0, 0] }); return k.build(); };
/* 눈사람 : 양동이 모자와 목도리 */
make.snowman = () => { const k = new Kit(), w = '#fbfdff', o = { soft: true }; k.ball(.58, w, { p: [0, .46, 0], ...o }, 2).ball(.4, w, { p: [0, 1.22, 0], ...o }, 2); for (const x of [-.14, .14]) k.ball(.05, '#22242e', { p: [x, 1.3, -.37] }); k.add(new THREE.ConeGeometry(.055, .26, 6), '#f08a2c', { p: [0, 1.2, -.5], r: [-Math.PI / 2, 0, 0] }); k.add(new THREE.TorusGeometry(.33, .08, 6, 16), '#e2433a', { p: [0, .93, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.1] }).box(.15, .42, .06, '#e2433a', { p: [.18, .72, -.44], r: [.25, 0, .1] }); k.rod(.32, .25, .34, '#3f86c8', { p: [.04, 1.68, 0], r: [0, 0, -.1] }, 12).rod(.35, .35, .04, '#5b9bd6', { p: [.02, 1.52, 0], r: [0, 0, -.1] }, 12); for (const d of [-1, 1]) k.rod(.018, .028, .72, '#5a4238', { p: [d * .72, .86, 0], r: [0, 0, d * -1.05] }, 4).rod(.012, .018, .2, '#5a4238', { p: [d * 1, 1.08, 0], r: [0, 0, d * -.3] }, 4); return k.build(); };
/* 파란 1톤 트럭 : 머리는 -z 쪽 */
make.truck = () => { const k = new Kit(), b = '#2f62b8', d = '#234a8c', t = '#22242c', W = .84;
  k.box(1.68, .95, 1.5, b, { p: [0, 1.02, -1.5] }).add(sheet(2, 1, (u, v) => [u * (W - .06 * (v + 1) / 2), 1.5 + (v + 1) / 2 * .66, -2.24 + (v + 1) / 2 * .42]), '#1f2c44').box(1.56, .1, 1.05, b, { p: [0, 2.2, -1.28], snow: .5 }).box(1.5, .1, .98, '#f6f9ff', { p: [0, 2.29, -1.27] });
  for (const x of [-1, 1]) k.box(.05, .6, .95, '#1f2c44', { p: [x * .79, 1.82, -1.3] }).box(.06, .72, .1, b, { p: [x * .79, 1.84, -.8] }).box(.06, .7, .08, b, { p: [x * .8, 1.84, -1.78], r: [.55, 0, 0] }).box(.16, .26, .06, t, { p: [x * .98, 1.72, -2.02] }).box(.34, .2, .05, '#fff3cf', { p: [x * .58, .98, -2.26] }).box(.18, .1, .05, '#f08a2c', { p: [x * .72, .8, -2.26] });
  k.box(1.7, .2, .12, '#c9ced8', { p: [0, .62, -2.26] }).box(.9, .16, .04, t, { p: [0, .98, -2.26] }).box(1.5, .2, 4.2, t, { p: [0, .52, .15] });
  k.box(1.76, .1, 2.86, d, { p: [0, .84, .78] }); for (const x of [-1, 1]) k.box(.06, .42, 2.86, b, { p: [x * .86, 1.08, .78] }); for (const z of [-.62, 2.2]) k.box(1.76, .42, .06, b, { p: [0, 1.08, z] });
  for (const [x, z, h, c] of [[-.4, .1, .6, '#b98a5a'], [.38, .3, .8, '#c79a68'], [-.3, 1.1, .75, '#a97a4c'], [.42, 1.3, .5, '#b98a5a'], [0, 1.8, .55, '#c79a68']]) k.box(.72, h, .7, c, { p: [x, .9 + h / 2, z], r: [0, x, 0], snow: .7 });
  for (const x of [-1, 1]) for (const z of [-1.55, 1.5]) k.rod(.34, .34, .24, t, { p: [x * .74, .34, z], r: [0, 0, Math.PI / 2] }, 14).rod(.17, .17, .26, '#aab0bb', { p: [x * .745, .34, z], r: [0, 0, Math.PI / 2] }, 8); return k.build(); };
/* 손수레 */
make.cart = () => { const k = new Kit(), m = '#4a8a6c'; k.box(1.3, .06, 1.9, '#a87c52', { p: [0, .62, 0] }); for (const x of [-1, 1]) { k.rod(.03, .03, 1.9, m, { p: [x * .66, .95, 0], r: [Math.PI / 2, 0, 0] }, 5).rod(.03, .03, 1.1, m, { p: [x * .5, .74, -1.4], r: [Math.PI / 2 - .1, 0, 0] }, 5).add(new THREE.TorusGeometry(.38, .045, 6, 18), '#22242c', { p: [x * .76, .4, .1], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 4; i++) k.rod(.012, .012, .74, '#b9c0cc', { p: [x * .76, .4, .1], r: [i * .785, 0, 0] }, 3); for (const z of [-.9, 0, .9]) k.rod(.025, .025, .36, m, { p: [x * .66, .78, z] }, 5); } k.rod(.03, .03, 1, m, { p: [0, .8, -1.95], r: [0, 0, Math.PI / 2] }, 5); for (let i = 0; i < 9; i++) k.box(.5 + (i % 3) * .1, .34, .56, ['#c79a68', '#b98a5a', '#d2ab7c'][i % 3], { p: [(i % 2 - .5) * .56, .84 + Math.floor(i / 4) * .35, (i % 4 - 1.5) * .42], r: [0, i * .6, 0], snow: .8 }); return k.build(); };
/* 가로등 : 담벼락에서 골목 위로 */
make.lampK2 = () => new Kit().rod(.06, .085, 4.7, '#6b7186', { p: [0, 2.3, 0] }, 7).rod(.04, .05, 1.1, '#6b7186', { p: [0, 4.75, .5], r: [Math.PI / 2 - .25, 0, 0] }, 6).add(new THREE.ConeGeometry(.3, .24, 10, 1, true), '#4d536a', { p: [0, 4.88, 1.02] }).ball(.2, '#f4f7ff', { p: [0, 5, 1.02], s: [1.3, .4, 1.3] }).build();
make.lampL2 = () => new Kit().ball(.16, '#ffe2a6', { p: [0, 4.76, 1.02] }, 1).build();

/* 볏가리 : 눈을 쓴 짚더미. 부딪치면 흩어진다 */
make.stack = () => {
  const k = new Kit(), C = ['#caa252', '#b98f42', '#d8b566', '#a87e3a'];
  k.add(new THREE.CylinderGeometry(.78, 1.05, 1.15, 11), C[0], { p: [0, .55, 0] }).add(new THREE.ConeGeometry(1.16, 1, 11), C[1], { p: [0, 1.6, 0] }).add(new THREE.ConeGeometry(.92, .82, 11), '#f7faff', { p: [0, 1.8, 0], r: [0, .3, .04] }).rod(.03, .06, .7, C[3], { p: [0, 2.25, 0], r: [.1, 0, .1] }, 5);
  for (let i = 0; i < 30; i++) { const a = i * 2.4, y = .2 + (i % 10) * .12; k.box(.05, .5, .05, C[i % 4], { p: [Math.cos(a) * (1.04 - y * .16), y, Math.sin(a) * (1.04 - y * .16)], r: [Math.sin(a) * .25, 0, -Math.cos(a) * .25 + (i % 3 - 1) * .15] }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; k.add(new THREE.ConeGeometry(.06, .42, 3), C[(i + 2) % 4], { p: [Math.cos(a) * 1.1, 1.08, Math.sin(a) * 1.1], r: [Math.PI, 0, 0] }); }
  return k.build();
};
/* 정자나무 : 잎 진 느티나무. 가지마다 눈 */
make.zelkova = () => {
  const k = new Kit(); let a = 5; const R = () => (a = a * 16807 % 2147483647) / 2147483647, q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
  const grow = (p, d, l, r, n) => { const b = p.clone().addScaledVector(d, l), m = p.clone().add(b).multiplyScalar(.5); e.setFromQuaternion(q.setFromUnitVectors(U, d)); k.rod(r * .68, r, l * 1.04, n > 2 ? '#6d5a52' : '#5c4c48', { p: m.toArray(), r: [e.x, e.y, e.z] }, n > 2 ? 7 : 4); if (n < 4 && Math.abs(d.y) < .85) k.box(r * 1.5, l * .8, r * .9, '#f4f8ff', { p: [m.x, m.y + r * .85, m.z], r: [e.x, e.y, e.z] }); if (!n) return; for (let i = 0; i < (n > 3 ? 4 : 3); i++) { const t = R() * 6.28 + i * 2.1, s = .5 + R() * .35; grow(b, d.clone().multiplyScalar(.9).add(new THREE.Vector3(Math.cos(t) * s, .12 + R() * .1, Math.sin(t) * s)).normalize(), l * (.66 + R() * .14), r * .6, n - 1); } };
  grow(new THREE.Vector3(0, -.3, 0), U.clone(), 2.6, .55, 4); return k.build();
};
make.stake = () => { const k = new Kit(); k.rod(.035, .05, 1.7, '#6b4a35', { p: [0, .8, 0] }, 5); k.add(sheet(3, 1, (u, v) => [.3 + u * .28, 1.42 + v * .16 * (1.1 - (u + 1) * .3), Math.sin(u * 3) * .05]), '#e23c33'); k.add(sheet(3, 1, (u, v) => [.3 + u * .28, 1.42 - v * .16 * (1.1 - (u + 1) * .3), Math.sin(u * 3) * .05]), '#e23c33'); return k.build(); };
make.wirepole = () => { const pk = new Kit(); pk.rod(.13, .19, 8.4, '#8b8d99', { p: [0, 4.1, 0] }, 7).box(1.9, .13, .13, '#6a5146', { p: [0, 7.6, 0], snow: .7 }).box(1.4, .13, .13, '#6a5146', { p: [0, 6.9, 0], snow: .7 }); for (const x of [-.85, 0, .85]) pk.rod(.06, .07, .22, '#dfe6f2', { p: [x, 7.78, 0] }, 5); return pk.build(); };
make.sweet = () => new Kit().ball(.42, '#7a2f4c', { s: [1.55, .85, .85], r: [0, 0, .5] }, 2).ball(.3, '#ffc23c', { p: [.55, .34, 0], s: [.6, .8, .8], r: [0, 0, .5] }, 1).build();
