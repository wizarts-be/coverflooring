import * as THREE from 'three';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('#hall'), ride = $('#ride');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.documentElement.className = 'plain'; throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // we rekenen overal rechtstreeks in schermkleuren
const small = Math.min(innerWidth, screen.width) < 760;
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 1.5));
const HALL = new THREE.Color(0x0b1117).convertLinearToSRGB(); HALL.setRGB(11 / 255, 17 / 255, 23 / 255);
renderer.setClearColor(HALL, 1);

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .1, 170);
const W = innerWidth / innerHeight < .8 ? 5.6 : 9.4; // breedte van de loper
const rgb = h => new THREE.Vector3((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
const solid = h => Array(8).fill(0).map(() => rgb(h));
// Kleuren: stalen uit het gamma. Event = het kleurverloop van de TotalEnergies-print.
const rainbow = [0x6a36a3, 0xc9216f, 0xe0283b, 0xe63a2e, 0xee5f28, 0xf2a02b, 0x3f9f6a, 0x2869bd].map(rgb);
const SEG = [
  { z0: 6, z1: -25, c: solid(0xee531b), lines: ['Waar moet', 'jouw vloer', 'liggen?'], from: 1, to: -16 },
  { z0: -25, z1: -61, c: solid(0xb5231e), lines: ['Beurs'], from: -36, to: -48 },
  { z0: -61, z1: -99, c: rainbow, lines: ['Event'], from: -74, to: -86 },
  { z0: -99, z1: -133, c: solid(0x23427f), lines: ['Sport'], from: -108, to: -120, tiles: true },
  { z0: -133, z1: -167, c: solid(0x8d9397), lines: ['Tijdelijk'], from: -145, to: -155, ink: 0x101820 },
  { z0: -167, z1: -211, c: solid(0xb5231e), lines: ['Pokémon WK', 'F1 GP Monaco', 'TotalEnergies', 'Pfizer', 'Shiplink', 'Kastaars', 'FTI Festival'], from: -172, to: -207 },
  { z0: -211, z1: -370, c: solid(0x747136), lines: [], from: 0, to: 0, last: true }
];

const GLSL = `
uniform float uEnd; uniform vec3 uHall,uGlow; uniform float uFlood;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float lit(vec3 p){ float on=smoothstep(uEnd-9.,uEnd+1.,p.z); float z=mod(p.z,12.)-6.; float d=length(vec2(p.x*.42,z*.8)); return .5+on*(.5+.6*exp(-d*d*.045)); }
vec3 haze(vec3 c,float d){ return mix(uHall,c,exp(-max(d-6.,0.)*mix(.02,.009,uFlood))); }`;
const shared = { uGlow: { value: new THREE.Vector3() }, uEnd: { value: 0 }, uHall: { value: HALL }, uFlood: { value: 0 } };

const tl = new THREE.TextureLoader();
const load = u => new Promise((ok, no) => tl.load(u, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; ok(t); }, undefined, no));

function printed(seg) {
  const c = document.createElement('canvas'), len = Math.abs(seg.to - seg.from) || 1;
  c.width = 1024; c.height = seg.lines.length ? Math.min(4096, Math.round(1024 * len / W / 1.6)) : 4;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  const row = c.height / Math.max(1, seg.lines.length);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  // Letters worden uitgerekt in de lengte, zoals wegmarkering: zo lezen ze goed in perspectief
  seg.lines.forEach((t, i) => {
    g.font = '800 200px "Sofia Display"';
    const m = g.measureText(t), asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    const sx = 930 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), sy = row * .84 / (asc + desc);
    g.save(); g.translate(47, i * row + row * .08); g.scale(sx, sy); g.fillText(t, m.actualBoundingBoxLeft, asc); g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

const LAYERS = small ? 9 : 16, TILE = W / 8;
function carpet(seg, pool) {
  const rows = Math.ceil((seg.z0 - seg.z1) / TILE), count = seg.tiles ? rows * 8 : LAYERS;
  const geo = seg.tiles ? new THREE.PlaneGeometry(1, 1) : new THREE.PlaneGeometry(1, 1, 1, 40); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uZ: { value: new THREE.Vector2(seg.z0, seg.z1) }, uW: { value: W }, uC: { value: seg.c }, uInk: { value: rgb(seg.ink ?? 0xffffff) }, uText: { value: printed(seg) }, uT: { value: new THREE.Vector2(seg.from, seg.to) }, uPool: { value: pool }, uHas: { value: seg.lines.length ? 1 : 0 } },
    defines: seg.tiles ? { TILES: 1 } : {},
    // Sporttegels vallen een voor een op hun plaats, in plaats van uit te rollen
    vertexShader: seg.tiles ? `uniform vec2 uZ; uniform float uW,uEnd; varying vec3 vP; varying float vL,vD;
      void main(){ float s=uW/8.; float id=float(gl_InstanceID); vec2 c=vec2((mod(id,8.)+.5)*s-uW*.5, uZ.x-(floor(id/8.)+.5)*s); float r=fract(sin(id*12.9898)*43758.5);
        float k=clamp((c.y-uEnd-r*3.5)/3.,0.,1.), o=1.-k*k*(3.-2.*k); vec2 q=position.xz*s*step(.001,k); vP=vec3(c.x+q.x,.07,c.y+q.y); vL=1.;
        float a=o*(r-.5)*2.6; vec3 p=vec3(c.x+q.x*cos(a), .07+o*o*6.+q.x*sin(a)+q.y*o*.7, c.y+q.y); vec4 m=viewMatrix*vec4(p,1.); vD=length(m.xyz); gl_Position=projectionMatrix*m; }`
      : `uniform vec2 uZ; uniform float uW; varying vec3 vP; varying float vL; varying float vD;
      void main(){ vL=float(gl_InstanceID)/${(LAYERS - 1).toFixed(1)}; vec3 p=vec3(position.x*uW, vL*.075+.004, mix(uZ.x,uZ.y,.5-position.z)); vP=p; vec4 m=viewMatrix*vec4(p,1.); vD=length(m.xyz); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform vec2 uZ,uT; uniform float uW,uHas; uniform vec3 uC[8]; uniform vec3 uInk; uniform sampler2D uText,uPool; varying vec3 vP; varying float vL,vD; ${GLSL}
      void main(){
        if(vP.z<uEnd) discard;
        vec2 q=vP.xz*vec2(74.,58.); vec2 bend=(vec2(vn(vP.xz*2.3),vn(vP.xz*2.3+9.))-.5)*vL*2.2; vec2 id=floor(q+bend), f=fract(q+bend)-.5;
        float far=smoothstep(4.5,15.,vD);
        float h=mix(.25+.75*hash(id),1.,far); float r=length(f)*mix(1.,.0,far);
        #ifndef TILES
        if(vL>.0 && (h<vL || r>.62-.34*vL)) discard;
        #endif
        float t=clamp((vP.z-uZ.x)/(uZ.y-uZ.x),0.,1.)*7.; int i=int(min(floor(t),6.)); vec3 c=mix(uC[i],uC[i+1],smoothstep(0.,1.,fract(min(t,6.999))));
        if(uHas>.5){ vec2 uv=vec2(vP.x/uW+.5,1.-(vP.z-uT.x)/(uT.y-uT.x)); uv.y=1.-uv.y; if(uv.y>0.&&uv.y<1.){ float m=texture2D(uText,uv).r; m=smoothstep(.4,.6,m+(vn(q)-.5)*.3*(1.-far)); c=mix(c,uInk,m*.94);} }
        float pool=dot(texture2D(uPool,vP.xz*.32).rgb,vec3(.333))/.66; float pool2=dot(texture2D(uPool,vP.zx*.115+.3).rgb,vec3(.333))/.66; c*=mix(.7,1.24,clamp((pool+pool2)*.5-.4,0.,1.1)); c*=.93+.13*vn(vP.xz*vec2(1.1,.35));
        c*=mix(mix(.42,1.12,vL),1.,far); c*=1.+(vn(q*.9)-.5)*.22*(1.-far);
        #ifdef TILES
        vec2 g=abs(fract(vec2(vP.x/uW*8.,(uZ.x-vP.z)/uW*8.))-.5); float seam=smoothstep(.478,.492,max(g.x,g.y)); vec2 cell=floor(vec2(vP.x/uW*8.,(uZ.x-vP.z)/uW*8.)); c*=(.9+.2*hash(cell+2.))*(1.-.6*seam);
        #endif
        c*=lit(vP)*mix(1.,.95,uFlood);
        c*=1.-.6*smoothstep(1.7,0.,vP.z-uEnd)*(1.-uFlood);
        gl_FragColor=vec4(haze(c,vD),1.);
      }`
  });
  const m = new THREE.InstancedMesh(geo, mat, count), id = new THREE.Matrix4(); for (let i = 0; i < count; i++) m.setMatrixAt(i, id);
  m.frustumCulled = false; m.userData = seg; scene.add(m); return m;
}

function makeRoll(pool) {
  const u = { ...shared, uCol: { value: rgb(0xee531b) }, uPool: { value: pool }, uSpin: { value: 0 }, uR: { value: 1 } };
  const vs = `varying vec3 vN,vP,vO; varying float vD; void main(){ vO=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 m=viewMatrix*w; vD=length(m.xyz); gl_Position=projectionMatrix*m; }`;
  const side = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `uniform vec3 uCol; uniform sampler2D uPool; uniform float uSpin,uR; varying vec3 vN,vP,vO; varying float vD; ${GLSL}
    void main(){ float a=atan(vO.y,vO.z)+uSpin; float pool=dot(texture2D(uPool,vec2(vO.x*.32,a*uR*.32)).rgb,vec3(.333))/.66; float n=hash(floor(vec2(vO.x,a*uR)*38.));
      float l=.2+.95*max(vN.y,0.)+.42*max(vN.z,0.); l*=1.-.55*smoothstep(-.1,-1.,vN.y); vec3 c=uCol*mix(.75,1.15,clamp(pool-.25,0.,1.2))*(.9+.2*n)*l; c*=1.-.35*smoothstep(.985,1.,abs(sin(a*.5))); gl_FragColor=vec4(haze(c*1.08,vD),1.); }` });
  const cap = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `uniform vec3 uCol; uniform float uSpin,uR; varying vec3 vN,vP,vO; varying float vD; ${GLSL}
    void main(){ float r=length(vO.yz)*uR, a=atan(vO.y,vO.z)+uSpin; float s=fract(r*13.-a/6.2832); float g=smoothstep(.0,.3,s)*smoothstep(1.,.7,s); vec3 c=uCol*(.22+.72*g)*(.85+.3*hash(floor(vec2(r*60.,a*30.)))); c*=smoothstep(.1,.16,r); gl_FragColor=vec4(haze(c,vD),1.); }` });
  const g = new THREE.CylinderGeometry(1, 1, W, 72, 1); g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, [side, cap, cap]); m.userData = u; scene.add(m); return m;
}

function floor() {
  const g = new THREE.PlaneGeometry(130, 460); g.rotateX(-Math.PI / 2); g.translate(0, 0, -150);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uW: { value: W } },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uW; varying vec3 vP; ${GLSL}
      void main(){ float vD=distance(cameraPosition,vP); float n=vn(vP.xz*.35)*.3+vn(vP.xz*5.)*.25+vn(vP.xz*26.)*.45; vec3 c=vec3(.25,.27,.29)*(.72+.5*n)*lit(vP);
        float e=abs(vP.x)-uW*.5; float sh=(1.-smoothstep(0.,.9,e))*smoothstep(uEnd-1.6,uEnd,vP.z); c*=1.-.7*sh;
        float joint=smoothstep(.02,.0,abs(fract(vP.x/6.+.5)-.5)*6.)+smoothstep(.02,.0,abs(fract(vP.z/6.+.5)-.5)*6.); c*=1.-.35*clamp(joint,0.,1.)*exp(-vD*.05);
        c+=uGlow*exp(-max(e,0.)*.32)*.24*smoothstep(uEnd-2.,uEnd+6.,vP.z)*(.7+.5*n); gl_FragColor=vec4(haze(c,vD),mix(.56,.8,n)); }` }));
  m.renderOrder = 2; scene.add(m);
}

function lamps() {
  const N = 30, g = new THREE.BoxGeometry(5.2, .07, .3), out = [];
  for (const flip of [1, -1]) {
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), N * 2), x = new THREE.Matrix4();
    for (let i = 0; i < N; i++) for (const s of [0, 1]) { x.makeTranslation((s ? 1 : -1) * W * .82, 10.4 * flip, 6 - i * 12); m.setMatrixAt(i * 2 + s, x); m.setColorAt(i * 2 + s, HALL); }
    m.renderOrder = flip < 0 ? 0 : 3; m.frustumCulled = false; scene.add(m); out.push(m);
  }
  // Truss: twee doorlopende liggers met schoren
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(.1, .125, .15) }), 4 + 240), d = new THREE.Object3D(); let k = 0;
  for (const s of [-1, 1]) for (const y of [9.9, 10.8]) { d.position.set(s * W * .82, y + 1, -150); d.rotation.set(0, 0, 0); d.scale.set(.1, .1, 360); d.updateMatrix(); bars.setMatrixAt(k++, d.matrix); }
  for (const s of [-1, 1]) for (let i = 0; i < 120; i++) { d.position.set(s * W * .82, 11.35, 20 - i * 2.2); d.rotation.set(i % 2 ? .95 : -.95, 0, 0); d.scale.set(.05, 1.6 * .8, .05); d.updateMatrix(); bars.setMatrixAt(k++, d.matrix); }
  bars.frustumCulled = false; scene.add(bars);
  return { m: out, N };
}

// De foto uit het tekstvak hangt vooraan, aan de kant van dat tekstvak. De naam staat op elke foto.
const SHOTS = [
  ['shiplink', -46, -1, 9.5, 'Shiplink'], ['modefabriek', -55, 1, 9, 'Modefabriek'], ['totalenergies', -83, 1, 10.5, 'TotalEnergies'], ['monaco', -91, -1, 9, 'Jacht, GP Monaco'],
  ['sporthal', -118, -1, 9.5], ['sportvloer', -127, 1, 9], ['pfizer', -153, 1, 6.4, 'Pfizer'], ['vitaz', -161, -1, 9, 'Vitaz'], ['pokemon', -186, 1, 6.2, 'Pokémon WK Londen']
];
function nameplate(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 64px "Sofia Display"'; g.font = f; c.width = Math.ceil(g.measureText(text).width) + 56; c.height = 104;
  g.fillStyle = '#0b1117'; g.fillRect(0, 0, c.width, c.height); g.font = f; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 28, 55);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return [t, c.width / c.height];
}
function screen3d([name, z, s, w, label], tex) {
  const a = tex.image.width / tex.image.height, h = w / a, g = new THREE.PlaneGeometry(1, 1), grp = new THREE.Group(), us = [];
  for (const flip of [1, -1]) {
    const u = { ...shared, uM: { value: tex }, uOpen: { value: 0 }, uShift: { value: new THREE.Vector2() }, uFlip: { value: flip } }; us.push(u);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 m=modelViewMatrix*vec4(position,1.); vD=length(m.xyz); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D uM; uniform float uOpen,uFlip; uniform vec2 uShift; varying vec2 vU; varying float vD; ${GLSL}
        void main(){ if(1.-vU.y>uOpen) discard; vec3 c=texture2D(uM,(vU-.5)*.86+.5+uShift).rgb; float edge=smoothstep(.05,.0,uOpen-(1.-vU.y))*step(uOpen,.995); c=mix(c,vec3(1.),edge*.35); if(uFlip<0.) c*=.75*(1.-vU.y)+.12; gl_FragColor=vec4(mix(uHall,c,exp(-max(vD-14.,0.)*.022)),1.); }` }));
    m.scale.set(w, h * flip, 1); m.position.y = flip * (h / 2 + .35); m.renderOrder = flip < 0 ? 1 : 3; grp.add(m);
  }
  let plate; if (label) { const [t, r] = nameplate(label); plate = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })); plate.scale.set(.8 * r, .8, 1); plate.position.set((/modefabriek|monaco|vitaz/.test(name) ? s : -s) * (w / 2 - .4 * r), .35 + .4, .03); plate.renderOrder = 4; grp.add(plate); }
  grp.userData = { z, s, w, us, plate }; scene.add(grp); return grp;
}

function backdrop() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { ...shared, uHor: { value: .6 } }, vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: `uniform float uHor; varying vec2 vU; ${GLSL} void main(){ float y=vU.y-uHor; vec3 c=mix(uHall,vec3(.028,.045,.062),smoothstep(0.,.5,abs(y))); float g=exp(-abs(y)*9.)*exp(-pow((vU.x-.5)*2.1,2.)); c+=uGlow*g*.16; c+=(hash(gl_FragCoord.xy)-.5)*.012; gl_FragColor=vec4(c,1.); }` }));
  m.renderOrder = -5; m.frustumCulled = false; scene.add(m); return m;
}
function shafts() {
  const N = 30, g = new THREE.PlaneGeometry(1, 1), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: shared,
    vertexShader: `varying vec2 vU; varying float vZ,vD; void main(){ vU=uv; vec3 p=position; p.x*=mix(1.9,1.,uv.y); vec4 w=instanceMatrix*vec4(p,1.); vZ=w.z; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vU; varying float vZ,vD; ${GLSL} void main(){ float x=abs(vU.x-.5)*2.; float a=pow(vU.y,1.7)*(1.-smoothstep(.2,1.,x))*smoothstep(uEnd-5.,uEnd+1.,vZ)*smoothstep(5.,16.,vD)*exp(-vD*.012); gl_FragColor=vec4(vec3(.8,.88,1.)*a*.13,1.); }` }), N * 2), x = new THREE.Matrix4();
  for (let i = 0; i < N; i++) for (const s of [0, 1]) { x.makeScale(6.4, 10.4, 1); x.setPosition((s ? 1 : -1) * W * .82, 5.2, 6 - i * 12); m.setMatrixAt(i * 2 + s, x); }
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
}

// Route van de camera. Elke halte: [scroll 0..1, camera z, hoogte, kijkafstand, kijkhoogte]
const END = -224;
const STOPS = [[0, 9.2], [.15, -24], [.28, -32], [.36, -62], [.47, -70], [.54, -98], [.63, -106], [.69, -133], [.765, -140], [.815, -168], [.86, -186], [.895, -214], [1, END]];
const camZ = p => { for (let i = 1; i < STOPS.length; i++) if (p <= STOPS[i][0]) { const [a, za] = STOPS[i - 1], [b, zb] = STOPS[i]; return lerp(za, zb, (p - a) / (b - a)); } return END; };
const CAPS = [[-1, .045], [.135, .3], [.345, .485], [.525, .645], [.675, .78], [.81, .89], [.935, 2]];
const JUMP = [0, .2, .4, .57, .715, .832, 1];
const SIDE = [0, -1, 1, -1, 1, -1, 0]; // kant van het tekstvak: de scène schuift de andere kant op

(async () => {
  await Promise.all([document.fonts.load('800 200px "Sofia Display"'), document.fonts.ready]);
  const pool = await load('img/pool.jpg');
  pool.wrapS = pool.wrapT = THREE.RepeatWrapping;
  const strips = SEG.map(s => carpet(s, pool)), roll = makeRoll(pool); floor();
  const lamp = lamps(), walls = [], back = backdrop(); shafts();
  const base = HALL.clone(), v3 = new THREE.Vector3();
  let tall = false;
  function size() {
    renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; tall = camera.aspect < .8; camera.updateProjectionMatrix();
    walls.forEach(place); idle = 0;
  }
  let idle = 0;
  function place(g) { const { z, s, w } = g.userData, k = tall ? .62 : 1.12; g.scale.setScalar(k); g.position.set(tall ? s * 2.1 : s * (W / 2 + .7 + w * k * .42), tall ? 3.3 : 0, z); g.rotation.y = -s * (tall ? .28 : .62); g.children[1].visible = !tall; }
  // Foto's komen na het eerste beeld binnen; een foto die ontbreekt, slaan we over
  SHOTS.forEach(s => load(`img/${s[0]}.jpg`).then(t => { const g = screen3d(s, t); place(g); walls.push(g); idle = 0; }).catch(() => {}));
  addEventListener('resize', size); size();

  // Ankers op de juiste scrollhoogte
  const caps = $$('.cap');
  const jump = i => scrollTo({ top: JUMP[i] * (ride.offsetHeight - innerHeight), behavior: calm ? 'auto' : 'smooth' });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (t?.dataset.at) { e.preventDefault(); history.pushState(null, '', a.hash); jump(+t.dataset.at); t.focus({ preventScroll: true }); } }));
  addEventListener('popstate', () => { const t = location.hash && $(location.hash); jump(+(t?.dataset?.at ?? 0)); });
  // Tab brengt je naar het hoofdstuk waar de link in staat
  caps.forEach((el, i) => el.addEventListener('focusin', e => { if (e.target !== el && !el.classList.contains('on')) jump(i); }));

  const raw = () => clamp(scrollY / Math.max(1, ride.offsetHeight - innerHeight));
  // Verminderde beweging: per hoofdstuk één stilstaand beeld
  const target = () => { const r = raw(); return calm ? JUMP.reduce((a, b) => Math.abs(b - r) < Math.abs(a - r) ? b : a) : r; };
  let p = target(), mx = 0, my = 0, tx = 0, ty = 0, last = performance.now(), spin = 0, prevEnd = -3, fov = 46, side = 0; const born = last, white = new THREE.Color(1, 1, 1), c = new THREE.Color();
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !calm) { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });
  if (location.hash) { const t = $(location.hash); if (t?.dataset.at) { scrollTo(0, JUMP[+t.dataset.at] * (ride.offsetHeight - innerHeight)); p = target(); } }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const moving = Math.abs(p - target()) > 1e-5 || Math.abs(mx - tx) + Math.abs(my - ty) > .002 || now - born < 5000;
    idle = moving ? 0 : idle + 1; if (idle > 90) return requestAnimationFrame(frame); // stil beeld: niets hertekenen
    const before = p; p = calm ? target() : lerp(p, target(), 1 - Math.exp(-dt * 6)); const speed = Math.abs(p - before) / Math.max(dt, .001);
    mx = lerp(mx, tx, 1 - Math.exp(-dt * 4)); my = lerp(my, ty, 1 - Math.exp(-dt * 4));
    const z = camZ(p), intro = calm ? 1 : 1 - Math.pow(1 - clamp((now - born) / 1500), 3);
    const flood = smooth(.897, .968, p);
    // De rol loopt voor de camera uit
    const ahead = lerp(29, 26, smooth(0, .15, p));
    const end = Math.min(-3, lerp(-3, z - ahead, p > .002 ? Math.max(intro, smooth(0, .03, p)) : intro)) - flood * 95;
    const R = lerp(W * .25, W * .085, clamp(-end / 225)); spin += (prevEnd - end) / R; prevEnd = end;
    shared.uEnd.value = end; shared.uFlood.value = flood;
    const gone = smooth(-93, -99, end) * (1 - smooth(-133, -138, end)), Rr = Math.max(.001, R * (1 - gone)); roll.position.set(0, Rr + .05, end); roll.scale.set(1.004, Rr, Rr); roll.userData.uSpin.value = spin; roll.userData.uR.value = R; roll.visible = flood < .35 && gone < .97;
    const seg = SEG.find(s => end <= s.z0 && end > s.z1) || SEG[0], t = clamp((end - seg.z0) / (seg.z1 - seg.z0)) * 6.999, i = Math.floor(t); roll.userData.uCol.value.lerpVectors(seg.c[i], seg.c[i + 1], t - i);
    shared.uGlow.value.lerp(flood > .3 ? v3.set(.455, .443, .212) : roll.userData.uCol.value, 1 - Math.exp(-dt * 3));
    { const q = shared.uGlow.value; HALL.setRGB(base.r + q.x * .022, base.g + q.y * .022, base.b + q.z * .022); }
    strips.forEach(m => { const s = m.userData; m.visible = s.z0 > end && s.z1 < z + 2 && s.z0 > z - 125; if (s.last) m.material.uniforms.uW.value = lerp(W, 130, flood * flood); });

    // Camera: laag boven het tapijt, stijgt op het einde
    const credits = smooth(.79, .83, p) * (1 - smooth(.88, .92, p)), ridey = smooth(.02, .16, p);
    let y = lerp(tall ? 9.4 : 7.3, tall ? 5.6 : 4.1, ridey); y = lerp(y, tall ? 9 : 7.8, credits); y = lerp(y, 4.2, flood);
    let look = lerp(tall ? 15 : 14.5, 17, ridey); look = lerp(look, 11, credits); look = lerp(look, 20, flood);
    let ly = lerp(tall ? -.5 : .4, tall ? 1.7 : 2.3, ridey); ly = lerp(ly, 0, credits); ly = lerp(ly, .4, flood);
    const at = CAPS.findIndex(([a, b]) => p >= a - .03 && p < b); side = calm ? SIDE[Math.max(0, at)] : lerp(side, at < 0 ? 0 : SIDE[at], 1 - Math.exp(-dt * 2)); const aim = tall ? 0 : side * 1.7;
    const sway = calm ? 0 : Math.sin(z * .055) * .75 * ridey * (1 - credits) * (1 - flood);
    camera.position.set(mx * 1.5 + sway, y - my * .7, z); camera.lookAt(mx * .4 + sway * .3 + aim, ly, z - look); camera.rotation.z += -sway * .022 - mx * .012;
    v3.set(0, 0, -1).applyQuaternion(camera.quaternion); back.material.uniforms.uHor.value = .5 - Math.tan(Math.asin(v3.y)) / (2 * Math.tan(camera.fov * Math.PI / 360));
    fov = lerp(fov, (tall ? 58 : 46) + (calm ? 0 : clamp(speed * 45, 0, 11)), 1 - Math.exp(-dt * 5)); camera.fov = fov; camera.updateProjectionMatrix();

    walls.forEach(g => { const u = g.userData, d = z - u.z, o = smooth(tall ? 38 : 44, tall ? 24 : 28, d); u.plate && (u.plate.visible = o > .3); g.visible = o > 0 && d > (tall ? 9 : -4) && flood < .6 && !(tall && credits > .3); u.us.forEach(q => { q.uOpen.value = o; q.uShift.value.set(clamp((d - 16) * .0035 * u.s, -.06, .06) - mx * .03, clamp((d - 16) * .002, -.05, .05)); }); });
    for (let i = 0; i < lamp.N; i++) { const lz = 6 - i * 12, on = smooth(end - 5, end + 1, lz) * (.86 + .14 * Math.sin(i * 7.3)), far = Math.exp(-Math.max(0, z - lz - 10) * .016); for (const [k, m] of lamp.m.entries()) { c.setRGB(0, 0, 0).lerp(white, on * far * (1 - flood * .85) * (k ? .3 : 1)); m.setColorAt(i * 2, c); m.setColorAt(i * 2 + 1, c); } }
    lamp.m.forEach(m => { m.instanceColor.needsUpdate = true; }); lamp.m[1].visible = flood < .05;

    caps.forEach((el, i) => el.classList.toggle('on', p >= CAPS[i][0] && p < CAPS[i][1] && true));
    renderer.render(scene, camera); requestAnimationFrame(frame);
  }
  requestAnimationFrame(t => { frame(t); document.documentElement.className = 'ready'; });
})().catch(e => { document.documentElement.className = 'plain'; console.error(e); });
