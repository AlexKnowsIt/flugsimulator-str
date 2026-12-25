// Nahbereich: gestochen scharfe Strassen, Verkehr, parkende Autos, Laternen, Hecken und Baeume mit Detailstufe je Baum.
// Alles entsteht nur rund um die Kamera, damit die Bildrate gleich bleibt.
import * as THREE from './vendor/three.module.js';
const V2 = THREE.Vector2, V3 = THREE.Vector3;
/** Zeichnet Strassen und Flaechen von oben in eine Textur; das Gelaende blendet sie ein (premultipliziert, Farbe als Wurzel). */
const PLAN = {
  transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec3 nx; attribute vec4 k; uniform vec4 uView; uniform float uGrow, uPx; varying vec4 vA; varying vec3 vK; varying vec2 vP;
    void main(){ float hw = k.z / 20., city = step(1.5, k.y) * step(1.5, k.x) * step(k.x, 7.5), g = uGrow * city, w = hw > 0. ? hw + g + uPx : 0.; vec2 n = nx.xy / 8000.;
      vec2 p = position.xy + n * nx.z * w; vP = p; vA = hw > 0. ? vec4(nx.z * w, position.z, hw + g, hw) : vec4(dot(p, n) + nx.z / 1000., dot(p, vec2(-n.y, n.x)) - position.z, 1e3, 0.);
      vK = vec3(k.x, mod(k.y, 2.), uGrow > 0. ? 1. - city : 0.); gl_Position = vec4((p - uView.xy) / uView.z, 0., 1.); if (vK.z > .5) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform sampler2D uNoise; uniform vec2 uC; uniform float uGrow; varying vec4 vA; varying vec3 vK; varying vec2 vP;
    float band(float d, float w, float f){ return clamp((w - abs(d)) / f + .5, 0., 1.) * min(1., 2. * w / f); }
    void main(){
      float k = floor(vK.x + .5), x = vA.x, l = vA.y, hw = vA.w, f = max(length(vec2(dFdx(vP.x), dFdy(vP.y))) * .75, .02), a = clamp((vA.z - abs(x)) / f + .5, 0., 1.);
      vec2 w = vP + uC; float n = texture2D(uNoise, w / 1500.).r, m = texture2D(uNoise, w / 210.).g, g = texture2D(uNoise, w / 47.).b; vec3 c;
      if (uGrow > 0.) { c = vec3(.63, .62, .60) + (m - .5) * .06 - .05 * band(fract(l / 1.5) - .5, .04, f / 1.5); c = mix(c, vec3(.76), band(abs(x) - hw - .08, .14, f)); }
      else if (k < 8.5) {
        c = vec3(k < 1.5 ? .43 : k < 4.5 ? .455 : k < 7.5 ? .485 : .53) * vec3(1., 1., 1.015) + (n - .5) * .07 + (m - .5) * .05 + (g - .5) * .03;
        c -= .025 * band(abs(abs(x) - hw * .5) - .8, .3, .6); c = mix(c, vec3(.40), step(.93, texture2D(uNoise, floor(w / 7.) / 256.).r) * step(1.5, k) * .5);
        if (k > 6.5 && k < 7.5) c = vec3(.60, .55, .50) + (g - .5) * .1;
        float s = 0.; if (k < 1.5) { s = band(abs(x) - hw + .9, .13, f); if (vK.y > .5) s += band(abs(x) - hw * .3, .1, f) * step(fract(l / 18.), .34); else s += band(x, .1, f); }
        else if (k < 4.5) { s = band(x, .08, f) * step(fract(l / 9.), k < 3.5 ? .4 : .34) + (k < 3.5 ? band(abs(x) - hw + .35, .07, f) : 0.); }
        c = mix(c, vec3(.88), min(s, 1.) * .85);
      }
      else if (k < 9.5) { vec2 q = abs(fract(w / 1.6) - .5); c = vec3(.70, .66, .60) + (m - .5) * .07 + (g - .5) * .05 - .06 * smoothstep(.44, .5, max(q.x, q.y)) * step(f, .6); }
      else if (k < 10.5) { c = vec3(.56, .50, .48) + (m - .5) * .05; c = mix(c, vec3(.86), band(x, .05, f) * step(fract(l / 3.), .4)); }
      else if (k < 11.5) c = vec3(.68, .64, .57) + (m - .5) * .08 + (g - .5) * .05;
      else if (k < 12.5) { c = vec3(.56, .49, .38) + (m - .5) * .12; a *= .85; }
      else if (k < 13.5) c = vec3(.66, .63, .58) - .16 * band(fract(l / .8) - .5, .2, f / .8);
      else if (k < 14.5) { c = vec3(.62, .56, .45) + (m - .5) * .1; a *= .35 + .6 * band(abs(x) - .8, .42, f + .1); }
      else if (k < 15.5) { float z = band(abs(x) - 1.85, .09, f) * step(fract(l / .9), .55); c = vec3(.88); a *= z * .85; }
      else if (k < 21.5) { c = vec3(.47, .42, .37) + (m - .5) * .12 + (g - .5) * .08; c = mix(c, vec3(.36, .31, .27), band(fract(l / .65) - .5, .2, f / .65) * step(abs(x), 1.3) * .8); c = mix(c, vec3(.74, .72, .70), band(abs(x) - .72, .06, f)); }
      else if (k < 40.5) { c = vec3(.40, .50, .235) + (n - .5) * .07 + (m - .5) * .07 + (g - .5) * .05; a = .72; }
      else if (k < 41.5) { float h = floor(texture2D(uNoise, floor(w / .4) / 256.).g * 6.); c = h < 1. ? vec3(.70, .27, .29) : h < 2. ? vec3(.80, .68, .34) : h < 3. ? vec3(.60, .40, .60) : vec3(.34, .45, .22); c = mix(c, vec3(.47, .44, .29), clamp(f * 2. - .3, 0., .8)); }
      else if (k < 42.5) c = vec3(.22, .34, .37) + (m - .5) * .04;
      else if (k < 43.5) { c = vec3(.33, .52, .23) + (mod(floor(l / 5.5), 2.) - .5) * .035 + (m - .5) * .05; a = .45; }
      else if (k < 44.5) { vec2 q = abs(fract(w / 2.4) - .5); c = vec3(.735, .70, .635) + (m - .5) * .07 + (g - .5) * .04 - .06 * smoothstep(.46, .5, max(q.x, q.y)) * step(f, .7); }
      else { float t = mod(l, 16.), bay = step(t, 5.) + step(11., t); c = vec3(.50) + (n - .5) * .06 + (m - .5) * .05; c = mix(c, vec3(.84), min(1., band(fract(x / 2.5 + .5) - .5, .025, f / 2.5) * bay + band(t, .06, f)) * .8); }
      gl_FragColor = vec4(clamp(c, 0., 1.) * a, a);      // sRGB-nah gespeichert, das Gelaende rechnet zurueck
    }` };

export function createNear({ renderer, scene, Q, U, atmo, bMat, tMat, tDepth, crown, treeC, chunks, post, groundAt, groundU }) {
  const low = !!Q.low, high = Q.shadow > 2048, cfg = low ? { size: [380, 0], px: [1024, 0], Rn: 280, R1: 0, R2: 130, cars: 90, Rc: 420, max: 500 } : high ? { size: [420, 1500], px: [2048, 4096], Rn: 750, R1: 150, R2: 460, cars: 170, max: 6000 } : { size: [400, 1200], px: [2048, 2048], Rn: 560, R1: 100, R2: 330, cars: 110, max: 3500 };
  cfg.Rc ??= cfg.Rn; Object.assign(cfg, Q.near);      // der Film stellt groessere Umkreise ein
  const RG = Math.max(...cfg.size) * .8 + (low ? 260 : 420);

  // ---------- Bodenplan ----------
  const view = { value: new THREE.Vector4() }, uC = { value: new V2() }, plan = new THREE.Scene(), pcam = new THREE.OrthographicCamera(), grow = [0, 2.1, 0], uPx = { value: .1 };
  const pm = grow.map((g, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...PLAN, uniforms: { uView: view, uC, uPx, uGrow: { value: g }, uNoise: U.uNoise } })); m.frustumCulled = false; m.renderOrder = i; m.visible = false; plan.add(m); return m; });
  const rts = cfg.size.map((s, i) => s && Object.assign(new THREE.WebGLRenderTarget(cfg.px[i], cfg.px[i], { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: low ? 2 : 8 }), { at: new V2(1e9, 1e9), s, stale: true }));
  rts.forEach((t, i) => { groundU['uP' + i].value = t ? t.texture : groundU.uP0.value; groundU['uV' + i].value.set(0, 0, 0, 0); });
  const cc = new THREE.Color();
  const drawPlan = (t, x, z, i) => {
    const step = t.s / t.width * 8; t.at.set(Math.round(x / step) * step, Math.round(z / step) * step); t.stale = false; view.value.set(t.at.x - reg.cx, t.at.y - reg.cz, t.s / 2, 0); uPx.value = t.s / t.width;
    const a = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setClearColor(0, 0); renderer.setRenderTarget(t); renderer.render(plan, pcam); renderer.setRenderTarget(null); renderer.setClearColor(cc, a); groundU['uV' + i].value.set(t.at.x, t.at.y, 1 / t.s, 1);
  };

  // ---------- Autos ----------
  const car = (() => {      // Blick nach +x; Farbanteil w: 1 = Lack, 0 = feste Farbe
    const p = [], n = [], c = [], prism = (pts, z0, z1, col, k) => {      // Seitenprofil im Uhrzeigersinn, nach oben verjuengt
      const f = (a, b, d, e) => { const u = new V3().subVectors(b, a), v = new V3().subVectors(e, a), q = u.cross(v).normalize(); for (const o of [a, b, d, a, d, e]) { p.push(o.x, o.y, o.z); n.push(q.x, q.y, q.z); c.push(...col, k); } };
      const L = pts.map(([x, y], i) => new V3(x, y, z0[i])), R = pts.map(([x, y], i) => new V3(x, y, z1[i])), m = pts.length; for (let i = 0; i < m; i++) { const j = (i + 1) % m; f(L[i], L[j], R[j], R[i]); }
      for (let i = 1; i + 1 < m; i += 2) { const j = Math.min(i + 2, m - 1); f(R[0], R[i], R[i + 1], R[j]); f(L[0], L[j], L[i + 1], L[i]); } };
    const w = .9, z = (a, s) => a.map(q => q * s); prism([[-2.2, .35], [-2.2, .9], [2.2, .8], [2.2, .35]], z([1, 1, 1, 1], -w), z([1, 1, 1, 1], w), [1, 1, 1], 1);
    prism([[-1.9, .9], [-1.35, 1.42], [.45, 1.42], [1.15, .86]], z([.84, .72, .72, .84], -1), z([.84, .72, .72, .84], 1), [.05, .06, .075], 0); prism([[-1.3, 1.42], [-1.25, 1.47], [.4, 1.47], [.45, 1.42]], z([.7, .7, .7, .7], -1), z([.7, .7, .7, .7], 1), [1, 1, 1], 1);
    if (!low) for (const x of [-1.35, 1.4]) prism([[x - .33, .05], [x - .33, .62], [x + .33, .62], [x + .33, .05]], [-.92, -.92, -.92, -.92], [.92, .92, .92, .92], [.03, .03, .03], 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); return g;
  })();
  const PAINT = 'vec3 paint(float h){ return h < .24 ? vec3(.62) : h < .44 ? vec3(.035) : h < .62 ? vec3(.22, .23, .24) : h < .74 ? vec3(.42, .44, .46) : h < .84 ? vec3(.03, .09, .24) : h < .93 ? vec3(.38, .025, .02) : h < .97 ? vec3(.06, .16, .08) : vec3(.55, .32, .03); }';
  const carMat = atmo(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { key: 'car', vHead: `attribute vec4 aC, aI; attribute float aK; varying vec4 vC; varying vec3 vL; ${PAINT}`,
    vNormal: 'float cA = cos(aI.w), sA = sin(aI.w); vec3 objectNormal = vec3(cA * normal.x - sA * normal.z, normal.y, sA * normal.x + cA * normal.z);',
    vPos: 'float van = step(.88, fract(aK * 7.)), tall = 1. + van * .45; vec3 q0 = position * vec3(1. + van * .15, tall, 1. + van * .08); vec3 transformed = vec3(cA * q0.x - sA * q0.z, q0.y, sA * q0.x + cA * q0.z) + aI.xyz; vL = position; vC = vec4(mix(aC.rgb, paint(fract(aK)), aC.a), aK);',
    fHead: 'varying vec4 vC; varying vec3 vL;', fColor: 'diffuseColor.rgb = mix(vC.rgb, vec3(.6, .65, .72), uSnow * smoothstep(1.3, 1.45, vL.y) * .8);',
    fOut: `if (vC.a > 1. && vL.y > .55 && vL.y < .8 && abs(vL.z) > .45) { if (vL.x > 2.15) outgoingLight += vec3(1., .92, .75) * (.25 + 5. * uNight); else if (vL.x < -2.15) outgoingLight += vec3(.8, .02, .01) * (.3 + 2.5 * uNight); }` });
  const inst = (geo, mat, max, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const [k, n] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = !low; scene.add(m); return m; };
  const MP = low ? 0 : Math.round(cfg.Rn * 6), parked = inst(car, carMat, Math.max(MP, 1), { aI: 4, aK: 1 }), moving = inst(car, carMat, Math.max(cfg.cars, 1), { aI: 4, aK: 1 });
  const upload = (m, n) => { m.geometry.instanceCount = n; for (const k in m.geometry.attributes) { const a = m.geometry.attributes[k]; if (a.isInstancedBufferAttribute) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } };

  // Verkehr: Autos fahren Strassenzuege ab und biegen an deren Ende in den geradesten Anschluss
  let roads = [], ends = new Map(), total = 0; const fleet = [], key = (x, z) => Math.round(x / 2) + ',' + Math.round(z / 2), RATE = [5, 4, 3, 2.4, 1.5, .35, .5];
  const setRoads = T => {
    roads = []; ends = new Map(); total = 0;
    for (let i = 0; i < T.length;) { const k = T[i], f = T[i + 1], n = T[i + 2], P = T.subarray(i + 3, i + 3 + n * 2), S = new Float32Array(n); i += 3 + n * 2; for (let j = 1; j < n; j++) S[j] = S[j - 1] + Math.hypot(P[j * 2] - P[j * 2 - 2], P[j * 2 + 1] - P[j * 2 - 1]);
      const r = { k, one: f & 1, city: f & 2, n, P, S, L: S[n - 1] }; total += r.L * RATE[k]; r.sum = total; roads.push(r); for (const [e, d] of [[0, 1], [n - 1, -1]]) { if (r.one && d < 0) continue; const q = key(P[e * 2], P[e * 2 + 1]); (ends.get(q) || ends.set(q, []).get(q)).push([r, d]); } }
  };
  const dirAt = (r, d) => { const P = r.P, i = d > 0 ? 0 : r.n * 2 - 2, j = i + 2 * d, l = Math.hypot(P[j] - P[i], P[j + 1] - P[i + 1]) || 1; return [(P[j] - P[i]) / l, (P[j + 1] - P[i + 1]) / l]; };
  const place = (c, p) => { for (let t = 0; t < 12; t++) { const v = Math.random() * total, r = roads[(() => { let a = 0, b = roads.length - 1; while (a < b) { const m = a + b >> 1; roads[m].sum < v ? a = m + 1 : b = m; } return a; })()]; if (!r) return; c.r = r; c.d = r.one || Math.random() < .5 ? 1 : -1; c.s = Math.random() * r.L; const j = Math.min(r.n - 1, 1 + (Math.random() * (r.n - 1) | 0)) * 2, d = Math.hypot(r.P[j] - p.x, r.P[j + 1] - p.z); if (d < cfg.Rc * 1.5 && (c.on ? d > cfg.Rc * .5 : true)) break; } c.on = true; c.dir = null; };
  const drive = (p, dt) => {
    if (!roads.length) return; while (fleet.length < cfg.cars) { const c = { h: Math.random() + 1, v: .85 + Math.random() * .3, lane: Math.random() }; place(c, p); fleet.push(c); }
    const I = moving.geometry.attributes.aI.array, K = moving.geometry.attributes.aK.array; let n = 0;
    for (const c of fleet) {
      let r = c.r; c.s += c.d * c.v * dt * (r.k === 0 ? 30 : r.k === 1 ? 22 : r.k < 5 ? 13.5 : 8);
      if (c.s < 0 || c.s > r.L) { const e = c.d > 0 ? r.n * 2 - 2 : 0, back = dirAt(r, -c.d); let best = null, bs = -.2; for (const [q, d] of ends.get(key(r.P[e], r.P[e + 1])) || []) { if (q === r) continue; const u = dirAt(q, d), s = -(u[0] * back[0] + u[1] * back[1]) + Math.random() * .8; if (s > bs) { bs = s; best = [q, d]; } }
        if (best) { [c.r, c.d] = best; r = c.r; c.s = c.d > 0 ? 0 : r.L; } else place(c, p); r = c.r; }
      let j = 1; while (j < r.n - 1 && r.S[j] < c.s) j++; const t = (c.s - r.S[j - 1]) / (r.S[j] - r.S[j - 1] || 1), P = r.P, ux = (P[j * 2] - P[j * 2 - 2]) * c.d, uz = (P[j * 2 + 1] - P[j * 2 - 1]) * c.d, l = Math.hypot(ux, uz) || 1;
      const off = r.one ? (r.k < 1 ? (c.lane * 3 | 0) * 3.4 - 3.4 : r.k < 3 ? (c.lane < .5 ? -1.6 : 1.6) : 0) : [2.8, 2.6, 2.4, 2.2, 1.8, 1.1, 1.3][r.k], tx = P[j * 2 - 2] + (P[j * 2] - P[j * 2 - 2]) * t - uz / l * off, tz = P[j * 2 - 1] + (P[j * 2 + 1] - P[j * 2 - 1]) * t + ux / l * off;
      if (Math.hypot(tx - p.x, tz - p.z) > cfg.Rc * 1.7) { place(c, p); continue; }
      const a = Math.atan2(uz, ux); if (c.dir === null) { c.dir = a; c.x = tx; c.z = tz; } const da = Math.atan2(Math.sin(a - c.dir), Math.cos(a - c.dir)), g = Math.min(1, dt * 5); c.dir += da * g; c.x += (tx - c.x) * Math.min(1, dt * 9); c.z += (tz - c.z) * Math.min(1, dt * 9);
      I[n * 4] = c.x - moving.position.x; I[n * 4 + 1] = groundAt(c.x, c.z) + .05; I[n * 4 + 2] = c.z - moving.position.z; I[n * 4 + 3] = c.dir; K[n] = c.h;
      const hx = Math.cos(c.dir), hz = Math.sin(c.dir), f = ((p.x - c.x) * hx + (p.z - c.z) * hz) / (Math.hypot(p.x - c.x, p.y - I[n * 4 + 1], p.z - c.z) || 1); for (const g of [1, -1]) { const o = (n * 2 + (g < 0)) * 3, w = Math.min(1, Math.max(0, f * g + .25) * 1.6) * Math.min(1, Math.max(0, 6 - 4 * Math.hypot(p.x - c.x, p.z - c.z) / cfg.Rc)); bP[o] = I[n * 4] + hx * g * 2.3; bP[o + 1] = I[n * 4 + 1]; bP[o + 2] = I[n * 4 + 2] + hz * g * 2.3; bC.set(g > 0 ? [w, w * .93, w * .78] : [w * .8, w * .05, w * .03], o); } n++;
    }
    upload(moving, n); beams.geometry.setDrawRange(0, n * 2); beams.geometry.attributes.position.needsUpdate = beams.geometry.attributes.c.needsUpdate = true;
  };

  // ---------- Laternen, Hecken ----------
  const pole = new THREE.BufferGeometry(); { const A = new THREE.BoxGeometry(.16, 7.4, .16).translate(0, 3.7, 0).toNonIndexed(), B = new THREE.BoxGeometry(.9, .16, .3).translate(0, 7.4, 0).toNonIndexed(); for (const k of ['position', 'normal']) pole.setAttribute(k, new THREE.Float32BufferAttribute([...A.attributes[k].array, ...B.attributes[k].array], 3)); }
  const lampMat = atmo(new THREE.MeshLambertMaterial({ color: 0x8b9290 }), { key: 'pole', vHead: 'attribute vec3 aI;', vPos: 'vec3 transformed = position + aI;' }), lamps = inst(pole, lampMat, 1, { aI: 3 });
  const spark = (dy, size, far) => { const m = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: `attribute vec3 c; uniform float uNight; varying vec3 vA; void main(){ vec4 m = modelViewMatrix * vec4(position + vec3(0., ${dy}, 0.), 1.); float p = ${size}. / -m.z; vA = c * min(1., ${far ? 'pow(p / 2.5, .8)' : 'p'}) * uNight * exp(m.z / 7000.); gl_PointSize = clamp(p, 2.5, ${low ? 44 : 90}.); gl_Position = projectionMatrix * m; }`, fragmentShader: 'varying vec3 vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vA * (exp(-r * r * 7.) * .75 + smoothstep(.22, .06, r)) * step(r, 1.), 1.); }' })); m.frustumCulled = false; scene.add(m); return m; };
  const glow = spark('7.65', 3000, true), beams = spark('.75', 1500), bP = new Float32Array(cfg.cars * 6), bC = new Float32Array(cfg.cars * 6); for (const [k, a] of [['position', bP], ['c', bC]]) beams.geometry.setAttribute(k, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));      // Laternen; Scheinwerfer und Ruecklichter
  scene.remove(glow); const lights = []; let hedges = null;

  // ---------- Baeume: fein, mittel; die Kacheln zeigen im selben Kreis nichts ----------
  const lump = (() => {      // Krone aus mehreren Ballen plus Stamm
    const g = crown(2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = .93 + .13 * Math.sin(v.x * 5.3 + 1.7) * Math.sin(v.y * 4.7 + v.z * 5.1) + .07 * Math.sin(v.x * 11 + v.z * 9) * Math.cos(v.y * 12); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    const q = g.index ? g.toNonIndexed() : g, t = new THREE.CylinderGeometry(.07, .11, 1.2, 5, 1, true).translate(0, -1.45, 0).toNonIndexed(), o = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) o.setAttribute(k, new THREE.Float32BufferAttribute([...q.attributes[k].array, ...t.attributes[k].array], 3)); return o; })();
  const fineT = [R => inst(lump, tMat, R, { aT: 4 }), R => inst(crown(1), tMat, R, { aT: 4 })].map((f, i) => i || cfg.R1 ? f(i ? cfg.max : 900) : null); for (const m of fineT) if (m) { m.castShadow = !low; m.customDepthMaterial = tDepth; m.position.set(0, 0, 0); }
  const at = new V3(1e9, 0, 0), dirL = new V3(), fwd = new V3();
  const pickTrees = p => {
    const { R1, R2 } = cfg, cx = Math.round(p.x), cz = Math.round(p.z), A = fineT[0]?.geometry.attributes.aT.array, B = fineT[1].geometry.attributes.aT.array; let a = 0, b = 0, lim = R2;
    const y = p.y, near2 = [];
    for (const k of chunks.values()) { if (!k.td || Math.abs(k.ox - cx) > 640 + R2 || Math.abs(k.oz - cz) > 640 + R2) continue; near2.push(k); }
    // Reicht der Platz nicht (dichter Wald), schrumpft der Kreis, statt Baeume wegzulassen
    for (let t = 0; t < 4; t++) { a = b = 0; const l2 = lim * lim, q2 = R1 * R1; let full = false;
      for (const k of near2) { const T = k.td, ox = k.ox - cx, oz = k.oz - cz; for (let i = 0; i < T.length; i += 4) { const x = T[i] + ox, z = T[i + 2] + oz, d = x * x + z * z; if (d > l2) continue; const dy = T[i + 1] - y;
        if (A && d + dy * dy < q2 && a < 900) { const o = a++ * 4; A[o] = x; A[o + 1] = T[i + 1]; A[o + 2] = z; A[o + 3] = -T[i + 3]; } else if (b < cfg.max) { const o = b++ * 4; B[o] = x; B[o + 1] = T[i + 1]; B[o + 2] = z; B[o + 3] = -T[i + 3]; } else full = true; } if (full) break; }
      if (!full) break; if (t === 3) { a = b = lim = 0; } else lim *= .72; }
    if (fineT[0]) { upload(fineT[0], a); fineT[0].position.set(cx, 0, cz); } upload(fineT[1], b); fineT[1].position.set(cx, 0, cz); treeC.value.set(cx, cz, lim); at.copy(p);
  };

  // ---------- Bereich nachladen ----------
  let reg = null, busy = false, ready = false;
  return {
    start(L) {      // Laternen in Kacheln zu 1280 m, gemischt sortiert: so laesst sich in der Ferne ausduennen, ohne dass Strassen dunkel werden
      ready = true; const cells = new Map(); for (let i = 0; i < L.length; i += 3) { const k = Math.floor(L[i] / 1280) + ',' + Math.floor(L[i + 2] / 1280); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
      for (const l of cells.values()) {
        const p = new Float32Array(l.length * 3), c = new Float32Array(l.length * 3); for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } l.forEach((q, i) => { p.set(L.subarray(q, q + 3), i * 3); c.set([1, .72, .38], i * 3); });
        const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('c', new THREE.BufferAttribute(c, 3)), glow.material); m.geometry.computeBoundingSphere(); m.visible = false; scene.add(m); lights.push(m);
      }
    },
    get settled() { return ready && !busy && !!reg && !rts.some(t => t && t.stale); },
    reset() { busy = false; },
    treesChanged() { at.x = 1e9; },
    onNear(o) {
      busy = false; reg = o; uC.value.set(o.cx, o.cz);
      const pos = new THREE.BufferAttribute(o.F, 3), n = new THREE.BufferAttribute(o.S, 4), k = new THREE.BufferAttribute(o.T, 4), ix = new THREE.BufferAttribute(o.ind, 1), [c0, c1, c2] = o.cut;
      pm[0].geometry.dispose(); const sh = (from, cnt) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('nx', n); g.setAttribute('k', k); g.setIndex(ix); g.setDrawRange(from, cnt); return g; };
      pm[1].geometry.dispose(); pm[2].geometry.dispose(); pm[0].geometry = sh(0, c0); pm[1].geometry = sh(c0, c1 - c0); pm[2].geometry = sh(c0, c2 - c0); pm.forEach(m => { m.visible = true; }); for (const t of rts) if (t) t.stale = true;
      if (hedges) { scene.remove(hedges); hedges.geometry.dispose(); hedges = null; }
      if (o.m.ind.length) { const g = new THREE.BufferGeometry(), b = (A, s, z) => new THREE.BufferAttribute(A, s, z); g.setAttribute('position', b(o.m.pos, 4)); g.setAttribute('normal', b(o.m.nor, 4, true)); g.setAttribute('color', b(o.m.col, 4, true)); g.setAttribute('aB', b(o.m.aux, 2)); g.setIndex(b(o.m.ind, 1)); hedges = new THREE.Mesh(g, bMat); hedges.frustumCulled = false; hedges.scale.setScalar(.1); hedges.position.set(o.cx, 0, o.cz); hedges.receiveShadow = true; hedges.castShadow = !low; scene.add(hedges); }
      const nP = Math.min(o.cars.length / 5, MP), I = parked.geometry.attributes.aI.array, K = parked.geometry.attributes.aK.array; for (let i = 0; i < nP; i++) { const q = i * 5; I[i * 4] = o.cars[q] - o.cx; I[i * 4 + 1] = o.cars[q + 1] + .02; I[i * 4 + 2] = o.cars[q + 2] - o.cz; I[i * 4 + 3] = o.cars[q + 3]; K[i] = o.cars[q + 4] * .999; } parked.position.set(o.cx, 0, o.cz); upload(parked, nP);
      moving.position.set(o.cx, 0, o.cz); beams.position.copy(moving.position);
      const L = o.lamps, g = lamps.geometry; for (let i = 0; i < L.length; i += 3) { L[i] -= o.cx; L[i + 2] -= o.cz; } g.dispose(); g.setAttribute('aI', new THREE.InstancedBufferAttribute(L, 3)); g.instanceCount = low ? 0 : L.length / 3; lamps.position.set(o.cx, 0, o.cz);
      setRoads(o.traffic);
    },
    update(cam, dt) {
      const p = cam.position; cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const night = beams.visible = U.uNight.value > .03; for (const m of lights) { const b = m.geometry.boundingSphere, d = Math.max(0, p.distanceTo(b.center) - b.radius), f = Math.min(1, (low ? 400 : 1800) / d); m.visible = night && d < (low ? 6000 : 12000); m.geometry.setDrawRange(0, Math.ceil(m.geometry.attributes.position.count * f)); }
      if (Math.hypot(p.x - at.x, p.z - at.z) > (low ? 25 : 16) || Math.abs(p.y - at.y) > 25) pickTrees(p);
      if (!ready) return;
      if (!busy && (!reg || Math.hypot(p.x - reg.cx, p.z - reg.cz) > (low ? 160 : 230))) { busy = true; post({ t: 'near', x: Math.round(p.x + fwd.x * 90), z: Math.round(p.z + fwd.z * 90), R: RG, Rn: cfg.Rn, fine: !low }); }
      if (!reg) return;
      for (let i = 0; i < 2; i++) { const t = rts[i]; if (!t) continue; const x = p.x + fwd.x * t.s * .3, z = p.z + fwd.z * t.s * .3; if (t.stale || Math.hypot(x - t.at.x, z - t.at.y) > t.s * .09) { drawPlan(t, x, z, i); break; } }
      drive(p, dt);
    },
  };
}
