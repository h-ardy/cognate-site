// Cognate Lite. Everything happens in this tab: pictures are never sent anywhere.
import { learn, learnSide, sidesFromNames, FIRST, KINDS } from './learn.js';
import { find, SIDE } from './knee.js';
import { drawMark, hitMark, describe } from './marks.js';
import { draw, joint, SET } from './drawn.js';
import { measure, WIDE } from './measure.js';
import { reason, firstGuess } from './reasons.js';
import * as folder from './files.js';
import * as shelf from './keep.js';
import { Zip, xlsx } from './pack.js';
import { OARSI, OLD, READY, partsOf, PLACES, KIND, list, clean, plain, layout, fits, mine, taken, store, drop, fresh, adopt } from './scales.js';

{ const f = document.getElementById('fonts'); if (f) f.media = 'all'; } // fonts load after the page, so a slow font server can't hold it up

const VERSION = '0.6.0', $ = id => document.getElementById(id);
let cur = OARSI, part = partsOf(cur)[0], scale = list(part), models = {}, before = null, items = [], extra = [], extraSides = [], at = 0, model = null, sides = null, made = 0, blind = true, namesShown = false, saved = true;
const now = () => items[at], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// One surface or picture. grade, final, sug and reason belong to the score being given now; s holds them for every score on the sheet.
function item(o) {
  const i = {}, s = {}; Object.defineProperty(i, 's', { value: s });
  for (const k of ['grade', 'final', 'sug', 'reason']) Object.defineProperty(i, k, { get: () => s[part.key]?.[k] ?? null, set: v => { (s[part.key] ||= {})[k] = v; } });
  return Object.assign(i, o);
}
const got = (i, p) => i.s[p.key]?.grade ?? null, any = i => partsOf(cur).some(p => got(i, p) != null), whole = i => partsOf(cur).every(p => got(i, p) != null);
const wipe = i => { for (const k in i.s) delete i.s[k]; };
const total = i => { const p = partsOf(cur).filter(p => p.sum); return p.length && p.every(p => got(i, p) != null) ? p.reduce((a, p) => a + Number(got(i, p)), 0) : null; };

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
function crop(pic, it, most) {
  const b = it.box, c = document.createElement('canvas'), k = Math.min(1, (most || (it.joint ? 2400 : SIDE)) / Math.max(b.w, b.h));   // very large boxes are shrunk first, whole joints more
  c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k));
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  if (it.kind === 'femur') g.setTransform(1, 0, 0, -1, 0, c.height);   // every surface is read with its joint space on top
  g.drawImage(pic, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height);
}
function feed() {
  for (const p of pool) {
    if (!p.w || p.busy) continue;
    const want = i => i && !i.numbers && !i.p.lost && !i.reading && !i.error && readable(i), sideless = joints().some(j => !j.side), it = [now(), sideless && now()?.joint].find(want)
      || sideless && joints().find(j => j.side && want(j)) || items.find(i => want(i) && i.grade != null) || sideless && joints().find(want) || items.find(want);
    if (!it) return;
    const id = it.reading = ++waiting, off = () => { p.busy = null; if (it.reading === id) it.reading = 0; soon(); }; p.busy = it;
    withPic(it.p, pic => {
      if (it.reading !== id) return off(); if (it.joint) gauge(pic, it);
      const d = crop(pic, it); p.w.postMessage({ id, px: d.data.buffer, w: d.width, h: d.height }, [d.data.buffer]);
    }, it === now()).catch(off);
  }
}
function done(p, m) {
  const it = p.busy; p.busy = null;
  if (it && it.reading === m.id) { it.reading = 0; if (m.error) it.error = m.error; else { it.numbers = m.numbers; later(); } soon(); }
  feed();
}

const facts = i => i.m || null;                    // stain loss and wear in the box, measured once, while the picture is open
function gauge(pic, i) { if (i.m === undefined && i.box && i.kind != null && cur.where === 'knee') { const d = crop(pic, i, WIDE); i.m = measure(d.data, d.width, d.height); } }

// ---------- pictures are opened when they are needed, and only a few stay open
const held = new Map(), decoding = new Set(), ROOM = 96e6; let line = [], due = 0;   // ROOM: picture pixels kept open at once, 4 bytes each
function withPic(p, act, first) {                  // act gets the open picture, and has to be done with it before it returns
  const b = p.fixed || held.get(p); if (b) { if (!p.fixed) { held.delete(p); held.set(p, b); } return Promise.resolve(act(b)); }
  if (!p.file) return Promise.reject(Error('no file'));
  return new Promise((ok, no) => { line[first ? 'unshift' : 'push']({ p, act, ok, no }); pump(); });
}
async function pump() {
  const job = decoding.size < 2 && line.find(j => !decoding.has(j.p)); if (!job) return; const { p } = job; decoding.add(p); pump();
  let b = null; try { b = await createImageBitmap(p.file); } catch { /* told apart below */ } if (b && (b.width < 40 || b.height < 20)) { b.close(); b = null; }
  decoding.delete(p); const mine = line.filter(j => j.p === p); line = line.filter(j => j.p !== p);
  if (b) { held.set(p, b); p.w = b.width; p.h = b.height; thumbs(p, b); } else if (p.placed) p.lost = 'missing';
  for (const j of mine) try { if (b) j.ok(j.act(b)); else j.no(Error('not opened')); } catch (e) { j.no(e); }
  let n = 0; for (const q of held.values()) n += q.width * q.height;
  for (const [q, v] of held) { if (n <= ROOM || held.size < 3) break; if (q === p || q === now()?.p) continue; n -= v.width * v.height; held.delete(q); v.close(); }
  pump();
}
const shrink = (pic, i, c) => { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, i.box.x, i.box.y, i.box.w, i.box.h, 0, 0, c.width, c.height); };
const small = (w, h) => { const c = el('canvas'); c.width = w; c.height = h; return c; };
function thumbs(p, pic) { for (const i of items) if (i.p === p && !i.thumbed) { shrink(pic, i, i.thumb ||= small(104, 60)); i.thumbed = true; } }
const big = i => { if (!i.big) { i.big = small(240, 120); withPic(i.p, b => shrink(b, i, i.big)).catch(() => {}); } return i.big; };
const soon = () => { due ||= setTimeout(() => { due = 0; relearn(); feed(); }, 60); };

// ---------- learning
const joints = () => cur.where === 'knee' ? [...new Set(items.map(i => i.joint))] : [];
const uncut = i => i.box && i.w && i.box.w >= i.w && i.box.h >= i.h;
const readable = i => cur.where !== 'regions' || !uncut(i);   // a named region is read once it has a box
const noun = () => ({ knee: 'surface', whole: 'picture', regions: 'region' })[cur.where];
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
  stir(); relearn(); feed();
}
function setKind(kind) { const i = now(); if (i.kind !== kind) { i.kind = kind; again(i); } i.kindFrom = 'you'; i.touched = true; stir(); relearn(); feed(); }
function setRegion(name) { const i = now(); i.region = name; i.touched = true; stir(); relearn(); }
const full = i => { if (cur.where !== 'knee') return i.region || PLACES.whole; const s = sideOf(i.joint), k = i.kind === 'tibia' ? 'tibial plateau' : i.kind === 'femur' ? 'femoral condyle' : ''; return [s, k].filter(Boolean).join(' '); };
const short = i => { if (i.region) return i.region; const t = [sideOf(i.joint), i.kind].filter(Boolean).join(' '); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
const step = g => scale.indexOf(g);
function relearn() {
  resolve();
  for (const p of partsOf(cur)) {
    const values = list(p), graded = [...items.filter(i => got(i, p) != null && i.numbers).map(i => ({ numbers: i.numbers, rank: values.indexOf(got(i, p)), it: i })), ...extra.filter(e => e.ranks[p.key] != null).map(e => ({ numbers: e.numbers, rank: e.ranks[p.key] }))];
    const was = models[p.key], same = was && was.from.length === graded.length && was.from.every((g, n) => g.numbers === graded[n].numbers && g.rank === graded[n].rank);
    if (!same) { const m = cur.ordered ? learn(graded, values.length - 1) : null; models[p.key] = { from: graded, m }; if (m) m.from = graded; }
    const m = models[p.key].m;
    for (const i of items) if (got(i, p) == null) {
      const o = i.s[p.key] ||= {};
      if (!m || !m.useful || !i.numbers) {         // OARSI alone starts with fixed rules (n is 0) until the scorer's own grades teach it something better
        const g = cur === OARSI ? firstGuess(facts(i)) : null; if (g == null) o.sug = null; else if (!o.sug || o.sug.n || o.sug.on !== i.m) o.sug = { grade: g, n: 0, on: i.m, why: reason(p.key, g, i.m) }; continue;
      }
      if (o.sug && o.sug.by === m && o.sug.on === i.numbers) continue;
      const grade = values[m.suggest(i.numbers).rank]; o.sug = { grade, n: m.n, by: m, on: i.numbers, why: reason(p.key, grade, facts(i)) };
    }
  }
  model = models[part.key].m;
  show();
}
function give(g) {
  const i = now(); if (!i) return; if (i.reason && i.grade != null && picks(i).includes(i.reason)) i.reason = null;   // a picked reason went with the old grade
  if (i.grade === g) { i.grade = null; i.final = null; } else {
    if (i.grade == null) i.final = { sug: i.sug, seen: !!i.sug && !$('first').checked, when: new Date().toISOString(), blind: !namesShown };
    else { i.final.when = new Date().toISOString(); if (namesShown) i.final.blind = false; }
    i.grade = g;
  }
  stir(); relearn();
}
function picks(i) {                                // reasons to choose from: what was measured, if it supports the grade, then the sheet's own words
  if (i.grade == null) return []; const w = reason(part.key, i.grade, facts(i)), g = part.grades[step(i.grade)];
  return [w && w.supports && w.text, g.label].filter(Boolean);
}
function accept() { const i = now(), w = i.sug.why; give(i.sug.grade); if (w && w.supports && !i.reason) { i.reason = w.text; show(); } }
function setPart(p) { if (document.activeElement === $('reason')) $('reason').blur(); part = p; scale = list(p); model = models[p.key]?.m || null; }

// ---------- pictures
function look(pic, w, h) {
  const k = Math.min(1, SIDE / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, c.width, c.height);
  return find(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height).map(f => ({ kind: f.kind, joint: f.joint, box: { x: Math.round(f.x / k), y: Math.round(f.y / k), w: Math.min(w, Math.round(f.w / k)), h: Math.min(h, Math.round(f.h / k)) } }));
}
function put(p, { each = () => ({}), ...more } = {}) {
  const { w, h } = p, found = cur.where === 'knee' && p.found || [], two = found.some(f => f.joint === 1), whole = { x: 0, y: 0, w, h }, first = items.length;
  const spans = two ? (() => { const f = n => found.filter(v => v.joint === n), m = Math.round((Math.max(...f(0).map(v => v.box.x + v.box.w)) + Math.min(...f(1).map(v => v.box.x))) / 2); return [{ x: 0, y: 0, w: m, h }, { x: m, y: 0, w: w - m, h }]; })() : [whole];
  p.code ||= ++made; p.placed = true; p.joints = spans.map(box => ({ p, box, side: two ? null : p.side || null, from: p.from })); pair(p);
  for (const f of found.length ? found : (cur.regions.length ? cur.regions : [null]).map(region => ({ kind: null, joint: 0, box: { ...whole }, region }))) items.push(item({ code: p.code, name: p.name, w, h, p, region: f.region || null, joint: p.joints[f.joint], kind: f.kind, kindFrom: f.kind ? 'picture' : '', box: { ...f.box }, grade: null, note: '', ...more, ...each(f) }));
  if (p.code === back) { at = first; back = null; picked = -1; tool(boxless(now()) ? 'box' : 'move'); }
  return cur.where !== 'knee' || found.length;
}
const pair = p => { if (p.joints[1]) { p.joints[0].other = p.joints[1]; p.joints[1].other = p.joints[0]; } };
const picture = (path, file, more) => ({ path, name: path.split('/').pop(), file, marks: [], undo: [], view: null, found: null, run, ...more });
const twins = i => items.filter(x => x.p === i.p && x.kind === i.kind && x.region === i.region && x.joint === i.joint);
const label = i => namesShown ? [i.p.name, i.p.path.split('/').slice(1, -1).join('/')].filter(Boolean).join(' in ') : `Section ${String(i.code).padStart(2, '0')}`;
const label2 = i => { const t = twins(i), n = t.length > 1 ? ` ${t.indexOf(i) + 1}` : ''; return cur.where === 'whole' ? '' : (short(i) || 'Surface') + n; };
const both = (i, low) => [label(i), low && cur.where === 'knee' ? label2(i).toLowerCase() : label2(i)].filter(Boolean).join(', ');

// ---------- opening: files are listed, matched with saved progress, then looked at one by one while grading goes on
let pics = [], todo = [], run = 1, scanning = false, back = null, set1 = null, bad = [], other = 0, turn = Promise.resolve(), moved1 = false;
const say1 = (t, wait) => { $('startMsg').textContent = t; $('startMsg').hidden = !t; $('startMsg').classList.toggle('warn', !wait); }, s1 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const open = (found, rec, handles) => turn = turn.then(() => take(found, rec, handles)).catch(e => { console.error(e); say1('Something went wrong while opening those files.'); });
async function take(found, rec, handles = []) {
  let { good, bad: no, other: more } = folder.sort(found); const loose = !found.some(f => f.path.includes('/'));
  if (good.length && items.some(i => i.drawn)) { const b = before; home(); if (b) { if (b.id !== cur.id) { extra = []; extraSides = []; } set(b); } }
  const here = !!set1; if (!here && good.length) say1(`Checking ${s1(good.length, 'file')}`, true);
  for (let n = 0; n < good.length; n += 8) await Promise.all(good.slice(n, n + 8).map(async f => { try { f.print = await folder.print(f.file); } catch { no.push({ path: f.path, why: 'Could not be read' }); } }));
  good = good.filter(f => f.print); say1('');
  if (!good.length) {
    if (here) { bad.push(...no); other += more; later(); show(); }
    const t = no.length ? `${s1(no.length, 'file')} could not be opened. Use JPG, PNG or WebP.` : 'No pictures were found there.'; if (here) note(t); else { say1(t); bad = no; other = more; $('startBad').hidden = !no.length; } return;
  }
  const key = f => `${folder.rel(f.path)}|${f.print}`, keys = new Set(good.map(key)), ps = p => p.print && keys.has(key(p)); let told = '';
  if (!here) {
    const hits = r => r.pics.filter(ps).length; if (rec && !hits(rec)) return say1(`None of those pictures are in ${rec.name}.`);
    rec ||= (await shelf.all()).map(r => [hits(r), r]).filter(([n, r]) => n && n >= r.pics.length / 2).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (rec && !await shelf.hold(rec.id)) return say1(`${rec.name} is open in another tab.`);
    if (rec) told = restore(rec, good, key);
    else { set1 = { id: fresh(), name: loose ? s1(good.length, 'picture') : good[0].path.split('/')[0], loose, handles: [] }; bad = []; other = 0; shelf.hold(set1.id); }
  }
  for (const h of handles) if (!(await Promise.all(set1.handles.map(x => x.isSameEntry(h).catch(() => false)))).some(Boolean)) set1.handles.push(h);
  const known = new Set(bad.map(b => b.path)); bad.push(...no.filter(b => !known.has(b.path))); other = rec ? more : other + more;
  const have = new Map([...pics, ...todo, ...bad.filter(b => b.print).map(b => ({ ...b, placed: false }))].map(p => [key(p), p])), used = p => !p.placed || !loose || items.some(i => i.p === p); let twice = 0;
  let list = good.filter(f => { const k = key(f), p = have.get(k); if (p && used(p)) { twice++; return false; } if (p) pics.splice(pics.indexOf(p), 1); have.set(k, { placed: false }); return true; });
  if (blind) list = list.map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map(v => v[1]);   // shuffled, so order gives nothing away
  const olds = pics.map(p => p.path), dir = p => p.split('/').slice(0, -1).join(' / '), named = f => sidesFromNames([...olds, ...list.map(x => x.path)].map(f)).slice(olds.length), byFile = named(p => p.split('/').pop()), byDir = named(p => `${dir(p)}.x`);
  todo.push(...list.map((f, n) => picture(f.path, f.file, { print: f.print, side: byFile[n] || byDir[n], from: byFile[n] ? 'file name' : 'folder name' })));
  if (rec && !here) { go(); note(told + (list.length ? ` ${s1(list.length, 'new picture')} added.` : '')); } else if (here && twice) note(list.length ? `${s1(twice, 'picture')} already open` : 'Those pictures are already open.');
  if (!todo.length && !items.length) { say1('Every picture there was removed before. Clear its progress to start again.'); renderSets(); return; }
  moved1 = here || !!rec; scan();
}
async function scan() {                            // finds the surfaces in each new picture, and leaves the ones that will not open on a list
  if (scanning) return; scanning = true; let blank = 0; const was = bad.length;
  while (todo.length) {
    const p = todo.shift(), add = pic => {
      if (p.run !== run) return; if (!pics.includes(p)) pics.push(p); const n = items.length; if (!put(p)) blank++; for (const i of items.slice(n)) if (pic) gauge(pic, i); if (pic) thumbs(p, pic);
      if ($('bench').hidden) go(); else soon(); later();
    };
    if (p.w && (cur.where !== 'knee' || p.found)) { add(p.fixed); continue; }
    try { await withPic(p, pic => { p.found = cur.where === 'knee' ? look(pic, p.w, p.h) : null; add(pic); }); }
    catch { if (p.run !== run) continue; if (p.placed) { p.found = []; add(); } else { bad.push({ path: p.path, print: p.print, why: folder.why(p.path) }); later(); soon(); } }
  }
  scanning = false; const lost = bad.length - was, t = [lost && `${s1(lost, 'file')} could not be opened. Use JPG, PNG or WebP.`, blank && `No surface was found in ${s1(blank, 'picture')}. Draw a box on ${blank > 1 ? 'each' : 'it'}.`].filter(Boolean).join(' ');
  if (!items.length) { if (set1) { const b = bad; home(); bad = b; say1(t); $('startBad').hidden = !b.length; } return; }
  if (t && !moved1) note(t); soon(); rest();
}
async function rest() { for (const p of [...pics]) if (p.run === run && !p.lost && items.some(i => i.p === p && !i.thumbed)) { await withPic(p, b => thumbs(p, b)).catch(() => {}); } }   // small pictures for the list, last of all
function home() {                                  // back to the start page, with nothing open
  run++; items = []; pics = []; todo = []; bad = []; other = 0; line = []; for (const b of held.values()) b.close(); held.clear(); clearTimeout(wait1); wait1 = 0; at = made = 0; models = {}; model = sides = null; before = null; back = null; set1 = null; saved = true; noteText = ''; picked = -1; shelf.free();
  $('bench').hidden = $('tools').hidden = true; $('start').hidden = false; $('startBad').hidden = true; say1(''); renderSets();
}

// ---------- progress kept in this browser
let keeps = null, wait1 = 0; const slim = q => q && { grade: q.grade, n: q.n, why: q.why };
shelf.works().then(v => { keeps = v; renderSets(); });
function later() { if (set1 && keeps !== false) wait1 ||= setTimeout(write, 400); }
function stir() { saved = false; later(); }
const worked = () => items.some(i => any(i) || i.note || i.touched || i.p.marks.length);
async function write() {
  clearTimeout(wait1); wait1 = 0; if (!set1 || keeps === false || !set1.kept && !worked()) return;
  set1.kept = true; try { await shelf.put(record()); keeps = true; } catch { keeps = false; } kept();
}
function record() {
  const P = partsOf(cur), n = new Map(pics.map((p, k) => [p, k]));
  return { id: set1.id, v: 1, name: set1.name, loose: set1.loose, handles: set1.handles, when: Date.now(), scale: cur === OARSI || cur === OLD ? cur.id : { id: cur.id, ...plain(cur) }, scaleName: cur.name, part: part.key, blind, first: $('first').checked, made, at, graded: items.filter(whole).length, total: items.length, extra, extraSides, bad,
    pics: pics.map(p => ({ path: p.path, print: p.print, w: p.w, h: p.h, code: p.code, side: p.side, from: p.from, marks: p.marks, found: p.found, lost: p.lost, joints: p.joints.map(({ box, side, from, numbers }) => ({ box, side, from, numbers })) })),
    items: items.map(i => ({ p: n.get(i.p), j: i.p.joints.indexOf(i.joint), region: i.region, kind: i.kind, kindFrom: i.kindFrom, box: i.box, note: i.note, touched: i.touched, error: i.error, numbers: i.numbers, m: i.m, s: Object.fromEntries(P.filter(p => i.s[p.key]?.grade != null).map(p => { const o = i.s[p.key]; return [p.key, { grade: o.grade, reason: o.reason, final: o.final && { ...o.final, sug: slim(o.final.sug) } }]; })) })) };
}
function restore(r, good, key) {                   // grades come back on the same pictures only: same place in the folder, same contents
  const files = new Map(good.map(f => [key(f), f])), paths = new Set(good.map(f => folder.rel(f.path)));
  set(r.scale === 'oarsi' ? OARSI : r.scale === 'griffin' ? OLD : { id: r.scale.id, ...clean(r.scale) }); setPart(partsOf(cur).find(p => p.key === r.part) || partsOf(cur)[0]);
  set1 = { id: r.id, name: r.name, loose: r.loose, handles: [...(r.handles || [])], kept: true }; made = r.made; extra = r.extra; extraSides = r.extraSides; bad = r.bad.filter(b => b.print && files.has(key(b))).map(b => ({ ...b, path: files.get(key(b)).path })); other = 0; sight(r.blind); $('first').checked = r.first;
  pics = r.pics.map(q => { const f = files.get(key(q)), p = picture(f ? f.path : q.path, f?.file, { ...q, path: f ? f.path : q.path, placed: true, lost: f ? null : paths.has(folder.rel(q.path)) ? 'changed' : 'missing' }); p.joints = q.joints.map(j => ({ ...j, p })); pair(p); return p; });
  items = r.items.map(({ p, j, s, ...o }) => { const q = pics[p], i = item({ ...o, p: q, joint: q.joints[j], code: q.code, name: q.name, w: q.w, h: q.h }); Object.assign(i.s, s); return i; });
  at = Math.max(0, Math.min(r.at, items.length - 1)); saved = true; const open = new Set(items.map(i => i.p)), n = k => [...open].filter(p => p.lost === k).length, gone = n('missing'), changed = n('changed');
  return [`Picked up where you left off on ${cur.name}, ${items.filter(whole).length} of ${items.length} graded.`, gone && `${s1(gone, 'picture')} ${gone > 1 ? 'were' : 'was'} not found. The grades are kept.`, changed && `${s1(changed, 'picture')} changed since then. The old grades are kept, and each new version is added ungraded.`].filter(Boolean).join(' ');
}
function sight(v) { blind = v; namesShown = !v; $('blind').checked = $('blind2').checked = v; }
const when1 = t => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
async function renderSets() {
  const list = keeps ? await shelf.all() : []; $('sets').hidden = !list.length;
  $('sets').replaceChildren(...list.map(r => {
    const li = el('li'), t = el('span', '', r.name), go = el('button', 'btn ghost', r.handles?.length ? 'Continue' : r.loose ? 'Open pictures to continue' : 'Open folder to continue'), x = el('button', 'link', 'Clear');
    t.append(el('small', '', `${r.graded} of ${r.total} graded, ${r.scaleName}, ${when1(r.when)}`)); go.onclick = () => resume(r); x.setAttribute('aria-label', `Clear ${r.name}`); x.onclick = () => wipeSet(r); li.append(t, go, x); return li;
  }));
}
async function resume(r) {
  if (!r.handles?.length) return r.loose ? pickFiles(r) : pickFolder(r);
  const found = []; try { for (const h of r.handles) if (await h.requestPermission({ mode: 'read' }) !== 'granted') return say1('The browser did not allow that folder. Use Open folder to choose it again.'); else await folder.fromHandle(h, h.name, found); } catch { return say1('That folder was not found. Use Open folder to choose it again.'); }
  open(found, r);
}
let want = null;                                   // the saved set a file choice is meant for
async function pickFolder(r = null) {
  if (window.showDirectoryPicker) try { const h = await showDirectoryPicker({ id: 'cognate-lite', mode: 'read' }); say1('Looking in the folder', true); return open(await folder.fromHandle(h), r, [h]); } catch (e) { say1(''); if (e.name === 'AbortError') return; }   // Safari and Firefox, or a page inside a frame, use the plain folder choice
  want = r; $('folder').click();
}
const pickFiles = (r = null) => { want = r; $('files').click(); };
function wipeSet(r) {                              // r: a saved set, or nothing for the one that is open
  const n = r ? r.graded : items.filter(any).length, d = $('wipe'); $('wipeTitle').textContent = `Clear ${r ? r.name : set1.name}?`; $('wipeText').textContent = `${n ? `${s1(n, 'graded ' + (r ? 'item' : noun()))}, with any` : 'Any'} reasons, notes, boxes and marks, will be removed from this browser. Your picture files are not touched.`;
  $('wipeSave').hidden = !!r; $('wipeYes').onclick = async () => { const id = r ? r.id : set1.id; if (r && !await shelf.hold(id)) { d.close(); return say1(`${r.name} is open in another tab.`); } d.close(); if (!r) { extra = []; extraSides = []; } home(); await shelf.drop(id).catch(() => {}); renderSets(); }; $('wipeNo').onclick = () => d.close(); d.showModal();
}
function kept() { const e = $('kept'); e.hidden = !set1 || !set1.kept && keeps !== false; e.textContent = keeps === false ? 'Progress is not saved in this browser. Export before you close.' : 'Progress saved in this browser'; e.classList.toggle('no', keeps === false); }
function showBad() {                               // names stay hidden here too while grading blind
  const hidden = !namesShown && set1; $('badTitle').textContent = `${s1(bad.length, 'file')} not opened`;
  const by = {}; for (const b of bad) by[b.why] = (by[b.why] || 0) + 1;
  $('badList').replaceChildren(...(hidden ? Object.entries(by).map(([w, n]) => el('li', '', `${w}: ${n}`)) : bad.map(b => { const li = el('li', '', b.path); li.append(el('small', '', b.why)); return li; })));
  $('badText').textContent = [hidden && 'Names are hidden for blind grading. They are in the export.', other && `${s1(other, 'other file')} skipped, because ${other > 1 ? 'they are' : 'it is'} not a picture.`, 'Save slide and TIFF files as PNG or JPG to open them.'].filter(Boolean).join(' '); $('badBox').showModal();
}
function go() { $('start').hidden = true; $('bench').hidden = $('tools').hidden = false; scrollTo(0, 0); if (now()) tool(boxless(now()) ? 'box' : 'move'); start(); relearn(); feed(); $('items').children[at]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function tryDrawn() {
  const was = cur; home(); if (cur !== OARSI) { extra = []; extraSides = []; set(OARSI); } before = was;
  SET.forEach((s, i) => {
    const c = joint(s.femur, s.tibia, s.side, s.seed), w = c.width, h = c.height, got = look(c, w, h), half = y => ({ x: 0, y, w, h: Math.round(h / 2) });
    const p = picture(`drawing-${i + 1}.png`, null, { fixed: c, w, h, side: s.given ? s.side : null, from: 'drawing', found: got.length === 2 ? got : [{ kind: 'tibia', joint: 0, box: half(Math.floor(h / 2)) }, { kind: 'femur', joint: 0, box: half(0) }] }), n = items.length; pics.push(p);
    put(p, { drawn: true, each: f => s.given ? { grade: String(s[f.kind]), final: { sug: null, seen: false, when: '', given: true } } : {} }); thumbs(p, c); for (const x of items.slice(n)) gauge(c, x);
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
let owe = 0, over = null, turning = 0;            // scrolling adds to what is owed, and each frame pays part of it, so a wheel click glides
const still = matchMedia('(prefers-reduced-motion: reduce)');
function glide() {
  turning = 0; if (!owe || !over || !now()) return; const part = still.matches || Math.abs(owe) < .015 ? owe : owe * .35; owe -= part; zoom(Math.exp(part), spot(over, true)); if (owe) turning = requestAnimationFrame(glide);
}
function paint() {
  const i = now(), c = $('pic'), v = $('view'); if (!i) return;
  const dpr = devicePixelRatio || 1, W = v.clientWidth, H = v.clientHeight; if (!(W > 0 && H > 0)) return;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'), s = seen(i), X = x => (x - s.x) * s.z + W / 2, Y = y => (y - s.y) * s.z + H / 2; g.scale(dpr, dpr);
  g.imageSmoothingEnabled = s.z * dpr < 4; g.imageSmoothingQuality = 'high'; const pic = i.p.fixed || held.get(i.p); $('lost').hidden = !i.p.lost;
  if (pic) g.drawImage(pic, X(0), Y(0), i.w * s.z, i.h * s.z); else if (!i.p.lost && !i.p.asked) { i.p.asked = true; withPic(i.p, () => {}, true).catch(() => {}).then(() => { i.p.asked = false; if (now()?.p === i.p) show(); }); }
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
const keep = i => { i.p.undo.push(JSON.stringify(i.p.marks)); if (i.p.undo.length > 50) i.p.undo.shift(); stir(); };
function undo() { const i = now(); if (!i || !i.p.undo.length) return; i.p.marks = JSON.parse(i.p.undo.pop()); picked = -1; stir(); show(); }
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
  const i = now(); if (!i || typing) return; owe = 0; $('pic').setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]);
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
$('view').addEventListener('wheel', e => {          // scrolling over the picture zooms, towards the pointer
  if (!now()) return; e.preventDefault(); if (typing || drag) return;
  const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, d = (e.shiftKey && !e.deltaY ? e.deltaX : e.deltaY) * k; if (!d) return;
  if (owe * d > 0) owe = 0;                        // turning back takes effect at once
  owe -= Math.max(-100, Math.min(100, d)) * (e.ctrlKey ? .01 : .0025); over = { clientX: e.clientX, clientY: e.clientY }; turning ||= requestAnimationFrame(glide);
}, { passive: false });
addEventListener('keydown', e => { if (e.key === ' ' && !$('bench').hidden && !document.querySelector('dialog[open]') && !/^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A)$/.test(e.target.tagName)) { e.preventDefault(); space = true; $('pic').dataset.mode = 'move'; } });
addEventListener('keyup', e => { if (e.key === ' ') { space = false; $('pic').dataset.mode = mode; } });
for (const b of $('tools2').children) b.onclick = () => { picked = -1; tool(b.dataset.v); show(); };
$('plus').onclick = () => { owe = 0; zoom(1.4); }; $('minus').onclick = () => { owe = 0; zoom(1 / 1.4); }; $('fit').onclick = () => { owe = 0; now().p.view = null; paint(); };
$('near').onclick = () => { owe = 0; const i = now(), f = fit(i.box, .94); look2(i, f.z, f.x, f.y); };
$('erase').onclick = erase; $('undo').onclick = undo;
$('savePic').onclick = () => { const i = now(); withPic(i.p, pic => { const c = marked(i.p, pic); c.toBlob(b => save(`section-${String(i.code).padStart(2, '0')}-marked.png`, b), 'image/png'); }).catch(() => {}); };
function marked(p, pic, boxes) {                   // a copy with the marks drawn in, and for an export the boxes, names and grades too
  const c = el('canvas'), k = Math.min(1, 8000 / Math.max(p.w, p.h)); c.width = p.w * k; c.height = p.h * k; const g = c.getContext('2d'); g.scale(k, k); g.drawImage(pic, 0, 0);
  if (boxes) for (const i of items) if (i.p === p) {
    const b = i.box, u = Math.max(p.w, p.h) / 1000, sum = total(i), cut = b.w < p.w || b.h < p.h, t = [label2(i), ...partsOf(cur).filter(q => got(i, q) != null).map(q => cur.parts ? `${q.short || q.name} ${got(i, q)}` : got(i, q)), sum != null && `Summed Mankin ${sum}`].filter(Boolean).join(', ');
    if (cut) { g.lineWidth = 3.5 * u; g.strokeStyle = 'rgba(20,20,19,.6)'; g.strokeRect(b.x, b.y, b.w, b.h); g.lineWidth = 1.6 * u; g.strokeStyle = '#fff'; g.strokeRect(b.x, b.y, b.w, b.h); } if (!t) continue;
    g.font = `600 ${14 * u}px 'Host Grotesk', system-ui, sans-serif`; const w = g.measureText(t).width + 16 * u, h = 25 * u, x = Math.max(0, Math.min(b.x, p.w - w)), y = Math.max(0, Math.min(i.kind === 'tibia' ? b.y + b.h - h : b.y, p.h - h)); g.fillStyle = '#141413'; g.fillRect(x, y, w, h); g.fillStyle = '#F7F6F2'; g.textBaseline = 'middle'; g.fillText(t, x + 8 * u, y + h / 2);
  }
  p.marks.forEach(m => drawMark(g, m)); return c;
}
const again = i => { i.numbers = null; i.reading = 0; i.error = null; i.thumbed = false; i.big = null; i.m = undefined; withPic(i.p, b => { gauge(b, i); thumbs(i.p, b); soon(); }).catch(() => {}); };
function box(b) {
  const i = now(), over = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
  i.box = b; i.touched = true; stir();
  if (i.kindFrom !== 'you') { const f = (i.p.found || []).map(f => [over(f.box, b) / Math.min(b.w * b.h, f.box.w * f.box.h), f]).sort((x, y) => y[0] - x[0])[0]; if (f && f[0] > .4) { i.kind = f[1].kind; i.kindFrom = 'picture'; i.joint = i.p.joints[f[1].joint]; } }
  if (i.p.joints[1]) i.joint = i.p.joints[b.x + b.w / 2 < i.p.joints[1].box.x ? 0 : 1];
  again(i); relearn(); feed();
}

// ---------- the screen
function row(x, n) {                               // each line in the list is made once and only its words change
  const r = x.row ||= (() => { const li = el('li'), b = el('button'), s = el('span'), t = document.createTextNode(''), k = el('small'), e = el('em'); s.append(t, k); b.append(x.thumb ||= small(104, 60), s, e); b.onclick = () => move(items.indexOf(x)); li.append(b); return { li, b, t, k, e, key: '' }; })();
  const g = x.grade, sug = g == null && x.sug && !hide(x) ? x.sug.grade : null, v = [n === at, label(x), label2(x), sideOf(x.joint) && !x.joint.side ? 'maybe' : '', g ?? sug ?? '', g != null ? '' : 'maybe'], key = JSON.stringify(v); if (r.key === key) return r.li; r.key = key;
  r.b.setAttribute('aria-current', v[0]); r.t.data = v[1]; r.k.textContent = v[2]; r.k.className = v[3]; r.e.textContent = v[4]; r.e.className = v[5]; r.b.title = namesShown ? x.p.path : ''; r.b.setAttribute('aria-label', `${both(x)}${g != null ? `, graded ${g}` : sug != null ? `, suggested ${sug}` : ', not graded'}`); return r.li;
}
const hide = i => $('first').checked && i.grade == null;
function show() {
  if ($('bench').hidden) return;
  const i = now(), list = $('items'), keep = list.scrollTop, gradedN = items.filter(whole).length;
  $('count').textContent = `${gradedN} of ${items.length} graded`; $('names').textContent = namesShown ? 'Hide names' : 'Show names'; $('names').setAttribute('aria-pressed', namesShown);
  const rows = items.map(row); if (list.children.length !== rows.length || rows.some((li, n) => list.children[n] !== li)) list.replaceChildren(...rows); list.scrollTop = keep;
  const left1 = todo.length + (scanning ? 1 : 0); $('opening').hidden = !left1; $('opening').textContent = `Opening pictures, ${left1} to go`; $('bad').hidden = !bad.length; $('bad').textContent = `${bad.length} not opened`; $('names').hidden = blind && (left1 > 0 || gradedN < items.length); $('setActs').hidden = !set1; kept();
  if (!i) { $('title').textContent = ''; return; }
  $('title').textContent = both(i); $('drawnTag').hidden = !i.drawn; $('prev').disabled = at === 0; $('next').disabled = at === items.length - 1;
  const j = i.joint, s = sideOf(j);
  for (const b of $('region').children) { const v = b.dataset.v, own = v === 'medial' || v === 'lateral' ? s === v && [true, !!j.side] : i.kind === v && [true, i.kindFrom === 'you']; b.setAttribute('aria-pressed', !!own); b.classList.toggle('maybe', !!own && !own[1]); }
  $('from').textContent = j.guess ? 'Side suggested' : j.side && /name$/.test(j.from) ? `Side from ${j.from}` : !s ? 'Side not set' : ''; $('from').hidden = !$('from').textContent;
  $('savePic').hidden = !i.p.marks.length; $('erase').hidden = picked < 0; $('undo').disabled = !i.p.undo.length;
  if (cur.where === 'regions') $('areas').replaceChildren(...cur.regions.map(v => { const b = el('button', '', v); b.setAttribute('aria-pressed', i.region === v); b.onclick = () => setRegion(v); return b; }));
  const many = partsOf(cur).length > 1, sum = total(i); $('parts').hidden = !many;
  if (many) $('parts').replaceChildren(...partsOf(cur).map(p => { const b = el('button', '', p.short || p.name); b.title = p.name; b.append(el('em', '', got(i, p) ?? '')); b.setAttribute('aria-pressed', p === part); b.onclick = () => { setPart(p); show(); }; return b; }), ...(sum != null ? [(() => { const d = el('div', 'sum', 'Summed Mankin'); d.append(el('em', '', sum)); return d; })()] : []));
  $('grades').replaceChildren(...part.grades.map(({ value: g, label: t }) => { const b = el('button', '', g); b.setAttribute('aria-pressed', i.grade === g); b.title = t; b.onclick = () => give(g); return b; }));
  $('word').replaceChildren(...picks(i).map(t => { const b = el('button', '', t); b.setAttribute('aria-pressed', i.reason === t); b.onclick = () => { i.reason = i.reason === t ? null : t; stir(); $('reason').value = i.reason || ''; show(); }; return b; })); $('why').hidden = i.grade == null;
  if (document.activeElement !== $('reason')) $('reason').value = i.reason || '';
  const left = upNext(); $('onward').classList.toggle('off', i.grade == null); $('onward').disabled = i.grade == null; $('onward').textContent = left < 0 && whole(i) && !todo.length ? 'Export' : 'Next';
  if (document.activeElement !== $('note')) $('note').value = i.note;
  suggestion(i); agreement(); paint();
  $('scaleMsg').hidden = !noteText; $('scaleMsg').textContent = noteText;
}
function suggestion(i) {
  const s = $('sug'), used = items.filter(x => x.grade != null && readable(x)), past = extra.filter(e => e.ranks[part.key] != null), graded = used.length + past.length, kinds = new Set([...used.map(x => step(x.grade)), ...past.map(x => x.ranks[part.key])]).size, need = Math.min(KINDS, scale.length);
  const tag = () => { const q = i.grade != null ? i.final.sug : i.sug, t = !q.n ? 'Rough first guess' : part.key !== 'oarsi' ? cur.parts ? 'Not tested on this score' : 'Not tested on this scale' : ''; if (t) s.append(el('span', 'tag', t)); }, because = q => q.why && s.append(el('p', q.why.supports === false ? 'why no' : 'why', `${q.why.text}. ${q.why.supports === false ? `This does not support ${q.grade}.` : q.why.note || ''}`.trim()));
  s.className = 'sug'; s.replaceChildren(); $('like').replaceChildren();
  const say = (t, m) => { s.append(el('b', '', t)); if (m != null) { const d = el('div', 'meter'), f = el('i'); f.style.width = Math.round(100 * m) + '%'; d.append(f); s.append(d); } };
  if (noteText) say(noteText);
  if (broken) { say(broken); if (!i.sug || i.sug.n || i.grade != null) return; }
  if (!cur.ordered) return say('Suggestions are off, because this scale has no order');
  if (i.grade != null) {
    const q = i.final && i.final.sug;
    if (!q) return say(i.final && i.final.given ? 'Graded by the drawing' : 'You graded this before there was a suggestion');
    s.className = 'sug on'; s.append(el('b', '', q.grade === i.grade ? 'You agreed with the suggestion' : `It suggested`)); s.append(el('div', 'big', q.grade)); because(q); tag(); return;
  }
  if (i.sug && !i.sug.n) {
    if (hide(i)) return say('Suggestion ready. It shows once you grade.');
    s.className = 'sug on'; s.append(el('b', '', cur === OARSI ? 'AI OARSI score' : 'Suggested grade'), el('div', 'big', i.sug.grade)); because(i.sug); tag(); const b = el('button', 'btn', `Accept ${i.sug.grade}`); b.onclick = accept; s.append(b); return;
  }
  if (cur === OARSI && !i.error && i.kind && i.m === undefined) return say(`Reading this ${noun()}`);
  if (i.error) return say(cur.where === 'whole' ? 'This picture could not be read.' : `This ${noun()} could not be read. Try a different box.`);
  if (!readable(i)) return say(`Draw a box around ${i.region} to get a suggestion`);
  if (cur === OARSI && i.m === null && graded < FIRST) return say(`Nothing to measure in this box, so there is no first guess`);
  if (graded < FIRST) return say(`Suggestions start after ${FIRST - graded} more ${FIRST - graded === 1 ? 'grade' : 'grades'}`, graded / FIRST);
  if (kinds < need) return say(`Suggestions start once you have used ${need} different grades`);
  if (loading != null && !i.numbers) return say(`Loading the picture reader, ${loading}%`, loading / 100);
  if (!i.numbers || !model || model.useful && !i.sug) { const n = items.filter(x => x.numbers).length, all = items.filter(readable).length; return say(`Reading ${noun()}s, ${n} of ${all}`, n / all); }
  if (!model.useful) return say('No suggestion yet. It does no better than guessing your middle grade. More grades may help.');
  if (hide(i)) return say('Suggestion ready. It shows once you grade.');
  s.className = 'sug on'; s.append(el('b', '', cur === OARSI ? 'AI OARSI score' : 'Suggested grade'), el('div', 'big', i.sug.grade)); because(i.sug); tag();
  const like = model.near(i.numbers).map(n => model.from[n]).filter(g => g.it).slice(0, 2);
  if (like.length) { const d = el('div', 'near'); for (const g of like) { const f = el('figure'); f.append(big(g.it), el('figcaption', '', `${both(g.it, true)}, you gave ${g.it.grade}`)); d.append(f); } if (cur.parts) $('like').append(el('h3', '', 'Looks most like'), d); else s.append(el('b', '', 'Looks most like'), d); }
  const b = el('button', 'btn', `Accept ${i.sug.grade}`); b.onclick = accept; s.append(b);
}
function agreement() {
  const c = $('check'); if (!model) return c.replaceChildren(el('p', '', items.filter(i => i.grade != null && readable(i)).length + extra.filter(e => e.ranks[part.key] != null).length >= FIRST && !broken ? `Waiting for ${noun()}s to be read` : 'Not enough grades yet'));
  const k = model.check, d = el('dl');
  for (const [a, b] of [['Same grade', k.same], ['Same or one step off', k.close], ['One step off by guessing the middle', k.guessClose]].slice(0, scale.length > 2 ? 3 : 1)) d.append(el('dt', '', a), el('dd', '', `${b} of ${k.n}`));
  c.replaceChildren(d);
}
const boxless = i => cur.where !== 'whole' && !i.kind && uncut(i);
function upNext() { for (let k = 1; k < items.length; k++) { const n = (at + k) % items.length; if (!whole(items[n])) return n; } return -1; }   // the next one with no grade, round to the start
const open1 = i => partsOf(cur).find(p => got(i, p) == null), toTop = () => { document.querySelector('.grade').scrollTop = 0; };   // the first score still to give
function onward() {
  const i = now(); if (!i || i.grade == null) return; const here = open1(i); if (here) { setPart(here); show(); return toTop(); }
  const n = upNext(); if (n < 0) return $('export').click(); setPart(open1(items[n])); move(n); toTop(); if ($('view').getBoundingClientRect().top < 0) $('bench').querySelector('.stage').scrollIntoView({ block: 'start' });   // on a phone the picture is above the grades
}
function move(n) { if (n < 0 || n >= items.length) return; typed(); owe = 0; at = n; picked = -1; tool(boxless(now()) ? 'box' : mode === 'box' ? 'move' : mode); noteText = ''; if (document.activeElement === $('note')) $('note').blur(); moved1 = true; later(); show(); feed(); const n1 = upNext(); if (n1 >= 0) withPic(items[n1].p, () => {}).catch(() => {}); $('items').children[at]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

// ---------- saving
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && isNaN(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const TEXT = v => typeof v === 'string' && v !== '' && String(Number(v)) === v;
function rows() {
  const P = partsOf(cur), many = P.length > 1, words = p => p.grades.map(g => g.label ? `${g.value} = ${g.label}` : g.value).join('; '), key = many ? P.map(p => `${p.name}: ${words(p)}`).join(' | ') : words(P[0]), on = cur.where === 'regions' ? `regions: ${cur.regions.join(', ')}` : PLACES[cur.where];
  const each = ['suggested_grade', 'learned_from_grades', 'suggestion_seen_before_grading', 'final_grade', 'changed', 'suggested_by', 'approved_by_person'], why = ['suggested_reason', 'reason_supports_suggestion', 'final_reason'], per = (n, p) => many ? n.map(x => `${p.key}_${x}`) : n;
  const head = ['section', 'file', 'folder', 'surface', 'surface_from', 'side_from', 'box_x', 'box_y', 'box_w', 'box_h', 'scale', ...P.flatMap(p => per(many ? [...each, ...why] : each, p)), ...(many ? ['summed_mankin'] : []), 'note', 'marks', 'graded_at', 'cognate_lite', 'scale_grades', ...(many ? [] : ['final_grade_label']), 'scored_on', ...(many ? [] : why), 'pale_depth_percent', 'pale_length_percent', 'worn_length_percent', 'names_hidden_when_graded', 'status', 'set_status'], up = p => p.path.split('/').slice(0, -1).join('/'), state = standing().text;
  const out = real().map(i => {
    const b = i.box, m = facts(i), pc = v => m ? Math.round(100 * v) : '', of = p => { const o = i.s[p.key] || {}, q = o.final ? o.final.sug : o.sug, g = o.grade ?? null, w = q && q.why; return [[q ? q.grade : '', q ? q.n : '', o.final && q ? (o.final.seen ? 'yes' : 'no') : '', g ?? '', g != null && q ? (q.grade === g ? 'no' : 'yes') : '', q ? (q.n ? 'your grades' : 'fixed rules') : '', g != null ? 'yes' : q ? 'no' : ''], [w ? w.text : '', w ? (w.supports ? 'yes' : w.supports === null ? 'unclear' : 'no') : '', g != null && o.reason || '']]; }, all = P.map(of);
    const last = P.map(p => i.s[p.key]?.final?.when || '').sort().at(-1), g = got(i, P[0]), fin = P.map(p => got(i, p) != null && i.s[p.key].final).filter(Boolean);
    return [i.code, i.name, up(i.p), full(i), i.kindFrom, i.joint.side ? i.joint.from : i.joint.guess ? 'suggested' : '', b.x, b.y, b.w, b.h, cur.name, ...(many ? all.flat(2) : all[0][0]), ...(many ? [total(i) ?? ''] : []), i.note, i.p.marks.map(describe).join('; '), last, VERSION, key, ...(many ? [] : [g != null ? P[0].grades.find(x => x.value === g).label : '']), on, ...(many ? [] : all[0][1]), m ? pc(m.depth) : '', m ? pc(m.along) : '', m ? pc(m.worn) : '', fin.length ? (fin.every(f => f.blind) ? 'yes' : 'no') : '', `${whole(i) ? 'graded' : any(i) ? 'part graded' : 'not graded'}${i.p.lost === 'changed' ? ', picture changed since' : i.p.lost ? ', picture not found' : ''}`, state];
  });
  const blank = (path, status) => head.map(h => h === 'file' ? path.split('/').pop() : h === 'folder' ? path.split('/').slice(0, -1).join('/') : h === 'status' ? status : h === 'set_status' ? state : '');   // a file with no grade still gets a line, so nothing goes missing quietly
  return [head, ...out, ...pics.filter(p => !p.fixed && !items.some(i => i.p === p)).map(p => blank(p.path, 'removed')), ...bad.map(b => blank(b.path, `not opened: ${b.why}`))];
}
const real = () => items.filter(i => !partsOf(cur).some(p => i.s[p.key]?.final?.given));   // the drawings that came graded are left out
function standing() { const all = real(), n = all.filter(whole).length; return { n, of: all.length, done: n === all.length, text: `${n === all.length ? 'Finished' : 'Unfinished'}, ${n} of ${all.length} graded` }; }
const table = () => rows().map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
function book() {
  const all = rows(), head = all[0], st = standing(), P = partsOf(cur), num = head.map(h => /grade$|mankin$/.test(h)), d = new Date();
  const about = [['Item', 'Value'], ['Set', set1 ? set1.name : 'Drawn sections'], ['Status', st.text], ['Exported', `${d.toLocaleDateString('en-CA')} ${d.toLocaleTimeString('en-GB')}`], ['Scale', cur.name], ['Scored on', cur.where === 'regions' ? `regions: ${cur.regions.join(', ')}` : PLACES[cur.where]], ...P.flatMap(p => p.grades.map(g => [`${p.name || 'Grade'} ${g.value}`, g.label])), ['Files not opened', bad.length], ['Cognate Lite', VERSION], ['Use', 'For research only. A person decides each final grade.']];
  return xlsx([{ name: 'Grades', rows: all.map((r, y) => y ? r.map((v, x) => num[x] && TEXT(v) ? Number(v) : v) : r) }, { name: 'About', rows: about, wide: [24, 90] }]);
}
let making = 0;
function exporter() {
  const st = standing(), d = $('exporter'); making = 0; $('xTitle').textContent = st.done ? 'Export' : `Export ${st.n} of ${st.of} graded`; $('xNames').hidden = !(blind && !st.done && set1); $('xMsg').hidden = true; $('xGo').disabled = false; $('xGo').textContent = 'Export'; if (!d.open) d.showModal();
}
async function make() {
  const mine = making = Date.now(), type = $('xForm').elements.type.value, d = $('exporter'), go = $('xGo'), stop = () => mine !== making || !d.open, say = t => { $('xMsg').textContent = t; $('xMsg').hidden = false; go.disabled = false; go.textContent = 'Export'; }; go.disabled = true; $('xMsg').hidden = true;
  try {
    while (scanning) { go.textContent = `Opening pictures, ${todo.length + 1} to go`; await new Promise(r => setTimeout(r, 200)); if (stop()) return; }
    for (const i of real()) if (i.m === undefined && cur.where === 'knee' && i.kind && !i.p.lost) { await withPic(i.p, b => gauge(b, i)).catch(() => {}); if (stop()) return; }
    relearn();
    const st = standing(), base = `${slug(set1 && !set1.loose ? set1.name : 'cognate-lite')}-grades${st.done ? '' : `-unfinished-${st.n}-of-${st.of}`}`, body = type === 'csv' ? '\ufeff' + table() : await book(); let name = `${base}.${type}`, data = body;
    if ($('xPics').checked) {
      const z = new Zip(), own = new Set(real().map(i => i.p)), list = pics.filter(p => own.has(p) && !p.lost); await z.add(name, body);
      for (const [n, p] of list.entries()) {
        go.textContent = `Drawing ${n + 1} of ${list.length}`; const c = await withPic(p, pic => marked(p, pic, true)), b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); c.width = c.height = 0; if (stop()) return;
        await z.add(`pictures/${p.path.replace(/\.[^./]+$/, '').split('/').map(s => s.replace(/[\\:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+$/, '_')).join('/')}-marked.jpg`, b);
      }
      name = `${base}.zip`; data = z.done();
    }
    if (await save(name, data, type === 'csv' ? 'text/csv' : '') === false) return say('The file was not saved.'); saved = true; d.close();
  } catch (e) { if (!stop()) say(e.message === 'big' ? 'That is over 4 GB, too big for one download. Export without the pictures.' : 'The export did not work. Try again without the pictures.'); }
}
$('xGo').onclick = make; $('xNo').onclick = () => { making = 0; $('exporter').close(); }; $('exporter').onclose = () => { making = 0; }; $('xForm').onsubmit = e => e.preventDefault();
async function save(name, text, type) {
  if (window.liteSave) return window.liteSave(name, text);
  const a = el('a'); a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const READER = 'resnet18.a1_in1k blocks 2-3 448x224, joint space on top';
const pack = f => { const b = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); };
const unpack = s => new Float32Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
$('export').onclick = exporter;
$('saveLearn').onclick = () => {
  const P = partsOf(cur), one = (value, numbers) => cur.parts ? { grades: Object.fromEntries(P.map(p => [p.key, value(p)]).filter(v => v[1] != null)), numbers: pack(numbers) } : { grade: value(P[0]), numbers: pack(numbers) };
  const own = items.filter(i => any(i) && i.numbers && !i.drawn).map(i => one(p => got(i, p), i.numbers)), old = extra.map(e => one(p => e.ranks[p.key] != null ? list(p)[e.ranks[p.key]] : null, e.numbers));
  if (!own.length && !old.length) return note('There is nothing to save yet.');
  save('cognate-lite-learned.json', JSON.stringify({ kind: 'cognate-lite-learned', reader: READER, scale: list(cur), sheet: cur.id === 'griffin' ? 'griffin' : undefined, own: cur !== OARSI, rubric: plain(cur), surfaces: [...old, ...own], joints: [...extraSides, ...joints().filter(j => j.side && j.numbers && !items.some(i => i.joint === j && i.drawn)).map(j => ({ numbers: j.numbers, medial: j.side === 'medial' }))].map(k => ({ side: k.medial ? 'medial' : 'lateral', numbers: pack(k.numbers) })) }), 'application/json');
};
$('loadLearn').onclick = () => $('learnFile').click();
$('learnFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.kind !== 'cognate-lite-learned' || d.reader !== READER || !Array.isArray(d.scale)) throw 0;
    const from = d.sheet === 'griffin' ? OLD : clean(d.rubric || (d.own ? { name: 'My own grades', where: 'knee', grades: d.scale.map(value => ({ value })) } : OARSI)); if (list(from).join() !== d.scale.join()) throw 0;
    const more = d.surfaces.map(s => ({ numbers: unpack(s.numbers), ranks: Object.fromEntries(partsOf(from).map(p => [p.key, from.parts ? s.grades[p.key] : s.grade]).map(([k, v], n) => [k, v == null ? null : list(partsOf(from)[n]).indexOf(v)])) }));
    const moreSides = (d.joints || []).map(s => ({ numbers: unpack(s.numbers), medial: s.side === 'medial' })); if (moreSides.some(m => m.numbers.length !== 384 || !m.numbers.every(Number.isFinite))) throw 0;
    if (!more.length || more.some(m => Object.values(m.ranks).every(v => v == null) || Object.values(m.ranks).some(v => v != null && v < 0) || m.numbers.length !== 384 || !m.numbers.every(Number.isFinite))) throw 0;
    if (JSON.stringify([from.name, from.ordered, from.where, list(from)]) !== JSON.stringify([cur.name, cur.ordered, cur.where, list(cur)])) {   // grades from two scales never mix
      if (items.some(any) || extra.length) return note(`That file was graded on ${from.name}. Your grades here are on ${cur.name}.`);
      if (!await use(from.parts ? from : adopt(from))) return;
    }
    if (!cur.parts) for (const m of more) m.ranks = { [part.key]: Object.values(m.ranks)[0] };
    extra = more; extraSides = moreSides; noteText = `Loaded ${more.length} earlier grades`; relearn(); feed();
  } catch { note('That is not a file saved from Cognate Lite.'); }
};
// ---------- scoring scales
function set(s) {                                  // only changes the scale and the words around it; use() looks after the grades
  cur = s; models = {}; setPart(partsOf(s).find(p => p.key === part.key) || partsOf(s)[0]); before = null; const own = s !== OARSI && s !== OLD, all = [...READY, ...mine()]; if (!all.some(x => x.id === s.id)) all.push(s);
  $('scales').replaceChildren(...all.map(x => { const b = el('button', '', x === OARSI ? 'AI OARSI score' : x.name); b.setAttribute('aria-pressed', x.id === s.id); b.onclick = () => use(x); return b; }), (() => { const b = el('button', '', 'Make your own'); b.onclick = () => edit(); return b; })());
  $('scale').replaceChildren(...all.map(x => new Option(x === OARSI ? 'AI OARSI score' : x.name, x.id)), new Option('Make your own', 'new')); $('scale').value = s.id;
  for (const b of document.querySelectorAll('[data-do=edit],[data-do=file]')) b.hidden = !own;
  const w = s.where, n = noun(); $('regionHead').hidden = w === 'whole'; $('regionName').textContent = w === 'knee' ? 'Surface' : 'Region'; $('region').hidden = w !== 'knee'; $('areas').hidden = w !== 'regions';
  if (s.parts) { $('sug').before($('parts')); $('like').before($('regionHead'), $('region')); } else { $('sug').after($('regionHead'), $('region')); $('areas').after($('parts')); }   // with five scores to give, the scores and grades stay on screen
  $('another').hidden = $('near').hidden = w === 'whole'; $('another').textContent = `Add a ${n}`; $('near').textContent = `Zoom to ${n}`;
  const b = $('tools2').querySelector('[data-v=box]'); b.hidden = w === 'whole'; b.title = `Box a ${n}`; b.setAttribute('aria-label', b.title);
  $('grades').classList.toggle('long', scale.some(g => g.length > 4));
  $('totals').hidden = s !== OARSI; $('untested').hidden = s === OARSI; $('untested').textContent = s !== OARSI ? `Suggestions have not been tested on ${s.name}. The only scale we measured is the OARSI mouse scale, on mouse knees.` : '';
}
function ask(next, n, moved) {
  $('askTitle').textContent = `Change to ${next.name}?`;
  $('askText').textContent = [n && `${n} grade${n > 1 ? 's' : ''} on ${cur.name} will be cleared. They are not carried over.`, extra.length && 'The earlier grades you loaded will be cleared.', moved && 'Boxes and notes will be cleared too.'].filter(Boolean).join(' ');
  $('askSave').hidden = !n; const d = $('ask'); d.showModal();
  return new Promise(ok => { d.returnValue = ''; $('askYes').onclick = () => d.close('yes'); $('askNo').onclick = () => d.close(); $('askSave').onclick = () => $('export').click(); d.onclose = () => ok(d.returnValue === 'yes'); });
}
async function use(s) {
  if (fits(cur, s)) { const b = before; set(s); before = b; if (items.length) relearn(); return true; }
  const drawn = items.some(i => i.drawn), n = items.reduce((a, i) => a + partsOf(cur).filter(p => got(i, p) != null && !i.s[p.key].final?.given).length, 0), moved = !drawn && layout(cur) !== layout(s);
  if ((n || extra.length || moved && items.some(i => i.touched || i.note)) && !await ask(s, n, moved && items.length > 0)) { $('scale').value = cur.id; return false; }
  extra = []; extraSides = []; noteText = ''; const old = items, here = now(); set(s);
  if (drawn) { home(); return true; }
  if (moved) {
    const own = new Set(old.map(i => i.p)); back = here ? here.code : null; items = []; at = 0; todo.unshift(...pics.filter(p => own.has(p))); scan(); if (back != null && !items.length) picked = -1;
  } else items.forEach(wipe);
  stir(); if (items.length) { relearn(); feed(); } else if (!$('bench').hidden) show(); return true;
}
let editing = null;
function gradeRow(g = { value: '', label: '' }) {
  const d = el('div', 'gradeRow'), v = el('input'), t = el('input'), x = el('button', '', '\u00d7'); v.value = g.value; v.maxLength = 12; v.setAttribute('aria-label', 'Value'); t.value = g.label; t.maxLength = 90; t.placeholder = 'Label'; t.setAttribute('aria-label', 'Label'); v.autocomplete = t.autocomplete = 'off';
  x.type = 'button'; x.setAttribute('aria-label', 'Remove this grade'); x.onclick = () => d.remove(); d.append(v, t, x); return d;
}
function edit(s) {
  editing = s || null; const f = s || { name: '', where: 'whole', ordered: true, regions: [], grades: ['0', '1', '2', '3'].map(value => ({ value, label: '' })) };
  $('makerTitle').textContent = s ? 'Edit scale' : 'Make your own scale'; $('mName').value = f.name; $('mGrades').replaceChildren(...f.grades.map(gradeRow)); $('mOrder').checked = f.ordered; $('mRegions').value = f.regions.join(', ');
  $('makerForm').elements.where.value = f.where; $('mRegionsRow').hidden = f.where !== 'regions'; $('mDelete').hidden = !s; $('mDelete').textContent = 'Delete scale'; $('mMsg').hidden = true; $('maker').showModal(); $('mName').focus();
}
$('mAdd').onclick = () => { const r = gradeRow(); $('mGrades').append(r); r.firstChild.focus(); };
for (const r of $('makerForm').elements.where) r.onchange = () => { $('mRegionsRow').hidden = r.value !== 'regions'; if (r.value === 'regions') $('mRegions').focus(); };
$('mCancel').onclick = () => $('maker').close(); $('maker').onclose = () => { $('scale').value = cur.id; };
$('makerForm').onsubmit = e => e.preventDefault();
$('makerForm').onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('mSave').click(); } };
$('mSave').onclick = async () => {
  try {
    const s = { id: editing ? editing.id : fresh(), ...clean({ name: $('mName').value, where: $('makerForm').elements.where.value, ordered: $('mOrder').checked, regions: $('mRegions').value.split(','), grades: [...$('mGrades').children].map(d => ({ value: d.children[0].value, label: d.children[1].value })) }) };
    if (taken(s.name, s.id)) throw Error('You already have a scale with that name.');
    if (!await use(s)) return; store(s); set(s); if (items.length) show(); $('maker').close();
  } catch (x) { $('mMsg').textContent = x.message; $('mMsg').hidden = false; }
};
$('mDelete').onclick = async () => {
  if ($('mDelete').textContent === 'Delete scale') { $('mDelete').textContent = 'Delete for good'; return; }
  const id = editing.id; if (cur.id === id && !await use(OARSI)) return; drop(id); set(cur); if (items.length) show(); $('maker').close();
};
$('scale').onchange = () => { const v = $('scale').value; if (v === 'new') edit(); else use([...READY, ...mine(), cur].find(s => s.id === v)); };
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my';
for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => b.dataset.do === 'edit' ? edit(cur) : b.dataset.do === 'load' ? $('scaleFile').click() : save(`${slug(cur.name)}-scale.json`, JSON.stringify({ kind: KIND, version: 1, ...plain(cur) }, null, 2), 'application/json');
$('scaleFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const say = t => { $('startMsg').textContent = t; $('startMsg').hidden = !t; if (items.length) note(t); };
  try { const d = JSON.parse(await f.text()); if (d.kind !== KIND) throw 0; await use(adopt(d)); set(cur); say(''); } catch { say('That is not a scale saved from Cognate Lite.'); }
};

// ---------- buttons and keys
$('open').onclick = $('add').onclick = () => pickFiles(); $('openFolder').onclick = $('addFolder').onclick = () => pickFolder();
for (const id of ['files', 'folder']) { $(id).onchange = e => { const f = folder.fromList(e.target.files), r = want; e.target.value = ''; want = null; open(f, r); }; $(id).oncancel = () => { want = null; }; }
$('blind').onchange = () => sight($('blind').checked); $('blind2').onchange = () => { sight($('blind2').checked); later(); show(); };
$('bad').onclick = $('startBad').onclick = showBad; $('badNo').onclick = () => $('badBox').close();
$('closeSet').onclick = async () => { await write(); if (keeps === false && !saved) return wipeSet(); extra = []; extraSides = []; home(); scrollTo(0, 0); }; $('clearSet').onclick = () => wipeSet(); $('wipeSave').onclick = () => { $('wipe').close(); exporter(); };
$('try').onclick = tryDrawn;
$('names').onclick = () => { namesShown = !namesShown; show(); };
$('prev').onclick = () => move(at - 1); $('next').onclick = () => move(at + 1); $('onward').onclick = onward;
$('another').onclick = () => {
  const i = now(); if (!i) return;
  items.splice(at + 1, 0, item({ ...i, m: undefined, row: null, big: null, thumbed: false, touched: true, kind: null, kindFrom: '', box: { x: 0, y: 0, w: i.w, h: i.h }, grade: null, final: null, note: '', numbers: null, reading: 0, sug: null, thumb: null, error: null }));
  stir(); withPic(i.p, b => thumbs(i.p, b)).catch(() => {}); move(at + 1);
};
for (const b of $('region').children) b.onclick = () => /al$/.test(b.dataset.v) ? setSide(b.dataset.v) : setKind(b.dataset.v);
$('remove').onclick = () => { if (!now()) return; items.splice(at, 1); at = Math.max(0, Math.min(at, items.length - 1)); picked = -1; if (!items.length && !todo.length) { const id = set1?.id; home(); if (id) shelf.drop(id).catch(() => {}).then(renderSets); } else { stir(); relearn(); } };
$('note').oninput = e => { const i = now(); if (i) { i.note = e.target.value; stir(); } };
$('reason').oninput = e => { const i = now(); if (i) { i.reason = e.target.value.trim() ? e.target.value : null; stir(); } }; $('reason').onblur = () => show();
$('first').onchange = () => { later(); show(); };
addEventListener('keydown', e => {
  if ($('bench').hidden || typing || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(at + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(at - 1); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && picked >= 0) { e.preventDefault(); erase(); }
  else if (e.key === 'Enter' && !/^(BUTTON|SUMMARY|A)$/.test(e.target.tagName)) onward();
  else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4);
  else if (e.key === 'Escape') { picked = -1; tool('move'); show(); }
  else if (e.key === '.' && scale.includes('0.5')) give('0.5');
  else if (/^\d$/.test(e.key) && scale.includes(e.key)) give(e.key);
});
addEventListener('beforeunload', e => { if ((keeps === false || wait1) && !saved && items.some(i => !i.drawn && (any(i) || i.p.marks.length))) e.preventDefault(); if (wait1) write(); });
addEventListener('visibilitychange', () => { if (document.hidden && wait1) write(); });
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { if (t !== 'dragleave' && !e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); document.body.classList.toggle('drop', t === 'dragover'); if (t === 'drop') dropped(e.dataTransfer); });
async function dropped(d) {                        // everything is taken from the drop at once, because it is gone after the first wait
  const all = [...d.items].filter(i => i.kind === 'file').map(i => ({ h: i.getAsFileSystemHandle?.().catch(() => null), e: i.webkitGetAsEntry?.(), f: i.getAsFile() })), found = [], handles = [];
  for (const { h, e, f } of all) { const x = await h; const got = x?.kind === 'directory' && await folder.fromHandle(x).catch(() => null); if (got) { handles.push(x); found.push(...got); } else if (e?.isDirectory) await folder.fromEntry(e, found); else if (f) found.push({ path: f.name, file: f }); }
  open(found, null, handles);
}
new ResizeObserver(() => { if (!$('bench').hidden) paint(); }).observe($('view'));
$('strip').append(...[[0, 1], [2, 6], [5, 4]].map(a => draw(...a)));
set(OARSI);
$('openFolder').hidden = $('addFolder').hidden = !('webkitdirectory' in $('folder')) && !window.showDirectoryPicker; sight(true);
$('open').disabled = $('openFolder').disabled = $('try').disabled = false;   // off until everything here has loaded, so an early press is not lost
