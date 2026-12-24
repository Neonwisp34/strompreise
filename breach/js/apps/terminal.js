/* Terminal: tabs with PowerShell and Command Prompt sessions on top of B.ShellCmd. The screen is plain DOM text, the
   last line is a real textarea, so selection, the on-screen keyboard and screen readers work as usual. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, S = B.Shell, K = B.AppKit, SC = B.ShellCmd;
  const MAX = 4000; // lines kept per tab
  const RUN = '\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';

  /** Ready-made lines for touch screens, by console type and by what is going on. */
  function suggestions(s) {
    const w = S.world, hot = w.hostList.filter(h => h.online && h !== w.local && /suspicious|compromised/.test(w.knownState(h))), h = s.host;
    if (s.mode === 'cmd') return ['netstat -ano', 'tasklist /v', 'schtasks /query /fo LIST', 'reg query HKCU' + RUN, 'reg query HKLM' + RUN, 'net user', 'net localgroup administrators', 'quser', 'dir /a', 'ipconfig /displaydns', 'powershell'];
    const l = s.stack && s.stack.length > 1 ? ['Exit-PSSession'] : []; if (h === w.local) l.push('bx alerts', 'bx hosts', ...hot.slice(0, 3).map(x => 'Enter-PSSession ' + x.name));
    return l.concat('Get-Process | sort CPU -desc | select -first 12', 'Get-NetTCPConnection -State Established', 'Get-ScheduledTask | ? State -ne Disabled', 'Get-ItemProperty HKCU:' + RUN, 'Get-ItemProperty HKLM:' + RUN, 'Get-Service | ? Status -eq Running', 'Get-LocalUser', 'Get-MpComputerStatus', 'Get-MpThreatDetection', "Get-WinEvent -FilterHashtable @{LogName='Security';Id=4625} -MaxEvents 20", 'Get-CimInstance -Namespace root/subscription -ClassName __EventFilter', 'Get-ChildItem -Force', h === w.local ? null : 'bx isolate ' + h.name).filter(Boolean);
  }

  B.Apps.register({
    id: 'terminal', name: 'Terminal', icon: 'terminal', w: 960, h: 560, minW: 340, minH: 220, pin: true, mount(win, args) {
      const w = S.world, tabs = []; let cur = null, seq = 0; const stage = el('div.tm-stage'), chips = el('div.tm-chips', { hidden: !S.coarse() }); win.body.classList.add('tm'); win.body.append(stage, chips);

      /* ---- tabs ---- */
      function newTab(mode, host, run) {
        const h = (host && w.host(host)) || w.local; const t = { id: ++seq, mode, lines: 0, last: '', comp: null }; t.s = SC.create(w, h.id, { mode });
        t.scr = el('div.tm-scr.selectable.' + mode, { tabindex: -1 }); t.log = el('div.tm-log'); t.ps = el('span.tm-p'); t.inp = el('textarea.tm-in', { rows: 1, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Command line', enterkeyhint: 'go' }); t.line = el('div.tm-line', t.ps, t.inp); t.scr.append(t.log, t.line);
        t.s.onAsync = out => { print(t, out); stick(t, true); }; if (h === w.local || mode === 'cmd') print(t, SC.banner(mode).map(x => ({ t: x, c: '' }))); wire(t); tabs.push(t); select(t); prompt(t); if (run) exec(t, run); return t;
      }
      function select(t) { cur = t; for (const x of tabs) if (x !== t) x.scr.remove(); if (!t.scr.isConnected) stage.append(t.scr); strip(); fit(); draw(); if (!S.coarse()) t.inp.focus({ preventScroll: true }); stick(t); }
      const label = t => { const r = t.s.host === w.local ? '' : t.s.host.name; return r ? `${r} · ${t.s.mode === 'cmd' ? 'cmd' : 'PowerShell'}` : t.s.mode === 'cmd' ? 'Command Prompt' : 'Windows PowerShell'; };
      function strip() {
        const o = { tabs: tabs.map(t => ({ id: t.id, label: label(t), icon: 'terminal' })), active: cur.id, onSelect: id => select(tabs.find(t => t.id === id)), onClose: id => drop(tabs.find(t => t.id === id)), onNew: () => newTab('ps') };
        win.setTitle(label(cur)); if (win.setTabs) win.setTabs(o); if (win.slot) { const b = el('button.wtab-new', { type: 'button', 'aria-label': 'Choose a profile', onclick: () => K.menuAt(b, profiles()) }, UI.icon('chevron-down', 12)); win.slot.append(b); }
      }
      const profiles = () => [{ label: 'Windows PowerShell', icon: 'terminal', fn: () => newTab('ps') }, { label: 'Command Prompt', icon: 'terminal', fn: () => newTab('cmd') }, '-', ...w.hostList.filter(h => h !== w.local && h.role !== 'honeypot').map(h => ({ label: 'Remote PowerShell: ' + h.name, icon: K.hostIcon(h), disabled: !h.online, fn: () => newTab('ps', h.id) }))];
      function drop(t) { t.s.dispose(); t.scr.remove(); const i = tabs.indexOf(t); tabs.splice(i, 1); if (!tabs.length) return win.close(); if (t === cur) select(tabs[Math.max(0, i - 1)]); else strip(); }

      /* ---- screen ---- */
      function print(t, out) {
        if (!out || !out.length) return; let c = null, buf = []; const flush = () => { if (buf.length) t.log.append(el('div' + (c ? '.t-' + c : ''), buf.join('\n') + (buf[buf.length - 1] === '' ? '\n' : ''))); buf = []; };
        for (const l of out) for (const x of String(l.t).split('\n')) { if ((l.c || '') !== c) { flush(); c = l.c || ''; } buf.push(x); } flush();
        t.lines += out.length; while (t.log.childNodes.length > 900 || (t.lines > MAX && t.log.firstChild)) { t.lines -= t.log.firstChild.textContent.split('\n').length; t.log.firstChild.remove(); }
      }
      const stick = (t, soft) => { if (soft && t.scr.scrollHeight - t.scr.scrollTop - t.scr.clientHeight > 260) return; t.scr.scrollTop = t.scr.scrollHeight; };
      function prompt(t) { const p = t.s.prompt(); t.ps.textContent = p; t.inp.style.textIndent = p.length + 'ch'; grow(t); }
      function grow(t) { t.inp.style.height = 'auto'; t.inp.style.height = t.inp.scrollHeight + 'px'; }
      function setLine(t, v) { t.inp.value = v; t.inp.setSelectionRange(v.length, v.length); grow(t); draw(); }
      function fit() { if (!cur) return; const m = el('span.tm-m', '0'.repeat(200)); cur.log.append(m); const cw = m.offsetWidth / 200 || 7.8; m.remove(); const n = cur.scr.clientWidth - 24; if (n > 100) for (const t of tabs) t.s.width = U.clamp(Math.floor(n / cw), 47, 180); }

      /* ---- running lines ---- */
      function exec(t, line) {
        t.hist = null; t.comp = null; print(t, [{ t: t.s.prompt() + line, c: 'in' }]); setLine(t, ''); const mode0 = t.s.mode; let r;
        try { r = t.s.run(line); } catch (e) { console.error(e); r = { out: [{ t: 'The console host stopped responding to that command.', c: 'err' }] }; }
        if (r.clear) { UI.clear(t.log); t.lines = 0; } print(t, r.out); if (r.open) S.open(r.open.app, r.open.args); if (r.exit) return drop(t); if (t.s.mode === 'cmd' && mode0 === 'cmd' && r.out && r.out.length && !r.clear) print(t, [{ t: '', c: '' }]);
        t.scr.classList.toggle('cmd', t.s.mode === 'cmd'); t.scr.classList.toggle('ps', t.s.mode !== 'cmd'); prompt(t); strip(); stick(t); draw();
      }
      function complete(t, back) {
        const c = t.comp; if (c && c.line === t.inp.value) { c.i = (c.i + (back ? -1 : 1) + c.items.length) % c.items.length; } else { const r = t.s.complete(t.inp.value); if (!r.items.length) return; t.comp = { base: r.base, items: r.items, i: back ? r.items.length - 1 : 0 }; }
        const k = t.comp; k.line = k.base + k.items[k.i]; t.inp.value = k.line; t.inp.setSelectionRange(k.line.length, k.line.length); grow(t); stick(t); draw();
      }
      function hist(t, d) { const h = t.s.history; if (!h.length) return; if (t.hist === null || t.hist === undefined) { t.hist = h.length; t.draft = t.inp.value; } t.hist = U.clamp(t.hist + d, 0, h.length); setLine(t, t.hist === h.length ? t.draft || '' : h[t.hist]); }
      function cancel(t) { print(t, [{ t: t.s.prompt() + t.inp.value + '^C', c: 'in' }]); t.hist = null; setLine(t, ''); stick(t); }
      function clear(t) { UI.clear(t.log); t.lines = 0; stick(t); }
      const picked = () => { const s = G.getSelection(), x = s && String(s); return x && cur.scr.contains(s.anchorNode) ? x : ''; };

      function wire(t) {
        t.inp.addEventListener('input', () => { t.comp = null; if (/\n/.test(t.inp.value)) { const l = t.inp.value.split(/\r?\n/), rest = l.pop(); for (const x of l) if (tabs.includes(t)) exec(t, x); if (tabs.includes(t)) setLine(t, rest); return; } grow(t); stick(t); draw(); });
        t.inp.addEventListener('keydown', e => {
          const k = e.key, ctrl = e.ctrlKey || e.metaKey; const stop = () => { e.preventDefault(); e.stopPropagation(); };
          if (k === 'Enter') { stop(); exec(t, t.inp.value); } else if (k === 'Tab') { stop(); complete(t, e.shiftKey); } else if (k === 'ArrowUp') { stop(); hist(t, -1); } else if (k === 'ArrowDown') { stop(); hist(t, 1); } else if (k === 'Escape') { stop(); setLine(t, ''); }
          else if (ctrl && k.toLowerCase() === 'c' && !picked() && t.inp.selectionStart === t.inp.selectionEnd) { stop(); cancel(t); } else if (ctrl && k.toLowerCase() === 'l') { stop(); clear(t); }
          else if (ctrl && e.shiftKey && k.toLowerCase() === 't') { stop(); newTab('ps'); } else if (ctrl && e.shiftKey && k.toLowerCase() === 'w') { stop(); drop(t); }
        });
        let down = null; t.scr.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
        t.scr.addEventListener('pointerup', e => { const s = picked(); if (s && s.trim()) return K.copy(s); if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8 && !UI.justLongPressed()) t.inp.focus({ preventScroll: true }); });
        UI.menuOn(t.scr, (x, y) => { const s = picked(); S.menu(x, y, [{ label: 'Copy', icon: 'copy', disabled: !s, fn: () => K.copy(s) }, { label: 'Paste', icon: 'paste', fn: async () => { try { const v = await navigator.clipboard.readText(); setLine(t, t.inp.value + v.replace(/\s*\r?\n\s*/g, ' ')); } catch (_) { K.snack(win, 'Paste with Ctrl+V here.', 'info'); } t.inp.focus(); } }, { label: 'Select all', fn: () => { const r = document.createRange(); r.selectNodeContents(t.log); const g = G.getSelection(); g.removeAllRanges(); g.addRange(r); } }, '-', { label: 'Clear buffer', icon: 'delete', fn: () => clear(t) }]); });
      }

      /* ---- touch bar: special keys, then completions while typing or useful commands when the line is empty ---- */
      let csig = '';
      function draw() {
        if (chips.hidden || !cur) return; const t = cur, v = t.inp.value; const comp = v.trim() ? t.s.complete(v) : null; const items = comp ? comp.items.slice(0, 14).map(i => [i, comp.base + i, false]) : suggestions(t.s).map(c => [c, c, true]); const sig = t.id + t.s.mode + items.map(i => i[1]).join('\n'); if (sig === csig) return; csig = sig; const st = v ? 0 : chips.scrollLeft; UI.clear(chips);
        const key = (l, fn, name) => el('button.tm-k', { type: 'button', 'aria-label': name || l, onpointerdown: e => e.preventDefault(), onclick: fn }, l); const put = s => () => { const i = t.inp, a = i.selectionStart, b = i.selectionEnd; i.value = i.value.slice(0, a) + s + i.value.slice(b); i.setSelectionRange(a + s.length, a + s.length); grow(t); draw(); };
        chips.append(key('Tab', () => complete(t)), key('↑', () => hist(t, -1), 'Previous command'), key('↓', () => hist(t, 1), 'Next command'), key('Ctrl+C', () => cancel(t)), key('|', put(' | '), 'Pipe'), key('\\', put('\\'), 'Backslash'), key('-', put('-'), 'Dash'), key('$', put('$'), 'Dollar'), key('⏎', () => exec(t, t.inp.value), 'Run'), el('i.tm-sep'));
        chips.append(...items.map(([l, full, run]) => el('button.tm-c', { type: 'button', title: full, onpointerdown: e => e.preventDefault(), onclick: () => { if (run) return exec(t, full); setLine(t, full); if (S.coarse()) stick(t); } }, l))); chips.scrollLeft = st;
      }
      if (G.ResizeObserver) { const ro = new ResizeObserver(() => { fit(); if (cur) { grow(cur); stick(cur, true); } }); ro.observe(stage); win.onClose(() => ro.disconnect()); }
      win.onClose(() => tabs.forEach(t => t.s.dispose())); win.onArgs = a => newTab(a.mode || 'ps', a.host, a.run); win.every(1500, () => { if (cur) { if (cur.inp.value === '') { const p = cur.s.prompt(); if (p !== cur.ps.textContent) prompt(cur); } draw(); } });
      newTab((args && args.mode) || 'ps', args && args.host, args && args.run);
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
