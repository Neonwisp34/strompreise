/* The desktop shell: boot, lock, PIN, taskbar, Start, search, quick settings, notification centre, menus, dialogs, toasts, UAC.
   Layers live in #bos, which starts below --hud-h. World state is only read here; changes go through B.act. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, WM = B.WM, S = B.Shell = {}; const D = document;
  const PIN = '1337', KEY = 'breach.shell';
  const DEF = { theme: 'light', wall: 'bloom', txt: 1, calm: false, vol: 70, bright: 100, night: false, focus: false, bt: true, saver: false, oskAuto: true, pins: null };
  let P = Object.assign({}, DEF); try { Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) { } };
  S.prefs = P; S.savePrefs = save; S.world = null; S.root = null;
  let bag = [], locked = false, notes = [], recents = [], badges = {}, wallNow = null, lastWall = null, fly = null, unlockCb = null;

  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); bag.push(() => t.removeEventListener(ev, fn, o)); };
  const every = (ms, fn) => { const t = setInterval(fn, ms); bag.push(() => clearInterval(t)); return t; };
  const later = (ms, fn) => { const t = setTimeout(fn, ms); bag.push(() => clearTimeout(t)); return t; };
  const sfx = n => { try { if (B.Audio && typeof B.Audio.play === 'function') B.Audio.play(n); } catch (_) { } };
  const $ = s => S.root && S.root.querySelector(s);
  const ico = (n, s) => UI.icon(n, s);
  const now = () => S.world ? S.world.now() : new Date(Date.UTC(2026, 9, 14, 8, 41));
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const longDate = d => `${DAYS[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
  const coarse = () => G.matchMedia && matchMedia('(pointer:coarse)').matches;

  /** The one way UI code changes the world. */
  B.act = function (name, params) {
    const r = S.world ? S.world.act(name, params) : { ok: false, msg: 'No world is running.' };
    if (!r.ok) { if (S.root) S.toast({ app: 'Halden Response', icon: 'warn', title: "That didn't work", text: r.msg, quiet: true }); sfx('wrong'); } else sfx('click'); return r;
  };
  S.open = (id, args) => { closeFly(); closeMenu(); const w = WM.open(id, args); if (w) sfx('open'); return w; };

  /* ---------- theme, wallpaper, display ---------- */
  S.theme = function (v) { if (v) { P.theme = v === 'dark' ? 'dark' : 'light'; save(); D.documentElement.dataset.osTheme = P.theme; if (S.root) drawWall(true); WM.em.emit('theme', P.theme); } return P.theme; };
  S.setWallpaper = function (name) { wallNow = name || P.wall; if (name && B.Art.list.some(w => w.id === name)) { P.wall = name; save(); } drawWall(); };
  function drawWall(force) { const w = $('.wall'); if (!w) return; const id = wallNow || P.wall, k = id + P.theme; if (k === lastWall && !force) return; lastWall = k; B.Art.apply(w, id, P.theme === 'dark', B.Art.full()); w.dataset.wall = id; }
  S.applyDisplay = function () { if (!S.root) return; S.root.style.setProperty('--txt', P.txt); D.documentElement.dataset.reduceMotion = P.calm ? '1' : '0'; $('.fx-dim').style.opacity = ((100 - P.bright) / 100 * .62).toFixed(2); $('.fx-night').hidden = !P.night; save(); };
  S.volume = function (v) { P.vol = v; save(); try { if (B.Audio) { if (typeof B.Audio.volume === 'function') B.Audio.volume(v / 100); else B.Audio.volume = v / 100; if (typeof B.Audio.mute === 'function') B.Audio.mute(v === 0); } } catch (_) { } const i = $('.tray-vol'); if (i) i.innerHTML = B.Icons.svg(v ? 'volume' : 'volume-off', 16); };

  /* ---------- menus ---------- */
  let menus = [];
  function closeMenu(from) { while (menus.length > (from || 0)) menus.pop().remove(); } S.closeMenu = closeMenu;
  /** items: [{label,icon,fn,disabled,danger,hint,checked,items}|'-'|{row:[{icon,label,fn}]}] */
  S.menu = function (x, y, items, lvl, anchor) {
    lvl = lvl || 0; closeMenu(lvl); if (!S.root) return; const m = el('div.menu', { role: 'menu' });
    items = items.filter(Boolean); const anyIcon = items.some(i => i.icon || i.checked !== undefined);
    for (const i of items) {
      if (i === '-') { m.append(el('div.menu-sep')); continue; }
      if (i.row) { m.append(el('div.menu-row', ...i.row.map(b => el('button', { type: 'button', title: b.label, 'aria-label': b.label, disabled: !!b.disabled, onclick: () => { closeMenu(); b.fn(); } }, ico(b.icon, 20))))); continue; }
      const sub = i.items; let t = 0; const b = el('button.menu-i' + (i.danger ? '.danger' : ''), { type: 'button', role: 'menuitem', disabled: !!i.disabled, onclick: () => { if (sub) return openSub(); closeMenu(); if (i.fn) i.fn(); } }, anyIcon ? el('span.menu-ico', { html: i.checked ? B.Icons.svg('check', 14) : i.icon ? B.Icons.svg(i.icon, 16) : '' }) : null, el('span.grow', i.label), i.hint ? el('span.menu-hint', i.hint) : null, sub ? ico('chevron', 12) : null);
      const openSub = () => { const r = b.getBoundingClientRect(); S.menu(r.right - 2, r.top - 5, sub, lvl + 1, r); };
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(t); t = setTimeout(() => { if (!b.isConnected) return; if (sub) openSub(); else closeMenu(lvl + 1); }, 220); }); b.addEventListener('pointerleave', () => clearTimeout(t)); m.append(b);
    }
    S.root.append(m); menus.push(m); const r = m.getBoundingClientRect(), W = G.innerWidth, H = G.innerHeight; if (x + r.width > W - 6) x = anchor ? anchor.left - r.width + 2 : Math.max(6, x - r.width < 6 ? W - r.width - 6 : x - r.width); if (y + r.height > H - 6) y = Math.max(6, anchor ? H - r.height - 6 : (y - r.height > 6 ? y - r.height : H - r.height - 6));
    m.style.left = x + 'px'; m.style.top = y + 'px'; m.style.transformOrigin = 'top left';
    m.addEventListener('keydown', e => { const bs = [...m.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(D.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); } }); return m;
  };

  /* ---------- dialogs ---------- */
  /** Extra options: content (node), wide, className, link. */
  S.dialog = function (o) {
    return new Promise(res => {
      if (!S.root) return res({ button: null }); const btns = o.buttons || ['OK']; const inp = o.input ? el('input.input', Object.assign({ type: 'text', spellcheck: false, autocomplete: 'off' }, typeof o.input === 'object' ? o.input : {})) : null;
      let done = false; const end = b => { if (done) return; done = true; wrap.remove(); bag = bag.filter(f => f !== bail); res({ button: b, value: inp ? inp.value : undefined }); }; const bail = () => end(null);
      const foot = el('div.dlg-f', ...btns.map((b, i) => el('button.btn' + (i === 0 && !o.danger ? '.primary' : i === 0 ? '.danger' : ''), { type: 'button', onclick: () => end(b) }, b)));
      const box = el('div.dlg' + (o.wide ? '.wide' : ''), { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': o.title || '' }, el('div.dlg-b', o.title ? el('h2', o.title) : null, el('div.dlg-c', o.icon ? ico(o.icon, 32) : null, el('div.grow', o.text ? el('div.dlg-t', o.text) : null, o.content || null, inp))), foot);
      const wrap = el('div.modal', { onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); end(btns[btns.length - 1]); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); end(btns[0]); } } }, box);
      bag.push(bail); S.root.append(wrap); sfx('notify'); (inp || foot.firstChild).focus({ preventScroll: true }); if (inp) { const v = inp.value, d = v.lastIndexOf('.'); inp.setSelectionRange(v.lastIndexOf('\\') + 1, d > 0 ? d : v.length); }
    });
  };
  S.uac = function (o) {
    o = o || {}; return new Promise(res => {
      if (!S.root) return res(false); const end = v => { wrap.remove(); bag = bag.filter(f => f !== bail); res(v); }; const bail = () => end(false); const more = el('div.uac-more', { hidden: true }, el('div', 'Program location: ' + (o.path || 'C:\\Windows\\System32\\' + (o.exe || 'consent.exe'))), el('div', 'User: HALDEN\\analyst'));
      const yes = el('button.btn', { type: 'button', onclick: () => end(true) }, 'Yes');
      const wrap = el('div.uac-w', { onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } } }, el('div.uac', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'User Account Control' }, el('div.uac-h', el('span.uac-k', 'User Account Control'), el('h2', 'Do you want to allow this app to make changes to your device?')), el('div.uac-c', el('div.row.uac-p', ico(o.icon || 'shield', 40), el('b', o.program || 'Windows Explorer')), el('div', el('span.muted', 'Verified publisher: '), o.publisher || 'Microsoft Windows'), o.file ? el('div', el('span.muted', 'File origin: '), o.file) : null, more, el('button.uac-l', { type: 'button', onclick: e => { more.hidden = !more.hidden; e.target.textContent = more.hidden ? 'Show more details' : 'Hide details'; } }, 'Show more details')), el('div.uac-f', yes, el('button.btn', { type: 'button', onclick: () => end(false) }, 'No'))));
      bag.push(bail); S.root.append(wrap); sfx('notify'); yes.focus({ preventScroll: true });
    });
  };

  /* ---------- toasts and notification list ---------- */
  const SEVI = { critical: 'shield-bad', high: 'shield-bad', medium: 'shield-warn', low: 'info', info: 'info' };
  /** o: {app,icon,title,text,sev,onclick, actions:[{label,fn}], quiet (not kept in the list), ms} */
  S.toast = function (o) {
    if (!S.root) return; const key = (o.title || '') + '|' + (o.text || ''), t0 = Date.now(); if (S._lt && S._lt.key === key && t0 - S._lt.t < 2500) return; S._lt = { key, t: t0 };
    const n = Object.assign({ id: t0 + Math.random(), at: now(), app: 'Security', icon: SEVI[o.sev] || 'info' }, o); if (!o.quiet) { notes.unshift(n); if (notes.length > 60) notes.pop(); n.unread = true; drawBell(); if (fly && fly.name === 'nc') drawNotes(); }
    if (o.inXdr && WM.active && /^(xdr|evidence)$/.test(WM.active.app.id) && !WM.active.min) { if (!o.silent) sfx(o.sev === 'critical' ? 'alert-critical' : 'alert-high'); return; } if (locked || (P.focus && !/critical|high/.test(o.sev || ''))) return; const box = $('.toasts'); const go = () => { kill(); n.unread = false; drawBell(); if (o.onclick) o.onclick(); };
    const e = el('div.toast' + (o.sev ? '.' + o.sev : ''), { role: 'status', onclick: go }, el('div.toast-h', ico(n.icon, 16), el('span.grow.ell', n.app), el('button.toast-x', { type: 'button', 'aria-label': 'Dismiss', html: B.Icons.svg('close', 12), onclick: x => { x.stopPropagation(); kill(); } })), el('div.toast-m', el('div.grow', el('b', n.title), n.text ? el('div.toast-t', n.text) : null)), o.actions ? el('div.toast-a', ...o.actions.map(a => el('button.btn', { type: 'button', onclick: x => { x.stopPropagation(); kill(); a.fn(); } }, a.label))) : null);
    let tm = 0; const kill = () => { clearTimeout(tm); if (!e.isConnected || e._k) return; e._k = 1; if (WM.calm()) return e.remove(); e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(110%)', opacity: .4 }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).onfinish = () => e.remove(); };
    const arm = () => { clearTimeout(tm); tm = setTimeout(kill, o.ms || (o.sev === 'critical' ? 6500 : o.sev === 'high' ? 5000 : 3500)); }; e.addEventListener('pointerenter', () => clearTimeout(tm)); e.addEventListener('pointerleave', arm); box.append(e); while (box.children.length > (innerWidth < 1000 ? 1 : 2)) box.firstChild.remove(); arm(); bag.push(() => clearTimeout(tm)); if (!o.silent) sfx(o.sev === 'critical' ? 'alert-critical' : o.sev === 'high' ? 'alert-high' : o.sev ? 'alert-low' : 'notify'); return e;
  };
  const unread = () => notes.filter(n => n.unread).length;
  function drawBell() { const b = $('.tray-bell'); if (!b) return; const n = unread(); b.classList.toggle('has', n > 0); b.querySelector('.bell-n').textContent = n > 99 ? '99+' : n || ''; b.querySelector('.bell-i').innerHTML = B.Icons.svg(P.focus ? 'focus' : 'bell', 16); b.setAttribute('aria-label', n ? n + ' new notifications' : 'No new notifications'); }
  S.badge = function (id, n) { badges[id] = n; const b = $(`.tb-app[data-app="${id}"] .tb-badge`); if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; } };

  /* ---------- flyouts ---------- */
  function closeFly() { if (!fly) return; const f = fly; fly = null; f.el.remove(); if (f.btn) f.btn.classList.remove('on'); if (f.bye) f.bye(); }
  S.closeFlyouts = () => { closeFly(); closeMenu(); WM.closeLayouts(); };
  function openFly(name, node, btn, bye) { if (fly && fly.name === name) { closeFly(); return false; } closeFly(); closeMenu(); WM.endOverview(); fly = { name, el: node, btn, bye }; if (btn) btn.classList.add('on'); node.classList.add('fly'); S.root.append(node); return true; }

  /* ---------- taskbar ---------- */
  const DEFPIN = ['explorer', 'browser', 'mail', 'xdr', 'terminal', 'taskmgr', 'security', 'eventvwr']; const pins = () => (P.pins || DEFPIN).filter(id => B.Apps.has(id));
  function buildTaskbar() {
    const tb = el('div.taskbar', { oncontextmenu: e => { e.preventDefault(); S.menu(e.clientX, e.clientY, [{ label: 'Task Manager', icon: 'taskmgr', fn: () => S.open('taskmgr') }, { label: 'Taskbar settings', icon: 'gear', fn: () => S.open('settings', { page: 'personal' }) }]); } });
    const btn = (cls, label, inner, fn) => el('button.tb-b.' + cls, { type: 'button', 'aria-label': label, title: label, onclick: fn }, inner);
    const start = btn('tb-start', 'Start', ico('start', 24), () => startMenu()); UI.menuOn(start, () => { const r = start.getBoundingClientRect(); winx(r.left, r.top - 8); });
    const left = el('div.tb-left', btn('tb-wx', 'Widgets', [el('span.wx-i', { html: WX }), el('span.wx-t', el('span', '9°C'), el('span.muted', 'Light rain'))], () => S.open('browser', { url: 'halden.example' })));
    const search = el('button.tb-search', { type: 'button', 'aria-label': 'Search', onclick: () => searchFly() }, ico('search', 16), el('span', 'Search'));
    const center = el('div.tb-center', start, search, btn('tb-tv', 'Task View', ico('taskview', 22), () => { closeFly(); WM.overview(false); }), el('div.tb-apps')); const more = btn('tb-more', 'More apps', ico('chevron-up', 14), () => moreApps(more)); more.hidden = true; center.append(more);
    const tray = el('div.tb-right', btn('tray-kb', 'Touch keyboard', ico('keyboard', 18), () => { B.Shell.osk && B.Shell.osk(B.Shell.oskOpen ? null : (S._lastInput && S._lastInput.isConnected ? S._lastInput : true)); }), btn('tray-q', 'Network, volume, battery', [ico('ethernet', 16), el('span.ico.tray-vol'), ico('battery', 18)], () => quick()), el('button.tb-b.tray-clock', { type: 'button', 'aria-label': 'Clock and notifications', onclick: () => center2() }, el('span.ck-t'), el('span.ck-d')), el('button.tb-b.tray-bell', { type: 'button', onclick: () => center2() }, el('span.bell-i'), el('span.bell-n')), el('button.tb-peek', { type: 'button', 'aria-label': 'Show desktop', title: 'Show desktop', onclick: () => WM.minimizeAll() }));
    tb.append(left, center, tray); return tb;
  }
  const WX = '<svg width="26" height="26" viewBox="0 0 48 48"><circle cx="30" cy="17" r="9" fill="url(#bi-yellow)"/><path fill="url(#bi-steel)" stroke="#9fb0c6" stroke-width="1" d="M13 34a8 8 0 0 1 .8-16A11 11 0 0 1 35 20.500a7 7 0 0 1-.500 13.500Z"/><path stroke="#2f8fe8" stroke-width="2.800" stroke-linecap="round" d="m16 38-1.500 4M24 38l-1.500 4M32 38l-1.500 4"/></svg>';
  function drawTaskbar() {
    const box = $('.tb-apps'); if (!box) return; const ids = pins().slice(); for (const w of WM.wins) if (!ids.includes(w.app.id)) ids.push(w.app.id); const have = new Map([...box.children].map(c => [c.dataset.app, c]));
    ids.forEach((id, i) => { const a = B.Apps.get(id); if (!a) return; let b = have.get(id); if (!b) { b = el('button.tb-b.tb-app', { type: 'button', 'aria-label': a.name, dataset: { app: id }, onclick: () => tapApp(id, b) }, ico(a.icon, 24), el('span.tb-pill'), el('span.tb-badge', { hidden: !badges[id] }, badges[id] || '')); UI.menuOn(b, (x, y) => jump(id, b)); hoverPrev(b, id); } have.delete(id); const ws = WM.byApp(id); b.classList.toggle('open', ws.length > 0); b.classList.toggle('active', ws.includes(WM.active)); b.classList.toggle('multi', ws.length > 1); if (box.children[i] !== b) box.insertBefore(b, box.children[i] || null); });
    for (const b of have.values()) b.remove(); fitTaskbar();
  }
  /** Icons that do not fit go into an overflow menu: idle pins first, then background apps. */
  function fitTaskbar() {
    const c = $('.tb-center'), m = $('.tb-more'); if (!c) return; const all = [...c.querySelectorAll('.tb-app')]; for (const b of all) b.hidden = false; m.hidden = true; const over = () => c.scrollWidth > c.clientWidth + 1; if (!over()) return; m.hidden = false;
    const r = all.slice().reverse(); for (const b of [...r.filter(b => !b.classList.contains('open')), ...r.filter(b => b.classList.contains('open') && !b.classList.contains('active'))]) { if (!over()) break; b.hidden = true; }
  }
  function moreApps(btn) { const r = btn.getBoundingClientRect(); S.menu(r.left + r.width / 2 - 110, r.top - 12, [...$('.tb-center').querySelectorAll('.tb-app')].filter(b => b.hidden).map(b => { const a = B.Apps.get(b.dataset.app), n = badges[a.id]; return { label: a.name, icon: a.icon, hint: n ? String(n) : '', fn: () => { const w = WM.byApp(a.id)[0]; if (w) { if (w.minimized) w.restore(); w.focus(); } else S.open(a.id); } }; })); }
  function tapApp(id, b) { if (UI.justLongPressed()) return; const ws = WM.byApp(id); clearTimeout(pvT); if (!ws.length) return S.open(id); closeMenu(); if (ws.length === 1) { closeFly(); if (WM.active === ws[0] && !ws[0].minimized) ws[0].minimize(); else ws[0].focus(); return; } preview(id, b, true); }
  function jump(id, b) { const r = b.getBoundingClientRect(), a = B.Apps.get(id), ws = WM.byApp(id); closeFly(); const pinned = pins().includes(id); const rec = id === 'explorer' || id === 'notepad' ? recents.filter(x => id === 'explorer' ? x.dir : !x.dir).slice(0, 4) : []; const m = S.menu(r.left + r.width / 2 - 120, r.top - 12, [...rec.map(x => ({ label: x.label, icon: x.icon, fn: x.fn })), rec.length ? '-' : null, ...(id === 'browser' ? [{ label: 'New window', icon: 'plus', fn: () => S.open('browser') }] : []), { label: a.name, icon: a.icon, fn: () => S.open(id) }, { label: pinned ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', fn: () => { P.pins = pinned ? pins().filter(x => x !== id) : pins().concat(id); save(); drawTaskbar(); } }, ws.length ? { label: ws.length > 1 ? 'Close all windows' : 'Close window', icon: 'close', fn: () => ws.forEach(w => w.close()) } : null]); if (m) { const q = m.getBoundingClientRect(); m.style.top = r.top - q.height - 10 + 'px'; m.style.left = U.clamp(r.left + r.width / 2 - q.width / 2, 6, G.innerWidth - q.width - 6) + 'px'; } }
  let pvT = 0; function hoverPrev(b, id) {
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(pvT); if (WM.byApp(id).length) pvT = setTimeout(() => { if (!fly || fly.name.startsWith('pv')) preview(id, b); }, 420); else if (fly && fly.name.startsWith('pv')) pvT = setTimeout(closeFly, 250); });
    b.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(pvT); if (fly && fly.name === 'pv' + id) pvT = setTimeout(closeFly, 320); });
  }
  function preview(id, b, tap) { const ws = WM.byApp(id); if (!ws.length || (fly && fly.name === 'pv' + id && !tap)) return; const n = el('div.tprev', { onpointerenter: () => clearTimeout(pvT), onpointerleave: e => { if (e.pointerType === 'mouse') pvT = setTimeout(closeFly, 320); } }, ...ws.map(w => WM.card(w, 206, 130, () => { closeFly(); w.focus(); }, async () => { await w.close(); closeFly(); }))); if (!openFly('pv' + id, n)) return; const r = b.getBoundingClientRect(), q = n.getBoundingClientRect(); n.style.left = U.clamp(r.left + r.width / 2 - q.width / 2, 8, Math.max(8, G.innerWidth - q.width - 8)) + 'px'; }
  function tick() { const d = now(), t = $('.ck-t'); if (t) { t.textContent = U.time(d); $('.ck-d').textContent = U.date(d); t.parentNode.title = longDate(d) + ', ' + d.getUTCFullYear(); } const lt = $('.lk-time'); if (lt) { lt.textContent = U.time(d).replace(/ [AP]M/, ''); $('.lk-date').textContent = longDate(d); } if (S.world) { const w = S.world.local && S.world.local.wallpaper; if (w && w !== wallNow) S.setWallpaper(w); } }

  /* ---------- Win+X, Run, winver ---------- */
  const power = () => [{ label: 'Lock', icon: 'lock', fn: () => S.lock() }, { label: 'Sleep', icon: 'sleep', fn: () => S.lock() }, { label: 'Shut down', icon: 'power', fn: noPower }, { label: 'Restart', icon: 'refresh', fn: noPower }];
  function noPower() { S.dialog({ title: 'Not during a shift', icon: 'shield-warn', text: 'Group Policy keeps security workstations running while an incident is open. Lock the screen if you need a coffee.', buttons: ['OK'] }); }
  function winx(x, y) { closeFly(); S.menu(x, y, [{ label: 'Installed apps', fn: () => startMenu('all') }, { label: 'Event Viewer', fn: () => S.open('eventvwr') }, { label: 'System', fn: () => S.open('settings', { page: 'about' }) }, { label: 'Services', fn: () => S.open('services') }, { label: 'Task Scheduler', fn: () => S.open('taskschd') }, '-', { label: 'Terminal', fn: () => S.open('terminal') }, { label: 'Terminal (Admin)', fn: async () => { if (await S.uac({ program: 'Terminal', icon: 'terminal', publisher: 'Microsoft Windows', path: 'C:\\Program Files\\WindowsApps\\WindowsTerminal.exe' })) S.open('terminal', { admin: true }); } }, '-', { label: 'Task Manager', fn: () => S.open('taskmgr') }, { label: 'Settings', fn: () => S.open('settings') }, { label: 'File Explorer', fn: () => S.open('explorer') }, { label: 'Search', fn: () => searchFly() }, { label: 'Run', fn: run }, '-', { label: 'Shut down or sign out', items: power() }, { label: 'Desktop', fn: () => WM.minimizeAll() }]); }
  const RUN = { cmd: ['terminal', { mode: 'cmd' }], powershell: ['terminal', { mode: 'ps' }], pwsh: ['terminal', { mode: 'ps' }], wt: ['terminal'], explorer: ['explorer'], regedit: ['regedit'], 'regedt32': ['regedit'], taskmgr: ['taskmgr'], notepad: ['notepad'], calc: ['calc'], eventvwr: ['eventvwr'], 'eventvwr.msc': ['eventvwr'], 'services.msc': ['services'], 'taskschd.msc': ['taskschd'], 'wf.msc': ['security', { tab: 'firewall' }], msedge: ['browser'], outlook: ['mail'], 'ms-settings:': ['settings'], control: ['settings'], mmc: ['services'], 'compmgmt.msc': ['services'] };
  let lastRun = '';
  /** The Run box: bottom left, not modal, remembers the last command. Browse opens Explorer. */
  function run() {
    const old = $('.runbox'); if (old) { old.querySelector('input').select(); old.querySelector('input').focus(); return; } closeFly(); const inp = el('input.input', { type: 'text', value: lastRun, 'aria-label': 'Open', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), ok = el('button.btn.primary', { type: 'submit', disabled: !lastRun }, 'OK');
    const close = () => box.remove(), box = el('form.runbox', { role: 'dialog', 'aria-label': 'Run', onsubmit: e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; lastRun = v; close(); S.run(v); } }, el('header', ico('app', 16), el('span.grow', 'Run'), el('button.toast-x', { type: 'button', 'aria-label': 'Close', html: B.Icons.svg('close', 12), onclick: close })), el('div.runbox-b', el('div.row', { style: { gap: '14px', alignItems: 'flex-start' } }, ico('app', 32), el('p', 'Type the name of a program, folder, document or Internet resource, and Windows will open it for you.')), el('label.row', { style: { gap: '12px' } }, el('span', 'Open:'), inp)), el('footer', ok, el('button.btn', { type: 'button', onclick: close }, 'Cancel'), el('button.btn', { type: 'button', onclick: () => { close(); S.open('explorer'); } }, 'Browse...')));
    inp.addEventListener('input', () => { ok.disabled = !inp.value.trim(); }); box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }); S.root.append(box); inp.focus(); inp.select();
  }
  S.run = function (v) { const k = v.toLowerCase().replace(/\.exe$/, ''); if (k === 'winver') return S.winver(); if (RUN[k]) return S.open(RUN[k][0], RUN[k][1]); if (/^https?:|^[\w-]+(\.[\w-]+)+(\/|$)/.test(k) && !/\.(txt|exe|msc)$/.test(k)) return S.open('browser', { url: v }); if (/^[a-z]:|^\\\\|^%/i.test(v)) return S.open('explorer', { address: v }); S.dialog({ title: v, icon: 'error', text: `Windows cannot find '${v}'. Make sure you typed the name correctly, and then try again.` }); };
  S.winver = () => S.dialog({ title: 'About this workstation', content: el('div.winver', el('div.row', { style: { gap: '14px', marginBottom: '12px' } }, ico('logo', 52), el('div', el('div', { style: { fontSize: '22px', fontWeight: 600 } }, 'BREACH'), el('div.muted', 'Simulated workstation'))), el('p', 'Version 25H2 (OS Build 26200.7019), simulated.'), el('p.muted', 'BREACH simulated workstation, not affiliated with Microsoft. Everything on this screen is fiction: no real network, no real files, no real malware.'), el('p.muted', 'Licensed to: HALDEN\\analyst')) });

  /* ---------- Start ---------- */
  const APPKW = { terminal: 'powershell cmd command prompt shell console', security: 'defender antivirus firewall virus', eventvwr: 'logs events', regedit: 'registry', taskmgr: 'processes performance', services: 'services.msc', taskschd: 'scheduled tasks', explorer: 'files folders', mail: 'outlook inbox phishing', browser: 'edge internet web', xdr: 'alerts network map hunt isolate', settings: 'control panel update', calc: 'math' };
  const startApps = () => B.Apps.all().filter(a => !a.hidden);
  function startMenu(view) {
    const m = el('div.start', { role: 'dialog', 'aria-label': 'Start' }); if (!openFly('start', m, $('.tb-start'))) return; sfx('click');
    function draw(v) {
      UI.clear(m); const sb = el('button.st-search', { type: 'button', onclick: () => searchFly() }, ico('search', 16), el('span', 'Search for apps, settings, and documents')); const main = el('div.st-main.scroll'); m.append(el('div.st-top', sb), main, foot());
      if (v === 'all') {
        main.append(el('div.st-h', el('b', 'All'), el('button.btn.small', { type: 'button', onclick: () => draw('home') }, ico('back', 12), 'Back'))); let L = ''; const list = el('div.st-all'); for (const a of startApps().sort((x, y) => x.name.localeCompare(y.name))) { const c = a.name[0].toUpperCase(); if (c !== L) { L = c; list.append(el('div.st-l', c)); } list.append(appRow(a)); } main.append(list);
      } else {
        main.append(el('div.st-h', el('b', 'Pinned'), el('button.btn.small', { type: 'button', onclick: () => draw('all') }, 'All', ico('chevron', 11))), el('div.st-grid', ...startApps().slice().sort((a, b) => order(a.id) - order(b.id)).slice(0, 18).map(a => { const b = el('button.st-app', { type: 'button', onclick: () => { if (!UI.justLongPressed()) S.open(a.id); } }, ico(a.icon, 32), el('span', a.name)); UI.menuOn(b, (x, y) => appMenu(a, x, y)); return b; })));
        const rec = recommended(); main.append(el('div.st-h', el('b', 'Recommended'), el('button.btn.small', { type: 'button', onclick: () => S.open('explorer', { home: true }) }, 'More', ico('chevron', 11))), el('div.st-rec', ...rec.map(r => el('button.st-r', { type: 'button', onclick: () => { closeFly(); r.fn(); } }, ico(r.icon, 28), el('span.col.grow', el('span.ell', r.label), el('span.muted.small.ell', r.sub))))));
      }
    }
    const appRow = a => { const b = el('button.st-row', { type: 'button', onclick: () => { if (!UI.justLongPressed()) S.open(a.id); } }, ico(a.icon, 24), el('span', a.name)); UI.menuOn(b, (x, y) => appMenu(a, x, y)); return b; };
    const foot = () => el('div.st-foot', el('button.st-user', { type: 'button', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); S.menu(r.left, r.top - 130, [{ label: 'Change account settings', icon: 'user', fn: () => S.open('settings', { page: 'accounts' }) }, { label: 'Lock', icon: 'lock', fn: () => S.lock() }]); } }, el('span.avatar', 'Y'), el('span', 'You')), el('button.st-pw', { type: 'button', 'aria-label': 'Power', title: 'Power', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); S.menu(r.right - 170, r.top - 156, power()); } }, ico('power', 18)));
    draw(view || 'home');
  }
  const ORD = 'browser mail explorer xdr terminal security taskmgr eventvwr services regedit taskschd notepad settings calc'.split(' '); const order = id => { const i = ORD.indexOf(id); return i < 0 ? 50 : i; };
  const appMenu = (a, x, y) => { const p = pins().includes(a.id); S.menu(x, y, [{ label: 'Open', icon: a.icon, fn: () => S.open(a.id) }, { label: p ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', fn: () => { P.pins = p ? pins().filter(i => i !== a.id) : pins().concat(a.id); save(); drawTaskbar(); } }]); };
  /** Remember something the player opened: {label,sub,icon,fn,dir}. */
  S.recent = r => { recents = [r].concat(recents.filter(x => x.label !== r.label)).slice(0, 12); };
  function recommended() {
    const out = recents.slice(0, 6).map(r => Object.assign({ sub: 'Recently opened' }, r)); const W = S.world; if (W && out.length < 6) { const fs = W.hosts['FS-01'], h = W.local; const files = [].concat(h ? h.fs.files('C:\\Users\\analyst', n => /\\(Documents|Desktop|Downloads)\\/i.test(n.path)).map(n => [h, n]) : [], fs ? fs.fs.files('C:\\Shares', n => /^(xlsx|docx|pdf|pptx|txt)$/.test(n.ext)).map(n => [fs, n]) : []); files.sort((a, b) => b[1].mtime - a[1].mtime); for (const [ho, n] of files) { if (out.length >= 6) break; if (out.some(o => o.label === n.name)) continue; out.push({ label: n.name, sub: ho.id === 'SOC-01' ? U.date(n.mtime) : ho.name + ' · ' + U.date(n.mtime), icon: B.Icons.forNode(n), fn: () => S.open('explorer', { host: ho.id, path: n.path, select: n.name }) }); } } return out;
  }

  /* ---------- search ---------- */
  const PAGES = [['System', 'system', 'display sound power'], ['About this workstation', 'about', 'winver version specs'], ['Personalization', 'personal', 'theme dark light wallpaper background colors'], ['Network & internet', 'network', 'ethernet ip dns'], ['Windows Update', 'update', 'patch kb fleet'], ['Accounts', 'accounts', 'users pin'], ['Time & language', 'time', 'clock date'], ['Accessibility', 'access', 'text size motion keyboard']];
  function find(q) {
    q = q.toLowerCase(); const R = { apps: [], settings: [], files: [], hosts: [], people: [] }; if (!q) return R; const W = S.world;
    R.apps = startApps().filter(a => (a.name + ' ' + (APPKW[a.id] || '')).toLowerCase().includes(q)).sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)).map(a => ({ label: a.name, icon: a.icon, kind: 'App', app: a, open: () => S.open(a.id) }));
    R.settings = PAGES.filter(p => (p[0] + ' ' + p[2]).toLowerCase().includes(q)).map(p => ({ label: p[0], icon: 'settings', kind: 'System settings', open: () => S.open('settings', { page: p[1] }) }));
    if (W && q.length > 1) {
      for (const h of W.hostList) { if (!h.online) continue; for (const root of h.id === 'SOC-01' ? ['C:\\Users\\analyst'] : ['C:\\Shares', 'C:\\Users']) for (const n of h.fs.files(root, n => !n.hidden && !/\\AppData\\/i.test(n.path) && n.name.toLowerCase().includes(q)).slice(0, 12)) R.files.push({ label: n.name, icon: B.Icons.forNode(n), kind: 'Document', sub: `\\\\${h.name}\\${n.path.replace(/^C:\\Shares\\/i, '').replace(/^C:/i, 'C$')}`, node: n, host: h, open: () => S.open('explorer', { host: h.id, path: n.path, select: n.name }) }); if (h.name.toLowerCase().includes(q) || h.ip.includes(q)) R.hosts.push({ label: h.name, icon: B.Icons.forHost(h), kind: 'Computer', sub: h.ip + ' · ' + h.desc, host: h, open: () => S.open('explorer', { address: '\\\\' + h.name }) }); }
      for (const u of W.domain.users.values()) if (u.title && (u.full + u.sam).toLowerCase().includes(q)) R.people.push({ label: u.full, icon: 'user', kind: u.title, sub: 'HALDEN\\' + u.sam, open: () => S.open('browser', { url: 'halden.example/directory' }) });
    }
    R.files = R.files.slice(0, 24); return R;
  }
  function searchFly(q0) {
    const inp = el('input', { type: 'text', placeholder: 'Search for apps, settings, and documents', spellcheck: false, autocomplete: 'off', 'aria-label': 'Search' }); const body = el('div.sr-body'); let tab = 'all', cur = 0, flat = [];
    const tabs = el('div.sr-tabs', ...[['all', 'All'], ['apps', 'Apps'], ['files', 'Documents'], ['settings', 'Settings'], ['hosts', 'Computers'], ['people', 'People']].map(([k, l]) => el('button', { type: 'button', dataset: { k }, onclick: () => { tab = k; draw(); inp.focus(); } }, l))); const n = el('div.sr', { role: 'dialog', 'aria-label': 'Search' }, el('div.sr-in', ico('search', 18), inp), tabs, body);
    if (!openFly('search', n, $('.tb-search'))) return; inp.value = q0 || ''; let t = 0; inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { cur = 0; draw(); }, 70); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && flat[cur]) { e.preventDefault(); const f = flat[cur]; closeFly(); f.open(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = U.clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, flat.length - 1); mark(); } });
    const row = (r, big) => { const i = flat.push(r) - 1; return el('button.sr-r' + (big ? '.big' : ''), { type: 'button', dataset: { i }, onpointerenter: e => { if (e.pointerType === 'mouse' && cur !== i) { cur = i; mark(); } }, onclick: () => { closeFly(); r.open(); } }, ico(r.icon, big ? 36 : 20), el('span.col.grow', el('span.ell', r.label), big || r.sub ? el('span.muted.small.ell', big ? r.kind : r.sub) : null), big ? null : ico('chevron', 12)); };
    function mark() { body.querySelectorAll('.sr-r').forEach(r => r.classList.toggle('on', +r.dataset.i === cur)); const o = body.querySelector('.sr-r.on'); if (o) o.scrollIntoView({ block: 'nearest' }); detail(flat[cur]); }
    function detail(r) { const d = body.querySelector('.sr-d'); if (!d) return; UI.clear(d); if (!r) return; const acts = [['Open', 'external', r.open]]; if (r.app) { acts.push([pins().includes(r.app.id) ? 'Unpin from taskbar' : 'Pin to taskbar', 'pin', () => { const p = pins().includes(r.app.id); P.pins = p ? pins().filter(i => i !== r.app.id) : pins().concat(r.app.id); save(); drawTaskbar(); }]); } if (r.node) { acts.push(['Open file location', 'folder', r.open]); if (B.UIEvidence && B.UIEvidence.analyze) acts.push(['Analyze', 'scan', () => B.UIEvidence.analyze(r.host.id, 'file', r.node.path)]); } if (r.host && !r.node) acts.push(['Task Manager', 'taskmgr', () => S.open('taskmgr', { host: r.host.id })], ['Event Viewer', 'eventvwr', () => S.open('eventvwr', { host: r.host.id })]);
      UI.add(d, [el('div.sr-dh', ico(r.icon, 64), el('div.sr-dn', r.label), el('div.muted', r.kind)), r.node ? el('div.sr-meta', el('span.muted', 'Location'), el('span', r.sub), el('span.muted', 'Last modified'), el('span', U.date(r.node.mtime) + ' ' + U.time(r.node.mtime))) : null, el('div.sr-acts', ...acts.map(a => el('button', { type: 'button', onclick: () => { closeFly(); a[2](); } }, ico(a[1], 16), a[0])))]); }
    function draw() {
      UI.clear(body); flat = []; tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === tab)); const q = inp.value.trim();
      if (!q) { const top = startApps().sort((a, b) => order(a.id) - order(b.id)).slice(0, 6); body.append(el('div.sr-l.scroll', el('div.sr-h', 'Suggested'), ...recommended().slice(0, 6).map(r => row({ label: r.label, icon: r.icon, sub: r.sub, kind: 'Document', open: r.fn }))), el('div.sr-home.scroll', el('div.sr-h', 'Top apps'), el('div.sr-top', ...top.map(a => el('button', { type: 'button', onclick: () => S.open(a.id) }, ico(a.icon, 32), el('span', a.name)))), el('div.sr-card', el('b', 'Tip from the night shift'), el('span', 'Search finds hosts too. Type FS-01 and open its log from here.')))); return; }
      const R = find(q), l = el('div.sr-l.scroll'); const G2 = { apps: 'Apps', settings: 'Settings', files: 'Documents', hosts: 'Computers', people: 'People' }; const keys = tab === 'all' ? Object.keys(G2) : [tab]; let first = true; for (const k of keys) { const list = R[k].slice(0, tab === 'all' ? 5 : 40); if (!list.length) continue; if (first) { l.append(el('div.sr-h', 'Best match'), row(list.shift(), true)); first = false; } if (list.length) l.append(el('div.sr-h', G2[k]), ...list.map(r => row(r))); }
      if (first) { l.append(el('div.sr-none', `No results for "${q}"`)); body.append(l); return; } body.append(l, el('div.sr-d.scroll')); mark();
    }
    draw(); inp.focus({ preventScroll: true });
  }

  /* ---------- quick settings ---------- */
  function quick() {
    const tile = (name, icon, on, fn, chev) => { const b = el('button.qs-t' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(!!on), onclick: () => fn(b) }, el('span.qs-b', ico(icon, 18), chev ? ico('chevron', 11) : null), el('span.qs-n', name)); return b; }; const flip = (k, b) => { P[k] = !P[k]; b.classList.toggle('on', P[k]); S.applyDisplay(); drawBell(); };
    const slide = (icon, v, fn) => { const i = el('span.ico', { html: B.Icons.svg(icon, 18) }); const r = el('input.range', { type: 'range', min: '0', max: '100', value: String(v), 'aria-label': icon, oninput: () => { r.style.setProperty('--v', r.value + '%'); fn(+r.value, i); } }); r.style.setProperty('--v', v + '%'); return el('div.qs-s', i, r); };
    const n = el('div.qs', { role: 'dialog', 'aria-label': 'Quick settings' }, el('div.qs-g', tile('Ethernet', 'ethernet', true, () => { closeFly(); S.open('settings', { page: 'network' }); }, true), tile('Bluetooth', 'bluetooth', P.bt, b => flip('bt', b)), tile('Airplane mode', 'airplane', false, () => S.toast({ app: 'Network', icon: 'ethernet', title: 'Airplane mode is managed', text: 'Your organisation keeps this workstation online during a shift.', quiet: true })), tile('Energy saver', 'leaf', P.saver, b => flip('saver', b)), tile('Night light', 'nightlight', P.night, b => flip('night', b)), tile('Focus', 'focus', P.focus, b => flip('focus', b))), slide('sun', P.bright, v => { P.bright = Math.max(15, v); S.applyDisplay(); }), slide(P.vol ? 'volume' : 'volume-off', P.vol, (v, i) => { S.volume(v); i.innerHTML = B.Icons.svg(v ? 'volume' : 'volume-off', 18); }), el('div.qs-f', el('span.row', ico('battery', 18), el('span', '87%')), el('span.grow'), el('button', { type: 'button', 'aria-label': 'Accessibility', title: 'Accessibility', onclick: () => S.open('settings', { page: 'access' }) }, ico('accessibility', 18)), el('button', { type: 'button', 'aria-label': 'All settings', title: 'All settings', onclick: () => S.open('settings') }, ico('gear', 18)))); openFly('qs', n, $('.tray-q'));
  }

  /* ---------- notification centre and calendar ---------- */
  let calOff = 0; function center2() { calOff = 0; const n = el('div.nc', el('div.nc-n'), el('div.nc-c')); if (!openFly('nc', n, $('.tray-clock'), () => { for (const x of notes) x.unread = false; drawBell(); })) return; UI.clear($('.toasts')); drawNotes(); drawCal(); }
  function drawNotes() {
    const b = $('.nc-n'); if (!b) return; UI.clear(b); b.append(el('div.nc-h', el('b', 'Notifications'), el('span.grow'), el('button', { type: 'button', title: 'Do not disturb', 'aria-label': 'Do not disturb', 'aria-pressed': String(P.focus), onclick: () => { P.focus = !P.focus; save(); drawNotes(); drawBell(); } }, ico(P.focus ? 'focus' : 'bell', 16)), notes.length ? el('button.nc-cl', { type: 'button', onclick: () => { notes = []; drawNotes(); drawBell(); } }, 'Clear all') : null));
    const l = el('div.nc-l.scroll'); if (!notes.length) l.append(el('div.nc-none', 'No new notifications')); const groups = new Map(); for (const n of notes) { if (!groups.has(n.app)) groups.set(n.app, []); groups.get(n.app).push(n); }
    for (const [app, ns] of groups) { l.append(el('div.nc-g', ico(ns[0].icon, 16), el('span', app))); for (const n of ns.slice(0, 8)) l.append(el('div.nc-i' + (n.sev ? '.' + n.sev : ''), { role: 'button', tabindex: 0, onclick: () => { closeFly(); if (n.onclick) n.onclick(); } }, el('div.row', el('span.muted.small.grow', U.time(n.at)), el('button.toast-x', { type: 'button', 'aria-label': 'Dismiss', html: B.Icons.svg('close', 11), onclick: e => { e.stopPropagation(); notes.splice(notes.indexOf(n), 1); drawNotes(); drawBell(); } })), el('b', n.title), n.text ? el('div.muted', n.text) : null)); } b.append(l);
  }
  function drawCal() {
    const b = $('.nc-c'); if (!b) return; UI.clear(b); const d = now(), m0 = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + calOff, 1)), y = m0.getUTCFullYear(), m = m0.getUTCMonth(); const g = el('div.cal'); for (const x of ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']) g.append(el('span.cal-w', x)); const s = new Date(Date.UTC(y, m, 1 - m0.getUTCDay())); for (let i = 0; i < 42; i++) { const c = new Date(s.getTime() + i * 864e5); g.append(el('span.cal-d' + (c.getUTCMonth() !== m ? '.off' : '') + (c.toDateString() === d.toDateString() && !calOff ? '.today' : ''), el('i', String(c.getUTCDate())))); }
    b.append(el('div.nc-h', el('b', longDate(d))), el('div.cal-h', el('b', `${MON[m]} ${y}`), el('span.grow'), el('button', { type: 'button', 'aria-label': 'Previous month', onclick: () => { calOff--; drawCal(); } }, ico('chevron-up', 14)), el('button', { type: 'button', 'aria-label': 'Next month', onclick: () => { calOff++; drawCal(); } }, ico('chevron-down', 14))), g);
  }

  /* ---------- desktop ---------- */
  function deskItems() {
    const out = [{ name: 'Recycle Bin', icon: 'recycle', open: () => S.open('explorer', { recycle: true }) }, { name: 'This PC', icon: 'pc', open: () => S.open('explorer', { pc: true }) }, { name: 'Network', icon: 'network', open: () => S.open('explorer', { network: true }) }]; const W = S.world; if (!W) return out;
    if (W.hosts['FS-01']) out.push({ name: 'Shared files (FS-01)', icon: 'folder', lnk: true, open: () => S.open('explorer', { address: '\\\\FS-01' }) }); if (B.Apps.has('xdr')) out.push({ name: B.Apps.get('xdr').name, icon: 'xdr', lnk: true, open: () => S.open('xdr') }); if (B.Apps.has('mail')) out.push({ name: 'Security Mailbox', icon: 'mail', lnk: true, open: () => S.open('mail') });
    for (const n of (W.local.fs.list('C:\\Users\\analyst\\Desktop') || [])) out.push({ name: n.name, icon: B.Icons.forNode(n), node: n, open: () => B.FileOpen ? B.FileOpen(W.local, n) : S.open('explorer', { path: n.path }) }); return out;
  }
  let deskSig = ''; function drawDesk(force) {
    const g = $('.desk-g'); if (!g) return; const items = deskItems(), sig = items.map(i => i.name + i.icon).join('|'); if (sig === deskSig && !force) return; deskSig = sig; UI.clear(g);
    for (const i of items) { let last = 0; const b = el('div.di', { role: 'button', tabindex: 0, 'aria-label': i.name, onclick: e => { e.stopPropagation(); if (UI.justLongPressed()) return; const t = Date.now(); if (t - last < 500) { last = 0; i.open(); } else { last = t; if (!e.ctrlKey) desel(); b.classList.add('sel'); } }, onkeydown: e => { if (e.key === 'Enter') i.open(); } }, el('span.di-i', ico(i.icon, 48), i.lnk ? el('span.di-l', { html: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 8c0-3 1.500-4.500 5-4.500M5 1.300 7.500 3.500 5 5.800" fill="none" stroke="#0b57a8" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/></svg>' }) : null), el('span.di-n', i.name)); UI.menuOn(b, (x, y) => { desel(); b.classList.add('sel'); S.menu(x, y, [{ label: 'Open', icon: i.icon, fn: i.open }, i.node ? '-' : null, i.node && B.UIEvidence && B.UIEvidence.analyze ? { label: 'Analyze', icon: 'scan', fn: () => B.UIEvidence.analyze('SOC-01', 'file', i.node.path) } : null, i.node ? { label: 'Rename', icon: 'rename', fn: async () => { const r = await S.dialog({ title: 'Rename', input: { value: i.node.name }, buttons: ['Rename', 'Cancel'] }); if (r.button === 'Rename' && r.value.trim()) { S.world.local.fs.rename(i.node.path, r.value.trim().replace(/[\\/:*?"<>|]/g, '')); drawDesk(true); } } } : null, i.node ? { label: 'Delete', icon: 'delete', fn: () => { B.act('deleteFile', { host: 'SOC-01', path: i.node.path }); drawDesk(true); } } : null, i.node && B.FileProps ? { label: 'Properties', icon: 'props', fn: () => B.FileProps(S.world.local, i.node) } : null]); }); g.append(b); }
  }
  const desel = () => S.root.querySelectorAll('.di.sel').forEach(d => d.classList.remove('sel'));
  function deskMenu(x, y) {
    const mk = async (what) => { const W = S.world.local, base = what === 'dir' ? 'New folder' : 'New Text Document.txt'; let n = base, i = 2; while (W.fs.exists('C:\\Users\\analyst\\Desktop\\' + n)) n = base.replace(/(\.txt)?$/, ` (${i++})$1`); if (what === 'dir') W.fs.mkdir('C:\\Users\\analyst\\Desktop\\' + n, { owner: 'HALDEN\\analyst' }); else W.fs.write('C:\\Users\\analyst\\Desktop\\' + n, { content: '', size: 0, owner: 'HALDEN\\analyst' }); drawDesk(); };
    S.menu(x, y, [{ label: 'View', icon: 'grid', items: [{ label: 'Large icons', checked: P.icons === 'l', fn: () => setI('l') }, { label: 'Medium icons', checked: !P.icons || P.icons === 'm', fn: () => setI('m') }, { label: 'Small icons', checked: P.icons === 's', fn: () => setI('s') }, '-', { label: 'Show desktop icons', checked: !P.noicons, fn: () => { P.noicons = !P.noicons; save(); $('.desk-g').hidden = P.noicons; } }] }, { label: 'Refresh', icon: 'refresh', fn: () => { const g = $('.desk-g'); g.style.opacity = 0; setTimeout(() => { g.style.opacity = ''; drawDesk(true); }, 90); } }, '-', { label: 'New', icon: 'new', items: [{ label: 'Folder', icon: 'folder', fn: () => mk('dir') }, { label: 'Text Document', icon: 'file-text', fn: () => mk('txt') }] }, { label: 'Next desktop background', icon: 'pictures', fn: () => { const l = B.Art.list, i = l.findIndex(w => w.id === (wallNow || P.wall)); S.setWallpaper(l[(i + 1) % l.length].id); } }, '-', { label: 'Display settings', icon: 'pc', fn: () => S.open('settings', { page: 'system' }) }, { label: 'Personalize', icon: 'palette', fn: () => S.open('settings', { page: 'personal' }) }, '-', { label: 'Open in Terminal', icon: 'terminal', fn: () => S.open('terminal') }]);
  }
  const setI = v => { P.icons = v; save(); $('.desk-g').dataset.size = v; };
  function deskPointer(desk) {
    let st = null, box = null; UI.menuOn(desk, deskMenu); desk.addEventListener('pointerdown', e => { if (e.target.closest('.di')) return; desel(); if (WM.active) { WM.active.el.classList.remove('active'); WM.active = null; WM.em.emit('change'); } if (e.button || e.pointerType !== 'mouse') return; st = { x: e.clientX, y: e.clientY }; desk.setPointerCapture(e.pointerId); });
    desk.addEventListener('pointermove', e => { if (!st) return; const x = Math.min(st.x, e.clientX), y = Math.min(st.y, e.clientY), w = Math.abs(e.clientX - st.x), h = Math.abs(e.clientY - st.y); if (!box && w + h < 6) return; if (!box) desk.append(box = el('div.lasso')); const o = desk.getBoundingClientRect(); box.style.cssText = `left:${x - o.left}px;top:${y - o.top}px;width:${w}px;height:${h}px`; for (const d of desk.querySelectorAll('.di')) { const r = d.getBoundingClientRect(); d.classList.toggle('sel', r.left < x + w && r.right > x && r.top < y + h && r.bottom > y); } });
    const up = () => { st = null; if (box) { box.remove(); box = null; } }; desk.addEventListener('pointerup', up); desk.addEventListener('pointercancel', up);
  }

  /* ---------- boot, lock, login ---------- */
  function bootScreen(done) { const b = el('div.boot', el('div.boot-l', { html: B.Icons.svg('logo', 112) }), el('div.boot-s', ...Array.from({ length: 6 }, (_, i) => el('i', { style: { '--i': i } })))); S.root.append(b); sfx('boot'); let fin = false; const go = () => { if (fin) return; fin = true; clearTimeout(t); if (WM.calm()) b.remove(); else b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => b.remove(); done(); }; const t = later(2300, go); b.addEventListener('click', go); }
  S.lock = function (cb) {
    if (!S.root) return; closeFly(); closeMenu(); if (B.Shell.osk) B.Shell.osk(null); if (cb) unlockCb = cb; const old = $('.lock'); if (old) old.remove(); locked = true; S.locked = true; S.root.classList.add('is-locked');
    const front = el('div.lk-front', el('div.lk-top', el('div.lk-time'), el('div.lk-date')), el('div.lk-card', el('span', { html: WX.replace(/width="26" height="26"/, 'width="40" height="40"') }), el('div', el('b', '9°C'), el('div', 'Halden Harbour'), el('div.lk-sm', 'Light rain, cranes running'))), el('div.lk-hint', coarse() ? 'Swipe up to unlock' : 'Click or press any key'), el('div.lk-st', ico('ethernet', 20), ico('battery', 22)));
    const bg = el('div.lk-bg'); B.Art.apply(bg, 'lock', false, B.Art.full()); const lk = el('div.lock', bg, front); S.root.append(lk); tick(); let st = null, up = false;
    const raise = () => { if (up) return; up = true; sfx('click'); lk.classList.add('in'); if (WM.calm()) front.remove(); else front.animate([{ transform: front.style.transform || 'none', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).onfinish = () => front.remove(); login(lk); };
    front.addEventListener('pointerdown', e => { st = e.clientY; front.setPointerCapture(e.pointerId); }); front.addEventListener('pointermove', e => { if (st !== null) front.style.transform = `translateY(${Math.min(0, e.clientY - st)}px)`; }); front.addEventListener('pointerup', e => { if (st === null) return; const d = st - e.clientY; st = null; if (d > 60 || Math.abs(d) < 8) raise(); else { front.style.transition = 'transform .2s'; front.style.transform = ''; } });
    lk._key = e => { if (!up) { if (!/^(Shift|Control|Alt|Meta|F\d+)$/.test(e.key)) { e.preventDefault(); raise(); } return; } if (lk._pin) lk._pin(e); };
  };
  function login(lk) {
    let v = '', busy = false; const box = el('div.pin-f', { 'aria-label': 'PIN', role: 'group' }), msg = el('div.pin-m', { role: 'status' }), pad = el('div.pin-pad', { hidden: !coarse() });
    const draw = () => { UI.clear(box); UI.add(box, [v ? el('span.pin-d', '●'.repeat(v.length)) : el('span.pin-p', 'PIN'), el('i.pin-c'), el('span.grow'), v ? el('button.pin-go', { type: 'button', 'aria-label': 'Submit', html: B.Icons.svg('forward', 16), onclick: check }) : null]); }; const put = k => { if (busy) return; msg.textContent = ''; if (k === '<') v = v.slice(0, -1); else if (v.length < 4) v += k; sfx('tick'); draw(); if (v.length === 4) { busy = true; setTimeout(check, 140); } };
    const card = el('div.lg', el('div.lg-av', 'Y'), el('div.lg-n', 'You'), el('div.lg-d', 'HALDEN\\analyst'), box, msg, el('button.lg-o', { type: 'button', onclick: () => { msg.textContent = 'It is on the sticky note. Everybody can see that.'; } }, 'I forgot my PIN'), pad, el('button.lg-o', { type: 'button', onclick: () => { pad.hidden = !pad.hidden; } }, 'PIN pad'));
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<']) pad.append(k === '' ? el('span') : el('button', { type: 'button', 'aria-label': k === '<' ? 'Delete' : k, onpointerdown: e => e.preventDefault(), onclick: () => put(k), html: k === '<' ? B.Icons.svg('backspace', 20) : k }));
    const note = el('button.sticky', { type: 'button', onclick: () => { v = ''; draw(); PIN.split('').forEach((d, i) => setTimeout(() => put(d), 90 * i)); } }, el('span.st-tape'), el('span', 'PIN:'), el('b', PIN), el('small', '(yes, on the monitor.', el('br'), 'no, do not tell IT)')); lk.append(card, note, el('div.lg-corner', ico('ethernet', 20), el('button', { type: 'button', 'aria-label': 'Power', onclick: noPower }, ico('power', 20)))); draw();
    lk._pin = e => { if (/^\d$/.test(e.key)) { e.preventDefault(); put(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); put('<'); } else if (e.key === 'Enter') { e.preventDefault(); check(); } };
    function check() { if (v !== PIN) { busy = false; if (!v) return; v = ''; draw(); msg.textContent = 'The PIN is incorrect. Try again.'; sfx('wrong'); if (!WM.calm()) box.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], { duration: 260 }); return; } busy = true; lk._pin = null; UI.clear(card).append(el('div.lg-av', 'Y'), el('div.lg-n', 'You'), el('div.lg-w', el('div.boot-s.sm', ...Array.from({ length: 6 }, (_, i) => el('i', { style: { '--i': i } }))), 'Welcome')); note.remove(); sfx('login'); later(WM.calm() ? 80 : 950, () => unlock(lk)); }
  }
  function unlock(lk) { locked = false; S.locked = false; S.root.classList.remove('is-locked'); if (WM.calm()) lk.remove(); else lk.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => lk.remove(); const cb = unlockCb; unlockCb = null; if (cb) cb(); }

  /* ---------- world events that belong to the shell ---------- */
  function wire(w) {
    const em = (ev, fn) => bag.push(w.em.on(ev, fn)); let nt = 0; const alerts = () => { clearTimeout(nt); nt = setTimeout(() => S.badge('xdr', w.alerts.filter(a => a.status === 'new').length), 60); };
    em('alert', a => { alerts(); if (S.autoAlerts === false || !/high|critical/.test(a.sev)) return; S.toast({ app: a.source === 'XDR' ? (B.Apps.get('xdr') || { name: 'XDR' }).name : a.source, icon: 'shield-bad', title: a.title, text: [a.host, a.detail].filter(Boolean).join(' · ').slice(0, 150), sev: a.sev, inXdr: true, onclick: () => S.open('xdr', { tab: 'alerts', host: a.host, alert: a.id }) }); }); em('alert:upd', alerts); alerts(); if (B.MailBadge) bag.push(B.MailBadge(w));
    em('job', ({ j, what }) => { if (S.autoAlerts === false || what !== 'done' || j.name === 'analyze' || !j.result || !j.result.msg) return; S.toast({ app: 'Halden Response', icon: 'success', title: j.label, text: j.result.msg, silent: true, inXdr: true }); });
    em('act', ({ name, p, r }) => { if (name === 'deleteFile' && r.ok) { S.recycled.unshift({ name: B.VFS.basename(p.path), from: p.path, host: p.host && p.host.id || p.host, t: w.now() }); drawDesk(); } });
  }
  S.recycled = [];

  /* ---------- keyboard ---------- */
  function keys() {
    let meta = false; on(D, 'keydown', e => {
      if (locked) { const l = $('.lock'); if (l && l._key && !e.target.closest('input,textarea')) l._key(e); return; }
      if (e.key === 'Meta') { meta = true; return; } const m = meta; meta = false;
      if (e.key === 'Escape' && !e.ctrlKey && !e.defaultPrevented) { if (menus.length) return closeMenu(); if (WM.overviewOpen()) return WM.endOverview(); if (fly) return closeFly(); WM.closeLayouts(); return; }
      if (e.altKey && e.key === 'Tab') { e.preventDefault(); closeFly(); WM.overview(true, e.shiftKey ? -1 : 1); return; } if (e.altKey && e.key === 'F4') { e.preventDefault(); if (WM.active) WM.active.close(); return; } if (e.ctrlKey && e.shiftKey && e.key === 'Escape') { e.preventDefault(); S.open('taskmgr'); return; } if (e.ctrlKey && e.key === 'Escape') { e.preventDefault(); startMenu(); return; } if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w' && WM.active && /^(explorer|notepad)$/.test(WM.active.app.id) && !e.defaultPrevented) { e.preventDefault(); WM.active.close(); return; }
      if (e.metaKey && !e.ctrlKey && !e.altKey) { const k = e.key.toLowerCase(), A = WM.active; const f = { e: () => S.open('explorer'), r: run, l: () => S.lock(), d: () => WM.minimizeAll(), m: () => WM.minimizeAll(), tab: () => WM.overviewOpen() ? WM.endOverview() : WM.overview(), v: () => S.toast({ app: 'Clipboard', icon: 'copy', title: S.clipText ? 'On the clipboard' : 'The clipboard is empty', text: S.clipText ? String(S.clipText).slice(0, 160) : 'Copy something first. History is turned off by your organisation.', quiet: true }), i: () => S.open('settings'), s: () => searchFly(), x: () => winx(20, G.innerHeight - 60), a: quick, n: center2, arrowleft: () => A && A.snapTo([0, 0, .5, 1]), arrowright: () => A && A.snapTo([.5, 0, .5, 1]), arrowup: () => A && !A.max && A.toggleMax(), arrowdown: () => A && (A.max || A.snap ? A.unsnap() : A.minimize()) }[k]; if (f && !(k === 'r' && m === false)) { e.preventDefault(); f(); } }
    }); on(D, 'keyup', e => { if (e.key === 'Meta' && meta && !locked) { meta = false; startMenu(); } if (e.key === 'Alt') WM.endOverview(true); });
    on(D, 'pointerdown', e => { if (menus.length && !e.target.closest('.menu')) closeMenu(); if (fly && !fly.el.contains(e.target) && !(fly.btn && fly.btn.contains(e.target)) && !e.target.closest('.menu,.osk,.modal,.uac-w,.toasts')) { if (fly.name.startsWith('pv') && e.target.closest(`.tb-app[data-app="${fly.name.slice(2)}"]`)) return; if (fly.name === 'nc' && e.target.closest('.tray-clock,.tray-bell')) return; closeFly(); } }, true);
    on(G, 'resize', () => { drawTaskbar(); WM.relayout(); }); on(D, 'focusin', e => { if (e.target.matches && e.target.matches('input:not([type=range]):not([type=checkbox]),textarea')) S._lastInput = e.target; }); on(D, 'contextmenu', e => { if (S.root && S.root.contains(e.target) && !e.target.closest('.selectable,input,textarea')) e.preventDefault(); }); on(G, 'resize', () => { closeMenu(); WM.relayout(); });
  }

  /* ---------- lifecycle ---------- */
  /** opts: {skipLogin, onReady, skipBoot} */
  S.boot = function (world, opts) {
    opts = opts || {}; if (S.root) S.teardown(); S.world = world; notes = []; recents = []; badges = {}; wallNow = null; lastWall = null; deskSig = ''; S.recycled = []; D.documentElement.dataset.osTheme = P.theme;
    const wins = el('div.wins'), desk = el('div.desk', el('div.desk-g', { hidden: !!P.noicons, dataset: { size: P.icons || 'm' } })); S.root = el('div#bos', el('div.wall'), el('div.work', desk, wins), buildTaskbar(), el('div.toasts'), el('div.fx.fx-night', { hidden: true }), el('div.fx.fx-dim')); D.body.append(S.root); WM.init(wins); deskPointer(desk); drawWall(); S.applyDisplay(); S.volume(P.vol); keys(); wire(world); bag.push(WM.em.on('change', drawTaskbar)); drawTaskbar(); drawDesk(); drawBell(); tick(); every(400, tick); every(1500, () => drawDesk()); if (B.OSK) B.OSK.init(on);
    const ready = () => { S.ready = true; if (opts.onReady) opts.onReady(); }; if (opts.skipLogin) { ready(); return S; } locked = true; S.locked = true; S.root.classList.add('is-locked'); if (opts.skipBoot) S.lock(ready); else B.Art.apply(el('i'), 'lock', false, B.Art.full()), bootScreen(() => S.lock(ready)); return S;
  };
  S.teardown = function () {
    if (!S.root) return; S.ready = false; closeFly(); closeMenu(); WM.closeAll(); if (B.OSK) B.OSK.close(); for (const f of bag.splice(0)) { try { f(); } catch (e) { console.error(e); } } unlockCb = null; locked = false; S.locked = false; S.root.remove(); S.root = null; S.world = null; S._lastInput = null; S._lt = null;
  };
  S.now = now; S.coarse = coarse; S.sfx = sfx; S.longDate = longDate; S.startMenu = startMenu; S.search = searchFly; S.quick = quick; S.notifications = center2; S.fileChanged = () => drawDesk(true);
  D.documentElement.dataset.osTheme = P.theme;
})(typeof globalThis !== 'undefined' ? globalThis : window);
