// Arrows, lines, outlines and text drawn over a picture. Points are in picture pixels, so marks stay put at any zoom.
const COLOR = '#FFD60A', EDGE = 'rgba(20,20,19,.75)';
const font = m => `600 ${m.size}px 'Host Grotesk', system-ui, sans-serif`;
export function drawMark(g, m, picked) {
  g.save(); g.lineCap = g.lineJoin = 'round'; const p = m.points, w = m.width;
  if (m.kind === 'text') {
    g.font = font(m); g.textBaseline = 'top'; g.lineWidth = m.size / 5; g.strokeStyle = EDGE; g.strokeText(m.text, ...p[0]); g.fillStyle = COLOR; g.fillText(m.text, ...p[0]);
    if (picked) { const b = bounds(g, m); g.strokeStyle = COLOR; g.lineWidth = m.size / 12; g.strokeRect(b.x - m.size / 4, b.y - m.size / 5, b.w + m.size / 2, b.h + m.size / 3); }
    return g.restore();
  }
  const line = () => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (m.kind === 'outline') g.closePath(); };
  const head = grow => {
    const [a, b] = p, t = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 5.5 * w + grow; g.beginPath(); g.moveTo(b[0] + grow * Math.cos(t), b[1] + grow * Math.sin(t));
    for (const s of [2.65, -2.65]) g.lineTo(b[0] + L * Math.cos(t + s), b[1] + L * Math.sin(t + s)); g.closePath();
  };
  line(); g.strokeStyle = EDGE; g.lineWidth = w * (picked ? 3.4 : 2); g.stroke(); if (m.kind === 'arrow') { head(w * .8); g.fillStyle = EDGE; g.fill(); }
  line(); g.strokeStyle = COLOR; g.lineWidth = w; g.stroke(); if (m.kind === 'arrow') { head(0); g.fillStyle = COLOR; g.fill(); }
  g.restore();
}
function bounds(g, m) { g.save(); g.font = font(m); const w = g.measureText(m.text).width; g.restore(); return { x: m.points[0][0], y: m.points[0][1], w, h: m.size }; }
function away([x, y], [a, b], [c, d]) { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); }
export function hitMark(g, marks, at, reach) {     // the topmost mark under a point, or -1
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i], p = m.points;
    if (m.kind === 'text') { const b = bounds(g, m); if (at[0] > b.x - reach && at[0] < b.x + b.w + reach && at[1] > b.y - reach && at[1] < b.y + b.h + reach) return i; continue; }
    for (let k = m.kind === 'outline' ? 0 : 1; k < p.length; k++) if (away(at, p[k ? k - 1 : p.length - 1], p[k]) < reach + m.width) return i;
  }
  return -1;
}
export const describe = m => m.kind === 'text' ? `text "${m.text}" at ${m.points[0].map(Math.round).join(' ')}`
  : m.kind === 'outline' ? `outline of ${m.points.length} points around ${[0, 1].map(k => Math.round(m.points.reduce((s, p) => s + p[k], 0) / m.points.length)).join(' ')}`
  : `${m.kind} from ${m.points[0].map(Math.round).join(' ')} to ${m.points[1].map(Math.round).join(' ')}`;
