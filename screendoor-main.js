// BLUE PHONE EDIT
// Screen Door Submarine. World units are meters: x east, y up, z south, sea surface at zero.
import * as T from './vendor/screendoor-three.js';
import * as M from './screendoor-models.js?v=2';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const FT = 3.28084, KN = 1.94384, D2R = Math.PI / 180;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('screendoor-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('screendoor-' + k, JSON.stringify(v)); } catch { } } };

// ---------- Dive sites ----------
const SITES = {
  monterey: {
    name: 'Monterey Canyon', blurb: 'A canyon as big as the Grand one, right off the beach', n: 768, km: 64, lat: 36.70, lon: -122.16, contour: 100, rough: 1,
    sand: [0xddd2ae, 0xd2c6a2, 0xc7bfa4, 0xd6cdb4], rock: [0x8f9695, 0x7f8c93, 0x9d998b, 0x87918c], decor: ['star', 'pen', 'vase', 'bush', 'anem', 'rockS', 'rockM', 'rockL', 'pen', 'cuke'],
    start: [36.7026, -121.9952, 232, 39],
    finds: [
      { id: 'node', name: 'Deep science station', note: 'A cabled node that sends live sound and data to shore from the canyon rim.', ll: [36.7125, -122.187], model: 'observatory', hd: 60 },
      { id: 'ruby', name: 'Gray whale fall', note: 'A whole skeleton on the canyon floor, feeding worms that eat bone.', ll: [36.613, -122.433], model: 'whaleBones', hd: 25 },
      { id: 'clams', name: 'Cold seep clam bed', note: 'Clams living off chemicals leaking from the mud instead of sunlight.', ll: [36.742, -122.262], cluster: ['clams', 16, 13] },
      { id: 'sponge', name: 'Sponge garden', note: 'Glass sponges and corals crowded on a canyon wall to catch the current.', ll: [36.7112, -121.9900], cluster: ['vase', 40, 16, 'bush'] }]
  },
  titanic: {
    name: 'Titanic', blurb: 'Two halves of the liner on a mud plain, over two miles down', n: 384, km: 30, lat: 41.7290, lon: -49.9475, contour: 20, rough: .8,
    sand: [0xd9cda9, 0xcfc29e, 0xd4c9ad, 0xc8bd9d], rock: [0x9a9a90, 0x8c9596], decor: ['star', 'cuke', 'rockS', 'anem', 'rockS', 'rockM'],
    start: [41.7405, -49.9500, 60, 165],
    finds: [
      { id: 'bow', name: 'Titanic, bow section', note: 'Still upright, buried deep at the nose where it plowed in.', ll: [41.7325, -49.9469], model: 'wreckBow', hd: 20, sink: 1.5, r: 95 },
      { id: 'stern', name: 'Titanic, stern section', note: 'Torn apart on the way down and facing the other way.', ll: [41.72639, -49.94833], model: 'wreckStern', hd: 200, sink: 1.5, r: 80 },
      { id: 'boilers', name: 'Boilers', note: 'Loose boilers that dropped straight down where the ship broke.', ll: [41.7275, -49.9466], cluster: ['boiler', 5, 26, 'plate'] }]
  },
  challenger: {
    name: 'Challenger Deep', blurb: 'The bottom of the Mariana Trench, the deepest place there is', n: 640, km: 60, lat: 11.36, lon: 142.40, contour: 200, rough: 1.1,
    sand: [0xe2d6a9, 0xd9cc9e, 0xe6dcb8, 0xcfc49c], rock: [0x93948f, 0x878f96, 0xa39d8c], decor: ['cuke', 'xeno', 'xeno', 'rockS', 'rockM', 'cuke'],
    start: [11.3425, 142.2020, 60, 165],
    finds: [
      { id: 'deepest', name: 'Deepest point on the grid', note: 'Nothing on Earth is lower. A lander marks the spot.', ll: [11.33337, 142.20630], model: 'lander', hd: 0 },
      { id: 'xeno', name: 'Giant single cells', note: 'Xenophyophores, one cell each and as big as your fist.', ll: [11.3318, 142.2125], cluster: ['xeno', 60, 12] },
      { id: 'cukes', name: 'Sea cucumber herd', note: 'They graze the ooze and drift off when bothered.', ll: [11.3365, 142.2150], cluster: ['cuke', 34, 12] }]
  }
};

// ---------- Renderer, light and water ----------
const cv = $('gl'), view = $('view');
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 1.6);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .15, 1400);
const sun = new T.DirectionalLight(0xffffff, 2.3), hemi = new T.HemisphereLight(0xe6f7ff, 0xa9b8ac, 1.75), lamp = new T.PointLight(0xfff0c4, 0, 60, 1.4);
sun.position.set(.45, 1, .3); scene.add(sun, hemi, lamp);
const U = { uTop: { value: new T.Color() }, uMid: { value: new T.Color() }, uBot: { value: new T.Color() }, uFog: { value: new T.Vector2(140, 470) }, uPing: { value: new T.Vector4(0, 0, 0, 0) }, uPaint: { value: 0 }, uLine: { value: 10 }, uClock: { value: 0 }, uAir: { value: 0 } };
const WATER = `uniform vec3 uTop,uMid,uBot; uniform vec2 uFog; uniform vec4 uPing; uniform float uPaint,uLine,uAir;
vec3 waterCol(vec3 d){ return d.y>0. ? mix(uMid,uTop,smoothstep(0.,.8,d.y)) : mix(uMid,uBot,smoothstep(0.,.65,-d.y)); }`;
function patch(m, near = 0, lines = 0) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <color_vertex>', '#include <color_vertex>\n#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)\nvColor.rgb=pow(vColor.rgb,vec3(2.2));\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + WATER).replace('#include <fog_fragment>', `
      vec3 dv=vW-cameraPosition; float dl=length(dv);
      if(uPing.w>0.||uPaint>0.){ float pd=distance(vW.xz,uPing.xy); float ring=uPing.w*exp(-pow((pd-uPing.z)/(3.+uPing.z*.02),2.));
        float ly=vW.y/uLine+.037; float ln=1.-clamp(abs(fract(ly-.5)-.5)/max(fwidth(ly),1e-4)/1.4,0.,1.);
        float done=step(pd,uPing.z)*uPaint*ln*${lines.toFixed(1)};
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.05,.38,.86),clamp(max(ring*.85,done*.9),0.,1.)); }
      if(uAir>.5&&vW.y<0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.24,.58,.76),1.-exp(vW.y*.16));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,waterCol(dv/max(dl,.001)),smoothstep(uFog.x,uFog.y,dl+${near.toFixed(1)}));`);
  };
  m.customProgramCacheKey = () => 'sds' + near + '_' + lines; return m;
}
const mat = patch(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const matSea = patch(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0, 1);
const matBit = patch(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .84 }));
{ const f = matBit.onBeforeCompile; matBit.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vColor.rgb,.62);\n#include <opaque_fragment>'); }; matBit.customProgramCacheKey = () => 'sdsbit'; }
const matSub = patch(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), -110);
const dome = new T.Mesh(new T.SphereGeometry(900, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vD;' + WATER + 'void main(){gl_FragColor=vec4(waterCol(normalize(vD)),1.);}' }));
dome.renderOrder = -5; dome.frustumCulled = false; scene.add(dome);
// underside of the surface, stepped like everything else
const top = new T.Mesh(new T.PlaneGeometry(1100, 1100, 160, 160), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: U, vertexShader: 'uniform float uClock;varying vec3 vW;varying float vH;void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;float h=sin(w.x*.09+uClock*.8)+sin(w.z*.07-uClock*.6)+sin((w.x+w.z)*.05+uClock*.5);w.y+=floor(h*2.)*.25;vH=h;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 vW;varying float vH;' + WATER + 'void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float k=abs(n.x)*1.5+floor(vH*2.+6.)*.05;vec3 dv=vW-cameraPosition;float dl=length(dv);vec3 c=mix(vec3(.80,.95,.98),vec3(.98,1.,1.),clamp(k,0.,1.));float al=1.;if(uAir>.5){c=mix(vec3(.25,.60,.80),vec3(.66,.88,.94),clamp(abs(n.x)*2.6+n.z*.6+floor(vH*2.+6.)*.035,0.,1.));al=mix(.74,1.,smoothstep(60.,260.,dl));}gl_FragColor=vec4(mix(c,waterCol(dv/dl),smoothstep(uFog.x,uFog.y,dl)),al);}' }));
top.rotation.x = -Math.PI / 2; top.frustumCulled = false; top.renderOrder = 1; scene.add(top);
const wave = (x, z) => (Math.sin(x * .09 + clock * .8) + Math.sin(z * .07 - clock * .6) + Math.sin((x + z) * .05 + clock * .5)) * .5 - .12; // same swell the surface shader draws

function geo(m) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('color', new T.BufferAttribute(m.col, 3, true)); g.computeBoundingSphere(); return g; }

// ---------- Seafloor from survey data ----------
let site, G; // G holds the height grid
async function loadGrid(id) {
  const s = SITES[id], buf = await (await fetch(`data/screendoor-${id}.bin`)).arrayBuffer();
  const raw = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = s.n, h = new Float32Array(n * n), half = n * n;
  for (let j = 0; j < n; j++) { let v = 0; for (let i = 0; i < n; i++) { const q = j * n + i; v = (v + (raw[q] | raw[half + q] << 8)) << 16 >> 16; h[q] = v / 2; } }
  return { h, n, cell: s.km * 1000 / n, half: s.km * 500 };
}
const toXZ = (s, la, lo) => [(lo - s.lon) * 111320 * Math.cos(s.lat * D2R), -(la - s.lat) * 110900];
function cub(a, b, c, d, t) { return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
function base(x, z) {
  const { h, n, cell, half } = G; const u = clamp((x + half) / cell - .5, 1, n - 2.001), v = clamp((z + half) / cell - .5, 1, n - 2.001), i = u | 0, j = v | 0, f = u - i, g = v - j, r = (q) => { const o = q * n + i; return cub(h[o - 1], h[o], h[o + 1], h[o + 2], f); };
  return cub(r(j - 1), r(j), r(j + 1), r(Math.min(j + 2, n - 1)), g);
}
function vnoise(x, z, s) { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(M.hash(i, s, j), M.hash(i + 1, s, j), f), lerp(M.hash(i, s, j + 1), M.hash(i + 1, s, j + 1), f), g) * 2 - 1; }
const OCT = [[170, 5.5], [66, 2.7], [25, 1.25], [9, .5], [3.4, .22]];
function detail(x, z, slope, cell) { let v = 0; const k = (.22 + Math.min(slope, 1.2) * 1.9) * site.rough; for (let o = 0; o < 5; o++) { const L = OCT[o][0]; if (L < cell * 2) break; v += vnoise(x / L, z / L, o + 11) * OCT[o][1]; } return v * k; }
function ground(x, z) { const b = base(x, z), sl = Math.hypot(base(x + 12, z) - b, base(x, z + 12) - b) / 12; return b + detail(x, z, sl, 1); }

const CH = 64, chunks = new Map(); let RAD = 480;
let scat, scatFlat;
function buildChunk(cx, cz, cell) {
  const n = CH / cell, w = n + 4, st = cell / 2, x0 = cx * CH, z0 = cz * CH, B = new Float32Array(w * w), H = new Int32Array(w * w), S = new Float32Array(w * w);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) B[j * w + i] = base(x0 + (i - 1.5) * cell, z0 + (j - 1.5) * cell);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const q = j * w + i, a = i < w - 1 ? B[q + 1] - B[q] : B[q] - B[q - 1], b = j < w - 1 ? B[q + w] - B[q] : B[q] - B[q - w], sl = Math.hypot(a, b) / cell;
    S[q] = sl; H[q] = Math.round((B[q] + detail(x0 + (i - 1.5) * cell, z0 + (j - 1.5) * cell, sl, cell)) / st);
  }
  const y0 = H[(w >> 1) * w + (w >> 1)] * st, P = [], C = [];
  const ch = new Int32Array(w * w * 4); // corner heights: 00 01 11 10 as (x,z)
  for (let j = 1; j < w - 1; j++) for (let i = 1; i < w - 1; i++) {
    const q = j * w + i, h = H[q], up = (a, b) => H[q + a] > h || H[q + b * w] > h || H[q + a + b * w] > h ? h + 1 : h;
    if (S[q] > .5) { // steep ground: shared ledges and ramps instead of single steps
      const lg = (a, b) => 2 * Math.round((h + H[q + a] + H[q + b * w] + H[q + a + b * w]) / 8);
      ch[q * 4] = lg(-1, -1); ch[q * 4 + 1] = lg(-1, 1); ch[q * 4 + 2] = lg(1, 1); ch[q * 4 + 3] = lg(1, -1); continue;
    }
    ch[q * 4] = up(-1, -1); ch[q * 4 + 1] = up(-1, 1); ch[q * 4 + 2] = up(1, 1); ch[q * 4 + 3] = up(1, -1);
  }
  const v = (x, h, z) => P.push(x * cell, h * st - y0, z * cell), paint = (c, k, m) => { const r = Math.min(255, (c >> 16) * k), g = Math.min(255, (c >> 8 & 255) * k), b = Math.min(255, (c & 255) * k); for (let i = 0; i < m; i++) C.push(r, g, b); };
  const wx = (i) => Math.round(x0 / cell) + i, wz = (j) => Math.round(z0 / cell) + j;
  const wall = (x1, z1, x2, z2, t1, t2, b1, b2, i, j) => {
    if (t1 <= b1 && t2 <= b2) return; v(x1, t1, z1); v(x1, b1, z1); v(x2, b2, z2); v(x1, t1, z1); v(x2, b2, z2); v(x2, t2, z2);
    const lay = Math.floor((t1 * st + vnoise(wx(i) * cell / 30, wz(j) * cell / 30, 4) * 3) / 2.2); const c = site.rock[(M.hash(lay, 3, 1) * site.rock.length) | 0]; paint(c, .86 + M.hash(wx(i), lay, wz(j)) * .2, 6);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = (j + 2) * w + i + 2, a = ch[q * 4], b = ch[q * 4 + 1], c = ch[q * 4 + 2], d = ch[q * 4 + 3];
    if (a + c > b + d ? a !== c : b === d) { v(i, a, j); v(i, b, j + 1); v(i + 1, d, j); v(i, b, j + 1); v(i + 1, c, j + 1); v(i + 1, d, j); }
    else { v(i, a, j); v(i, b, j + 1); v(i + 1, c, j + 1); v(i, a, j); v(i + 1, c, j + 1); v(i + 1, d, j); }
    const X = wx(i), Z = wz(j), mx = X * cell, mz = Z * cell, rk = S[q] + vnoise(mx / 34, mz / 34, 21) * .22 > .52, set = rk ? site.rock : site.sand;
    const pick = clamp((vnoise(mx / 41, mz / 41, 7) + 1) * .5 + (M.hash(X, 1, Z) - .5) * .45, 0, .999), col = set[(pick * set.length) | 0];
    paint(col, .93 + M.hash(X, 2, Z) * .13, 6);
    // walls on the east and south side of this tile, plus skirts at the chunk edge
    const e = (q + 1) * 4, s = (q + w) * 4, ww = (q - 1) * 4, nn = (q - w) * 4, k = 5;
    if (i === n - 1) wall(i + 1, j + 1, i + 1, j, c, d, Math.min(ch[e + 1], c) - k, Math.min(ch[e], d) - k, i, j);
    else { wall(i + 1, j + 1, i + 1, j, c, d, ch[e + 1], ch[e], i, j); wall(i + 1, j, i + 1, j + 1, ch[e], ch[e + 1], d, c, i, j); }
    if (i === 0) wall(0, j, 0, j + 1, a, b, Math.min(ch[ww + 3], a) - k, Math.min(ch[ww + 2], b) - k, i, j);
    if (j === n - 1) wall(i, j + 1, i + 1, j + 1, b, c, Math.min(ch[s], b) - k, Math.min(ch[s + 3], c) - k, i, j);
    else { wall(i, j + 1, i + 1, j + 1, b, c, ch[s], ch[s + 3], i, j); wall(i + 1, j + 1, i, j + 1, ch[s + 3], ch[s], c, b, i, j); }
    if (j === 0) wall(i + 1, 0, i, 0, d, a, Math.min(ch[nn + 2], d) - k, Math.min(ch[nn + 1], a) - k, i, j);
  }
  if (cell <= 2) { // life and loose rock
    const D = site.decor, m = 5 + (M.hash(cx, 77, cz) * 9 | 0);
    for (let t = 0; t < m; t++) {
      const lx = M.hash(cx, t * 3 + 1, cz) * CH, lz = M.hash(cx, t * 3 + 2, cz) * CH, id = D[(M.hash(cx, t * 3 + 3, cz) * D.length) | 0], src = scat[id], ci = Math.floor(lx / cell), cj = Math.floor(lz / cell);
      const y = H[(cj + 2) * w + ci + 2] * st - y0 - .05, an = M.hash(cx, t + 200, cz) * 6.283, k = .75 + M.hash(cx, t + 300, cz) * .7, ca = Math.cos(an) * k, sa = Math.sin(an) * k, p = src.pos;
      for (let o = 0; o < p.length; o += 3) P.push(lx + p[o] * ca + p[o + 2] * sa, y + p[o + 1] * k, lz - p[o] * sa + p[o + 2] * ca);
      for (let o = 0; o < src.col.length; o++) C.push(src.col[o]);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(C), 3, true)); g.computeBoundingSphere();
  const me = new T.Mesh(g, matSea); me.position.set(x0, y0, z0); me.matrixAutoUpdate = false; me.updateMatrix(); return me;
}
function stream(budget) {
  const c = cam.position, x = Math.floor(c.x / CH), z = Math.floor(c.z / CH), r = Math.ceil(RAD / CH), want = [], seen = new Set();
  if (c.y - base(c.x, c.z) < RAD + 500) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const cx = x + i, cz = z + j, mx = (cx + .5) * CH, mz = (cz + .5) * CH, flat = Math.hypot(mx - c.x, mz - c.z); if (flat > RAD + 40) continue;
    const key = cx + ',' + cz; let old = chunks.get(key); const hy = old ? old.y : base(mx, mz), d = Math.hypot(flat, Math.max(0, Math.abs(hy - c.y) - (old ? old.span : 40)));
    if (d > RAD + 40) continue; seen.add(key);
    const nd = Math.max(0, d - 40), cell = nd < 34 ? 1 : nd < 130 ? 2 : nd < 270 ? 4 : 8;
    if (!old || old.cell !== cell) want.push([d + (old ? 220 : 0), cx, cz, cell, key]);
  }
  for (const [k, o] of chunks) if (!seen.has(k)) { scene.remove(o.mesh); o.mesh.geometry.dispose(); chunks.delete(k); }
  want.sort((a, b) => a[0] - b[0]); const t0 = performance.now();
  for (const [, cx, cz, cell, key] of want) {
    const o = chunks.get(key), mesh = buildChunk(cx, cz, cell); if (o) { scene.remove(o.mesh); o.mesh.geometry.dispose(); }
    scene.add(mesh); const bs = mesh.geometry.boundingSphere; chunks.set(key, { mesh, cell, y: mesh.position.y + bs.center.y, span: Math.max(20, bs.radius - 40) });
    if (performance.now() - t0 > budget) break;
  }
  return want.length;
}
function clearChunks() { for (const o of chunks.values()) { scene.remove(o.mesh); o.mesh.geometry.dispose(); } chunks.clear(); }

// ---------- Boat, drone, finds, whale, fish ----------
const boat = new T.Group(), rov = new T.Group(), finds = new T.Group(), scaleSet = new T.Group(); let prop, whaleM, fishM, whaleGeo;
scene.add(boat, rov, finds);
const modelCache = {}; const getGeo = (k) => modelCache[k] ??= geo(scat[k] || M[k]());
const SCALE = [['diver', 'Diver, six feet', 58, 6, 15], ['bus', 'School bus', 38, 5, 16], ['whale', 'Sperm whale', 12, 4, 18]];
function placeFinds() {
  finds.traverse((o) => o.isInstancedMesh && o.dispose()); finds.clear();
  for (const f of site.finds) {
    [f.x, f.z] = toXZ(site, ...f.ll); f.y = ground(f.x, f.z); f.found = !!found[f.id]; f.heard = f.found; f.r ||= 24;
    if (f.model) { const m = new T.Mesh(getGeo(f.model), mat); m.position.set(f.x, f.y - (f.sink || .1), f.z); m.rotation.y = (90 - f.hd) * D2R; finds.add(m); }
    else {
      const [k, n, rad, k2] = f.cluster;
      for (let i = 0; i < n; i++) { const a = M.hash(i, 5, 9) * 6.283, q = Math.sqrt(M.hash(i, 6, 9)) * rad, x = f.x + Math.cos(a) * q, z = f.z + Math.sin(a) * q, big = k === 'boiler'; const m = new T.Mesh(getGeo(k2 && i % 3 === 2 && !big ? k2 : k), mat); m.position.set(x, ground(x, z) - .15, z); m.rotation.y = a * 3; if (!big) m.scale.setScalar(.8 + M.hash(i, 7, 9) * .8); finds.add(m); }
      if (k === 'boiler') for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 8 + i * 1.7, x = f.x + Math.cos(a) * q, z = f.z + Math.sin(a) * q, m = new T.Mesh(getGeo('plate'), mat); m.position.set(x, ground(x, z), z); m.rotation.set(0, i * 1.3, 0); finds.add(m); }
    }
  }
}

// ---------- State ----------
let clock = 0, found = store.get('found', {}), mode = 'sub', warp = 1, nose = false, scaleOn = false, lost = false, ready = false, wantLaunch = false, ballWas = 0;
const S = {}, D = { on: false }, input = { x: 0, y: 0, thr: 0, ball: 0, lift: 0, tilt: 0 };
let noise = 0, pingHeat = 0, whale = null, whaleWait = 40, ping = null, calm = 0;
const orbit = { yaw: 145, el: 24, dist: 225 }, orbitD = { yaw: 160, el: 20, dist: 8.5 }; const orb = () => mode === 'sub' ? orbit : orbitD;
function resetSub() {
  const [la, lo, dp, hd] = site.start, [x, z] = toXZ(site, la, lo);
  Object.assign(S, { x, z, y: -dp, hd, pitch: 0, roll: 0, v: 0, vy: 0, yr: 0, hull: 100, by: 0, pr: 0, dig: 0, down: false, cool: 0, splash: 0, park: 0, f: null }); clearBits(); resetGauge(); airCam = false; shake = 0; Object.assign(D, { on: false }); mode = 'sub'; rov.visible = false; lost = false; $('lost').hidden = true; whale = null; whaleWait = 40; pingHeat = 0; wantLaunch = false; setSlider(1, 0); setSlider(2, 0); setWarp(1); labels();
}
const fwd = (h) => [Math.sin(h * D2R), -Math.cos(h * D2R)];

// The boat is one stiff body. Each rib has its own keel depth, so a nose can hang on a slope while the tail drops,
// and ribs that leave the water lose their lift and pull that end back down.
const RIBS = [[-82, 2], [-68, 7], [-48, 6], [-25, 6.4], [0, 6.4], [25, 6.4], [48, 6.4], [68, 6.2], [80, 4.8]], IN = 12 / (170 * 170);
function stepSub(dt, active) {
  const st = active ? input : { x: 0, y: 0, thr: 0, ball: S.park }, vmax = 10.3;
  const tgt = st.thr >= 0 ? st.thr * vmax : st.thr * 3.5; S.v += (tgt - S.v) * (1 - Math.exp(-dt / 13)); if (S.down) S.v *= Math.exp(-dt * .5);
  if (Math.abs(S.v) < .02 && !tgt) S.v = 0;
  const turn = st.x * S.v / 300 / D2R; S.yr += (turn - S.yr) * (1 - Math.exp(-dt / 3.5)); if (S.down) S.yr *= Math.exp(-dt); S.hd = (S.hd + S.yr * dt + 360) % 360;
  S.by += (st.ball * 2.4 - S.by) * (1 - Math.exp(-dt / 6)); S.cool -= dt; S.splash -= dt;
  const [fx, fz] = fwd(S.hd), sp = Math.sin(S.pitch * D2R), cp = Math.cos(S.pitch * D2R);
  // water lift, rib by rib
  let wet = 1, tip = 0; const old = S.f, f = [];
  if (S.y > -75) {
    wet = 0; for (let i = 0; i < 9; i++) { const [q, rad] = RIBS[i], x = S.x + fx * q, z = S.z + fz * q, u = clamp((wave(x, z) - (S.y + q * sp - rad)) / (2 * rad), 0, 1); f.push(u); wet += u / 9; tip -= 9.81 * (1 - u) * q / 9 * IN; }
    if (old) { // slaps and breakouts
      let slam = 0, at = 0; for (let i = 0; i < 9; i++) { const w = S.vy + S.pr * D2R * RIBS[i][0]; if (f[i] > .12 && old[i] <= f[i] && old[i] < .8 && w < -2.4 && -w * (1 - old[i]) > slam) { slam = -w * (1 - old[i]); at = RIBS[i][0]; } if (old[i] > .97 && f[i] <= .97 && w > 2 && i > 5) burst(S.x + fx * RIBS[i][0], S.z + fz * RIBS[i][0], w * .6, 26); }
      if (slam > 1.9 && S.splash < 0) { S.splash = 1.4; flop(slam, at, fx, fz); }
    }
    S.f = f;
  } else S.f = null;
  const bite = clamp(Math.abs(S.v) / 3, 0, 1) * Math.sign(S.v || 1), rise = st.y < 0 ? 18 + 14 * clamp(st.ball, 0, 1) : 18, want = -st.y * rise * bite, hold = S.down ? (S.by < -.2 ? .04 : .35) : 1;
  const lag = S.pr > -1.5 && S.vy > 1.6 ? .16 : 1; // a rising hull drags a lot of water with it, so the bow hangs before it drops
  S.pr += ((want - S.pitch) * .05 * hold - S.pr * (S.down ? 1.1 : .45)) * wet * dt + tip * lag / D2R * dt;
  S.vy += ((S.v * sp + S.by - S.vy) / 2.2 * wet - 9.81 * (1 - wet) * (S.vy > 0 ? .62 : 1)) * dt;
  if (wet < .999) { const drag = Math.exp(-dt * .35 * wet); S.vy *= drag; S.pr *= drag; }
  S.x += fx * S.v * cp * dt; S.z += fz * S.v * cp * dt; S.y += S.vy * dt; S.pitch = clamp(S.pitch + S.pr * dt, -48, 48);
  const lim = G.half - 1500; S.x = clamp(S.x, -lim, lim); S.z = clamp(S.z, -lim, lim);
  // seafloor contact
  let gap = 1e9, hit = 0, where = 0, touch = false; const y0 = S.y, p0 = S.pitch, gr = RIBS.map(([q]) => ground(S.x + fx * q, S.z + fz * q));
  for (let k = 0; k < 4; k++) {
    let worst = -1e-3, wi = -1; const sn = Math.sin(S.pitch * D2R); for (let i = 0; i < 9; i++) { const c = S.y + RIBS[i][0] * sn - RIBS[i][1] - gr[i]; if (!k) gap = Math.min(gap, c); if (c + S.dig < worst) { worst = c + S.dig; wi = i; } }
    if (wi < 0) break; const q = RIBS[wi][0], push = -worst / (1 + q * q * IN); touch = true; if (!k) { hit = -worst / dt; where = q; }
    S.y += push; S.pitch = clamp(S.pitch + push * q * IN / D2R, -48, 48);
  }
  if (touch) {
    S.vy = Math.min(Math.max(S.vy + (S.y - y0) / dt, S.vy), Math.max(S.vy, .4)); S.pr = clamp(S.pr + (S.pitch - p0) / dt, -6, 6);
    if (hit > .8 && S.cool < 0) { S.cool = 1.6; crash(hit, where, fx, fz); if (active && hit > 2) setSlider(1, 0); S.v *= clamp(1 - hit * .13, .2, 1); S.dig = Math.min(2.4, S.dig + Math.min(1.3, hit * .22)); }
    if (S.by < -.2) S.dig = Math.min(2.8, S.dig + dt * .09 * -S.by);
    const a = ground(S.x + fz * 9, S.z - fx * 9), b = ground(S.x - fz * 9, S.z + fx * 9); S.roll += (clamp(Math.atan2(a - b, 18) / D2R, -20, 20) * (S.by < 0 ? 1 : .4) - S.roll) * (1 - Math.exp(-dt / 5));
    const stir = Math.abs(S.v) * .5 + Math.abs(S.pr) * .9 + Math.max(0, -S.vy) * 2; if (Math.random() < stir * dt * 9) { let i = 0, m = 1e9; for (let j = 0; j < 9; j++) { const c = S.y + RIBS[j][0] * sp - RIBS[j][1] - gr[j] + Math.random() * 1.2; if (c < m) { m = c; i = j; } } silt(S.x + fx * RIBS[i][0], S.z + fz * RIBS[i][0], 5, 1.4); }
  } else { S.roll += (S.yr * 5 - S.roll) * (1 - Math.exp(-dt / 3)); if (gap > .6) S.dig = Math.max(0, S.dig - dt * .5); }
  S.down = touch || gap < .15;
  if (S.f && Math.abs(S.v) > 1.5 && wet < .985 && Math.random() < dt * 14) { const q = Math.random() * 170 - 85, sd = Math.random() < .5 ? -1 : 1; foam(S.x + fx * q - fz * sd * 7, S.z + fz * q + fx * sd * 7, 1.6 + Math.random() * 2); foam(S.x - fx * 88 + (Math.random() - .5) * 9, S.z - fz * 88 + (Math.random() - .5) * 9, 2 + Math.random() * 3); }
  const dep = -S.y; if (dep > 300) { S.hull -= dt * (dep - 300) / 45; if (Math.random() < dt * .7) creak(); }
  if (S.hull <= 0 && !lost) { lost = true; $('lost').hidden = false; setWarp(1); }
  return gap;
}
function crash(v, q, fx, fz) {
  const dmg = Math.max(0, v - .9) * 11, x = S.x + fx * q, z = S.z + fz * q; S.hull -= dmg; shake = Math.min(1, shake + v * .16); setWarp(1); thud(); rush(1.8, .3, 260); for (let i = 0; i < Math.min(4, v); i++) setTimeout(creak, 250 + i * 420);
  const n = Math.min(330, 90 + v * 55); for (let i = 0; i < 6; i++) { const o = q - Math.sign(q || 1) * i * 9 * Math.min(1, v / 3); silt(S.x + fx * o + rnd(5), S.z + fz * o + rnd(5), n / 6, (3.6 + v * 1.3) * (1 - i * .09)); } if (dmg > 8) for (let i = 0; i < 26; i++) bit(3, x + rnd(8), S.y + q * Math.sin(S.pitch * D2R) + rnd(6), z + rnd(8), rnd(2), 2 + Math.random() * 3, rnd(2), .25 + Math.random() * .4, 4 + Math.random() * 3, 0xffffff);
  if (dmg > 1) toast(dmg > 24 ? 'That was the bottom, at full send. Hull is hurting.' : dmg > 8 ? 'Hard strike. Hull took damage.' : 'Bumped the bottom.');
}
function flop(v, q, fx, fz) {
  shake = Math.min(1, shake + v * .11); thud(); rush(2.6, Math.min(.6, .12 + v * .06), 900); const n = Math.min(26, 8 + v * 2.4 | 0);
  for (let i = 0; i < n; i++) { const s = q + rnd(34); if (Math.abs(s) > 86) continue; for (const sd of [-1, 1]) { const x = S.x + fx * s - fz * sd * 6.5, z = S.z + fz * s + fx * sd * 6.5; for (let k = 0; k < 4; k++) { const o = (2 + Math.random() * 4) * (.5 + v * .12); bit(1, x, 0, z, -fz * sd * o + rnd(1.5), (5 + Math.random() * 11) * (.5 + v * .13), fx * sd * o + rnd(1.5), .5 + Math.random() * 1.7, 6, Math.random() < .3 ? 0xcdeefa : 0xffffff); } foam(x - fz * sd * 4, z + fx * sd * 4, 2.5 + Math.random() * 4); } }
  if (v > 4.5) { S.hull -= (v - 4) * 1.2; toast('Belly flop. The whole crew spilled their coffee.'); }
}
// ---------- Loose bits: silt, spray, foam and bubbles share one pool ----------
const BN = 1100, bits = Array.from({ length: BN }, () => ({ k: -1 })); let bitI = 0, bitsM, shake = 0, airCam = false; const bo = new T.Object3D(), bc = new T.Color(), rnd = (r) => (Math.random() - .5) * 2 * r;
function bit(k, x, y, z, vx, vy, vz, size, life, c) { const b = bits[bitI = (bitI + 1) % BN]; b.k = k; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.s = size; b.l = life; b.t = 0; b.r = Math.random() * 6.3; bc.setRGB((c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, T.LinearSRGBColorSpace); bitsM?.setColorAt(bitI, bc); if (bitsM) bitsM.instanceColor.needsUpdate = true; }
function silt(x, z, n, pow) { const g = ground(x, z), c = site.sand; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = Math.random(), v = (.4 + Math.random()) * pow; bit(0, x + Math.cos(a) * q * 9, g + Math.random() * 2, z + Math.sin(a) * q * 9, Math.cos(a) * v * 2.1, (.2 + Math.random()) * pow * 1.05, Math.sin(a) * v * 2.1, (.6 + Math.random() * 1.5) * Math.min(3.4, .4 + pow * .42), 7 + Math.random() * 11, c[Math.random() * c.length | 0]); } }
const foam = (x, z, s) => bit(2, x, 0, z, rnd(.5), 0, rnd(.5), s, 4 + Math.random() * 4, 0xffffff);
const burst = (x, z, v, n) => { for (let i = 0; i < n; i++) bit(1, x + rnd(5), 0, z + rnd(5), rnd(3), v * (.6 + Math.random()), rnd(3), .4 + Math.random() * .9, 5, 0xffffff); for (let i = 0; i < 5; i++) foam(x + rnd(8), z + rnd(8), 3); };
function clearBits() { for (const b of bits) b.k = -1; }
function stepBits(dt) {
  let last = 0; for (let i = 0; i < BN; i++) {
    const b = bits[i]; if (b.k >= 0 && (b.t += dt) > b.l) b.k = -1;
    if (b.k < 0) { bo.scale.setScalar(0); bo.updateMatrix(); bitsM.setMatrixAt(i, bo.matrix); continue; }
    last = i + 1; const u = b.t / b.l; let s = b.s, flat = 1;
    if (b.k === 1) { b.vy -= 9.81 * dt; if (b.y < -.6 && b.vy < 0) { b.k = 2; b.t = 0; b.l = 3; b.vx *= .1; b.vz *= .1; } }
    else if (b.k === 2) { b.y = wave(b.x, b.z) + .15; s *= (.6 + u) * Math.min(1, (1 - u) * 2.2); flat = .16; }
    else if (b.k === 3) { b.vy += (3 - b.vy) * dt; const d = Math.exp(-dt); b.vx *= d; b.vz *= d; if (b.y > -1) b.k = -1; }
    else { const d = Math.exp(-dt * .95); b.vx *= d; b.vz *= d; b.vy = b.vy * d - .05 * dt; s *= (.45 + 1.15 * Math.sqrt(u)) * Math.min(1, (1 - u) * 1.8); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; bo.position.set(b.x, b.y, b.z); bo.rotation.set(0, b.r, 0); bo.scale.set(s, s * flat, s); bo.updateMatrix(); bitsM.setMatrixAt(i, bo.matrix);
  }
  bitsM.count = last; bitsM.visible = last > 0; bitsM.instanceMatrix.needsUpdate = true;
}
// ---------- Pressure gauge ----------
const GMAX = 500, psi = (d) => Math.max(0, d) * 1.459, gAng = (v) => -135 + clamp(v / GMAX, 0, 1.03) * 270; let glass = 0, needle = 0, gTimer = 0;
const SVG = (t, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
(() => {
  const at = (v, q) => { const a = gAng(v) * D2R; return [64 + Math.sin(a) * q, 64 - Math.cos(a) * q]; }, arc = (a, b, q, c) => { const [x, y] = at(a, q), [u, v] = at(b, q); SVG('path', { d: `M${x} ${y}A${q} ${q} 0 0 1 ${u} ${v}`, stroke: c, 'stroke-width': 6, fill: 'none' }, $('gDial')); };
  arc(355, 437, 47, '#f0b429'); arc(437, 500, 47, '#d23c1e');
  for (let v = 0; v <= 500; v += 25) { const big = v % 100 === 0, [x, y] = at(v, 51), [u, w] = at(v, big ? 41 : 46); SVG('line', { x1: x, y1: y, x2: u, y2: w, stroke: '#173b5c', 'stroke-width': big ? 2.4 : 1.1 }, $('gDial')); if (big) { const [a, b] = at(v, 32); SVG('text', { x: a, y: b + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#173b5c' }, $('gDial')).textContent = v; } }
  // cracks run as jagged rays from an impact point out to the rim, joined by broken rings
  const web = (id, cx, cy, n, seed, rings) => { const g = $(id), rays = []; for (let i = 0; i < n; i++) { let a = i / n * 6.283 + M.hash(i, seed, 1) * .5, x = cx, y = cy, pts = [[x, y]]; for (let k = 0; k < 14; k++) { const l = 5 + M.hash(i, seed, k + 2) * 7; a += (M.hash(k, seed, i + 40) - .5) * .7; x += Math.cos(a) * l; y += Math.sin(a) * l; const q = Math.hypot(x - 64, y - 64); if (q > 54) { x = 64 + (x - 64) * 54 / q; y = 64 + (y - 64) * 54 / q; pts.push([x, y]); break; } pts.push([x, y]); } rays.push(pts); }
    let d = rays.map((p) => 'M' + p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')).join(''); for (let k = 1; k <= rings; k++) for (let i = 0; i < n; i++) if (M.hash(i, k, seed) > .25) { const a = rays[i][Math.min(k, rays[i].length - 1)], b = rays[(i + 1) % n][Math.min(k, rays[(i + 1) % n].length - 1)]; d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
    SVG('path', { d, stroke: '#24506f', 'stroke-width': 1.5, fill: 'none', transform: 'translate(.8 .9)', opacity: .75 }, g); SVG('path', { d, stroke: '#fff', 'stroke-width': 1.3, fill: 'none' }, g); SVG('circle', { cx, cy, r: 2.2, fill: '#fff', stroke: '#24506f' }, g); };
  web('gC1', 88, 40, 5, 3, 0); web('gC2', 40, 82, 7, 8, 1); web('gC3', 66, 58, 11, 5, 3);
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, q = 16 + M.hash(i, 4, 4) * 26, x = 64 + Math.cos(a) * q, y = 64 + Math.sin(a) * q, pts = [0, 1, 2].map((k) => { const b = k * 2.1 + M.hash(i, k, 9) * 1.2, r = 5 + M.hash(i, k, 7) * 9; return (x + Math.cos(b) * r).toFixed(1) + ',' + (y + Math.sin(b) * r).toFixed(1); }).join(' '); const e = SVG('polygon', { points: pts, class: 'shard' }, $('gShards')); e.style.setProperty('--dx', (Math.cos(a) * 46).toFixed(0) + 'px'); e.style.setProperty('--r', (M.hash(i, 1, 2) * 500 - 250).toFixed(0) + 'deg'); e.style.animationDelay = (M.hash(i, 3, 3) * .18).toFixed(2) + 's'; }
})();
function resetGauge() { glass = 0; needle = 0; clearTimeout(gTimer); $('gauge').setAttribute('class', ''); }
function breakGlass(n) {
  glass = n; const e = $('gauge'); e.setAttribute('class', 'c' + n); void e.offsetWidth; e.classList.add('zoom'); clearTimeout(gTimer); gTimer = setTimeout(() => e.classList.remove('zoom'), n === 3 ? 3400 : 2600); setWarp(1); shake = Math.min(1, shake + .12 * n);
  for (let i = 0; i < 3 + n * 5; i++) setTimeout(() => blip(2400 + Math.random() * 3800, .07 + Math.random() * .2, .1, 'triangle'), i * (n === 3 ? 34 : 55) * Math.random()); if (n === 3) rush(.7, .35, 5200); creak();
  toast(['', 'The gauge glass just cracked. Come up now and she holds.', 'Second crack. This is the last warning before the hull gives.', 'Glass is gone and the hull is giving. Ballast up, now.'][n], 7);
}
function stepGauge(dt) {
  const d = -S.y, p = psi(d); needle += (p - needle) * (1 - Math.exp(-dt * 3)); const quake = p > 355 ? (p - 355) / 90 * Math.sin(clock * 47) * 1.6 : 0; $('gNeedle').setAttribute('transform', `rotate(${(gAng(needle) + quake).toFixed(2)} 64 64)`);
  const n = d > 302 ? 3 : d > 284 ? 2 : d > 264 ? 1 : 0; if (n > glass && !lost && ready) breakGlass(n); $('gauge').classList.toggle('hot', d > 244);
}
function stepDrone(dt) {
  const f = input.y * 1.8, turn = input.x * 42; D.hd = (D.hd + turn * Math.min(dt, 1) + 360) % 360; D.v += (f - D.v) * (1 - Math.exp(-dt / .8)); D.vy += (input.lift * 2.2 - D.vy) * (1 - Math.exp(-dt / .7));
  const [fx, fz] = fwd(D.hd); let nx = D.x + fx * D.v * dt, nz = D.z + fz * D.v * dt; const g1 = floorAt(nx, nz, D.y);
  if (g1 + .9 > D.y + 2.2) { D.v = 0; } else { D.x = nx; D.z = nz; }
  D.y = Math.min(-2, D.y + D.vy * dt); const g = floorAt(D.x, D.z, D.y) + .95; if (D.y < g) { if (D.vy < -.7) silt(D.x, D.z, 14, .45); D.y = g; D.vy = Math.max(0, D.vy); } return D.y - g;
}
const ray = new T.Vector3();
function floorAt(x, z, y) { // wrecks are solid to the drone, as simple decks
  let h = ground(x, z);
  for (const f of site.finds) if (f.model === 'wreckBow' || f.model === 'wreckStern') { const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > 8000) continue; const a = (f.hd) * D2R, u = dx * Math.sin(a) - dz * Math.cos(a), v = dx * Math.cos(a) + dz * Math.sin(a), bow = f.model === 'wreckBow'; const s = bow ? 74 - u : u + 52; if (s < 0 || s > (bow ? 136 : 100)) continue; const w = 14.4 * Math.min(1, Math.pow((s + 1) / 40, .6)); if (Math.abs(v) < w) h = Math.max(h, f.y + (bow ? (s < 39 ? 13.6 : s < 57 ? 9.6 : 19) : 11)); }
  return h;
}

// ---------- Sonar ----------
const chart = document.createElement('canvas'); let cx2, cimg, stamps = [];
function initChart() {
  chart.width = chart.height = G.n; cx2 = chart.getContext('2d'); cimg = cx2.createImageData(G.n, G.n); const d = cimg.data;
  for (let i = 0; i < G.n * G.n; i++) { d[i * 4] = 247; d[i * 4 + 1] = 246; d[i * 4 + 2] = 236; d[i * 4 + 3] = 255; }
  const keep = store.get('chart-' + site.id, []); stamps = []; for (const s of keep) reveal(s[0], s[1], s[2], true); cx2.putImageData(cimg, 0, 0);
}
function reveal(x, z, r, quiet) {
  const { n, cell, half, h } = G, u = (x + half) / cell, v = (z + half) / cell, q = r / cell, d = cimg.data, ci = site.contour, i0 = Math.max(0, u - q | 0), i1 = Math.min(n - 2, u + q + 1 | 0), j0 = Math.max(0, v - q | 0), j1 = Math.min(n - 2, v + q + 1 | 0);
  const lo = G.lo ??= h.reduce((a, b) => Math.min(a, b), 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if ((i + .5 - u) ** 2 + (j + .5 - v) ** 2 > q * q) continue; const o = j * n + i, y = h[o], p = o * 4; let c;
    if (y > 0) c = [225, 207, 160]; else { const k = Math.floor(y / ci), edge = k !== Math.floor(h[o + 1] / ci) || k !== Math.floor(h[o + n] / ci), t = Math.pow(y / lo, .8); c = edge ? [24, 100, 184] : [222 - t * 110, 240 - t * 66, 248 - t * 26]; }
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
  }
  if (!quiet) { stamps.push([x | 0, z | 0, r | 0]); if (r > 300) store.set('chart-' + site.id, [...store.get('chart-' + site.id, []), [x | 0, z | 0, r | 0]].slice(-300)); cx2.putImageData(cimg, 0, 0, i0, j0, i1 - i0 + 1, j1 - j0 + 1); }
}
const me = () => mode === 'sub' ? S : D;
function doPing() {
  if (lost || !ready || (ping && ping.r < 700)) return; const p = me(), range = mode === 'sub' ? 3200 : 700; pingHeat += mode === 'sub' ? 1 : .25; noise = 1;
  ping = { x: p.x, z: p.z, r: 0, range, depth: p.y - ground(p.x, p.z), t: 0, back: false }; blip(1180, 1.1, .3); calm = 0;
}
function stepPing(dt) {
  if (!ping) { U.uPing.value.w = 0; return; } ping.t += dt; ping.r = ping.t * 300; // slowed so the sweep can be seen
  U.uPing.value.set(ping.x, ping.z, ping.r, clamp(1.3 - ping.r / 700, 0, 1)); U.uPaint.value = clamp(1.4 - ping.t / 14, 0, 1);
  if (!ping.back && ping.t > Math.min(6, ping.depth * 2 / 1500 + .5)) {
    ping.back = true; blip(1080, .8, .09); reveal(ping.x, ping.z, ping.range); let near = 0;
    for (const f of site.finds) if (!f.heard && Math.hypot(f.x - ping.x, f.z - ping.z) < (mode === 'sub' ? 9000 : 1500)) { f.heard = true; near++; }
    toast(near ? 'New contact. Follow the arrow, then launch the drone.' : 'Echo back. Chart updated.');
  }
  if (ping.t > 20) { ping = null; U.uPaint.value = 0; }
}

// ---------- The listener ----------
function stepWhale(dt) {
  if (!whale) { whaleWait -= dt * (noise > .6 ? 2 : pingHeat > 2.5 ? 3 : 0); if (whaleWait < 0) { const a = Math.random() * 6.28; whale = { a, d: 620, t: 0, click: 2 }; whaleM.visible = true; toast('Something down there just pinged back.'); clicks(); } return; }
  whale.t += dt; const c = me(), gone = whale.t > 75, tgt = gone ? 700 : mode === 'sub' ? 62 : 17; whale.d += clamp(tgt - whale.d, -9 * dt, 9 * dt); whale.a += dt * 4 / Math.max(whale.d, 40);
  const x = c.x + Math.cos(whale.a) * whale.d, z = c.z + Math.sin(whale.a) * whale.d, y = Math.max(ground(x, z) + 6, Math.min(-6, c.y + 5 + Math.sin(whale.t * .3) * 4)), px = whaleM.position.x, pz = whaleM.position.z;
  whaleM.position.set(x, y, z); const dx = x - px, dz = z - pz; if (dx * dx + dz * dz > 1e-6) { const want = Math.atan2(-dz, dx); let q = want - whaleM.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); whaleM.rotation.y += q * Math.min(1, dt * 2); } whaleM.rotation.z = Math.sin(whale.t * 1.4) * .05;
  if ((whale.click -= dt) < 0) { whale.click = 5 + Math.random() * 4; if (whale.d < 400) clicks(); }
  if (whale.d < (mode === 'sub' ? 90 : 30) && !found.whale) log('whale', 'Sperm whale', 'It heard you first. Whales click to see in the dark, the same trick as your sonar.');
  if (gone && whale.d > 650) { whale = null; whaleWait = 160; whaleM.visible = false; }
}
function log(id, name, note) { found[id] = { name, note }; store.set('found', found); toast('Logged: ' + name + '. ' + note, 8); [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, .35, .13), i * 110)); drawLog(); }

// ---------- Sound, all made here ----------
let AC, master, hum, humG, sound = store.get('sound', true);
function audio() { if (AC || !sound) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination); hum = AC.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 38; humG = AC.createGain(); humG.gain.value = 0; hum.connect(humG).connect(master); hum.start(); } catch { AC = null; } }
function blip(f, len, vol, type = 'sine', to) { if (!AC || !sound) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + .05); }
function rush(len, vol, freq) { if (!AC || !sound) return; const n = AC.sampleRate * len | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const o = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); o.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; o.connect(f).connect(g).connect(master); o.start(); }
const thud = () => blip(70, .7, .6, 'triangle', 30), creak = () => blip(150 + Math.random() * 90, .9, .12, 'sawtooth', 60), clicks = () => { for (let i = 0; i < 9; i++) setTimeout(() => blip(2100, .03, .16, 'square', 700), i * (120 - i * 9)); };

// ---------- Controls ----------
const slid = { 1: 0, 2: 0 };
function setSlider(n, v) { slid[n] = v; const t = $('s' + n).children[1], h = t.clientHeight - 36, k = t.children[1], mid = t.children[0]; k.style.top = (1 - v) / 2 * h + 'px'; mid.style.top = h / 2 + 15 + 'px'; if (mode === 'sub') n === 1 ? input.thr = v : input.ball = v; else n === 1 ? input.tilt = v : input.lift = v; }
for (const n of [1, 2]) { const t = $('s' + n).children[1]; const mv = (e) => { const r = t.getBoundingClientRect(); let v = clamp(1 - (e.clientY - r.top - 18) / (r.height - 36) * 2, -1, 1); if (Math.abs(v) < .09) v = 0; setSlider(n, v); }; t.onpointerdown = (e) => { t.setPointerCapture(e.pointerId); audio(); mv(e); }; t.onpointermove = (e) => t.hasPointerCapture(e.pointerId) && mv(e); }
const stick = $('stick'), nub = $('nub'); const setStick = (x, y) => { input.x = x; input.y = y; nub.style.transform = `translate(${x * 42}px,${-y * 42}px)`; };
const smv = (e) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * .36), y = -(e.clientY - r.top - r.height / 2) / (r.height * .36); const q = Math.hypot(x, y); if (q > 1) { x /= q; y /= q; } if (Math.abs(x) < .12) x = 0; if (Math.abs(y) < .12) y = 0; setStick(x, y); };
stick.onpointerdown = (e) => { stick.setPointerCapture(e.pointerId); audio(); smv(e); }; stick.onpointermove = (e) => stick.hasPointerCapture(e.pointerId) && smv(e); stick.onpointerup = stick.onpointercancel = () => setStick(0, 0);
const ptr = new Map(); let pinch = 0;
cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; audio(); }; cv.onpointerup = cv.onpointercancel = (e) => { ptr.delete(e.pointerId); pinch = 0; };
cv.onpointermove = (e) => { const p = ptr.get(e.pointerId); if (!p) return; const o = orb(), dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (ptr.size === 1) { o.yaw += dx * .35; o.el = clamp(o.el + dy * .28, -55, 80); } else { const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / q); pinch = q; } };
const zoom = (k) => { const o = orb(); o.dist = mode === 'sub' ? clamp(o.dist * k, 32, 330) : clamp(o.dist * k, 3.5, 60); }; cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
const held = {}; addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey) return; held[e.code] = 1; if (e.code === 'KeyP') doPing(); if (e.code === 'KeyL') $('kDrone').click(); if (e.code === 'KeyT') $('kTime').click(); keysToInput(); }); addEventListener('keyup', (e) => { held[e.code] = 0; keysToInput(); });
function keysToInput() { const x = (held.KeyD || held.ArrowRight ? 1 : 0) - (held.KeyA || held.ArrowLeft ? 1 : 0), y = (held.KeyW || held.ArrowUp ? 1 : 0) - (held.KeyS || held.ArrowDown ? 1 : 0); if (x || y || input.k) setStick(x, y); input.k = x || y; }
function labels() { const s = mode === 'sub'; $('s1').children[0].textContent = s ? 'Speed' : 'Look'; $('s2').children[0].textContent = s ? 'Ballast' : 'Up/down'; stick.querySelector('.t').textContent = s ? 'Dive' : 'Go'; stick.querySelector('.b').textContent = s ? 'Rise' : 'Back'; $('kDrone').textContent = s ? wantLaunch ? 'Slowing down' : 'Launch drone' : 'Recall drone'; $('kView').textContent = nose ? 'Outside view' : 'Nose view'; $('lKeel').textContent = 'feet to bottom'; }
const WARPS = () => mode === 'sub' ? [1, 5, 20] : [1, 10, 60]; function setWarp(w) { warp = w; $('kTime').lastChild.textContent = 'x' + w; }
$('kPing').onclick = () => { audio(); doPing(); }; $('kTime').onclick = () => { const w = WARPS(); setWarp(w[(w.indexOf(warp) + 1) % 3]); }; $('kView').onclick = () => { nose = !nose; labels(); };
$('kDrone').onclick = () => { audio(); if (lost) return; if (mode === 'drone') { mode = 'sub'; D.on = false; rov.visible = false; nose = false; setSlider(1, 0); setSlider(2, S.park); setWarp(1); labels(); toast('Drone back aboard.'); clearChunks(); return; } wantLaunch = !wantLaunch; if (wantLaunch) { ballWas = input.ball; setSlider(1, 0); if (!S.down) setSlider(2, 0); if (Math.abs(S.v) > 1.5) toast('All stop. Drone goes when the boat slows down.'); } labels(); };
function launch() { wantLaunch = false; S.park = S.down ? Math.min(0, ballWas) : 0; const [fx, fz] = fwd(S.hd); Object.assign(D, { on: true, x: S.x + fx * 30 - fz * 34, z: S.z + fz * 30 + fx * 34, y: S.y - 6, hd: S.hd, v: 0, vy: 0 }); D.y = Math.max(D.y, ground(D.x, D.z) + 2); mode = 'drone'; rov.visible = true; nose = false; setSlider(1, 0); setSlider(2, 0); setWarp(1); if (scaleOn) $('scaleB').click(); labels(); toast('Drone away. Pull Up/down to the bottom to dive, and use Time to speed up the trip.', 7); }
let toastT = 0; function toast(s, sec = 5) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = sec; }
$('menuBtn').onclick = () => { $('menu').hidden = false; $('menuX').focus({ preventScroll: true }); }; $('menuX').onclick = () => $('menu').hidden = true; $('again').onclick = () => { resetSub(); clearChunks(); };
$('sndB').onclick = () => { sound = !sound; store.set('sound', sound); $('sndB').textContent = 'Sound: ' + (sound ? 'on' : 'off'); if (master) master.gain.value = sound ? .5 : 0; audio(); }; $('sndB').textContent = 'Sound: ' + (sound ? 'on' : 'off');
$('scaleB').onclick = () => { scaleOn = !scaleOn; $('scaleB').textContent = 'Scale check: ' + (scaleOn ? 'on' : 'off'); scaleSet.visible = scaleOn; $('tags').innerHTML = scaleOn ? SCALE.map((s) => `<b>${s[1]}</b>`).join('') : ''; if (scaleOn) { nose = false; if (mode === 'drone') $('kDrone').click(); orbit.yaw = 82; orbit.el = 8; orbit.dist = 88; $('menu').hidden = true; labels(); } };
$('chartBtn').onclick = () => { $('chart').hidden = false; drawBig(); }; $('chartX').onclick = () => $('chart').hidden = true;
function drawLog() { $('log').innerHTML = ''; for (const s of Object.values(SITES)) for (const f of s.finds) { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = found[f.id] ? f.name : 'Not found yet'; d.append(b, found[f.id] ? f.note : s.name); $('log').append(d); } const d = document.createElement('div'), b = document.createElement('b'); b.textContent = found.whale ? 'Sperm whale' : 'Not found yet'; d.append(b, found.whale ? found.whale.note : 'Something that listens'); $('log').append(d); }
for (const [id, s] of Object.entries(SITES)) { s.id = id; const b = document.createElement('button'); b.innerHTML = `${s.name}<small>${s.blurb}</small>`; b.onclick = () => { $('menu').hidden = true; open(id); }; s.btn = b; $('sites').append(b); }

// ---------- Chart drawing ----------
function craft(c, x, y, hd, k) { c.save(); c.translate(x, y); c.rotate(hd * D2R); c.fillStyle = '#e2643b'; c.strokeStyle = '#fff'; c.lineWidth = k * .25; c.beginPath(); c.moveTo(0, -k); c.lineTo(k * .6, k * .8); c.lineTo(-k * .6, k * .8); c.closePath(); c.stroke(); c.fill(); c.restore(); }
const mini = $('mini').getContext('2d'), big = $('big').getContext('2d'); mini.imageSmoothingEnabled = big.imageSmoothingEnabled = false;
function drawMini() { const p = me(), span = mode === 'sub' ? 7000 : 3000, n = G.n, u = (p.x + G.half) / G.cell, v = (p.z + G.half) / G.cell, q = span / G.cell; mini.fillStyle = '#e9ece4'; mini.fillRect(0, 0, 112, 112); mini.drawImage(chart, u - q / 2, v - q / 2, q, q, 0, 0, 112, 112); for (const f of site.finds) if (f.heard) { const x = 56 + (f.x - p.x) / span * 112, y = 56 + (f.z - p.z) / span * 112; mini.fillStyle = f.found ? '#1f78c8' : '#e2643b'; mini.fillRect(clamp(x, 4, 108) - 3, clamp(y, 4, 108) - 3, 6, 6); } craft(mini, 56, 56, p.hd, 8); }
function drawBig() { big.imageSmoothingEnabled = false; const span = 16000, p = me(), ox = clamp(p.x - span / 2, -G.half, G.half - span), oz = clamp(p.z - span / 2, -G.half, G.half - span), k = 900 / span; big.drawImage(chart, (ox + G.half) / G.cell, (oz + G.half) / G.cell, span / G.cell, span / G.cell, 0, 0, 900, 900); const X = (x) => (x - ox) * k, Z = (z) => (z - oz) * k; big.font = '600 24px "sans-serif-condensed","Arial Narrow",sans-serif'; const used = []; for (const f of site.finds) if (f.heard) { const x = clamp(X(f.x), 14, 886), y = clamp(Z(f.z), 20, 870); big.fillStyle = f.found ? '#1f78c8' : '#e2643b'; big.fillRect(x - 6, y - 6, 12, 12); const t = f.found ? f.name : 'Contact', w = big.measureText(t).width, right = x > 600; let ty = y; while (used.some((q) => Math.abs(q - ty) < 26)) ty += 26; used.push(ty); big.fillStyle = '#fff'; big.fillRect(right ? x - w - 18 : x + 10, ty - 14, w + 8, 27); big.fillStyle = '#173b5c'; big.fillText(t, right ? x - w - 14 : x + 14, ty + 8); } if (mode === 'drone') craft(big, X(D.x), Z(D.z), D.hd, 14); craft(big, X(S.x), Z(S.z), S.hd, 20); $('chartTxt').textContent = `${site.name}. This sheet is ${Math.round(span / 1609.3)} miles across. Blue lines are every ${Math.round(site.contour * FT)} feet of depth.`; }

// ---------- Camera and frame ----------
const look = new T.Vector3(), lookS = new T.Vector3(); let camInit = false;
function camera(dt) {
  const p = me(), o = orb();
  if (nose) { const [fx, fz] = fwd(p.hd), s = mode === 'sub', off = s ? 86.5 : 1.6, pt = (s ? S.pitch : input.tilt * 45) * D2R; cam.position.set(p.x + fx * off, p.y + (s ? 2 + 86 * Math.sin(pt) : .2), p.z + fz * off); look.set(fx * Math.cos(pt), Math.sin(pt), fz * Math.cos(pt)).add(cam.position); cam.lookAt(look); return; }
  const a = (p.hd + o.yaw) * D2R, e = (o.el + (mode === 'drone' ? -input.tilt * 30 : 0)) * D2R, port = clamp(cam.aspect, .55, 1), dist = o.dist;
  lookS.set(p.x, p.y + (mode === 'sub' ? 1 : .2), p.z); if (scaleOn) { const [fx, fz] = fwd(S.hd); lookS.x += fx * 36 - fz * 10; lookS.z += fz * 36 + fx * 10; } cam.position.set(lookS.x + Math.sin(a) * Math.cos(e) * dist, lookS.y + Math.sin(e) * dist, lookS.z - Math.cos(a) * Math.cos(e) * dist);
  const g = floorAt(cam.position.x, cam.position.z, 0) + (mode === 'sub' ? 5 : 1.1); if (cam.position.y < g) cam.position.y = g; 
  const bow = S.y + 6 + Math.max(0, 80 * Math.sin(S.pitch * D2R)); if (mode !== 'sub' || S.y < -34) airCam = false; else if (bow + Math.max(0, S.vy) * .7 > 0) airCam = true;
  if (airCam && o.el > -4) { cam.position.y = Math.max(cam.position.y - e / D2R * .9, wave(cam.position.x, cam.position.z) + 9); lookS.y = Math.max(lookS.y, -1); } else if (cam.position.y > -3.2) cam.position.y = -3.2; cam.lookAt(lookS);
}
const COL = { t: [new T.Color('#d9f5f8'), new T.Color('#9dc3e3')], m: [new T.Color('#97d5e4'), new T.Color('#82b1d8')], b: [new T.Color('#5fabc6'), new T.Color('#6c9ac6')] };
function water() { const t = clamp(-cam.position.y / 1500, 0, 1), q = Math.sqrt(t); const raw = (u, [a, b]) => { u.value.copy(a).convertLinearToSRGB().lerp(b.clone().convertLinearToSRGB(), q); }; raw(U.uTop, COL.t); raw(U.uMid, COL.m); raw(U.uBot, COL.b); sun.intensity = lerp(2.5, 1.7, q); hemi.intensity = lerp(1.7, 1.55, q); U.uFog.value.set(lerp(130, 70, q), lerp(470, 330, q)); RAD = lerp(480, 340, q); const air = cam.position.y > wave(cam.position.x, cam.position.z); U.uAir.value = air ? 1 : 0; snowM.visible = !air;
  if (air) { U.uTop.value.setRGB(.47, .74, .94, T.LinearSRGBColorSpace); U.uMid.value.setRGB(.89, .96, .98, T.LinearSRGBColorSpace); U.uBot.value.setRGB(.55, .79, .88, T.LinearSRGBColorSpace); U.uFog.value.set(190, 535); } U.uLine.value = mode === 'sub' ? 10 : 2.5; }
const fishN = 70, fm = new T.Object3D(); let school = { x: 0, y: 0, z: 0, a: 0 };
function stepFish(t, dt) { const p = me(), s = mode === 'sub' ? 55 : 15; const dx = school.x - p.x, dy = school.y - p.y, dz = school.z - p.z; if (Math.hypot(dx, dy, dz) > s * 2.4) { const a = (p.hd + (Math.random() - .5) * 80) * D2R; school = { x: p.x + Math.sin(a) * s, z: p.z - Math.cos(a) * s, y: 0, a: Math.random() * 6 }; school.y = Math.min(-9, Math.max(p.y + 4, ground(school.x, school.z) + 4)); } fishM.visible = -p.y < 1200; if (!fishM.visible) return; school.a += dt * .25; for (let i = 0; i < fishN; i++) { const h = M.hash(i, 1, 1), k = M.hash(i, 2, 2), a = school.a + h * .9 + (i % 5) * .06, r = 7 + k * 4; fm.position.set(school.x + Math.cos(a) * r, school.y + Math.sin(t * .7 + i) * .5 + (h - .5) * 5, school.z + Math.sin(a) * r); fm.rotation.set(0, -a - Math.PI / 2 + Math.sin(t * 9 + i) * .15, 0); fm.scale.setScalar(1 + k * 1.3); fm.updateMatrix(); fishM.setMatrixAt(i, fm.matrix); } fishM.instanceMatrix.needsUpdate = true; }
// drifting specks give a sense of speed
const SN = 420, snow = new Float32Array(SN * 3); for (let i = 0; i < SN * 3; i++) snow[i] = Math.random(); const snowG = new T.BufferGeometry(); snowG.setAttribute('position', new T.BufferAttribute(snow, 3)); const snowU = { uC: { value: new T.Vector3() }, uB: { value: 60 }, uP: { value: 3 }, uK: { value: new T.Vector3() } };
const snowM = new T.Points(snowG, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: snowU, vertexShader: 'uniform vec3 uC,uK;uniform float uB,uP;varying float a;void main(){vec3 p=(fract(position-uK)-.5)*uB;float d=length(p);a=smoothstep(.5,.3,d/uB);vec4 v=viewMatrix*vec4(uC+p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uP*uB*.35/-v.z,1.,5.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(1.,1.,1.,a*.75);}' })); snowM.frustumCulled = false; scene.add(snowM);

function hud(gap) {
  const p = me(), dp = -p.y; $('dDepth').textContent = Math.max(0, Math.round(dp * FT)).toLocaleString('en-US'); $('dDepth').parentNode.classList.toggle('warn', mode === 'sub' && dp > 244); $('dKeel').textContent = Math.max(0, Math.round(gap * FT)).toLocaleString('en-US'); $('dKeel').parentNode.classList.toggle('warn', mode === 'sub' && gap < 25); $('dSpd').textContent = (Math.hypot(p.v, mode === 'sub' ? 0 : p.vy) * KN).toFixed(1); $('dHd').textContent = String(Math.round(p.hd) % 360).padStart(3, '0');
  $('hullBar').style.width = clamp(S.hull, 0, 100) + '%'; $('noiseBar').style.width = clamp(noise, 0, 1) * 100 + '%';
  let best = null, bd = 1e9; for (const f of site.finds) if (f.heard && !f.found) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; best = f; } }
  $('contact').hidden = !best; if (best) { const br = Math.atan2(best.x - p.x, -(best.z - p.z)) / D2R, ft = bd * FT; $('arrow').style.transform = `rotate(${br - p.hd}deg)`; $('contactTxt').textContent = bd < 90 && p.y - best.y > 60 ? `Contact ${Math.round((p.y - best.y) * FT).toLocaleString('en-US')} ft below` : ft < 3000 ? `Contact ${(Math.round(ft / 10) * 10).toLocaleString('en-US')} ft away` : `Contact ${(bd / 1609.3).toFixed(1)} miles away`; }
}
const calmM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let last = 0, hudT = 0, slow = 0, gapNow = 0, deepWarn = false, swath = 0;
function update(dt) {
  clock += dt; U.uClock.value = clock; const sim = dt * warp, steps = Math.max(1, Math.ceil(sim / (S.y > -60 || S.down || gapNow < 40 ? .05 : .2))), h = sim / steps;
  if (!lost) for (let i = 0; i < steps; i++) { const a = stepSub(h, mode === 'sub'); gapNow = mode === 'drone' ? stepDrone(h) : a; }
  if (wantLaunch && Math.abs(S.v) < 1.6) launch();
  if (warp > 1) { if (mode === 'drone' && gapNow < 85 && D.vy < 0) { setWarp(1); toast('Bottom coming up. Time back to normal.'); } if (mode === 'sub') { const [fx, fz] = fwd(S.hd); if (S.y > -48 && S.vy > .4) { setWarp(1); toast('Surface coming up. Time back to normal.'); } let m = gapNow; for (const q of [150, 300, 500]) m = Math.min(m, S.y - 7 - ground(S.x + fx * q, S.z + fz * q)); if (m < 22 && S.v > 1 || -S.y > 250) { setWarp(1); toast(-S.y > 250 ? 'Below test depth. Time back to normal.' : 'Seafloor rising ahead. Time back to normal.'); } } }
  if (-S.y > 244 && !deepWarn) { deepWarn = true; toast('Below test depth. The hull starts to give not far under this.'); } if (-S.y < 230) deepWarn = false;
  pingHeat = Math.max(0, pingHeat - dt / 25); const nt = mode === 'sub' ? .06 + .9 * (S.v / 10.3) ** 2 : .08 + Math.abs(D.v) * .06; noise += (nt - noise) * (1 - Math.exp(-dt / 2.5));
  stepPing(dt); stepWhale(dt); stepFish(clock, dt);
  for (const f of site.finds) if (!f.found) { const p = me(), d = Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z); if (d < f.r + (mode === 'sub' ? 0 : 6)) { f.found = f.heard = true; log(f.id, f.name, f.note); } }
  swath += dt; if (swath > 1.2) { swath = 0; reveal(me().x, me().z, 260); }
  boat.position.set(S.x, S.y, S.z); boat.rotation.set(-S.roll * D2R * -1, (90 - S.hd) * D2R, S.pitch * D2R, 'YZX'); prop.rotation.x += S.v * dt * 1.1;
  if (D.on) { rov.position.set(D.x, D.y, D.z); rov.rotation.set(0, (90 - D.hd) * D2R, -D.v * .06, 'YZX'); }
  stepBits(dt * Math.min(warp, 4)); stepGauge(dt); camera(dt); if (shake > .003 && !calmM) { const k = shake * shake * (mode === 'sub' ? 5 : .4); cam.position.x += Math.sin(clock * 61) * k; cam.position.y += Math.sin(clock * 53 + 1) * k; cam.rotation.z += Math.sin(clock * 47) * shake * shake * .03; } shake *= Math.exp(-dt * 1.7); water(); const p = me(); lamp.intensity = mode === 'drone' ? 9 : 0; if (mode === 'drone') { const [fx, fz] = fwd(D.hd); lamp.position.set(D.x + fx * 3.5, D.y + 1.4, D.z + fz * 3.5); }
  dome.position.copy(cam.position); top.visible = cam.position.y > -470; top.position.set(Math.round(cam.position.x / 10) * 10, 0, Math.round(cam.position.z / 10) * 10);
  const b = mode === 'sub' && !nose ? 220 : 26; snowU.uB.value = b; snowU.uP.value = (mode === 'sub' && !nose ? 2.2 : 1.6) * ratio; snowU.uC.value.copy(mode === 'sub' && !nose ? boat.position : cam.position); const sc = snowU.uC.value; snowU.uK.value.set((sc.x / b) % 1, (sc.y / b + clock * .3 / b) % 1, (sc.z / b) % 1);
  if (scaleOn) { cam.updateMatrixWorld(); [...$('tags').children].forEach((t, i) => { ray.set(SCALE[i][2], SCALE[i][3] + (i ? 4 : 2), SCALE[i][4]); boat.updateMatrixWorld(); boat.localToWorld(ray).project(cam); t.style.left = (ray.x + 1) * 50 + '%'; t.style.top = (1 - ray.y) * 50 + '%'; t.style.visibility = ray.z < 1 ? 'visible' : 'hidden'; }); }
  if (humG) { humG.gain.value = mode === 'sub' ? .03 + noise * .13 : .02; hum.frequency.value = 34 + Math.abs(S.v) * 4 + (mode === 'drone' ? 60 + Math.abs(D.v) * 20 : 0); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if ((hudT -= dt) < 0) { hudT = .1; hud(gapNow); drawMini(); if (!$('chart').hidden) drawBig(); }
}
function size() { const w = view.clientWidth, h = view.clientHeight; R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 64 : 50; cam.updateProjectionMatrix(); setSlider(1, slid[1]); setSlider(2, slid[2]); }
new ResizeObserver(size).observe(view);
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; if (!ready || document.hidden) return; update(dt); stream(6); R.render(scene, cam); if (dt > .034) { if (++slow > 90 && ratio > .85) { ratio -= .25; slow = 0; size(); } } else slow = Math.max(0, slow - 1); }

const tick = () => new Promise((r) => setTimeout(r, 0));
async function open(id) {
  ready = false; $('load').hidden = false; $('loadTxt').textContent = 'Surveying ' + SITES[id].name; await tick(); await tick();
  try { const g = await loadGrid(id); G = g; } catch (e) { $('loadTxt').textContent = 'The seafloor file did not load. Reload the page to try again.'; return; }
  site = SITES[id]; store.set('site', id); for (const s of Object.values(SITES)) s.btn.setAttribute('aria-current', s === site); clearChunks(); $('loadTxt').textContent = 'Laying down the seafloor'; await tick(); placeFinds(); initChart(); resetSub(); ping = null; U.uPaint.value = 0; if (whaleM) whaleM.visible = false; reveal(S.x, S.z, 900); update(0);
  for (let i = 0; i < 60 && stream(40); i++) await tick(); ready = true; $('load').hidden = true; toast('Push Speed up and steer with the stick. Ping to see what is below.', 8);
}
async function boot() {
  requestAnimationFrame(frame); await tick(); boat.add(new T.Mesh(geo(M.subHull()), matSub)); prop = new T.Mesh(geo(M.screw()), matSub); prop.position.x = -84.3; boat.add(prop); $('loadTxt').textContent = 'Waking the whales'; await tick();
  scat = M.scatter(); rov.add(new T.Mesh(geo(M.drone()), mat)); whaleGeo = getGeo('whale'); whaleM = new T.Mesh(whaleGeo, mat); whaleM.visible = false; scene.add(whaleM); fishM = new T.InstancedMesh(geo(M.fish()), mat, fishN); fishM.frustumCulled = false; scene.add(fishM);
  bitsM = new T.InstancedMesh(geo(M.puff()), matBit, BN); bitsM.frustumCulled = false; bitsM.renderOrder = 2; bitsM.count = 0; for (let i = 0; i < BN; i++) bitsM.setColorAt(i, bc.set(0xffffff)); scene.add(bitsM);
  for (const [k, , x, y, z] of SCALE) { const m = new T.Mesh(getGeo(k), matSub); m.position.set(x, y, z); scaleSet.add(m); } scaleSet.visible = false; boat.add(scaleSet); drawLog(); labels(); size(); await open(store.get('site', 'monterey') in SITES ? store.get('site', 'monterey') : 'monterey');
}
window.__sds = { S, D, input, orbit, orbitD, SITES, U, R, scene, cam, chunks, update, stream, open, ground, base, setSlider, setWarp, launch, doPing, get site() { return site; }, get mode() { return mode; }, get warp() { return warp; }, set ready(v) { ready = v; }, get ready() { return ready; }, get found() { return found; }, get whale() { return whale; }, set whaleWait(v) { whaleWait = v; }, get lost() { return lost; } };
boot();
