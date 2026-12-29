/* 풍경 : 하늘과 빛, 눈밭은 늘 있고, 나무·집·문은 길을 바꿀 때마다 새로 놓는다. 길마다 다른 볼거리는 places.js */
import * as THREE from 'three';
import { Kit, sheet, canvasTex } from './kit.js';
import { LEN, WALL, stage, center, half, land, ground, dir, iceEdge, PROPS, HOUSES, VILLAGE, RAMPS, SWEETS, STEPS, CUT, cutX, inCut, edgeOf, rng, clamp, lerp, smooth, noise } from './course.js';
import { prop, brush, glow, shape, parts, homeOf, mark } from './models.js';
import { PLACES } from './places.js';

const V = THREE.Vector3, col = c => new THREE.Color(c), KEYS = ['top', 'mid', 'hor', 'fog', 'sun', 'sky', 'gnd'];

export function buildWorld(scene) {
  const W = { time: { value: 0 }, px: { value: 600 } };
  const snowU = { w: { value: 0 }, b: { value: 0 }, g: { value: 1 } };
  let R = rng(77), root = null, DAY = [], ridges = [], zone = [], look = {}, place = {}; const SUN = new V();

  /* 하늘 : 별, 해와 달, 구름, 그리고 지평선 아래 바다 */
  const skyU = { top: { value: col('#fff') }, mid: { value: col('#fff') }, hor: { value: col('#fff') }, fog: { value: col('#fff') }, sunC: { value: col('#fff') }, sun: { value: new V(0, 1, 0) }, star: { value: 0 }, seaC: { value: col('#2f7fb8') }, sea: { value: 0 }, cloud: { value: 0 }, moon: { value: 0 }, t: W.time };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,fog,sunC,sun,seaC;uniform float star,sea,cloud,moon,t;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
      float h2(vec2 p){p=fract(p*vec2(.1031,.1097));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(hor,mid,smoothstep(.02,.3,y));c=mix(c,top,smoothstep(.16,.8,y));c=mix(fog,c,smoothstep(-.05,.1,y));
        float g=max(dot(n,sun),0.);
        if(cloud>0.&&y>.02){vec2 p=n.xz/(y+.16)*1.5+vec2(t*.006,40.);float f=vn(p)*.52+vn(p*2.2+3.)*.3+vn(p*4.7+9.)*.18,u=vn(p+sun.xz*.3)*.55+vn((p+sun.xz*.3)*2.2+3.)*.45;float k=smoothstep(.5,.72,f)*smoothstep(.03,.16,y)*cloud;c=mix(c,mix(vec3(1.),mix(fog,mid,.5)*.9,smoothstep(.4,.8,u)*.55),k);}
        c+=sunC*(pow(g,9.)*.22+pow(g,90.)*.35)*(1.-star*.8);c=mix(c,vec3(1.,.96,.86),smoothstep(.9988,.9993,g)*(1.-star)*(1.-moon));
        vec3 q=floor(n*170.);float s=step(.9965,h(q))*smoothstep(.12,.45,y);c+=s*star*(.4+.6*h(q+3.));
        if(moon*star>0.){float moon=moon*star;float m=smoothstep(.99925,.99942,g);c+=vec3(.5,.6,.9)*(pow(g,60.)*.16+pow(g,700.)*.4)*moon;c=mix(c,vec3(1.,.98,.9)-.13*vn(n.xy*160.),m*moon);}
        if(sea>0.&&y<.004){float v=max(-y,.0006);vec3 w=mix(mix(hor,seaC,.35),seaC,smoothstep(0.,.13,v));vec2 b=n.xz/v;float r=vn(b*vec2(.9,2.6)+t*.35);w+=(r-.5)*.07*smoothstep(0.,.05,v);
          float a=max(dot(normalize(n.xz),normalize(sun.xz)),0.);w+=sunC*pow(a,26.)*smoothstep(.55,.95,vn(b*vec2(5.,9.)+t*.8))*.8;c=mix(c,w,smoothstep(.003,-.001,y)*sea);}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  /* 먼 산 세 겹. 바다가 있으면 앞쪽은 트고 섬만 띄운다. city면 맨 앞은 불 켜진 아파트 */
  function ridge([r, h, f, k], i) {
    const city = look.city && i === 2, n = city ? 560 : 200, p = [], c = [], id = [], off = 34 - i * 4;
    for (let j = 0; j <= n; j++) {
      const a = j / n * Math.PI * 2, q = j % n / n * 200, x = Math.cos(a) * r, z = Math.sin(a) * r;
      let pk = h * (.55 + .5 * noise(q / 200 * f * 4 + i * 9, 3.3 + i) + .22 * noise(q / 200 * f * 14, 8 + i) + .1 * noise(q / 2.1, i)) + h * .25, lo = -220;
      if (look.sea) { const fr = Math.abs(((a - Math.PI * 1.5 + look.sea + Math.PI * 3) % (Math.PI * 2)) - Math.PI), o = smooth((fr - .75 + noise(q / 200 * 60, i * 3.3) * .16) / .5) ** 1.3, is = Math.max(0, noise(q / 200 * 34 + i * 7, 5.5) - .12) * (i === 2 ? 0 : 46 - i * 12); pk = lerp(off - 1.5 + is, pk, o); lo = lerp(off - 2, -220, o); }
      if (city) { const b = Math.floor(j / 4), u = noise(b * .73, 2.2), w = noise(b / 7, 9.1); pk = 16 + 26 * smooth(w * 1.4 + .3) * (.75 + .5 * u) + (j % 4 === 3 ? -14 : 0); }
      p.push(x, lo, z, x, lerp(lo, pk, .42 + (city ? .1 : 0)), z, x, pk, z); c.push(1, 1, 1, .5, .5, .5, 0, 0, 0);
      if (j < n) { const b = j * 3; for (const o of [0, 1]) id.push(b + o, b + o + 1, b + o + 3, b + o + 1, b + o + 4, b + o + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id);
    const u = { fog: skyU.fog, c: { value: col('#8aa') }, k: { value: k }, city: { value: city ? 1 : 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, side: THREE.DoubleSide, depthWrite: false, fog: false,
      vertexShader: 'attribute vec3 k;varying float t;varying vec3 w;void main(){t=k.x;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying float t;varying vec3 w;uniform vec3 fog,c;uniform float k,city;float h2(vec2 p){p=fract(p*vec2(.1031,.1097));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}void main(){
        float s=sin(w.x*.06+w.y*.11)*sin(w.z*.07-w.y*.09);vec3 m=mix(c,c*1.28+.06,smoothstep(.1,.5,s)*(1.-t));vec3 o=mix(m,fog,max(city>0.?t*.35:t,k));
        if(city>0.){float a=atan(w.z,w.x)*${(560 / (Math.PI * 2)).toFixed(3)};vec2 b=vec2(a*2.6,w.y*.62),i=floor(b),f=fract(b);float r=h2(i+7.),l=step(.44,r)*step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.75);o+=mix(vec3(1.,.72,.36),vec3(.75,.88,1.),step(.86,r))*l*(.25+.5*h2(i+3.))*smoothstep(-26.,6.,w.y)*step(1.,mod(i.x,10.4));}
        gl_FragColor=vec4(o,1.);
        #include <colorspace_fragment>
      }`,
    }));
    m.renderOrder = -9 + i; m.frustumCulled = false; m.userData.u = u; scene.add(m); return m;
  }

  scene.fog = new THREE.FogExp2('#fff', .0038);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 40, bottom: -40, near: 10, far: 220 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .06;
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1.5); scene.add(sun, sun.target, hemi);
  const lamp = new THREE.PointLight('#ffb061', 0, 34, 1.6); scene.add(lamp);
  /* ── 눈밭 ── */
  const snowTex = canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 420; i++) { // 바람이 만든 잔물결
      const x = R() * w, y = R() * w, l = 26 + R() * 90, h = 2 + R() * 6; g.fillStyle = `rgba(118,146,205,${.03 + R() * .075})`;
      for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { g.beginPath(); g.ellipse(x + dx, y + dy, l, h, (R() - .5) * .3, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(95,120,180,${.06 + R() * .16})`; g.beginPath(); g.arc(R() * w, R() * w, .6 + R() * 1.9, 0, 7); g.fill(); }
  }, true);
  snowTex.anisotropy = 8;
  const snowM = new THREE.MeshLambertMaterial({ map: snowTex, vertexColors: true });
  snowM.onBeforeCompile = s => {
    s.uniforms.uHor = skyU.hor; s.uniforms.uSunC = skyU.sunC; s.uniforms.uSun = skyU.sun; s.uniforms.uW = snowU.w; s.uniforms.uB = snowU.b; s.uniforms.uG = snowU.g; s.uniforms.uFg = skyU.fog;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform vec3 uHor,uSunC,uSun,uFg;uniform float uW,uB,uG;float h2(vec2 p){p=fract(p*vec2(.1031,.1097));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}')
      .replace('#include <opaque_fragment>', `{vec2 c=floor(vW.xz*19.);float r=h2(mod(c,911.));vec3 e=cameraPosition-vW;float ds=length(e);
        float gl=step(.991,r)*pow(abs(sin(r*917.+dot(normalize(e),vec3(23.,31.,17.))*2.)),26.);float ic=clamp((vColor.b-vColor.r)*2.6-.5,0.,1.);if(ic>0.){vec3 v=normalize(e);float wv=sin(vW.x*1.7+sin(vW.z*.31)*2.)*.012;vec3 rf=reflect(-v,normalize(vec3(wv,1.,wv*2.)));float fr=pow(1.-max(v.y,0.),3.);outgoingLight=mix(outgoingLight,mix(uHor,vec3(.42,.72,1.),.66)*.95,ic*(.12+fr*.62));outgoingLight+=uSunC*uG*ic*(pow(max(dot(rf,uSun),0.),26.)*.55+pow(max(dot(rf,uSun),0.),240.)*1.2);}
        outgoingLight+=gl*1.1*smoothstep(34.,12.,ds)*smoothstep(4.,9.,ds)*outgoingLight;
        if(uW>.02){float q=vn(vec2(vW.x*.13-uB,vW.z*.8+vW.x*.05))*.65+vn(vec2(vW.x*.3-uB*1.7,vW.z*2.1))*.35;outgoingLight=mix(outgoingLight,uFg*1.25,smoothstep(.45,.8,q)*uW*.75*smoothstep(75.,10.,ds));}}
        #include <opaque_fragment>`).replace('#include <map_fragment>', `#include <map_fragment>
        {float nd=length(cameraPosition-vW);float nk=smoothstep(15.,1.5,nd);if(nk>0.){vec3 d1=texture2D(map,vMapUv.yx*4.7+.31).rgb,d2=texture2D(map,vMapUv*13.1+.17).rgb;diffuseColor.rgb*=mix(vec3(1.),d1*d1*mix(vec3(1.),d2,.6)*1.12,nk*.8);}}`);
  };
  snowM.userData.keep = true;
  const near = [-9, -7.4, -5.8, -4.2, -2.6, -1, 1, 2.6, 4.2, 5.8, 7.4, 9], far = [10.6, 12.2, 14, 16.5, 19.5, 23, 28, 34, 42, 52, 66, 86, 112];
  const colsA = [...far.map(v => -v).reverse(), ...near, ...far];
  const colsB = [...far.slice(5).map(v => -v).reverse(), ...Array.from({ length: 38 }, (_, i) => -74 + i * 2.6), 28, 36, 48, 66, 90].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > .5);
  /* 논둑이 있는 길은 눈밭의 가로줄이 논둑의 굽은 선을 따라간다. 그래야 턱이 또렷하다 */
  const rowsOf = (s0, st) => {
    if (!STEPS.length) return Array.from({ length: 60 / st + 1 }, (_, j) => [s0 + j * st, null, 0]);
    const o = [], push = (s, q) => { if (s > s0 + .15 && s < s0 + 59.85) o.push([s, q, q ? 1 - smooth((Math.abs(s - q.s) - 3.6) / 10.4) : 0]); }, close = s => STEPS.reduce((a, q) => !a || Math.abs(q.s - s) < Math.abs(a.s - s) ? q : a, null);
    for (let j = 1; j < 20; j++) { const s = s0 + j * 3, q = close(s); if (Math.abs(q.s - s) > 3.9 || q.s - s > 3.3) push(s, q); }
    for (const q of STEPS) for (const d of [-3.2, -1.5, 0, .4, .9, 1.35, 2.4]) push(q.s + d, q);
    for (const s of [s0, s0 + 60]) { const q = close(s); o.push([s, q, 1 - smooth((Math.abs(s - q.s) - 3.6) / 10.4)]); }
    return o.sort((a, b) => a[0] - b[0]);
  };
  function snowfield() {
    const C = { pack: '#dfe9fb', pure: '#ffffff', ice: '#6fb6ea', rut: '#b9cbea', ...look.snow }, packed = col(C.pack), pure = col(C.pure), iceC = col(C.ice), rut = col(C.rut), T = new THREE.Color(), v = new V();
    const colsW = place.cols;
    for (let s0 = -140; s0 < LEN + 340; s0 += 60) {
      const cut = CUT && s0 + 60 > CUT.a - 6 && s0 < CUT.b + 6, cols = colsW ? colsW(0, half(s0 + 30)) : cut ? colsB : colsA, rows = rowsOf(s0, cut ? 2.5 : 3), p = [], n = [], c = [], uv = [], id = [], w = cols.length;
      for (const [sr, q, k] of rows) {
        const cx0 = center(sr);
        for (const o of colsW ? colsW(sr, half(sr)) : cols) {
          const s = q && k ? sr + (edgeOf(q, cx0 + o) - q.s) * k : sr, cx = center(s), hw = half(s), x = cx + o, y = land(x, s), e = .8, gx = land(x + e, s) - land(x - e, s), gs = land(x, s + e) - land(x, s - e);
          p.push(x, y, -s); v.set(-gx, 2 * e, gs).normalize(); n.push(v.x, v.y, v.z); uv.push(x / 8.5, s / 8.5);
          const on = Math.abs(o) < hw ? 1 - smooth((Math.abs(o) - hw + 2.5) / 2.5) : 0, onB = inCut(s) ? 1 - smooth((Math.abs(x - cutX(s)) - 3) / 2) : 0, ic = iceEdge(s);
          T.copy(pure).lerp(packed, Math.max(on, onB) * .85);
          if (ic > 0) T.lerp(iceC, on * ic * (.8 + .2 * noise(x / 5, s / 9)));
          else if (on > .4) T.lerp(rut, .4 * smooth(noise(x / .9, s / 60) * 2 - .5)); // 먼저 지나간 썰매 자국
          place.paint?.(T, x, s, o, Math.abs(o) - hw, v, q);
          c.push(T.r, T.g, T.b);
        }
      }
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; id.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id);
      const m = new THREE.Mesh(g, snowM); m.receiveShadow = true; m.userData.far = WALL ? 0 : 260; root.add(m);
    }
  }

  /* ── 놓는 연장 ── */
  const dm = new THREE.Object3D(), tint = new THREE.Color();
  const own = o => { o.own = true; return o; };
  const K = {
    get R() { return R; }, get root() { return root; }, col, skyU, W, own,
    add(geo, mat, x = 0, y = 0, s = 0, ry = 0, k = 1, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, -s); m.rotation.y = ry; m.scale.setScalar(k); m.castShadow = shadow; root.add(m); return m; },
    /* 같은 모양 여럿 : 길을 따라 chunk m씩 묶는다. 자리마다 {x, s, y, ry, rx, rz, k, c} */
    many(geo, list, { mat = prop, chunk = 120, shadow = true, tree = null, far = 0 } = {}) {
      const by = new Map(); for (const p of list) { const k = Math.floor(p.s / chunk); (by.get(k) || by.set(k, []).get(k)).push(p); }
      for (const q of by.values()) {
        const m = new THREE.InstancedMesh(geo, mat, q.length); m.castShadow = shadow; m.userData.tree = tree; m.userData.far = far;
        q.forEach((p, i) => { dm.position.set(p.x, p.y ?? land(p.x, p.s), -p.s); dm.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); Array.isArray(p.k) ? dm.scale.set(...p.k) : dm.scale.setScalar(p.k ?? 1); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); if (p.c) m.setColorAt(i, tint.set(p.c)); });
        m.computeBoundingSphere(); root.add(m);
      }
    },
    /* 땅에 덮는 천 */
    drape(w, l, x, s, lift, mat, nu = 6, nv = 8, turn = 0) { const c = Math.cos(turn), n = Math.sin(turn), m = new THREE.Mesh(sheet(nu, nv, (u, v) => { const a = u * w, b = v * l, X = x + a * c + b * n, S = s + b * c - a * n; return [X, ground(X, S) + lift, -S]; }), mat), a = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) a.push(i / nu, j / nv); m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(a, 2)); mat.side = THREE.DoubleSide; root.add(m); return m; },
    wires(list, color = '#3a3a4c') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }))); },
    sag(out, a, b, d, n = 8) { for (let j = 0; j < n; j++) for (const t of [j / n, (j + 1) / n]) out.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * d, lerp(a[2], b[2], t)); },
    sign: (text, bg, fg, em = '#40372c') => new THREE.MeshLambertMaterial({ map: canvasTex(1024, 192, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = fg; g.font = '900 118px "Malgun Gothic","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 8); }), emissive: em }),
    /* 빛나는 점 : 등불의 번짐. 안개를 덜 타서 멀리서도 보인다 */
    glows(list, size, color, { far = 1 } = {}) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: W.px, c: { value: col(color) }, z: { value: size }, f: { value: far } },
        vertexShader: 'uniform float px,z,f;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float d=-v.z;a=smoothstep(.6,5.,d)*exp(-d*.0045*f);gl_PointSize=clamp(px*z/d,2.,220.);gl_Position=projectionMatrix*v;}',
        fragmentShader: 'uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float k=pow(max(0.,1.-d),2.6)*.75+smoothstep(.22,.05,d)*.8;gl_FragColor=vec4(c*k*a,1.);\n#include <colorspace_fragment>\n}' }));
      m.frustumCulled = false; root.add(m); return m;
    },
  };

  /* ── 길 바꾸기 ── */
  function clear() {
    ridges.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); ridges = [];
    if (!root) return; scene.remove(root);
    root.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) if (m && !m.userData.keep) { if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); } }); root = null;
  }
  const markT = mark(), padT = canvasTex(128, 128, (g, w) => { const a = g.createRadialGradient(64, 64, 6, 64, 64, 62); a.addColorStop(0, 'rgba(255,190,90,.95)'); a.addColorStop(.7, 'rgba(255,150,50,.45)'); a.addColorStop(1, 'rgba(255,130,30,0)'); g.fillStyle = a; g.fillRect(0, 0, w, w); });
  const arrowT = canvasTex(128, 256, c => { c.fillStyle = 'rgba(255,120,20,.9)'; for (const o of [30, 110, 190]) { c.beginPath(); c.moveTo(20, o + 40); c.lineTo(64, o); c.lineTo(108, o + 40); c.lineTo(108, o + 62); c.lineTo(64, o + 22); c.lineTo(20, o + 62); c.fill(); } });
  const ringT = canvasTex(128, 128, c => { c.strokeStyle = 'rgba(255,196,80,1)'; c.lineWidth = 9; c.shadowColor = '#ff9a2e'; c.shadowBlur = 14; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.stroke(); });
  [markT, padT, arrowT, ringT].forEach(t => t.userData.keep = true);

  W.load = () => {
    clear(); root = new THREE.Group(); scene.add(root); look = stage.look; place = PLACES[stage.id] ?? {}; R = rng(stage.seed + 77);
    DAY = look.day.map(d => { const o = { fd: .0038, lamp: 0, ...d }; KEYS.forEach(k => o[k] = col(d[k])); return o; });
    SUN.set(...look.sun).normalize(); skyU.sun.value.set(...(look.disc ?? look.sun)).normalize(); skyU.sea.value = look.sea !== undefined ? 1 : 0; skyU.cloud.value = look.cloud ?? 0; snowU.g.value = look.glare ?? 1; snowU.w.value = 0; skyU.moon.value = look.moon ?? 0; if (look.seaC) skyU.seaC.value.set(look.seaC);
    ridges = (look.ridges ?? [[820, 96, 5, .32], [700, 62, 9, .5], [560, 26, 13, .74]]).map(ridge);
    snowfield();

    /* 나무와 바위 */
    const by = new Map(); W.soft = new Map(); for (const p of PROPS) (by.get(p.type) || by.set(p.type, []).get(p.type)).push(p);
    for (const [t, list] of by) {
      if (t === 'ghost') continue; // 눈에 보이지 않는 덩어리(트럭의 뒤쪽 따위)
      if (list[0].soft) { for (const p of list) W.soft.set(p, K.add(shape(t), prop, p.x, land(p.x, p.s) - .08, p.s, p.ry ?? R() * 7, p.k)); continue; }
      const big = { pine: 1.12, fir: 1.12, birch: 1.12 }[t] ?? 1, sway = { pine: .08, fir: .08, birch: .08, rock: .08, bamboo: .07 }[t] ?? 0;
      const at = list.map(p => ({ x: p.x, s: p.s, y: land(p.x, p.s) - .12, rx: (R() - .5) * sway, ry: p.ry ?? R() * 7, rz: (R() - .5) * sway, k: p.k * big, c: p.c }));
      for (const [geo, mat, close] of parts(t)) K.many(geo, at, { mat, tree: mat === close ? null : [mat, close], chunk: look.chunk ?? 120 });
    }

    /* 집, 감나무, 굴뚝 연기 */
    const chim = [];
    const home = (h, face) => { const H = homeOf(h.kind), y = land(h.x, h.hs) - .1, g = new THREE.Group(), b = new THREE.Mesh(H.body, prop), l = new THREE.Mesh(H.lit, glow.clone()); l.material.userData = {}; b.castShadow = true; g.add(b, l); g.position.set(h.x, y, -h.hs); g.rotation.y = face; root.add(g); g.updateMatrixWorld(); if (H.chim) chim.push(new V(...H.chim).applyMatrix4(g.matrixWorld)); return { g, lit: l }; };
    W.homes = HOUSES.map(h => { if (place.home) return place.home(K, h); const o = home(h, h.side > 0 ? -1.05 : 1.05); if (h.tree) { const x = h.x - h.side * 5.2, s = h.hs - 8; K.add(shape('persimmon'), prop, x, land(x, s), s, 0, 1.25); } return o; });
    VILLAGE.forEach(h => home(h, h.side > 0 ? -1.2 : 1.2));
    if (chim.length) {
      const n = 14, p = [], q = []; for (const c of chim) for (let i = 0; i < n; i++) { p.push(c.x, c.y, c.z); q.push(i / n + R() * .04, R()); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { t: W.time, fog: skyU.fog, px: W.px },
        vertexShader: 'attribute vec2 q;uniform float t,px;varying float a;void main(){float k=fract(q.x+t*.09);vec3 p=position+vec3(k*k*5.+sin(k*9.+q.y*6.)*.35,k*8.,k*2.);a=(1.-k)*smoothstep(0.,.12,k);vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=min(px*(.55+k*1.9)/-v.z,150.);gl_Position=projectionMatrix*v;}',
        fragmentShader: 'uniform vec3 fog;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(fog,vec3(1.),.5),a*.42*smoothstep(.5,.1,d));\n#include <colorspace_fragment>\n}',
      })); m.frustumCulled = false; root.add(m);
    }

    /* 배달 자리 */
    W.gates = HOUSES.map(h => {
      const g = new THREE.Group(), y = land(h.gx, h.s), a = new THREE.Mesh(shape('gateK'), prop), b = new THREE.Mesh(shape('gateL'), glow), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markT, transparent: true, fog: false, depthWrite: false }));
      a.castShadow = true; m.scale.set(2.3, 2.9, 1); m.position.y = 6.6; g.add(a, b, m); g.position.set(h.gx, y - .1, -h.s); g.scale.setScalar(h.gk); g.rotation.y = -Math.atan(dir(h.s)); root.add(g);
      return { g, m, pad: K.drape(3.4 * h.gk, 7, h.gx, h.s, .07, new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, map: padT })) };
    });

    /* 길가 깃대, 전봇대와 전깃줄 */
    if (look.stakes !== false) { const pts = []; for (let s = -60; s < LEN + 20; s += 16) for (const d of [-1, 1]) { const x = center(s) + d * (half(s) + .9); if (inCut(s) && Math.abs(x - cutX(s)) < 8) continue; pts.push({ x, s, ry: R() * .6 }); } if (CUT) for (let s = CUT.a + 45; s < CUT.b - 40; s += 14) for (const d of [-1, 1]) pts.push({ x: cutX(s) + d * 5.4, s, ry: R() * .6 }); K.many(shape('stake'), pts, { chunk: 200 }); }
    if (look.poles) {
      const at = []; for (let s = -100; s < LEN + 160; s += 44) { const d = look.poles(s); if (!d) continue; const x = center(s) + d * (half(s) + 4.6); at.push({ x, y: land(x, s), s, d }); }
      const w = []; at.forEach((p, i) => { const n = at[i + 1]; if (!n || n.d !== p.d || n.s - p.s > 50) return; for (const o of [-.85, 0, .85]) K.sag(w, [p.x + o, p.y + 7.88, -p.s], [n.x + o, n.y + 7.88, -n.s], 1.1); });
      K.many(shape('wirepole'), at, { chunk: 264 }); if (w.length) K.wires(w);
    }

    /* 도약대 : 다져 올린 눈과 통나무 */
    for (const r of RAMPS) {
      const g = sheet(8, 10, (u, v) => { const x = r.x + u * r.w / 2, s = r.s + (v + 1) / 2 * r.len * .999; return [x, ground(x, s) + .05, -s]; });
      root.add(Object.assign(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#cfe0fb', side: THREE.DoubleSide })), { receiveShadow: true }));
      const k = new Kit(), e = r.s + r.len, y = land(r.x, e), w = r.w - 1; for (let i = 0; i < Math.round(r.h / .42); i++) k.rod(.21, .21, w, i % 2 ? '#7b5238' : '#8d6144', { p: [r.x, y + .2 + i * .42, -e - .05], r: [0, 0, Math.PI / 2] }, 7);
      for (const d of [-1, 1]) k.rod(.06, .08, r.h + 2.6, '#6b4a35', { p: [r.x + d * (r.w / 2 + .1), y + r.h / 2 + .8, -e + .3] }, 5).box(.9, .5, .04, '#ffb52e', { p: [r.x + d * (r.w / 2 + .1) - d * .45, y + r.h + 1.8, -e + .3] });
      const m = new THREE.Mesh(k.build(), prop); m.castShadow = true; root.add(m);
      K.drape(1.7, 5, r.x, r.s - 7, .08, new THREE.MeshBasicMaterial({ map: arrowT, transparent: true, depthWrite: false }));
    }

    /* 군고구마 */
    { const g = shape('sweet'), hot = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a2408' }); W.sweets = SWEETS.map(p => { const o = new THREE.Group(), m = new THREE.Mesh(g, hot), r = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringT, transparent: true, depthWrite: false })); r.scale.setScalar(2.5); o.add(m, r); o.position.set(p.x, land(p.x, p.s) + 1.05, -p.s); o.userData.m = m; root.add(o); return o; }); }

    /* 출발점과 도착 문 */
    const arch = (s, text, bg, fg, lights) => {
      const c = center(s), w = half(s) + .6, y = land(c, s), k = new Kit(), l = new Kit(), g = new THREE.Group();
      for (const d of [-1, 1]) { k.rod(.2, .27, 7, '#5b3a29', { p: [d * w, 3.2, 0] }, 8).ball(.42, '#f4f7ff', { p: [d * w, 6.75, 0], s: [1, .7, 1] }); k.box(.12, 1.3, .12, '#5b3a29', { p: [d * w, 7.2, 0] }).box(.85, .13, .16, '#caa36a', { p: [d * w, 7.95, 0] }).add(new THREE.ConeGeometry(.1, .34, 4), '#caa36a', { p: [d * w - .55, 7.98, 0], r: [0, 0, 1.4] }); } // 솟대 오리
      k.rod(.14, .14, w * 2, '#5b3a29', { p: [0, 6.1, 0], r: [0, 0, Math.PI / 2] }, 6);
      if (lights) for (let i = 0; i < 11; i++) { const u = i / 10 * 2 - 1; l.rod(.24, .24, .32, i % 2 ? '#ff4a3d' : '#3f7bff', { p: [u * w * .93, 5.5, 0] }, 8).rod(.17, .17, .26, '#ffe08a', { p: [u * w * .93, 5.26, 0] }, 8); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, .14), K.sign(text, bg, fg)); b.position.set(0, 6.6, .12); if (lights) { b.material.emissiveMap = b.material.map; b.material.emissive.set('#b0b0b0'); }
      const m = new THREE.Mesh(k.build(), prop); m.castShadow = true; g.add(m, b); if (lights) g.add(new THREE.Mesh(l.build(), glow)); g.position.set(c, y, -s); root.add(g); return g;
    };
    arch(3, look.start, '#3a2b22', '#ffe9c2', false); arch(LEN, look.goal ?? '도착', '#a92a2a', '#fff3d6', true);

    W.live = place.build?.(K) ?? null;
    /* 안개에 묻혀 보이지 않는 것은 그리지 않는다 */
    zone = []; for (const o of root.children) { if (!o.geometry && !o.isGroup) continue; const b = new THREE.Box3().setFromObject(o); if (o.frustumCulled === false || b.max.z - b.min.z > 400) continue; zone.push([o, -b.max.z - (o.userData.far || 0), -b.min.z]); }
  };

  /* ── 달리는 동안 : 거리에 따라 하늘과 빛이 바뀐다 ── */
  const now = scene.fog;
  W.update = (s, cam, sx, sy, dt, g) => {
    W.time.value += dt; let i = 0; while (i < DAY.length - 2 && s > DAY[i + 1].s) i++; const A = DAY[i], B = DAY[i + 1], t = clamp((s - A.s) / (B.s - A.s)), mix = (o, k) => o.copy(A[k]).lerp(B[k], t);
    mix(skyU.top.value, 'top'); mix(skyU.mid.value, 'mid'); mix(skyU.hor.value, 'hor'); mix(skyU.fog.value, 'fog'); mix(skyU.sunC.value, 'sun'); skyU.star.value = lerp(A.star, B.star, t); now.color.copy(skyU.fog.value); now.density = lerp(A.fd, B.fd, t);
    mix(sun.color, 'sun'); sun.intensity = lerp(A.si, B.si, t); mix(hemi.color, 'sky'); mix(hemi.groundColor, 'gnd'); hemi.intensity = lerp(A.hi, B.hi, t);
    const veil = clamp((now.density - .0038) / .006); sky.position.copy(cam.position); ridges.forEach((m, j) => { m.position.copy(cam.position); m.position.y -= 34 - j * 4; const u = m.userData.u; u.c.value.copy(skyU.top.value).lerp(skyU.fog.value, .25).multiplyScalar(.62 + j * .08); u.k.value = lerp((look.ridges ?? RK)[j][3], 1, veil); });
    const q = 72 / 1024 * 4, X = Math.round(sx / q) * q, Y = Math.round(sy / q) * q, Z = Math.round((-s - 20) / q) * q; sun.target.position.set(X, Y, Z); sun.position.set(X, Y, Z).addScaledVector(SUN, 110);
    /* 등불이 어두워질수록 눈밭을 비춘다 */
    const dusk = lerp(A.lamp, B.lamp, t); let best = null, bd = 60; for (const h of HOUSES) { const d = Math.abs(h.s - s - 8); if (d < bd) { bd = d; best = h; } }
    if (best) { lamp.position.set(best.gx, land(best.gx, best.s) + 3.4 * best.gk, -best.s); lamp.intensity = (14 + dusk * 42) * (1 - bd / 60) * (look.noon ? .25 : 1); } else if (s > LEN - 80) { lamp.position.set(center(LEN), land(center(LEN), LEN) + 5, -LEN); lamp.intensity = 80 * dusk; } else lamp.intensity = 0;
    const T = W.time.value; W.gates.forEach(g => { if (g.m.visible) g.m.position.y = 6.6 + Math.sin(T * 3.4) * .28; }); W.sweets.forEach((o, j) => { o.userData.m.rotation.y = T * 2.2 + j; });
    if (g) { snowU.w.value += (Math.min(1, Math.abs(g.wind) / 9) - snowU.w.value) * Math.min(1, dt * 6); snowU.b.value += g.wind * dt * .16; }
    W.live?.(s, T, dt, g, lamp);
  };
  const RK = [[0, 0, 0, .32], [0, 0, 0, .5], [0, 0, 0, .74]];
  W.fresh = () => { for (const [p, m] of W.soft) m.visible = !p.gone; };
  W.cull = (s, behind) => { const reach = Math.min(430, 1.75 / now.density); for (const [o, a, b] of zone) { o.visible = b > s - behind && a < s + reach; if (o.userData.tree) o.material = o.userData.tree[b > s - 8 && a < s + 12 ? 1 : 0]; } };
  W.fogColor = skyU.fog.value; W.sun = sun; W.stats = () => ({ root: root.children.length, zone: zone.length });
  return W;
}
