// Turns what measure.js found into a reason for a grade, in the scoring sheet's terms. It never looks for words that suit a grade:
// supports is false when the numbers point elsewhere, and there is no reason at all where the page measures nothing the grade depends on.
const pct = v => `${5 * Math.round(20 * v)}%`, SLACK = .05;   // the largest miss on made-up sections, in measure.mjs
export function pale(m) { return m.along < .05 ? 'No stain loss measured' : `Stain is under half strength through about ${pct(m.depth)} of the depth, along about ${pct(m.along)} of the surface`; }
export function worn(m) { return m.worn < .05 ? 'No worn-away stretch measured' : `Cartilage is worn to under a quarter of its thickness along about ${pct(m.worn)} of the surface`; }
const within = (v, a, b) => v >= a - SLACK && v <= b + SLACK;
// Some pale stain was measured on every real surface a scorer called normal, so it does not count against a 0.
const normal = m => m.along < .05 ? { text: pale(m), supports: true } : { text: pale(m), supports: null, note: 'Normal surfaces can show this too.' };
export function reason(key, grade, m) {            // { text, supports, note } or null; supports is null when it could go either way
  if (!m) return null; const g = Number(grade), bare = m.worn < .05, clean = m.along < .05;
  if (key === 'safo') {
    if (g === 0) return normal(m); if (clean) return { text: pale(m), supports: false };
    const deep = [3, 4, 7, 8].includes(g), long = g % 2 === 0;
    return { text: pale(m), supports: (deep ? m.depth > .5 - SLACK : m.depth <= .5 + SLACK) && (long ? m.along >= .5 - SLACK : m.along < .5 + SLACK) };
  }
  if (key === 'oarsi') {
    if (g <= 2 && !bare) return { text: worn(m), supports: false };
    if (g === 0) return normal(m);
    if (g === .5) return { text: pale(m), supports: !clean };
    if (g < 3 || g === 3 && bare) return null;     // fibrillation and clefts are not measured
    return { text: worn(m), supports: !bare && within(m.worn, [0, .25, .5, .75][g - 3], [.25, .5, .75, 1][g - 3]) };
  }
  if (key === 'structure') {
    if (g < 8) return bare ? null : { text: worn(m), supports: false };
    if (g > 9) return bare ? { text: worn(m), supports: false } : null;   // the tidemark and the bone plate cannot be told apart
    return { text: worn(m), supports: !bare && (g === 9 ? m.worn >= .5 - SLACK : m.worn < .5 + SLACK) };
  }
  return null;
}
