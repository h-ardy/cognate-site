// Keeps progress in this browser: grades, reasons, notes, boxes and marks. Pictures are never copied into it.
let base = null, held = null;
const db = () => base ||= new Promise((ok, no) => { const r = indexedDB.open('cognate-lite', 1); r.onupgradeneeded = () => r.result.createObjectStore('sets', { keyPath: 'id' }); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = r.onblocked = () => no(r.error); });
const run = async (mode, act) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('sets', mode), r = act(t.objectStore('sets')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
export async function works() { try { await run('readonly', s => s.count()); return true; } catch { base = null; return false; } }
export const all = async () => { try { return (await run('readonly', s => s.getAll())).sort((a, b) => b.when - a.when); } catch { return []; } };
export const put = rec => run('readwrite', s => s.put(rec));
export const drop = id => run('readwrite', s => s.delete(id));
export async function hold(id) {                   // one tab at a time, so two tabs never write over each other
  free(); if (!navigator.locks) return true;
  try { return await new Promise(ok => navigator.locks.request(`cognate-lite-${id}`, { ifAvailable: true }, l => { ok(!!l); return l && new Promise(done => { held = done; }); }).catch(() => ok(true))); } catch { return true; }
}
export function free() { held?.(); held = null; }
