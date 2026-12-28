// Learns one scorer's grades from the numbers reader.js makes. Ridge regression on the grade's place in the scale.
// Every setting is picked by leaving one graded surface out at a time, and so is the agreement shown on the page.
const STRENGTHS = [0.01, 0.03, 0.1, 0.3, 1, 3, 10];
export const FIRST = 10, KINDS = 3;                // grades needed, and how many different ones, before it suggests

function invert(A, n) {                            // Gauss-Jordan with row swaps; A is n by n and is not kept
  const M = Float64Array.from(A), I = new Float64Array(n * n);
  for (let i = 0; i < n; i++) I[i * n + i] = 1;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[p * n + c])) p = r;
    if (p !== c) for (let j = 0; j < n; j++) for (const X of [M, I]) { const t = X[c * n + j]; X[c * n + j] = X[p * n + j]; X[p * n + j] = t; }
    const d = 1 / M[c * n + c];
    for (let j = 0; j < n; j++) { M[c * n + j] *= d; I[c * n + j] *= d; }
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = M[r * n + c]; if (!f) continue;
      for (let j = 0; j < n; j++) { M[r * n + j] -= f * M[c * n + j]; I[r * n + j] -= f * I[c * n + j]; }
    }
  }
  return I;
}
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const clamp = (v, top) => Math.min(top, Math.max(0, Math.round(v)));

// graded: [{ numbers, rank }]. top: the highest rank on the scale. Returns null until there is enough to learn from.
export function learn(graded, top) {
  const n = graded.length;
  if (n < FIRST || new Set(graded.map(g => g.rank)).size < Math.min(KINDS, top + 1)) return null;
  const D = graded[0].numbers.length, mu = new Float64Array(D), sd = new Float64Array(D);
  for (const g of graded) for (let j = 0; j < D; j++) mu[j] += g.numbers[j] / n;
  for (const g of graded) for (let j = 0; j < D; j++) sd[j] += (g.numbers[j] - mu[j]) ** 2 / n;
  for (let j = 0; j < D; j++) sd[j] = Math.sqrt(sd[j]) + 1e-6;
  const scaled = x => { const o = new Float64Array(D); for (let j = 0; j < D; j++) o[j] = (x[j] - mu[j]) / sd[j]; return o; };
  const X = graded.map(g => scaled(g.numbers)), t = graded.map(g => g.rank), c = mean(t);
  const K = X.map(a => X.map(b => dot(a, b) / D)), rows = K.map(mean), all = mean(rows);
  const P = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P[i * n + j] = K[i][j] - rows[i] - rows[j] + all;
  let best = null;
  for (const a of STRENGTHS) {
    const lam = a * n / 10, A = Float64Array.from(P); for (let i = 0; i < n; i++) A[i * n + i] += lam;
    const inv = invert(A, n), w = new Float64Array(n), left = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) w[i] += inv[i * n + j] * (t[j] - c);
    for (let i = 0; i < n; i++) {
      // P inv = I - lam inv, so the fit is t - lam w and its own weight is 1 - lam inv(i,i) + 1/n
      const own = 1 - lam * inv[i * n + i] + 1 / n;
      left.push(t[i] - lam * w[i] / (1 - own + 1e-9));
    }
    const err = mean(left.map((p, i) => (p - t[i]) ** 2));
    if (!best || err < best.err) best = { err, w, left };
  }
  const wm = mean([...best.w]);
  const predict = numbers => {
    const x = scaled(numbers); let s = c;
    for (let i = 0; i < n; i++) s += (dot(x, X[i]) / D - rows[i]) * (best.w[i] - wm);
    return s;
  };
  const near = numbers => {                        // graded surfaces that look most alike
    const x = scaled(numbers), nx = Math.sqrt(dot(x, x));
    return X.map((y, i) => [dot(x, y) / (nx * Math.sqrt(dot(y, y)) + 1e-9), i]).sort((a, b) => b[0] - a[0]).map(v => v[1]);
  };
  const hidden = best.left.map(p => clamp(p, top));
  const guess = t.map((_, i) => clamp(median(t.filter((_, j) => j !== i)), top));
  const miss = p => mean(p.map((v, i) => Math.abs(v - t[i])));
  const count = (p, k) => p.filter((v, i) => Math.abs(v - t[i]) <= k).length;
  const check = { n, same: count(hidden, 0), close: count(hidden, 1), guessClose: count(guess, 1), miss: miss(hidden), guessMiss: miss(guess) };
  return { suggest: x => { const raw = predict(x); return { raw, rank: clamp(raw, top) }; }, near, check, useful: check.miss < check.guessMiss, n };
}

// Medial or lateral, learned from the joints whose side is known. known: [{ numbers, medial }]. Null until there is enough and it
// gets at least four in five right when each one is hidden in turn.
export const SIDES = 3;                            // joints of each side needed first
export function learnSide(known) {
  const n = known.length, med = known.filter(k => k.medial).length; if (med < SIDES || n - med < SIDES) return null;
  const D = known[0].numbers.length, mu = new Float64Array(D), sd = new Float64Array(D);
  for (const k of known) for (let j = 0; j < D; j++) mu[j] += k.numbers[j] / n;
  for (const k of known) for (let j = 0; j < D; j++) sd[j] += (k.numbers[j] - mu[j]) ** 2 / n;
  const scaled = x => { const o = new Float64Array(D); for (let j = 0; j < D; j++) o[j] = (x[j] - mu[j]) / (Math.sqrt(sd[j]) + 1e-6); return o; };
  const X = known.map(k => scaled(k.numbers)), y = known.map(k => k.medial ? 1 : -1), A = new Float64Array(n * n), w = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) A[i * n + j] = dot(X[i], X[j]) / D + 1 + (i === j ? .03 * n : 0);
  const inv = invert(A, n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) w[i] += inv[i * n + j] * y[j];
  const right = y.filter((v, i) => (v - w[i] / inv[i * n + i]) * v > 0).length;
  if (right < .8 * n) return null;
  return { right, n, score: x => { const s = scaled(x); let o = 0; for (let i = 0; i < n; i++) o += w[i] * (dot(s, X[i]) / D + 1); return o; } };
}

// The side written in file names: words such as medial or MTP, or a lone M or L. A lone letter counts only when the set has both
// M and L and no lone R or F, because it could mean left and right, or male and female.
export function sidesFromNames(names) {
  const stem = names.map(n => n.replace(/\.[^.]+$/, '')), word = (s, a) => new RegExp(`(?<![a-z])(${a})(?![a-z])`, 'i').test(s), lone = (s, c) => new RegExp(`(?<![A-Za-z])${c}\\d?(?![A-Za-z0-9])`).test(s);
  const letters = ['M', 'L'].every(c => stem.some(s => lone(s, c))) && !['R', 'F'].some(c => stem.some(s => lone(s, c)));
  return stem.map(s => {
    let m = word(s, 'medial|med|mtp|mfc'), l = word(s, 'lateral|lat|ltp|lfc'); if (!m && !l && letters) { m = lone(s, 'M'); l = lone(s, 'L'); }
    return m === l ? null : m ? 'medial' : 'lateral';
  });
}
