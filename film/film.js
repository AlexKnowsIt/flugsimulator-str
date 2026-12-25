// Weihnachtsfilm: gerendert von render.js. Nur der Autoverkehr laeuft von Bild zu Bild weiter, deshalb gehoert jede Einstellung ganz in einen Lauf.
import * as THREE from '../js/vendor/three.module.js';
import { createWorld, atmo, U } from '../js/world.js';
import { buildLandmarks, buildXmas } from '../js/landmarks.js';
import { buildSleigh } from '../js/sleigh.js';
const P = new URLSearchParams(location.search), W = +P.get('w') || 1080, HH = +P.get('h') || 1350, D = Math.PI / 180, V3 = THREE.Vector3;
const v = (x, n, y) => new V3(x, y, -n), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ss = (a, b, t) => THREE.MathUtils.smootherstep(t, a, b), R = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true, reversedDepthBuffer: true });
renderer.setSize(W, HH); renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / HH, .4, 90000); scene.add(cam);
const world = await createWorld(renderer, scene, { shadow: 0, sr: 1100, view: 14000, hi: 3600, lod: 1.6, fine: 1000, near: { size: [440, 1700], px: [4096, 4096], Rn: 950, Rc: 950, R1: 170, R2: 600, cars: 2600, max: 9000 } }, () => {});
world.U = U; const kit = buildLandmarks(world, scene), sleigh = buildSleigh(atmo), fest = buildXmas(world, kit); scene.add(sleigh.group, fest); fest.visible = true;
{ // Gesicht fuer die Nahaufnahme
  const dot = (r, c, x, y, z, sx = 1, sy = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), atmo(new THREE.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: .12, shininess: 60 }), { key: 'plane' })); m.position.set(x, y, z); m.scale.set(sx, sy, .7); sleigh.group.add(m); };
  for (const q of [-1, 1]) { dot(.03, 0x1b1210, q * .085, 1.965, -.425, 1, 1.2); dot(.045, 0xf6f4f0, q * .09, 2.022, -.412, 1.35, .4); dot(.05, 0xe08a78, q * .145, 1.905, -.385); dot(.075, 0xffffff, q * .065, 1.86, -.45, 1.3, .55); } dot(.045, 0xe08070, 0, 1.915, -.455);
}
const lantern = new THREE.PointLight(0xffb870, 0, 60, 1.2); scene.add(lantern);      // warmes Licht nur fuer das Gespann (steht nah an der Kamera)

// ---------- Einstellungen: Schnitte liegen auf Takten zu 1,2 s ----------
const curve = (...p) => { const c = new THREE.CatmullRomCurve3(p.map(q => v(...q)), false, 'centripetal'); c.arcLengthDivisions = 600; return u => c.getPointAt(clamp(u, 0, 1)); };
const path = (pts, u0 = .15, u1 = .85) => { const c = curve(...pts); return (t, L) => c(lerp(u0, u1, t / L)); };
const T0 = v(17, -1587, 0), pod = 481 + 150;
const ring = (a0, w, r, y0, vy) => t => { const a = a0 + w * t; return new V3(T0.x + Math.sin(a) * r, y0 + vy * t, T0.z - Math.cos(a) * r); };
// Kamera relativ zum Schlitten: seitlich, hoch, vorn (Meter, wird mit der Groesse des Schlittens skaliert)
const rig = (a, b, la = [0, 1, -7], lb = la) => (t, L, p, q, k) => { const e = ss(0, L, t); const o = new V3(...a).lerp(new V3(...b), e), l = new V3(...la).lerp(new V3(...lb), e); return [o.multiplyScalar(k).applyQuaternion(q).add(p), l.multiplyScalar(k).applyQuaternion(q).add(p)]; };
const SHOTS = [
  { a: 0, b: 2.4, hour: 16.15, k: 2, fov: 56, fly: path([[180, 14090, 395], [300, 14260, 352], [404, 14376, 345], [470, 14480, 352], [560, 14640, 390]], .33, .64),
    cam: t => [v(352 + t * 7, 14246 + t * 9, 314 + t * 7), v(404, 14376, 322 + t * 3)] },
  { a: 2.4, b: 4.8, hour: 16.3, k: 2, fov: 62, fly: path([[420, 14760, 420], [404, 14600, 362], [398, 14490, 338], [398, 14380, 350], [400, 14200, 400]], .2, .62),
    cam: t => [v(424 - t * 5, 14398 + t * 5, 307 + t * 3), v(396, 14520, 322 + t * 1.5)] },
  { a: 4.8, b: 9.6, hour: 16.62, k: 2.2, fov: 55, fly: ring(1.2, .84, 76, pod - 40, 13), cam: t => { const a = (205 + t * 9) * D; return [new V3(T0.x + Math.sin(a) * 262, pod - 14 + t * 9, T0.z - Math.cos(a) * 262), new V3(T0.x, pod - 6 + t * 2, T0.z)]; } },
  { a: 9.6, b: 14.4, hour: [16.62, 17.05], k: 1, fov: 58, fly: path([[-20, -260, 372], [-130, 80, 330], [-270, 380, 304], [-440, 600, 298], [-600, 760, 300], [-780, 960, 318]], .12, .74), cam: rig([2.5, 8, 18], [-3, 6.4, 15], [0, 0, -14]) },
  { a: 14.4, b: 16.8, hour: 17.1, k: 1.5, fov: 60, fly: path([[-420, 560, 345], [-600, 760, 322], [-745, 915, 311], [-880, 1075, 322], [-1050, 1280, 380]], .47, .675), cam: t => [v(-880 + t * 8, 1050 - t * 12, 291 + t * 2), v(-690 - t * 30, 830 + t * 40, 300 + t * 5)] },
  { a: 16.8, b: 19.2, hour: 17.1, k: 1, fov: 40, fly: path([[-560, 1420, 322], [-720, 1140, 312], [-860, 900, 312], [-980, 720, 322]], .12, .40), cam: rig([-4.6, 3.0, -6.4], [-3.4, 2.7, -4.6], [0, 1.45, -.6], [0, 1.6, -.2]) },
  { a: 19.2, b: 21.6, hour: 17.15, k: 1.5, fov: 56, fly: path([[-960, 470, 300], [-925, 600, 303], [-885, 760, 335], [-850, 930, 400], [-820, 1120, 500]], .29, .60), cam: t => [v(-925, 610 - t * 10, 292 + t * 3), v(-880, 900 + t * 40, 335 + t * 34)] },
  { a: 21.6, b: 28.8, hour: 17.2, k: 3.4, fov: 48, end: true, fly: t => { const u = (t + .4) / 2.3; return v(-960 + u * 380, -790 + u * 30, 634 + Math.sin(u * 3.1) * 16 + Math.max(0, u - 1) * 40); }, cam: t => [v(-760, -1120, 560 + t * 1.5), v(-760, 0, 622 + t * 1.2)] },
];
const shotAt = t => SHOTS.find(s => t < s.b - 1e-6) || SHOTS.at(-1);
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
function pose(s, t) {                    // Lage aus der Flugbahn: Kurs, Steigung, Querneigung aus der Kurve
  const L = s.b - s.a, h = .12, a = s.fly(t - h, L), p = s.fly(t, L), b = s.fly(t + h, L), d0 = p.clone().sub(a), d1 = b.clone().sub(p), d = b.clone().sub(a), hd = q => Math.atan2(q.x, -q.z);
  let w = hd(d1) - hd(d0); w = Math.atan2(Math.sin(w), Math.cos(w)) / h; return { p, q: new THREE.Quaternion().setFromEuler(eul.set(Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.sin(t * 2.6) * .015, -hd(d), -clamp(w * .55, -.6, .6) + Math.sin(t * 1.9) * .03)) };
}

// ---------- Funken ----------
const pts = (n, size) => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: size * HH / 1350 }, lo: { value: 1.6 * HH / 1350 } }, vertexShader: 'attribute float a; uniform float k, lo; varying float A; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); float s = k / -m.z; A = a * min(1., s / lo + .25); gl_PointSize = a <= 0. ? 0. : clamp(s, lo, 26.); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float A; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .62, .22), vec3(1., .93, .75), smoothstep(.5, 0., r)) * A * smoothstep(1., 0., r), 1.); }' }));
  m.frustumCulled = false; return { m, p, a, g };
};
const N = 5200, LIFE = 2.6, trail = pts(N, 330); scene.add(trail.m);
const stars = pts(700, 1); stars.m.renderOrder = 1; scene.add(stars.m); for (let i = 0; i < 700; i++) { const a = R(i) * 6.283, e = .07 + Math.pow(R(i + .5), 1.3) * 1.3; stars.p.set([Math.sin(a) * Math.cos(e) * 5e4, Math.sin(e) * 5e4, Math.cos(a) * Math.cos(e) * 5e4], i * 3); }
function sparks(s, t) {
  trail.m.material.uniforms.k.value = 330 * HH / 1350 * (s.end ? 4 : 1);
  stars.m.position.copy(cam.position); for (let i = 0; i < 700; i++) stars.a[i] = Math.max(0, U.uNight.value - .35) * (.5 + 3.2 * R(i + .9) ** 4) * (.85 + .15 * Math.sin(i + t * 4)); stars.g.attributes.a.needsUpdate = true;
  const rate = N / LIFE, i0 = Math.ceil((t - LIFE) * rate), k = s.k; let j = 0;
  for (let i = i0; j < N; i++, j++) {
    const te = i / rate, age = t - te, id = i + 1e5; if (age < 0 || te < -LIFE) { trail.a[j] = 0; continue; }
    const { p, q } = poseCache(s, te), o = new V3((R(id) - .5) * 1.7, R(id + .3) * 1.1 - .3, 1.9 + R(id + .7)).multiplyScalar(k).applyQuaternion(q).add(p), sp = .35 + age * .75;
    trail.p[j * 3] = o.x + (R(id + .1) - .5) * sp * k * 1.5; trail.p[j * 3 + 1] = o.y + (R(id + .2) - .5) * sp * k - age * age * 1.1; trail.p[j * 3 + 2] = o.z + (R(id + .4) - .5) * sp * k * 1.5;
    trail.a[j] = Math.pow(1 - age / LIFE, 1.6) * (.45 + .55 * Math.sin(id * 3.3 + t * (9 + R(id) * 14))) * 1.3;
  }
  trail.g.attributes.position.needsUpdate = trail.g.attributes.a.needsUpdate = true;
}
let pcS, pc; const poseCache = (s, t) => { if (pcS !== s) { pcS = s; pc = new Map(); } const f = t * 60, i = Math.floor(f), get = i => { let r = pc.get(i); if (!r) pc.set(i, r = pose(s, i / 60)); return r; }; const a = get(i), b = get(i + 1); return { p: a.p.clone().lerp(b.p, f - i), q: a.q }; };

// ---------- Schriftzug: Funken rieseln aus der Spur in die Buchstaben ----------
const Z = 100, vh = 2 * Z * Math.tan(24 * D), vw = vh * W / HH, wide = W > HH, TX = wide ? 1920 : 1080, TY = Math.round(TX * HH / W);
const card = document.createElement('canvas'); card.width = TX; card.height = TY; const cx = card.getContext('2d'); cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic';
await document.fonts.load('500 100px "Inter Display"').catch(() => {});
const LINES = wide ? [['Frohe Weihnachten', 168, .45]] : [['Frohe', 160, .375], ['Weihnachten', 160, .495]];
cx.shadowBlur = 0; for (const [s, z, y] of LINES) { cx.font = `500 ${z}px "Inter Display"`; cx.letterSpacing = '-2px'; cx.fillText(s, TX / 2, y * TY); }
const px = cx.getImageData(0, 0, TX, TY).data, cand = []; for (let y = 0; y < TY; y += 2) for (let x = 0; x < TX; x += 2) if (px[(y * TX + x) * 4 + 3] > 128) cand.push([x / TX, y / TY]);
const M = 9000, text = pts(M, 430); cam.add(text.m); const target = Array.from({ length: M }, (_, i) => cand[Math.floor(R(i + .5) * cand.length)]);
const tex = new THREE.CanvasTexture(card); tex.colorSpace = THREE.SRGBColorSpace; const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, color: 0xfff3dc }), plate = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh), mat); plate.position.z = -Z; const wipe = { value: new Float32Array(32) }; mat.onBeforeCompile = q => { q.uniforms.wipe = wipe; q.fragmentShader = 'uniform float wipe[32];\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat wx = clamp(vMapUv.x, 0., 1.) * 31.; int wi = int(min(wx, 30.)); diffuseColor.a *= mix(wipe[wi], wipe[wi + 1], wx - float(wi));'); }; plate.renderOrder = 9; cam.add(plate); text.m.renderOrder = 10; text.m.material.depthTest = false;
function letters(s, t) {
  text.m.visible = plate.visible = !!s.end; if (!s.end) return;
  const sx = [], pr = new V3(); for (let i = 0; i <= 60; i++) { const te = -.7 + i / 60 * 3.3; pr.copy(s.fly(te, 1)).project(cam); sx.push([pr.x / 2 + .5, .5 - pr.y / 2, te]); }
  const when = x => { for (const q of sx) if (q[0] >= x) return q; return sx.at(-1); };
  for (let i = 0; i < M; i++) {
    const [x, y] = target[i], [, y0, te] = when(x - .06 * R(i)), t0 = te + .04 + R(i + .2) * .25, u = clamp((t - t0) / (.5 + R(i + .8) * .4), 0, 1), e = 1 - Math.pow(1 - u, 3), w = (1 - e);
    const X = x + Math.sin(i + u * 5) * .035 * w + (1 - e) * (R(i + .4) - .5) * .07, Y = lerp(y0, y, e);
    text.p[i * 3] = (X - .5) * vw; text.p[i * 3 + 1] = (.5 - Y) * vh; text.p[i * 3 + 2] = -Z;
    const tw = .5 + .5 * Math.sin(i * 7.7 + t * (3 + R(i) * 5)); text.a[i] = t < t0 ? 0 : u < 1 ? 1.25 : lerp(.8, .07, ss(.2, 1.3, t - t0)) * tw;
  }
  text.g.attributes.position.needsUpdate = text.g.attributes.a.needsUpdate = true; for (let i = 0; i < 32; i++) wipe.value[i] = ss(.5, 1.05, t - when(i / 31)[2]) * .97;
}

// ---------- Ein Bild ----------
let lastHour, lastT = 0;
function setup(T) {
  const s = shotAt(T), t = T - s.a, L = s.b - s.a, hour = Array.isArray(s.hour) ? lerp(...s.hour, ss(.3, L * .75, t)) : s.hour; if (hour !== lastHour) world.setTime(lastHour = hour, true);
  const { p, q } = pose(s, t), G = sleigh.group; G.position.copy(p); G.quaternion.copy(q); G.scale.setScalar(s.k); const [c, l] = s.cam(t, L, p, q, s.k);
  c.y = Math.max(c.y, world.surfAt(c.x, c.z) + 3); cam.fov = s.fov; cam.updateProjectionMatrix(); cam.position.copy(c); cam.lookAt(l); lantern.position.set(1.5, 6, 3).multiplyScalar(s.k).applyQuaternion(q).add(p).lerp(c, .35); lantern.distance = 45 * s.k; lantern.intensity = 5 * s.k * (.5 + U.uNight.value); return { s, t };
}
window.film = {
  SHOTS, W, HH, cam, sleigh, world, length: 28.8,
  async warm(T) { let same = 0, n = -1; setup(T); for (let i = 0; i < 700 && same < 25; i++) { world.update(cam, .2); await new Promise(r => setTimeout(r, 12)); same = world.ready === n && world.settled ? same + 1 : 0; n = world.ready; } renderer.render(scene, cam); return n; },
  draw(T) { const { s, t } = setup(T), dt = clamp(T - lastT, 0, .1); sleigh.update({ throttle: .75, speed: 0 }, T - lastT); lastT = T; sparks(s, t); world.update(cam, dt); U.uTime.value = 100 + T; cam.updateMatrixWorld(); letters(s, t); renderer.render(scene, cam); },
};
