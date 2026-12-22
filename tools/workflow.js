// Cognate intro film: the custom workflows sequence.
// One camera move through four places: the pipelines, describing a new measurement, marking examples and the trust
// check on a tissue section, then running the folder. The section, the cells and the marks are made up. Every angle
// and count on screen is worked out from them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const WF_DUR = 16.3;

export function makeWorkflow({ renderer, ctx, W, H, ACC, ACC_L, ACC_L_RGB, h }) {
  const { clamp, ease, eio, lerp, win, text, MONO, cursorAt, typed, box, vn } = h;
  const back = (t) => { t = clamp(t); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  let sd = 90210; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());

  const scene = new THREE.Scene(); scene.background = new THREE.Color('#050505'); scene.fog = new THREE.Fog('#050505', 8.5, 17);
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 60);
  scene.add(new THREE.HemisphereLight('#fff6e6', '#2a2a30', 1.9));
  const key = new THREE.DirectionalLight('#fff3df', 2.4); key.position.set(-3, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#c9d6ff', 1.3); rim.position.set(4, 3, -5); scene.add(rim);

  const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
  const texOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, ...o });
  const rr = (x, a, b, w, hh, r, fill, stroke, lw = 2) => { x.beginPath(); x.roundRect(a, b, w, hh, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
  const put = (x, s, a, b, size, color = '#F2F0E9', { font = 'Host Grotesk', weight = 500, align = 'left', sp = 0 } = {}) => { x.font = `${weight} ${size}px "${font}"`; x.letterSpacing = sp + 'px'; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, a, b); };
  const DIM = '#A6A49C', PAPER = '#F2F0E9';

  // ---------------------------------------------------------------- the made-up tissue: cells in columns, each with a long axis
  const SW = 3.2, SD = 2.0;                              // section size
  function makeCells(seed, tilt, spread, pack = 1) {
    const keep = sd; sd = seed; const out = [];
    for (let c = 0; c < 15; c++) { let z = -SD / 2 + 0.1 + rnd() * 0.1; const x0 = -SW / 2 + 0.16 + c * 0.206;
      while (z < SD / 2 - 0.08) {
        const a = tilt + gauss() * spread, len = 0.078 + rnd() * 0.022;
        const x = x0 + (rnd() - .5) * 0.05 + Math.sin(z * 2.2 + c * .4) * 0.03;
        if (Math.abs(x) < SW / 2 - 0.09) out.push({ x, z, a, len, wid: len * (0.36 + rnd() * .1), tone: rnd() });
        z += (0.115 + rnd() * 0.035) * pack;
      } }
    sd = keep; return out;
  }
  // top view of a section, used as the texture of the slab and of the batch slides
  function drawTissue(cells, S, marks, bare) {
    const c = canvas(SW * S, SD * S), x = c.getContext('2d'), w = c.width, hh = c.height;
    const im = x.createImageData(w, hh);
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const u = i / S, v = j / S, n = vn(u * 5 + 3, v * 2.2 + 7, 1.5) * .6 + vn(u * 22, v * 9, 4.2) * .28 + vn(u * 60, v * 60, 9) * .12, p = (j * w + i) * 4;
      im.data[p] = 196 + n * 44; im.data[p + 1] = 158 + n * 52; im.data[p + 2] = 178 + n * 44; im.data[p + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    if (!bare) for (const k of cells) {
      x.save(); x.translate((k.x + SW / 2) * S, (k.z + SD / 2) * S); x.rotate(k.a);
      x.fillStyle = 'rgba(250,240,244,.85)'; x.beginPath(); x.ellipse(0, 0, k.len * S * 1.12, k.wid * S * 1.3, 0, 0, 7); x.fill();
      x.fillStyle = `rgb(${150 + k.tone * 22},${96 + k.tone * 22},${128 + k.tone * 20})`; x.beginPath(); x.ellipse(0, 0, k.len * S, k.wid * S, 0, 0, 7); x.fill();
      x.fillStyle = '#5A2F49'; x.beginPath(); x.ellipse(0, 0, k.wid * S * .55, k.wid * S * .48, 0, 0, 7); x.fill();
      if (marks) { x.strokeStyle = ACC; x.lineWidth = S * .022; x.lineCap = 'round'; x.beginPath(); x.moveTo(-k.len * S, 0); x.lineTo(k.len * S, 0); x.stroke(); }
      x.restore();
    }
    return c;
  }
  const deg = (a) => Math.abs(a * 180 / Math.PI);

  // ---------------------------------------------------------------- 1. the pipelines
  const G1 = new THREE.Group(); scene.add(G1);
  const TW = 1.5, TH = 1.12;
  const PIC = {                                           // small made-up pictures, one per pipeline
    ct(x) { for (let k = 3; k >= 0; k--) { x.save(); x.translate(300, 150 + k * 26); x.scale(1, .42); x.globalAlpha = .45 + (3 - k) * .18; const g = x.createRadialGradient(0, 0, 60, 0, 0, 132); g.addColorStop(0, '#2b2b29'); g.addColorStop(.78, '#3a3a37'); g.addColorStop(.84, '#dcd6c8'); g.addColorStop(1, '#8a867b'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 132, 0, 7); x.fill();
      x.strokeStyle = '#d8d2c4'; x.lineWidth = 7; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 20 + (i * 37) % 76; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 15, a, a + 2.4); x.stroke(); } x.restore(); } },
    render(x) { const g = x.createLinearGradient(190, 0, 410, 0); g.addColorStop(0, '#8f8877'); g.addColorStop(.35, '#efe8d8'); g.addColorStop(1, '#5b564b'); x.fillStyle = g; x.beginPath(); x.roundRect(205, 76, 190, 210, 60); x.fill(); x.fillStyle = 'rgba(30,28,24,.55)'; for (let i = 0; i < 34; i++) { x.beginPath(); x.ellipse(225 + (i * 53) % 150, 100 + (i * 71) % 165, 6 + i % 7, 9 + i % 5, i, 0, 7); x.fill(); } x.strokeStyle = 'rgba(242,240,233,.35)'; x.lineWidth = 2; x.beginPath(); x.ellipse(300, 292, 160, 26, 0, 0, 7); x.stroke(); },
    histo(x) { x.drawImage(drawTissue(makeCells(7, .3, .3), 150), 60, 34, 480, 270); x.strokeStyle = '#38A84F'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 48; i++) x.lineTo(60 + i * 10, 120 + Math.sin(i * .4) * 9); x.stroke(); },
    gel(x) { rr(x, 80, 40, 440, 258, 10, '#1b1d24'); for (let l = 0; l < 7; l++) for (let b = 0; b < (l ? 3 : 7); b++) { x.fillStyle = `rgba(214,226,255,${.95 - b * .1})`; x.shadowColor = '#9db8ff'; x.shadowBlur = 12; x.fillRect(104 + l * 58, 72 + (l ? b * 62 + (l * 31) % 40 : b * 30), 40, 6); } x.shadowBlur = 0; },
    blot(x) { rr(x, 80, 40, 440, 258, 10, '#d9d7d0'); for (let r = 0; r < 2; r++) for (let l = 0; l < 6; l++) { x.fillStyle = `rgba(20,20,20,${r ? .85 : .25 + l * .13})`; x.beginPath(); x.ellipse(128 + l * 69, 120 + r * 100, 26, r ? 11 : 7 + l * 1.4, 0, 0, 7); x.filter = 'blur(3px)'; x.fill(); x.filter = 'none'; } },
    dapi(x) { rr(x, 80, 40, 440, 258, 10, '#04060f'); for (let i = 0; i < 58; i++) { const a = 104 + rnd() * 392, b = 62 + rnd() * 214; x.fillStyle = `rgba(${70 + i % 5 * 14},${110 + i % 4 * 16},255,.88)`; x.beginPath(); x.ellipse(a, b, 13 + i % 4, 10 + i % 3, i, 0, 7); x.fill(); } },
  };
  const NAMES = [['ct', 'Bone volume'], ['render', '3D render'], ['histo', 'Cell alignment'], ['gel', 'Gels'], ['blot', 'Western blots'], ['dapi', 'Cell counting'], [null, 'New workflow']];
  const tileGeo = new RoundedBoxGeometry(TW, TH, 0.07, 4, 0.034), faceGeo = new THREE.PlaneGeometry(TW, TH);
  const slot = [[-1.68, .64], [0, .64], [1.68, .64], [-2.52, -.64], [-.84, -.64], [.84, -.64], [2.52, -.64]];
  const tiles = NAMES.map(([pic, name], i) => {
    const c = canvas(600, 448), x = c.getContext('2d');
    if (pic) { PIC[pic](x); put(x, name, 40, 384, 40); x.fillStyle = ACC_L; x.beginPath(); x.arc(548, 384, 9, 0, 7); x.fill(); }
    else { x.setLineDash([18, 14]); rr(x, 14, 14, 572, 420, 32, null, '#48BE62', 5); x.setLineDash([]); x.strokeStyle = '#48BE62'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(300, 112); x.lineTo(300, 236); x.moveTo(238, 174); x.lineTo(362, 174); x.stroke(); put(x, name, 300, 330, 46, PAPER, { align: 'center' }); }
    const g = new THREE.Group();
    const m1 = new THREE.MeshStandardMaterial({ color: pic ? '#33332f' : '#163022', roughness: .5, metalness: .1, transparent: true });
    const m2 = flat(texOf(c)); const body = new THREE.Mesh(tileGeo, m1), face = new THREE.Mesh(faceGeo, m2); face.position.z = .037;
    g.add(body, face); G1.add(g); return { g, m1, m2, pic };
  });
  function pipelines(t) {
    const go = eio((t - 1.75) / 1.0);                     // everything that isn't needed drops away
    const KEEP = { 0: [-1.68, 0], 2: [0, 0], 6: [1.68, 0] };
    const dive = ease((t - 3.1) / .7);
    tiles.forEach((k, i) => {
      const a = back((t + .12 - i * .06) / .7), [sx, sy] = slot[i], stay = KEEP[i];
      const px = stay ? lerp(sx, stay[0], go) : sx * (1 + go * .25), py = stay ? lerp(sy, stay[1], go) : sy - go * go * 2.6;
      k.g.position.set(px, py + Math.sin(t * 1.3 + i) * .02, lerp(-3.4, 0, a) - (stay ? 0 : go * 1.6));
      k.g.rotation.set(lerp(.9, 0, a) + (stay ? 0 : go * 1.1), Math.sin(t * .7 + i * 1.7) * .05 + lerp(.5, 0, a), stay ? 0 : go * (i % 2 ? .35 : -.35));
      const op = clamp((t + .12 - i * .06) / .25) * (stay ? 1 : 1 - ease((t - 1.9) / .7)) * (i === 6 ? 1 - ease((t - 3.35) / .4) : 1 - dive);
      k.m1.opacity = op; k.m2.opacity = op; k.g.visible = op > .01;
      if (i === 6) { k.m1.emissive.set('#1f6b34'); k.m1.emissiveIntensity = ease((t - 2.4) / .5) * (.55 + .25 * Math.sin(t * 7)); }
    });
    G1.visible = t < 3.9;
  }

  // ---------------------------------------------------------------- 2. describe it: the request becomes a plan
  const Z2 = -9, G2 = new THREE.Group(); G2.position.z = Z2; scene.add(G2);
  const ASK = 'I need a custom workflow for measuring cell tilt.', ASK2 = ['I need a custom workflow', 'for measuring cell tilt.'];
  const chatC = canvas(1000, 860), chatX = chatC.getContext('2d'), chatT = texOf(chatC), chatM = flat(chatT);
  const chat = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.849), chatM); chat.position.set(1.28, 0, 0); chat.rotation.y = -.2; G2.add(chat);
  const REPLY = ['I read that as one angle per cell,', 'from the line you draw along it.', 'Mark a few by hand so I can', 'learn how you do it.'];
  function drawChat(t) {
    const x = chatX; x.clearRect(0, 0, 1000, 860); rr(x, 3, 3, 994, 854, 40, '#181816', 'rgba(242,240,233,.2)', 3);
    put(x, 'NEW WORKFLOW', 56, 66, 25, DIM, { font: 'IBM Plex Mono', weight: 400, sp: 4 });
    const sent = t > 4.85;
    const s = typed(ASK, t, 3.62, .023);
    if (sent) { const k = back((t - 4.85) / .35); x.save(); x.translate(944, 190); x.scale(k, k); rr(x, -590, -76, 590, 152, 36, '#2b2b28'); ASK2.forEach((l, i) => put(x, l, -550, -26 + i * 54, 41)); x.restore(); }
    if (t > 5.0) { const k = back((t - 5.0) / .35); x.save(); x.globalAlpha = clamp((t - 5.0) / .2); x.translate(56, 304); x.scale(k, k); rr(x, 0, 0, 740, 300, 36, 'rgba(45,135,63,.24)', 'rgba(56,168,79,.75)', 3);
      let left = Math.floor((t - 5.05) / .0055); REPLY.forEach((l, i) => { put(x, l.slice(0, clamp(left, 0, l.length)), 40, 62 + i * 58, 38); left -= l.length; }); x.restore(); }
    if (!sent) { put(x, 'What do you want', 500, 330, 66, PAPER, { align: 'center', sp: -1.5 }); put(x, 'to measure?', 500, 408, 66, PAPER, { align: 'center', sp: -1.5 }); }
    rr(x, 56, 656, 888, 88, 44, '#0d0d0c', 'rgba(242,240,233,.24)', 3);
    if (!sent) { put(x, s, 92, 701, 36); if (Math.floor(t * 3) % 2 === 0 || s.length < ASK.length) { x.font = '500 36px "Host Grotesk"'; x.fillStyle = ACC_L; x.fillRect(96 + (s ? x.measureText(s).width : 0), 678, 4, 46); } }
    put(x, 'Build it with AI', 500, 800, 28, DIM, { align: 'center' });
    chatT.needsUpdate = true;
  }
  const PLAN = [['GOAL', 'Tilt of every cell'], ['IMAGES', 'Growth plate sections'], ['MARKS', 'One line along each cell'], ['RESULT', 'Mean angle per image']];
  const planGeo = new RoundedBoxGeometry(2.1, .4, .06, 4, .03), planFace = new THREE.PlaneGeometry(2.1, .4);
  const plan = PLAN.map(([a, b], i) => {
    const c = canvas(1050, 200), x = c.getContext('2d'); put(x, a, 56, 62, 26, DIM, { font: 'IBM Plex Mono', weight: 400, sp: 4 }); put(x, b, 56, 130, 50);
    x.strokeStyle = '#48BE62'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(946, 100); x.lineTo(966, 122); x.lineTo(1002, 76); x.stroke();
    const m1 = new THREE.MeshStandardMaterial({ color: '#3a3a35', roughness: .5, transparent: true }), m2 = flat(texOf(c)), g = new THREE.Group(), f = new THREE.Mesh(planFace, m2); f.position.z = .032;
    g.add(new THREE.Mesh(planGeo, m1), f); G2.add(g); return { g, m1, m2, y: .84 - i * .46 };
  });
  const WN = 40, wires = PLAN.map(() => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array((WN + 1) * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: ACC_L, transparent: true, opacity: 0, toneMapped: false })); l.frustumCulled = false; G2.add(l); return l; });
  function describe(t) {
    G2.visible = t > 3.2 && t < 7.6; if (!G2.visible) return;
    drawChat(t); const out = 1 - ease((t - 6.7) / .4);
    chatM.opacity = ease((t - 3.35) / .5) * out; chat.position.z = Math.sin(t * .8) * .03 + (1 - out) * .8; chat.position.x = 1.28 + (1 - out) * 1.2;
    plan.forEach((p, i) => { const k = back((t - 5.3 - i * .13) / .6), v = clamp((t - 5.3 - i * .13) / .25) * out;
      p.g.position.set(lerp(1.0, -1.28, k) - (1 - out) * 1.2, lerp(-.2, p.y, k), lerp(.7, 0, k) + Math.sin(t + i) * .015); p.g.rotation.set(0, lerp(-1.1, .2, k), 0); p.m1.opacity = p.m2.opacity = v; p.g.visible = v > .01;
      const a = wires[i].geometry.attributes.position, x1 = p.g.position.x + 1.04, y1 = p.g.position.y; for (let j = 0; j <= WN; j++) { const u = j / WN; a.setXYZ(j, lerp(x1, .24, u), lerp(y1, .05, ease(u)), .02); } a.needsUpdate = true;
      wires[i].material.opacity = clamp((t - 5.65 - i * .13) / .3) * .75 * out; });
  }

  // ---------------------------------------------------------------- 3 and 4. mark examples, then the trust check
  const Z3 = -18, G3 = new THREE.Group(); G3.position.z = Z3; scene.add(G3);
  const cells = makeCells(4242, .42, .16);
  const slab = new THREE.Mesh(new RoundedBoxGeometry(SW + .06, .06, SD + .06, 3, .02), new THREE.MeshStandardMaterial({ color: '#cfdcd8', roughness: .15, metalness: .1, transparent: true, opacity: .4 })); slab.position.y = -.05; G3.add(slab);
  const tissue = new THREE.Mesh(new THREE.PlaneGeometry(SW, SD), new THREE.MeshStandardMaterial({ map: texOf(drawTissue(cells, 400, false, true)), roughness: .8, transparent: true })); tissue.rotation.x = -Math.PI / 2; G3.add(tissue);
  const ball = new THREE.SphereGeometry(1, 24, 16), dummy = new THREE.Object3D(), col = new THREE.Color();
  const inst = (mat) => { const m = new THREE.InstancedMesh(ball, mat, cells.length); m.frustumCulled = false; G3.add(m); return m; };
  const halo = inst(new THREE.MeshStandardMaterial({ color: '#f3e4ea', roughness: .7, transparent: true, opacity: .8 }));
  const bodies = inst(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .35, clearcoat: .5, transparent: true, opacity: .93 }));
  const nuc = inst(new THREE.MeshStandardMaterial({ color: '#4b2440', roughness: .5 }));
  cells.forEach((k, i) => { bodies.setColorAt(i, col.setRGB(.50 + k.tone * .12, .24 + k.tone * .10, .38 + k.tone * .10)); });
  function placeCells(t) { cells.forEach((k, i) => {
    const s = Math.max(.001, back((t - 6.9 - (k.x + SW / 2) * .13) / .5));
    dummy.rotation.set(0, -k.a, 0); dummy.position.set(k.x, .004, k.z); dummy.scale.set(k.len * 1.14, .012, k.wid * 1.32).multiplyScalar(s); dummy.updateMatrix(); halo.setMatrixAt(i, dummy.matrix);
    dummy.position.y = .012; dummy.scale.set(k.len, k.wid * .8, k.wid).multiplyScalar(s); dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
    dummy.position.y = .012 + k.wid * .55 * s; dummy.scale.set(k.wid * .5, k.wid * .36, k.wid * .45).multiplyScalar(s); dummy.updateMatrix(); nuc.setMatrixAt(i, dummy.matrix); });
    for (const m of [halo, bodies, nuc]) m.instanceMatrix.needsUpdate = true; }
  // ten cells near the middle, marked by hand in order; Claude's marks are the same cells with its own small errors
  const near = cells.filter((k) => Math.abs(k.x) < .95 && Math.abs(k.z) < .56), picks = []; { let i = 3; while (picks.length < 10) { const k = near[i % near.length]; if (!picks.some((p) => Math.hypot(p.x - k.x, p.z - k.z) < .26)) picks.push(k); i += 7; } picks.sort((a, b) => a.x - b.x); }
  const ERR = [2, -3, 1, 4, -2, 9, -1, 3, -4, 2].map((d) => d * Math.PI / 180), LIMIT = 5;
  const AGREE = ERR.filter((e) => deg(e) <= LIMIT).length;
  const bar = new THREE.BoxGeometry(1, 1, 1);
  const lines = (color) => picks.map(() => { const m = new THREE.Mesh(bar, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true })); G3.add(m); return m; });
  const mine = lines('#48BE62'), theirs = lines('#F2F0E9');
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.5), new THREE.MeshBasicMaterial({ color: '#dfeee3', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); pane.rotation.x = -Math.PI / 2; G3.add(pane);
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1.25, -.75], [1.25, -.75], [1.25, .75], [-1.25, .75]].map(([a, b]) => new THREE.Vector3(a, 0, b))), new THREE.LineBasicMaterial({ color: PAPER, transparent: true, opacity: 0, toneMapped: false })); G3.add(edge);
  const T_MARK = 8.15, D_MARK = .155, markAt = (i) => T_MARK + i * D_MARK, REACH = 1.12;
  function section(t) {
    G3.visible = t > 6.5 && t < 12.6; if (!G3.visible) return;
    const out = 1 - ease((t - 12.1) / .4);
    placeCells(t); tissue.material.opacity = ease((t - 6.65) / .4) * out; slab.material.opacity = .4 * tissue.material.opacity;
    halo.material.opacity = .8 * out; bodies.material.opacity = .93 * out; nuc.material.transparent = true; nuc.material.opacity = out;
    const down = eio((t - 10.65) / .55), py = lerp(.62, .115, down), show = ease((t - 9.95) / .35);
    picks.forEach((k, i) => {
      const g = eio((t - markAt(i)) / .15), L = k.len * 2 * REACH, m = mine[i];
      m.visible = g > .01; m.scale.set(Math.max(.001, L * g), .016, .02); m.rotation.y = -k.a; m.position.set(k.x - Math.cos(k.a) * L * (1 - g) / 2, .1, k.z - Math.sin(k.a) * L * (1 - g) / 2); m.material.opacity = out;
      const a = k.a + ERR[i], q = theirs[i], gq = eio((t - 10.05 - i * .045) / .16), ok = deg(ERR[i]) <= LIMIT, j = clamp((t - 11.2 - i * .035) / .15);
      q.visible = gq > .01; q.scale.set(Math.max(.001, L * gq), .014, .016); q.rotation.y = -a; q.position.set(k.x, py, k.z); q.material.opacity = out; q.material.color.set(PAPER).lerp(col.set(ok ? '#9BE8AC' : '#F0B429'), j);
    });
    pane.position.y = edge.position.y = py; pane.material.opacity = show * (1 - down) * .13; edge.material.opacity = show * (1 - down) * .7;
  }
  const v3 = new THREE.Vector3(), project = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };

  // ---------------------------------------------------------------- 5. run the folder
  const Z5 = -28, G5 = new THREE.Group(); G5.position.z = Z5; scene.add(G5);
  const NB = 12, GAP = 1.42, SC = .4, sGeo = new THREE.PlaneGeometry(SW * SC, SD * SC), sBox = new RoundedBoxGeometry(SW * SC + .06, .035, SD * SC + .06, 2, .015);
  const batch = Array.from({ length: NB }, (_, i) => {
    const cs = makeCells(1000 + i * 77, .30 + .16 * Math.sin(i * 1.9) + (i === 7 ? .34 : 0), i === 7 ? .5 : .13, 1 + .16 * Math.sin(i * 2.7)), mean = cs.reduce((s, k) => s + deg(k.a), 0) / cs.length;
    const m0 = flat(texOf(drawTissue(cs, 170, false))), m1 = flat(texOf(drawTissue(cs, 170, true)));
    const g = new THREE.Group(), a = new THREE.Mesh(sGeo, m0), b = new THREE.Mesh(sGeo, m1), bx = new THREE.Mesh(sBox, new THREE.MeshStandardMaterial({ color: '#2a2b29', roughness: .3, transparent: true }));
    a.rotation.x = b.rotation.x = -Math.PI / 2; a.position.y = .02; b.position.y = .021; bx.position.y = -.002; g.add(bx, a, b); G5.add(g);
    return { g, a, b, m0, m1, bx, mean, n: cs.length };
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .62), new THREE.MeshBasicMaterial({ color: '#48BE62', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sheet.rotation.y = Math.PI / 2; sheet.position.set(-.55, .3, 0); G5.add(sheet);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, 1.15), new THREE.MeshBasicMaterial({ color: '#8df0a4', toneMapped: false, transparent: true })); G5.add(beam);
  const T_RUN = 12.35, D_RUN = .165, passAt = (i) => T_RUN + .25 + i * D_RUN, OPEN = 14.75, FLAG = 7;
  function run(t) {
    G5.visible = t > 11.4; if (!G5.visible) return;
    const inn = ease((t - 11.5) / .5), out = 1 - ease((t - 15.75) / .55), a = inn * out;
    const shift = Math.max(t - T_RUN - .25, (t - T_RUN - .25) * .4) / D_RUN * GAP, done = passAt(NB) ;
    batch.forEach((s, i) => { const x = -.55 + (i * GAP - Math.min(shift, (NB + .8) * GAP)) ; s.g.position.set(x, 0, 0); s.g.visible = Math.abs(x) < 7.5; const near5 = clamp((6 - Math.abs(x)) / 1.6);
      s.m0.opacity = a * near5; s.bx.material.opacity = a * near5; s.m1.opacity = a * near5 * clamp((-.55 - x) / .25 + .5);
      if (i === FLAG) { const k = eio((t - 14.0) / .75); if (k > 0) { s.g.visible = true; s.g.position.set(lerp(-4.2, -.3, k), lerp(.2, .5, k), lerp(-1.5, .45, k)); s.g.rotation.set(lerp(0, .92, k), lerp(-.5, -.12, k), 0); s.g.scale.setScalar(lerp(1, 1.6, k)); s.m0.opacity = s.m1.opacity = s.bx.material.opacity = out * clamp(k * 3); } else { s.g.rotation.set(0, 0, 0); s.g.scale.setScalar(1); } } });
    sheet.material.opacity = .28 * a * (1 - ease((t - done) / .4)); beam.position.set(-.55, .05 + .5 * Math.abs(Math.sin(t * 9)), 0); beam.material.opacity = a * (1 - ease((t - done) / .4));
  }
  function table(t) {
    const a = win(t, 12.3, 16.2, .45, .5); if (a <= 0) return;
    const X = 800, Y = 92, PWI = 400, PHI = 500; ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - ease((t - 12.3) / .5)) * 50, 0);
    box(X, Y, PWI, PHI, 18, 'rgba(20,20,18,.93)', 'rgba(242,240,233,.16)');
    const O = { ...MONO, rise: 0, spacing: 1.5 };
    text('IMAGE', X + 26, Y + 32, 11.5, 1, O); text('CELLS', X + 156, Y + 32, 11.5, 1, O); text('MEAN TILT', X + 218, Y + 32, 11.5, 1, O);
    const approved = t > OPEN + .28;
    batch.forEach((s, i) => { const k = ease((t - passAt(i) - .1) / .22); if (k <= 0) return; const y = Y + 68 + i * 35, fl = i === FLAG;
      if (fl) { ctx.save(); ctx.globalAlpha = a * k; box(X + 12, y - 16, PWI - 24, 32, 8, approved ? `rgba(${ACC_L_RGB},.16)` : 'rgba(240,180,41,.16)', approved ? `rgba(${ACC_L_RGB},.7)` : 'rgba(240,180,41,.75)'); ctx.restore(); }
      const M = { font: 'IBM Plex Mono', weight: 400, rise: 0 };
      text('section_' + String(i + 1).padStart(2, '0'), X + 26, y, 13.5, k, { ...M, color: '217,215,207' }); text(String(s.n), X + 156, y, 13.5, k, { ...M, color: '166,164,156' });
      ctx.fillStyle = 'rgba(242,240,233,.1)'; ctx.fillRect(X + 218, y - 3, 74, 6); ctx.fillStyle = fl && !approved ? '#F0B429' : ACC_L; ctx.fillRect(X + 218, y - 3, 74 * k * clamp(s.mean / 50), 6);
      text((s.mean * k).toFixed(1) + '°', X + 346, y, 13.5, k, { ...M, align: 'right' });
      if (!fl || approved) { const p = fl ? back((t - OPEN - .28) / .3) : 1; ctx.save(); ctx.globalAlpha = a * k; ctx.translate(X + 368, y); ctx.scale(p, p); ctx.strokeStyle = fl ? '#8df0a4' : 'rgba(166,164,156,.7)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-1.5, 5); ctx.lineTo(7, -5); ctx.stroke(); ctx.restore(); }
      else text('!', X + 368, y, 17, k, { align: 'center', color: '240,180,41', weight: 600, rise: 0 }); });
    ctx.restore();
    const cy = Y + 68 + FLAG * 35, m = eio((t - 14.2) / .5); cursorAt(lerp(700, X + 362, m), lerp(620, cy - 2, m), win(t, 14.1, 15.7, .25, .3), t > OPEN && t < OPEN + .2);
  }

  // ---------------------------------------------------------------- the camera: one continuous move
  const K = [ // time, position, target
    [0, [-1.0, .5, 7.8], [0, -.3, 0]], [2.7, [.45, .15, 6.8], [.1, -.35, 0]], [3.05, [.75, .1, 6.1], [.5, -.15, 0]], [3.8, [1.68, .0, -1.6], [1.0, 0, Z2]],
    [4.3, [1.0, .12, Z2 + 5.0], [.7, .02, Z2]], [5.1, [.9, .1, Z2 + 4.9], [.6, .02, Z2]], [6.35, [-.2, .05, Z2 + 5.6], [0, -.1, Z2]], [7.05, [-.6, .5, Z2 + 1.4], [-.3, .0, Z3]], [7.8, [-1.15, 1.55, Z3 + 2.75], [-.35, -.1, Z3]],
    [9.7, [.85, 1.6, Z3 + 2.5], [.3, -.12, Z3]], [10.5, [1.1, 1.3, Z3 + 3.7], [.55, .1, Z3]], [11.75, [.5, 2.3, Z3 + 3.9], [.98, -.18, Z3]], [12.45, [-1.5, 1.5, Z5 + 4.3], [.7, .05, Z5]], [16.4, [-.9, 1.75, Z5 + 4.4], [.75, .1, Z5]]];
  // smooth path through the keys (monotone in time, Catmull-Rom in space)
  function along(t, j) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)], d = p2[0] - p1[0], u = clamp((t - p1[0]) / d);
    return [0, 1, 2].map((c) => { const a = p1[j][c], b = p2[j][c], m1 = i ? (b - p0[j][c]) / (p2[0] - p0[0]) * d : 0, m2 = i < K.length - 2 ? (p3[j][c] - a) / (p3[0] - p1[0]) * d : 0, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m2; }); }

  function trustBadge(t) {
    const a = win(t, 11.15, 12.2, .3, .35); if (a <= 0) return;
    const x = 948, y = 236, seen = ERR.filter((e, i) => t > 11.25 + i * .035 && deg(e) <= LIMIT).length;
    text(`${seen} of ${ERR.length}`, x, y, 58, a, { color: ACC_L_RGB, weight: 600, spacing: -1.5 }); text(`WITHIN ${LIMIT}° OF YOUR MARKS`, x + 2, y + 48, 12.5, a, { ...MONO, color: '217,215,207' });
    ctx.save(); ctx.globalAlpha = a; ERR.forEach((e, i) => { const on = t > 11.25 + i * .035; ctx.fillStyle = !on ? 'rgba(242,240,233,.16)' : deg(e) <= LIMIT ? ACC_L : '#F0B429'; ctx.beginPath(); ctx.roundRect(x + i * 25, y + 76, 19, 8, 4); ctx.fill(); }); ctx.restore();
  }

  function render(t) {
    pipelines(t); describe(t); section(t); run(t);
    const p = along(t, 1), q = along(t, 2); cam.position.set(...p); cam.lookAt(...q); cam.updateMatrixWorld();
    renderer.render(scene, cam);
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H); ctx.drawImage(renderer.domElement, 0, 0, W, H);
    // titles
    const tn = ease((t - 6.7) / .5), g = ctx.createLinearGradient(0, H * .56, 0, H); g.addColorStop(0, 'rgba(5,5,5,0)'); g.addColorStop(.62, `rgba(5,5,5,${lerp(.5, .82, tn)})`); g.addColorStop(1, `rgba(5,5,5,${lerp(.8, .96, tn)})`); ctx.fillStyle = g; ctx.fillRect(0, H * .56, W, H * .44);
    const up = ctx.createLinearGradient(0, 0, 0, 150); up.addColorStop(0, `rgba(5,5,5,${.9 * ease((t - 3.95) / .5)})`); up.addColorStop(1, 'rgba(5,5,5,0)'); ctx.fillStyle = up; ctx.fillRect(0, 0, W, 150);
    text('Everything your lab needs.', 80, H - 142, 54, win(t, .35, 3.35, .5, .35), { spacing: -1.2 });
    text('Nothing it doesn’t.', 80, H - 80, 54, win(t, 1.7, 3.35, .45, .35), { spacing: -1.2, color: ACC_L_RGB });
    const T = (s, a, b) => text(s, 80, H - 90, 40, win(t, a, b, .4, .35));
    text('CUSTOM WORKFLOWS', 80, 56, 14, win(t, 3.95, 15.9, .5, .5), MONO);
    text('BETA, IN DEVELOPMENT', W - 80, 56, 13, win(t, 3.95, 15.9, .5, .5), { ...MONO, align: 'right', color: '166,164,156' });
    T('Say what to measure.', 4.05, 6.95); T('Mark a few by hand.', 7.35, 9.95); T('Artificial intelligence marks them without seeing yours.', 10.1, 12.05); T('Run the folder.', 12.45, 14.25); T('You review every result.', 14.4, 15.95);
    // the hand marking: cursor, and the angle of the cell just marked
    if (t > 7.9 && t < 10.0) {
      let i = clamp(Math.floor((t - T_MARK) / D_MARK), 0, picks.length - 1); const k = picks[i], g2 = eio((t - markAt(i)) / .12), L = k.len * REACH, nx = picks[Math.min(i + 1, picks.length - 1)], L2 = nx.len * REACH, mv = ease((t - markAt(i) - .12) / .035);
      const A = project(k.x + Math.cos(k.a) * L * (2 * g2 - 1), .1, k.z + Math.sin(k.a) * L * (2 * g2 - 1) + Z3), B = project(nx.x - Math.cos(nx.a) * L2, .1, nx.z - Math.sin(nx.a) * L2 + Z3);
      cursorAt(lerp(A[0], B[0], mv), lerp(A[1], B[1], mv), win(t, 7.95, 9.98, .15, .2), g2 > 0 && g2 < 1);
      picks.forEach((c, n) => { const s = win(t, markAt(n) + .1, 9.95, .12, .3); if (s <= 0) return; const [px, py] = project(c.x, .16, c.z - .11 + Z3); const lab = Math.round(deg(c.a)) + '°'; ctx.save(); ctx.globalAlpha = s; box(px - 21, py - 13, 42, 24, 7, 'rgba(12,14,12,.88)'); ctx.restore(); text(lab, px + 1, py, 14, s, { font: 'IBM Plex Mono', align: 'center', color: '155,232,172', rise: 0 }); });
    }
    trustBadge(t); table(t);
    text('MADE-UP SECTIONS, EXAMPLE VALUES', W - 80, H - 40, 12.5, win(t, 8.0, 15.9, .5, .5), { ...MONO, align: 'right', color: '166,164,156' });
  }
  return { render, info: { agree: AGREE, batch: batch.map((b) => [b.n, +b.mean.toFixed(1)]) }, textures: [], scene };
}
