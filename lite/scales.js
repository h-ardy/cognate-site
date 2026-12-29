// Scoring scales: the OARSI mouse scale, and any a person makes. Made ones are kept in this browser, and can be saved as a small file.
const words = {
  '0': 'Normal cartilage', '0.5': 'Safranin O loss, structure intact', '1': 'Small fibrillations, no cartilage lost',
  '2': 'Clefts just below the surface layer, some surface lost', '3': 'Clefts or erosion to calcified cartilage, under 25% of the surface',
  '4': 'Clefts or erosion to calcified cartilage, 25 to 50% of the surface', '5': 'Clefts or erosion to calcified cartilage, 50 to 75% of the surface',
  '6': 'Clefts or erosion to calcified cartilage, over 75% of the surface',
};
export const OARSI = { id: 'oarsi', name: 'OARSI mouse', where: 'knee', ordered: true, regions: [], grades: ['0', '0.5', '1', '2', '3', '4', '5', '6'].map(value => ({ value, label: words[value] })) };
// Version 0.5.0 had a sheet with five scores. It is gone, and this keeps sets graded on it opening and exporting, with the grade values and no wording.
const five = [['oarsi', 'OARSI', OARSI.grades.map(g => g.value)], ['structure', 'Structure', 12], ['tidemark', 'Tidemark', 4], ['safo', 'Saf-O', 9], ['hypertrophic', 'Hypertrophic', 3]]
  .map(([key, name, v], n) => ({ key, name, sum: n > 0, grades: (Array.isArray(v) ? v : [...Array(v).keys()].map(String)).map(value => ({ value, label: '' })) }));
export const OLD = { id: 'griffin', name: 'Earlier five-score sheet', where: 'knee', ordered: true, regions: [], parts: five, grades: five.flatMap(p => p.grades) };
export const READY = [OARSI];
export const partsOf = s => s.parts || [{ key: s === OARSI ? 'oarsi' : 'own', name: '', grades: s.grades }];
export const PLACES = { knee: 'knee surfaces', whole: 'whole picture', regions: 'own regions' }, KIND = 'cognate-lite-scale';
export const list = s => s.grades.map(g => g.value);
const text = (v, most) => typeof v === 'string' || typeof v === 'number' ? String(v).trim().replace(/\s+/g, ' ').slice(0, most) : '';

// Checks a scale from the form or from a file. Throws words a person can act on.
export function clean(raw) {
  const name = text(raw && raw.name, 60), grades = (Array.isArray(raw && raw.grades) ? raw.grades : []).map(g => ({ value: text(g && g.value, 12), label: text(g && g.label, 90) })).filter(g => g.value || g.label);
  const ordered = raw.ordered !== false, where = raw.where, v = grades.map(g => g.value), num = v.map(Number);
  if (!name) throw Error('Give the scale a name.');
  if (v.some(x => !x)) throw Error('Every grade needs a value.');
  if (v.length < 2 || v.length > 24) throw Error('A scale needs 2 to 24 grades.');
  if (new Set(v).size < v.length) throw Error('Two grades have the same value.');
  if (ordered && num.every(n => !isNaN(n)) && !(num.every((n, i) => !i || n > num[i - 1]) || num.every((n, i) => !i || n < num[i - 1]))) throw Error('Put the grades in order.');
  if (!Object.hasOwn(PLACES, where)) throw Error('Pick what you score.');
  const regions = where === 'regions' ? [...new Set((Array.isArray(raw.regions) ? raw.regions : []).map(r => text(r, 40)).filter(Boolean))] : [];
  if (where === 'regions' && (!regions.length || regions.length > 12)) throw Error('Name 1 to 12 regions.');
  return { name, where, ordered, regions, grades };
}
export const plain = s => ({ name: s.name, where: s.where, ordered: s.ordered, regions: s.regions, grades: s.grades });
export const alike = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));
export const layout = s => JSON.stringify([s.where, s.regions]);
export const fits = (a, b) => a.id === b.id && list(a).join('\n') === list(b).join('\n') && a.ordered === b.ordered && layout(a) === layout(b);   // grades given on one still stand on the other

const KEY = 'cognate-lite-scales'; let memory = [];
export function mine() {                           // a browser that blocks storage keeps them until the tab closes
  try { const s = JSON.parse(localStorage.getItem(KEY) || '[]'); memory = s.flatMap(x => { try { return [{ id: String(x.id), ...clean(x) }]; } catch { return []; } }); } catch { /* memory stands */ }
  return memory;
}
const write = all => { memory = all; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* memory stands */ } };
export const taken = (name, id) => [...READY, ...mine()].some(s => s.id !== id && s.name.toLowerCase() === name.toLowerCase());
export function store(s) { const all = [...mine()], n = all.findIndex(x => x.id === s.id); if (n < 0) all.push(s); else all[n] = s; write(all); return s; }
export const drop = id => write(mine().filter(s => s.id !== id));
export const fresh = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export function adopt(raw) {                       // a scale from a file: the same one is reused, a different one with a used name gets a number
  const s = clean(raw); if (alike(s, OARSI)) return OARSI; const have = mine().find(x => alike(x, s)); if (have) return have;
  let name = s.name; for (let n = 2; taken(name); n++) name = `${s.name.slice(0, 54)} (${n})`;
  return store({ id: fresh(), ...s, name });
}
