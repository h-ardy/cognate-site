// Drawn practice sections with a known OARSI mouse grade. They are drawings, not tissue.
function random(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const LOST = { 3: [0.08, 0.22], 4: [0.28, 0.47], 5: [0.53, 0.72], 6: [0.79, 0.95] };

export function draw(grade, seed, paper, W = 960, H = 480) {
  const R = random(seed * 7919 + 13), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  cv.width = W; cv.height = H;
  const u = (a, b) => a + (b - a) * R(), top = H * u(.24, .32), thick = H * u(.2, .26), bow = H * u(.03, .1), lean = H * u(-.05, .05), p = R() * 6;
  const surf = x => top + bow * (2 * x / W - 1) ** 2 + lean * (x / W - .5) + 3 * Math.sin(x / 90 + p);
  const deep = x => surf(x) + thick * (1 + .07 * Math.sin(x / 130 + p * 2));
  const wobble = Array.from({ length: 200 }, () => R() * 2 - 1), rough = grade === 0 || grade === .5 ? 0 : grade === 1 ? 9 : 7;
  const share = LOST[grade] ? u(...LOST[grade]) : 0, from = share ? u(.02, .98 - share) * W : 0, to = from + share * W;
  const edge = x => {
    let y = surf(x) + rough * (.5 + .5 * wobble[Math.floor(x / 7) % 200]);
    if (share && x > from - 26 && x < to + 26) {
      const s = Math.min(1, Math.max(0, Math.min((x - from + 26) / 40, (to + 26 - x) / 40)));
      y += s * (deep(x) - y - 5 + 4 * wobble[Math.floor(x / 11) % 200]);
    }
    return y;
  };
  const own = `rgb(${u(240, 248)},${u(238, 245)},${u(236, 243)})`; g.fillStyle = paper || own; g.fillRect(0, 0, W, H);
  const area = f => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 3) g.lineTo(x, f(x)); g.lineTo(W, H); g.closePath(); };
  const red = [u(188, 208), u(42, 66), u(62, 88)], pale = [u(212, 224), u(176, 192), u(186, 198)];
  area(edge); g.fillStyle = `rgb(${red})`; g.fill();
  g.save(); area(edge); g.clip();
  const loss = grade === 0 ? 0 : grade === .5 ? u(.4, .6) : grade <= 2 ? u(.1, .35) : u(.25, .6);
  if (loss) for (let x = 0; x < W; x += 3) {
    const y = edge(x), e = y + loss * thick * (.85 + .15 * Math.sin(x / 60 + p)), f = g.createLinearGradient(0, y, 0, e + 14);
    f.addColorStop(0, `rgba(${pale},.95)`); f.addColorStop(.7, `rgba(${pale},.75)`); f.addColorStop(1, `rgba(${pale},0)`);
    g.fillStyle = f; g.fillRect(x, y - 2, 3, e - y + 18);
  }
  for (let i = 0; i < 260; i++) {                  // cells in the cartilage
    const x = R() * W, y = surf(x) + (.12 + .82 * R()) * thick, r = 3 + 4 * (y - surf(x)) / thick;
    g.fillStyle = 'rgba(246,226,230,.8)'; g.beginPath(); g.ellipse(x, y, r * 1.25, r, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(66,28,62,.85)'; g.beginPath(); g.arc(x, y, r * .45, 0, 7); g.fill();
  }
  area(deep); g.fillStyle = `rgb(${u(58, 84)},${u(152, 170)},${u(158, 176)})`; g.fill();
  g.strokeStyle = 'rgba(52,44,92,.55)'; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x <= W; x += 4) g.lineTo(x, deep(x) - thick * .13); g.stroke();
  for (let i = 0; i < 13; i++) {                   // marrow spaces
    const x = R() * W, y = deep(x) + 46 + R() * (H - deep(x) - 40), a = 22 + R() * 46, b = 12 + R() * 22;
    g.fillStyle = 'rgba(238,228,234,.95)'; g.beginPath(); g.ellipse(x, y, a, b, R() * 3, 0, 7); g.fill();
    for (let k = 0; k < 26; k++) { const t = R() * 7, q = Math.sqrt(R()) * .85; g.fillStyle = 'rgba(104,72,132,.7)'; g.beginPath(); g.arc(x + a * q * Math.cos(t), y + b * q * Math.sin(t), 2.4, 0, 7); g.fill(); }
  }
  g.restore();
  if (grade >= 2) for (let i = 0, n = 3 + Math.floor(R() * 4); i < n; i++) {   // clefts
    const x = W * (.05 + .9 * R()), y = edge(x), d = Math.min(thick * u(.22, .38), Math.max(0, deep(x) - y - 6));
    if (d < 12) continue;
    g.fillStyle = 'rgb(243,240,238)'; g.beginPath(); g.moveTo(x - 7, y - 4); g.lineTo(x + 3 + 8 * (R() - .5), y + d); g.lineTo(x + 8, y - 4); g.fill();
  }
  const im = g.getImageData(0, 0, W, H), a = im.data;
  for (let i = 0; i < a.length; i += 4) { const e = (R() - .5) * 16; a[i] += e; a[i + 1] += e; a[i + 2] += e; }
  g.putImageData(im, 0, 0);
  return cv;
}
// One drawn joint: a femur above (a flipped surface) and a tibia below. The sides are drawn to look different, a tilted plateau with
// muscle beside it for medial, and a flat one with a meniscus for lateral. Real sections differ in their own ways.
export function joint(femur, tibia, side, seed) {
  const W = 960, H = 480, M = 130, over = 118, medial = side === 'medial', tilt = medial ? .13 : .01, up = tilt * W / 2, cv = document.createElement('canvas'), g = cv.getContext('2d'), R = random(seed * 31 + 7);
  cv.width = W + 2 * M; cv.height = 2 * (H - over) - 60;
  const paper = g.fillStyle = 'rgb(244,241,239)', T = cv.height; g.fillRect(0, 0, cv.width, T);
  g.save(); g.transform(1, 0, 0, -1, M, H - over - 30); g.drawImage(draw(femur, seed, paper), 0, 0); g.restore();
  g.save(); g.globalCompositeOperation = 'darken'; g.transform(1, -tilt, 0, 1, M, T - H + over + up - 30); g.drawImage(draw(tibia, seed + 500, paper), 0, 0); g.restore();
  if (medial) for (let x = 4; x < M - 34; x += 24) for (let y = -10 - 20 * R(); y < T; y += 30) { g.fillStyle = `rgb(${96 + 30 * R()},${188 + 20 * R()},${190 + 20 * R()})`; g.beginPath(); g.ellipse(x + 8, y + 12, 10, 13, R(), 0, 7); g.fill(); }
  else { const x = W + M + 60, y = T * .5; g.fillStyle = 'rgb(150,196,204)'; g.beginPath(); g.moveTo(x - 210, y); g.quadraticCurveTo(x - 60, y - 34, x + 70, y - 70); g.lineTo(x + 70, y + 60); g.quadraticCurveTo(x - 60, y + 22, x - 210, y); g.fill();
    g.fillStyle = 'rgba(74,60,110,.7)'; for (let k = 0; k < 60; k++) { const u = R(); g.beginPath(); g.arc(x - 120 + 180 * u, y + (R() - .5) * (20 + 80 * u), 2.2, 0, 7); g.fill(); } }
  return cv;
}
// 15 joints, so 30 surfaces: the first 9 joints come with their drawn grades and side, the last 6 are left to grade.
const G = [0, 3, 1, 5, .5, 2, 6, 4, 0, 2, 4, 1, 3, .5, 6, 5, 2, 0, 1, 4, 0, 6, .5, 3, 2, 5, 3, 1, 6, 4], S = 'MLLMLMMLMLMMLLM';
export const SET = [...S].map((s, i) => ({ tibia: G[2 * i], femur: G[2 * i + 1], side: s === 'M' ? 'medial' : 'lateral', seed: i + 1, given: i < 9 }));
