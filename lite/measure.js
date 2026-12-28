// Measures one surface by fixed rules, with no trained model: how deep and how far along the stain is lost, and how far along the
// cartilage is thin. px is the box with the joint space on top. Depth runs from the surface to the bone edge, because the tidemark
// cannot be found reliably. Returns null where the edges cannot be seen.
export const WIDE = 640;                           // boxes are shrunk to this width before measuring
const STRONG = .85, PALE = .5, SOME = .2, WORN = .25;   // a surface's own strong stain; under half of it is pale; a fifth of the depth pale counts as stain loss; under a quarter of its thickness left is worn
const mid = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : NaN; };
const at = (a, q) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
function smooth(v, r) { return v.map((_, i) => mid(v.slice(Math.max(0, i - r), i + r + 1).filter(x => !isNaN(x)))); }
function fill(v) {                                 // straight lines over the gaps
  const o = [...v], k = o.map((x, i) => isNaN(x) ? -1 : i).filter(i => i >= 0); if (!k.length) return o;
  for (let i = 0, j = 0; i < o.length; i++) if (isNaN(o[i])) { while (j < k.length && k[j] < i) j++; const a = k[j - 1], b = k[j]; o[i] = a == null ? o[b] : b == null ? o[a] : o[a] + (o[b] - o[a]) * (i - a) / (b - a); }
  return o;
}
function curve(X, Y) {                             // least squares parabola, or a straight line when the columns are close together
  const n = X.at(-1) - X[0] > .4 ? 3 : 2, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  X.forEach((x, i) => { for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) A[r][c] += x ** (r + c); A[r][n] += Y[i] * x ** r; } });
  for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  return x => A.reduce((s, row, r) => s + row[n] / row[r] * x ** r, 0);
}
export function measure(px, w, h) {
  const n = w * h, stain = new Float32Array(n), kind = new Uint8Array(n), lum = new Uint32Array(256);   // kind: 0 bone or other tissue, 1 cartilage, 2 open space
  for (let i = 0; i < n; i++) lum[Math.min(px[4 * i], px[4 * i + 1], px[4 * i + 2])]++;
  let paper = 255; for (let s = 0; paper > 0 && (s += lum[paper]) < n * .02; paper--);
  for (let i = 0; i < n; i++) {
    const r = px[4 * i], g = px[4 * i + 1], b = px[4 * i + 2], lo = Math.min(r, g, b), hi = Math.max(r, g, b);
    if (lo > .86 * paper && hi - lo < 28) { kind[i] = 2; continue; }
    kind[i] = r > .9 * g ? 1 : 0; stain[i] = r > 60 ? Math.max(0, (r - g) / r) : -1;   // red against green; -1 is a dark cell, which says nothing
  }
  const red = []; for (let i = 0; i < n; i += 3) if (stain[i] > .3) red.push(stain[i]); if (red.length < n * .003) return null;
  // Joint space is the open space joined to the top of the box. White inside the bone is marrow, and white inside cartilage is a cell.
  const space = new Uint8Array(n), todo = []; for (let x = 0; x < w; x++) if (kind[x] === 2) { space[x] = 1; todo.push(x); } if (!todo.length) return null;
  while (todo.length) { const i = todo.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && kind[j] === 2 && !space[j]) { space[j] = 1; todo.push(j); } }
  for (let i = 0; i < n; i++) if (kind[i] === 2 && !space[i]) kind[i] = 0;
  const gap = Math.max(5, Math.round(.07 * h)), top = Array(w).fill(NaN), end = Array(w).fill(NaN);
  for (let x = 0; x < w; x++) {                    // each column: the longest stretch of cartilage, small gaps (cells, pale bands) allowed
    let best = null, a = -1, z = -1, c = 0, k = 0; const close = () => { if (a >= 0 && (!best || k > best.k)) best = { a, z, k }; a = -1; c = k = 0; };
    for (let y = 0; y < h; y++) {
      let m = 0, q = 0, s = 0, o = 0; for (let d = -2; d <= 2; d++) { const u = x + d; if (u < 0 || u >= w) continue; const i = y * w + u; m += kind[i] === 1; o += kind[i] === 2; s += Math.max(0, stain[i]); q++; }
      if (o > .6 * q && a >= 0 && k > .02 * h && y - z > 2 && kind[Math.min(h - 1, y + 4) * w + x] === 2 && kind[Math.min(h - 1, y + 9) * w + x] === 2) { close(); continue; }
      if (m > .5 * q) { if (a < 0) a = y; z = y; k += .15 + s / q; } else if (a >= 0 && y - z > gap) close();
    } close();
    if (best && best.k >= .008 * h) { top[x] = best.a; end[x] = best.z; }
  }
  // Marrow can look like cartilage. A curve through the bone edge of the sure columns, whose strong stain meets joint space, tells them apart.
  const sure = [], firm = new Uint8Array(w); for (let x = 0; x < w; x++) if (top[x] >= 0 && end[x] - top[x] > .05 * h) { let y = Math.round(top[x]), k = 0; while (y > 0 && k < .03 * h && kind[y * w + x] !== 2) { y--; k++; } if (kind[y * w + x] !== 2) continue; let c = 0; for (let v = Math.round(top[x]); v <= end[x]; v++) c += stain[v * w + x] > .3; if (c > .02 * h) { firm[x] = 1; sure.push(x); } }
  if (sure.length < .05 * w) return null; const line = curve(sure.map(x => x / w), sure.map(x => end[x])), bone = x => line(x / w);
  for (let x = 0; x < w; x++) if (!firm[x] && (top[x] > bone(x) || end[x] > bone(x) + .06 * h)) top[x] = end[x] = NaN;
  const got = top.map((v, x) => isNaN(v) ? -1 : x).filter(x => x >= 0); if (got.length < .06 * w) return null;
  const from = got[0], to = got.at(-1) + 1, floor = fill(smooth(end.map((v, x) => v - bone(x)), Math.round(.025 * w))).map((v, x) => v + bone(x)), surf = Array(w).fill(NaN);
  for (let x = 0; x < w; x++) {
    let y = Math.round(isNaN(top[x]) ? floor[x] : top[x]), miss = 0, last = y;
    for (; y >= 0 && miss < 4; y--) if (kind[y * w + x] === 2) miss++; else { miss = 0; last = y; } surf[x] = last;
  }
  const face = smooth(surf, 2), thick = face.map((y, x) => Math.max(0, floor[x] - y)), full = at(thick.slice(from, to), .95); if (!(full > 8)) return null;
  const bin = (x, d) => { const y = Math.round(face[x] + d * (floor[x] - face[x])), s = []; for (let k = -8; k <= 8; k += 2) for (let j = -1; j <= 1; j++) { const q = x + k, v = y + j; if (q >= 0 && q < w && v >= 0 && v < h && stain[v * w + q] >= 0) s.push(stain[v * w + q]); } return s.length ? at(s, .75) : NaN; };   // the stain between the cells
  const cols = []; for (let x = from; x < to; x++) cols.push(Array.from({ length: 20 }, (_, k) => thick[x] < .12 * full ? 0 : bin(x, (k + .5) / 20)));
  const own = at(cols.flat().filter(v => v > 0), STRONG); if (!(own > .2)) return null;
  const share = smooth(cols.map(c => { const g = c.filter(v => !isNaN(v)); return g.length ? g.filter(v => v < PALE * own).length / g.length : NaN; }), 3), some = share.filter(d => d >= SOME), T = thick.slice(from, to), n2 = T.length;
  // along: share of the surface with stain loss. depth: how much of the depth is pale there. worn: share of the surface worn thin.
  return { along: some.length / n2, depth: some.length ? mid(some) : 0, worn: T.filter(t => t < WORN * full).length / n2, share, from, to, face, floor };
}
