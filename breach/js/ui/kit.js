/* Tiny DOM kit shared by every app: el, table, tree, tabs, long-press menus. No framework. */
(function (G) {
  'use strict';
  const B = G.BREACH, UI = B.UI = {};
  /** el('div.card#id', {onclick, style:{}, dataset:{}, html, text, any-attr}, ...children) */
  UI.el = function (sel, props, ...kids) {
    const m = sel.match(/^([a-z0-9-]*)((?:[.#][\w-]+)*)$/i); const e = document.createElement(m[1] || 'div'); for (const t of m[2].match(/[.#][\w-]+/g) || []) t[0] === '.' ? e.classList.add(t.slice(1)) : e.id = t.slice(1);
    if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
    for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') { for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : e.style[s] = v[s]; } else if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = v; else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    UI.add(e, kids); return e;
  };
  UI.add = (e, kids) => { for (const k of [].concat(kids)) { if (k == null || k === false) continue; Array.isArray(k) ? UI.add(e, k) : e.append(k.nodeType ? k : String(k)); } return e; };
  UI.clear = e => { while (e.firstChild) e.firstChild.remove(); return e; };
  UI.btn = (label, fn, cls) => UI.el('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', onclick: fn }, label);
  UI.icon = (name, size) => { const s = UI.el('span.ico', { html: B.Icons ? B.Icons.svg(name, size || 16) : '' }); s.style.cssText = `display:inline-grid;place-items:center;width:${size || 16}px;height:${size || 16}px;flex:none`; return s; };
  UI.switch = (on, fn) => { const b = UI.el('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(!!on), onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v, b); } }); b.set = v => b.setAttribute('aria-checked', String(!!v)); return b; };
  /** Right-click on mouse, long-press on touch. fn(x,y,event) */
  UI.menuOn = function (el, fn) {
    let tm = 0, sx = 0, sy = 0; const cancel = () => { clearTimeout(tm); tm = 0; };
    el.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); cancel(); fn(e.clientX, e.clientY, e); });
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; cancel(); tm = setTimeout(() => { tm = 0; UI._lp = Date.now(); fn(sx, sy, e); }, 480); });
    el.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) cancel(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, cancel);
  };
  /** True right after a long-press, so the trailing click can be ignored. */
  UI.justLongPressed = () => Date.now() - (UI._lp || 0) < 700;
  /**
   * Virtual-free but diffing table. cols:[{key,label,w:'1fr'|'80px',get(row),render?(row,cell),num,sort?(row)}]
   * opts:{cols,key(row)->id,onSelect(row),onOpen(row),onMenu(row,x,y),rowClass(row),sort:'key',desc,empty,max}
   * api: .el .set(rows) .selected() .select(id) .sortBy(key)
   */
  UI.table = function (o) {
    const el = UI.el('div.tbl', { tabindex: 0 }), head = UI.el('div.thead'), body = UI.el('div'); el.append(head, body); const tpl = o.cols.map(c => c.w || '1fr').join(' '); head.style.gridTemplateColumns = tpl; let rows = [], sel = null, sort = o.sort || null, desc = !!o.desc; const els = new Map();
    const minw = o.cols.reduce((a, c) => a + (parseInt(c.min || c.w) || 90), 0); head.style.minWidth = body.style.minWidth = minw + 'px';
    const hs = o.cols.map(c => { const h = UI.el('div', { onclick: () => { if (sort === c.key) desc = !desc; else { sort = c.key; desc = !!c.num; } draw(); } }, c.label); if (c.num) h.classList.add('num'); head.append(h); return h; });
    const val = (c, r) => c.get ? c.get(r) : r[c.key];
    function draw() {
      o.cols.forEach((c, i) => { hs[i].textContent = c.label + (sort === c.key ? (desc ? ' ▾' : ' ▴') : ''); });
      let list = rows.slice(); if (sort) { const c = o.cols.find(c => c.key === sort); if (c) { const g = c.sort || (r => val(c, r)); list.sort((a, b) => { const x = g(a), y = g(b); const d = typeof x === 'number' && typeof y === 'number' ? x - y : x instanceof Date ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true, sensitivity: 'base' }); return desc ? -d : d; }); } }
      if (o.max) list = list.slice(0, o.max); const keep = new Set();
      let prev = null; for (const r of list) {
        const id = String(o.key(r)); keep.add(id); let t = els.get(id);
        if (!t) { const e = UI.el('div.tr', { dataset: { id } }); e.style.gridTemplateColumns = tpl; const cells = o.cols.map(c => { const d = UI.el('div'); if (c.num) d.classList.add('num'); e.append(d); return d; }); t = { e, cells, last: [] }; els.set(id, t);
          e.addEventListener('click', () => { if (UI.justLongPressed()) return; const again = sel === id && Date.now() - t.ct < 450; t.ct = Date.now(); pick(id); if (again && o.onOpen) o.onOpen(t.row); });
          UI.menuOn(e, (x, y) => { pick(id); if (o.onMenu) o.onMenu(t.row, x, y); }); }
        t.row = r; o.cols.forEach((c, i) => { if (c.render) { const s = c.sig ? c.sig(r) : null; if (s === null || s !== t.last[i]) { t.last[i] = s; UI.clear(t.cells[i]); const x = c.render(r, t.cells[i]); if (x != null) UI.add(t.cells[i], [x]); } } else { const v = String(val(c, r) == null ? '' : val(c, r)); if (v !== t.last[i]) { t.last[i] = v; t.cells[i].textContent = v; t.cells[i].title = v.length > 24 ? v : ''; } } });
        const cl = 'tr' + (sel === id ? ' sel' : '') + (o.rowClass ? ' ' + (o.rowClass(r) || '') : ''); if (t.e.className !== cl) t.e.className = cl;
        const next = prev ? prev.nextSibling : body.firstChild; if (next !== t.e) body.insertBefore(t.e, next); prev = t.e;
      }
      for (const [id, t] of els) if (!keep.has(id)) { t.e.remove(); els.delete(id); } if (sel && !keep.has(sel)) { sel = null; if (o.onSelect) o.onSelect(null); }
      let em = body.querySelector('.empty'); if (!list.length) { if (!em) body.append(em = UI.el('div.empty')); em.textContent = o.empty || 'Nothing here.'; } else if (em) em.remove();
    }
    function pick(id) { sel = id; for (const [k, t] of els) t.e.classList.toggle('sel', k === id); if (o.onSelect) o.onSelect(els.get(id) ? els.get(id).row : null); }
    el.addEventListener('keydown', e => { if (!/^Arrow(Up|Down)$|^Enter$/.test(e.key)) return; const ids = [...body.children].map(x => x.dataset.id).filter(Boolean); if (e.key === 'Enter') { const t = els.get(sel); if (t && o.onOpen) o.onOpen(t.row); return; } e.preventDefault(); const i = ids.indexOf(sel) + (e.key === 'ArrowDown' ? 1 : -1); if (ids[i]) { pick(ids[i]); els.get(ids[i]).e.scrollIntoView({ block: 'nearest' }); } });
    return { el, set(r) { rows = r; draw(); }, selected: () => sel && els.get(sel) ? els.get(sel).row : null, select(id) { pick(String(id)); const t = els.get(String(id)); if (t) t.e.scrollIntoView({ block: 'center' }); }, sortBy(k, d) { sort = k; desc = !!d; draw(); } };
  };
  /** Lazy tree. o:{roots:()=>[node], kids(node)->[node], id(node), label(node), icon(node), has(node), onSelect(node), onMenu(node,x,y)}; api .refresh() .open(id) .select(id) */
  UI.tree = function (o) {
    const el = UI.el('div.tree', { tabindex: 0 }), open = new Set(o.open || []); let sel = null;
    function draw() { const st = el.scrollTop; UI.clear(el); const rec = (n, d) => { const id = o.id(n), has = o.has ? o.has(n) : o.kids(n).length > 0, isO = open.has(id); const tw = UI.el('span.tw' + (isO ? '.open' : ''), { onclick: e => { e.stopPropagation(); isO ? open.delete(id) : open.add(id); draw(); } }, has ? '❯' : ''); const r = UI.el('div.tn' + (sel === id ? '.sel' : ''), { style: { paddingLeft: 4 + d * 14 + 'px' }, onclick: () => { if (UI.justLongPressed()) return; sel = id; draw(); o.onSelect && o.onSelect(n); }, ondblclick: () => { isO ? open.delete(id) : open.add(id); draw(); } }, tw, o.icon ? UI.icon(o.icon(n, isO), 16) : null, UI.el('span', o.label(n))); if (o.onMenu) UI.menuOn(r, (x, y) => { sel = id; draw(); o.onMenu(n, x, y); }); el.append(r); if (isO) for (const k of o.kids(n)) rec(k, d + 1); }; for (const n of o.roots()) rec(n, 0); el.scrollTop = st; }
    draw(); return { el, refresh: draw, open(id) { open.add(id); }, select(id) { sel = id; draw(); const s = el.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }, get sel() { return sel; } };
  };
  /** tabs:[{id,label}] → {el,set(id)} */
  UI.tabs = function (tabs, on, cur) { let api; const el = UI.el('div.tabs', { role: 'tablist' }); const bs = {}; for (const t of tabs) el.append(bs[t.id] = UI.el('button', { type: 'button', role: 'tab', onclick: () => set(t.id) }, t.label)); function set(id) { for (const k in bs) bs[k].setAttribute('aria-selected', String(k === id)); on(id); } api = { el, set, btn: id => bs[id] }; if (cur !== null) queueMicrotask(() => set(cur || tabs[0].id)); return api; };
})(typeof globalThis !== 'undefined' ? globalThis : window);
