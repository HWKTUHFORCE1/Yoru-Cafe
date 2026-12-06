// Small dependency-free WebGL2 renderer for the first-person café.
// World units match the 2D game's pixels: X = 2D x, Z = 2D y, Y = height.

export const MAT = { SOLID: 0, FLOOR: 1, SWAY: 2, UNLIT: 3, CLOTH: 4, WATER: 5, FALL: 6 };
export const MAX_LIGHTS = 16;

/* ---------- matrices (column-major) ---------- */
export const M4 = {
  identity: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  perspective(fovy, aspect, n, f) {
    const t = 1 / Math.tan(fovy / 2);
    return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  // yaw 0 looks toward -Z (the back wall); positive yaw turns right.
  view(x, y, z, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
    return new Float32Array([
      r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0,
      -(r[0] * x + r[1] * y + r[2] * z), -(u[0] * x + u[1] * y + u[2] * z), f[0] * x + f[1] * y + f[2] * z, 1
    ]);
  },
  // translate * rotateY(facing) * scale. facing uses the same convention as yaw.
  model(x, y, z, facing = 0, s = 1) {
    const c = Math.cos(facing) * s, n = Math.sin(facing) * s;
    return new Float32Array([c, 0, n, 0, 0, s, 0, 0, -n, 0, c, 0, x, y, z, 1]);
  }
};

export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/* ---------- geometry builder ---------- */
// Vertex layout: pos(3) normal(3) uv(2) color(3) params(2: emissive, material)
const STRIDE = 13;
export class Builder {
  // chunk > 0 splits the geometry into ground cells, so unseen parts can be skipped
  constructor(chunk = 0) { this.groups = new Map(); this.chunk = chunk; }
  group(tex, blend, cell = '') {
    const key = `${tex ? tex.id : 0}:${blend ? 1 : 0}:${cell}`;
    if (!this.groups.has(key)) this.groups.set(key, { tex, blend, v: [] });
    return this.groups.get(key);
  }
  tri(g, p, n, uv, col, e, m) {
    if (this.chunk) g = this.group(g.tex, g.blend, `${Math.floor((p[0][0] + p[1][0] + p[2][0]) / 3 / this.chunk)},${Math.floor((p[0][2] + p[1][2] + p[2][2]) / 3 / this.chunk)}`);
    for (let i = 0; i < 3; i++) g.v.push(...p[i], ...(Array.isArray(n[0]) ? n[i] : n), ...uv[i], ...col, e, m);
  }
  // p: four corners in order top-left, top-right, bottom-right, bottom-left (as seen from the front)
  quad(p, o = {}) {
    // in chunked meshes big surfaces are cut up, so each piece can be culled and lit on its own
    if (this.chunk) {
      const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const nu = Math.ceil(len(p[0], p[1]) / this.chunk - 0.01), nv = Math.ceil(len(p[0], p[3]) / this.chunk - 0.01);
      if (nu > 1 || nv > 1) {
        const [U, V] = [Math.max(1, nu), Math.max(1, nv)], [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1];
        const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), at = (i, j) => mix(mix(p[0], p[1], i / U), mix(p[3], p[2], i / U), j / V);
        const chunk = this.chunk; this.chunk = 0;
        for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
          const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
          const cell = `${Math.floor((c[0][0] + c[2][0]) / 2 / chunk)},${Math.floor((c[0][2] + c[2][2]) / 2 / chunk)}`;
          const g = this.group(o.tex, o.blend, cell);
          this.quad(c, { ...o, group: g, uv: [u0 + (u1 - u0) * i / U, v0 + (v1 - v0) * j / V, u0 + (u1 - u0) * (i + 1) / U, v0 + (v1 - v0) * (j + 1) / V] });
        }
        this.chunk = chunk; return;
      }
    }
    const col = o.color ? rgb(o.color) : [1, 1, 1], e = o.emit || 0, m = o.mat || 0, g = o.group || this.group(o.tex, o.blend);
    const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], b = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]];
    let n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]];
    const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    const [u0, v0, u1, v1] = o.uv || [0, 0, 1, 1], uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    this.tri(g, [p[0], p[3], p[2]], n, [uv[0], uv[3], uv[2]], col, e, m);
    this.tri(g, [p[0], p[2], p[1]], n, [uv[0], uv[2], uv[1]], col, e, m);
  }
  // Upright quad facing +Z (south). x,y = left/bottom.
  front(x, y, z, w, h, o) { this.quad([[x, y + h, z], [x + w, y + h, z], [x + w, y, z], [x, y, z]], o); }
  // Flat quad on the floor facing up.
  top(x, y, z, w, d, o) { this.quad([[x, y, z], [x + w, y, z], [x + w, y, z + d], [x, y, z + d]], o); }
  // Axis box from min corner. o.faces can override single faces: front/back/left/right/top
  box(x, y, z, w, h, d, o = {}) {
    const f = o.faces || {}, face = (name, pts) => { if (f[name] !== null) this.quad(pts, { ...o, tex: undefined, uv: undefined, ...(f[name] || {}) }); };
    const X = x + w, Y = y + h, Z = z + d;
    face('front', [[x, Y, Z], [X, Y, Z], [X, y, Z], [x, y, Z]]);
    face('back', [[X, Y, z], [x, Y, z], [x, y, z], [X, y, z]]);
    face('left', [[x, Y, z], [x, Y, Z], [x, y, Z], [x, y, z]]);
    face('right', [[X, Y, Z], [X, Y, z], [X, y, z], [X, y, Z]]);
    face('top', [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]]);
    if (y > 1) face('bottom', [[x, y, Z], [X, y, Z], [X, y, z], [x, y, z]]);
  }
  // Turns pixel art into a solid object: the picture on the front, and side walls that
  // follow its outline pixel by pixel. shape = canvas that defines the outline.
  relief(shape, face, x, y, z, depth, o = {}) {
    const w = shape.width, h = shape.height, px = shape.getContext('2d').getImageData(0, 0, w, h).data;
    const solid = (i, j) => i >= 0 && j >= 0 && i < w && j < h && px[(j * w + i) * 4 + 3] >= 102;
    const colour = (i, j) => `#${[0, 1, 2].map((c) => ((px[(j * w + i) * 4 + c] * 0.72) & 0xf8).toString(16).padStart(2, '0')).join('')}`;
    const Z = z + depth, Y = (j) => y + h - j;
    this.front(x, y, Z, w, h, { ...o, tex: face });
    // walk each of the four edge directions, merging runs of the same colour
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
      const across = dy !== 0, A = across ? h : w, B = across ? w : h;
      for (let a = 0; a < A; a++) {
        let start = -1, col = null;
        for (let b = 0; b <= B; b++) {
          const i = across ? b : a, j = across ? a : b, c = b < B && solid(i, j) && !solid(i + dx, j + dy) ? colour(i, j) : null;
          if (c === col) continue;
          if (col) {
            if (across) { const yy = Y(a + (dy > 0 ? 1 : 0)); this.quad([[x + start, yy, z], [x + b, yy, z], [x + b, yy, Z], [x + start, yy, Z]], { color: col }); }
            else { const xx = x + a + (dx > 0 ? 1 : 0); this.quad([[xx, Y(start), z], [xx, Y(start), Z], [xx, Y(b), Z], [xx, Y(b), z]], { color: col }); }
          }
          start = b; col = c;
        }
      }
    });
  }
  // Vertical (possibly tapered) cylinder.
  cyl(cx, y, cz, r0, h, o = {}) {
    const r1 = o.top ?? r0, n = o.seg || 14, col = rgb(o.color || '#ffffff'), e = o.emit || 0, m = o.mat || 0, g = this.group(null, o.blend), uv = [[0, 0], [0, 0], [0, 0]];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const p0 = [cx + ca * r0, y, cz + sa * r0], p1 = [cx + cb * r0, y, cz + sb * r0], q0 = [cx + ca * r1, y + h, cz + sa * r1], q1 = [cx + cb * r1, y + h, cz + sb * r1];
      const na = [ca, 0, sa], nb = [cb, 0, sb];
      this.tri(g, [p0, q0, q1], [na, na, nb], uv, col, e, m); this.tri(g, [p0, q1, p1], [na, nb, nb], uv, col, e, m);
      if (!o.open) this.tri(g, [[cx, y + h, cz], q1, q0], [0, 1, 0], uv, o.cap ? rgb(o.cap) : col, e, m);
    }
  }
  // Low-poly ellipsoid, used for foliage and soft shapes.
  blob(cx, cy, cz, rx, ry, rz, o = {}) {
    const col = rgb(o.color || '#ffffff'), e = o.emit || 0, m = o.mat || 0, g = this.group(null, o.blend), U = o.seg || 9, V = 6, uv = [[0, 0], [0, 0], [0, 0]];
    const at = (i, j) => {
      const a = i / U * Math.PI * 2, b = j / V * Math.PI - Math.PI / 2, n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      return { p: [cx + n[0] * rx, cy + n[1] * ry, cz + n[2] * rz], n };
    };
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      this.tri(g, [a.p, d.p, c.p], [a.n, d.n, c.n], uv, col, e, m); this.tri(g, [a.p, c.p, b.p], [a.n, c.n, b.n], uv, col, e, m);
    }
  }
}

/* ---------- shaders ---------- */
const ID = M4.identity();
const SCENE_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec2 aPar;
uniform mat4 uVP, uModel; uniform float uTime;
out vec3 vW, vN, vC; out vec2 vUv, vP;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  if (aPar.y > 1.5 && aPar.y < 2.5) { w.x += sin(uTime*1.3 + w.y*0.11 + w.z*0.07)*0.7; w.z += cos(uTime*1.1 + w.x*0.09)*0.45; }
  if (aPar.y > 3.5 && aPar.y < 4.5) { float k = clamp(aUv.y, 0.0, 1.0); w.z += sin(uTime*1.7 + w.x*0.12)*1.6*k; }
  vW = w.xyz; vN = mat3(uModel)*aNor; vC = aCol; vUv = aUv; vP = aPar;
  gl_Position = uVP * w;
}`;

// Built per light count; the cutout test is only compiled for textured parts, so
// plain geometry keeps the GPU's early depth test.
const sceneFS = (maxLights, cutout, anime, shadow) => `#version 300 es
${anime ? '#define ANIME 1' : ''}
${shadow ? '#define SHADOW 1' : ''}
precision highp float;
in vec3 vW, vN, vC; in vec2 vUv, vP;
uniform sampler2D uTex, uAO;
uniform vec3 uCam, uTint, uSkyAmb, uGroundAmb;
uniform vec4 uLP[${maxLights}]; uniform vec3 uLC[${maxLights}];
uniform int uN; uniform float uTime, uAlpha, uEmit, uIndoor;
uniform vec4 uAORect; uniform vec3 uFogCol, uSunDir, uSunCol; uniform vec3 uFog;
uniform float uWet, uSnow, uChar;
#ifdef SHADOW
uniform highp sampler2DShadow uShadow; uniform mat4 uLVP; uniform float uShadowOn, uShadowTx; uniform vec3 uShadowDir;
// 1 = lit, 0 = in shadow. Looks up the light's depth map, softened over a few texels.
float shadowAt(vec3 N){
  if (uShadowOn < 0.5) return 1.0;
  vec4 s = uLVP * vec4(vW + N*1.6 + uShadowDir*0.5, 1.0);
  vec3 p = s.xyz*0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float t = uShadowTx*0.75, sh = 0.0;
  sh += texture(uShadow, vec3(p.xy + vec2(-t,-t), p.z - 0.0012));
  sh += texture(uShadow, vec3(p.xy + vec2( t,-t), p.z - 0.0012));
  sh += texture(uShadow, vec3(p.xy + vec2(-t, t), p.z - 0.0012));
  sh += texture(uShadow, vec3(p.xy + vec2( t, t), p.z - 0.0012));
  float edge = smoothstep(0.0, 0.07, min(min(p.x, 1.0-p.x), min(p.y, 1.0-p.y)));
  return mix(1.0, sh*0.25, edge);
}
#endif
out vec4 o;
float hash2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
// expanding rings where raindrops land: a slope in xz and a crest strength
vec3 ripple(vec2 p){
  vec2 id = floor(p), f = fract(p) - 0.5;
  float h = hash2(id), age = fract(uTime*(0.9 + h*0.5) + h*7.0);
  vec2 d = f - (vec2(hash2(id+3.1), hash2(id+8.7)) - 0.5)*0.35;
  float r = length(d), w = (r - age*0.32)*26.0;
  float k = exp(-w*w*0.35) * (1.0-age);
  return vec3(d/max(r,0.001)*sin(w*1.6)*k, k);
}
void main(){
  vec4 t = texture(uTex, vUv);
  ${cutout ? 'if (t.a < 0.4) discard;' : ''}
  vec3 base = t.rgb * vC * uTint;
  float emit = clamp(vP.x + uEmit, 0.0, 1.0);
  float mat = vP.y;
  if (mat > 2.5 && mat < 3.5) { o = vec4(base, emit*t.a*uAlpha); return; }
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vW);
  float water = step(4.5, mat) * step(mat, 5.5);
  if (mat > 5.5) {                                   // falling water: foam sliding down
    float lane = floor(vW.x*0.55);
    float h = fract(sin(lane*91.7)*437.5);
    float a = fract(vW.y*0.035 + uTime*(0.9+h*0.7) + h);
    float foam = smoothstep(0.55, 1.0, a) * (0.5+0.5*sin(vW.x*1.9 + sin(vW.y*0.21 + uTime*6.0)));
    base = mix(base*0.8, vec3(0.88,0.97,1.0), clamp(foam + smoothstep(14.0, 0.0, vW.y), 0.0, 1.0));
    emit = 0.14;
  }
  if (water > 0.5) {                                 // rippling surface
    vec2 q = vW.xz*0.16;
    N = normalize(vec3(sin(q.x*1.7 + uTime*1.9) + sin((q.x+q.y)*2.9 - uTime*2.6), 7.0, cos(q.y*2.1 - uTime*1.4) + sin(q.y*3.7 + q.x + uTime*2.2)));
  }
  float isFloor = step(0.5, mat) * step(mat, 1.5);
  float dist = length(uCam - vW);
  float ground = step(0.9, N.y) * step(vW.y, 1.4) * (1.0 - uIndoor);
  float crest = 0.0;
  if (uWet > 0.5 && ground > 0.5 && dist < 260.0) {
    vec3 rp = (ripple(vW.xz*0.11) + ripple(vW.xz*0.17 + 5.3)) * smoothstep(260.0, 150.0, dist);
    N = normalize(N + vec3(rp.x, 0.0, rp.y)*mix(0.35, 0.7, water));
    crest = rp.z;
  }
  vec3 light = mix(uGroundAmb, uSkyAmb, N.y*0.5+0.5);
  vec3 spec = vec3(0.0);
#ifdef ANIME
  // two clear tones: faces turned to the key light are warm, the rest fall into blue-violet shade
  vec3 key = uIndoor > 0.5 ? normalize(vec3(0.42, 0.72, 0.55)) : normalize(uSunDir + vec3(0.0, 0.25, 0.35));
  float lit = smoothstep(-0.03, 0.07, dot(N, key));
  base = max(mix(vec3(dot(base, vec3(0.3,0.55,0.15))), base, 1.16), 0.0);
  light *= mix(vec3(0.84,0.80,1.16), vec3(1.12,1.06,0.99), lit);
  light += mix(vec3(0.015,0.01,0.07), vec3(0.06,0.044,0.025), lit);
#endif
  for (int i=0;i<uN;i++){
    vec3 L = uLP[i].xyz - vW; float d = length(L); L /= max(d,0.001);
    float att = clamp(1.0 - d/uLP[i].w, 0.0, 1.0); att *= att;
    if (att <= 0.0) continue;
    float nl = dot(N,L)*0.65 + 0.35; nl = max(nl, 0.0);
#ifdef ANIME
    float ramp = mix(0.3, 0.96, smoothstep(0.44, 0.54, nl)) + 0.12*smoothstep(0.86, 0.9, nl);
    light += uLC[i] * att * ramp;
#else
    float band = floor(nl*4.0 + 0.5)/4.0;            // soft cel shading
    light += uLC[i] * att * mix(nl, band, 0.35);
#endif
    vec3 H = normalize(L+V);
    spec += uLC[i] * att * pow(max(dot(N,H),0.0), mix(mix(28.0, 90.0, isFloor), 60.0, water)) * mix(mix(0.07, 0.55, isFloor), 1.6, water);
  }
#ifdef ANIME
  light += uSunCol * (0.12 + 0.82*smoothstep(0.02, 0.1, dot(N, uSunDir)));
#else
  light += uSunCol * max(dot(N, uSunDir)*0.8 + 0.2, 0.0);   // moonlight outdoors
#endif
  spec += uSunCol * pow(max(dot(N, normalize(uSunDir+V)), 0.0), 70.0) * (isFloor*0.35 + water*1.4);
  // grounded contact shadows, baked from the furniture footprints
  vec2 aoUv = (vW.xz - uAORect.xy) / uAORect.zw;
  float occ = texture(uAO, aoUv).r;
  float ao = 1.0 - occ * mix(clamp(1.0 - vW.y/14.0, 0.0, 1.0)*0.55, 0.75, isFloor);
  // darken where walls meet floor and ceiling
  float wallDist = min(min(vW.x, 640.0-vW.x), min(vW.z-138.0, 364.0-vW.z));
  if (uIndoor > 0.5) {
    if (isFloor > 0.5) ao *= mix(0.62, 1.0, smoothstep(0.0, 22.0, wallDist));
    else ao *= mix(0.72, 1.0, smoothstep(0.0, 30.0, 138.0 - vW.y));
  }
#ifdef SHADOW
  float shd = mix(1.0, shadowAt(N), smoothstep(0.0, 0.25, dot(N, uShadowDir)));
  vec3 shade = mix(vec3(0.5,0.47,0.72), vec3(1.0), shd);
#else
  float shd = 1.0; vec3 shade = vec3(1.0);
#endif
  vec3 c = base * light * ao * shade + spec * ao * shd;
  // rim light picks out silhouettes
#ifdef ANIME
  // a crisp bright edge on people and animals; walls only get a faint one, or they would glow
  float edge = 1.0 - max(dot(N,V), 0.0);
  c += (base*0.55 + 0.18) * vec3(0.72,0.82,1.15) * smoothstep(0.56, 0.66, edge) * uChar * 0.85;
  c += base * pow(edge, 4.0) * vec3(0.22,0.2,0.42) * (1.0-isFloor) * (1.0-uChar);
#else
  c += base * pow(1.0 - max(dot(N,V),0.0), 3.0) * vec3(0.20,0.16,0.30) * (1.0-isFloor);
#endif
  c += vec3(0.16,0.22,0.34) * crest * (0.35 + isFloor*0.4);
  if (uSnow > 0.5 && ground > 0.5 && water < 0.5 && dist < 230.0) {   // glittering snow crystals
    vec2 cell = vec2(vW.xz*0.75);
    float h = hash2(floor(cell));
    if (h > 0.972) {
      float twinkle = pow(max(sin(h*90.0 + dot(V.xz, vec2(31.0, 23.0)) + uTime*0.7), 0.0), 12.0);
      c += vec3(0.75,0.85,1.0) * twinkle * smoothstep(0.42, 0.0, length(fract(cell)-0.5)) * (1.0 - dist/230.0) * 1.5;
    }
  }
  if (water > 0.5) {
    float fres = pow(1.0 - max(dot(N,V), 0.0), 2.5);
    c = mix(c, uFogCol*1.7 + vec3(0.04,0.07,0.13), 0.25 + fres*0.65) + spec;
#ifdef ANIME
    // flat bands of turquoise, drifting foam lines and star-like glints
    vec2 w = vW.xz*0.11;
    float swell = sin(w.x*1.9 + uTime*0.8 + sin(w.y*2.3 - uTime*0.6)*1.4) + sin(w.y*2.6 - uTime*0.7 + sin(w.x*1.7 + uTime*0.5)*1.3);
    vec3 sea = mix(vec3(0.06,0.24,0.42), vec3(0.12,0.46,0.6), smoothstep(-0.25, -0.15, swell));
    sea = mix(sea, uFogCol*1.9 + vec3(0.1,0.16,0.28), fres*0.55);
    sea = mix(sea, vec3(0.72,0.95,1.0), smoothstep(0.09, 0.04, abs(swell - 0.75)) * 0.75);
    vec2 g = vW.xz*0.42; float h = hash2(floor(g));
    float glint = step(0.93, h) * pow(max(sin(uTime*2.2 + h*60.0), 0.0), 10.0) * smoothstep(0.4, 0.05, abs(fract(g.x)-0.5) + abs(fract(g.y)-0.5));
    c = sea * (0.82 + 0.3*clamp(dot(light, vec3(0.33)), 0.0, 1.2)) + spec*0.5 + vec3(0.9,1.0,1.0)*glint;
    emit = max(emit, glint*0.6);
#endif
  }
  c = mix(c, base*1.18, emit);
  float fog = smoothstep(uFog.x, uFog.y, dist);
  // low mist that pools near the ground outdoors
  fog = clamp(fog + (1.0-uIndoor) * clamp(1.0 - vW.y/38.0, 0.0, 1.0) * smoothstep(60.0, 520.0, dist) * 0.3, 0.0, 1.0);
  c = mix(c, uFogCol, fog*uFog.z*(1.0 - emit*0.6));
  o = vec4(c, uAlpha < 0.999 ? uAlpha * t.a : emit);
}`;

// The view through a window: parallax city behind weather running down the glass.
const WIN_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec2 aUv;
uniform mat4 uVP; out vec3 vW; out vec2 vUv;
void main(){ vW = aPos; vUv = aUv; gl_Position = uVP * vec4(aPos,1.0); }`;
const WIN_FS = `#version 300 es
precision highp float;
in vec3 vW; in vec2 vUv;
uniform sampler2D uTex; uniform vec3 uCam; uniform vec2 uSize; uniform float uTime, uWinter, uSnowAge;
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float flakes(vec2 p, float cell, float speed, float size){
  p.y -= uTime*speed; p.x += sin(uTime*0.7 + p.y*0.09)*3.0 - uTime*speed*0.25;
  vec2 id = floor(p/cell), f = fract(p/cell)*cell;
  vec2 c = vec2(h21(id), h21(id+7.1))*(cell-2.0*size)+size;
  return step(length(f-c), size) * step(0.35, h21(id+3.7));
}
float rain(vec2 p, float cell, float speed){
  p.x += p.y*0.12; p.y -= uTime*speed;
  vec2 id = floor(p/vec2(cell, cell*5.0)), f = fract(p/vec2(cell, cell*5.0));
  float on = step(0.45, h21(id)); float x = abs(f.x - h21(id+2.0)*0.8 - 0.1)*cell;
  return on * step(x, 0.45) * smoothstep(0.0,0.3,f.y) * step(f.y, 0.55);
}
void main(){
  vec2 px = vUv*uSize;                      // window pixels, y down
  vec3 dir = normalize(vW - uCam);
  vec2 par = dir.xy / max(-dir.z, 0.35) * vec2(22.0, -14.0);
  // glass drops refract the view behind them
  vec2 refr = vec2(0.0); float glint = 0.0;
  if (uWinter < 0.5) {
    for (int k=0;k<2;k++){
      float cell = k==0 ? 9.0 : 15.0;
      vec2 q = px; float col = floor(q.x/cell);
      float sp = (h21(vec2(col, float(k)))*0.8+0.2) * (k==0 ? 2.0 : 5.0);
      q.y -= uTime*sp + sin(uTime*1.3+col)*1.2;
      vec2 id = floor(q/cell), f = fract(q/cell)-0.5;
      vec2 off = (vec2(h21(id+float(k)), h21(id+9.3))-0.5)*0.5;
      float r = 0.10 + 0.10*h21(id+4.4);
      float d = length((f-off)*vec2(1.0,0.82));
      if (d < r && h21(id+1.7) > 0.55) { refr = (f-off)*cell*-2.2; glint = smoothstep(r*0.55, 0.0, length(f-off+vec2(r*0.35, r*0.35))); }
    }
  }
  vec2 uv = (px + par + refr)/uSize*0.86 + 0.07;
  vec3 c = texture(uTex, clamp(uv, 0.004, 0.996)).rgb;
  float lamp = smoothstep(0.55, 0.9, c.r) * step(c.b, 0.6);   // distant lit windows
  float mask = lamp*0.75;
  if (uWinter < 0.5) {
    float r = rain(px + par*0.3, 5.0, 150.0)*0.5 + rain(px*1.3 + 31.0, 7.0, 220.0)*0.35;
    c += vec3(0.55,0.68,0.9)*r;
    c += vec3(0.9,0.95,1.0)*glint*0.7;
    float pet = flakes(px*vec2(1.0,1.6) + par*0.5, 21.0, 22.0, 1.5);
    c = mix(c, vec3(1.0,0.70,0.80), pet);
  } else {
    float s = flakes(px + par*0.8, 9.0, 11.0, 0.7)*0.65 + flakes(px*0.9 + par*0.4 + 13.0, 15.0, 22.0, 1.2) + flakes(px + 51.0, 29.0, 34.0, 1.9);
    c = mix(c, vec3(0.95,0.97,1.0), clamp(s,0.0,1.0));
    float bank = uSize.y - (1.5 + min(uSnowAge/20.0, 6.0)) - sin(px.x*0.21)*1.2;
    if (px.y > bank) c = mix(vec3(0.80,0.86,0.96), vec3(0.96,0.98,1.0), step(bank+1.2, px.y));
    vec2 e = min(px, uSize - px);
    float frost = smoothstep(11.0, 1.0, min(e.x,e.y) + h21(floor(px))*5.0);
    c = mix(c, vec3(0.86,0.93,1.0), frost*0.55);
  }
  float sheen = smoothstep(0.035, 0.0, abs(fract((px.x+px.y)/90.0 + par.x*0.012)-0.5));
  c += sheen*0.045;
  o = vec4(c, mask);
}`;

// Outdoor night sky: gradient, drifting cloud, stars and a moon.
const SKY_VS = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv = p; gl_Position = vec4(p*2.0-1.0,1.0,1.0); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 vUv;
uniform vec3 uF, uR, uU, uTop, uHorizon; uniform vec2 uTan; uniform float uTime, uAurora, uAnime;
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+1.0),f.x), f.y); }
void main(){
  vec2 n = vUv*2.0-1.0;
  vec3 d = normalize(uF + uR*n.x*uTan.x + uU*n.y*uTan.y);
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.55, up));
  vec2 sp = vec2(atan(d.x,-d.z)*190.0, d.y*190.0);
  vec2 id = floor(sp);
  float star = step(0.985, h21(id)) * smoothstep(0.45, 0.0, length(fract(sp)-0.5)) * smoothstep(0.08, 0.3, up);
  star *= 0.6 + 0.4*sin(uTime*2.0 + h21(id+3.0)*30.0);
  vec2 cp = d.xz/(up+0.18)*1.7 + vec2(uTime*0.012, 0.0);
  float cloud = noise(cp)*0.55 + noise(cp*2.3)*0.3 + noise(cp*5.1)*0.15;
  cloud = smoothstep(0.48, 0.8, cloud) * smoothstep(0.0, 0.2, up);
  vec3 m = normalize(vec3(0.5, 0.42, -0.76));
  float md = length(d - m);
  float moon = smoothstep(0.047, 0.043, md);
  c += vec3(star);
  c = mix(c, vec3(0.98,0.95,0.82) * (0.88 + 0.12*noise(d.xy*90.0)), moon);
  c += vec3(0.45,0.48,0.65) * exp(-md*9.0) * 0.45;
  float twinkle = 0.0;
  if (uAnime < 0.5) c = mix(c, uHorizon*1.35 + vec3(0.03), cloud*0.7);
  else {
    // a painted night: deep blue above, violet and teal near the horizon, a river of stars,
    // and heaped clouds with flat tones and moonlit edges
    c = mix(uHorizon*1.25 + vec3(0.03,0.08,0.13), vec3(0.2,0.13,0.38), smoothstep(0.02, 0.2, up));
    c = mix(c, uTop*0.75 + vec3(0.015,0.03,0.12), smoothstep(0.18, 0.62, up));
    float river = exp(-pow(dot(d, normalize(vec3(0.62,-0.5,0.6)))*4.2, 2.0)) * smoothstep(0.1, 0.35, up);
    c += vec3(0.12,0.14,0.3) * river * (0.35 + noise(sp*0.07));
    vec2 big = sp*0.34; vec2 cell = floor(big), f = fract(big) - 0.5;
    float h = h21(cell + 17.0);
    if (h > 0.955) {       // a few large four-pointed stars
      float arm = max(smoothstep(0.035, 0.0, abs(f.x)) * smoothstep(0.42, 0.0, abs(f.y)), smoothstep(0.035, 0.0, abs(f.y)) * smoothstep(0.42, 0.0, abs(f.x)));
      twinkle = (arm + smoothstep(0.11, 0.0, length(f))) * (0.55 + 0.45*sin(uTime*1.7 + h*90.0)) * smoothstep(0.1, 0.3, up);
    }
    c += vec3(star*(0.7 + river) + twinkle);
    c = mix(c, vec3(1.0,0.97,0.86), moon);
    c += vec3(0.5,0.58,0.95) * (exp(-md*6.5)*0.38 + smoothstep(0.006, 0.0, abs(md - 0.1))*0.16);
    vec2 q = vec2(atan(d.x,-d.z)*2.1 + uTime*0.008, d.y*5.2);
    for (int k=0;k<2;k++){
      float fk = float(k);
      vec2 p = q*(1.0 + fk*0.55) + vec2(fk*7.3, -fk*1.9);
      float puff = noise(p)*0.55 + noise(p*2.4)*0.28 + noise(p*5.3)*0.17;
      float above = noise(p + vec2(0.0,0.22))*0.55 + noise((p + vec2(0.0,0.22))*2.4)*0.28 + noise((p + vec2(0.0,0.22))*5.3)*0.17;
      float band = smoothstep(0.0, 0.06, d.y) * smoothstep(0.72 - fk*0.14, 0.26, d.y);
      float body = smoothstep(0.51, 0.535, puff + (band - 1.0)*0.22) * smoothstep(0.0, 0.05, d.y);
      float crown = smoothstep(0.045, 0.06, puff - above) * body;       // the lit top of each heap
      vec3 tone = mix(vec3(0.25,0.22,0.48), vec3(0.42,0.36,0.66), smoothstep(0.57, 0.59, puff));
      tone = mix(tone, mix(vec3(0.7,0.72,1.0), vec3(1.0,0.82,0.9), exp(-md*2.0)), crown);
      c = mix(c, tone + uHorizon*0.25, body*(0.92 - fk*0.25));
    }
  }
  float glow = 0.0;
  if (uAurora > 0.5 && d.y > 0.03 && d.y < 0.7) {     // winter northern lights
    float a = atan(d.x, -d.z);
    for (int k=0;k<2;k++){
      float fk = float(k);
      float base = 0.17 + fk*0.11 + 0.055*sin(a*3.0 + uTime*0.11 + fk*2.0) + 0.045*noise(vec2(a*4.0 - uTime*0.07, fk*5.0));
      float h = d.y - base;
      float curtain = smoothstep(-0.015, 0.012, h) * exp(-max(h,0.0)*12.0);
      float streaks = 0.45 + 0.55*noise(vec2(a*38.0 + uTime*0.35 + fk*9.0, uTime*0.09));
      float patchy = smoothstep(0.3, 0.75, noise(vec2(a*1.7 + uTime*0.025, fk*3.0+1.0)));
      float v = curtain*streaks*patchy;
      c += mix(vec3(0.12,0.85,0.55), vec3(0.45,0.3,0.9), clamp(h*9.0 + fk*0.3, 0.0, 1.0)) * v * 0.55;
      glow += v;
    }
  }
  o = vec4(c, moon*0.55 + star*0.4 + twinkle*0.5 + glow*0.12);
}`;

// Rain, sakura petals and snow in a box that follows the camera.
const WEATHER_VS = `#version 300 es
uniform mat4 uVP; uniform vec3 uCam, uRight; uniform float uTime, uKind, uWind;
out vec2 vQ; out float vA;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  int q = gl_VertexID / 6, k = gl_VertexID % 6;
  vec2 corner = vec2((k==1||k==2||k==4) ? 1.0 : -1.0, (k==2||k==4||k==5) ? 1.0 : -1.0);
  float i = float(q) + uKind*7919.0;
  vec3 box = vec3(300.0, 150.0, 300.0);
  vec3 vel = uKind < 0.5 ? vec3(-22.0, -240.0, 0.0) : uKind < 1.5 ? vec3(uWind, -24.0, 2.0) : vec3(9.0, -13.0, 4.0);
  vec3 p = vec3(h(i), h(i+0.37), h(i+0.71))*box + vel*uTime*(0.75 + 0.5*h(i+0.9));
  if (uKind > 0.5) p.x += sin(uTime*1.4 + i)*6.0;
  p.x = mod(p.x - uCam.x + 150.0, 300.0) + uCam.x - 150.0;
  p.z = mod(p.z - uCam.z + 150.0, 300.0) + uCam.z - 150.0;
  p.y = mod(p.y, 150.0);
  vec3 side = uRight, up = vec3(0.0,1.0,0.0);
  vec2 size = uKind < 0.5 ? vec2(0.11, 3.6) : uKind < 1.5 ? vec2(0.45 + 0.6*h(i+2.0)) : vec2(1.0, 0.7);
  if (uKind < 0.5) up = normalize(vec3(0.095, 1.0, 0.0));
  if (uKind > 1.5) { float a = uTime*(1.0+h(i)) + i; vec3 s2 = side*cos(a) + up*sin(a); up = up*cos(a) - side*sin(a); side = s2*(0.4 + 0.6*abs(sin(a*1.7))); }
  float dist = length(p - uCam);
  vA = smoothstep(150.0, 80.0, dist) * smoothstep(3.0, 12.0, dist);
  vQ = corner;
  gl_Position = uVP * vec4(p + side*corner.x*size.x + up*corner.y*size.y, 1.0);
}`;
const WEATHER_FS = `#version 300 es
precision mediump float; in vec2 vQ; in float vA; uniform highp float uKind; out vec4 o;
void main(){
  if (uKind < 0.5) o = vec4(0.68,0.78,0.98, vA*0.42*(1.0-abs(vQ.y)*0.6));
  else if (uKind < 1.5) o = vec4(0.96,0.98,1.0, vA*0.9*smoothstep(1.0,0.35,length(vQ)));
  else o = vec4(1.0,0.72,0.82, vA*0.95*step(length(vQ*vec2(1.0,1.15)),1.0));
}`;

const PART_VS = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aCol;
uniform mat4 uVP; uniform float uScale; out vec4 vC;
void main(){ gl_Position = uVP*vec4(aPos.xyz,1.0); gl_PointSize = clamp(aPos.w*uScale/max(gl_Position.w,1.0), 1.0, 90.0); vC = aCol; }`;
const PART_FS = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o;
void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = smoothstep(1.0,0.0,d); o = vec4(vC.rgb, vC.a*a); }`;

const QUAD_VS = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv = p; gl_Position = vec4(p*2.0-1.0,0.0,1.0); }`;
const BRIGHT_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main(){
  vec3 s = vec3(0.0);
  for (int x=0;x<2;x++) for (int y=0;y<2;y++){
    vec4 c = texture(uTex, vUv + (vec2(x,y)-0.5)*uPx*2.0);
    float l = dot(c.rgb, vec3(0.3,0.55,0.15));
    s += c.rgb * (c.a*0.95 + smoothstep(0.82,1.05,l)*0.5);
  }
  o = vec4(s*0.25, 1.0);
}`;
const BLUR_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;
void main(){
  vec3 c = texture(uTex,vUv).rgb*0.227;
  c += (texture(uTex,vUv+uDir*1.385).rgb + texture(uTex,vUv-uDir*1.385).rgb)*0.316;
  c += (texture(uTex,vUv+uDir*3.231).rgb + texture(uTex,vUv-uDir*3.231).rgb)*0.070;
  o = vec4(c,1.0);
}`;
const RAYS_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uCentre; out vec4 o;
void main(){
  vec2 stp = (uCentre - vUv) / 14.0; vec2 p = vUv; vec3 sum = vec3(0.0); float w = 1.0;
  for (int i=0;i<14;i++){ p += stp; sum += texture(uTex, p).rgb * w * smoothstep(0.5, 0.05, length(p - uCentre)); w *= 0.9; }
  o = vec4(sum / 6.0, 1.0);
}`;
const FINAL_FS = `#version 300 es
precision highp float; in vec2 vUv;
uniform sampler2D uTex, uB1, uB2, uRayTex; uniform highp sampler2D uDepth; uniform float uTime, uRetro, uBloom, uWinter, uFade, uRays, uAA, uInk; uniform vec2 uRes, uClip;
out vec4 o;
float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
// FXAA-style edge smoothing, with a light sharpen elsewhere to offset upscaling
vec3 resolve(vec2 uv){
  vec3 m = texture(uTex, uv).rgb;
  if (uAA < 0.5) return m;
  vec2 px = 1.0/uRes;
  vec3 a = texture(uTex, uv + vec2(-0.5,-0.5)*px).rgb, b = texture(uTex, uv + vec2(0.5,-0.5)*px).rgb;
  vec3 c = texture(uTex, uv + vec2(-0.5, 0.5)*px).rgb, d = texture(uTex, uv + vec2(0.5, 0.5)*px).rgb;
  float la = luma(a), lb = luma(b), lc = luma(c), ld = luma(d), lm = luma(m);
  float lo = min(lm, min(min(la,lb), min(lc,ld))), hi = max(lm, max(max(la,lb), max(lc,ld)));
  if (hi - lo < max(0.05, hi*0.14)) return clamp(m + (m - (a+b+c+d)*0.25)*0.55, 0.0, 1.0);
  vec2 dir = vec2(-((la+lb)-(lc+ld)), (la+lc)-(lb+ld));
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((la+lb+lc+ld)*0.03, 0.008)), -6.0, 6.0) * px;
  vec3 n = (texture(uTex, uv - dir*0.167).rgb + texture(uTex, uv + dir*0.167).rgb)*0.5;
  vec3 f = n*0.5 + (texture(uTex, uv - dir*0.5).rgb + texture(uTex, uv + dir*0.5).rgb)*0.25;
  float lf = luma(f);
  return (lf < lo || lf > hi) ? n : f;
}
// How strongly this pixel sits on the near side of a silhouette or a sharp corner. Across a flat
// surface the depth buffer changes evenly, so the difference below stays at zero.
float ink(vec2 uv){
  vec2 px = max(1.0, uRes.y/480.0)/uRes;
  float m = texture(uDepth, uv).r;
  if (m > 0.99999) return 0.0;
  float l = texture(uDepth, uv - vec2(px.x,0.0)).r, r = texture(uDepth, uv + vec2(px.x,0.0)).r;
  float u = texture(uDepth, uv + vec2(0.0,px.y)).r, d = texture(uDepth, uv - vec2(0.0,px.y)).r;
  float bend = max(l + r - 2.0*m, 0.0) + max(u + d - 2.0*m, 0.0);
  float dist = uClip.x*uClip.y / max(uClip.y - m*(uClip.y - uClip.x), 0.001);
  return smoothstep(0.035, 0.11, bend / max(1.0 - m, 0.00001)) * smoothstep(430.0, 170.0, dist);
}
float bayer(vec2 p){ ivec2 i = ivec2(mod(p,4.0)); int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[i.x+i.y*4])/16.0 - 0.47; }
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d,d);
  vec2 ca = d * r2 * 0.0045;
  vec3 c = resolve(vUv);
  if (uAA < 0.5) c = vec3(texture(uTex, vUv-ca).r, c.g, texture(uTex, vUv+ca).b);
  if (uInk > 0.5) c = mix(c, c*vec3(0.2,0.15,0.28), ink(vUv)*0.88);
  vec3 bloom = texture(uB1,vUv).rgb*0.65 + texture(uB2,vUv).rgb*0.85;
  c += bloom * uBloom;
  if (uRays > 0.001) c += texture(uRayTex, vUv).rgb * vec3(0.75,0.82,1.0) * uRays;
  c = mix(c, 1.0 - exp(-c*1.75), 0.55);               // gentle filmic shoulder
  float l = dot(c, vec3(0.299,0.587,0.114));
  vec3 shadowTint = mix(vec3(0.92,0.90,1.10), vec3(0.93,0.97,1.09), uWinter);
  c *= mix(shadowTint, vec3(1.07,1.00,0.91), smoothstep(0.1,0.75,l));
  c = mix(vec3(l), c, uInk > 0.5 ? 1.2 : 1.10);
  if (uInk > 0.5) c += vec3(0.012,0.01,0.03) * (1.0 - smoothstep(0.0, 0.45, l));   // soft, lifted shadows
  c *= 1.0 - smoothstep(0.16, 0.62, r2) * (uInk > 0.5 ? 0.32 : 0.52);
  if (uInk < 0.5) c += (fract(sin(dot(vUv*uRes + fract(uTime)*97.0, vec2(12.9898,78.233)))*43758.5453)-0.5)*0.022;
  if (uRetro > 0.5) c = floor(c*22.0 + bayer(gl_FragCoord.xy) + 0.5)/22.0;
  o = vec4(c*uFade, 1.0);
}`;

/* ---------- renderer ---------- */
export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available.');
    this.gl = gl; this.canvas = canvas; this.texId = 0;
    this.variants = new Map(); this.quality = { lights: 12, density: 1, bloomPasses: 2, rays: true, effects: true, aa: 1 };
    this.scratchP = new Float32Array(MAX_LIGHTS * 4); this.scratchC = new Float32Array(MAX_LIGHTS * 3); this.shadows = []; this.stats = { parts: 0, culled: 0 };
    this.win = this.program(WIN_VS, WIN_FS); this.part = this.program(PART_VS, PART_FS);
    this.sky = this.program(SKY_VS, SKY_FS); this.rays = this.program(QUAD_VS, RAYS_FS); this.weather = this.program(WEATHER_VS, WEATHER_FS);
    this.bright = this.program(QUAD_VS, BRIGHT_FS); this.blur = this.program(QUAD_VS, BLUR_FS); this.final = this.program(QUAD_VS, FINAL_FS);
    this.white = this.texture(null);
    this.empty = gl.createVertexArray();
    this.partVao = gl.createVertexArray(); this.partBuf = gl.createBuffer();
    gl.bindVertexArray(this.partVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
    this.targets = null; this.targetKey = '';
    const flat = new Builder(), g = flat.group(null, true);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2;
      flat.tri(g, [[0, 0, 0], [Math.cos(b), 0, Math.sin(b)], [Math.cos(a), 0, Math.sin(a)]], [0, 1, 0], [[0, 0], [0, 0], [0, 0]], [0, 0, 0], 0, 0);
    }
    this.disc = this.mesh(flat);
  }
  sceneProgram(cutout) {
    const n = this.quality.lights, anime = !!this.quality.anime, sh = !!this.quality.shadows, key = `${n}:${cutout ? 1 : 0}:${anime ? 1 : 0}:${sh ? 1 : 0}`;
    if (sh) this.ensureShadowMap();
    if (!this.variants.has(key)) this.variants.set(key, { ...this.program(SCENE_VS, sceneFS(n, cutout, anime, sh)), stamp: -1 });
    return this.variants.get(key);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader error: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Link error: ${gl.getProgramInfoLog(p)}`);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  texture(source, o = {}) {
    const gl = this.gl, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (source) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, !source ? gl.NEAREST : o.smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.smooth ? gl.LINEAR : gl.NEAREST);
    return { tex, id: ++this.texId };
  }
  mesh(builder) {
    const gl = this.gl, parts = [];
    for (const g of builder.groups.values()) {
      if (!g.v.length) continue;
      const vao = gl.createVertexArray(), buf = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 3, 8], [4, 2, 11]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4); });
      let bounds = null;
      if (builder.chunk) {
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < g.v.length; i += STRIDE) for (let k = 0; k < 3; k++) { const v = g.v[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
        bounds = [...lo, ...hi];
      }
      parts.push({ vao, buf, count: g.v.length / STRIDE, tex: g.tex, blend: g.blend, bounds });
    }
    gl.bindVertexArray(null);
    return parts;
  }
  free(mesh) { mesh.forEach((p) => { this.gl.deleteVertexArray(p.vao); this.gl.deleteBuffer(p.buf); }); }

  makeTargets(w, h, samples) {
    const key = `${w}x${h}x${samples}`; if (key === this.targetKey) return;
    const gl = this.gl;
    if (this.targets) { this.targets.all.forEach((t) => { gl.deleteFramebuffer(t.fb); if (t.tex) gl.deleteTexture(t.tex); (t.rbs || []).forEach((r) => gl.deleteRenderbuffer(r)); }); }
    const all = [];
    const colorTarget = (tw, th) => {
      const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tw, th);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const t = { fb, tex, w: tw, h: th }; all.push(t); return t;
    };
    const s = Math.min(samples, gl.getParameter(gl.MAX_SAMPLES));
    const msFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    const rb = (fmt, att) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); return r; };
    const ms = { fb: msFb, w, h, rbs: [rb(gl.RGBA8, gl.COLOR_ATTACHMENT0), rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)] }; all.push(ms);
    // a readable copy of the depth buffer, for the anime outlines
    const depth = { fb: gl.createFramebuffer(), tex: gl.createTexture(), w, h }; all.push(depth);
    gl.bindTexture(gl.TEXTURE_2D, depth.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST));
    gl.bindFramebuffer(gl.FRAMEBUFFER, depth.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
    const dim = (k) => [Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))];
    this.targets = { all, ms, depth, color: colorTarget(w, h), a: colorTarget(...dim(4)), b: colorTarget(...dim(4)), c: colorTarget(...dim(8)), d: colorTarget(...dim(8)), r: colorTarget(...dim(4)) };
    this.targetKey = key;
  }

  begin(frame) {
    const gl = this.gl, T = this.targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb); gl.viewport(0, 0, T.ms.w, T.ms.h);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.clearColor(0.05, 0.035, 0.06, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.prevRec = this.rec; this.prevRecId = this.recId; this.rec = []; this.shadowCfg = null; this.noRec = false; if (this.sm) this.sm.on = false;
    this.frame = frame; this.active = null; this.depthSaved = false; this.character = false; this.shadows.length = 0; this.stats.parts = 0; this.stats.culled = 0;
  }
  // selects the camera for scene geometry; a shader variant gets its uniforms when first used
  useScene(vp, cam, shadow) {
    this.view = { vp, cam }; this.stamp = (this.stamp || 0) + 1; this.active = null;
    if (shadow && this.quality.shadows) this.renderShadows(shadow);
  }
  ensureShadowMap() {
    const gl = this.gl, size = this.quality.shadows;
    if (this.sm?.size === size) return this.sm;
    if (this.sm) { gl.deleteFramebuffer(this.sm.fb); gl.deleteTexture(this.sm.tex); }
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((p) => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets?.ms.fb || null);
    this.sm = { size, tex, fb, lvp: new Float32Array(16), ready: false, id: null };
    if (!this.shadowProg) this.shadowProg = this.program(`#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec2 aUv;
uniform mat4 uLVP, uModel; out vec3 vW; out vec2 vUv;
void main(){ vec4 w = uModel*vec4(aPos,1.0); vW = w.xyz; vUv = aUv; gl_Position = uLVP*w; }`, `#version 300 es
precision mediump float; in vec3 vW; in vec2 vUv; uniform sampler2D uTex; uniform float uYMax; out vec4 o;
void main(){ if (vW.y > uYMax || texture(uTex, vUv).a < 0.5) discard; o = vec4(0.0); }`);
    return this.sm;
  }
  // The light looks down on the scene from along cfg.dir. What it sees now is last frame's list of
  // things drawn, which is close enough for people walking and for buildings that never move.
  renderShadows(cfg) {
    const gl = this.gl, sm = this.ensureShadowMap(), T = this.targets, { dir, half } = cfg;
    this.shadowCfg = cfg; this.noRec = false;
    const L = dir, up = Math.abs(L[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    const f = [-L[0], -L[1], -L[2]];
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const r = nm(cr(f, up)), u = cr(r, f), D = 600, F = 1400, N = 1, texel = (2 * half) / sm.size;
    // keep the map on a grid of texels, so edges do not crawl while you walk
    const c = [cfg.cx, 0, cfg.cz], sr = Math.round(dt(c, r) / texel) * texel, su = Math.round(dt(c, u) / texel) * texel;
    const e = [c[0] + L[0] * D, c[1] + L[1] * D, c[2] + L[2] * D], dr = sr - dt(c, r), du = su - dt(c, u);
    const eye = [e[0] + r[0] * dr + u[0] * du, e[1] + r[1] * dr + u[1] * du, e[2] + r[2] * dr + u[2] * du];
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dt(r, eye), -dt(u, eye), dt(f, eye), 1], m = sm.lvp, k = -2 / (F - N);
    for (let i = 0; i < 3; i++) { m[i * 4] = V[i * 4] / half; m[i * 4 + 1] = V[i * 4 + 1] / half; m[i * 4 + 2] = V[i * 4 + 2] * k; m[i * 4 + 3] = 0; }
    m[12] = V[12] / half; m[13] = V[13] / half; m[14] = V[14] * k - (F + N) / (F - N); m[15] = 1;
    sm.cfg = cfg; sm.on = false;
    const list = this.prevRec;
    if (!list || !list.length || this.prevRecId !== cfg.id) { this.recId = cfg.id; return; } // first frame in a new place: no shadows yet
    this.recId = cfg.id; sm.on = true;
    const { p, u: un } = this.shadowProg;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb); gl.viewport(0, 0, sm.size, sm.size);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.useProgram(p); gl.uniformMatrix4fv(un.uLVP, false, m); gl.uniform1i(un.uTex, 0); gl.uniform1f(un.uYMax, cfg.ymax);
    const reach = half * 1.5;
    for (const { mesh, model } of list) {
      if (model[12] || model[14]) { if (Math.abs(model[12] - cfg.cx) > reach || Math.abs(model[14] - cfg.cz) > reach) continue; }
      let set = false;
      for (const part of mesh) {
        if (part.blend) continue;
        if (part.bounds && this.outside(m, part.bounds)) continue;
        if (!set) { gl.uniformMatrix4fv(un.uModel, false, model); set = true; }
        gl.bindTexture(gl.TEXTURE_2D, (part.tex || this.white).tex); gl.bindVertexArray(part.vao); gl.drawArrays(gl.TRIANGLES, 0, part.count);
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb); gl.viewport(0, 0, T.ms.w, T.ms.h);
    this.active = null;
  }
  bind(prog) {
    if (this.active === prog) return;
    const gl = this.gl, { u } = prog, f = this.frame, { vp, cam } = this.view;
    gl.useProgram(prog.p); this.active = prog;
    if (prog.stamp === this.stamp) return;
    prog.stamp = this.stamp;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform1f(u.uTime, f.time % 3000);
    gl.uniform3fv(u.uSkyAmb, f.skyAmb); gl.uniform3fv(u.uGroundAmb, f.groundAmb);
    gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uAO, 1);
    gl.uniform1f(u.uIndoor, f.indoor ? 1 : 0); gl.uniform4fv(u.uAORect, f.aoRect); gl.uniform3fv(u.uFogCol, f.fogColor); gl.uniform3fv(u.uFog, f.fog);
    gl.uniform3fv(u.uSunDir, f.sunDir || [0, 1, 0]); gl.uniform3fv(u.uSunCol, f.sunColor || [0, 0, 0]);
    const fx = this.quality.effects && !f.indoor;
    gl.uniform1f(u.uWet, fx && f.wet ? 1 : 0); gl.uniform1f(u.uSnow, fx && f.snow ? 1 : 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.ao.tex);
    if (u.uShadow !== undefined) {
      const sm = this.sm, cfg = sm?.cfg;
      gl.uniform1i(u.uShadow, 5); gl.uniform1f(u.uShadowOn, sm?.on && this.shadowCfg ? 1 : 0);
      if (sm) { gl.uniformMatrix4fv(u.uLVP, false, sm.lvp); gl.uniform1f(u.uShadowTx, 1 / sm.size); gl.uniform3fv(u.uShadowDir, cfg?.dir || [0, 1, 0]); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm.tex); }
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  // Uploads only the lights that can reach a box; when too many do, the weakest are left out.
  lightsFor(bounds) {
    const f = this.frame, P = f.lightPos, C = f.lightCol, max = this.quality.lights, picked = [];
    for (let i = 0; i < f.lightCount; i++) {
      const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2], r = P[i * 4 + 3];
      let score = i;
      if (bounds) {
        const dx = Math.max(bounds[0] - x, 0, x - bounds[3]), dy = Math.max(bounds[1] - y, 0, y - bounds[4]), dz = Math.max(bounds[2] - z, 0, z - bounds[5]);
        const gap = dx * dx + dy * dy + dz * dz;
        if (gap >= r * r) continue;
        const mx = (bounds[0] + bounds[3]) / 2 - x, mz = (bounds[2] + bounds[5]) / 2 - z;
        score = (Math.sqrt(gap) + Math.hypot(mx, mz) * 0.5) / r - (C[i * 3] + C[i * 3 + 1]) * 0.15;
      }
      picked.push({ i, score });
    }
    if (picked.length > max) { picked.sort((a, b) => a.score - b.score); picked.length = max; }
    const sp = this.scratchP, sc = this.scratchC;
    picked.forEach(({ i }, k) => { for (let j = 0; j < 4; j++) sp[k * 4 + j] = P[i * 4 + j]; for (let j = 0; j < 3; j++) sc[k * 3 + j] = C[i * 3 + j]; });
    return picked.length;
  }

  // true when the box is entirely outside one side of the view
  outside(vp, b) {
    let all = 31;
    for (let c = 0; c < 8 && all; c++) {
      const x = b[c & 1 ? 3 : 0], y = b[c & 2 ? 4 : 1], z = b[c & 4 ? 5 : 2];
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      all &= (cx < -w ? 1 : 0) | (cx > w ? 2 : 0) | (cy < -w ? 4 : 0) | (cy > w ? 8 : 0) | (w < 0 ? 16 : 0);
    }
    return all !== 0;
  }

  // Meshes that carry chunk bounds must be drawn with the identity model matrix.
  draw(mesh, model = M4.identity(), o = {}) {
    const gl = this.gl, cam = this.view.cam, blendPass = !!o.blendPass;
    if (this.shadowCfg && !this.noRec && !blendPass) this.rec.push({ mesh, model: model.slice() });
    let list = mesh.filter((p) => !!p.blend === blendPass);
    if (!list.length) return;
    if (list[0].bounds) {
      const total = list.length;
      list = list.filter((p) => !this.outside(this.view.vp, p.bounds));
      this.stats.parts += list.length; this.stats.culled += total - list.length;
      // near to far, so hidden pixels are rejected before they are shaded
      const d = (p) => Math.hypot((p.bounds[0] + p.bounds[3]) / 2 - cam[0], (p.bounds[2] + p.bounds[5]) / 2 - cam[2]);
      list = list.map((p) => [d(p), p]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    }
    const around = this.boxAround(model);
    for (const part of list) {
      const prog = this.sceneProgram(!!part.tex), { u } = prog;
      this.bind(prog);
      const n = this.lightsFor(part.bounds || around);
      gl.uniform1i(u.uN, n);
      if (n) { gl.uniform4fv(u.uLP, this.scratchP, 0, n * 4); gl.uniform3fv(u.uLC, this.scratchC, 0, n * 3); }
      gl.uniformMatrix4fv(u.uModel, false, model); gl.uniform3fv(u.uTint, o.tint || [1, 1, 1]); gl.uniform1f(u.uEmit, o.emit || 0);
      gl.uniform1f(u.uAlpha, part.blend ? (o.alpha ?? 0.2) : 1); gl.uniform1f(u.uChar, this.character ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, (part.tex || this.white).tex); gl.bindVertexArray(part.vao); gl.drawArrays(gl.TRIANGLES, 0, part.count);
    }
  }
  // small moving things are lit by whatever reaches their surroundings
  boxAround(m) {
    if (m[12] === 0 && m[13] === 0 && m[14] === 0) return null;
    return [m[12] - 24, Math.max(0, m[13] - 12), m[14] - 24, m[12] + 24, m[13] + 50, m[14] + 24];
  }
  // soft contact shadows under people and animals
  queueShadow(x, z, radius) { this.shadows.push([x, z, radius]); }
  drawShadows(alpha) {
    if (!this.shadows.length) return;
    this.beginBlend();
    this.shadows.forEach(([x, z, r]) => [1, 0.65].forEach((k) => this.draw(this.disc, new Float32Array([r * k, 0, 0, 0, 0, 1, 0, 0, 0, 0, r * k, 0, x, 0.8 + (1 - k) * 0.3, z, 1]), { blendPass: true, alpha: alpha * 0.55 })));
    this.endBlend(); this.shadows.length = 0;
  }
  drawWindows(vp, cam, windows, winter, snowAge) {
    const gl = this.gl, { p, u } = this.win;
    this.active = null; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform1f(u.uTime, this.frame.time % 600);
    gl.uniform1f(u.uWinter, winter ? 1 : 0); gl.uniform1f(u.uSnowAge, snowAge); gl.uniform1i(u.uTex, 0);
    for (const w of windows) {
      gl.uniform2f(u.uSize, w.w, w.h); gl.bindTexture(gl.TEXTURE_2D, w.tex[winter ? 1 : 0].tex);
      for (const part of w.mesh) { gl.bindVertexArray(part.vao); gl.drawArrays(gl.TRIANGLES, 0, part.count); }
    }
  }
  // data: Float32Array of [x,y,z,size, r,g,b,a]
  drawParticles(vp, data, count, additive) {
    if (!count) return;
    const gl = this.gl, { p, u } = this.part;
    this.active = null; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uScale, this.targets.ms.h * 0.75);
    gl.enable(gl.BLEND); gl.depthMask(false);
    // keep the destination alpha (bloom mask) untouched
    gl.blendFuncSeparate(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.bindVertexArray(this.partVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 8), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  // call after the solid geometry: only pixels that still show sky get shaded
  drawSky(yaw, pitch, fovy, aspect, top, horizon, aurora) {
    const gl = this.gl, { p, u } = this.sky, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), t = Math.tan(fovy / 2);
    this.active = null; gl.useProgram(p); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(this.empty);
    gl.uniform1f(u.uAurora, aurora && this.quality.effects ? 1 : 0); gl.uniform1f(u.uAnime, this.quality.anime ? 1 : 0);
    gl.uniform3f(u.uF, sy * cp, sp, -cy * cp); gl.uniform3f(u.uR, cy, 0, sy); gl.uniform3f(u.uU, -sy * sp, cp, cy * sp);
    gl.uniform2f(u.uTan, t * aspect, t); gl.uniform1f(u.uTime, this.frame.time % 3000); gl.uniform3fv(u.uTop, top); gl.uniform3fv(u.uHorizon, horizon);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); gl.depthMask(true);
  }
  // layers: [[kind 0 rain | 1 snow | 2 petals, count], ...]
  drawWeather(vp, cam, yaw, layers, wind) {
    const gl = this.gl, { p, u } = this.weather;
    this.active = null; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, cam); gl.uniform3f(u.uRight, Math.cos(yaw), 0, Math.sin(yaw));
    gl.uniform1f(u.uTime, this.frame.time % 600); gl.uniform1f(u.uWind, wind);
    this.beginBlend(); gl.bindVertexArray(this.empty);
    layers.forEach(([kind, count]) => { gl.uniform1f(u.uKind, kind); gl.drawArrays(gl.TRIANGLES, 0, Math.round(count * this.quality.density) * 6); });
    this.endBlend();
  }
  beginBlend() { const gl = this.gl; gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
  endBlend() { const gl = this.gl; gl.disable(gl.BLEND); gl.depthMask(true); }
  saveDepth() {
    if (this.depthSaved || !this.quality.anime) return;
    const gl = this.gl, T = this.targets; this.depthSaved = true;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.depth.fb);
    gl.blitFramebuffer(0, 0, T.ms.w, T.ms.h, 0, 0, T.ms.w, T.ms.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb);
  }
  // what you hold is drawn over the room afterwards, so the room's depth is kept first
  clearDepth() { this.saveDepth(); this.noRec = true; this.gl.clear(this.gl.DEPTH_BUFFER_BIT); }

  end({ time, retro, bloom, winter, fade, moon, near = 1.2, far = 2000 }) {
    const gl = this.gl, T = this.targets, anime = !!this.quality.anime && !retro;
    this.saveDepth();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.color.fb);
    gl.blitFramebuffer(0, 0, T.ms.w, T.ms.h, 0, 0, T.ms.w, T.ms.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty);
    const pass = (prog, target, src, setup) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.w, target.h); gl.useProgram(prog.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(prog.u.uTex, 0); setup?.(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(this.bright, T.a, T.color, (u) => gl.uniform2f(u.uPx, 1 / T.color.w, 1 / T.color.h));
    for (let i = 0; i < this.quality.bloomPasses; i++) {
      pass(this.blur, T.b, T.a, (u) => gl.uniform2f(u.uDir, (1 + i) / T.a.w, 0));
      pass(this.blur, T.a, T.b, (u) => gl.uniform2f(u.uDir, 0, (1 + i) / T.a.h));
    }
    pass(this.blur, T.c, T.a, (u) => gl.uniform2f(u.uDir, 1.6 / T.c.w, 0));
    pass(this.blur, T.d, T.c, (u) => gl.uniform2f(u.uDir, 0, 1.6 / T.d.h));
    // light shafts around the moon, when it is in view
    const rays = moon && this.quality.rays && !retro ? moon.strength : 0;
    if (rays > 0) pass(this.rays, T.r, T.a, (u) => gl.uniform2f(u.uCentre, moon.uv[0], moon.uv[1]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const { p, u } = this.final; gl.useProgram(p);
    gl.uniform1f(u.uRays, rays); gl.uniform1f(u.uAA, retro ? 0 : this.quality.aa);
    [[T.color, u.uTex], [T.a, u.uB1], [T.d, u.uB2], [T.r, u.uRayTex]].forEach(([t, loc], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(loc, i); });
    gl.uniform1f(u.uTime, time % 100); gl.uniform1f(u.uRetro, retro ? 1 : 0); gl.uniform1f(u.uBloom, bloom); gl.uniform1f(u.uWinter, winter ? 1 : 0); gl.uniform1f(u.uFade, fade);
    gl.uniform2f(u.uRes, T.color.w, T.color.h);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.depth.tex); gl.uniform1i(u.uDepth, 4); gl.uniform1f(u.uInk, anime ? 1 : 0); gl.uniform2f(u.uClip, near, far);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
  }
}
