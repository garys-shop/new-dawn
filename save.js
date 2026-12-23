// Keeps matches in this browser, so you can go on tomorrow: one for the story, one for free play. The whole state is stored as it is; nothing leaves the computer.
let db = null; const base = new Promise((ok, no) => { const r = indexedDB.open('new-dawn', 1); r.onupgradeneeded = () => r.result.createObjectStore('match'); r.onsuccess = () => ok(db = r.result); r.onerror = () => no(r.error); }); base.catch(() => { /* private window: nothing is kept */ });
const ask = (mode, fn) => new Promise((ok, no) => { const t = db.transaction('match', mode), r = fn(t.objectStore('match')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
export const VERSION = 13, slot = (chapter) => (chapter === null ? 'free' : 'story'); // VERSION goes up when an old match cannot be read any more
export const keep = async (state) => { if (!db) return false; try { await ask('readwrite', (s) => s.put(state, slot(state.chapter))); return true; } catch { return false; } }; // copies the state before it returns, so the game can go on
export const wipe = async (chapter) => { try { await base; await ask('readwrite', (s) => s.delete(slot(chapter))); } catch { /* nothing kept */ } };
export const last = async (name) => { try { await base; const s = await ask('readonly', (s) => s.get(name)); return s?.version === VERSION ? s : null; } catch { return null; } };
