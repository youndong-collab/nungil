/* 속도와 눈의 효과 : 썰매 자국, 튀는 눈, 스쳐 가는 눈발, 눈사태 */
import * as THREE from 'three';
import { center, half, land, ground, clamp, lerp, rng } from './course.js';
import { sheet } from './kit.js';

export function buildFx(scene, W) {
  const R = rng(5), fogU = { value: W.fogColor }, px = W.px;

  /* ── 썰매 자국 두 줄 ── */
  const NT = 190, tp = new Float32Array(NT * 4 * 3), ta = new Float32Array(NT * 4), id = [];
  for (let i = 0; i < NT - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 4; id.push(a, a + 1, b, a + 1, b + 1, b); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('a', new THREE.BufferAttribute(ta, 1)); tg.setIndex(id);
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute float a;varying float k;void main(){k=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(.36,.47,.72,k*.5);}',
  })); trail.frustumCulled = false; scene.add(trail);
  let lx = 0, ls = -999;
  function track(g, reset) {
    if (reset) { ta.fill(0); ls = -999; for (let i = 0; i < NT * 4; i++) { tp[i * 3] = g.x; tp[i * 3 + 1] = g.y; tp[i * 3 + 2] = -g.s; } }
    else if (Math.hypot(g.x - lx, g.s - ls) < .55) return; else { tp.copyWithin(0, 12); ta.copyWithin(0, 4); }
    lx = g.x; ls = g.s; const c = Math.cos(g.th), n = Math.sin(g.th), on = g.air || g.fall > 0 ? 0 : 1, w = .06 + Math.min(.12, Math.abs(g.slip) * .02);
    [-.36 - w, -.36 + w, .36 - w, .36 + w].forEach((o, i) => { const x = g.x + c * o, s = g.s - n * o, k = (NT - 1) * 4 + i; tp[k * 3] = x; tp[k * 3 + 1] = ground(x, s) + .045; tp[k * 3 + 2] = -s; ta[k] = on; });
    for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) ta[i * 4 + j] = Math.min(ta[i * 4 + j], i / 26);
    tg.attributes.position.needsUpdate = tg.attributes.a.needsUpdate = true;
  }

  /* ── 튀는 눈 ── */
  const NS = 460, P = Array.from({ length: NS }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, t: 1, l: 1, r: 1, c: 0 })), sp = new Float32Array(NS * 3), sq = new Float32Array(NS * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('q', new THREE.BufferAttribute(sq, 3));
  const spray = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px, fog: fogU },
    vertexShader: 'attribute vec3 q;uniform float px;varying float a,s;void main(){vec4 v=modelViewMatrix*vec4(position,1.);s=q.z;a=q.y*smoothstep(.3,1.3,-v.z);gl_PointSize=min(px*q.x/-v.z,170.);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 fog;varying float a,s;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(mix(vec3(1.),fog,.22),vec3(.72,.5,.2),s),a*smoothstep(.5,.16,d));\n#include <colorspace_fragment>\n}',
  })); spray.frustumCulled = false; scene.add(spray);
  let head = 0;
  const puff = (x, y, z, vx, vy, vz, r, l, c = 0) => { const p = P[head = (head + 1) % NS]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.l = l; p.t = 0; p.c = c; };
  function burst(g, n, up, wide, big = 1, straw = 0) { for (let i = 0; i < n; i++) { const a = R() * 6.28, k = R(), f = 1.5; puff(g.x + Math.sin(g.th) * f + Math.cos(a) * .7, g.y + .15, -g.s - Math.cos(g.th) * f + Math.sin(a) * .6, g.vx * .55 + Math.cos(a) * wide * k, up * (.3 + R()), -g.vs * .55 + Math.sin(a) * wide * k, (.16 + R() * .5) * big * (straw ? .45 : 1), .5 + R() * .6, straw && R() < .75 ? 1 : 0); } }

  /* ── 스쳐 가는 눈발 : 빠를수록 길게 늘어난다 ── */
  const NF = 1100, fp = [], fe = []; for (let i = 0; i < NF; i++) { const a = [R(), R(), R()]; fp.push(...a, ...a); fe.push(0, 1); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('e', new THREE.Float32BufferAttribute(fe, 1));
  const fu = { cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, k: { value: .4 } };
  const flakes = new THREE.LineSegments(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: fu,
    vertexShader: `attribute float e;uniform vec3 cam,off,vel;varying float a;void main(){vec3 B=vec3(34.,18.,46.);vec3 p=mod(position*B-off-cam,B)-B*.5+cam;vec3 q=p+vel*e;
      vec4 v=viewMatrix*vec4(q,1.);float d=length(p-cam);a=smoothstep(23.,10.,d)*smoothstep(1.2,4.,d)*(1.-e*.85);gl_Position=projectionMatrix*v;}`,
    fragmentShader: 'uniform float k;varying float a;void main(){gl_FragColor=vec4(1.,1.,1.,a*k);}',
  })); flakes.frustumCulled = false; scene.add(flakes);

  /* ── 함박눈 : 천천히 내리는 굵은 눈송이 ── */
  const NP = 420, pp = []; for (let i = 0; i < NP * 3; i++) pp.push(R());
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  const pu = { cam: fu.cam, off: { value: new THREE.Vector3() }, px, k: { value: 0 }, c: { value: new THREE.Color('#fff') } };
  const soft = new THREE.Points(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: pu,
    vertexShader: 'uniform vec3 cam,off;uniform float px;varying float a;void main(){vec3 B=vec3(26.,15.,34.);vec3 p=mod(position*B-off-cam,B)-B*.5+cam;vec4 v=viewMatrix*vec4(p,1.);float d=length(p-cam);a=smoothstep(17.,8.,d)*smoothstep(1.,3.,d);gl_PointSize=clamp(px*(.05+.05*fract(position.x*37.))/-v.z,1.5,16.);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform float k;uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,a*k*smoothstep(.5,.2,d));}',
  })); soft.frustumCulled = false; soft.visible = false; scene.add(soft);
  let air = { line: 1, n: 340, snow: 0 };

  /* ── 눈사태 : 굴러 내려오는 눈구름. 양옆이 앞서 나가므로 가까워지면 화면 양쪽에 보인다 ── */
  const NA = 230, A = Array.from({ length: NA }, (_, i) => ({ u: R() * 2 - 1, k: R(), sz: 5 + R() * 7, w: .5 + R() * .7 })), ap = new Float32Array(NA * 3), aq = new Float32Array(NA * 2);
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('q', new THREE.BufferAttribute(aq, 2));
  const cloud = new THREE.Points(ag, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px, fog: fogU },
    vertexShader: 'attribute vec2 q;uniform float px;varying float a,f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);f=clamp(-v.z/260.,0.,1.);a=q.y*smoothstep(1.,7.,-v.z);gl_PointSize=min(px*q.x/-v.z,420.);gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform vec3 fog;varying float a,f;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)+.035*sin(p.x*31.)*sin(p.y*27.);float k=smoothstep(.5,.3,r);if(k*a<.01)discard;
      vec3 c=mix(vec3(1.),fog*.78,smoothstep(-.25,.45,p.y+p.x*.25));gl_FragColor=vec4(mix(c,fog,f*.6),k*a*.8);
      #include <colorspace_fragment>
    }`,
  })); cloud.frustumCulled = false; cloud.visible = false; scene.add(cloud);

  let time = 0, gust = 0, blow = 0;
  const cv = new THREE.Vector3(), old = new THREE.Vector3(1e9);
  return {
    track, burst, cloud,
    /* 길마다 다른 날씨 : line 눈발의 진하기, n 눈발 수, snow 함박눈 */
    mood(a) { air = { line: 1, n: 340, snow: 0, ...a }; fg.setDrawRange(0, air.n * 2); soft.visible = air.snow > 0; pu.k.value = air.snow; if (air.color) pu.c.value.set(air.color); else pu.c.value.set('#fff'); },
    clear() { for (const p of P) p.t = p.l; cloud.visible = false; old.x = 1e9; gust = 0; },
    update(dt, g, cam, ava) {
      time += dt; track(g);
      /* 날에서 튀는 눈 : 꺾을수록, 빠를수록 많이 */
      if (!g.air && g.fall <= 0 && dt > 0) {
        const cut = Math.abs(g.slip), n = clamp(cut * .34 + g.v * .028 + Math.max(0, g.off) * 1.4, 0, 9) * dt * 60 * .55, side = Math.sign(g.slip) || 1, c = Math.cos(g.th), sn = Math.sin(g.th);
        for (let i = n + R(); i > 1; i--) { const e = cut > 1.6 ? side : R() < .5 ? -1 : 1, o = e * (.36 + R() * .1), b = -.85 + R() * .5, h = clamp(cut / 7, .12, 1);
          puff(g.x + c * o - sn * b, g.y + .06, -(g.s - sn * o - c * b), g.vx * .62 + c * e * (1 + R() * 5 * h), .7 + R() * 5.2 * h, -g.vs * .62 + sn * e * (1 + R() * 5 * h), .045 + R() * .17 * (.5 + h), .3 + R() * .5); }
      }
      for (let i = 0; i < NS; i++) { const p = P[i]; if (p.t < p.l) { p.t += dt; p.vy -= 7.5 * dt; const k = Math.exp(-1.6 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const k = clamp(p.t / p.l); sp[i * 3] = p.x; sp[i * 3 + 1] = p.y; sp[i * 3 + 2] = p.z; sq[i * 3] = p.r * (1 + k * (p.c ? .3 : 2.4)); sq[i * 3 + 1] = k >= 1 ? 0 : (1 - k) * .72; sq[i * 3 + 2] = p.c; }
      sg.attributes.position.needsUpdate = sg.attributes.q.needsUpdate = true;
      /* 눈발 */
      if (old.x < 1e8 && dt > 0) cv.copy(cam.position).sub(old).multiplyScalar(1 / dt); else cv.set(0, 0, 0); old.copy(cam.position); if (cv.length() > 90) cv.setLength(90);
      fu.cam.value.copy(cam.position); gust += (g.wind - gust) * Math.min(1, dt * 5); blow += gust * dt * 1.5; const storm = air.storm ? air.storm(g.s) : 1; fu.off.value.set(Math.sin(time * .4) * 3 - time * .7 - blow, time * 2.3, time * .5); fu.vel.value.set(cv.x * .042 + .03 - gust * .055, cv.y * .042 + .08, cv.z * .042); fu.k.value = Math.min(1, (.35 + clamp(g.v / 45) * .5) * air.line * storm * (1 + Math.abs(gust) * .05));
      if (soft.visible) { pu.off.value.set(Math.sin(time * .5) * 1.6 - blow, time * 1.5, Math.cos(time * .37) * 1.2); }
      /* 눈사태 */
      cloud.visible = !!ava?.show; if (cloud.visible) {
        for (let i = 0; i < NA; i++) { const a = A[i], k = (a.k + time * a.w * .62) % 1, edge = Math.abs(a.u), s = ava.s + edge * edge * 44 - 30 * (1 - k) - (i % 5) * 5, x = center(s) + a.u * (half(s) + lerp(5, 25, clamp(((ava.gap ?? 99) - 14) / 44))), big = a.sz * (.65 + k * .6) * (1 - ava.fade); ap[i * 3] = x; ap[i * 3 + 1] = land(x, s) + a.sz * .22 + Math.sin(k * Math.PI) * 6.5; ap[i * 3 + 2] = -s; aq[i * 2] = big; aq[i * 2 + 1] = smoothK(k) * (1 - ava.fade); }
        ag.attributes.position.needsUpdate = ag.attributes.q.needsUpdate = true;
      }
    },
  };
  function smoothK(k) { return Math.min(1, k * 5) * Math.min(1, (1 - k) * 4); }
}
