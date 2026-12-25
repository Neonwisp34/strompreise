/* The attacker's terminal on screen: scrollback, one real input line, a strip of keys for touch, and the lines a lesson asks for.
   What the words do is decided in js/attack/redshell.js. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, RS = B.RedShell, Red = B.Red = B.Red || {}; const snd = n => B.Audio.play(n), coarse = () => matchMedia('(pointer:coarse)').matches;
  const MAX = 260;

  /** C: the console's state. box: where to live. launch(x, o): the console's own start button. */
  Red.terminal = function (C, box, launch) {
    const a = C.a, sh = RS.create(a, { run: C.run, launch }); let hi = null, draft = '', comp = null, sig = '', shown = false, focused = false;
    const log = el('div.rx-log.selectable', { role: 'log', 'aria-label': 'Terminal output' }), ps = el('span.rx-p'), inp = el('textarea.rx-i', { rows: 1, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'go', 'aria-label': 'Command line' });
    const head = el('div.rx-h', el('i'), el('b'), el('span')), scr = el('div.rx-s', log, el('form.rx-l', { onsubmit: e => e.preventDefault() }, ps, inp)), keys = el('div.rx-k'), ideas = el('div.rx-c', { 'aria-label': 'Lines you could type' }); box.append(head, scr, el('div.rx-b', keys, ideas));
    const print = l => { let c = null, buf = []; const flush = () => { if (buf.length) log.append(el('div' + (c ? '.x-' + c : ''), buf.join('\n') + (buf[buf.length - 1] === '' ? '\n' : ''))); buf = []; }; for (const x of l) for (const t of x.t.split('\n')) { if (x.c !== c) { flush(); c = x.c; } buf.push(t); } flush(); while (log.childNodes.length > MAX) log.firstChild.remove(); };
    const stick = soft => { if (soft && scr.scrollHeight - scr.scrollTop - scr.clientHeight > 220) return; scr.scrollTop = scr.scrollHeight; };
    const grow = () => { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 'px'; };
    const line = v => { inp.value = v; comp = null; chips(); grow(); stick(); const p = v.search(/<[a-z ]+>/i); if (focused || !coarse()) { inp.focus({ preventScroll: true }); if (p >= 0) inp.setSelectionRange(p, p + v.slice(p).indexOf('>') + 1); else { inp.setSelectionRange(v.length, v.length); } } };
    const paint = () => { const i = sh.imp; const p = sh.prompt() + (i ? '' : ' '); if (ps.textContent !== p) { ps.textContent = p; inp.style.textIndent = p.length + 'ch'; grow(); } head.children[1].textContent = i ? i.host.name : 'attic'; head.children[2].textContent = i ? sh.title().replace(/^[^,]*, /, '') : 'your own machine'; head.className = 'rx-h' + (i ? i.linked ? i.lvl >= 2 ? ' adm' : ' on' : ' off' : ''); };
    sh.onAsync = l => { print(l); paint(); stick(); }; print(RS.banner(C.run).map(t => ({ t, c: 'dim' })));
    function enter() {
      const v = inp.value.trim(); hi = null; print([{ t: sh.prompt() + (sh.imp ? '' : ' ') + v, c: 'in' }]); inp.value = ''; grow(); comp = null; box.classList.remove('hold'); if (!v) { stick(); return; } const n = Math.floor((scr.clientWidth - 26) / (ps.offsetWidth / Math.max(1, ps.textContent.length) || 8)); sh.width = U.clamp(n || 80, 47, 160); const t0 = log.lastChild; const r = sh.run(v); if (r.clear) UI.clear(log); print(r.out); if (r.out.some(x => x.c === 'err')) snd('wrong'); else snd('tick'); paint(); chips();
      /* long answers start at their top, so that the command stays in view */ if (t0 && t0.isConnected && log.lastChild.offsetTop + log.lastChild.offsetHeight - t0.offsetTop > scr.clientHeight - 60 && !sh.jobs.some(j => j.line === v)) scr.scrollTop = Math.max(0, t0.offsetTop - 6); else stick(); if (!coarse()) inp.focus({ preventScroll: true });
    }
    const hist = d => { const h = sh.history; if (!h.length) return; if (hi === null) { hi = h.length; draft = inp.value; } hi = U.clamp(hi + d, 0, h.length); line(hi === h.length ? draft : h[hi]); };
    const tab = back => { if (comp && comp.line === inp.value) comp.i = (comp.i + (back ? -1 : 1) + comp.items.length) % comp.items.length; else { const r = sh.complete(inp.value); if (!r.items.length) return snd('wrong'); comp = { base: r.base, items: r.items, i: 0 }; } const v = comp.base + comp.items[comp.i], k = comp; line(v); comp = k; comp.line = v; };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!e.isComposing) enter(); } else if (e.key === 'Tab' && (inp.value || e.shiftKey)) { if (!inp.value) return; e.preventDefault(); tab(e.shiftKey); } else if (e.key === 'ArrowUp') { e.preventDefault(); hist(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); hist(1); } else if (e.key === 'Escape') { if (inp.value) line(''); else inp.blur(); } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); UI.clear(log); } else if (e.key === 'c' && e.ctrlKey && inp.selectionStart === inp.selectionEnd) { e.preventDefault(); print([{ t: sh.prompt() + inp.value + '^C', c: 'in' }]); line(''); stick(); } else if (e.key === '`') { e.preventDefault(); Red.mode('btn', true); } });
    inp.addEventListener('input', () => { if (/\n/.test(inp.value)) inp.value = inp.value.replace(/\s*\n\s*/g, ' '); comp = null; hi = null; grow(); box.classList.toggle('hold', T.typing()); chips(); }); inp.addEventListener('focus', () => { focused = true; stick(); }); inp.addEventListener('blur', () => { focused = false; }); scr.addEventListener('click', e => { if (!String(G.getSelection()) && !coarse() || e.target === scr) inp.focus({ preventScroll: true }); });
    /* keys stay put; a press must not take the keyboard away */
    const key = (l, t, f) => el('button', { type: 'button', 'aria-label': t, title: t, onpointerdown: e => e.preventDefault(), onclick: () => { f(); } }, l); keys.append(key('Tab', 'Complete', () => tab()), key('↑', 'Earlier line', () => hist(-1)), key('↓', 'Later line', () => hist(1)), key('Esc', 'Empty the line', () => line('')), el('button.run', { type: 'button', onpointerdown: e => e.preventDefault(), onclick: enter }, 'Enter'));
    function chips() {
      if (!shown) return; const v = inp.value, l = v ? (() => { const r = sh.complete(v); return r.items.slice(0, 12).map(x => r.base + x); })() : ['todo'].concat(sh.ideas().slice(0, 14)), s = v + '|' + l.join('|'); if (s === sig) return; sig = s; const y = ideas.scrollLeft, cutAt = v.length > 14 ? v.lastIndexOf(' ') + 1 : 0; UI.clear(ideas).append(...l.map(x => el('button', { type: 'button', onpointerdown: e => { if (focused) e.preventDefault(); }, onclick: () => { line(x); snd('tick'); } }, x.startsWith(v.slice(0, cutAt)) ? x.slice(cutAt) : x))); ideas.scrollLeft = v ? 0 : y;
    }
    const T = {
      sh, how: (x, o) => sh.how(x, Object.assign({ bare: false }, o)), dispose: () => sh.dispose(), typing: () => shown && (focused || coarse() && (G.innerWidth >= 700 || C.pane === 'tools')) && !!inp.value && !sh.nowait, line,
      show(on, user) { shown = on; if (on) { paint(); grow(); sig = ''; chips(); stick(); if (user && !coarse()) inp.focus({ preventScroll: true }); } },
      tick() { sh.step(); if (!shown) return; paint(); if (!inp.value) chips(); box.classList.toggle('hold', T.typing()); },
      /** The lines for a lesson, each with what its parts mean. */
      recipe(lines, m) {
        let x = null; if (!lines) { const d = a.def(m.move), xs = a.contexts(d); x = xs.find(y => B.Range.judge(C.run, d, y.c, { compose: d.id === 'phish' ? { to: (a.phishTargets()[0] || {}).id, v: y.c.variant.id, story: (a.stories(y.c.variant.id)[0] || {}).id, lure: 0 } : undefined }) === true) || xs[0]; if (!x) return el('p.rsmall', 'Type todo to see what is possible.'); const here = sh.imp; if (new Set(a.linked().map(i => i.host)).size > 1) sh.imp = null; lines = sh.how(x); sh.imp = here; if (m.move === 'phish') lines = lines.filter(l => !/^use /.test(l)); }
        const id = x && x.d.id, first = x && RS.isReal(id) ? Object.values(RS.REAL).find(r => lines.some(l => l.toLowerCase().startsWith(r[0].split(' ').slice(0, /^(net|reg|sc) /.test(r[0]) ? 2 : 1).join(' ').toLowerCase()))) : null; const tool = x && !first ? RS.TOOLS[lines[lines.length - 1].split(' ')[0]] : null;
        const parts = first ? first[2].filter(p => lines.some(l => l.toLowerCase().includes(p[0].toLowerCase().split(' ')[0].replace(/<.*/, ''))) || /\\|path|which/.test(p[0]) || id === 'avcheck') : tool ? Object.values(tool.verbs).filter(v => lines.some(l => l.startsWith(`${tool.name} ${v.v}`))).map(v => [v.v, v.what]) : [];
        return el('div.rx-r', el('p.rc-n', lines.length > 1 ? 'Type these lines, one after another. Tap one to put it in the terminal.' : 'Type this line, or tap it to put it in the terminal.'), el('ol', ...lines.map(l => el('li', el('button', { type: 'button', onclick: () => { snd('tick'); if (G.innerWidth < 900) Red.pane('tools'); T.line(l); } }, l)))), parts.length ? el('dl', ...parts.flatMap(p => [el('dt', p[0]), el('dd', p[1])])) : null, x ? el('p.rsmall', first ? 'A real Windows command. This is exactly how administrators type it.' : 'The steps are real. The tool and its words are made up.') : null);
      },
      point(id) { const x = a.look(a.def(id)).ctx[0]; if (x) line(sh.how(x)[0]); }
    };
    return T;
  };
})(window);
