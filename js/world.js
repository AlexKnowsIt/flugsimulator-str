// Gelaende, Stadt, Wald, Himmel und Licht. Koordinaten: Meter, x = Ost, z = Sued, y = Hoehe ueber NN.
import * as THREE from './vendor/three.module.js';
// Detailgebiet: H nach Westen, Osten und Sueden, HN nach Norden; N x NR Hoehenpunkte (10 m), C x CR Stadtkacheln
export const H = 10240, HN = 17920, N = 2048, C = 16, CS = 2 * H / C, K = (H + HN) / (2 * H), NR = N * K, CR = C * K;
const UV = `(vW.xz + vec2(${H}., ${HN}.)) / vec2(${2 * H}., ${H + HN}.)`;
const V3 = THREE.Vector3, rgb = (r, g, b) => new V3(r, g, b);

// ---------- Licht und Atmosphaere (gemeinsam fuer alle Materialien) ----------
export const U = {
  uSun: { value: rgb(0, 1, 0) }, uSunCol: { value: rgb(1, 1, 1) }, uZen: { value: rgb(0, 0, 1) }, uHor: { value: rgb(1, 1, 1) }, uAway: { value: rgb(1, 1, 1) },
  uFog: { value: 1 / 26000 }, uNight: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 }, uShade: { value: null }, uMask: { value: null }, uNoise: { value: null },
};
const ATMO = /* glsl */`
uniform vec3 uSun, uSunCol, uZen, uHor, uAway; uniform float uFog, uNight, uTime, uSnow; uniform sampler2D uShade, uMask, uNoise;
vec3 skyBase(vec3 d){
  float a = dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)) * .5 + .5, y = max(d.y, 0.);
  vec3 h = mix(uAway, uHor, a * a);
  vec3 c = mix(h, uZen, 1. - exp(-y * 3.6));
  float s = max(dot(d, uSun), 0.);
  return c + uSunCol * (.05 * pow(s, 6.) + .09 * pow(s, 40.));
}
float sunLit(vec3 p){
  vec2 uv = ${UV.replace('vW', 'p')};
  if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return 1.;
  return smoothstep(-3., 9., p.y - texture2D(uShade, uv).r);
}
vec3 aerial(vec3 c, vec3 p){
  vec3 v = p - cameraPosition; float d = length(v); v /= d;
  float hh = 420., dy = v.y * d, k = exp(-max(cameraPosition.y - 240., 0.) / hh);
  float od = d * uFog * k * (abs(dy) > 1. ? (1. - exp(-dy / hh)) / (dy / hh) : 1.) * 1.5 + d * uFog * .45;
  return mix(c, skyBase(normalize(vec3(v.x, .035, v.z))), 1. - exp(-min(od, 8.)));
}`;
/** Erweitert ein Standardmaterial um Gelaendeschatten und Luftperspektive. */
export function atmo(mat, o = {}) {
  mat.fog = false;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${o.vHead || ''}`);
    if (o.vNormal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', o.vNormal);
    if (o.vPos) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', o.vPos);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvW = (modelMatrix * ${'vec4(transformed, 1.)'}).xyz;\n${o.vEnd || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${ATMO}\n${o.fHead || ''}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunLit(vW);'))
      .replace('#include <opaque_fragment>', `${o.fOut || ''}\noutgoingLight = aerial(outgoingLight, vW);\n#include <opaque_fragment>`);
    if (o.fColor) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor}`);
    if (o.fNormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal}`);
  };
  mat.customProgramCacheKey = () => o.key || 'atmo';
  return mat;
}

// ---------- Tageszeit ----------
// Sonnenhoehe -> Farben (linear). Reihenfolge: Zenit, Horizont zur Sonne, Horizont gegenueber, Sonnenfarbe, Umgebungslicht
const KEY = [
  [-9, [.010, .018, .055], [.050, .045, .090], [.018, .028, .070], [0, 0, 0], .30],
  [-3, [.035, .062, .180], [.560, .200, .130], [.110, .100, .190], [.0, .0, .0], .55],
  [0, [.075, .130, .320], [.950, .400, .170], [.330, .230, .300], [1.5, .42, .12], .80],
  [5, [.110, .205, .450], [.950, .560, .300], [.450, .400, .440], [3.0, 1.35, .50], 1.0],
  [14, [.115, .250, .560], [.820, .720, .580], [.520, .580, .660], [3.7, 2.60, 1.60], 1.2],
  [35, [.105, .260, .620], [.600, .720, .840], [.480, .620, .800], [3.9, 3.50, 2.95], 1.3],
  [70, [.095, .250, .640], [.520, .680, .860], [.460, .620, .840], [4.0, 3.75, 3.35], 1.35]];
export function sunAt(hour, xmas) {  // 13. August (Sommerzeit) oder 24. Dezember (Winterzeit)
  const r = Math.PI / 180, dec = (xmas ? -23.4 : 14.6) * r, la = 48.77 * r, w = (hour - (xmas ? 12.39 : 13.47)) * 15 * r;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(w));
  const az = Math.atan2(-Math.sin(w) * Math.cos(dec), Math.cos(la) * Math.sin(dec) - Math.sin(la) * Math.cos(dec) * Math.cos(w));
  return { alt: alt / r, dir: new V3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)) };
}

const loadTex = (url, srgb = true, size, rows = size) => fetch(url).then(r => { if (!r.ok) throw Error(url); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size && { resizeWidth: size, resizeHeight: rows, resizeQuality: 'high' }) })).then(im => {
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
});
async function bin(url) {            // gzip als Base64-Text, damit jeder Webspace die Datei unveraendert ausliefert
  const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status);
  const t = atob(await r.text()), raw = new Uint8Array(t.length); for (let i = 0; i < raw.length; i++) raw[i] = t.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
function heights(b, n, m = n) {             // Differenzen in Dezimetern -> Meter
  const d = new Int16Array(b.buffer, b.byteOffset, n * m), f = new Float32Array(n * m);
  for (let j = 0, k = 0; j < m; j++) for (let i = 0, a = 0; i < n; i++, k++) f[k] = (a += d[k]) / 10;
  return f;
}

export async function createWorld(renderer, scene, quality, progress) {
  const Q = quality, idle = () => new Promise(r => setTimeout(r));
  let done = 0; const step = p => Promise.resolve(p).then(x => (progress(++done / 9.5), x)), D = './data/';
  const [hb, fb, bb, tb, index, maskT, groundT, farT, relief] = await Promise.all([bin(D + 'height.txt'), bin(D + 'far.txt'), bin(D + 'buildings.txt'), bin(D + 'trees.txt'), fetch(D + 'index.json').then(r => r.json()),
    fetch(D + 'mask.png').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), loadTex(D + 'ground.webp', true, Q.low ? 2048 : 0, 2048 * K), loadTex(D + 'far.webp', true, Q.low ? 2048 : 0), Q.low ? null : bin(D + 'relief.txt')].map(step));
  const ground = heights(hb, N, NR), far = heights(fb, 1024);

  // Maske: Wasser + Laternen auf die GPU, Kronen fuer Wald und Kollision
  const mn = Q.low ? 2048 : 4096, mr = mn * K, cv = new OffscreenCanvas(mn, mr), cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(maskT, 0, 0, mn, mr);
  const rg = new Uint8Array(mn * mr * 2), canopy = new Uint8Array(mn * mr);
  for (let j = 0; j < mr; j += 256) { const px = cx.getImageData(0, j, mn, 256).data; for (let i = 0, k = j * mn; i < px.length; i += 4, k++) { rg[k * 2] = px[i]; rg[k * 2 + 1] = px[i + 1]; canopy[k] = px[i + 2]; } }
  const mask = new THREE.DataTexture(rg, mn, mr, THREE.RGFormat); mask.minFilter = THREE.LinearMipmapLinearFilter; mask.magFilter = THREE.LinearFilter; mask.generateMipmaps = true; mask.anisotropy = 4; mask.needsUpdate = true; U.uMask.value = mask;
  await idle();
  const surf = new Float32Array(N * NR), q = mn / N;
  for (let j = 0, k = 0; j < NR; j++) for (let i = 0; i < N; i++, k++) { const c = canopy[(j * q) * mn + i * q] / 255; surf[k] = ground[k] + c * (11 + 4 * Math.sin(i * 12.9898 + j * 78.233)); }
  const hTex = new THREE.DataTexture(surf, N, NR, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true;
  // Schattierung: Normalen im 5-m-Raster (10-m-Gitter + Feinrelief), auf niedriger Stufe im 10-m-Raster
  const M = relief ? 2 * N : N, MR = M * K, w = 4 * H / M, fine = relief ? new Float32Array(M * MR) : surf, qm = mn / M;
  if (relief) for (let j = 0, k = 0; j < MR; j++) {
    const v = Math.min(Math.max(j / 2 - .25, 0), NR - 1.001), r = v | 0, b = v - r;
    for (let i = 0; i < M; i++, k++) { const u = Math.min(Math.max(i / 2 - .25, 0), N - 1.001), c = u | 0, a = u - c, o = r * N + c; fine[k] = (surf[o] * (1 - a) + surf[o + 1] * a) * (1 - b) + (surf[o + N] * (1 - a) + surf[o + N + 1] * a) * b + (relief[k] << 24 >> 24) / 10; }
  }
  await idle();
  const nrm = new Uint8Array(M * MR * 4);
  for (let j = 0, k = 0; j < MR; j++) for (let i = 0; i < M; i++, k++) {
    const x = fine[k + (i < M - 1)] - fine[k - (i > 0)], z = fine[k + (j < MR - 1 ? M : 0)] - fine[k - (j > 0 ? M : 0)], l = Math.sqrt(x * x + z * z + w * w);
    nrm[k * 4] = 127.5 - x / l * 127; nrm[k * 4 + 1] = 127.5 - z / l * 127; nrm[k * 4 + 2] = canopy[(j * qm) * mn + i * qm]; nrm[k * 4 + 3] = 255;
  }
  const nTex = new THREE.DataTexture(nrm, M, MR); nTex.minFilter = THREE.LinearMipmapLinearFilter; nTex.magFilter = THREE.LinearFilter; nTex.generateMipmaps = true; nTex.needsUpdate = true;
  const ns = new Uint8Array(256 * 256 * 4); for (let i = 0; i < ns.length; i++) ns[i] = Math.random() * 255;
  const noise = new THREE.DataTexture(ns, 256, 256); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true; U.uNoise.value = noise;
  const shade = new THREE.DataTexture(new Uint16Array(512 * 512 * K), 512, 512 * K, THREE.RedFormat, THREE.HalfFloatType); shade.minFilter = shade.magFilter = THREE.LinearFilter; shade.needsUpdate = true; U.uShade.value = shade;
  progress(.95); await idle();

  const sample = (f, n, half, x, z, north = half, m = n) => {
    const s = 2 * half / n, u = Math.min(Math.max((x + half) / s - .5, 0), n - 1.001), v = Math.min(Math.max((z + north) / s - .5, 0), m - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * b;
  };
  const inside = (x, z) => Math.abs(x) < H && z < H && z > -HN;
  const groundAt = (x, z) => inside(x, z) ? sample(ground, N, H, x, z, HN, NR) : sample(far, 1024, 40960, x, z);
  const surfAt = (x, z) => inside(x, z) ? sample(surf, N, H, x, z, HN, NR) : sample(far, 1024, 40960, x, z);

  // ---------- Himmel ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }',
    fragmentShader: `varying vec3 vD; ${ATMO}
    float n2(vec2 p){ return texture2D(uNoise, p / 256.).r; }
    float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.03 + 17.; a *= .5; } return s; }
    void main(){
      vec3 d = normalize(vD); vec3 c = skyBase(d); float s = dot(d, uSun);
      if (d.y > .015) {
        vec2 p = d.xz / (d.y + .06) * 5. + uTime * .012 + cameraPosition.xz * .0004;
        float f = fbm(p), k = smoothstep(.52, .78, f) * smoothstep(.015, .16, d.y), l = smoothstep(.0, .25, f - fbm(p + uSun.xz * .7) + .1);
        vec3 lit = uSunCol * (.17 + .22 * pow(max(s, 0.), 5.)) + uHor * .32 + uZen * .25;
        c = mix(c, mix(uAway * .75 + uZen * .3, lit, .35 + .65 * l), k * .72);
        c += step(.9975, n2(floor(d.xz / (d.y + .3) * 260.) + .5)) * smoothstep(.55, 1., uNight) * d.y * .5 * (1. - k);
      }
      c += uSunCol * smoothstep(.99982, .99990, s) * 6. * step(-.01, d.y);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ---------- Licht ----------
  const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x777060, 1); scene.add(sun, sun.target, hemi);
  if (Q.shadow) { sun.castShadow = true; const s = sun.shadow; s.mapSize.set(Q.shadow, Q.shadow); Object.assign(s.camera, { left: -Q.sr, right: Q.sr, top: Q.sr, bottom: -Q.sr, near: 100, far: 9000 }); s.camera.updateProjectionMatrix(); s.bias = -.0004; s.normalBias = 1.2; s.autoUpdate = false; }

  // ---------- Gelaende: ein Gitter je Detailstufe, Hoehe aus der Textur ----------
  const HEAD = `uniform sampler2D uH; uniform vec2 uO;
    float hAt(vec2 w){ vec2 t = clamp((w + vec2(${H}., ${HN}.)) / 10. - .5, vec2(0.), vec2(${N}., ${NR}.) - 1.001), f = fract(t); ivec2 i = ivec2(t), m = ivec2(${N - 1}, ${NR - 1});
      return mix(mix(texelFetch(uH, i, 0).r, texelFetch(uH, min(i + ivec2(1, 0), m), 0).r, f.x), mix(texelFetch(uH, min(i + ivec2(0, 1), m), 0).r, texelFetch(uH, min(i + 1, m), 0).r, f.x), f.y); }`;
  const T = 2560, grid = seg => {
    const g = new THREE.BufferGeometry(), n = seg + 3, p = new Float32Array(n * n * 3), ix = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = Math.min(Math.max(i - 1, 0), seg) / seg, b = Math.min(Math.max(j - 1, 0), seg) / seg, e = i === 0 || j === 0 || i === n - 1 || j === n - 1; p.set([a, e ? -1 : 0, b], (j * n + i) * 3); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(n * n > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1)); return g;
  };
  const LODS = (Q.low ? [128, 64, 32, 16] : [256, 128, 64, 32]).map(grid), blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
  const tiles = [];
  for (let r = 0; r < 8 * K; r++) for (let c = 0; c < 8; c++) {
    const u = { uH: { value: hTex }, uN: { value: nTex }, uG: { value: groundT }, uHi: { value: blank }, uMix: { value: 0 }, uO: { value: new THREE.Vector2(-H + c * T, -HN + r * T) } };
    const m = atmo(new THREE.MeshLambertMaterial(), {
      key: 'terrain', uniforms: u, vHead: HEAD,
      vNormal: 'vec3 objectNormal = vec3(0., 1., 0.);',
      vPos: `vec2 wxz = uO + position.xz * ${T}.; vec3 transformed = vec3(wxz.x, hAt(wxz) + position.y * 40., wxz.y);`,
      fHead: 'uniform sampler2D uN, uG, uHi; uniform float uMix; uniform vec2 uO; float water; vec3 tN;',
      fColor: `vec2 uv = ${UV}; vec4 nt = texture2D(uN, uv); tN = normalize(vec3(nt.x * 2. - 1., 0., nt.y * 2. - 1.) + vec3(0., 1e-3, 0.)); { vec2 q = nt.xy * 2. - 1.; tN = vec3(q.x, sqrt(max(1. - dot(q, q), .05)), q.y); }
        vec4 mk = texture2D(uMask, uv); float dist = distance(vW, cameraPosition), can = nt.z;
        water = smoothstep(.35, .65, mk.r) * (1. - can);
        vec3 alb = mix(texture2D(uG, uv).rgb, texture2D(uHi, (vW.xz - uO) / ${T}.).rgb, uMix);
        float n1 = texture2D(uNoise, vW.xz / 900.).r, n2 = texture2D(uNoise, vW.xz / 170.).g, n3 = texture2D(uNoise, vW.xz / 5000.).b;
        float veg = smoothstep(.0, .05, alb.g - alb.r * .92); alb *= 1. + (n1 - .5) * (.05 + .17 * veg) + ((n2 - .5) * (.08 + .27 * veg) + (n3 - .5) * .2) * exp(-dist / 900.);
        alb = mix(alb, vec3(.030, .058, .018) * (.65 + n1 * .8), smoothstep(.3, .8, can) * .8);
        alb = mix(alb, vec3(.62, .68, .77) * (.55 + 1.6 * sqrt(max(dot(alb, vec3(.33)), 0.))), uSnow * (.9 - .55 * smoothstep(.12, .5, mk.g)) * (1. - can * .55) * (.8 + n1 * .3));
        tN = normalize(tN + (vec3(n1, 0., texture2D(uNoise, vW.zx / 900. + .3).r) - vec3(.5, 0., .5)) * can * 1.3);
        diffuseColor.rgb = alb;`,
      fNormal: 'normal = normalize((viewMatrix * vec4(tN, 0.)).xyz);',
      fOut: `if (water > .01) {
          vec3 V = normalize(vW - cameraPosition); vec2 w = vW.xz / 60.; float fd = exp(-dist / 2500.);
          vec3 wn = normalize(vec3((texture2D(uNoise, w * .17 + uTime * .006).r + texture2D(uNoise, w.yx * .31 - uTime * .008).g - 1.) * .10 * (fd + .25), 1., (texture2D(uNoise, w * .19 - uTime * .007).b + texture2D(uNoise, w * .37 + uTime * .006).r - 1.) * .10 * (fd + .25)));
          vec3 R = reflect(V, wn); R.y = abs(R.y); float F = .03 + .97 * pow(1. - max(dot(-V, wn), 0.), 5.);
          vec3 wc = mix(vec3(.022, .045, .036) * (hemiW + uSunCol * .15 * sunLit(vW)), skyBase(R), F) + uSunCol * pow(max(dot(R, uSun), 0.), 220.) * 1.6 * sunLit(vW);
          outgoingLight = mix(outgoingLight, wc, water);
        }
        outgoingLight += (alb0 * .9 + .05) * vec3(1., .62, .28) * pow(mk0, 1.3) * uNight * 1.5 * (1. - can0);`,
    });
    // kleine Hilfswerte, die spaeter im Shader gebraucht werden
    const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('float water;', 'float water, mk0, can0, dist; vec3 alb0, hemiW;').replace('float dist = distance', 'dist = distance').replace(', can = nt.z;', '; float can = nt.z; can0 = can; mk0 = mk.g; hemiW = uZen * .6 + uAway * .5;').replace('diffuseColor.rgb = alb;', 'diffuseColor.rgb = alb; alb0 = alb;'); };
    const mesh = new THREE.Mesh(LODS[3], m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
    const box = new THREE.Box3(new V3(u.uO.value.x, 180, u.uO.value.y), new V3(u.uO.value.x + T, 580, u.uO.value.y + T));
    tiles.push({ mesh, u, box, r, c, st: 0 });
  }
  // Umland bis zur Schwaebischen Alb
  {
    const F = 40960, n = 512, g = new THREE.PlaneGeometry(2 * F, 2 * F, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), m = Math.min(H - Math.abs(x), H - z, z + HN); p.setY(i, sample(far, 1024, F, x, z) - (m > 200 ? 260 : m > -100 ? 12 : 3)); }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, atmo(new THREE.MeshLambertMaterial({ map: farT }), { key: 'far', fColor: `if (abs(vW.x) < ${H - 60}. && vW.z < ${H - 60}. && vW.z > -${HN - 60}.) discard; { float g0 = texture2D(uNoise, vW.xz / 2600.).r; diffuseColor.rgb *= .9 + g0 * .2; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .77) * (.45 + 1.8 * sqrt(max(diffuseColor.g, 0.))), uSnow * .75); }` }));
    g.attributes.uv.needsUpdate = true; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / (2 * F) + .5, p.getZ(i) / (2 * F) + .5);
    mesh.frustumCulled = false; scene.add(mesh);
  }

  // ---------- Gebaeude: Fenster entstehen im Shader ----------
  const facade = {
    vHead: 'attribute vec2 aB; varying vec2 vB; varying vec3 vN2; varying float vK;',
    vEnd: 'vB = vec2(aB.x * BSC, aB.y); vN2 = normalize(normal); vK = color.a;',
    fHead: `varying vec2 vB; varying vec3 vN2; varying float vK; float win, lit; float h21(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`,
    fColor: `win = 0.; lit = 0.; float sd = floor(vB.y + .5); diffuseColor.rgb = pow(vColor.rgb, vec3(2.2)); diffuseColor.a = 1.;
      if (vK > .35) {
        float y = vW.y - vB.x, u = dot(vW.xz, vec2(-vN2.z, vN2.x)) + fract(sd * .37) * 3.; bool off = vK > .7 && vK < .9, ind = vK > .9;
        vec2 cell = ind ? vec2(6., 5.) : off ? vec2(1.9, 3.4) : vec2(2.7, 3.05), p = vec2(u, y - .5) / cell, f = fract(p), id = floor(p);
        vec2 sz = ind ? vec2(.34, .12) : off ? vec2(.42, .33) : vec2(.23, .26), w = fwidth(p) + .02;
        vec2 e = smoothstep(sz + w * .7, sz - w * .7, abs(f - vec2(.5, .52))); float fade = clamp(1.4 - max(w.x, w.y) * 1.3, 0., 1.);
        win = mix(sz.x * sz.y * 4. * .8, e.x * e.y, fade) * step(.4, y);
        float r = h21(id + mod(sd, 97.) * vec2(3., 7.)); lit = mix(.22, step(ind ? .85 : off ? .72 : .66, r), fade) * uNight;
        diffuseColor.rgb = mix(diffuseColor.rgb * (y < 3.4 && !ind ? .86 : 1.), vec3(.055, .065, .075), win * .88);
      } else if (vK < .1) { float n = texture2D(uNoise, vW.xz / 40. + sd * .11).r; diffuseColor.rgb *= .82 + n * .36; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .75, .83), uSnow * (.62 + n * .4)); }
      if (vN2.y > .55 && vK > .1) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .75, .83), uSnow * .85);`,
    fOut: `if (win > .01) { vec3 V = normalize(vW - cameraPosition), R = reflect(V, vN2); float F = .12 + .75 * pow(1. - abs(dot(V, vN2)), 4.);
        outgoingLight += skyBase(normalize(vec3(R.x, abs(R.y) + .02, R.z))) * F * win * .55 * (.35 + .65 * sunLit(vW)) + uSunCol * pow(max(dot(R, uSun), 0.), 90.) * win * .8 * sunLit(vW);
        outgoingLight += mix(vec3(1., .60, .26), vec3(.95, .85, .66), fract(vB.y * .17)) * lit * win * 1.25; }
      else if (vK > .1) outgoingLight += diffuseColor.rgb * vec3(1., .6, .3) * uNight * (sd == 7. ? .42 * exp(-max(vW.y - vB.x, 0.) / 45.) : .10 * exp(-max(vW.y - vB.x, 0.) / 9.));`,
  };
  const fac = (sc, key) => atmo(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...facade, key, vEnd: facade.vEnd.replace('BSC', sc) });
  const bMat = fac('.1', 'city'), lmMat = fac('1.', 'landmark'); lmMat.side = THREE.DoubleSide;

  // ---------- Baeume ----------
  const crown = det => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = 1 + .16 * Math.sin(v.x * 7.1 + v.y * 3.3) * Math.cos(v.z * 6.3); p.setXYZ(i, v.x * k, v.y * k * 1.12, v.z * k); } g.computeVertexNormals(); for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, ...v.toArray().map((a, j) => a * .75 + [g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)][j] * .25)); } return g; };
  const tGeo = [crown(Q.low ? 0 : 1), crown(Q.low ? 0 : 1), crown(0)];
  const tMat = atmo(new THREE.MeshLambertMaterial(), {
    key: 'tree', vHead: 'attribute vec4 aT; varying float vS; varying float vYy;',
    vPos: 'float hs = fract(sin(dot(aT.xz, vec2(12.9898, 78.233))) * 43758.5453); float cs = cos(hs * 6.28), sn = sin(hs * 6.28); vec3 transformed = position; transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz; transformed = transformed * aT.w * vec3(1., .85 + hs * .5, 1.) + aT.xyz; vS = hs; vYy = position.y;',
    fHead: 'varying float vS; varying float vYy;',
    fColor: 'diffuseColor.rgb = mix(vec3(.036, .070, .018), vec3(.088, .125, .034), vS) * (.62 + .38 * smoothstep(-.8, .8, vYy)) * (.8 + .4 * texture2D(uNoise, vW.xz / 60. + vW.y / 45.).r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .76), uSnow * smoothstep(-.1, .75, vYy + (vS - .5) * .5) * .8);',
  });
  const tDepth = new THREE.MeshDepthMaterial(); tDepth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT;').replace('#include <begin_vertex>', 'vec3 transformed = position * aT.w + aT.xyz;'); };

  // ---------- Bruecken und Strommasten ----------
  const Solid = () => ({ p: [], n: [], c: [], a: [], quad(a, b, c, d, col, k = 0, base = 0) { const u = new V3().subVectors(b, a), v = new V3().subVectors(d, a), n = u.cross(v).normalize(); for (const q of [a, b, c, a, c, d]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(...col, k); this.a.push(base, 1); } },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.a, 2)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; } });
  {
    const S = Solid();
    for (const [w, rail, z0, z1, ...xy] of index.bridges) {
      const P = []; for (let i = 0; i < xy.length; i += 2) P.push([xy[i], -xy[i + 1]]);
      // fein unterteilen, damit das Deck nie im Gelaende verschwindet
      const Q2 = [P[0]]; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15)); for (let k = 1; k <= n; k++) Q2.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      let L = 0; const l = Q2.map((q, i) => L += i ? Math.hypot(q[0] - Q2[i - 1][0], q[1] - Q2[i - 1][1]) : 0);
      const y = Q2.map((q, i) => Math.max(z0 + (z1 - z0) * l[i] / L, groundAt(...q)) + .7), side = Q2.map((q, i) => { const a = Q2[Math.max(i - 1, 0)], b = Q2[Math.min(i + 1, Q2.length - 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d * w / 2, (b[0] - a[0]) / d * w / 2]; });
      const pt = (i, s, dy) => new V3(Q2[i][0] + side[i][0] * s, y[i] + dy, Q2[i][1] + side[i][1] * s), top = rail ? [126, 116, 106] : w > 6 ? [120, 120, 121] : [168, 160, 146], con = [186, 182, 172]; let last = 0;
      for (let i = 0; i + 1 < Q2.length; i++) {
        S.quad(pt(i, -1, 0), pt(i, 1, 0), pt(i + 1, 1, 0), pt(i + 1, -1, 0), top);
        for (const s of [1, -1]) S.quad(pt(i, s * 1.04, .5), pt(i, s * 1.04, -1.3), pt(i + 1, s * 1.04, -1.3), pt(i + 1, s * 1.04, .5), con, 64);
        const g = groundAt(...Q2[i]); if (i && y[i] - g > 5 && l[i] - last > 32) { last = l[i]; const [x, z] = Q2[i], e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * 1.1 + 0, z + b * 1.1]); for (let k = 0; k < 4; k++) { const a = e[k], b = e[(k + 1) % 4]; S.quad(new V3(a[0], g - 2, a[1]), new V3(a[0], y[i] - .5, a[1]), new V3(b[0], y[i] - .5, b[1]), new V3(b[0], g - 2, b[1]), con, 64); } }
      }
    }
    for (const [x, n] of index.pylons) { const z = -n, g = groundAt(x, z), h = 42, bar = (x0, y0, z0, x1, y1, z1, t) => { S.quad(new V3(x0 - t, y0, z0), new V3(x0 + t, y0, z0), new V3(x1 + t, y1, z1), new V3(x1 - t, y1, z1), [150, 156, 152], 64); S.quad(new V3(x0, y0, z0 - t), new V3(x0, y0, z0 + t), new V3(x1, y1, z1 + t), new V3(x1, y1, z1 - t), [150, 156, 152], 64); };
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(x + a * 3.2, g, z + b * 3.2, x + a * .3, g + h, z + b * .3, .22); for (const [y, w] of [[26, 9], [33, 7]]) bar(x - w, g + y, z, x + w, g + y + .1, z, .3); }
    scene.add(S.mesh(lmMat));
  }

  // ---------- Nachladen im Hintergrund ----------
  // Manche eingebetteten Seiten verbieten Worker von der eigenen Adresse; dann Quelltext selbst laden und als Blob starten.
  const at_ = f => new URL(f, import.meta.url).href, text = f => fetch(at_(f)).then(r => r.text()); let W, alive = false;
  const open = async blob => {
    const retry = () => { if (alive) return console.error('Worker-Fehler'); if (blob) return progress(-1); W = null; chunks.clear(); busy = 0; shadeBusy = false; open(true); };
    try {
      if (blob) { const [core, own] = await Promise.all([text('./vendor/three.core.js'), text('./worker.js')]); W = new Worker(URL.createObjectURL(new Blob([core.replace(/^export \{[^}]*\};?/m, ''), own.replace(/^import .*$/m, '')], { type: 'text/javascript' }))); }
      else W = new Worker(at_('./worker.js'), { type: 'module' });
    } catch { return retry(); }
    W.onerror = retry; W.onmessage = onMsg;
    W.postMessage({ t: 'init', H, HN, C, N, NR, ground, surf, bld: bb, idx: index.buildings, trees: tb, cnt: index.trees, canopy, cN: mn });
    if (blob) askShade(sunState);
  };
  const chunks = new Map(); let busy = 0, shadeBusy = false, shadeWant = null, shadowPos = new V3(1e9), shadowDirty = true, hiBusy = 0;
  const askShade = s => { if (!W) return; if (shadeBusy) { shadeWant = s; return; } shadeBusy = true; const h = Math.hypot(s.dir.x, s.dir.z) || 1; W.postMessage({ t: 'shadow', dx: s.dir.x / h, dz: s.dir.z / h, tan: Math.tan(Math.max(s.alt, .35) * Math.PI / 180) }); };
  const onMsg = ({ data: d }) => {
    alive = true;
    if (d.t === 'shadow') { const a = shade.image.data; for (let i = 0; i < a.length; i++) a[i] = THREE.DataUtils.toHalfFloat(d.o[i]); shade.needsUpdate = true; shadeBusy = false; if (shadeWant) { const s = shadeWant; shadeWant = null; askShade(s); } return; }
    busy--; const { b, tr } = d, k = chunks.get(d.r * C + d.c), at = (A, n, nn) => new THREE.BufferAttribute(A, n, nn);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', at(b.pos, 4)); g.setAttribute('normal', at(b.nor, 4, true)); g.setAttribute('color', at(b.col, 4, true)); g.setAttribute('aB', at(b.aux, 2)); g.setIndex(at(b.ind, 1));
    g.boundingSphere = new THREE.Sphere(new V3(0, (b.lo + b.hi) * 5, 0), 9600); k.cuts = b.cuts;
    if (b.ind.length) { const m = k.b = new THREE.Mesh(g, bMat); m.scale.setScalar(.1); m.position.set(b.ox, 0, b.oz); m.castShadow = m.receiveShadow = true; scene.add(m); }
    if (tr.data.length) {
      const ia = new THREE.InstancedBufferAttribute(tr.data, 4);
      k.t = tGeo.map(src => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', src.attributes.position); q.setAttribute('normal', src.attributes.normal); q.setAttribute('aT', ia); q.boundingSphere = new THREE.Sphere(new V3(0, 380, 0), 960); const m = new THREE.Mesh(q, tMat); m.customDepthMaterial = tDepth; m.position.set(tr.ox, 0, tr.oz); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return m; });
      k.solo = tr.solo; k.all = tr.data.length / 4;
    }
    shadowDirty = true;
  };

  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), tmp = new V3(), fwd = new V3();
  let sunState = sunAt(14); open(false);
  const api = {
    groundAt, surfAt, index, lmMat, Solid, sun, groundT,
    get ready() { return chunks.size - busy; },
    setTime(hour, xmas = false) {
      U.uSnow.value = xmas ? 1 : 0; const s = sunState = sunAt(hour, xmas); let i = 0; while (i < KEY.length - 2 && s.alt > KEY[i + 1][0]) i++;
      const a = KEY[i], b = KEY[i + 1], t = Math.min(Math.max((s.alt - a[0]) / (b[0] - a[0]), 0), 1), mix = j => a[j].map((v, k) => v + (b[j][k] - v) * t);
      U.uZen.value.fromArray(mix(1)); U.uHor.value.fromArray(mix(2)); U.uAway.value.fromArray(mix(3)); const sc = mix(4); U.uSunCol.value.fromArray(sc); U.uSun.value.copy(s.dir);
      U.uNight.value = THREE.MathUtils.smoothstep(-s.alt, -2.5, 5); U.uFog.value = 1 / THREE.MathUtils.lerp(26000, 38000, THREE.MathUtils.smoothstep(s.alt, 0, 30));
      sun.color.setRGB(...sc); sun.intensity = 1; const amb = a[5] + (b[5] - a[5]) * t;
      hemi.color.setRGB(...mix(1).map((v, k) => (v * .55 + mix(3)[k] * .7) * [2.2, 2.05, 1.9][k])); hemi.groundColor.setRGB(...mix(2).map((v, k) => v * [.42, .38, .30][k])); hemi.intensity = amb * (xmas ? 1 + 1.1 * U.uNight.value : 1); askShade(s); shadowDirty = true;
    },
    update(cam, dt, focus) {
      U.uTime.value += dt; cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm, cam.coordinateSystem, cam.reversedDepth); const p = cam.position;
      // Gelaende
      for (const t of tiles) {
        const d = t.box.distanceToPoint(p); t.d = d; t.mesh.visible = frustum.intersectsBox(t.box); t.mesh.geometry = LODS[d < 900 ? 0 : d < 3200 ? 1 : d < 7000 ? 2 : 3];
        if (t.st === 2) { t.u.uMix.value = Math.min(1, t.u.uMix.value + dt * 1.5); if (d > Q.hi * 1.5) { t.u.uHi.value.dispose(); t.u.uHi.value.image.close?.(); t.u.uHi.value = blank; t.u.uMix.value = 0; t.st = 0; } }
      }
      if (hiBusy < 2) { const t = tiles.filter(t => !t.st && t.d < Q.hi).sort((a, b) => a.d - b.d)[0]; if (t) { t.st = 1; hiBusy++; loadTex(`${D}g${t.r}${t.c}.webp`, true, Q.low ? 1024 : 0).then(x => { t.u.uHi.value = x; t.st = 2; }, () => setTimeout(() => t.st = 0, 5000)).finally(() => hiBusy--); } }
      // Stadt
      let best = null, bd = Q.view;
      for (let r = 0; r < CR; r++) for (let c = 0; c < C; c++) {
        const cx = -H + (c + .5) * CS, cz = -HN + (r + .5) * CS, d = Math.hypot(Math.max(Math.abs(p.x - cx) - CS / 2, 0), Math.max(Math.abs(p.z - cz) - CS / 2, 0)), id = r * C + c, k = chunks.get(id);
        if (!k) { if (d < bd) { bd = d; best = [r, c, id]; } continue; }
        if (Q.low && d > Q.view * 1.5 && (k.b || k.t)) { for (const m of [k.b, ...(k.t || [])]) if (m) { scene.remove(m); m.geometry.dispose(); } chunks.delete(id); continue; }      // Speicher auf Handys freigeben
        if (k.b) { k.b.visible = d < Q.view * 1.1; const n = d < 1900 * Q.lod ? 4 : d < 4000 * Q.lod ? 3 : d < 7500 * Q.lod ? 2 : 1; k.b.geometry.setDrawRange(0, k.cuts[n]); }
        if (k.t) { const lod = d < 1 ? 0 : d < 260 * Q.lod ? 1 : 2, near = d < 2000 * Q.lod, vis = d < 5200 * Q.lod; k.t.forEach((m, i) => { m.visible = vis && i === lod; m.geometry.instanceCount = near ? k.all : k.solo; }); }
      }
      if (best && W && busy < 3) { chunks.set(best[2], {}); busy++; W.postMessage({ t: 'chunk', r: best[0], c: best[1] }); }
      // Schattenkarte wandert mit
      cam.getWorldDirection(fwd); fwd.y = 0; tmp.copy(p).addScaledVector(fwd.normalize(), Q.sr * .75); tmp.y = groundAt(tmp.x, tmp.z);
      const need = Q.shadow && sunState.alt > .6; sun.castShadow = !!need;
      if (need && (shadowDirty && (api.sf = (api.sf || 0) + 1) % 15 === 0 || shadowPos.distanceTo(tmp) > Q.sr * .12)) { shadowPos.copy(tmp); shadowDirty = false; sun.shadow.needsUpdate = true; }
      if (need && shadowPos.x < 1e8) sun.target.position.copy(shadowPos); else sun.target.position.copy(tmp);
      sun.position.copy(sun.target.position).addScaledVector(sunState.dir, 4500);
      sky.position.copy(p);
    },
  };
  return api;
}
