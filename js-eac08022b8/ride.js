/* 내가 타는 썰매. 달릴 때는 휘어 오른 앞날 두 개만 보이고, 첫 화면에는 짐을 실은 썰매가 서 있다. 사람은 나오지 않는다 */
import * as THREE from 'three';
import { Kit, canvasTex } from './kit.js';
import { clamp, lerp, rng } from './course.js';

export const CLOTH = ['#e2433a', '#2f8f83', '#f0a92b', '#7a4fc0', '#e96a9a', '#3a6fd8'];

/* 보자기 짐 : 네모난 상자를 비단으로 싸서 위에서 묶은 모양. 주름은 매듭으로 모인다 */
export function bundle(color) {
  const k = new Kit(), base = new THREE.Color(color), deep = base.clone().multiplyScalar(.74).getStyle(), lite = base.clone().lerp(new THREE.Color('#fff'), .16).getStyle();
  const g = new THREE.SphereGeometry(1, 56, 30), v = g.attributes.position, sq = (x, e) => Math.sign(x) * Math.abs(x) ** e;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i), y = v.getY(i), z = v.getZ(i), r = Math.hypot(x, z) || 1e-6, a = Math.atan2(z, x), up = clamp((y - .1) / .9), ca = Math.cos(a), sa = Math.sin(a), sr = r ** .42;
    const fold = 1 + (.075 * Math.cos(a * 8 + Math.sin(a * 3) * .7) + .03 * Math.cos(a * 17)) * up * (1 - up * .55) - .02 * Math.cos(a * 4) * (1 - up);
    v.setXYZ(i, sq(ca, .5) * sr * .27 * fold, sq(y, .5) * .185 + up ** 7 * .085, sq(sa, .5) * sr * .24 * fold);
  }
  g.computeVertexNormals(); { const n = g.attributes.normal, W = 57; for (let r = 0; r <= 30; r++) { const a = r * W, b = a + 56, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  k.add(g, color, { soft: true });
  /* 매듭과 네 귀 */
  k.add(new THREE.SphereGeometry(1, 14, 10), deep, { p: [0, .285, 0], s: [.062, .045, .05], soft: true });
  for (const [a, l, h, c] of [[.35, .25, .13, lite], [Math.PI + .35, .25, .13, lite], [1.95, .2, .06, color], [Math.PI + 1.95, .2, .06, color]]) {
    const e = new THREE.PlaneGeometry(1, 1, 10, 6), q = e.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) + .5, w = q.getY(i) * 2, wide = Math.sin(Math.min(1, u * 1.05) * Math.PI) ** .7 * .085 + .012, x = u * l, y = .285 + Math.sin(u * 2.5) * h - w * w * .035 * Math.sin(u * 3), z = w * wide; q.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); }
    e.computeVertexNormals(); k.add(e, c, { soft: true });
  }
  return k.build();
}

/* 옆에서 본 날의 선을 따라 둥근 네모 단면을 밀어 만든다. pts : [z, y, 폭, 두께] */
function sweep(pts, lift = 0) {
  const NC = 16, pos = [], nor = [], uv = [], id = []; let len = 0;
  pts.forEach(([z, y, w, h], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tz = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nz = ty, ny = -tz; // 앞(-z)으로 갈 때 안쪽(위)을 보는 방향
    if (i) len += Math.hypot(z - pts[i - 1][0], y - pts[i - 1][1]);
    for (let j = 0; j <= NC; j++) {
      const t = j / NC * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = .42, px = Math.sign(c) * Math.abs(c) ** e * w / 2, pn = Math.sign(s) * Math.abs(s) ** e * h / 2 + lift;
      let mx = Math.sign(c) * Math.abs(c) ** (2 - e) / w, mn = Math.sign(s) * Math.abs(s) ** (2 - e) / h; const m = Math.hypot(mx, mn) || 1; mx /= m; mn /= m;
      pos.push(px, y + ny * pn, z + nz * pn); nor.push(mx, ny * mn, nz * mn); uv.push(j / NC * 2, len * 1.6);
    }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < NC; j++) { const k = i * (NC + 1) + j; id.push(k, k + 1, k + NC + 1, k + 1, k + NC + 2, k + NC + 1); }
  { // 면이 겉을 보게 한다
    const q = i => new THREE.Vector3().fromArray(pos, i * 3), [a, b, c] = id.slice(60, 63).map(q), f = b.sub(a).cross(c.sub(a)); if (f.dot(new THREE.Vector3().fromArray(nor, id[60] * 3)) < 0) for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]];
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); return g;
}
/* 날의 선 : 뒤에서 곧게 오다가 앞에서 말려 올라가고, 끝으로 갈수록 가늘어진다 */
function curl(back, front, w, h, turn = 2.5) {
  const L = [], n = 9, m = 34; for (let i = 0; i < n; i++) L.push([lerp(back, front, i / n), .05, w, h]);
  let z = front, y = .05, step = 0; for (let i = 0; i <= m; i++) { const t = i / m, a = turn * t ** .92, r = lerp(.36, .15, t), k = 1 - .42 * t; if (i) { step = r * turn / m; z -= Math.cos(a) * step; y += Math.sin(a) * step; } L.push([z, y, w * k, h * k]); }
  const [ez, ey, ew, eh] = L[L.length - 1], dz = -Math.cos(turn), dy = Math.sin(turn); for (const q of [.35, .65, .87, .97, 1]) { const c = Math.sqrt(Math.max(0, 1 - q * q)); L.push([ez + dz * q * eh * .7, ey + dy * q * eh * .7, Math.max(.0005, ew * (.35 + .65 * c) * (q === 1 ? 0 : 1)), Math.max(.0005, eh * c)]); }
  return L;
}

export function buildRide(scene) {
  const R = rng(77), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), silk = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: '#4a4a55', shininess: 26 });
  const grain = canvasTex(128, 512, (c, w, h) => {
    c.fillStyle = '#9a5c32'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { const x = R() * w, d = R(); c.strokeStyle = d < .55 ? `rgba(70,34,16,${.1 + R() * .28})` : `rgba(222,158,98,${.08 + R() * .22})`; c.lineWidth = .6 + R() * 2.2; for (const o of [-w, 0, w]) { c.beginPath(); c.moveTo(x + o, -4); c.bezierCurveTo(x + o + (R() - .5) * 9, h * .33, x + o + (R() - .5) * 9, h * .66, x + o, h + 4); c.stroke(); } }
    for (let i = 0; i < 34; i++) { c.fillStyle = `rgba(52,25,12,${.1 + R() * .2})`; c.fillRect(R() * w, R() * h, 1 + R() * 1.5, 8 + R() * 34); }
  }, true); grain.anisotropy = 4;
  const wood = new THREE.MeshPhongMaterial({ map: grain, specular: '#6b4a34', shininess: 34 }), iron = new THREE.MeshPhongMaterial({ color: '#8d9bb4', specular: '#ffffff', shininess: 70 }), rope = new THREE.MeshLambertMaterial({ color: '#dcc39a' }), frost = new THREE.MeshLambertMaterial({ color: '#f7faff' });

  /* 앞날 하나 : 나무 날, 바닥의 쇠띠, 감아 묶은 끈, 끝에 앉은 눈 */
  const line = curl(1.05, -.5, .062, .05), body = sweep(line), band = sweep(line.slice(0, -9).map(([z, y, w, h]) => [z, y, w * .56, .014]), -.03);
  function runner() {
    const o = new THREE.Group(); for (const [g, m] of [[body, wood], [band, iron]]) { const x = new THREE.Mesh(g, m); x.castShadow = true; o.add(x); }
    const P = line[17], a = Math.atan2(line[18][1] - line[16][1], -(line[18][0] - line[16][0]));
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.041, .0085, 6, 14), rope), k = (i - 2) * .0165; t.position.set(0, P[1] + Math.sin(a) * k, P[0] - Math.cos(a) * k); t.scale.set(1, .92, 1); t.rotation.x = a; o.add(t); }
    for (let i = 0; i < 7; i++) { const q = line[30 + i * 2 - (i > 5 ? 1 : 0)], b = line[31 + i * 2 - (i > 5 ? 1 : 0)], s = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), frost), l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, tz = (b[0] - q[0]) / l, ty = (b[1] - q[1]) / l; if (R() < .25) continue; s.position.set((R() - .5) * .02, q[1] + tz * q[3] * .52, q[0] - ty * q[3] * .52); s.scale.set(q[2] * (.3 + R() * .2), .007 + R() * .008, .02 + R() * .014); s.rotation.x = Math.atan2(ty, -tz); o.add(s); }
    return o;
  }

  /* ── 달릴 때 보이는 앞날 ── */
  const root = new THREE.Group(), tilt = new THREE.Group(), legs = [-1, 1].map(x => { const o = runner(); o.position.set(x * .335, 0, 0); o.userData.x = x; tilt.add(o); return o; }); root.add(tilt); scene.add(root);

  /* ── 첫 화면에 서 있는 썰매와 보자기 짐 ── */
  const parked = new THREE.Group(), geos = CLOTH.map(bundle), mesh = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parked.add(o); return o; };
  for (const x of [-.4, .4]) { const o = runner(); o.scale.set(1.25, 1.15, 1.08); o.position.x = x; parked.add(o); }
  { const k = new Kit(), w1 = '#a4683c', w2 = '#b87a4a', wd = '#74452a';
    for (const x of [-.4, .4]) for (const z of [-.42, .22, .9]) k.box(.06, .27, .07, wd, { p: [x, .2, z] });
    for (let i = 0; i < 6; i++) k.box(.142, .045, 1.72, i % 2 ? w1 : w2, { p: [-.39 + i * .156, .36, .24] }); for (const z of [-.5, .24, .98]) k.box(.98, .05, .09, wd, { p: [0, .325, z] });
    for (const x of [-.44, .44]) k.box(.05, .42, .05, wd, { p: [x, .57, 1.06] }); k.box(.96, .055, .055, wd, { p: [0, .78, 1.06] }).box(.96, .04, .04, wd, { p: [0, .6, 1.06] }); mesh(k.build()); }
  [[-.24, .55, .72, 0], [.25, .55, .74, .3], [-.23, .55, .22, -.2], [.25, .55, .24, .15], [.02, .89, .6, -.25], [0, .55, -.27, .1]].forEach(([x, y, z, r], i) => { const o = mesh(geos[i], silk); o.position.set(x, y + .02, z); o.rotation.y = r; });
  scene.add(parked);

  let time = 0, roll = 0, yaw = 0, nose = 0;
  const fly = [], X = new THREE.Matrix4(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), c1 = new THREE.Vector3();
  return {
    root, parked,
    /* 던지기 : from에서 c(휘는 점)를 거쳐 to로 */
    toss(from, mid, to, i, { size = 1.25, spin = 9, dur = 1 } = {}) { const m = new THREE.Mesh(geos[i % 6], silk); m.scale.setScalar(size); m.castShadow = true; m.position.copy(from); scene.add(m); fly.push({ m, a: from.clone(), c: mid.clone(), b: to.clone(), t: 0, spin, dur }); },
    clear() { fly.splice(0).forEach(f => scene.remove(f.m)); },
    show(first) { root.visible = first; parked.visible = !first; },
    /* view : 눈이 보는 방향. 날은 거기서 꺾는 쪽으로 조금만 더 돈다. 세로 화면은 옆이 좁아 덜 움직인다 */
    update(dt, g, nx, ny, nz, steer, view, tall) {
      const amp = tall ? .66 : 1; yaw += ((steer * .1 + clamp(g.slip / 10, -1, 1) * .02) * amp - yaw) * Math.min(1, dt * 12);
      time += dt; const c = Math.cos(view + yaw), sn = Math.sin(view + yaw), v = clamp(g.v / 34);
      ey.set(nx, ny, nz).normalize(); ez.set(-sn, 0, c); ex.crossVectors(ey, ez).normalize(); ez.crossVectors(ex, ey); X.makeBasis(ex, ey, ez);
      for (const o of [root, parked]) { o.quaternion.setFromRotationMatrix(X); o.position.set(g.x, g.y + .012, -g.s); }
      /* 꺾는 쪽으로 날이 먼저 돌고, 그쪽 날이 눈을 파고든다 */
      roll += (-steer * .1 * (g.air ? .4 : 1) - roll) * Math.min(1, dt * 10); nose += ((g.air ? .13 : 0) - nose) * Math.min(1, dt * 6);
      tilt.rotation.set(nose, 0, roll); tilt.position.z = tall ? 0 : -.2; // 가로 화면은 아래가 짧아 날을 조금 앞에 둔다
      legs.forEach((o, i) => { const j = g.air ? .15 : v, x = o.userData.x, r = Math.sin(time * 47 + i * 2.1) * .6 + Math.sin(time * 71 + i * 4.3) * .4; o.position.x = x * (tall ? .3 : .335); o.rotation.set(r * .012 * j, -yaw * .5, -steer * .07); o.position.y = r * .0055 * j + (x * steer > 0 ? -1 : 1) * Math.abs(steer) * .012; });
      for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt / f.dur; const t = Math.min(1, f.t), u = 1 - t; f.m.position.set(0, 0, 0).addScaledVector(f.a, u * u).addScaledVector(f.c, 2 * u * t).addScaledVector(f.b, t * t); f.m.rotation.set(t * f.spin, t * f.spin * .6, 0); if (f.t > 1) { f.m.rotation.set(0, .4, 0); if (f.t > 6) { scene.remove(f.m); fly.splice(i, 1); } } }
    },
  };
}
