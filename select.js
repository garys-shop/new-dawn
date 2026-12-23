// Selecting and commanding the way classic strategy games do it. Knows nothing about pictures or rules; the game passes those in.
//   left click = select, drag = box, double click = everybody of that kind on screen, shift = add or remove
//   right click = do it, shift + right click = afterwards · ctrl + number = make a group, number = pick it, twice = go there
export function controls(cv, api) {
  const chosen = new Set(), groups = new Map(), keys = new Set(), mouse = { x: innerWidth / 2, y: innerHeight / 2, on: false, box: null }; let drag = null, pan = null, last = { t: 0 }, lastKey = { t: 0 };
  const set = (list, add = false) => { if (!add) chosen.clear(); for (const o of list) chosen.add(o); api.changed(); };
  const isPerson = (o) => api.people().includes(o), onlyPeople = () => [...chosen].filter(isPerson);
  const box = (d, e) => ({ x0: Math.min(d.x, e.clientX), y0: Math.min(d.y, e.clientY), x1: Math.max(d.x, e.clientX), y1: Math.max(d.y, e.clientY) });
  const inside = (b) => api.people().filter((p) => { const [x, y] = api.spot(p); return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; });
  const command = (e) => { if (api.placing()) return api.cancel(); if (chosen.size) api.order([...chosen], e.clientX, e.clientY, e.shiftKey); };
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); if (e.button === 1) { pan = { x: e.clientX, y: e.clientY }; return e.preventDefault(); } if (e.button === 2 || (e.ctrlKey && e.button === 0)) return command(e); if (e.button) return; if (api.placing()) return api.place(e.clientX, e.clientY, e.shiftKey); drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; mouse.over = e.target === cv; if (pan) { api.slide(pan.x - e.clientX, pan.y - e.clientY); pan = { x: e.clientX, y: e.clientY }; } if (drag && (mouse.box || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5)) mouse.box = box(drag, e); });
  const up = (e) => { pan = null; if (!drag) return; const b = mouse.box; drag = null; mouse.box = null; if (e.type === 'pointercancel') return;
    if (b) { const l = inside(b); if (e.shiftKey) { chosen.forEach((o) => isPerson(o) || chosen.delete(o)); if (l.length) set(l, true); } else set(l); return; }
    const o = api.what(e.clientX, e.clientY), now = performance.now(), twice = o && last.o === o && now - last.t < 350; last = { o, t: now }; if (!o) { if (!e.shiftKey) set([]); return; }
    if (api.built(o)) { const l = [...chosen].filter((b) => api.built(b) && b.type === o.type); if (twice) return set(api.mates(o)); if (e.shiftKey && l.length) return set(l.includes(o) ? l.filter((b) => b !== o) : [...l, o]); }
    if (isPerson(o)) { if (twice) return set(inside({ x0: 0, y0: 0, x1: innerWidth, y1: innerHeight }).filter((p) => !api.kin || api.kin(o, p)), e.shiftKey); if (e.shiftKey) { const l = onlyPeople(); return set(l.includes(o) ? l.filter((p) => p !== o) : [...l, o]); } } set([o]); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); api.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0025)), e.clientX, e.clientY); }, { passive: false });
  document.addEventListener('pointerleave', () => { mouse.on = false; }); addEventListener('blur', () => { keys.clear(); mouse.on = false; });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('keydown', (e) => { if (e.metaKey || e.altKey) return; const top = api.first(e.code); if (top) { if (top !== 'mute') e.preventDefault(); return; } keys.add(e.code); if (e.repeat) return; const now = performance.now(), twice = lastKey.c === e.code && now - lastKey.t < 400; lastKey = { c: e.code, t: now }; const n = /^Digit(\d)$/.exec(e.code)?.[1];
    if (n) { e.preventDefault(); if (e.ctrlKey) { groups.set(n, [...chosen]); return api.changed(); } const l = (groups.get(n) ?? []).filter((o) => api.alive(o)); if (!l.length) return; set(l, e.shiftKey); if (twice) api.center(l); return; }
    if (e.ctrlKey) return; if (e.code === 'Escape') { if (api.placing()) api.cancel(); else if (chosen.size) set([]); else api.key('Escape'); } else if (e.code === 'Space') { e.preventDefault(); if (chosen.size) api.center([...chosen]); } else if (e.code === 'Period') { const l = api.idle(); if (!l.length) return api.none(); const i = l.indexOf([...chosen][0]), p = l[(i + 1) % l.length]; set([p]); api.center([p]); } else if (e.code === 'KeyH') { set([api.home()]); api.center([api.home()]); } else api.key(e.code, e.shiftKey); });
  // The edge of the screen and the arrow keys move the view; call this for every picture
  const scroll = (dt) => { let x = 0, y = 0; if (keys.has('ArrowLeft')) x--; if (keys.has('ArrowRight')) x++; if (keys.has('ArrowUp')) y--; if (keys.has('ArrowDown')) y++; if (mouse.on && !pan) { if (mouse.x < 4) x = -1; if (mouse.x > innerWidth - 5) x = 1; if (mouse.y < 4) y = -1; if (mouse.y > innerHeight - 5) y = 1; } if (x || y) api.slide(x * 900 * dt * (api.pace?.() ?? 1), y * 900 * dt * (api.pace?.() ?? 1)); };
  return { chosen, groups, mouse, set, scroll, group: (o) => [...groups].find(([, l]) => l.includes(o))?.[0] };
}
