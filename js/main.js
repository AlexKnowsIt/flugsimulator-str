// Flug, Kamera, Anzeigen und Eingaben.
import * as THREE from './vendor/three.module.js';
import { createWorld, atmo, H, U } from './world.js';
import { buildLandmarks, buildXmas, SIGHTS } from './landmarks.js';
import { buildPlane } from './plane.js';
import { buildSleigh } from './sleigh.js';
const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, D = Math.PI / 180;
const store = { get: (k, d) => { try { return localStorage.getItem('str.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('str.' + k, v); } catch { /* privater Modus */ } } };

const coarse = matchMedia('(pointer:coarse)').matches, qn = store.get('q', coarse ? 'low' : 'mid');
const Q = { low: { low: true, shadow: 0, sr: 900, view: 7000, hi: 1500, lod: .6, dpr: 1 }, mid: { shadow: 2048, sr: 1100, view: 14000, hi: 2600, lod: 1, dpr: 1.25 }, high: { shadow: 4096, sr: 1700, view: 22000, hi: 3600, lod: 1.5, dpr: 2 } }[qn] || {};
$('qual').value = qn; $('qual').onchange = e => { store.set('q', e.target.value); location.reload(); };
$('inv').checked = store.get('inv', '0') === '1'; $('inv').onchange = e => store.set('inv', e.target.checked ? '1' : '0');

const fail = m => { $('msg').textContent = m; };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', reversedDepthBuffer: true }); } catch { fail('Dieser Browser kann kein WebGL 2. Bitte einen aktuellen Chrome, Edge, Firefox oder Safari verwenden.'); throw Error('WebGL fehlt'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
if (Q.shadow) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .4, 90000);
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, Q.dpr)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 72 : 52; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const world = await createWorld(renderer, scene, Q, p => { if (p < 0) return fail('Die Stadt konnte nicht aufgebaut werden. Bitte einen aktuellen Browser verwenden.'); $('load').firstElementChild.style.width = p * 100 + '%'; }).catch(e => { console.error(e); fail(location.protocol === 'file:' ? 'Bitte über einen lokalen Webserver öffnen, siehe README.' : 'Die Stadtdaten konnten nicht geladen werden. Bitte neu laden.'); throw e; });
world.U = U; const kit = buildLandmarks(world, scene), propeller = buildPlane(atmo); propeller.dist = 20; propeller.eye = [-.24, .66, -.02]; scene.add(propeller.group);
let plane = propeller, sleigh = null, fest = null, xmas = false;      // Schlitten und Weihnachtsmarkt entstehen erst bei Bedarf

// ---------- Flugzustand ----------
const s = { p: new THREE.Vector3(), head: 0, bank: 0, ptch: 0, speed: 52, throttle: .6, roll: 0, pitch: 0, yaw: 0, vs: 0, y: 0 };
const cs = { view: 0, yaw: 0, pit: 0, dist: 20, idle: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), snap: true };
let running = false, paused = false, hour = 14, labels = store.get('lab', '1') === '1';
function goto([, x, n, , dist, from, h], cut = true) {      // von `from` aus anfliegen, Blick zum Ziel
  const a = from * D, px = x + Math.sin(a) * dist, pz = -n - Math.cos(a) * dist;
  let top = world.groundAt(x, -n) + h; for (let i = 0; i <= 10; i++) top = Math.max(top, world.surfAt(lerp(px, x, i / 10), lerp(pz, -n, i / 10)) + 90);
  s.p.set(px, top, pz); s.head = (a + Math.PI) % (2 * Math.PI); s.bank = s.ptch = 0; s.speed = 50; s.throttle = .55; cs.snap = cut; cs.yaw = cs.pit = 0;
}
function fly(dt) {
  const k = input(dt); s.roll += (k.roll - s.roll) * Math.min(1, dt * 5); s.pitch += (k.pitch - s.pitch) * Math.min(1, dt * 4); s.yaw += (k.yaw - s.yaw) * Math.min(1, dt * 4); s.throttle = clamp(s.throttle + k.thr * dt * .45, 0, 1);
  // Gutmuetig: ohne Eingabe richtet sich das Flugzeug wieder auf
  s.bank += (s.roll * 62 * D - s.bank) * Math.min(1, dt * 1.7);
  s.ptch += (s.pitch * 27 * D - s.ptch) * Math.min(1, dt * 1.5);
  const vT = lerp(26, 88, s.throttle) - Math.sin(s.ptch) * 26; s.speed += (vT - s.speed) * Math.min(1, dt * .35);
  s.head = (s.head + (Math.tan(s.bank) * 9.81 / Math.max(s.speed, 30) * 1.25 + s.yaw * .28) * dt + 2 * Math.PI) % (2 * Math.PI);
  const c = Math.cos(s.ptch); s.p.x += Math.sin(s.head) * c * s.speed * dt; s.p.z -= Math.cos(s.head) * c * s.speed * dt; s.vs = Math.sin(s.ptch) * s.speed; s.p.y += s.vs * dt;
  // Kein Absturz: weicher Mindestabstand zum Boden und zur Baumkrone, sanfte Umkehr am Rand
  let g = 0; for (const t of [0, .8, 1.8, 3]) g = Math.max(g, world.surfAt(s.p.x + Math.sin(s.head) * s.speed * t, s.p.z - Math.cos(s.head) * s.speed * t) + 22 - t * 3);
  if (s.p.y < g) { s.p.y += (g - s.p.y) * Math.min(1, dt * 2.5); s.ptch = Math.max(s.ptch, lerp(s.ptch, .04, dt * 3)); }
  s.p.y = Math.min(s.p.y, 3500);
  const L = H * 1.6, r = Math.max(Math.abs(s.p.x), Math.abs(s.p.z)); if (r > L) { const want = Math.atan2(-s.p.x, s.p.z), d = Math.atan2(Math.sin(want - s.head), Math.cos(want - s.head)); s.head += clamp(d, -1, 1) * dt * .5; s.bank = lerp(s.bank, clamp(d, -.6, .6), dt * 2); }
  s.y = s.p.y;
}

// ---------- Eingaben ----------
const keys = new Set(), stick = { x: 0, y: 0 }, tt = { v: 0 };
function input() {
  const k = c => keys.has(c) ? 1 : 0, inv = $('inv').checked ? -1 : 1; let roll = k('ArrowRight') - k('ArrowLeft') + stick.x, pitch = (k('ArrowDown') - k('ArrowUp')) * inv - stick.y * -1 * inv, yaw = k('KeyD') - k('KeyA') + k('KeyE') - k('KeyQ'), thr = k('KeyW') - k('KeyS') + tt.v;
  const gp = [...(navigator.getGamepads?.() || [])].find(Boolean); if (gp) { const z = v => Math.abs(v || 0) < .12 ? 0 : v; roll += z(gp.axes[0]); pitch += z(gp.axes[1]) * inv; yaw += z(gp.axes[2]); thr += (gp.buttons[7]?.value || 0) - (gp.buttons[6]?.value || 0); }
  return { roll: clamp(roll, -1, 1), pitch: clamp(pitch, -1, 1), yaw: clamp(yaw, -1, 1), thr: clamp(thr, -1, 1) };
}
const act = { KeyC: () => view(), KeyL: () => { labels = !labels; store.set('lab', labels ? '1' : '0'); }, KeyM: () => { sound.mute = !sound.mute; }, KeyT: () => setTime(hour < DAY() + 1.5 ? EVE() : DAY()), KeyX: () => setXmas(!xmas), KeyZ: () => openSights(), KeyY: () => openSights(), KeyP: () => { paused = !paused; note(paused ? 'Pause' : ''); } };
addEventListener('keydown', e => { if (!running || e.ctrlKey || e.metaKey || e.altKey || $('sights').open) return; if (/^(Arrow|Space)/.test(e.code)) { if (e.target.type === 'range') e.target.blur(); if (e.target.tagName === 'BUTTON') e.target.blur(); e.preventDefault(); } keys.add(e.code); if (!e.repeat) (act[e.code] || (e.key.toLowerCase() === 'z' ? act.KeyZ : null))?.(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const V = $('view'), ptr = new Map();
V.onpointerdown = e => { V.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); };
V.onpointermove = e => { const o = ptr.get(e.pointerId); if (!o) return; if (ptr.size === 2) { const b = [...ptr.entries()].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(o[0] - b[0], o[1] - b[1]), d1 = Math.hypot(e.clientX - b[0], e.clientY - b[1]); zoom(d0 / Math.max(d1, 1)); } else { cs.yaw -= (e.clientX - o[0]) * .005; cs.pit = clamp(cs.pit + (e.clientY - o[1]) * .004, -1.0, 1.35); cs.idle = 0; } ptr.set(e.pointerId, [e.clientX, e.clientY]); };
V.onpointerup = V.onpointercancel = e => ptr.delete(e.pointerId);
const zoom = f => { cs.dist = clamp(cs.dist * f, 9, 90); }; V.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
{ const S = $('stick'), k = S.firstElementChild, mv = e => { const r = S.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; k.style.transform = `translate(${stick.x * 42}px,${stick.y * 42}px)`; }; S.onpointerdown = e => { S.setPointerCapture(e.pointerId); mv(e); }; S.onpointermove = e => { if (S.hasPointerCapture(e.pointerId)) mv(e); }; S.onpointerup = S.onpointercancel = () => { stick.x = stick.y = 0; k.style.transform = ''; };
  for (const [id, v] of [['tUp', 1], ['tDn', -1]]) { $(id).onpointerdown = () => { tt.v = v; }; $(id).onpointerup = $(id).onpointercancel = $(id).onpointerleave = () => { tt.v = 0; }; } }

const VIEWS = ['Verfolger', 'Cockpit', 'Freie Sicht'];
function view(v = (cs.view + 1) % 3) { cs.view = v; cs.yaw = cs.pit = 0; cs.snap = true; plane.group.visible = v !== 2; plane.cockpit(v === 1); $('hud').classList.toggle('cp', v === 1); note(xmas && v === 1 ? 'Kutschbock' : VIEWS[v]); }
const DAY = () => xmas ? 12.5 : 14, EVE = () => xmas ? 16.75 : 20.15;
function setXmas(on) {
  if (on === xmas) return; xmas = on; if (on && !sleigh) { sleigh = buildSleigh(atmo); fest = buildXmas(world, kit); scene.add(sleigh.group, sleigh.trail, fest); }
  plane.group.visible = false; plane = on ? sleigh : propeller; sleigh.trail.visible = fest.visible = on; cs.dist = plane.dist; cs.snap = true; view(cs.view); setTime(on ? EVE() : DAY()); $('bX').textContent = on ? 'Flugzeug' : 'Weihnachten'; note(on ? 'Frohe Weihnachten!' : 'Propellerflugzeug');
}
$('bX').onclick = () => setXmas(!xmas);
function setTime(h) { hour = h; world.setTime(h, xmas); $('time').value = h; $('clock').textContent = `${String(h | 0).padStart(2, '0')}:${String(Math.floor(h % 1 * 60 + .01)).padStart(2, '0')}`; }
$('time').oninput = e => setTime(+e.target.value); $('bDay').onclick = () => setTime(DAY()); $('bSun').onclick = () => setTime(EVE()); $('bView').onclick = () => view(); $('bSights').onclick = () => openSights();
const openSights = () => { keys.clear(); $('sights').showModal(); }; $('bClose').onclick = () => $('sights').close();
for (const t of SIGHTS) { const b = document.createElement('button'), i = document.createElement('span'); b.append(t[0], i); i.textContent = t[7]; b.onclick = () => { $('sights').close(); goto(t); note(t[0]); }; $('list').append(b); }
$('bMenu').onclick = () => { running = false; $('start').hidden = false; $('hud').hidden = true; $('msg').textContent = ''; $('load').hidden = true; sound.set(0, 0); };
function start(h, x = false) { setXmas(x); setTime(h); if (!start.done) { start.done = true; goto(SIGHTS[0]); } running = true; paused = false; $('start').hidden = true; $('hud').hidden = false; sound.start(); document.activeElement?.blur(); }
$('goDay').onclick = () => start(14); $('goSun').onclick = () => start(20.15); $('goX').onclick = () => start(16.75, true);

// ---------- Motorklang ----------
const sound = { mute: false, start() { if (this.c) { this.c.resume(); return; } const A = window.AudioContext; if (!A) return; const c = this.c = new A(), g = this.g = c.createGain(), f = this.f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 420; f.connect(g).connect(c.destination);
  this.eng = []; this.o = [1, 2.01, .5].map((m, i) => { const o = c.createOscillator(), q = c.createGain(); o.type = i === 1 ? 'square' : 'sawtooth'; q.gain.value = q.v = [.5, .12, .5][i]; this.eng.push(q); o.connect(q).connect(f); o.start(); return [o, m]; });
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(), w = this.w = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 600; n.buffer = b; n.loop = true; n.connect(l).connect(w).connect(g); w.gain.value = .3; n.start(); },
  bell(t) { for (const h of [3150, 4270, 5390, 6710]) { const o = this.c.createOscillator(), q = this.c.createGain(); o.frequency.value = h * (1 + Math.random() * .02); q.gain.setValueAtTime(.012, t); q.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(q).connect(this.c.destination); o.start(t); o.stop(t + .18); } },
  set(thr, v) { if (!this.c) return; const t = this.c.currentTime; if (xmas && v && !this.mute && this.c.state === 'running' && t > (this.nb || 0)) { this.bell(t); this.nb = t + (this.k = !this.k) * .1 + .2; } for (const q of this.eng) q.gain.setTargetAtTime(xmas ? 0 : q.v, t, .1); this.g.gain.setTargetAtTime(this.mute || !v ? 0 : .035 + thr * .05, t, .15); for (const [o, m] of this.o) o.frequency.setTargetAtTime((48 + thr * 42) * m, t, .2); this.f.frequency.setTargetAtTime(260 + thr * 420, t, .2); this.w.gain.setTargetAtTime(v / 160, t, .3); } };
document.addEventListener('visibilitychange', () => { keys.clear(); if (document.hidden) sound.c?.suspend(); else sound.c?.resume(); });

// ---------- Kamera ----------
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), off = new THREE.Vector3(), look = new THREE.Vector3(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
function camera(dt) {
  plane.group.position.copy(s.p); plane.group.quaternion.setFromEuler(eul.set(s.ptch, -s.head, -s.bank)); const f = cs.snap ? 1 : 1 - Math.exp(-dt * 3.2);
  if (!ptr.size) { cs.idle += dt; if (cs.idle > 3 && cs.view < 2) { cs.yaw *= Math.exp(-dt * 1.5); cs.pit *= Math.exp(-dt * 1.5); } }
  if (cs.view === 0) {
    qA.setFromEuler(eul.set(s.ptch * .5 - .05, -s.head, -s.bank * .22)); cs.q.slerp(qA, f); qB.setFromEuler(eul.set(-cs.pit, cs.yaw, 0)); off.set(0, cs.dist * (plane.lift || .30), cs.dist).applyQuaternion(qB).applyQuaternion(cs.q); cam.position.copy(s.p).add(off);
    const g = world.surfAt(cam.position.x, cam.position.z) + 6; if (cam.position.y < g) cam.position.y = g;
    look.set(0, cs.dist * .16, -14).applyQuaternion(qB).applyQuaternion(cs.q).add(s.p); if (Math.abs(cs.yaw) + Math.abs(cs.pit) > .02) look.lerp(s.p, Math.min(1, (Math.abs(cs.yaw) + Math.abs(cs.pit)) * 3)); off.copy(UP).applyQuaternion(cs.q); cam.quaternion.setFromRotationMatrix(m4.lookAt(cam.position, look, off));
  } else { cam.position.set(...(cs.view === 1 ? plane.eye : [0, 0, 0])).applyQuaternion(plane.group.quaternion).add(s.p); if (cs.view === 1) cam.quaternion.copy(plane.group.quaternion); else { cs.q.slerp(qA.setFromEuler(eul.set(s.ptch - .16, -s.head, -s.bank * .5)), f); cam.quaternion.copy(cs.q); } cam.quaternion.multiply(qB.setFromEuler(eul.set(cs.view === 1 ? cs.pit - .06 : cs.pit, cs.yaw, 0))); }
  cs.snap = false;
}

// ---------- Anzeigen ----------
let noteT = 0; const note = t => { noteT = 2.5; $('place').textContent = t; };
const lab = [...SIGHTS.map(q => ({ t: q[0], x: q[1], n: q[2], h: q[3], r: 7500, c: '' })), ...world.index.places.filter(q => !SIGHTS.some(z => z[0].includes(q[0]))).map(q => ({ t: q[0], x: q[1], n: q[2], h: 70, r: q[3] === 0 ? 7000 : q[3] === 1 ? 4500 : 1700, c: 'o' }))].map(q => { const e = document.createElement('span'); e.textContent = q.t; e.className = q.c; e.hidden = true; $('labels').append(e); return { ...q, e, y: world.groundAt(q.x, -q.n) + q.h, w: 0 }; });
const v3 = new THREE.Vector3();
function drawLabels() {
  $('labels').hidden = !labels || !running; if ($('labels').hidden) return; const used = [], bar = $('bar').getBoundingClientRect();
  for (const l of lab) l.d = Math.hypot(l.x - cam.position.x, -l.n - cam.position.z, l.y - cam.position.y);
  for (const l of [...lab].sort((a, b) => (a.c ? 1e5 : 0) + a.d - (b.c ? 1e5 : 0) - b.d)) {
    let on = l.d < l.r && l.d > (l.c ? 350 : 120); if (on) { v3.set(l.x, l.y, -l.n).project(cam); on = Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1 && v3.set(l.x, l.y, -l.n).applyMatrix4(cam.matrixWorldInverse).z < 0; }
    if (on) { v3.set(l.x, l.y, -l.n).project(cam); const x = (v3.x + 1) / 2 * innerWidth, y = (1 - v3.y) / 2 * innerHeight, w = l.t.length * 4.2 + 8; on = !(x + w > bar.left && y < bar.bottom + 22) && !used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 26); for (const t of on ? [.25, .5, .75] : []) if (world.groundAt(lerp(cam.position.x, l.x, t), lerp(cam.position.z, -l.n, t)) > lerp(cam.position.y, l.y, t) + 8) on = false;
      if (on) { used.push([x, y, w]); l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; l.e.style.opacity = clamp((l.r - l.d) / 600, 0, 1); } }
    if (l.e.hidden === on) l.e.hidden = !on;
  }
}
const mc = $('map').getContext('2d'), mImg = new Image(); mImg.src = './data/map.jpg'; const DIR = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']; let ht = 0, last = '';
function hud(dt) {
  if ((ht += dt) < .1) return; const e = ht; ht = 0; const deg = s.head / D;
  $('spd').textContent = Math.round(s.speed * 3.6); $('alt').textContent = Math.round(s.p.y); $('agl').textContent = Math.max(0, Math.round(s.p.y - world.groundAt(s.p.x, s.p.z))); $('hdg').textContent = DIR[Math.round(deg / 45) % 8]; $('deg').textContent = Math.round(deg) % 360 + '°'; $('thr').firstElementChild.style.height = s.throttle * 100 + '%';
  if ((noteT -= e) < 0 && !paused) { let b = null, bd = 1e9; for (const [t, x, n, k] of world.index.places) { const d = Math.hypot(x - s.p.x, n + s.p.z) * [1, .9, 1.15][k]; if (d < bd) { bd = d; b = t; } } const t = bd < 2600 ? b : ''; if (t !== last || $('place').textContent !== t) $('place').textContent = last = t; }
  const R = 180, z = 5200; mc.save(); mc.clearRect(0, 0, 360, 360); mc.beginPath(); mc.arc(R, R, R, 0, 7); mc.clip(); mc.fillStyle = '#5b6b4a'; mc.fillRect(0, 0, 360, 360); mc.translate(R, R); mc.rotate(-s.head); const k = 360 / z; mc.drawImage(mImg, (-H - s.p.x) * k, (-H - s.p.z) * k, 2 * H * k, 2 * H * k);
  mc.font = '600 20px sans-serif'; mc.textAlign = 'center'; for (const q of SIGHTS) { const x = (q[1] - s.p.x) * k, y = (-q[2] - s.p.z) * k; if (Math.hypot(x, y) < R) { mc.beginPath(); mc.arc(x, y, 7, 0, 7); mc.fillStyle = '#ffd23c'; mc.fill(); mc.lineWidth = 2; mc.strokeStyle = '#12233a'; mc.stroke(); } }
  mc.fillStyle = '#fff'; mc.strokeStyle = '#12233a'; mc.lineWidth = 5; mc.strokeText('N', 0, -R + 24); mc.save(); mc.translate(0, 0); mc.fillText('N', 0, -R + 24); mc.restore(); mc.rotate(s.head); mc.beginPath(); mc.moveTo(0, -20); mc.lineTo(13, 15); mc.lineTo(0, 7); mc.lineTo(-13, 15); mc.closePath(); mc.lineWidth = 4; mc.stroke(); mc.fill(); mc.restore();
}

// ---------- Schleife ----------
setTime(store.get('demo', 0) ? 14 : 19.4); // Selbstregelung: laeuft es unter etwa 38 Bildern/s, sinken Aufloesung und Detailweite schrittweise
let gt = 0, gn = 0; const govern = ms => {
  if (document.hidden || ms > 500 || store.get('auto', '1') === '0') return; gt += ms; if (++gn < 20 || gt < 2500) return; const avg = gt / gn; gt = gn = 0;
  if (avg > 26 && (Q.dpr > .6 || Q.lod > .5)) { Q.dpr = Math.max(.6, Math.min(Q.dpr, devicePixelRatio) * .82); Q.lod = Math.max(.5, Q.lod * .85); resize(); }
};
let orbit = 2.2, prev = performance.now(), ready = false;
function frame(now) {
  if (running) govern(now - prev); const dt = Math.min((now - prev) / 1000, .1); prev = now;
  if (running) { if (!paused && !$('sights').open) { const n = keys.has('Space') ? 4 : 1; for (let i = 0; i < n; i++) fly(dt); } camera(dt); }
  else { orbit += dt * .02; const x = -400, z = -900; cam.position.set(x + Math.sin(orbit) * 2300, 640, z + Math.cos(orbit) * 2300); cam.lookAt(x, 270, z); plane.group.visible = false; }
  if (running) plane.group.visible = cs.view !== 2;
  plane.update(s, dt); world.update(cam, dt); renderer.render(scene, cam); if (running) { hud(dt); drawLabels(); sound.set(s.throttle, paused || $('sights').open ? 0 : s.speed); } else $('labels').hidden = true;
  if (!ready && world.ready > 5) { ready = true; $('goDay').disabled = $('goSun').disabled = $('goX').disabled = false; $('msg').textContent = 'Bereit.'; $('load').firstElementChild.style.width = '100%'; }
  requestAnimationFrame(frame);
}
V.addEventListener('webglcontextlost', e => { e.preventDefault(); note('Grafikspeicher erschöpft. Bitte neu laden und „Grafik: Niedrig“ wählen.'); noteT = 1e9; });
requestAnimationFrame(frame);
window.sim = { s, cs, cam, scene, world, renderer, goto, setTime, view, start, SIGHTS, U };      // fuer Tests und Neugierige in der Konsole
