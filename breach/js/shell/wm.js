/* Window manager: app registry, windows, snapping, thumbnails, Alt-Tab / Task View. Pointer Events only, so touch works everywhere. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el;

  /* ---------- app registry ---------- */
  const reg = new Map();
  B.Apps = {
    register(a) { reg.set(a.id, Object.assign({ name: a.id, icon: 'app', w: 900, h: 600 }, a)); },
    get: id => reg.get(id) || null, has: id => reg.has(id), all: () => [...reg.values()]
  };

  const WM = B.WM = { wins: [], active: null, layer: null, em: new U.Emitter() };
  let z = 10, seq = 0, casc = 0;
  const TITLE_H = 32, PHONE = 700;
  const calm = () => document.documentElement.dataset.reduceMotion === '1' || (G.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  const area = () => { const r = WM.layer.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const phone = () => G.innerWidth < PHONE;
  const changed = () => WM.em.emit('change');
  WM.area = area; WM.calm = calm;

  const CAP = {
    min: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5.500h10" stroke="currentColor" fill="none"/></svg>',
    max: '<svg width="10" height="10" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.500" stroke="currentColor" fill="none"/></svg>',
    res: '<svg width="10" height="10" viewBox="0 0 10 10"><rect x=".5" y="2.500" width="7" height="7" rx="1.300" stroke="currentColor" fill="none"/><path d="M2.700 2V1.800A1.300 1.300 0 0 1 4 .5h4.200a1.300 1.300 0 0 1 1.300 1.300V6A1.300 1.300 0 0 1 8.200 7.300H8" stroke="currentColor" fill="none"/></svg>',
    close: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="m.4.4 9.200 9.200M9.600.4.4 9.600" stroke="currentColor" stroke-width="1.050" fill="none"/></svg>'
  };

  /* Snap layouts as fractions of the work area. Portrait screens use the transposed set. */
  const LAY = [
    [[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, .64, 1], [.64, 0, .36, 1]],
    [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]], [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
    [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]], [[0, 0, .25, 1], [.25, 0, .5, 1], [.75, 0, .25, 1]]
  ];
  const layouts = () => { const a = area(), port = a.h > a.w; const set = a.w >= 1500 ? LAY : LAY.slice(0, 4); return port ? set.map(l => l.map(([x, y, w, h]) => [y, x, h, w])) : set; };

  /* ---------- a window ---------- */
  class Win {
    constructor(app, args) {
      this.id = 'w' + (++seq); this.app = app; this.args = args || {}; this._timers = []; this._onclose = []; this.minimized = false; this.max = false; this.snap = null; this.closed = false; this.onArgs = null; this.canClose = null;
      const cap = (k, label, fn) => el('button.cap.cap-' + k, { type: 'button', 'aria-label': label, title: k === 'max' ? '' : label, html: CAP[k], tabindex: -1, onclick: e => { e.stopPropagation(); fn(); } });
      this.iconEl = el('span.win-ico'); this.titleEl = el('span.win-title'); this.slot = el('div.win-slot');
      this.bMax = cap('max', 'Maximize', () => { if (Date.now() - (this._lpMax || 0) < 700) return; closeLayouts(); this.toggleMax(); });
      this.caps = el('div.win-caps', cap('min', 'Minimize', () => this.minimize()), this.bMax, cap('close', 'Close', () => this.close()));
      this.tb = el('div.win-tb', this.iconEl, this.titleEl, this.slot, this.caps); this.body = el('div.win-body');
      this.el = el('section.win', { role: 'dialog', 'aria-label': app.name, dataset: { app: app.id } }, this.tb, this.body);
      for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) { const h = el('div.rz.rz-' + d); this.el.append(h); this._resize(h, d); }
      this.setIcon(app.icon); this.setTitle(app.name); this._drag(); this._snapHover();
      this.el.addEventListener('pointerdown', () => this.focus(), true);
      UI.menuOn(this.iconEl, (x, y) => this.sysMenu(x, y)); this.iconEl.addEventListener('dblclick', () => this.close());
      UI.menuOn(this.titleEl, (x, y) => this.sysMenu(x, y));
      if (G.ResizeObserver) { this._ro = new ResizeObserver(() => { const n = this.body.clientWidth, c = this.body.classList; if (!n) return; c.toggle('narrow', n < 680); c.toggle('w-mid', n < 900 && n >= 620); c.toggle('w-thin', n < 620); }); this._ro.observe(this.body); }
    }
    setTitle(t) { this.title = t; this.titleEl.textContent = t; this.el.setAttribute('aria-label', t); changed(); }
    setIcon(n) { this.icon = n; this.iconEl.innerHTML = B.Icons.svg(n, 16); }
    onClose(fn) { this._onclose.push(fn); }
    /** Interval bound to the window: stops on close, sleeps while minimised. */
    every(ms, fn) { const t = setInterval(() => { if (!this.closed && !this.minimized) fn(); }, ms); this._timers.push(t); return () => clearInterval(t); }
    /** Extra: title-bar tabs. o:{tabs:[{id,label,icon}],active,onSelect,onClose,onNew} */
    setTabs(o) {
      this.el.classList.add('tabbed'); const strip = UI.clear(this.slot);
      for (const t of o.tabs) { const b = el('div.wtab' + (t.id === o.active ? '.on' : ''), { role: 'tab', 'aria-selected': String(t.id === o.active), tabindex: 0, title: t.label, onclick: () => o.onSelect(t.id), onauxclick: e => { if (e.button === 1) o.onClose(t.id); } }, t.icon ? UI.icon(t.icon, 16) : null, el('span.wtab-l', t.label), el('button.wtab-x', { type: 'button', 'aria-label': 'Close tab', html: CAP.close, onclick: e => { e.stopPropagation(); o.onClose(t.id); } })); strip.append(b); }
      if (o.onNew) strip.append(el('button.wtab-new', { type: 'button', 'aria-label': 'New tab', html: B.Icons.svg('plus', 14), onclick: () => o.onNew() }));
      const on = strip.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    /* ----- geometry ----- */
    apply() {
      const s = this.el.style, a = area(); if (phone()) this.max = true;
      this.el.classList.toggle('max', this.max); this.el.classList.toggle('snapped', !this.max && !!this.snap); this.bMax.innerHTML = this.max ? CAP.res : CAP.max; this.bMax.setAttribute('aria-label', this.max ? 'Restore' : 'Maximize');
      if (this.max) { s.left = s.top = '0'; s.width = s.height = '100%'; this.size = [a.w, a.h]; }
      else if (this.snap) { const [x, y, w, h] = this.snap; s.left = x * 100 + '%'; s.top = y * 100 + '%'; s.width = w * 100 + '%'; s.height = h * 100 + '%'; this.size = [a.w * w, a.h * h]; }
      else {
        const r = this.r, osk = B.Shell.oskOpen, full = osk ? (B.Shell.root.clientHeight || a.h) : a.h; r.w = Math.min(r.w, a.w); r.h = Math.min(r.h, full); r.x = U.clamp(r.x, 110 - r.w, a.w - 110); r.y = U.clamp(r.y, 0, Math.max(0, full - TITLE_H));
        const h = Math.min(r.h, a.h), y = osk ? Math.min(r.y, a.h - h) : r.y; // the keyboard only lends its space: the real size returns when it closes
        s.left = r.x + 'px'; s.top = y + 'px'; s.width = r.w + 'px'; s.height = h + 'px'; this.size = [r.w, h];
      }
    }
    _anim() { if (calm()) return; this.el.classList.add('moving'); clearTimeout(this._mt); this._mt = setTimeout(() => this.el.classList.remove('moving'), 200); }
    toggleMax() { this._anim(); if (this.max) this.max = false; else if (this.snap) { this.snap = null; this.max = true; } else this.max = true; this.apply(); changed(); }
    snapTo(zone, rest) { this._anim(); this.max = false; this.snap = zone; if (this.minimized) this.restore(); this.apply(); this.focus(); changed(); if (rest && rest.length) assist(rest); }
    unsnap() { this._anim(); this.max = false; this.snap = null; this.apply(); changed(); }

    minimize() {
      if (this.minimized) return; this.minimized = true; const done = () => { if (this.minimized) this.el.hidden = true; }; const t = target(this);
      if (calm() || !t) done(); else this.el.animate([{ transform: 'none', opacity: 1 }, { transform: t, opacity: 0 }], { duration: 190, easing: 'cubic-bezier(.4,0,1,.6)' }).onfinish = done;
      if (WM.active === this) { WM.active = null; this.el.classList.remove('active'); const n = top(); if (n) n.focus(); } changed();
    }
    restore() { if (!this.minimized) return; this.minimized = false; this.el.hidden = false; const t = target(this); if (!calm() && t) this.el.animate([{ transform: t, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 210, easing: 'cubic-bezier(.1,.9,.2,1)' }); this.apply(); }
    focus() {
      if (this.closed) return; if (this.minimized) this.restore();
      if (WM.active !== this || +this.el.style.zIndex !== z) { if (WM.active) WM.active.el.classList.remove('active'); WM.active = this; this.el.classList.add('active'); this.el.style.zIndex = ++z; changed(); }
    }
    async close(force) {
      if (this.closed) return; if (!force && this.canClose && !(await this.canClose())) return; if (this.closed) return; this.closed = true; if (this._ro) this._ro.disconnect();
      for (const t of this._timers) clearInterval(t); for (const f of this._onclose) { try { f(); } catch (e) { console.error(e); } }
      WM.wins.splice(WM.wins.indexOf(this), 1); if (WM.active === this) WM.active = null;
      const gone = () => this.el.remove(); if (force || calm() || this.minimized) gone(); else { this.el.style.pointerEvents = 'none'; this.el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.94)', opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' }).onfinish = gone; }
      if (!WM.active) { const n = top(); if (n) n.focus(); } changed();
    }
    sysMenu(x, y) { B.Shell.menu(x, y, [{ label: 'Restore', icon: 'restore', disabled: !this.max && !this.snap, fn: () => this.unsnap() }, { label: 'Minimize', icon: 'min', fn: () => this.minimize() }, { label: 'Maximize', icon: 'max', disabled: this.max, fn: () => this.toggleMax() }, { label: 'Snap window', icon: 'layout', items: layouts()[0].concat(layouts()[3]).map((q, i) => ({ label: (area().h > area().w ? ['Top half', 'Bottom half'] : ['Left half', 'Right half']).concat('Top left', area().h > area().w ? 'Bottom left' : 'Top right', area().h > area().w ? 'Top right' : 'Bottom left', 'Bottom right')[i], fn: () => this.snapTo(q) })) }, '-', { label: 'Close', icon: 'close', hint: 'Alt+F4', fn: () => this.close() }]); }

    /* ----- move ----- */
    _drag() {
      const tb = this.tb; let st = null, last = 0;
      tb.addEventListener('pointerdown', e => {
        if (e.button || e.target.closest('.win-caps,.wtab-x,.wtab-new,input')) return; const a = area();
        st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, a, moved: false, onTab: !!e.target.closest('.wtab'), zone: null };
        for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) document.addEventListener(k, f); // a fast flick leaves the title bar before the drag threshold
      });
      const move = e => {
        if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
        if (!st.moved) {
          if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 4 : 8) || phone()) return; st.moved = true; this.el.classList.add('dragging');
          const rect = this.el.getBoundingClientRect(); if (this.max || this.snap) { const fx = (st.sx - rect.left) / rect.width; const w = Math.min(this.r.w, st.a.w), h = Math.min(this.r.h, st.a.h); this.r = { w, h, x: st.sx - st.a.x - w * fx, y: rect.top - st.a.y }; this.max = false; this.snap = null; this.apply(); }
          st.ox = this.r.x; st.oy = this.r.y;
        }
        this.r.x = st.ox + dx; this.r.y = Math.max(0, st.oy + dy); this.el.style.left = this.r.x + 'px'; this.el.style.top = this.r.y + 'px'; st.zone = zoneAt(e.clientX, e.clientY, st.a); preview(st.zone);
      };
      const up = e => {
        if (!st || e.pointerId !== st.id) return; const s = st; st = null; for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) document.removeEventListener(k, f); preview(null); this.el.classList.remove('dragging');
        if (s.moved) { UI._lp = 0; if (e.type === 'pointerup' && s.zone) { if (s.zone === 'max') { this._anim(); this.r.x = s.ox; this.r.y = Math.max(20, s.oy); this.max = true; this.apply(); changed(); } else { this.r.x = s.ox; this.r.y = s.oy; this.snapTo(s.zone, s.zone[2] === 1 || s.zone[3] === 1 ? layouts()[0].filter(q => q.join() !== s.zone.join()) : null); } } else this.apply(); last = 0; return; }
        if (e.type === 'pointerup' && !s.onTab) { const n = Date.now(); if (n - last < 380) { last = 0; this.toggleMax(); } else last = n; }
      };
    }
    /* ----- resize ----- */
    _resize(h, d) {
      let st = null; h.addEventListener('pointerdown', e => { if (e.button || this.max) return; e.preventDefault(); e.stopPropagation(); this.focus(); const a = area(), q = this.el; this.snap = null; this.r = { x: q.offsetLeft, y: q.offsetTop, w: q.offsetWidth, h: q.offsetHeight }; st = { sx: e.clientX, sy: e.clientY, r: Object.assign({}, this.r), a }; h.setPointerCapture(e.pointerId); this.el.classList.add('dragging'); });
      h.addEventListener('pointermove', e => {
        if (!st) return; const dx = e.clientX - st.sx, dy = e.clientY - st.sy, r = this.r, o = st.r, mw = Math.min(this.app.minW || 340, st.a.w), mh = Math.min(this.app.minH || 220, st.a.h);
        if (d.includes('e')) r.w = Math.max(mw, o.w + dx); if (d.includes('s')) r.h = Math.max(mh, o.h + dy);
        if (d.includes('w')) { r.w = Math.max(mw, o.w - dx); r.x = o.x + o.w - r.w; } if (d.includes('n')) { const ny = Math.max(0, Math.min(o.y + dy, o.y + o.h - mh)); r.h = o.h + o.y - ny; r.y = ny; } this.apply();
      });
      const up = () => { if (!st) return; st = null; this.el.classList.remove('dragging'); this.apply(); changed(); }; h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    }
    /** Snap layouts: hover for the mouse, long-press for touch. */
    _snapHover() {
      let t = 0; const show = () => { if (!phone()) layoutsFly(this); }; this.bMax.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') t = setTimeout(show, 420); });
      this.bMax.addEventListener('pointerdown', e => { clearTimeout(t); if (e.pointerType !== 'mouse') t = setTimeout(() => { this._lpMax = Date.now(); show(); }, 420); });
      for (const k of ['pointerleave', 'pointerup', 'pointercancel']) this.bMax.addEventListener(k, () => clearTimeout(t)); this.bMax.addEventListener('contextmenu', e => { e.preventDefault(); show(); });
    }
  }

  const top = () => WM.wins.filter(w => !w.minimized && !w.closed).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0] || null;
  /** Transform that flies a window to its taskbar button. */
  function target(w) { const b = document.querySelector(`.tb-app[data-app="${w.app.id}"]`); if (!b) return 'translateY(80px) scale(.8)'; const q = b.getBoundingClientRect(), a = area(); const r = w.max ? { x: 0, y: 0, w: a.w, h: a.h } : w.snap ? { x: w.snap[0] * a.w, y: w.snap[1] * a.h, w: w.size[0], h: w.size[1] } : w.r; return `translate(${(q.left + q.width / 2 - a.x - r.x - r.w / 2).toFixed(0)}px,${(q.top - a.y - r.y - r.h / 2).toFixed(0)}px) scale(.18)`; }

  /* ---------- snapping ---------- */
  function zoneAt(px, py, a) {
    const x = px - a.x, y = py - a.y, E = 14, C = 70, port = a.h > a.w; const L = x < E, R = x > a.w - E, T = y < 6, D = y > a.h - 4;
    if (L || R) { const X = L ? 0 : .5; if (y < C) return [X, 0, .5, .5]; if (y > a.h - C) return [X, .5, .5, .5]; return [X, 0, .5, 1]; }
    if (T) return 'max'; if (D && port) return [0, .5, 1, .5]; return null;
  }
  let pv = null; function preview(zn) { if (!zn) { if (pv) { pv.remove(); pv = null; } return; } const s = zn === 'max' ? [0, 0, 1, 1] : zn; if (!pv) { pv = el('div.snap-pv'); WM.layer.append(pv); } Object.assign(pv.style, { left: `calc(${s[0] * 100}% + 8px)`, top: `calc(${s[1] * 100}% + 8px)`, width: `calc(${s[2] * 100}% - 16px)`, height: `calc(${s[3] * 100}% - 16px)`, zIndex: z }); }
  let lf = null, lfT = 0; function closeLayouts() { clearTimeout(lfT); if (lf) { lf.remove(); lf = null; } } WM.closeLayouts = closeLayouts;
  function layoutsFly(w) {
    closeLayouts(); const b = w.bMax.getBoundingClientRect(); const port = area().h > area().w;
    lf = el('div.snapfly', ...layouts().map(L => el('div.sl' + (port ? '.port' : ''), ...L.map((q, i) => el('button.slz', { type: 'button', 'aria-label': 'Snap to zone ' + (i + 1), style: { left: `calc(${q[0] * 100}% + 1.5px)`, top: `calc(${q[1] * 100}% + 1.5px)`, width: `calc(${q[2] * 100}% - 3px)`, height: `calc(${q[3] * 100}% - 3px)` }, onclick: () => { closeLayouts(); w.snapTo(q, L.filter((_, j) => j !== i)); } })))));
    B.Shell.root.append(lf); const r = lf.getBoundingClientRect(); lf.style.left = U.clamp(b.left + b.width / 2 - r.width / 2, 8, G.innerWidth - r.width - 8) + 'px'; lf.style.top = b.bottom + 6 + 'px';
    const leave = () => { clearTimeout(lfT); lfT = setTimeout(closeLayouts, 350); }; const stay = () => clearTimeout(lfT);
    lf.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') leave(); }); lf.addEventListener('pointerenter', stay); w.bMax.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') leave(); }, { once: true });
    const out = e => { if (!lf || !lf.isConnected) return document.removeEventListener('pointerdown', out, true); if (!lf.contains(e.target)) { closeLayouts(); document.removeEventListener('pointerdown', out, true); } }; setTimeout(() => document.addEventListener('pointerdown', out, true), 0);
  }
  /** Snap assist: offer the other windows for the zones that are still empty. */
  let asst = null; function assist(rest) {
    if (asst) { asst.remove(); asst = null; } const taken = new Set(WM.wins.filter(w => w.snap && !w.minimized).map(w => w.snap.map(n => n.toFixed(2)).join())); rest = rest.filter(q => !taken.has(q.map(n => n.toFixed(2)).join()));
    const others = WM.wins.filter(w => w !== WM.active && !(w.snap && !w.minimized)); if (!rest.length || !others.length || phone()) return; const q = rest[0], a = area();
    asst = el('div.assist', { style: { left: `calc(${q[0] * 100}% + 8px)`, top: `calc(${q[1] * 100}% + 8px)`, width: `calc(${q[2] * 100}% - 16px)`, height: `calc(${q[3] * 100}% - 16px)`, zIndex: z }, onclick: e => { if (e.target === asst) kill(); } });
    const tw = Math.min(230, a.w * q[2] - 60); for (const w of others.slice(0, 6)) asst.append(card(w, tw, tw * .62, () => { kill(); w.snapTo(q, rest.slice(1)); })); WM.layer.append(asst);
    const kill = () => { if (asst) { asst.remove(); asst = null; } document.removeEventListener('pointerdown', out, true); }; const out = e => { if (!asst || !asst.contains(e.target)) kill(); }; setTimeout(() => document.addEventListener('pointerdown', out, true), 0);
  }

  /* ---------- live-looking thumbnails ---------- */
  WM.thumb = function (w, mw, mh) {
    const [sw, sh] = w.size || [w.r.w, w.r.h]; const k = Math.min(mw / sw, mh / sh); const c = w.el.cloneNode(true); c.hidden = false; c.className = c.className.replace(/\b(dragging|moving)\b/g, ''); c.removeAttribute('role'); c.setAttribute('aria-hidden', 'true');
    for (const e of c.querySelectorAll('[id]')) e.removeAttribute('id'); for (const e of c.querySelectorAll('.rz')) e.remove(); for (const e of c.querySelectorAll('button,input,textarea,a,[tabindex]')) e.setAttribute('tabindex', '-1');
    const cs = w.el.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((n, i) => { try { n.getContext('2d').drawImage(cs[i], 0, 0); } catch (_) { } }); const is = w.el.querySelectorAll('input,textarea'); c.querySelectorAll('input,textarea').forEach((n, i) => { if (is[i]) n.value = is[i].value; });
    c.style.cssText = `position:absolute;left:0;top:0;width:${sw}px;height:${sh}px;transform:scale(${k});transform-origin:0 0;z-index:0;box-shadow:none;pointer-events:none`; const f = el('div.thumb', { style: { width: sw * k + 'px', height: sh * k + 'px' } }, c); requestAnimationFrame(() => { const a = w.el.querySelectorAll('.scroll,.tbl,.tree,[data-scroll]'), b = c.querySelectorAll('.scroll,.tbl,.tree,[data-scroll]'); a.forEach((n, i) => { if (b[i] && n.scrollTop) b[i].scrollTop = n.scrollTop; }); }); return f;
  };
  const card = WM.card = (w, mw, mh, pick, onclose) => el('div.wcard', { role: 'button', tabindex: 0, 'aria-label': w.title, onclick: () => pick(w), onkeydown: e => { if (e.key === 'Enter') pick(w); } }, el('div.wcard-h', UI.icon(w.icon, 16), el('span.ell.grow', w.title), onclose ? el('button.wcard-x', { type: 'button', 'aria-label': 'Close window', html: CAP.close, onclick: e => { e.stopPropagation(); onclose(w); } }) : null), WM.thumb(w, mw, mh));

  /* ---------- Alt-Tab and Task View ---------- */
  let ov = null; WM.overviewOpen = () => !!ov;
  WM.endOverview = function (go) { if (!ov) return; const o = ov; ov = null; o.el.remove(); if (go && o.list[o.i]) o.list[o.i].focus(); };
  WM.overview = function (cycle, dir) {
    if (ov) { if (!cycle) return WM.endOverview(); ov.i = (ov.i + (dir || 1) + ov.list.length) % ov.list.length; return mark(); }
    const list = WM.wins.slice().sort((a, b) => (b.minimized ? 0 : 1) - (a.minimized ? 0 : 1) || b.el.style.zIndex - a.el.style.zIndex); const big = G.innerWidth > 900; const mw = big ? 270 : 190, mh = big ? 168 : 130;
    const box = el('div.ov-box'); const e = el('div.ov' + (cycle ? '.alt' : ''), { onclick: x => { if (x.target === e || x.target === box) WM.endOverview(); } }, box); ov = { el: e, list, i: cycle && list.length > 1 ? 1 : 0 };
    if (!list.length) box.append(el('div.ov-none', 'Nothing is open. Suspiciously quiet.')); for (const w of list) box.append(card(w, mw, mh, () => { ov.i = list.indexOf(w); WM.endOverview(true); }, cycle ? null : async () => { await w.close(); WM.endOverview(); WM.overview(false); }));
    B.Shell.root.append(e); if (cycle) mark();
    function mark() { ov.el.querySelectorAll('.wcard').forEach((c, i) => c.classList.toggle('on', i === ov.i)); }
  };

  /* ---------- lifecycle ---------- */
  WM.init = function (layer) { WM.layer = layer; z = 10; casc = 0; };
  WM.relayout = () => { for (const w of WM.wins) w.apply(); };
  WM.minimizeAll = () => { const o = WM.wins.filter(w => !w.minimized); if (o.length) { WM._peek = o; for (const w of o) w.minimize(); } else if (WM._peek) { for (const w of WM._peek) if (!w.closed) w.focus(); WM._peek = null; } };
  WM.closeAll = () => { for (const w of WM.wins.slice()) w.close(true); WM.active = null; WM.endOverview(); closeLayouts(); if (asst) { asst.remove(); asst = null; } preview(null); };
  WM.byApp = id => WM.wins.filter(w => w.app.id === id);
  WM.open = function (id, args) {
    const app = reg.get(id); if (!app || !WM.layer) { if (B.Shell && B.Shell.toast && WM.layer) B.Shell.toast({ app: 'System', icon: 'warn', title: 'App not available', text: `"${id}" is not installed on this workstation.` }); return null; }
    if (app.single) { const w = WM.byApp(id)[0]; if (w) { w.focus(); if (args && w.onArgs) w.onArgs(args); return w; } }
    const w = new Win(app, args), a = area(); const W = Math.min(app.w, a.w - 24), H = Math.min(app.h, a.h - 20); const off = (casc++ % 6) * 28 - 50; w.r = { w: W, h: H, x: Math.round(U.clamp((a.w - W) / 2 + off, 8, Math.max(8, a.w - W - 8))), y: Math.round(U.clamp((a.h - H) / 2 + off * .7, 6, Math.max(6, a.h - H - 6))) };
    if (app.max || a.w < 860 && app.w > a.w) w.max = a.w < 860 && app.w > a.w ? true : !!app.max; WM.wins.push(w); WM.layer.append(w.el); w.apply();
    if (!calm()) w.el.animate([{ transform: 'scale(.93)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.1,.9,.2,1)' }); w.focus();
    try { app.mount(w, args || {}); } catch (e) { console.error(e); UI.clear(w.body).append(el('div.app-err', UI.icon('error', 40), el('b', app.name + ' has stopped working'), el('span.muted', String(e.message || e)))); } changed(); return w;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
