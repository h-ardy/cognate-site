// Cognate Lite picture reader. Runs in a worker, on this computer only.
// Turns one boxed surface into 384 numbers with the first three blocks of ResNet-18 (timm/resnet18.a1_in1k, Apache-2.0), a network trained
// on everyday photos (ImageNet). It has never seen a graded knee: grades are learned later, in learn.js.
const W = 448, H = 224, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let net = null;

function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n, layers = {};
  for (const l of head.layers) {
    const size = l.in * l.k * l.k;
    const scale = new Float32Array(buf, base + l.at, l.out), bias = new Float32Array(buf, base + l.at + 4 * l.out, l.out);
    const q = new Uint8Array(buf, base + l.at + 8 * l.out), w = new Float32Array(l.out * size);
    for (let i = 0; i < w.length; i++) {           // 12 bits each, two in three bytes
      const b = (i >> 1) * 3, v = i & 1 ? (q[b + 1] >> 4) | (q[b + 2] << 4) : q[b] | ((q[b + 1] & 15) << 8);
      w[i] = (v - 2048) * scale[Math.floor(i / size)];
    }
    layers[l.name] = { ...l, w, bias };
  }
  return layers;
}

// Same as Pillow's bilinear resize: a triangle filter widened by the shrink factor, one axis at a time.
function weights(from, to) {
  const s = from / to, r = Math.max(1, s), out = [];
  for (let i = 0; i < to; i++) {
    const c = (i + 0.5) * s, a = Math.max(0, Math.floor(c - r + 0.5)), b = Math.min(from, Math.floor(c + r + 0.5));
    const w = new Float64Array(b - a); let sum = 0;
    for (let x = a; x < b; x++) sum += w[x - a] = Math.max(0, 1 - Math.abs((x + 0.5 - c) / r));
    for (let x = 0; x < w.length; x++) w[x] /= sum;
    out.push([a, w]);
  }
  return out;
}
const byte = v => v < 0 ? 0 : v > 255 ? 255 : Math.floor(v + 0.5);

function prepare(px, w, h) {                       // px: RGBA bytes of the boxed surface
  const mid = new Uint8Array(W * h * 3), cx = weights(w, W), cy = weights(h, H), x = new Float32Array(3 * W * H);
  for (let y = 0; y < h; y++) for (let i = 0; i < W; i++) {
    const [a, k] = cx[i];
    for (let c = 0; c < 3; c++) {
      let s = 0; for (let j = 0; j < k.length; j++) s += px[(y * w + a + j) * 4 + c] * k[j];
      mid[(y * W + i) * 3 + c] = byte(s);
    }
  }
  for (let y = 0; y < H; y++) {
    const [a, k] = cy[y];
    for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let j = 0; j < k.length; j++) s += mid[((a + j) * W + i) * 3 + c] * k[j];
      x[c * W * H + y * W + i] = (byte(s) / 255 - MEAN[c]) / STD[c];
    }
  }
  return { d: x, c: 3, h: H, w: W };
}

function conv(x, l) {
  const { k, stride: st, pad: p, w, bias } = l, iw = x.w + 2 * p, ih = x.h + 2 * p;
  let src = x.d;
  if (p) {
    src = new Float32Array(x.c * iw * ih);
    for (let c = 0; c < x.c; c++) for (let y = 0; y < x.h; y++)
      src.set(x.d.subarray((c * x.h + y) * x.w, (c * x.h + y + 1) * x.w), (c * ih + y + p) * iw + p);
  }
  const ow = Math.floor((iw - k) / st) + 1, oh = Math.floor((ih - k) / st) + 1, d = new Float32Array(l.out * ow * oh);
  for (let o = 0; o < l.out; o++) {
    const at = o * ow * oh; d.fill(bias[o], at, at + ow * oh);
    for (let c = 0; c < l.in; c++) {
      const f = (o * l.in + c) * k * k, plane = c * iw * ih;
      if (k === 3) row3(src, plane, iw, d, at, ow, oh, st, w, f);
      else if (k === 1) {
        const a = w[f];
        for (let y = 0, q = at; y < oh; y++) for (let i = 0, s = plane + y * st * iw; i < ow; i++, s += st) d[q++] += a * src[s];
      } else for (let j = 0; j < k; j++) for (let m = 0; m < k; m++) {
        const a = w[f + j * k + m];
        for (let y = 0, q = at; y < oh; y++) for (let i = 0, s = plane + (y * st + j) * iw + m; i < ow; i++, s += st) d[q++] += a * src[s];
      }
    }
  }
  return { d, c: l.out, h: oh, w: ow };
}
function row3(src, plane, iw, d, at, ow, oh, st, w, f) {
  const a = w[f], b = w[f + 1], c = w[f + 2], e = w[f + 3], g = w[f + 4], h = w[f + 5], m = w[f + 6], n = w[f + 7], r = w[f + 8];
  for (let y = 0, q = at; y < oh; y++) {
    let s = plane + y * st * iw, t = s + iw, u = t + iw;
    for (let i = 0; i < ow; i++, s += st, t += st, u += st)
      d[q++] += a * src[s] + b * src[s + 1] + c * src[s + 2] + e * src[t] + g * src[t + 1] + h * src[t + 2] + m * src[u] + n * src[u + 1] + r * src[u + 2];
  }
}
const relu = x => { const d = x.d; for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0; return x; };
function pool(x) {                                 // 3 by 3 maximum, step 2, edge 1
  const w = Math.floor((x.w - 1) / 2) + 1, h = Math.floor((x.h - 1) / 2) + 1, d = new Float32Array(x.c * w * h);
  for (let c = 0; c < x.c; c++) for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    let m = -Infinity;
    for (let b = Math.max(0, 2 * y - 1); b <= Math.min(x.h - 1, 2 * y + 1); b++)
      for (let a = Math.max(0, 2 * i - 1); a <= Math.min(x.w - 1, 2 * i + 1); a++) m = Math.max(m, x.d[(c * x.h + b) * x.w + a]);
    d[(c * h + y) * w + i] = m;
  }
  return { d, c: x.c, h, w };
}
function means(x, out, at) {
  const n = x.w * x.h;
  for (let c = 0; c < x.c; c++) { let s = 0; for (let i = 0; i < n; i++) s += x.d[c * n + i]; out[at + c] = s / n; }
  return at + x.c;
}

export function read(layers, px, w, h) {
  let x = pool(relu(conv(prepare(px, w, h), layers.stem))), at = 0;
  const out = new Float32Array(384);
  for (let L = 1; L < 4; L++) {
    for (let B = 0; B < 2; B++) {
      const p = `layer${L}.${B}`, y = conv(relu(conv(x, layers[p + '.a'])), layers[p + '.b']);
      const s = layers[p + '.d'] ? conv(x, layers[p + '.d']) : x;
      for (let i = 0; i < y.d.length; i++) y.d[i] += s.d[i];
      x = relu(y);
    }
    if (L > 1) at = means(x, out, at);
  }
  return out;
}
export { unpack, prepare };

if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = ({ data }) => {
  if (data.weights) { net = unpack(data.weights); return; }
  try { postMessage({ id: data.id, numbers: read(net, new Uint8ClampedArray(data.px), data.w, data.h) }); }
  catch (e) { postMessage({ id: data.id, error: String(e && e.message || e) }); }
};
