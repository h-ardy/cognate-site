// Finds the pictures in a folder, a drop or a file choice. Files are only listed here, and opened one at a time later.
const PICTURE = /\.(jpe?g|jfif|png|webp|gif|bmp|avif|heic|heif|tiff?)$/i, SCANNER = /\.(svs|ndpi|ndpis|scn|mrxs|vsi|ets|czi|lif|nd2|bif|vms|vmu|oir|oib|oif|zvi|qptiff|afi)$/i;
export const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;   // 2 comes before 10
const steps = (a, b) => { const x = a.split('/'), y = b.split('/'); for (let i = 0; i < Math.min(x.length, y.length); i++) { const deep = (x.length > i + 1) - (y.length > i + 1), d = deep || byName(x[i], y[i]); if (d) return d; } return x.length - y.length || (a < b ? -1 : a > b ? 1 : 0); };   // a folder's own pictures, then its subfolders

export async function fromHandle(dir, at = dir.name, out = []) {
  for await (const h of dir.values()) {
    const path = `${at}/${h.name}`; if (h.name.startsWith('.')) continue;
    if (h.kind === 'directory') await fromHandle(h, path, out);
    else if (wanted(h.name)) { try { out.push({ path, file: await h.getFile() }); } catch { out.push({ path, file: null }); } } else out.push({ path, file: null, other: true });
  }
  return out;
}
export async function fromEntry(e, out = []) {      // a folder dropped on a browser with no folder handles
  if (e.name.startsWith('.')) return out;
  if (e.isFile) { const path = e.fullPath.replace(/^\//, ''); await new Promise(ok => e.file(file => { out.push({ path, file }); ok(); }, () => { out.push({ path, file: null }); ok(); })); return out; }
  const r = e.createReader(); for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)).catch(() => []); if (!some.length) return out; for (const x of some) await fromEntry(x, out); }   // it hands over 100 at a time
}
export const fromList = files => [...files].map(file => ({ path: file.webkitRelativePath || file.name, file }));
const wanted = n => PICTURE.test(n) || SCANNER.test(n);
export function sort(found) {                      // pictures to try, files that cannot be opened and why, and how many are not pictures at all
  const good = [], bad = []; let other = 0;
  for (const f of found) {
    const name = f.path.split('/').pop(); if (f.path.split('/').some(s => s.startsWith('.')) || /^(thumbs\.db|desktop\.ini)$/i.test(name)) continue;
    if (SCANNER.test(name)) bad.push({ path: f.path, why: 'Slide scanner file' });
    else if (f.other || !PICTURE.test(name) && !/^image\//.test(f.file?.type || '')) other++;
    else if (!f.file) bad.push({ path: f.path, why: 'Could not be read' }); else good.push(f);
  }
  return { good: good.sort((a, b) => steps(a.path, b.path)), bad, other };
}
export const why = path => /\.tiff?$/i.test(path) ? 'TIFF this browser cannot read' : /\.hei[cf]$/i.test(path) ? 'HEIC this browser cannot read' : 'Damaged, too small, or not a picture';
export const rel = path => path.includes('/') ? path.slice(path.indexOf('/') + 1) : path;   // where it sits inside the folder, so a renamed folder still matches
export async function print(file) {                // tells one picture from another: its size, and its first and last 64 KB
  const n = 65536, ends = await new Blob([file.slice(0, n), file.slice(Math.max(n, file.size - n))]).arrayBuffer(), a = new Uint8Array(ends);
  if (globalThis.crypto?.subtle) return `${file.size}-${[...new Uint8Array(await crypto.subtle.digest('SHA-256', ends))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('')}`;
  let h = 5381; for (const b of a) h = (Math.imul(h, 33) ^ b) >>> 0; return `${file.size}-${h}`;
}
