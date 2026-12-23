// Kleiner Hochdecker (an eine Cessna 172 angelehnt). Nase zeigt nach -z.
import * as THREE from './vendor/three.module.js';
export function buildPlane(atmo) {
  const G = new THREE.Group(), mat = (c, o) => atmo(new THREE.MeshPhongMaterial({ color: c, shininess: 70, specular: 0x555555, ...o }), { key: 'plane' });
  const white = mat(0xf4f2ec), red = mat(0xc22a20), dark = mat(0x22262a), glass = mat(0x2c3e4a, { shininess: 160, specular: 0xaaaaaa }), metal = mat(0xa8adb2), tyre = mat(0x1a1a1a);
  const add = (g, m, x = 0, y = 0, z = 0, p = G) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  // Rumpf als Folge abgerundeter Querschnitte: [z, Breite/2, Hoehe/2, Mitte y]
  const loft = (secs, m, a0 = 0, a1 = Math.PI * 2, seg = 28) => { const p = [], ix = []; for (const [z, w, h, y] of secs) for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a), e = .72; p.push(Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(s) * Math.abs(s) ** e * h, z); }
    for (let j = 0; j + 1 < secs.length; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); m.side = THREE.DoubleSide; return add(g, m); };
  const hull = [loft([[-2.75, .05, .05, -.05], [-2.7, .36, .34, -.05], [-2.3, .5, .46, -.05], [-1.2, .56, .55, -.05], [-.6, .58, .62, -.02], [1.0, .56, .62, 0], [2.0, .38, .42, .08], [4.9, .1, .16, .26], [5.2, .02, .08, .28]], white),
  loft([[-2.2, .515, .13, -.18], [-.6, .60, .13, -.16], [1.0, .575, .12, -.1], [2.1, .39, .09, 0], [4.9, .115, .05, .24]], red)];
  loft([[-1.25, .3, .02, .5], [-.62, .54, .46, .5], [.8, .54, .46, .5], [1.9, .22, .12, .46]], glass, 0, Math.PI);
  add(new THREE.BoxGeometry(1.0, .06, 1.9), white, 0, .97, .1);
  // Fluegel
  const wing = (span, c0, c1, th, m, sweep = 0) => { const s = [], P = [[0, 0], [.08, .5], [.3, 1], [.6, .75], [1, 0], [.6, -.12], [.3, -.25], [.08, -.3]]; for (const [x, c, o] of [[-span, c1, sweep], [0, c0, 0], [span, c1, sweep]]) for (const [u, v] of P) s.push(x, v * th * c, o + (u - .3) * c); const ix = [], n = P.length; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); } for (const j of [0, 2]) for (let i = 1; i < n - 1; i++) ix.push(j * n, j * n + i, j * n + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); g.setIndex(ix); const q = g.toNonIndexed(); q.computeVertexNormals(); m.side = THREE.DoubleSide; return q; };
  add(wing(5.5, 1.62, 1.12, .11, white), white, 0, 1.0, -.15);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.9, .13, 1.16), red, s * 5.15, 1.03, .06); const st = add(new THREE.CylinderGeometry(.045, .045, 2.55, 8), metal, s * 1.62, .28, -.05); st.rotation.z = s * -1.02; add(new THREE.SphereGeometry(.07, 8, 6), s < 0 ? new THREE.MeshBasicMaterial({ color: 0xff2020 }) : new THREE.MeshBasicMaterial({ color: 0x20ff50 }), s * 5.64, 1.03, -.1); }
  const ail = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 3.9, 1.0, .72); G.add(p); add(new THREE.BoxGeometry(2.1, .04, .34), white, 0, 0, .15, p); return p; });
  add(wing(1.75, 1.0, .7, .08, white, .12), white, 0, .3, 4.6); const elev = new THREE.Group(); elev.position.set(0, .3, 5.1); G.add(elev); add(new THREE.BoxGeometry(3.3, .035, .34), red, 0, 0, .15, elev);
  { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[3.7, .35], [4.75, 1.75], [5.25, 1.75], [5.2, .3]].map(q => new THREE.Vector2(...q))), { depth: .08, bevelEnabled: false }).rotateY(-Math.PI / 2); add(g, white, .04); }
  const rud = new THREE.Group(); rud.position.set(0, 1.0, 5.2); G.add(rud); add(new THREE.BoxGeometry(.06, 1.45, .42), red, 0, .02, .2, rud);
  // Fahrwerk
  for (const [x, z, y] of [[-1.15, .5, -1.15], [1.15, .5, -1.15], [0, -1.95, -1.1]]) { const w = add(new THREE.CylinderGeometry(.24, .24, .16, 18), tyre, x, y, z); w.rotation.z = Math.PI / 2; const f = add(new THREE.SphereGeometry(.3, 14, 10), white, x, y + .1, z); f.scale.set(.42, .7, 1.5); const l = add(new THREE.CylinderGeometry(.04, .05, x ? 1.05 : .6, 6), metal, x ? x * .72 : 0, x ? -.8 : -.75, z); l.rotation.z = x ? Math.sign(x) * .85 : 0; }
  // Propeller
  const prop = new THREE.Group(); prop.position.set(0, -.05, -2.82); G.add(prop); const sp = add(new THREE.ConeGeometry(.17, .42, 18), red, 0, 0, -.12, prop); sp.rotation.x = -Math.PI / 2;
  const bl = [0, 1].map(i => { const b = add(new THREE.BoxGeometry(.13, .95, .03), dark, 0, i ? -.5 : .5, 0, prop); b.rotation.y = i ? .5 : -.5; return b; });
  const disc = add(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform float a; void main(){ float r = length(q), t = atan(q.y, q.x); gl_FragColor = vec4(vec3(.09), (.10 + .16 * pow(abs(cos(t + a)), 24.)) * smoothstep(1., .96, r) + step(.95, r) * step(r, .99) * .10); }' }), 0, 0, -.02, prop);
  // Cockpit (nur Innenansicht): Instrumentenbrett und Haubenrahmen
  const cock = new THREE.Group(); G.add(cock); add(new THREE.BoxGeometry(1.12, .34, .1), dark, 0, .33, -.78, cock); const hood = add(new THREE.BoxGeometry(1.2, .04, .3), dark, 0, .51, -.84, cock); hood.rotation.x = .1;
  const dials = [-.42, -.25, -.08, .09, .26, .43].map((x, i) => { const c = document.createElement('canvas'); c.width = c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.CircleGeometry(.075, 28), new THREE.MeshBasicMaterial({ map: t }), x, .36, -.725, cock); return { c: c.getContext('2d'), t, i }; });
  for (const s of [-1, 1]) { const f = add(new THREE.CylinderGeometry(.022, .022, .72, 8), white, s * .53, .74, -.68, cock); f.rotation.x = .75; } add(new THREE.BoxGeometry(1.1, .05, .1), white, 0, .98, -.42, cock);
  cock.visible = false; let tick = 0;
  const outside = G.children.filter(o => o !== cock && o !== prop && (o.position.y > .8 || o.material === glass || hull.includes(o)));
  return { group: G, cockpit(v) { cock.visible = v; for (const o of outside) o.visible = !v; },
    update(s, dt) {
      disc.material.uniforms.a.value += dt * 9; prop.rotation.z += dt * (8 + s.throttle * 40); for (const b of bl) b.visible = s.throttle < .05; ail[0].rotation.x = -s.roll * .35; ail[1].rotation.x = s.roll * .35; elev.rotation.x = -s.pitch * .35; rud.rotation.y = s.yaw * .35;
      if (!cock.visible || tick++ % 4) return;
      const val = [s.speed * 3.6 / 320, null, (s.y % 1000) / 1000, null, s.head / 360, s.vs / 24 + .5], name = ['KM/H', '', 'HÖHE', 'KURVE', 'KURS', 'STEIG'];
      for (const { c, t, i } of dials) { c.fillStyle = '#0c0e10'; c.fillRect(0, 0, 128, 128); c.save(); c.translate(64, 64); if (i === 1) { c.beginPath(); c.arc(0, 0, 58, 0, 7); c.clip(); c.rotate(s.bank); c.translate(0, s.ptch * 90); c.fillStyle = '#3f8fd0'; c.fillRect(-120, -200, 240, 200); c.fillStyle = '#7a5230'; c.fillRect(-120, 0, 240, 200); c.fillStyle = '#fff'; c.fillRect(-120, -1.5, 240, 3); c.restore(); c.save(); c.translate(64, 64); c.fillStyle = '#ffb000'; c.fillRect(-34, -2, 22, 4); c.fillRect(12, -2, 22, 4); }
        else { c.strokeStyle = '#e8e8e0'; c.lineWidth = 3; for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, -56); c.lineTo(0, -46); c.stroke(); } c.fillStyle = '#c8c8c0'; c.font = '13px sans-serif'; c.textAlign = 'center'; c.fillText(name[i], 0, 28); c.rotate(i === 3 ? s.bank * .8 : val[i] * Math.PI * 2); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -44); c.stroke(); } c.restore(); t.needsUpdate = true; }
    } };
}
