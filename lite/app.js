// Cognate Lite. Everything happens in this tab: pictures are never sent anywhere.
import { learn, learnSide, sidesFromNames, FIRST, KINDS } from './learn.js';
import { find, SIDE } from './knee.js';
import { drawMark, hitMark, describe } from './marks.js';
import { draw, joint, SET } from './drawn.js';

const VERSION = '0.2.0', $ = id => document.getElementById(id);
const OARSI = {
  '0': 'Normal cartilage', '0.5': 'Safranin O loss, structure intact', '1': 'Small fibrillations, no cartilage lost',
  '2': 'Clefts just below the surface layer, some surface lost', '3': 'Clefts or erosion to calcified cartilage, under 25% of the surface',
  '4': 'Clefts or erosion to calcified cartilage, 25 to 50% of the surface', '5': 'Clefts or erosion to calcified cartilage, 50 to 75% of the surface',
  '6': 'Clefts or erosion to calcified cartilage, over 75% of the surface',
};
const MOUSE = ['0', '0.5', '1', '2', '3', '4', '5', '6'];   // written out: object keys would put 0.5 last
let scale = [...MOUSE], items = [], extra = [], extraSides = [], at = 0, model = null, sides = null, made = 0, namesShown = false, saved = true;
const now = () => items[at], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// ---------- reading: a few workers, the picture on screen first
const pool = [], SIZE = 4186812; let waiting = 0, broken = '', loading = null;
function loaded(n) { const p = Math.min(99, Math.round(100 * n / SIZE)); if (p !== loading) { loading = p; show(); } }
async function start() {
  if (pool.length) return;
  const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) >> 1));
  for (let i = 0; i < n; i++) pool.push({ w: null, busy: null });
  try {
    const r = await fetch('reader.bin'); if (!r.ok) throw Error(r.status);
    const parts = [], from = r.body.getReader(); let got = 0;
    for (let c; !(c = await from.read()).done;) { parts.push(c.value); loaded(got += c.value.length); }
    const weights = await new Blob(parts).arrayBuffer(); loading = null;
    for (const p of pool) {
      p.w = new Worker('reader.js', { type: 'module' });
      p.w.onmessage = e => done(p, e.data); p.w.onerror = () => fail();
      p.w.postMessage({ weights });
    }
    feed();
  } catch { fail(); }
}
function fail() { broken = 'The picture reader did not load. You can still grade and export. Reload the page to try again.'; show(); }
function crop(it) {
  const b = it.box, c = document.createElement('canvas'), k = Math.min(1, (it.joint ? 2400 : SIDE) / Math.max(b.w, b.h));   // very large boxes are shrunk first, whole joints more
  c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  if (it.kind === 'femur') g.setTransform(1, 0, 0, -1, 0, c.height);   // every surface is read with its joint space on top
  g.drawImage(it.pic, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height);
}
function feed() {
  for (const p of pool) {
    if (!p.w || p.busy) continue;
    const want = i => i && !i.numbers && !i.reading && !i.error, sideless = joints().some(j => !j.side), it = [now(), sideless && now()?.joint].find(want)
      || sideless && joints().find(j => j.side && want(j)) || items.find(i => want(i) && i.grade != null) || sideless && joints().find(want) || items.find(want);
    if (!it) return;
    const d = crop(it); it.reading = ++waiting; p.busy = it;
    p.w.postMessage({ id: it.reading, px: d.data.buffer, w: d.width, h: d.height }, [d.data.buffer]);
  }
}
function done(p, m) {
  const it = p.busy; p.busy = null;
  if (it && it.reading === m.id) { it.reading = 0; if (m.error) it.error = m.error; else it.numbers = m.numbers; relearn(); }
  feed();
}

// ---------- learning
const joints = () => [...new Set(items.map(i => i.joint))];
const sideOf = j => j.side || j.guess || null;
function resolve() {                               // medial or lateral for joints nobody has named yet
  const known = [...joints().filter(j => j.side && j.numbers).map(j => ({ numbers: j.numbers, medial: j.side === 'medial' })), ...extraSides];
  sides = learnSide(known);
  for (const j of joints()) {
    j.guess = null; if (j.side || !sides || !j.numbers) continue;
    let v = sides.score(j.numbers); const o = j.other; if (o) { if (!o.numbers) continue; v -= sides.score(o.numbers); }   // two joints in one picture are one of each
    j.guess = v > 0 ? 'medial' : 'lateral';
  }
}
function setSide(side) {
  const j = now().joint; j.side = j.side === side && j.from === 'you' ? null : side; j.from = 'you';
  if (j.other) { j.other.side = j.side && (side === 'medial' ? 'lateral' : 'medial'); j.other.from = 'you'; }
  saved = false; relearn(); feed();
}
function setKind(kind) { const i = now(); if (i.kind !== kind) { i.kind = kind; again(i); } i.kindFrom = 'you'; saved = false; relearn(); feed(); }
const full = i => { const s = sideOf(i.joint), k = i.kind === 'tibia' ? 'tibial plateau' : i.kind === 'femur' ? 'femoral condyle' : ''; return [s, k].filter(Boolean).join(' '); };
const short = i => { const t = [sideOf(i.joint), i.kind].filter(Boolean).join(' '); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
const step = g => scale.indexOf(g);
function relearn() {
  resolve();
  const own = items.filter(i => i.grade != null && i.numbers);
  const graded = [...own.map(i => ({ numbers: i.numbers, rank: step(i.grade), it: i })), ...extra];
  model = learn(graded, scale.length - 1); if (model) model.from = graded;
  for (const i of items) if (i.grade == null) i.sug = model && model.useful && i.numbers ? { grade: scale[model.suggest(i.numbers).rank], n: model.n } : null;
  show();
}
function give(g) {
  const i = now(); if (!i) return;
  if (i.grade === g) { i.grade = null; i.final = null; } else {
    if (i.grade == null) i.final = { sug: i.sug, seen: !!i.sug && !$('first').checked, when: new Date().toISOString() };
    else i.final.when = new Date().toISOString();
    i.grade = g;
  }
  saved = false; relearn();
}

// ---------- pictures
function look(pic, w, h) {
  const k = Math.min(1, SIDE / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, c.width, c.height);
  return find(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height).map(f => ({ kind: f.kind, joint: f.joint, box: { x: Math.round(f.x / k), y: Math.round(f.y / k), w: Math.min(w, Math.round(f.w / k)), h: Math.min(h, Math.round(f.h / k)) } }));
}
function put(name, pic, w, h, { side, from, found = look(pic, w, h), each = () => ({}), ...more } = {}) {
  const p = { marks: [], undo: [], view: null, found }, code = ++made, two = found.some(f => f.joint === 1), whole = { x: 0, y: 0, w, h };
  const spans = two ? (() => { const f = n => found.filter(v => v.joint === n), m = Math.round((Math.max(...f(0).map(v => v.box.x + v.box.w)) + Math.min(...f(1).map(v => v.box.x))) / 2); return [{ x: 0, y: 0, w: m, h }, { x: m, y: 0, w: w - m, h }]; })() : [whole];
  p.joints = spans.map(box => ({ pic, box, side: two ? null : side || null, from })); if (two) { p.joints[0].other = p.joints[1]; p.joints[1].other = p.joints[0]; }
  for (const f of found.length ? found : [{ kind: null, joint: 0, box: whole }]) items.push({ code, name, pic, w, h, p, joint: p.joints[f.joint], kind: f.kind, kindFrom: f.kind ? 'picture' : '', box: f.box, grade: null, note: '', ...more, ...each(f) });
  return found.length;
}
const twins = i => items.filter(x => x.p === i.p && x.kind === i.kind && x.joint === i.joint);
const label = i => namesShown ? i.name : `Section ${String(i.code).padStart(2, '0')}`;
const label2 = i => { const t = twins(i), n = t.length > 1 ? ` ${t.indexOf(i) + 1}` : ''; return (short(i) || 'Surface') + n; };
async function open(files) {
  const bad = [], list = [...files].map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map(v => v[1]);   // shuffled, so order gives nothing away
  if (list.length && items.some(i => i.drawn)) { items = []; made = 0; at = 0; }
  const named = sidesFromNames([...new Set(items.map(i => i.name)), ...list.map(f => f.name)]).slice(-list.length); let blank = 0;
  for (const [n, f] of list.entries()) {
    try { const b = await createImageBitmap(f); if (b.width < 40 || b.height < 20) throw 0; if (!put(f.name, b, b.width, b.height, { side: named[n], from: 'file name' })) blank++; } catch { bad.push(f.name); }
  }
  const s = n => n > 1 ? 's' : '', t = [bad.length && `${bad.length} file${s(bad.length)} could not be opened. Use JPG, PNG or WebP.`, blank && `No surface was found in ${blank} picture${s(blank)}. Draw a box on ${blank > 1 ? 'each' : 'it'}.`].filter(Boolean).join(' ');
  $('startMsg').hidden = !t; $('startMsg').textContent = t; if (items.length) go(); if (t && items.length) note(t);
}
function go() { $('start').hidden = true; $('bench').hidden = $('tools').hidden = false; scrollTo(0, 0); start(); relearn(); feed(); $('items').children[at]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function tryDrawn() {
  scale = [...MOUSE]; $('scale').value = 'oarsi'; $('ownRow').hidden = true;
  SET.forEach((s, i) => {
    const c = joint(s.femur, s.tibia, s.side, s.seed), w = c.width, h = c.height, got = look(c, w, h), half = y => ({ x: 0, y, w, h: Math.round(h / 2) });
    put(`drawing-${i + 1}.png`, c, w, h, { drawn: true, side: s.given ? s.side : null, from: 'drawing', found: got.length === 2 ? got : [{ kind: 'tibia', joint: 0, box: half(Math.floor(h / 2)) }, { kind: 'femur', joint: 0, box: half(0) }],
      each: f => s.given ? { grade: String(s[f.kind]), final: { sug: null, seen: false, when: '', given: true } } : {} });
  });
  at = items.findIndex(i => i.grade == null); go();
}
let noteText = ''; const note = t => { noteText = t; show(); };

// ---------- the picture: zoom, boxes and marks
let mode = 'move', drag = null, picked = -1, space = false; const touch = new Map();
const TOP = 16;                                    // screen pixels per picture pixel at most
const fit = (b, pad = 1) => { const v = $('view'), z = Math.min(v.clientWidth / b.w, v.clientHeight / b.h) * pad; return { z, x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
const all = i => fit({ x: 0, y: 0, w: i.w, h: i.h }), seen = i => i.p.view || all(i);
function look2(i, z, x, y) {                       // keeps the picture on screen, and drops back to the fitted view when zoomed out
  const f = all(i), v = $('view'); z = Math.min(Math.max(TOP, f.z), z); if (z <= f.z * 1.001) { i.p.view = null; return paint(); }
  const hw = v.clientWidth / 2 / z, hh = v.clientHeight / 2 / z, keep = (c, half, n) => 2 * half >= n ? n / 2 : Math.min(n - half, Math.max(half, c));
  i.p.view = { z, x: keep(x, hw, i.w), y: keep(y, hh, i.h) }; paint();
}
function zoom(by, at) {                            // at: the picture point that stays under the pointer
  const i = now(); if (!i) return; const s = seen(i), z = Math.min(Math.max(TOP, all(i).z), s.z * by), a = at || [s.x, s.y];
  look2(i, z, a[0] + (s.x - a[0]) * s.z / z, a[1] + (s.y - a[1]) * s.z / z);
}
function paint() {
  const i = now(), c = $('pic'), v = $('view'); if (!i) return;
  const dpr = devicePixelRatio || 1, W = v.clientWidth, H = v.clientHeight; if (!(W > 0 && H > 0)) return;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'), s = seen(i), X = x => (x - s.x) * s.z + W / 2, Y = y => (y - s.y) * s.z + H / 2; g.scale(dpr, dpr);
  g.imageSmoothingEnabled = s.z * dpr < 4; g.imageSmoothingQuality = 'high'; g.drawImage(i.pic, X(0), Y(0), i.w * s.z, i.h * s.z);
  const drawing = drag && drag.box, b = drawing || i.box, whole = b.w >= i.w && b.h >= i.h;
  if (!whole) {
    const r = [X(b.x), Y(b.y), b.w * s.z, b.h * s.z];
    g.save(); g.beginPath(); g.rect(X(0), Y(0), i.w * s.z, i.h * s.z); g.clip(); g.fillStyle = 'rgba(20,20,19,.16)'; g.beginPath(); g.rect(0, 0, W, H); g.rect(...r); g.fill('evenodd'); g.restore();
  }
  if (!drawing) for (const o of items) if (o.p === i.p && o !== i && !(o.box.w >= i.w && o.box.h >= i.h)) frame(g, o, false, X, Y, s.z);
  if (!whole) frame(g, drawing ? { box: b } : i, true, X, Y, s.z);
  g.save(); g.translate(W / 2 - s.x * s.z, H / 2 - s.y * s.z); g.scale(s.z, s.z);
  i.p.marks.forEach((m, n) => drawMark(g, m, n === picked)); if (drag && drag.mark) drawMark(g, drag.mark); g.restore();
  $('zoomed').textContent = `${Math.round(100 * s.z / all(i).z)}%`; $('fit').disabled = !i.p.view; $('minus').disabled = !i.p.view;
}
function frame(g, o, on, X, Y, z) {
  const b = o.box, x = X(b.x), y = Y(b.y), w = b.w * z, h = b.h * z; g.lineWidth = on ? 4 : 3; g.strokeStyle = 'rgba(20,20,19,.55)'; g.strokeRect(x, y, w, h); g.lineWidth = on ? 2 : 1.25; g.strokeStyle = '#fff'; g.strokeRect(x, y, w, h);
  if (!o.p || !short(o)) return;
  g.font = `600 13px 'Host Grotesk', system-ui, sans-serif`; const t = label2(o), tw = g.measureText(t).width + 16, V = $('view'), low = o.kind === 'tibia';   // names sit on the bone side, off the cartilage
  const tx = Math.min(Math.max(x, 4), V.clientWidth - tw - 4), ty = Math.min(Math.max(low ? y + h - 24 : y, 4), V.clientHeight - 28);
  if (tx > x + w || tx + tw < x || ty > y + h || ty + 24 < y) return;
  g.fillStyle = on ? '#141413' : 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(tx, ty, tw, 24, 6); g.fill(); g.fillStyle = on ? '#F7F6F2' : '#141413'; g.textBaseline = 'middle'; g.fillText(t, tx + 8, ty + 12.5);
}
const spot = (e, free) => { const r = $('pic').getBoundingClientRect(), i = now(), s = seen(i), x = (e.clientX - r.left - r.width / 2) / s.z + s.x, y = (e.clientY - r.top - r.height / 2) / s.z + s.y; return free ? [x, y] : [Math.min(i.w, Math.max(0, x)), Math.min(i.h, Math.max(0, y))]; };
function tool(m) { mode = m; for (const b of $('tools2').children) b.setAttribute('aria-pressed', b.dataset.v === m); $('pic').dataset.mode = m; }
const keep = i => { i.p.undo.push(JSON.stringify(i.p.marks)); if (i.p.undo.length > 50) i.p.undo.shift(); saved = false; };
function undo() { const i = now(); if (!i || !i.p.undo.length) return; i.p.marks = JSON.parse(i.p.undo.pop()); picked = -1; show(); }
function erase() { const i = now(); if (picked < 0) return; keep(i); i.p.marks.splice(picked, 1); picked = -1; show(); }

// typing a text mark straight on the picture
let typing = null;
function type(at, n = -1) {
  const i = now(), box = $('typing'), m = i.p.marks[n], s = seen(i), v = $('view'); typing = { i, n, at: m ? m.points[0] : at, size: m ? m.size : 17 / s.z };
  box.hidden = false; box.value = m ? m.text : ''; box.style.left = `${Math.min(v.clientWidth - 190, Math.max(4, (typing.at[0] - s.x) * s.z + v.clientWidth / 2 - 8))}px`; box.style.top = `${Math.min(v.clientHeight - 44, Math.max(4, (typing.at[1] - s.y) * s.z + v.clientHeight / 2 - 10))}px`; box.focus();
}
function typed(drop) {
  const t = typing; if (!t) return; typing = null; const text = $('typing').value.trim(); $('typing').hidden = true; if (drop) return;
  const old = t.i.p.marks[t.n]; if (old ? old.text === text : !text) return; keep(t.i);
  if (old && !text) t.i.p.marks.splice(t.n, 1); else if (old) old.text = text; else t.i.p.marks.push({ kind: 'text', text, size: t.size, width: t.size / 7, points: [t.at] });
  picked = -1; tool('move'); show();
}
$('typing').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') typed(); if (e.key === 'Escape') typed(true); };
$('typing').onblur = () => typed();

$('pic').onpointerdown = e => {
  const i = now(); if (!i || typing) return; $('pic').setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]);
  if (touch.size === 2) { const [a, b] = [...touch.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return paint(); }
  if (e.button > 1 || touch.size > 2) return;
  const p = spot(e), pan = space || e.button === 1, s = seen(i), hit = pan ? -1 : hitMark($('pic').getContext('2d'), i.p.marks, p, 7 / s.z); drag = { from: p, sx: e.clientX, sy: e.clientY, view: s, moved: false };
  if (pan || mode === 'move') { picked = hit; if (hit >= 0) drag.grab = JSON.parse(JSON.stringify(i.p.marks[hit])); else drag.pan = true; show(); }
  else if (mode === 'text') drag.text = true; else if (mode !== 'box') drag.mark = { kind: mode, width: 2.5 / s.z, points: mode === 'outline' ? [p] : [p, p] };
};
$('pic').onpointermove = e => {
  const i = now(); if (!drag || !i) return; if (touch.has(e.pointerId)) touch.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.pinch) {
    if (touch.size < 2) return; const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = seen(i);
    if (i.p.view) look2(i, s.z, s.x - (m[0] - drag.mid[0]) / s.z, s.y - (m[1] - drag.mid[1]) / s.z); zoom(d / drag.pinch, spot({ clientX: m[0], clientY: m[1] }, true)); drag.pinch = d; drag.mid = m; return;
  }
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; if (!drag.moved && Math.hypot(dx, dy) < 5) return; const z = drag.view.z, p = spot(e);
  if (drag.pan) { drag.moved = true; if (i.p.view) look2(i, z, drag.view.x - dx / z, drag.view.y - dy / z); return; }
  if (drag.grab) { if (!drag.moved) keep(i); i.p.marks[picked].points = drag.grab.points.map(q => [q[0] + dx / z, q[1] + dy / z]); }
  else if (drag.mark) { if (mode === 'outline') { const l = drag.mark.points.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) * z > 3) drag.mark.points.push(p); } else drag.mark.points = [drag.from, p]; }
  else if (mode === 'box') { const [a, b] = drag.from; drag.box = { x: Math.round(Math.min(a, p[0])), y: Math.round(Math.min(b, p[1])), w: Math.round(Math.abs(p[0] - a)), h: Math.round(Math.abs(p[1] - b)) }; }
  drag.moved = true; paint();
};
$('pic').onpointerup = e => {
  touch.delete(e.pointerId); const i = now(), d = drag; if (d && d.pinch && touch.size) return; drag = null; if (!d || !i) return;
  if (d.text) return type(d.from);
  if (d.pan && !d.moved) { const [x, y] = d.from, n = items.findIndex(o => o.p === i.p && o !== i && x > o.box.x && x < o.box.x + o.box.w && y > o.box.y && y < o.box.y + o.box.h), b = i.box, here = x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; if (n >= 0 && (!here || b.w === i.w)) return move(n); }
  if (d.mark && d.moved) { keep(i); i.p.marks.push(d.mark); picked = i.p.marks.length - 1; tool('move'); return show(); }
  if (d.box && d.box.w >= 40 && d.box.h >= 20) { tool('move'); return box(d.box); }
  d.grab && d.moved ? show() : paint();
};
$('pic').onpointercancel = e => { touch.delete(e.pointerId); drag = null; paint(); };
$('pic').ondblclick = e => { const i = now(), n = hitMark($('pic').getContext('2d'), i.p.marks, spot(e), 7 / seen(i).z); if (n >= 0) { if (i.p.marks[n].kind === 'text') type(null, n); } else if (mode === 'move') zoom(2, spot(e)); };
$('view').addEventListener('wheel', e => {
  const i = now(); if (!i || typing) return; const k = e.deltaMode ? 16 : 1, s = seen(i), notch = !e.ctrlKey && !e.deltaX && Math.abs(e.deltaY * k) >= 80 && Number.isInteger(e.deltaY);   // a mouse wheel zooms, two fingers move
  if (e.ctrlKey || e.metaKey || notch) { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * k)) * (notch ? .004 : .012)), spot(e, true)); }
  else if (i.p.view) { e.preventDefault(); look2(i, s.z, s.x + e.deltaX * k / s.z, s.y + e.deltaY * k / s.z); }
}, { passive: false });
addEventListener('keydown', e => { if (e.key === ' ' && !$('bench').hidden && !/INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A/.test(e.target.tagName)) { e.preventDefault(); space = true; $('pic').dataset.mode = 'move'; } });
addEventListener('keyup', e => { if (e.key === ' ') { space = false; $('pic').dataset.mode = mode; } });
for (const b of $('tools2').children) b.onclick = () => { picked = -1; tool(b.dataset.v); show(); };
$('plus').onclick = () => zoom(1.4); $('minus').onclick = () => zoom(1 / 1.4); $('fit').onclick = () => { now().p.view = null; paint(); };
$('near').onclick = () => { const i = now(), f = fit(i.box, .94); look2(i, f.z, f.x, f.y); };
$('erase').onclick = erase; $('undo').onclick = undo;
$('savePic').onclick = () => {
  const i = now(), c = el('canvas'), k = Math.min(1, 8000 / Math.max(i.w, i.h)); c.width = i.w * k; c.height = i.h * k; const g = c.getContext('2d'); g.scale(k, k); g.drawImage(i.pic, 0, 0); i.p.marks.forEach(m => drawMark(g, m));
  c.toBlob(b => save(`section-${String(i.code).padStart(2, '0')}-marked.png`, b), 'image/png');
};
const again = i => { i.numbers = null; i.reading = 0; i.error = null; i.thumb = null; };
function box(b) {
  const i = now(), over = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
  i.box = b; again(i);
  if (i.kindFrom !== 'you') { const f = i.p.found.map(f => [over(f.box, b) / Math.min(b.w * b.h, f.box.w * f.box.h), f]).sort((x, y) => y[0] - x[0])[0]; if (f && f[0] > .4) { i.kind = f[1].kind; i.kindFrom = 'picture'; i.joint = i.p.joints[f[1].joint]; } }
  if (i.p.joints[1]) i.joint = i.p.joints[b.x + b.w / 2 < i.p.joints[1].box.x ? 0 : 1];
  relearn(); feed();
}

// ---------- the screen
function mini(i, w, h) { const c = el('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i.pic, i.box.x, i.box.y, i.box.w, i.box.h, 0, 0, w, h); return c; }
const hide = i => $('first').checked && i.grade == null;
function show() {
  if ($('bench').hidden) return;
  const i = now(), list = $('items'), keep = list.scrollTop, gradedN = items.filter(x => x.grade != null).length;
  $('count').textContent = `${gradedN} of ${items.length} graded`; $('names').textContent = namesShown ? 'Hide names' : 'Show names'; $('names').setAttribute('aria-pressed', namesShown);
  list.replaceChildren(...items.map((x, n) => {
    const b = el('button'); b.setAttribute('aria-current', n === at); x.thumb ||= mini(x, 104, 60);
    const s = x.grade != null ? el('em', '', x.grade) : el('em', 'maybe', x.sug && !hide(x) ? x.sug.grade : '');
    const n2 = el('span', '', label(x)); n2.append(el('small', sideOf(x.joint) && !x.joint.side ? 'maybe' : '', label2(x))); b.append(x.thumb, n2, s); b.setAttribute('aria-label', `${label(x)}, ${label2(x)}${x.grade != null ? `, graded ${x.grade}` : x.sug && !hide(x) ? `, suggested ${x.sug.grade}` : ', not graded'}`);
    b.onclick = () => move(n); const li = el('li'); li.append(b); return li;
  })); list.scrollTop = keep;
  if (!i) { $('title').textContent = ''; return; }
  $('title').textContent = `${label(i)}, ${label2(i)}`; $('drawnTag').hidden = !i.drawn; $('prev').disabled = at === 0; $('next').disabled = at === items.length - 1;
  const j = i.joint, s = sideOf(j);
  for (const b of $('region').children) { const v = b.dataset.v, own = v === 'medial' || v === 'lateral' ? s === v && [true, !!j.side] : i.kind === v && [true, i.kindFrom === 'you']; b.setAttribute('aria-pressed', !!own); b.classList.toggle('maybe', !!own && !own[1]); }
  $('from').textContent = j.guess ? 'Side suggested' : j.side && j.from === 'file name' ? 'Side from file name' : !s ? 'Side not set' : ''; $('from').hidden = !$('from').textContent;
  $('savePic').hidden = !i.p.marks.length; $('erase').hidden = picked < 0; $('undo').disabled = !i.p.undo.length;
  $('grades').replaceChildren(...scale.map(g => { const b = el('button', '', g); b.setAttribute('aria-pressed', i.grade === g); b.title = scale[0] === '0' && scale.length === 8 ? OARSI[g] : ''; b.onclick = () => give(g); return b; }));
  $('word').textContent = i.grade != null && $('scale').value === 'oarsi' ? OARSI[i.grade] : '';
  if (document.activeElement !== $('note')) $('note').value = i.note;
  suggestion(i); agreement(); paint();
  $('scale').disabled = $('own').disabled = gradedN > 0 || extra.length > 0;
  $('scaleMsg').hidden = !noteText; $('scaleMsg').textContent = noteText;
}
function suggestion(i) {
  const s = $('sug'), graded = items.filter(x => x.grade != null).length + extra.length, kinds = new Set([...items.filter(x => x.grade != null).map(x => step(x.grade)), ...extra.map(x => x.rank)]).size;
  s.className = 'sug'; s.replaceChildren();
  const say = (t, m) => { s.append(el('b', '', t)); if (m != null) { const d = el('div', 'meter'), f = el('i'); f.style.width = Math.round(100 * m) + '%'; d.append(f); s.append(d); } };
  if (noteText) say(noteText);
  if (broken) return say(broken);
  if (i.grade != null) {
    const q = i.final && i.final.sug;
    if (!q) return say(i.final && i.final.given ? 'Graded by the drawing' : 'You graded this before there was a suggestion');
    s.className = 'sug on'; s.append(el('b', '', q.grade === i.grade ? 'You agreed with the suggestion' : `It suggested`)); s.append(el('div', 'big', q.grade)); return;
  }
  if (i.error) return say('This surface could not be read. Try a different box.');
  if (graded < FIRST) return say(`Suggestions start after ${FIRST - graded} more ${FIRST - graded === 1 ? 'grade' : 'grades'}`, graded / FIRST);
  if (kinds < KINDS) return say(`Suggestions start once you have used ${KINDS} different grades`);
  if (loading != null && !i.numbers) return say(`Loading the picture reader, ${loading}%`, loading / 100);
  if (!i.numbers || !model) { const n = items.filter(x => x.numbers).length; return say(`Reading surfaces, ${n} of ${items.length}`, n / items.length); }
  if (!model.useful) return say('No suggestion yet. It does no better than guessing your middle grade. More grades may help.');
  if (hide(i)) return say('Suggestion ready. It shows once you grade.');
  s.className = 'sug on'; s.append(el('b', '', 'Suggested grade'), el('div', 'big', i.sug.grade));
  const like = model.near(i.numbers).map(n => model.from[n]).filter(g => g.it).slice(0, 2);
  if (like.length) { s.append(el('b', '', 'Looks most like')); const d = el('div', 'near'); for (const g of like) { const f = el('figure'); f.append(mini(g.it, 240, 120), el('figcaption', '', `${label(g.it)}, ${label2(g.it).toLowerCase()}, you gave ${g.it.grade}`)); d.append(f); } s.append(d); }
  const b = el('button', 'btn', `Accept ${i.sug.grade}`); b.onclick = () => give(i.sug.grade); s.append(b);
}
function agreement() {
  const c = $('check'); if (!model) return c.replaceChildren(el('p', '', items.filter(i => i.grade != null).length + extra.length >= FIRST && !broken ? 'Waiting for surfaces to be read' : 'Not enough grades yet'));
  const k = model.check, d = el('dl');
  for (const [a, b] of [['Same grade', k.same], ['Same or one step off', k.close], ['One step off by guessing the middle', k.guessClose]]) d.append(el('dt', '', a), el('dd', '', `${b} of ${k.n}`));
  c.replaceChildren(d);
}
function move(n) { if (n < 0 || n >= items.length) return; typed(); at = n; picked = -1; tool(!now().kind && now().box.w === now().w ? 'box' : mode === 'box' ? 'move' : mode); noteText = ''; if (document.activeElement === $('note')) $('note').blur(); show(); feed(); $('items').children[at]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

// ---------- saving
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && isNaN(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function table() {
  const head = ['section', 'file', 'surface', 'surface_from', 'side_from', 'box_x', 'box_y', 'box_w', 'box_h', 'scale', 'suggested_grade', 'learned_from_grades', 'suggestion_seen_before_grading', 'final_grade', 'changed', 'note', 'marks', 'graded_at', 'cognate_lite'];
  const rows = items.filter(i => !(i.final && i.final.given)).map(i => {
    const q = i.final ? i.final.sug : i.sug, b = i.box;
    return [i.code, i.name, full(i), i.kindFrom, i.joint.side ? i.joint.from : i.joint.guess ? 'suggested' : '', b.x, b.y, b.w, b.h, $('scale').value === 'oarsi' ? 'OARSI mouse' : scale.join(' '), q ? q.grade : '', q ? q.n : '', i.final && q ? (i.final.seen ? 'yes' : 'no') : '', i.grade ?? '', i.grade != null && q ? (q.grade === i.grade ? 'no' : 'yes') : '', i.note, i.p.marks.map(describe).join('; '), i.final ? i.final.when : '', VERSION];
  });
  return [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
async function save(name, text, type) {
  if (window.liteSave) return window.liteSave(name, text);
  const a = el('a'); a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const READER = 'resnet18.a1_in1k blocks 2-3 448x224, joint space on top';
const pack = f => { const b = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); };
const unpack = s => new Float32Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
$('export').onclick = async () => { await save('cognate-lite-grades.csv', '\ufeff' + table(), 'text/csv'); saved = true; };
$('saveLearn').onclick = () => {
  const own = items.filter(i => i.grade != null && i.numbers && !i.drawn).map(i => ({ grade: i.grade, numbers: pack(i.numbers) })), old = extra.map(e => ({ grade: scale[e.rank], numbers: pack(e.numbers) }));
  if (!own.length && !old.length) return note('There is nothing to save yet.');
  save('cognate-lite-learned.json', JSON.stringify({ kind: 'cognate-lite-learned', reader: READER, scale, own: $('scale').value === 'own', surfaces: [...old, ...own], joints: [...extraSides, ...joints().filter(j => j.side && j.numbers && !items.some(i => i.joint === j && i.drawn)).map(j => ({ numbers: j.numbers, medial: j.side === 'medial' }))].map(k => ({ side: k.medial ? 'medial' : 'lateral', numbers: pack(k.numbers) })) }), 'application/json');
};
$('loadLearn').onclick = () => $('learnFile').click();
$('learnFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()), ok = Array.isArray(d.scale) && d.scale.length > 1 && d.scale.every(g => typeof g === 'string' && g !== '' && !isNaN(g)) && new Set(d.scale).size === d.scale.length;
    if (d.kind !== 'cognate-lite-learned' || d.reader !== READER || !ok) throw 0;
    const more = d.surfaces.map(s => ({ numbers: unpack(s.numbers), rank: d.scale.indexOf(s.grade) }));
    const moreSides = (d.joints || []).map(s => ({ numbers: unpack(s.numbers), medial: s.side === 'medial' })); if (moreSides.some(m => m.numbers.length !== 384 || !m.numbers.every(Number.isFinite))) throw 0;
    if (!more.length || more.some(m => m.rank < 0 || m.numbers.length !== 384 || !m.numbers.every(Number.isFinite))) throw 0;
    if (d.scale.join() !== scale.join()) {
      if (items.some(i => i.grade != null) || extra.length) return note('That file uses a different scale from the grades here.');
      scale = d.scale; $('scale').value = d.own ? 'own' : 'oarsi'; $('ownRow').hidden = !d.own; $('own').value = scale.join(', ');
    }
    extra = more; extraSides = moreSides; noteText = `Loaded ${more.length} earlier grades`; relearn(); feed();
  } catch { note('That is not a file saved from Cognate Lite.'); }
};
$('scale').onchange = $('own').onchange = () => {
  const own = $('scale').value === 'own'; $('ownRow').hidden = !own; noteText = '';
  if (!own) scale = [...MOUSE]; else {
    const g = $('own').value.split(',').map(s => s.trim()).filter(Boolean);
    if (g.length < 3 || g.length > 24 || g.some(v => isNaN(v)) || g.some((v, i) => i && +v <= +g[i - 1])) return note('Type 3 to 24 numbers, lowest first, with commas between them.');
    scale = g.map(v => String(+v));
  }
  relearn();
};

// ---------- buttons and keys
$('open').onclick = $('add').onclick = () => $('files').click();
$('files').onchange = e => { const f = [...e.target.files]; e.target.value = ''; open(f); };
$('try').onclick = tryDrawn;
$('names').onclick = () => { namesShown = !namesShown; show(); };
$('prev').onclick = () => move(at - 1); $('next').onclick = () => move(at + 1);
$('another').onclick = () => {
  const i = now(); if (!i) return;
  items.splice(at + 1, 0, { ...i, kind: null, kindFrom: '', box: { x: 0, y: 0, w: i.w, h: i.h }, grade: null, final: null, note: '', numbers: null, reading: 0, sug: null, thumb: null, error: null });
  move(at + 1);
};
for (const b of $('region').children) b.onclick = () => /al$/.test(b.dataset.v) ? setSide(b.dataset.v) : setKind(b.dataset.v);
$('remove').onclick = () => { if (!now()) return; items.splice(at, 1); at = Math.max(0, Math.min(at, items.length - 1)); picked = -1; if (!items.length) { $('bench').hidden = $('tools').hidden = true; $('start').hidden = false; made = 0; saved = true; model = sides = null; } else relearn(); };
$('note').oninput = e => { const i = now(); if (i) { i.note = e.target.value; saved = false; } };
$('first').onchange = show;
addEventListener('keydown', e => {
  if ($('bench').hidden || typing || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(at + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(at - 1); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && picked >= 0) { e.preventDefault(); erase(); }
  else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4);
  else if (e.key === 'Escape') { picked = -1; tool('move'); show(); }
  else if (e.key === '.' && scale.includes('0.5')) give('0.5');
  else if (/^\d$/.test(e.key) && scale.includes(e.key)) give(e.key);
});
addEventListener('beforeunload', e => { if (!saved && items.some(i => !i.drawn && (i.grade != null || i.p.marks.length))) e.preventDefault(); });
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { if (t !== 'dragleave' && !e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); document.body.classList.toggle('drop', t === 'dragover'); if (t === 'drop') open(e.dataTransfer.files); });
new ResizeObserver(() => { if (!$('bench').hidden) paint(); }).observe($('view'));
$('strip').append(...[[0, 1], [2, 6], [5, 4]].map(a => draw(...a)));
$('open').disabled = $('try').disabled = false;   // off until everything here has loaded, so an early press is not lost
