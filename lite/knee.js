// Finds the cartilage surfaces in a section and says which are femur and which are tibia. Fixed rules, no trained model.
// Safranin O stained cartilage is red. Femoral cartilage has open joint space below it and tibial cartilage has it above,
// so a picture has to be the usual way up, femur on top. Growth plate has no joint space beside it, and meniscus has it on both sides.
export const SIDE = 512;                           // pictures are shrunk to this before looking

export function masks(px, w, h) {                  // px: RGBA bytes
  const n = w * h, lum = new Uint32Array(256), open = new Uint8Array(n), red = new Uint8Array(n), pale = new Uint8Array(n), faint = new Uint8Array(n);
  for (let i = 0; i < n; i++) lum[Math.min(px[4 * i], px[4 * i + 1], px[4 * i + 2])]++;
  let paper = 255; for (let s = 0; paper > 0 && (s += lum[paper]) < n * .02; paper--);
  for (let i = 0; i < n; i++) {
    const r = px[4 * i], g = px[4 * i + 1], b = px[4 * i + 2], lo = Math.min(r, g, b), hi = Math.max(r, g, b);
    open[i] = lo > .86 * paper && hi - lo < 28 ? 1 : 0;
    red[i] = !open[i] && r > 95 && r - g > .2 * r && r - b > .06 * r ? 1 : 0;
    faint[i] = !open[i] && r > 95 && r - g > .1 * r && r > .95 * b ? 1 : 0;
    pale[i] = !open[i] && r > 95 && r - g > .03 * r ? 1 : 0;
  }
  return { open, red, pale, faint };
}
function clean(m, w, h, r, need) {                 // on where at least this share of the square around it is on
  const S = new Uint32Array((w + 1) * (h + 1)), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w; x++) { s += m[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1);
    const s = S[d * (w + 1) + b] - S[c * (w + 1) + b] - S[d * (w + 1) + a] + S[c * (w + 1) + a];
    o[y * w + x] = s >= need * (b - a) * (d - c) ? 1 : 0;
  }
  return o;
}
function blobs(m, w, h) {
  const id = new Int32Array(w * h), out = [], st = [];
  for (let s = 0; s < w * h; s++) if (m[s] && !id[s]) {
    const b = { n: 0, x0: w, x1: 0, top: new Int32Array(w).fill(-1), end: new Int32Array(w).fill(-1) }; id[s] = out.push(b); st.push(s);
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p - x) / w; b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
      if (b.top[x] < 0 || y < b.top[x]) b.top[x] = y; if (y > b.end[x]) b.end[x] = y;
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && m[q] && !id[q]) { id[q] = id[s]; st.push(q); }
    }
  }
  return out;
}
// Follows the surface sideways from a found piece, through paler stain, while tissue still meets joint space there.
function follow(b, femur, pale, wide, w, h) {
  const edge = femur ? b.end : b.top, into = femur ? -1 : 1, step = Math.max(3, Math.round(.012 * h)), slack = Math.round(.02 * w);
  for (const dir of [-1, 1]) {
    let last = dir < 0 ? b.x0 : b.x1, miss = 0; const inside = Math.min(12, (b.x1 - b.x0) >> 2), near = [];
    for (let k = -3; k <= 3; k++) { const v = edge[last - dir * (inside + k)]; if (v >= 0) near.push(v); }   // a piece's own ends are rounded off
    let y = near.length ? mid(near) : edge[last]; last -= dir * inside;
    for (let x = last + dir; x >= 0 && x < w && miss <= slack; x += dir) {
      let at = -1;
      for (let k = 0; k <= step + miss && at < 0; k++) for (const v of [y + k, y - k]) {
        const o = v - into; if (v < 1 || v >= h - 1 || o < 0 || o >= h || !wide[o * w + x] || wide[v * w + x]) continue;
        let s = 0; for (let q = 0; q < 12; q++) { const r = v + into * q; if (r >= 0 && r < h) s += pale[r * w + x]; }
        if (s >= 4) { at = v; break; }
      }
      if (at < 0) { miss++; continue; }
      miss = 0; y = at; last = x; if (b.top[x] < 0) { b.top[x] = femur ? Math.max(0, at - 8) : at; b.end[x] = femur ? at : Math.min(h - 1, at + 8); }
    }
    if (dir < 0) b.x0 = Math.min(b.x0, last); else b.x1 = Math.max(b.x1, last);
  }
}
const mid = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// Returns [{ kind: 'femur' | 'tibia', x, y, w, h, joint }] in pixels of px, joint numbering the joints left to right.
export function find(px, w, h) {
  const m = masks(px, w, h), a = look(m, m.red, .45, w, h);
  return a.length ? a : look(m, m.faint, .4, w, h);   // nothing found: look once more for paler stain
}
function look({ open, pale }, red, need, w, h) {
  const near = Math.max(4, Math.round(.035 * h)), wide = clean(open, w, h, 1, .7), parts = [];
  for (const b of blobs(clean(red, w, h, 3, need), w, h)) {
    if (b.x1 - b.x0 < .03 * w || b.n < .0004 * w * h) continue;
    const up = [], down = [];                      // columns with joint space just above, and just below
    for (let x = b.x0; x <= b.x1; x++) {
      if (b.top[x] < 0) continue; let a = 0, c = 0;
      for (let k = 0; k < near; k++) { const y = b.top[x] - k, z = b.end[x] + k; if (y >= 0) a += wide[y * w + x]; if (z < h) c += wide[z * w + x]; }
      if (a >= 2) up.push(x); if (c >= 2) down.push(x);
    }
    const all = b.x1 - b.x0 + 1, u = up.length / all, d = down.length / all;
    parts.push({ ...b, u, d, all });
  }
  // Where cartilage is worn away the red is in pieces, so pieces that face the same way along one line are joined into one surface.
  const joined = femur => {
    const face = b => femur ? b.d : b.u, back = b => femur ? b.u : b.d, edge = b => femur ? b.end : b.top, y = (b, left) => { const v = []; for (let k = 0; k < 9; k++) { const q = edge(b)[left ? b.x0 + k : b.x1 - k]; if (q >= 0) v.push(q); } return mid(v); };
    const sure = parts.filter(b => face(b) >= .4 && back(b) < .35).sort((a, b) => a.x0 - b.x0), out = [], rest = parts.filter(b => !sure.includes(b));
    for (const b of sure) {
      const a = out.find(o => b.x0 > o.x1 - .02 * w && Math.abs(y(b, true) - y(o, false)) < .06 * h + .25 * Math.max(0, b.x0 - o.x1));
      if (!a) { out.push({ ...b, top: b.top.slice(), end: b.end.slice()}); continue; }
      const n = a.n + b.n; for (let x = b.x0; x <= b.x1; x++) if (b.top[x] >= 0) { a.top[x] = a.top[x] < 0 ? b.top[x] : Math.min(a.top[x], b.top[x]); a.end[x] = Math.max(a.end[x], b.end[x]); }
      a.u = (a.u * a.n + b.u * b.n) / n; a.d = (a.d * a.n + b.d * b.n) / n; a.n = n; a.x1 = Math.max(a.x1, b.x1); a.all = a.x1 - a.x0 + 1;
    }
    return [...out, ...rest].filter(b => b.x1 - b.x0 >= .1 * w && b.n >= .0015 * w * h);
  };
  const pairs = [];
  const upper = joined(true), lower = joined(false);
  for (const f of upper) for (const t of lower) {
    if (f.d < .3 || t.u < .3) continue;
    const both = []; for (let x = Math.max(f.x0, t.x0); x <= Math.min(f.x1, t.x1); x++) if (f.end[x] >= 0 && t.top[x] >= 0) both.push(t.top[x] - f.end[x]);
    if (both.length < .15 * Math.min(f.all, t.all)) continue;
    const gap = mid(both); if (gap < 0 || gap > .45 * h) continue;
    pairs.push({ f, t, score: f.n * f.d * (1 - .6 * f.u) + t.n * t.u * (1 - .6 * t.d) });
  }
  pairs.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const p of pairs) if (kept.length < 2 && kept.every(k => p.f !== k.f && p.t !== k.t && p.score > .35 * kept[0].score && (Math.min(p.f.x1, p.t.x1) < Math.max(k.f.x0, k.t.x0) || Math.max(p.f.x0, p.t.x0) > Math.min(k.f.x1, k.t.x1)))) kept.push(p);
  kept.sort((a, b) => a.f.x0 + a.t.x0 - b.f.x0 - b.t.x0);
  return kept.flatMap(({ f, t }, joint) => [['tibia', t], ['femur', f]].map(([kind, b]) => {
    follow(b, kind === 'femur', pale, wide, w, h);
    let lo = h, hi = 0; for (let x = b.x0; x <= b.x1; x++) if (b.top[x] >= 0) { lo = Math.min(lo, b.top[x]); hi = Math.max(hi, b.end[x]); }
    const mx = .02 * w, space = .03 * h, deep = .06 * h, x = Math.max(0, b.x0 - mx), y = Math.max(0, lo - (kind === 'tibia' ? space : deep));
    return { kind, joint, x, y, w: Math.min(w, b.x1 + mx) - x, h: Math.min(h, hi + (kind === 'tibia' ? deep : space)) - y };
  }));
}
