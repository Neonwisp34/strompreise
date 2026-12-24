/* Shared helpers for the defender tools (B.AppKit), the evidence router and the report card (B.UIEvidence).
   Everything shown here is either visible machine state or the content of a finished analysis report. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, S = B.Shell, VFS = B.VFS;

  /* ================================================================== shared kit */
  const K = B.AppKit = {};
  K.world = () => S.world;
  K.icon = n => (B.Icons && B.Icons.has && !B.Icons.has(n) ? 'app' : n);
  /** Player-visible machine state → label, CSS class. */
  K.STATE = { clean: ['Healthy', 'ok'], suspicious: ['Suspicious', 'warn'], compromised: ['Confirmed threat', 'crit'], isolated: ['Isolated', 'iso'], offline: ['Offline', 'off'], encrypted: ['Encrypted', 'crit'], honeypot: ['Decoy', 'decoy'] };
  K.state = h => { const k = S.world.knownState(h); return { k, label: K.STATE[k][0], cls: K.STATE[k][1] }; };
  /** Clock time of an event in simulated time, given game seconds. */
  K.at = t => U.timeS(new Date(B.World.START + t * B.World.SCALE * 1000));
  K.simDur = s => { s = Math.round(s); return s < 90 ? s + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' h'; };
  K.hostIcon = h => (B.Icons.forHost ? B.Icons.forHost(h) : 'pc');

  /** Short confirmation line at the bottom of a window. */
  K.snack = function (win, text, kind) {
    if (!win || win.closed || !text) return; let s = win.body.querySelector(':scope > .ak-snack'); if (s) s.remove();
    s = el('div.ak-snack' + (kind ? '.' + kind : ''), { role: 'status', onclick: () => s.remove() }, UI.icon(kind === 'bad' ? 'warn' : kind === 'info' ? 'info' : 'success', 16), el('span', text)); win.body.append(s); setTimeout(() => s.remove(), 3600);
  };
  /** Run a defender action and report the outcome in the window. Failures are announced by B.act itself. */
  K.act = function (win, name, params) { const r = B.act(name, params) || { ok: false }; if (r.ok) K.snack(win, r.msg, r.job ? 'info' : ''); return r; };
  K.confirm = async function (title, text, yes, icon) { const r = await S.dialog({ title, text, icon: icon || 'warn', buttons: [yes || 'Yes', 'Cancel'], danger: true }); return r.button === (yes || 'Yes'); };
  K.menuAt = (b, items) => { const r = b.getBoundingClientRect(); S.menu(r.left, r.bottom + 3, items); };
  /** Verdict the player already has for something, or null. Reports are the only source. */
  K.verdict = (host, kind, ref) => { if (!S.world.reports.size) return null; const c = K.canon(host, kind, ref), r = S.world.reports.get((c.host || '') + kind + c.ref) || S.world.reports.get((host || '') + kind + ref); return r ? r.verdict : null; };
  /** Registry path with full hive name and the key names as stored. */
  K.regPath = (h, p) => { let k = h.reg.key(p); if (!k) return B.Registry.norm(p); const a = []; for (; k && k.parent; k = k.parent) a.unshift(k.name); return a.join('\\'); };
  /** One spelling per thing, so an alert, a list row and a report about it meet. */
  K.canon = function (host, kind, ref) {
    const w = S.world, h = host && w.host(host); let o = null; if (kind === 'proc' || kind === 'event') ref = +ref;
    if (kind === 'reg' && h) { const i = String(ref).lastIndexOf('|'), v = h.reg.getv(ref.slice(0, i), ref.slice(i + 1)); ref = K.regPath(h, ref.slice(0, i)) + '|' + (v ? v.name : ref.slice(i + 1)); }
    else if (h && kind === 'file') { o = h.fs.get(ref); if (o) ref = o.path; } else if (h && kind === 'task') { o = h.task(ref); if (o) ref = o.path; } else if (h && kind === 'service') { o = h.svc(ref); if (o) ref = o.name; }
    else if (kind === 'user') { const n = String(ref).split('\\').pop().toLowerCase(), l = h && h.users.get(n), u = l ? null : w.du(n); if (l) ref = l.name; else if (u) { ref = u.sam; host = null; } } else if (kind === 'mail') host = null;
    return { host: host || null, ref };
  };
  K.vdot = v => (v ? el('i.ak-v.' + { malicious: 'crit', suspicious: 'warn', clean: 'ok' }[v], { title: { malicious: 'Analyzed: malicious', suspicious: 'Analyzed: suspicious', clean: 'Analyzed: legitimate' }[v] }) : null);
  K.memMB = h => (h.role === 'workstation' ? 16096 : h.role === 'honeypot' ? 8192 : 32480);
  K.copy = t => { try { if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => { }); } catch (_) { } };

  /** "Connect to another computer": keeps the window's current host, title and an offline curtain. */
  K.host = function (win, args, title, onChange) {
    const w = S.world, start = (args && args.host && w.host(args.host)) || w.local; let cur = start;
    const nm = el('span.ell'), dot = el('i.ak-dot'); const btn = el('button.btn.ak-host', { type: 'button', title: 'Connect to another computer', 'aria-label': 'Connect to another computer', onclick: () => K.menuAt(btn, api.menu()) }, UI.icon('pc', 16), nm, dot, UI.icon('chevron-down', 12));
    const curtain = el('div.ak-curtain', { hidden: true }, UI.icon('power', 32), el('b'), el('p.muted'), UI.btn('Connect to this PC', () => api.set(w.local.id), 'primary'));
    const paint = () => { const s = K.state(cur); nm.textContent = cur === w.local ? `${cur.name} (this PC)` : cur.name; dot.className = 'ak-dot ' + s.cls; const off = !cur.online; if (curtain.hidden === off) { curtain.hidden = !off; curtain.children[1].textContent = `${cur.name} is not responding`; curtain.children[2].textContent = cur.offlineUntil ? 'The computer is restarting. The connection comes back by itself.' : 'The computer is offline.'; } };
    const api = {
      get h() { return cur; }, btn, curtain, paint,
      set(id) { const n = w.host(id); if (!n) return; const ch = n !== cur; cur = n; win.setTitle(cur === w.local ? title : `${title} - ${cur.name}`); paint(); if (ch && onChange) onChange(cur); },
      menu() { return w.hostList.map(h => ({ label: (h === w.local ? h.name + ' (this PC)' : `${h.name}  ·  ${h.user ? (w.du(h.user) || { full: h.user }).full : h.desc || h.role}`), icon: K.hostIcon(h), checked: h === cur, disabled: !h.online && h !== cur, hint: h.online ? { suspicious: 'alert', compromised: 'threat', isolated: 'isolated', encrypted: 'encrypted', honeypot: 'decoy' }[w.knownState(h)] || '' : 'offline', fn: () => api.set(h.id) })); }
    };
    win.body.classList.add('ak'); queueMicrotask(() => win.body.append(curtain)); api.set(cur.id); win.every(700, paint); return api;
  };

  /** UI.table that drops low-priority columns when it gets narrow. Column `pri`: 1 always, 2 from 620 px, 3 from 900 px. */
  K.table = function (o) {
    const box = el('div.ak-t'); let t = null, lvl = 0, rows = [], sid = null; const inner = Object.assign({}, o, { onSelect: r => { sid = r ? String(o.key(r)) : null; if (o.onSelect && !mute) o.onSelect(r); } }); let mute = false;
    const want = () => { const n = box.clientWidth; return !n ? lvl || 3 : n < (o.bp ? o.bp[0] : 620) ? 1 : n < (o.bp ? o.bp[1] : 900) ? 2 : 3; };
    function build() { const L = want(); if (t && L === lvl) return; lvl = L; const keep = sid; t = UI.table(Object.assign(inner, { cols: o.cols.filter(c => (c.pri || 1) <= L) })); UI.clear(box).append(t.el); if (o.label) t.el.setAttribute('aria-label', o.label); t.set(rows); if (keep) { mute = true; t.select(keep); mute = false; } }
    build(); if (G.ResizeObserver) { const ro = new ResizeObserver(build); ro.observe(box); }
    return { el: box, set(r) { rows = r; t.set(r); }, selected: () => t.selected(), select: id => t.select(id), get id() { return sid; }, clear() { sid = null; lvl = -1; const L = o.onSelect; mute = true; build(); mute = false; if (L) L(null); }, sortBy: (k, d) => t.sortBy(k, d), get inner() { return t; } };
  };

  /** Fill an element only when its key changed, so a click is never lost to a redraw. */
  K.once = (e, key, fn) => { if (e._k === key) return false; e._k = key; UI.clear(e); UI.add(e, [fn()]); return true; };
  /** Finished jobs and hunts of the current world, newest first (the core forgets them). */
  K.log = { world: null, jobs: [], hunts: [] };
  K.bind = function () { const w = S.world, L = K.log; if (!w || L.world === w) return L; L.world = w; L.jobs = []; L.hunts = []; w.em.on('job', ({ j, what }) => { if (what === 'done' || what === 'cancel') { L.jobs.unshift({ id: j.id, name: j.name, label: j.label, t: w.t, state: j.state, msg: j.result && j.result.msg, params: j.params, report: j.result && j.result.report }); if (L.jobs.length > 120) L.jobs.pop(); } if (j.name === 'hunt') { let x = L.hunts.find(x => x.type === j.params.type && x.value === j.params.value); if (!x) L.hunts.unshift(x = { type: j.params.type, value: j.params.value, hits: null }); x.t = w.t; x.job = what === 'done' || what === 'cancel' ? null : j; if (what === 'done') x.hits = (j.result && j.result.hits) || []; if (what === 'cancel' && !x.hits) L.hunts.splice(L.hunts.indexOf(x), 1); if (L.hunts.length > 20) L.hunts.length = 20; } }); return L; };
  if (B.WM && B.WM.em) B.WM.em.on('change', () => { if (S.world) { K.bind(); bind(); } });

  /** Classic menu bar. menus:{File:()=>items,…} */
  K.menubar = menus => el('div.ak-mb', { role: 'menubar' }, ...Object.keys(menus).map(m => { const b = el('button', { type: 'button', role: 'menuitem', onclick: () => K.menuAt(b, menus[m]()) }, m); return b; }));
  K.tool = (icon, label, fn, text) => el('button.ak-tool', { type: 'button', title: label, 'aria-label': label, onclick: fn }, UI.icon(icon, 16), text ? el('span', text) : null);

  /** Property sheet inside the window. o:{title,icon,tabs:[{label,el}],buttons:[{label,fn(close),cls}],w} */
  K.sheet = function (win, o) {
    const bg = el('div.ak-modal', { onkeydown: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } }); const close = () => { bg.remove(); if (o.onClose) o.onClose(); }; const area = el('div.ak-sheet-b.selectable');
    const strip = o.tabs.length > 1 ? el('div.ak-sheet-t', { role: 'tablist' }, ...o.tabs.map((t, i) => el('button', { type: 'button', role: 'tab', onclick: () => show(i) }, t.label))) : null; const show = i => { if (strip) [...strip.children].forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); UI.clear(area).append(o.tabs[i].el); };
    bg.append(el('div.ak-sheet', { role: 'dialog', 'aria-label': o.title, style: { maxWidth: (o.w || 460) + 'px' } }, el('div.ak-sheet-h', o.icon ? UI.icon(o.icon, 16) : null, el('span.grow.ell', o.title), el('button.ak-x', { type: 'button', 'aria-label': 'Close', onclick: close }, UI.icon('close', 12))), strip, area, el('div.ak-sheet-f', ...(o.buttons || [{ label: 'OK', cls: 'primary', fn: c => c() }]).map(b => { const x = UI.btn(b.label, () => b.fn(close), b.cls); if (b.ref) b.ref(x); return x; }))));
    win.body.append(bg); show(o.at || 0); const f = bg.querySelector('input,.ak-sheet-f button'); if (f && !S.coarse()) f.focus({ preventScroll: true }); return { close, el: bg, show };
  };
  /** Definition rows for sheets: [[label, value|node],…] */
  K.dl = rows => el('dl.ak-dl', ...rows.filter(Boolean).flatMap(([k, v]) => [el('dt', k), el('dd', v && v.nodeType ? v : String(v === null || v === undefined || v === '' ? '-' : v))]));

  /* ---- reading evidence out of visible data ---- */
  /** Files named in a command line that exist on the host. */
  K.filesIn = function (h, s) { const out = [], seen = new Set(); for (const m of String(s || '').matchAll(/[a-z]:\\[^"<>|*?\r\n]+?\.(?:exe|dll|ps1|vbs|js|hta|bat|cmd|scr|aspx|jse|lnk|iso|cpl|sys)\b/ig)) { const f = h.fs.get(m[0]); if (f && !f.dir && !seen.has(f.path.toLowerCase())) { seen.add(f.path.toLowerCase()); out.push(f); } } return out; };
  const external = ip => /^\d+\.\d+\.\d+\.\d+$/.test(ip || '') && !/^(10\.|127\.|192\.168\.|0\.|169\.254\.)/.test(ip); K.external = external;
  const pidOf = v => (/^0x/i.test(v) ? parseInt(v, 16) : +v);
  /** Things an event talks about that still exist: [{kind,ref,host,label}] */
  K.eventRefs = function (h, e) {
    const d = e.data || {}, out = []; const add = (kind, ref, host, label) => { if (!out.some(x => x.kind === kind && x.ref === ref && x.host === host)) out.push({ kind, ref, host, label }); }; const base = s => VFS.basename(String(s || '')).toLowerCase();
    for (const [k, img] of [['SourceProcessId', 'SourceImage'], ['NewProcessId', 'NewProcessName'], ['ProcessId', 'Image'], ['ParentProcessId', 'ParentImage'], ['ProcessId', 'ParentProcessName'], ['TargetProcessId', 'TargetImage']]) if (d[k] !== undefined && d[img]) { const p = h.procs.get(pidOf(d[k])); if (p && p.name.toLowerCase() === base(d[img])) add('proc', p.pid, h.id, `${p.name} (${p.pid})`); }
    for (const k of ['Image', 'SourceImage', 'NewProcessName', 'TargetFilename', 'ImageLoaded', 'Path', 'ServiceFileName', 'ImagePath', 'Details']) for (const f of K.filesIn(h, d[k])) if (!/^c:\\windows\\/i.test(f.path)) add('file', f.path, h.id, f.name);
    if (d.TaskName && h.task(d.TaskName)) add('task', d.TaskName, h.id, 'task ' + VFS.basename(d.TaskName)); if (d.ServiceName && h.svc(d.ServiceName)) add('service', h.svc(d.ServiceName).name, h.id, 'service ' + d.ServiceName); if (d.RuleName && h.fw.rules.some(r => r.name === d.RuleName)) add('fw', d.RuleName, h.id, 'rule ' + d.RuleName);
    if (d.TargetObject) { const p = String(d.TargetObject).replace(/^HKU\\S-1-5-21[^\\]*\\/i, 'HKCU\\'), i = p.lastIndexOf('\\'); if (h.reg.getv(p.slice(0, i), p.slice(i + 1))) add('reg', p.slice(0, i) + '|' + p.slice(i + 1), h.id, 'value ' + p.slice(i + 1)); }
    if (d.Filter && h.wmi.some(x => x.name === d.Filter)) add('wmi', d.Filter, h.id, 'WMI ' + d.Filter);
    for (const k of ['TargetUserName', 'SubjectUserName', 'User']) { const n = String(d[k] || '').split('\\').pop().toLowerCase(); if (!n || /^(system|-|analyst|local service|network service)$/.test(n) || n.endsWith('$') && !h.users.has(n)) continue; const l = h.users.get(n), u = l ? null : S.world.du(n); if (l || u) add('user', l ? l.name : u.sam, l ? h.id : null, 'account ' + (l ? l.name : u.sam)); }
    for (const k of ['IpAddress', 'DestinationIp', 'Address']) if (external(d[k])) { const c = h.conns.find(c => c.raddr === d[k]); if (c) add('conn', c.id, h.id, 'connection to ' + (c.domain || c.raddr)); }
    return out;
  };

  /* ================================================================== evidence router */
  const Ev = B.UIEvidence = {};
  const hid = host => (host && host.id) || host || null;
  /** Open the right tool at the right item. */
  Ev.open = function (host, kind, ref) {
    host = hid(host); const w = S.world, h = host && w.host(host);
    switch (kind) {
      case 'proc': return S.open('taskmgr', { host, pid: +ref });
      case 'file': return S.open('explorer', { host, path: VFS.dirname(ref), select: ref });
      case 'conn': return S.open('xdr', { tab: 'network', host, conn: ref });
      case 'task': return S.open('taskschd', { host, path: ref });
      case 'service': return S.open('services', { host, name: ref });
      case 'reg': { const i = String(ref).lastIndexOf('|'); return S.open('regedit', { host, path: ref.slice(0, i), name: ref.slice(i + 1) }); }
      case 'user': return h && h.users.has(String(ref).toLowerCase()) ? S.open('xdr', { tab: 'hosts', host, section: 'users' }) : S.open('xdr', { tab: 'identities', user: ref });
      case 'cred': return S.open('xdr', { tab: 'identities', user: ref });
      case 'mail': return S.open('mail', { id: ref });
      case 'wmi': case 'session': return S.open('xdr', { tab: 'hosts', host, section: kind === 'wmi' ? 'wmi' : 'sessions' });
      case 'fw': return S.open('security', { host, page: 'rules', rule: ref });
      case 'av': return S.open('security', { host, page: 'settings' });
      case 'exclusion': return S.open('security', { host, page: 'exclusions' });
      case 'event': { const e = h && B.Analyze.find(w, h, 'event', ref); return S.open('eventvwr', { host, channel: e ? e.channel : 'Security', uid: ref }); }
      default: return S.open('xdr', host ? { tab: 'hosts', host } : { tab: 'alerts' });
    }
  };
  Ev.TOOL = { proc: 'Task Manager', file: 'File Explorer', conn: 'XDR network view', task: 'Task Scheduler', service: 'Services', reg: 'Registry Editor', user: 'XDR accounts', mail: 'Mail', wmi: 'XDR host page', session: 'XDR host page', fw: 'Windows Firewall', av: 'Windows Security', exclusion: 'Windows Security', event: 'Event Viewer' };
  Ev.KIND = { proc: 'Process', file: 'File', conn: 'Network connection', task: 'Scheduled task', service: 'Service', reg: 'Registry value', user: 'Account', mail: 'Email', wmi: 'WMI subscription', session: 'Sign-in session', fw: 'Firewall rule', av: 'Antivirus state', exclusion: 'Antivirus exclusion', event: 'Event' };
  Ev.ICON = { proc: 'app', file: 'file-exe', conn: 'globe', task: 'taskschd', service: 'services', reg: 'regedit', user: 'user', mail: 'mail', wmi: 'settings', session: 'key', fw: 'firewall', av: 'shield', exclusion: 'shield-warn', event: 'eventvwr' };

  /* ---- cards: one per analysed thing, newest first ---- */
  let bound = null, cards = [], active = null, view = null; const same = (c, host, kind, ref) => c.host === host && c.kind === kind && String(c.ref) === String(ref);
  function bind() {
    const w = S.world; if (bound === w || !w) return; bound = w; cards = []; active = null;
    w.em.on('job', ({ j, what }) => {
      if (j.name !== 'analyze') return; const host = hid(j.params.host), { kind, ref } = j.params; let c = cards.find(c => same(c, host, kind, ref));
      if (what === 'done' && j.result && j.result.report) { const o = B.Analyze.find(w, host && w.host(host), kind, ref); if (!c) { c = card(w, host, kind, ref); cards.unshift(c); } else if (o) c.snap = snap(w, host && w.host(host), kind, o) || c.snap; c.rep = j.result.report; c.job = null; c.state = 'done'; if (cards.length > 24) cards.length = 24; if (c.show && view && !view.win.closed) { active = c; } if (!active) active = c; if (view) view.draw(true); }
      else if (what === 'cancel' && c) { c.job = null; if (!c.rep) { cards.splice(cards.indexOf(c), 1); if (active === c) active = cards[0] || null; } if (view) view.draw(true); }
    });
  }
  const card = (w, host, kind, ref) => { const h = host && w.host(host), o = B.Analyze.recorded(w, h, kind, ref); return { host, kind, ref, label: o ? B.Analyze.label(kind, o) : String(ref), snap: o ? snap(w, h, kind, o) : {}, rep: null, job: null, state: 'pending' }; };
  /** What the buttons need, remembered so they still work after the object is gone. Visible fields only. */
  function snap(w, h, kind, o) {
    const ex = p => (p ? h.conns.filter(c => c.pid === p.pid && (external(c.raddr) || c.domain && !/(^|\.)halden\.example$/.test(c.domain))).map(c => ({ ip: c.raddr, domain: c.domain, tunnel: !!c.tunnel })) : []); const f = n => ({ path: n.path, name: n.name, sha: n.sha, signer: n.signer });
    switch (kind) {
      case 'proc': return { pid: o.pid, name: o.name, sha: o.sha, signer: o.signer, user: o.user, parent: o.ppid, files: K.filesIn(h, [o.path, o.cmd].concat(o.mods.map(m => m.path)).join('  ')).filter(n => !n.signer).map(f), net: ex(o) };
      case 'file': return Object.assign(f(o), { from: (String(o.motw || '').match(/^https?:\/\/([^/:]+)/) || [])[1] || null, exe: /^(exe|dll|ps1|vbs|js|hta|bat|scr|aspx)$/.test(o.ext) });
      case 'conn': { const p = h.procs.get(o.pid); return { ip: o.raddr, domain: o.domain, tunnel: !!o.tunnel, pid: o.pid, name: p && p.name, sha: p && p.sha }; }
      case 'task': return { path: o.path, name: o.name, files: K.filesIn(h, o.action + ' ' + o.args).filter(n => !n.signer).map(f) };
      case 'service': return { name: o.name, display: o.display, files: K.filesIn(h, o.path).filter(n => !n.signer).map(f) };
      case 'reg': return { name: o.name, type: o.type, files: K.filesIn(h, o.data).filter(n => !n.signer).map(f) };
      case 'user': return { sam: o.sam || null, name: o.sam || o.name, service: !!o.service, local: !o.sam };
      case 'mail': { const a = (String(o.from).match(/<(.+)>/) || [0, o.from])[1]; return { from: a, dom: a.split('@').pop(), to: o.to, links: (o.links || []).map(l => (String(l.href).match(/^(?:https?:\/\/)?([^/:]+)/) || [])[1]).filter(Boolean) }; }
      case 'session': return { id: o.id, user: o.user, src: o.src };
      case 'event': return { refs: K.eventRefs(h, o), ip: o.data.IpAddress, user: o.data.TargetUserName };
      case 'fw': return { name: o.name }; case 'wmi': return { name: o.name }; case 'exclusion': return { path: o.path }; default: return {};
    }
  }

  /** Analyse something and show the report card. */
  Ev.analyze = function (host, kind, r0) {
    bind(); const w = S.world; if (!w) return; { const k = K.canon(hid(host), kind, r0); host = k.host; r0 = k.ref; }
    let c = cards.find(c => same(c, host, kind, r0)); if (c && (c.job || c.rep && (c.rep.verdict === 'malicious' || w.t - c.rep.t < 45))) { active = c; c.show = true; show(); return; } if (c && c.rep) { active = c; again(c); show(); return; }
    const fresh = card(w, host, kind, r0), res = B.act('analyze', { host, kind, ref: r0 }); if (!res.ok && !res.job) return; c = cards.find(c => same(c, host, kind, r0)); if (!c) { c = fresh; cards.unshift(c); } if (!c.rep) c.job = res.job || null; c.show = true; active = c; show();
  };
  /** Show a stored report (key: host + kind + ref, as in world.reports). */
  Ev.openReport = function (key) { bind(); const r = S.world.reports.get(key); if (!r) return; const kind = r.kind, k = K.canon(r.host, kind, key.slice((r.host || '').length + kind.length)); let c = cards.find(c => same(c, r.host, kind, k.ref)); if (!c) { c = card(S.world, r.host, kind, k.ref); c.label = r.label; c.rep = r; cards.unshift(c); } active = c; show(); };
  Ev.refOf = (key, r) => key.slice((r.host || '').length + r.kind.length);
  function again(c) { const res = B.act('analyze', { host: c.host, kind: c.kind, ref: c.ref }); if (!res.ok && !res.job) return; c.job = res.job; c.show = true; if (view) view.draw(true); }
  const show = () => { S.open('evidence', {}); if (view) view.draw(true); };

  /* ---- responses ---- */
  /** Response buttons for a card: {g, label, sub, act:[name,params]|go(), live():bool, done, pri} */
  function responses(c) {
    const w = S.world, h = c.host && w.host(c.host), s = c.snap || {}, out = []; const add = o => out.push(o); const H = c.host;
    const kill = (pid, name, pri) => { const p = h && h.procs.get(pid); if (/^(System|Registry|Idle)$/i.test(name) || p && h.isCritical(p) && !(c.rep && !c.rep.expected && c.kind === 'proc')) return; /* never offer to end Windows itself */ add({ g: 'Stop it', label: `End ${name}`, sub: `Terminates PID ${pid} on ${H}`, act: ['killProc', { host: H, pid }], live: () => !!(h && h.procs.has(pid) && h.procs.get(pid).name === name), done: 'Process ended', pri }); };
    const file = (f, pri) => { add({ g: 'Remove it', label: `Quarantine ${f.name}`, sub: f.path, act: ['quarantineFile', { host: H, path: f.path }], live: () => !!h && h.fs.exists(f.path), done: 'File is gone', pri }); };
    const net = (n, pri) => { if (n.domain) add({ g: 'Cut the connection', label: `Block domain ${n.domain}`, sub: 'Sinkholed for the whole company', act: ['blockDomain', { domain: n.domain }], live: () => !w.domainBlocked(n.domain), done: 'Domain blocked', pri }); if (external(n.ip)) add({ g: 'Cut the connection', label: `Block IP ${n.ip}`, sub: 'Dropped at the edge firewall', act: ['blockIp', { ip: n.ip }], live: () => !w.ipBlocked(n.ip), done: 'Address blocked', pri: pri && !n.domain }); if (n.tunnel) add({ g: 'Cut the connection', label: 'Inspect DNS for tunnels', sub: 'Drops data hidden in lookups, whatever the domain', act: ['dnsFilter', { on: true }], live: () => !w.edge.dnsFilter, done: 'Inspection is on' }); };
    const hunt = (type, value, label) => add({ g: 'Look for more', label: `Hunt this ${label}`, sub: 'Sweeps every machine', go: () => S.open('xdr', { tab: 'hunt', type, value, run: true }) });
    const acct = (name, pri) => { const u = w.du(name); if (!u) return; const v0 = u.ver; if (!u.disabled) add({ g: 'Protect the account', label: `Reset password of ${u.sam}`, sub: 'A stolen password or ticket stops working', act: ['resetCreds', { user: u.sam }], live: () => u.ver === v0, done: 'Password reset', pri, key: 'rc' + u.sam }); add({ g: 'Protect the account', label: `Disable ${u.sam}`, sub: 'Nobody can sign in with it', act: ['userDisable', { user: u.sam }], live: () => !u.disabled, done: 'Account disabled' }); };
    const isolate = pri => { if (h && h.id !== w.local.id) add({ g: 'Contain the machine', label: `Isolate ${H}`, sub: 'Cuts it off. Costs Continuity while it lasts', act: ['isolate', { host: H }], live: () => !h.isolated, done: 'Host isolated', key: 'iso' + H, pri }); };
    if (h && c.rep && /^T1(190|210|068)$/.test(c.rep.tid || '')) { const v = { T1190: 'web-rce', T1210: 'smb-rce', T1068: 'priv-esc' }[c.rep.tid], l = h.missing.filter(m => m.vector === v); for (const m of l) add({ g: 'Stop it', label: `Install ${m.kb} on ${H}`, sub: 'Closes the hole this came through', act: ['patch', { host: H, kb: m.kb }], live: () => h.missing.includes(m), done: 'Update installed', pri: true }); }
    switch (c.kind) {
      case 'proc': kill(s.pid, s.name, true); if (h && h.kids(s.pid).length) for (const k of h.kids(s.pid).slice(0, 3)) kill(k.pid, k.name); s.files.forEach(f => file(f, true)); s.net.slice(0, 2).forEach(n => net(n, true)); if (h && !/SYSTEM|SERVICE/i.test(s.user)) acct(s.user); isolate(); if (!s.signer) hunt('hash', s.sha, 'hash'); hunt('name', s.files[0] ? s.files[0].name : s.name, 'name'); break;
      case 'file': file(s, true); if (h) for (const p of h.procs.values()) if (p.path.toLowerCase() === s.path.toLowerCase() || s.exe && p.cmd.toLowerCase().includes(s.path.toLowerCase())) kill(p.pid, p.name, true); if (s.from) net({ domain: s.from }); isolate(); if (s.sha) hunt('hash', s.sha, 'hash'); hunt('name', s.name, 'name'); break;
      case 'conn': net(s, true); if (s.name) kill(s.pid, s.name, true); if (!external(s.ip)) { const t = w.host(s.ip); if (t) add({ g: 'Look for more', label: `Look at ${t.name}`, sub: 'The other end of this connection', go: () => S.open('xdr', { tab: 'hosts', host: t.id }) }); } isolate(); if (s.domain) hunt('domain', s.domain, 'domain'); if (external(s.ip)) hunt('ip', s.ip, 'address'); if (s.name) add({ g: 'Look for more', label: `Analyze ${s.name}`, sub: 'The program behind the connection', go: () => Ev.analyze(H, 'proc', s.pid) }); break;
      case 'task': add({ g: 'Remove it', label: 'Delete the task', sub: s.path, act: ['taskDelete', { host: H, path: s.path }], live: () => !!(h && h.task(s.path)), done: 'Task deleted', pri: true }); add({ g: 'Stop it', label: 'Disable the task', sub: 'It stays, but does not run', act: ['taskDisable', { host: H, path: s.path }], live: () => { const t = h && h.task(s.path); return !!t && t.state !== 'Disabled'; }, done: 'Task disabled' }); s.files.forEach(f => file(f, true)); s.files.forEach(f => hunt('name', f.name, 'file name')); hunt('name', s.name, 'task name'); break;
      case 'service': add({ g: 'Stop it', label: 'Stop the service', sub: s.display, act: ['svcStop', { host: H, name: s.name }], live: () => { const x = h && h.svc(s.name); return !!x && x.state === 'Running'; }, done: 'Service stopped' }); add({ g: 'Stop it', label: 'Disable the service', sub: 'It will not start at boot', act: ['svcDisable', { host: H, name: s.name }], live: () => { const x = h && h.svc(s.name); return !!x && x.start !== 'Disabled'; }, done: 'Service disabled' }); add({ g: 'Remove it', label: 'Delete the service', sub: s.name, act: ['svcDelete', { host: H, name: s.name }], live: () => !!(h && h.svc(s.name)), done: 'Service deleted', pri: true }); s.files.forEach(f => file(f, true)); hunt('name', s.name, 'service name'); break;
      case 'reg': { const i = String(c.ref).lastIndexOf('|'), path = c.ref.slice(0, i), name = c.ref.slice(i + 1), v = () => h && h.reg.getv(path, name); if (s.type === 'REG_DWORD') add({ g: 'Remove it', label: `Set ${name} back to 0`, sub: path, act: ['regSet', { host: H, path, name, data: 0, type: 'REG_DWORD' }], live: () => { const x = v(); return !!x && x.data !== 0; }, done: 'Value reverted', pri: true }); add({ g: 'Remove it', label: 'Delete the value', sub: path, act: ['regDelete', { host: H, path, name }], live: () => !!v(), done: 'Value deleted', pri: s.type !== 'REG_DWORD' }); s.files.forEach(f => file(f, true)); s.files.forEach(f => hunt('name', f.name, 'file name')); break; }
      case 'user': if (s.local) { add({ g: 'Remove it', label: `Delete account ${s.name}`, sub: `Local account on ${H}`, act: ['userDelete', { host: H, user: s.name }], live: () => !!(h && h.users.has(s.name.toLowerCase())), done: 'Account deleted', pri: true }); add({ g: 'Protect the account', label: `Disable ${s.name}`, sub: 'Keeps it for the investigation', act: ['userDisable', { host: H, user: s.name }], live: () => { const u = h && h.users.get(s.name.toLowerCase()); return !!u && u.enabled; }, done: 'Account disabled' }); } else { acct(s.name, true); if (!s.service) add({ g: 'Protect the account', label: (w.du(s.name) || {}).mfa ? 'Require number matching' : 'Enforce MFA', sub: 'Tapping Approve is then not enough', pri: !!c.rep && !c.rep.expected, act: ['enableMfa', { user: s.name }], live: () => { const u = w.du(s.name); return !!u && !u.strong; }, done: 'MFA enforced', key: 'mfa' + s.name }); for (const x of w.hostList) for (const q of x.sessions) if (q.user.toLowerCase().endsWith('\\' + s.name.toLowerCase()) && x.online) logoff(x, q); } break;
      case 'mail': add({ g: 'Remove it', label: 'Purge from all mailboxes', sub: 'Every copy of this campaign', act: ['mailQuarantine', { id: c.ref }], live: () => { const m = w.mail.find(m => m.id === c.ref); return !!m && !m.quarantined; }, done: 'Mail purged', pri: true }); add({ g: 'Cut the connection', label: `Block sender domain ${s.dom}`, sub: 'No more mail from there', act: ['mailBlockSender', { sender: s.dom }], live: () => !w.senders.has(s.dom.toLowerCase()), done: 'Sender blocked', pri: true }); [...new Set(s.links)].slice(0, 2).forEach(d => net({ domain: d })); acct(s.to); break;
      case 'wmi': add({ g: 'Remove it', label: 'Remove the subscription', sub: 'Filter, consumer and binding', act: ['wmiDelete', { host: H, name: s.name }], live: () => !!(h && h.wmi.some(x => x.name === s.name)), done: 'Subscription removed', pri: true }); isolate(); break;
      case 'fw': add({ g: 'Remove it', label: 'Delete the rule', sub: s.name, act: ['fwDelete', { host: H, name: s.name }], live: () => !!(h && h.fw.rules.some(r => r.name === s.name)), done: 'Rule deleted', pri: true }); add({ g: 'Stop it', label: 'Disable the rule', sub: 'Keeps it for the investigation', act: ['fwToggleRule', { host: H, name: s.name }], live: () => { const r = h && h.fw.rules.find(r => r.name === s.name); return !!r && r.enabled; }, done: 'Rule disabled' }); break;
      case 'session': { const q = h && h.sessions.find(x => x.id === s.id); if (q || h) logoff(h, q || s, true); acct(s.user, true); const src = w.host(s.src); if (src && src !== h) add({ g: 'Look for more', label: `Look at ${src.name}`, sub: 'The session comes from there', go: () => S.open('xdr', { tab: 'hosts', host: src.id }) }); isolate(); break; }
      case 'av': add({ g: 'Stop it', label: 'Turn real-time protection on', sub: `Microsoft Defender on ${H}`, act: ['avOn', { host: H, on: true }], live: () => !!h && !h.av.on, done: 'Protection is on', pri: true }); add({ g: 'Stop it', label: 'Turn Tamper Protection on', sub: 'Programs can no longer change these settings', act: ['avTamper', { host: H, on: true }], live: () => !!h && !h.av.tamper, done: 'Tamper Protection is on', pri: true }); add({ g: 'Look for more', label: 'Run a quick scan', sub: 'About 9 seconds', act: ['avScan', { host: H, type: 'quick' }], live: () => true, key: null }); break;
      case 'exclusion': add({ g: 'Remove it', label: 'Remove the exclusion', sub: s.path, act: ['avExclusionRemove', { host: H, path: s.path }], live: () => !!(h && h.av.exclusions.some(x => x.path === s.path)), done: 'Exclusion removed', pri: true }); add({ g: 'Look for more', label: `Open ${s.path}`, sub: 'See what was being hidden', go: () => S.open('explorer', { host: H, path: s.path }) }); break;
      case 'event': for (const r of s.refs || []) add({ g: 'Look for more', label: `Analyze ${r.label}`, sub: r.host ? `${Ev.KIND[r.kind]} on ${r.host}` : Ev.KIND[r.kind], go: () => Ev.analyze(r.host, r.kind, r.ref), pri: r === s.refs[0] }); if (external(s.ip)) net({ ip: s.ip }, true); else { const src = w.host(s.ip || ''); if (src && src !== h) add({ g: 'Look for more', label: `Look at ${src.name}`, sub: 'Source address of this event', go: () => S.open('xdr', { tab: 'hosts', host: src.id }) }); } if (s.user && !/\$$/.test(s.user)) acct(s.user); isolate(); break;
    }
    function logoff(x, q, pri) { add({ g: 'Protect the account', label: `Log off ${String(q.user).split('\\').pop()} on ${x.name}`, sub: `${q.type || 'Session'} from ${q.src === '-' ? 'the console' : q.src}`, act: ['logoff', { host: x.id, id: q.id }], live: () => x.sessions.some(y => y.id === q.id), done: 'Logged off', pri }); }
    return out;
  }
  const GROUPS = ['Nothing to do', 'Stop it', 'Remove it', 'Cut the connection', 'Protect the account', 'Contain the machine', 'Look for more', 'When everything is done'];

  /* ---- the card ---- */
  const VER = { malicious: ['Malicious', 'crit', 'shield-bad'], suspicious: ['Suspicious', 'warn', 'shield-warn'], clean: ['Legitimate', 'ok', 'shield-ok'] };
  const LEAD = { suspicious: 'Unusual, but not proof on its own.', clean: 'This belongs here. Leave it alone: stopping it would cost Continuity and gain nothing.' };
  function learn(tid) { if (B.Game && B.Game.openLesson) B.Game.openLesson(tid); else S.open('browser', { url: 'attack.reference.example/' + tid }); }
  Ev.learn = learn;

  function draw(root, c, win) {
    const w = S.world, r = c.rep, h = c.host && w.host(c.host); UI.clear(root); const btns = [];
    if (!r || c.job) {
      const j = c.job || { state: 'queued', left: 1, dur: 1 }, bar = el('i'), msg = el('p.muted'); root.append(el('div.rc-wait', el('div.rc-scan', UI.icon(Ev.ICON[c.kind] || 'search', 40)), el('b', `Analyzing ${c.label}`), msg, el('div.rc-bar', bar), el('p.small.muted', 'Signature, reputation, parent, timing and connections are compared with the baseline of this company.')));
      return { tick() { if (!c.job) return; msg.textContent = j.state === 'queued' ? 'Waiting for a free analyst slot' : c.host ? `Collecting evidence from ${c.host}` : 'Collecting evidence'; bar.style.width = (j.state === 'queued' ? 0 : U.clamp((1 - j.left / j.dur) * 100, 4, 100)) + '%'; } };
    }
    const [vt, vc, vi] = VER[r.verdict] || VER.suspicious, bad = r.facts.filter(f => f.bad).length, T = r.tid && B.Techniques && B.Techniques[r.tid], L = r.tid && B.Lessons && B.Lessons[r.tid];
    root.append(el('div.rc-ban.' + vc, UI.icon(vi, 44), el('div.grow', el('div.rc-v', vt), el('div.rc-l.selectable', c.label), el('div.rc-m', Ev.KIND[c.kind] || c.kind, h ? ` on ${h.name}` : ' in the company')), el('div.rc-conf', el('b', Math.round(r.conf * 100) + '%'), el('span', 'confidence'))));
    const body = el('div.rc-b'); root.append(body);
    if (r.verdict === 'malicious' && !r.why) body.append(el('p.rc-why', r.kind === 'event' ? 'This event is the trace of an attack. Follow it to what caused it.' : 'This does not belong here.')); else body.append(el('p.rc-why.selectable', r.verdict === 'malicious' ? r.why.replace(/\.$/, '') + '.' : r.verdict === 'clean' ? LEAD.clean : r.expected ? `${LEAD.suspicious}${r.why ? ' ' + r.why : ''}` : r.why || LEAD.suspicious));
    if (r.advice) body.append(el('div.rc-adv.' + vc, UI.icon('info', 16), el('span', r.advice)));
    body.append(el('h3', bad ? `What gave it away (${bad} of ${r.facts.length})` : 'What was checked'), el('div.rc-f.selectable', ...r.facts.slice().sort((a, b) => !!b.bad - !!a.bad).map(f => el('div.rc-r' + (f.bad ? '.bad.' + vc : ''), el('span.rc-k', f.k), el('div.grow', el('div.rc-val', String(f.v)), f.bad ? el('div.rc-why2', UI.icon('flag', 12), f.bad) : null)))));
    const rs = responses(c), open = () => w.alerts.filter(a => a.status === 'new' && a.ref && a.ref.kind === c.kind && String(a.ref.ref) === String(c.ref) && (!a.host || !c.host || a.host === c.host));
    const mal = !r.expected; if (open().length) rs.unshift({ g: mal ? 'When everything is done' : 'Nothing to do', label: mal ? 'Close the alert' : 'Mark as expected', sub: mal ? 'After the steps above, to keep your list short' : 'Closes the alert, changes nothing on the machine', calm: true, go: () => { for (const a of open()) K.act(win, 'ackAlert', { id: a.id, status: 'closed' }); }, live: () => open().length > 0, done: 'Alert closed', keep: true }); const grid = el('div.rc-acts'); if (rs.length) {
      const box = r.verdict === 'clean' ? el('details.rc-any', el('summary', 'Act on it anyway'), grid) : grid; body.append(r.verdict === 'clean' ? '' : el('h3', 'Respond'), box);
      for (const g of GROUPS) { const l = rs.filter(x => x.g === g); if (!l.length) continue; grid.append(el('div.rc-g', el('h4', g), ...l.map(x => { const b = el('button.rc-a' + ((x.calm ? r.expected : x.pri && !r.expected) ? '.pri' : ''), { type: 'button', onclick: () => go(x, b) }, el('span.grow', el('b', x.label), el('small', x.sub || '')), el('span.rc-ok')); btns.push([x, b]); return b; }))); }
    }
    if (r.tid) body.append(el('h3', 'The technique behind it'), el('div.rc-t', el('div.row', el('span.rc-id', r.tid), el('div.grow', el('b', r.tname || (T && T.name) || 'ATT&CK technique'), T ? el('div.small.muted', (T.parent ? T.parent + ' · ' : '') + T.tactic) : null), UI.btn([UI.icon('book', 16), 'Learn'], () => learn(r.tid), 'small')), L ? el('p.selectable', L.what) : null, L && L.sees ? el('p.small.muted.selectable', el('b', 'Where it shows: '), L.sees[0]) : null));
    body.append(el('div.rc-foot', el('span.muted.small', `Analyzed ${K.at(r.t)}`), UI.btn('Analyze again', () => again(c), 'small ghost'), UI.btn(`Show in ${Ev.TOOL[c.kind] || 'tool'}`, () => Ev.open(c.host, c.kind, c.ref), 'small')));
    function go(x, b) { if (x.go) { x.go(); if (x.keep) tick(); return; } const res = K.act(win, x.act[0], x.act[1]); if (res.job && res.ok) x.job = res.job; tick(); }
    function tick() { for (const [x, b] of btns) { if (x.go && !x.keep) continue; const run = x.job && (x.job.state === 'running' || x.job.state === 'queued'), fin = x.job && x.job.state === 'done', done = !x.live() || fin && x.done; const st = run ? 'run' : done && x.done ? 'done' : ''; if (b.dataset.st !== st) { b.dataset.st = st; b.disabled = !!st; b.lastChild.textContent = ''; if (st) b.lastChild.append(st === 'done' ? UI.icon('check', 14) : el('i.ak-spin'), st === 'done' ? x.done : 'Working'); } } }
    tick(); return { tick };
  }

  B.Apps.register({
    id: 'evidence', name: 'Analysis report', icon: 'shield', w: 620, h: 720, minW: 340, minH: 360, single: true, hidden: true, mount(win) {
      bind(); const strip = el('div.rc-strip'), root = el('div.rc.scroll'); win.body.classList.add('ak'); win.body.append(strip, root); let cur = null, sig = '', live = null;
      const redraw = force => {
        const s = cards.map(c => c.kind + c.ref + (c.rep ? c.rep.verdict : 'p')).join('|') + (active ? cards.indexOf(active) : ''); if (s !== sig) { sig = s; UI.clear(strip).append(...cards.slice(0, 12).map(c => el('button.rc-tab' + (c === active ? '.on' : ''), { type: 'button', title: c.label, onclick: () => { active = c; redraw(true); } }, c.rep ? el('i.ak-dot.' + VER[c.rep.verdict][1]) : el('i.ak-spin'), el('span.ell', c.label)))); strip.hidden = cards.length < 2; }
        if (!active) { UI.clear(root).append(el('div.rc-none', UI.icon('search', 40), el('b', 'Nothing analyzed yet'), el('p.muted', 'Pick a process, file, task, event or alert in any tool and choose Analyze.'))); cur = null; live = null; return; }
        if (force || cur !== active) { const st = cur === active ? root.scrollTop : 0; cur = active; live = draw(root, active, win); root.scrollTop = st; const t = active.rep ? VER[active.rep.verdict] : null; win.setTitle(`Analysis: ${active.label}`); win.setIcon(t ? t[2] : 'search'); } if (live) live.tick();
      };
      view = { win, draw: redraw }; win.every(250, () => { if (active && (active.job || Date.now() % 1000 < 260)) redraw(); }); win.onArgs = () => redraw(true); win.onClose(() => { if (view && view.win === win) view = null; }); redraw(true);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
