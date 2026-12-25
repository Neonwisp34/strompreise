/* Game shell around the simulated desktop: title, rota (campaign), briefing, field guide, settings, the clock loop and endless mode.
   HUD, chat, coach and debrief live in their own files and hang off B.Game. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el;
  const Game = B.Game = { state: 'boot', world: null, level: null, speed: 1, paused: false, hints: 0, em: new U.Emitter() };
  const D = () => B.Save.data, set = () => D().settings;
  const root = () => document.getElementById('game');
  const calm = () => G.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  const TACTICS = Game.TACTICS = ['Initial Access', 'Execution', 'Persistence', 'Privilege Escalation', 'Stealth', 'Defense Impairment', 'Credential Access', 'Discovery', 'Lateral Movement', 'Collection', 'Command and Control', 'Exfiltration', 'Impact'];
  const T = Game.T = id => (B.Techniques && B.Techniques[id]) || { id, name: id, tactic: 'Execution' };
  const snd = n => B.Audio.play(n);

  /* ------------------------------------------------ small parts */
  const btn = Game.btn = (label, fn, cls, icon) => el('button.gb' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', onclick: e => { snd('click'); fn(e); } }, icon ? UI.icon(icon, 18) : null, el('span', label));
  /** cl4ude's face: a window that looks back. mood: smug|calm|annoyed|worried|curious|win|lose */
  Game.face = function (mood, size) {
    const E = { smug: ['M9 17h5M18 17h5', 'M12 23q5 3 9-1'], annoyed: ['M9 15l5 2M23 15l-5 2', 'M12 24h8'], worried: ['M10 17h3M19 17h3', 'M12 24.500q4-3 8 0'], curious: ['M10 15v4M21 17h3', 'M14 24h4'], win: ['M9 18q2.500-3.500 5 0M18 18q2.500-3.500 5 0', 'M11 22q5 5 10 0'], lose: ['M10 15l3 4M13 15l-3 4M19 15l3 4M22 15l-3 4', 'M12 24.500q4-2 8 0'], calm: ['M11.500 15v4M20.500 15v4', 'M12.500 23.500h7'] }[mood] || null, e = E || ['M11.500 15v4M20.500 15v4', 'M12.500 23.500h7'];
    return el('span.g-face', { 'aria-hidden': 'true', style: { width: (size || 32) + 'px', height: (size || 32) + 'px' }, html: `<svg viewBox="0 0 32 32" width="100%" height="100%"><rect x="1.500" y="3.500" width="29" height="26" rx="4" fill="#d4532b"/><path d="M1.500 9.500V7.500a4 4 0 0 1 4-4h21a4 4 0 0 1 4 4v2z" fill="#7a2912"/><circle cx="6" cy="6.500" r="1" fill="#f3b9a4"/><circle cx="9.500" cy="6.500" r="1" fill="#f3b9a4"/><path d="${e[0]}" stroke="#fff" stroke-width="2.200" stroke-linecap="round" fill="none"/><path d="${e[1]}" stroke="#fff" stroke-width="1.800" stroke-linecap="round" fill="none"/></svg>` });
  };
  /** Our side: a calm blue window with a check mark. */
  Game.mark = size => el('span.g-face', { 'aria-hidden': 'true', style: { width: size + 'px', height: size + 'px' }, html: '<svg viewBox="0 0 32 32" width="100%" height="100%"><rect x="1.500" y="3.500" width="29" height="26" rx="4" fill="#2457c5"/><path d="M1.500 9.500V7.500a4 4 0 0 1 4-4h21a4 4 0 0 1 4 4v2z" fill="#14347c"/><path d="M10 19.500l4.500 4.200L23 15" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>' });
  /** A frame that looks like a window of either side. side: us|them|none */
  const pane = Game.pane = (side, title, ...kids) => el('section.pane.' + side, el('header.pane-t', el('i'), el('i'), el('i'), title ? el('span', title) : null), el('div.pane-b', ...kids));
  const HI = { 'SOC-01': 'xdr', workstation: 'pc', server: 'server', web: 'web', backup: 'backup', dc: 'dc', honeypot: 'honeypot' };
  Game.hostIcon = h => HI[h.id] || HI[h.role] || 'pc';
  Game.techChip = (id, cls) => el('button.tid' + (cls ? '.' + cls : ''), { type: 'button', title: T(id).name, onclick: () => Game.openLesson(id) }, id);
  /** The official MITRE ATT&CK page for a technique: T1053.005 -> .../techniques/T1053/005/ */
  Game.attckUrl = id => 'https://attack.mitre.org/techniques/' + String(id).trim().replace('.', '/') + '/';
  Game.attckLink = (id, label) => el('a.attck', { href: Game.attckUrl(id), target: '_blank', rel: 'noopener noreferrer', title: 'Open ' + id + ' on attack.mitre.org (new tab)' }, UI.icon('link', 12), el('span', label || ('ATT&CK: ' + id)));

  /* ------------------------------------------------ screens */
  let stopArt = null;
  function screen(name, ...kids) {
    if (stopArt) { stopArt(); stopArt = null; } const r = root(); UI.clear(r); r.hidden = false; r.className = 'g-screen g-' + name; UI.add(r, kids); r.scrollTop = 0; Game.screen = name; return r;
  }
  Game.screenEl = screen;
  const hide = () => { if (stopArt) { stopArt(); stopArt = null; } const r = root(); UI.clear(r); r.hidden = true; Game.screen = null; };
  const topBar = (title, back, ...right) => el('header.g-top', btn('Back', back, 'quiet', 'back'), el('h1', title), el('div.grow'), ...right);

  const LINES = [
    ['smug', 'I have already read your email. The one about cake.'], ['curious', 'You look like someone who opens attachments.'], ['smug', 'Take your time. I have a scheduled task for that.'], ['calm', 'Everything here is simulated. My opinion of your password is not.'],
    ['curious', 'Is this your first shift? It is my four hundredth.'], ['smug', 'I left something in your Run key. Metaphorically. For now.'], ['calm', 'Click a window up there. You can push me back a little. It is adorable.'], ['worried', 'Somebody patched a server overnight. I did not enjoy that.']
  ];
  /* Live mode exists only where the page is hosted: the real Claude as the opponent, on either side. */
  /** Switch it, with the permission prompt right here and not during a match. say(mood, text, ms); side 'red' when cl4ude defends. */
  Game.setLive = async function (on, say, side) {
    D().settings.live = on; B.Save.store(); B.Live.enable(on); if (!on) return say('calm', 'Fine. I will use my own judgement. It is also mine.', 6000);
    say('curious', 'One moment. I am waking up properly.', 90000); const t = await B.Live.hello(side); if (!D().settings.live) return;
    if (B.Live.refused()) { D().settings.live = false; B.Save.store(); B.Live.enable(false); return say('calm', 'No permission, no problem. The regular me is quite capable.', 9000); } say('smug', t || 'I am here. I was just thinking. You should try it.', 14000);
  };
  Game.liveButton = function (say, side) {
    const b = el('button.live-b', { type: 'button', hidden: true, 'aria-pressed': 'false' }, el('i'), el('span')), lab = () => { const on = D().settings.live; b.setAttribute('aria-pressed', String(!!on)); b.lastChild.textContent = on ? 'The real Claude is playing' : 'Play against the real Claude'; }; lab();
    if (B.Live && B.Live.available) Promise.resolve(B.Live.available()).then(v => { b.hidden = !v; }, () => { });
    b.onclick = () => { snd('click'); const p = Game.setLive(!D().settings.live, (...a) => { if (b.isConnected) say(...a); lab(); }, side); lab(); return p; }; return b;
  };
  Game.menu = function () {
    Game.state = 'menu'; B.Audio.scene('menu'); const next = B.Save.next(), fresh = !Object.keys(D().levels).length, cv = el('canvas.g-art', { 'aria-hidden': 'true' });
    let li = Math.random() * LINES.length | 0; const face = el('div'), line = el('p.say'); let hold = 0; const talk = () => { if (Date.now() < hold) return; const [m, s] = LINES[li++ % LINES.length]; UI.clear(face).append(Game.face(m, 44)); line.textContent = s; }; talk(); const tm = setInterval(talk, 7000);
    const say = (m, s, ms) => { hold = Date.now() + ms; UI.clear(face).append(Game.face(m, 44)); line.textContent = s; };
    const liveB = Game.liveButton(say);
    screen('title', cv, el('h1.vh', 'BREACH'), el('div.title-win',
      pane('us', 'You', el('p.lead', 'You defend a company network. An AI called cl4ude attacks it, with the techniques real intruders use. Or you swap sides and find out how well it defends. Nothing in here is real except what you learn.'),
        el('div.title-main', el('button.gb.big.primary', { type: 'button', dataset: { focus: 1 }, onclick: () => { snd('click'); Game.brief(next); } }, UI.icon('play', 20), el('span', fresh ? 'Defend' : 'Continue')), B.Red ? btn('Attack instead', () => B.Red.hub(), 'big swap', 'refresh') : null, fresh ? null : el('span.next', `Shift ${next.n}: ${next.name}`)),
        el('nav.title-nav', btn('Campaign', Game.campaign), btn('Endless', () => Game.endless()), btn('Field guide', () => Game.guide()), btn('How to play', Game.help), btn('Glossary', () => Game.jargon()), btn('Settings', Game.settings))),
      pane('them', 'cl4ude', el('div.them-row', face, line), liveB)), el('claude-share.title-share'));
    const off = art(cv); stopArt = () => { off(); clearInterval(tm); };
  };

  /* The wordmark is built from windows, and the windows change sides. Pointer or finger wins them back. */
  const FONT = Game.FONT = { O: '01110 10001 10001 10001 10001 10001 01110', U: '10001 10001 10001 10001 10001 10001 01110', T: '11111 00100 00100 00100 00100 00100 00100', L: '10000 10000 10000 10000 10000 10000 11111', D: '11110 10001 10001 10001 10001 10001 11110', B: '11110 10001 10001 11110 10001 10001 11110', R: '11110 10001 10001 11110 10100 10010 10001', E: '11111 10000 10000 11110 10000 10000 11111', A: '01110 10001 10001 11111 10001 10001 10001', C: '01111 10000 10000 10000 10000 10000 01111', H: '10001 10001 10001 11111 10001 10001 10001' };
  function art(cv) {
    const ctx = cv.getContext('2d'), still = calm(); let W, H, cw, ch, cols, rows, cells = [], raf = 0, last = 0, t = 40, ptr = null;
    const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((Math.imul(h, 1103515245) >>> 0) % 1000) / 1000; };
    function layout() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, G.devicePixelRatio || 1); W = r.width; H = r.height; if (!W || !H) return; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const two = W < 640, words = two ? ['BRE', 'ACH'] : ['BREACH'], tw = two ? 17 : 35, th = two ? 15 : 7; const margin = 1; cw = W / (tw + margin * 2); ch = cw * 0.8; const maxH = H * (two ? 0.46 : 0.42); if (ch * (th + 2) > maxH) ch = maxH / (th + 2); root().style.setProperty('--cw', cw + 'px'); cols = Math.ceil(W / cw); rows = Math.ceil(H / ch) + 1; const y0 = two ? 1 : Math.max(1, Math.round((H * 0.24) / ch - th / 2)); const on = new Set(); words.forEach((w, wi) => [...w].forEach((c, ci) => FONT[c].split(' ').forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') on.add((margin + ci * 6 + x) + ',' + (y0 + wi * 8 + y)); }))));
      const old = new Map(cells.map(c => [c.x + ',' + c.y, c.v])); cells = []; const diag = Math.hypot(cols, rows * 0.8); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const d = Math.hypot(cols - x - 0.5, (y + 0.5) * 0.8) / diag, n = hash(x, y), k = x + ',' + y; cells.push({ x, y, l: on.has(k), d: d + (n - 0.5) * 0.12, n, v: old.get(k) || 0, heal: 0, blink: n * 9 }); }
      if (still) for (const c of cells) c.v = c.d < 0.42 ? 1 : 0;
    }
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
    function draw() {
      ctx.fillStyle = '#dfe6ec'; ctx.fillRect(0, 0, W, H); const R = 0.4 + Math.sin(t * 0.11) * 0.06 + Math.sin(t * 0.037) * 0.04, g = Math.max(1, cw * 0.07), r = Math.max(1.5, cw * 0.11);
      for (const c of cells) {
        const wave = Math.sin(t * 0.5 + c.n * 6 + c.y * 0.4) * 0.018, goal = c.heal > 0 ? 0 : c.d < R + wave ? 1 : 0; if (!still) { c.v += (goal - c.v) * 0.07; if (c.heal > 0) c.heal -= 1 / 60; }
        const v = c.v, x = c.x * cw + g / 2, y = c.y * ch + g / 2, w = cw - g, h = ch - g, tb = h * 0.24, edge = v > 0.05 && v < 0.95, jx = edge ? (Math.sin(t * 23 + c.n * 40)) * cw * 0.05 : 0;
        if (c.l) { ctx.fillStyle = v < 0.5 ? '#2457c5' : '#d4532b'; rr(x + jx, y, w, h, r); ctx.fill(); ctx.fillStyle = v < 0.5 ? '#14347c' : '#7a2912'; rr(x + jx, y, w, tb, r * 0.8); ctx.fill(); }
        else { ctx.globalAlpha = v < 0.5 ? 0.62 : 0.5 + v * 0.35; ctx.fillStyle = v < 0.5 ? '#f1f5f8' : '#ecc3b2'; rr(x + jx, y, w, h, r); ctx.fill(); ctx.fillStyle = v < 0.5 ? '#cfd9e2' : '#d99a80'; rr(x + jx, y, w, tb, r * 0.8); ctx.fill(); ctx.globalAlpha = 1; }
        /* some of the captured windows look at you */
        if (v > 0.9 && c.n > (c.l ? 0.72 : 0.9) && cw > 13) { const b = (t + c.blink) % 5.200 < 0.14, ex = ptr ? U.clamp((ptr.x - x - w / 2) / 260, -1, 1) * w * 0.07 : 0; ctx.fillStyle = c.l ? '#fff' : '#7a2912'; const eh = b ? h * 0.05 : h * 0.24, ew = w * 0.1, ey = y + h * 0.62 - eh / 2; ctx.fillRect(x + w * 0.32 - ew / 2 + ex, ey, ew, eh); ctx.fillRect(x + w * 0.68 - ew / 2 + ex, ey, ew, eh); }
      }
    }
    const heal = (px, py, rad) => { for (const c of cells) { const d = Math.hypot((c.x + 0.5) * cw - px, (c.y + 0.5) * ch - py); if (d < rad) c.heal = Math.max(c.heal, 1.6 + (1 - d / rad) * 3); } };
    const mv = e => { ptr = { x: e.clientX, y: e.clientY }; heal(e.clientX, e.clientY, cw * 1.6); if (still) { for (const c of cells) if (c.heal > 0) c.v = 0; draw(); } }, dn = e => { ptr = { x: e.clientX, y: e.clientY }; heal(e.clientX, e.clientY, cw * 3.4); };
    const frame = n => { raf = requestAnimationFrame(frame); if (n - last < 15) return; t += Math.min(0.05, (n - last) / 1000 || 0.016); last = n; draw(); };
    const host = root(); host.addEventListener('pointermove', mv); host.addEventListener('pointerdown', dn); const ro = new ResizeObserver(() => { layout(); if (W) draw(); }); ro.observe(cv); layout(); if (!still) for (let i = 0; i < 60; i++) for (const c of cells) c.v += ((c.d < 0.4 ? 1 : 0) - c.v) * 0.07; if (W) draw(); if (!still) raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); host.removeEventListener('pointermove', mv); host.removeEventListener('pointerdown', dn); };
  }

  /* ---- the rota: territory you win back window by window ---- */
  Game.campaign = function () {
    Game.state = 'menu'; const won = B.Levels.filter(l => (D().levels[l.id] || {}).won).length;
    const card = l => { const s = D().levels[l.id] || {}, open = B.Save.unlocked(l.n), cur = open && !s.won && B.Save.next() === l;
      return el('button.shift' + (s.won ? '.won' : open ? '.open' : '.locked') + (cur ? '.cur' : ''), { type: 'button', disabled: !open, dataset: cur ? { focus: 1 } : {}, onclick: () => { snd('click'); Game.brief(l); } },
        el('span.shift-t', el('b', String(l.n)), el('span.hosts', ...l.hosts.slice(1).map(h => UI.icon(Game.hostIcon(B.Seed.HOSTS[h]), 14)))),
        el('span.shift-b', el('strong', l.name), el('span.tag', l.tag), el('span.foot', s.won || s.plays ? el('span', `Best ${U.num(s.best || 0)}`) : el('span', open ? `${l.techs.length} new techniques` : 'Locked'), s.goals && s.goals.length ? el('span', `${s.goals.length}/${l.goals.length} goals`) : null)), s.won ? el('span.grade.g' + s.grade, s.grade) : open ? null : UI.icon('lock', 20)); };
    screen('campaign', topBar('Campaign', Game.menu, el('span.meter-txt', `${won} of ${B.Levels.length} shifts won`)), el('div.shifts', ...B.Levels.map(card)));
  };

  Game.brief = function (l) {
    Game.state = 'menu'; const s = D().levels[l.id] || {}, them = /cl4ude/.test(l.brief.from);
    screen('brief', topBar(`Shift ${l.n}: ${l.name}`, Game.campaign), el('div.brief-g',
      el('div.brief-l', pane(them ? 'them' : 'us', l.brief.from, el('div.them-row', them ? Game.face('smug', 44) : el('span.avatar', l.brief.from[0]), el('div.brief-txt', ...l.brief.text.split('\n\n').map(p => el('p', p))))), el('p.twist', l.twist),
        el('div.brief-go', el('button.gb.big.primary', { type: 'button', dataset: { focus: 1 }, onclick: () => { snd('click'); Game.start(l); } }, UI.icon('play', 20), el('span', 'Start shift')), Game.Demo ? el('button.watch-how', { type: 'button', onclick: () => { snd('click'); Game.Demo.play(Game.Demo.forShift(l)); } }, el('span.wh-play'), el('span', 'Watch how to play')) : null, el('span.next', `${Math.round(l.shift / 60)} minutes`))),
      el('div.brief-r',
        el('div.kv', el('h2', 'Machines'), el('div.hostrow', ...l.hosts.map(h => { const c = B.Seed.HOSTS[h]; return el('span.hostchip', UI.icon(Game.hostIcon(c), 18), el('b', h), el('small', c.desc)); }))),
        el('div.kv', el('h2', 'New techniques'), el('ul.techs', ...l.techs.map(t => el('li', Game.techChip(t), el('span', T(t).name))))),
        el('div.kv.two', el('div', el('h2', 'Goals'), el('ul.goals', ...l.goals.map(g => el('li' + ((s.goals || []).includes(g.id) ? '.done' : ''), UI.icon((s.goals || []).includes(g.id) ? 'check' : 'chevron', 14), g.text)))), el('div', el('h2', 'Useful tonight'), el('ul.goals', ...l.unlock.map(u => el('li', UI.icon('plus', 14), u))))))));
    /* First time on a shift, play the short "watch how" demo automatically. Always on demand via the button. */
    if (!window.__noDemo && Game.Demo && !Game.Demo.seen(Game.Demo.forShift(l).id)) setTimeout(() => { if (Game.state === 'menu') Game.Demo.shift(l); }, 420);
  };

  /* ------------------------------------------------ overlay sheets, usable in menus and during play */
  let sheetEl = null, sheetPaused = false, sheetBack = null;
  const sheet = Game.sheet = function (title, body, cls) {
    closeSheet(true); if (Game.state === 'playing' && !Game.paused) { sheetPaused = true; Game.pause(true); } sheetBack = document.activeElement;
    const x = btn('Close', () => closeSheet(), 'quiet', 'close'); sheetEl = el('div.g-over', { onclick: e => { if (e.target === sheetEl) closeSheet(); } }, el('div.g-sheet' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('header', el('h2', title), el('div.grow'), x), el('div.g-sheet-b.scroll', body)));
    document.body.append(sheetEl); const pan = sheetEl.querySelector('.g-sheet'); pan.tabIndex = -1; pan.focus({ preventScroll: true }); return sheetEl;
  };
  const closeSheet = Game.closeSheet = keep => { if (!sheetEl) return false; sheetEl.remove(); sheetEl = null; if (sheetBack && sheetBack.isConnected) sheetBack.focus({ preventScroll: true }); if (sheetPaused && !keep) { sheetPaused = false; Game.pause(false); } return true; };

  Game.lessonBody = function (id) {
    const L = B.Lessons[id], t = T(id), s = D().seen[id]; if (!L) return el('p', 'No lesson for ' + id + '.'); const list = a => el('ul', ...a.map(x => { const m = /^In game: /.test(x); return el('li' + (m ? '.ingame' : ''), m ? x.slice(9)[0].toUpperCase() + x.slice(10) : x); }));
    return el('article.lesson.selectable', el('p.what', L.what), el('p', L.how), el('div.cols', el('section', el('h3', 'What it leaves behind'), list(L.sees)), el('section', el('h3', 'What stops it'), list(L.stops))), L.real ? el('section.real', el('h3', 'In the real world'), el('p', L.real)) : null,
      el('p.meta', `${id} · ${t.parent ? t.parent + ': ' : ''}${t.name} · ${t.tactic}`, L.former || t.formerly ? ` · formerly ${L.former || [].concat(t.formerly).join(', ')}` : '', s ? ` · met ${s.e} time${s.e === 1 ? '' : 's'}, identified ${s.d}` : B.Range && B.Range.modules.some(m => m.tids.includes(id) && B.Save.data.red.trained[m.id]) ? ' · practised on the range' : ' · not met yet'),
      el('p.attck-row', Game.attckLink(id, 'Read this technique on MITRE ATT&CK'), t.parent ? Game.attckLink(t.parent, t.parent) : null));
  };
  Game.openLesson = function (id) { const again = Game._guideOpen; sheet(T(id).name, el('div', again ? btn('All techniques', () => Game.guide(), 'quiet', 'back') : null, Game.lessonBody(id)), 'wide'); Game._guideOpen = again; if (Game.state === 'playing') { const c = document.querySelector('.g-card'); if (c) c.remove(); } };
  Game.guide = function (q0) {
    const list = el('div.guide-l'), inp = el('input.input', { type: 'search', placeholder: 'Search name, ID, event ID or tool', 'aria-label': 'Search techniques', value: q0 || Game._q || '', autocomplete: 'off', spellcheck: 'false' }), n = Object.keys(B.Lessons).filter(t => D().seen[t]).length;
    const draw = () => { const q = Game._q = inp.value.trim().toLowerCase(); UI.clear(list); let any = false; for (const ta of TACTICS) { const ids = Object.keys(B.Lessons).filter(id => T(id).tactic === ta && (!q || (id + ' ' + T(id).name + ' ' + (B.Lessons[id].former || '') + ' ' + JSON.stringify(B.Lessons[id])).toLowerCase().includes(q))); if (!ids.length) continue; any = true; list.append(el('section', el('h3', ta), el('div.guide-g', ...ids.map(id => { const s = D().seen[id]; return el('button.gt' + (s ? s.d ? '.det' : '.met' : ''), { type: 'button', onclick: () => { snd('click'); Game._guideOpen = true; Game.openLesson(id); } }, el('span.mono', id), el('span', T(id).name)); })))); } if (!any) list.append(el('p.muted', 'Nothing found. Try an event ID such as 4698, or a word such as "registry".')); };
    inp.addEventListener('input', draw); draw(); sheet('Field guide', el('div', el('div.guide-h', inp, el('span.keyrow', el('i.k.det'), 'identified', el('i.k.met'), 'met, not identified', el('i.k'), `new (${Object.keys(B.Lessons).length - n})`)), list), 'wide'); Game._guideOpen = false;
  };
  Game.help = function () {
    const st = (i, h, t) => el('li', UI.icon(i, 26), el('div', el('h3', h), el('p', t)));
    sheet('How to play', el('div.help', el('ol', st('bell', 'Notice', 'Alerts arrive in Bastion XDR, the radar in the taskbar. Some are real, some are Tomas.'), st('search', 'Analyze', 'Open the evidence and run Analyze. It takes three seconds and tells you what it is and which technique it belongs to. At most three jobs run at once.'), st('kill', 'Remove', 'Kill the process, quarantine the file, and find what restarts it: Run keys, scheduled tasks, services, WMI.'), st('shield', 'Close the door', 'Block the address, purge the mail, reset stolen passwords, install the missing patch.')),
      el('div.cols', el('section', el('h3', 'You win'), el('p', 'when cl4ude has no process, no persistence and no way back in. Isolated machines and blocked addresses only buy time: what is on them has to go. Holding out until the end of the shift also counts, for less.')), el('section', el('h3', 'You lose'), el('p', 'when cl4ude reaches its objective, or when Continuity hits zero because you shut down the company to save it. Wrong kills, wrong blocks and isolated servers all cost Continuity.'))),
      el('h3', 'Controls'), el('ul.goals', el('li', 'Space or the pause button stops the clock. You can read and queue jobs while paused.'), el('li', 'Right-click or long-press opens menus everywhere.'), el('li', 'Every admin tool has "Connect to another computer". You work on all machines from your own.'), el('li', 'F1 opens the field guide, F2 asks for a hint (it costs points). In File Explorer, F2 renames, as it should.')),
      el('p.muted', 'Everything is a simulation inside this page: the machines, the people, the domains and the malware. Command lines are cut short with ‹…› on purpose, so nothing here works outside the game.')), 'wide');
  };
  Game.settings = function () {
    const s = set(), row = (l, sub, c) => el('label.setrow', el('span.grow', el('b', l), sub ? el('small', sub) : null), c), rng = (v, fn, l) => el('input', { type: 'range', min: 0, max: 100, value: String(Math.round(v * 100)), 'aria-label': l, oninput: e => fn(e.target.value / 100) }), sw = (k, fn) => UI.switch(s[k], v => { s[k] = v; B.Save.store(); if (fn) fn(v); });
    const live = B.Live && B.Live.available ? sw('live', v => { if (B.Live.enable) B.Live.enable(v); else B.Live.on = v; }) : null; let sure = false; const wipe = btn('Delete progress', () => { if (!sure) { sure = true; wipe.lastChild.textContent = 'Really delete? Click again'; return; } B.Save.wipe(); closeSheet(); if (Game.state === 'menu') Game.menu(); }, 'danger');
    const liveRow = live ? row('Live cl4ude', 'The real Claude chooses cl4ude\'s next move and writes its messages. Uses your Claude account.', live) : null; if (liveRow) { liveRow.hidden = true; Promise.resolve(B.Live.available()).then(v => { liveRow.hidden = !v; }, () => { }); }
    sheet('Settings', el('div.settings', row('Volume', null, rng(B.Audio.volume(), v => B.Audio.volume(v), 'Volume')), row('Music', null, rng(B.Audio.music(), v => B.Audio.music(v), 'Music volume')), row('Mute', null, UI.switch(B.Audio.mute(), v => B.Audio.mute(v))), row('Coach', 'Step-by-step help on the first two shifts', sw('coach')), row('Technique cards', 'A short explanation the first time you identify something', sw('cards')), row('Messages from cl4ude', null, sw('chat')), liveRow, row('Sign in every time', 'Start each shift at the lock screen', sw('login')), row('Unlock all shifts', null, sw('unlockAll', () => { if (Game.screen === 'campaign') Game.campaign(); if (Game.screen === 'ops') B.Red.ops(); })), el('div.setrow', el('span.grow', el('b', 'Progress'), el('small', B.Save.cloud === 'none' ? 'Saved in this browser' : 'Saved in this browser and in your private storage')), wipe)));
  };

  /* ------------------------------------------------ endless entry */
  Game.endless = function () {
    const rows = D().endless; screen('endless', topBar('Endless', Game.menu), el('div.endless-g', pane('them', 'cl4ude', el('div.them-row', Game.face('win', 44), el('p.say', 'No shift change, no reinforcements. One network, all machines, and I get better every time you throw me out. You may pick a present after each round.'))),
      el('div', el('p.lead', 'Each wave is a new attacker on the same network. What you break, isolate or lose stays that way. After every wave you choose one of three upgrades.'), el('button.gb.big.primary', { type: 'button', dataset: { focus: 1 }, onclick: () => { snd('click'); Game.startEndless(); } }, UI.icon('play', 20), el('span', 'Start wave 1'))),
      el('div.kv', el('h2', 'Your best runs'), rows.length ? el('ol.runs', ...rows.map(r => el('li', el('b', U.num(r.score)), el('span', `wave ${r.wave}`), el('small', r.date)))) : el('p.muted', 'No runs yet. The list is patient.'))));
  };

  /* ------------------------------------------------ playing */
  let raf = 0, lastT = 0, acc = 0, unsub = [];
  Game.start = function (lv, seed) { if (B.Red && B.Red.C) B.Red.unmount();
    Game.run = null; Game.waveT = 0; const w = B.Level.start(lv, seed || (Date.now() % 1e9) | 1, { bare: true }); begin(w, lv); B.Level.attach(w, lv);
  };
  function begin(w, lv) {
    teardown(); Game.world = w; Game.level = lv; Game.hints = 0; Game.state = 'playing'; Game.paused = false; Game.ready = false; hide(); document.body.classList.add('in-game'); B.Audio.scene('game'); B.Audio.threat(0);
    unsub.push(w.em.on('over', r => setTimeout(() => ended(r), 0))); Game.HUD.mount(w, lv); if (Game.Chat) Game.Chat.mount(w, lv); if (Game.Coach) Game.Coach.mount(w, lv); Game.setSpeed(1, true);
    /* The clock starts when the player reaches the desktop, not while the machine boots. */
    const go = () => { if (Game.world === w && !Game.ready) { Game.ready = true; document.body.classList.add('at-desk'); Game.em.emit('ready', w); } }; let p = null; if (B.Shell) { const login = !Game._retry && (!D().onboarded || D().settings.login); p = B.Shell.boot(w, { skipBoot: D().onboarded, skipLogin: !login, onReady: go }); if (login) skipper(w, go); } Game._retry = false; D().onboarded = true; B.Save.store(); Game._go = go;
    if (p && typeof p.then === 'function') p.then(go, go); else if (!B.Shell) go(); lastT = 0; acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  /** One tap past boot and sign-in, for people in a hurry. */
  function skipper(w, go) {
    const b = el('button#skip-login', { type: 'button', onclick: () => { if (Game.world !== w || Game.ready) return; B.Shell.teardown(); B.Shell.boot(w, { skipBoot: true, skipLogin: true, onReady: go }); } }, 'Skip sign-in'); document.body.append(b); const off = Game.em.on('ready', () => b.remove()); unsub.push(() => { b.remove(); if (off) off(); });
  }
  /** Desktop visible? Covers shells that do not report it. */
  const atDesktop = () => { const S = B.Shell; if (!S) return true; if (S.atDesktop !== undefined) return !!(typeof S.atDesktop === 'function' ? S.atDesktop() : S.atDesktop); if (S.state !== undefined) return S.state === 'desktop'; if (S.locked !== undefined) return !(typeof S.locked === 'function' ? S.locked() : S.locked); return true; };
  function loop(n) {
    raf = requestAnimationFrame(loop); const w = Game.world; if (!w) return; const dt = Math.min(0.25, lastT ? (n - lastT) / 1000 : 0); lastT = n; if (!Game.ready) { if (atDesktop()) Game._go(); return; } if (w.over) return;
    if (!Game.paused) { acc += dt * Game.speed; let k = 0; while (acc >= 0.1 && k++ < 10 && !w.over) { acc -= 0.1; w.step(0.1); } if (k >= 10) acc = 0; }
  }
  Game.pause = v => { v = v === undefined ? !Game.paused : v; if (Game.state !== 'playing') return; Game.paused = v; if (Game.world && !Game.autoPaused) Game.world.em.emit('paused', v); if (!v) sheetPaused = false; Game.em.emit('speed'); };
  Game.setSpeed = (s, quiet) => { Game.speed = s; Game.paused = false; if (!quiet) snd('tick'); Game.em.emit('speed'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && Game.state === 'playing' && !Game.paused) { Game.pause(true); Game.autoPaused = true; Game.em.emit('speed'); } });

  function teardown() { cancelAnimationFrame(raf); for (const f of unsub) f(); unsub = []; if (Game.HUD) Game.HUD.unmount(); if (Game.Chat) Game.Chat.unmount(); if (Game.Coach) Game.Coach.unmount(); if (Game.world && B.Shell && B.Shell.teardown) B.Shell.teardown(); Game.world = null; closeSheet(true); sheetPaused = false; document.body.classList.remove('in-game', 'at-desk'); document.documentElement.style.setProperty('--hud-h', '0px'); }
  Game.drop = () => { if (Game.world) teardown(); };
  Game.quit = () => { teardown(); Game.menu(); };
  Game.askQuit = () => sheet('Leave this shift?', el('div', el('p', 'The shift is abandoned and does not count. cl4ude will say it was expecting that.'), el('div.brief-go', btn('Leave', Game.quit, 'danger'), btn('Restart shift', () => { const l = Game.level, r = Game.run; Game._retry = true; teardown(); r ? Game.startEndless() : Game.start(l); }), btn('Stay', () => closeSheet(), 'primary'))));

  /** World finished: consequence on the desktop first, then the ending screen. */
  function ended(r) {
    const w = Game.world; if (!w || w !== Game.world) return; Game.paused = false; B.Audio.threat(r.win ? 0 : 1); snd(r.win ? 'win' : 'lose'); closeSheet(true); if (Game.HUD) Game.HUD.freeze(); if (Game.Coach) Game.Coach.unmount();
    if (Game.run) { if (r.win) return waveWon(r); }
    Game.state = 'over'; const res = Game.score(w), lv = Game.level; const goals = r.win ? lv.goals.filter(g => { try { return g.test(w); } catch (e) { return false; } }).map(g => g.id) : []; let record = false, place = 0;
    B.Save.encounter(res.used, res.detected); if (Game.run) { res.score += Game.run.score; place = B.Save.endless({ id: Game.run.id, wave: Game.run.wave, score: res.score, date: new Date().toISOString().slice(0, 10) }); } else record = B.Save.finishLevel(lv, res, !!r.win, goals);
    const info = Game.last = { w, lv, r, res, goals, record, place, run: Game.run, hints: Game.hints }; const wait = calm() ? 300 : r.win ? 1100 : r.kind === 'ransomware' ? 3000 : r.kind === 'wipe' ? 2200 : 1500; document.body.classList.add('ending', r.win ? 'end-win' : 'end-' + r.kind);
    if (!r.win && Game.Endings) Game.Endings.desktop(info); setTimeout(() => { document.body.classList.remove('ending', 'end-win', 'end-' + r.kind); if (Game.last !== info || Game.state !== 'over') return; if (Game.Chat) Game.Chat.unmount(); if (Game.HUD) Game.HUD.unmount(); if (B.Shell && B.Shell.teardown) B.Shell.teardown(); Game.world = null; cancelAnimationFrame(raf); document.body.classList.remove('in-game', 'at-desk'); Game.Endings.show(info); }, wait);
  }
  /** Core score minus the price of hints. */
  Game.score = function (w) { const res = w.result(); if (Game.hints) { const c = Math.min(res.score, Game.hints); res.parts.push(['Hints', -Game.hints]); res.score -= c; } if (Game.run && Game.run.bonus) { /* kept in run.score */ } return res; };

  /* ---- endless: one world, many attackers ---- */
  const UP = [
    { id: 'slot', t: 'Second screen', d: 'One more analyst job at the same time.', max: 3, fn: w => { w.jobsMax++; } }, { id: 'fast', t: 'Muscle memory', d: 'All jobs finish 20% faster.', max: 3, fn: (w, r) => { r.fast *= 0.8; } }, { id: 'patch', t: 'Patch Sunday, finally', d: 'Installs every missing update now.', max: 9, fn: w => { for (const h of w.hostList) for (const m of h.missing.splice(0)) h.installed.push(Object.assign({}, m, { t: w.now() })); } },
    { id: 'biz', t: 'Apology cake', d: '+15 Continuity. Lucia baked.', max: 9, fn: w => { w.biz = Math.min(100, w.biz + 15); w.em.emit('biz', { n: -15, why: 'Cake', biz: w.biz }); } }, { id: 'mfa', t: 'MFA for everybody', d: 'Enforced for all people, including Gwen.', max: 1, fn: w => { for (const u of w.domain.users.values()) if (!u.service) u.mfa = u.strong = true; } }, { id: 'pot', t: 'Decoy server', d: 'Deploys a honeypot now, without using a job.', max: 2, fn: w => { const j = w.act('honeypot', {}); if (j.job) j.job.left = 0.05; } },
    { id: 'sense', t: 'Better detections', d: 'The sensors miss less: alerts are more likely.', max: 3, fn: (w, r) => { r.noise += 0.15; } }, { id: 'creds', t: 'Password day', d: 'All passwords are changed. Stolen ones expire.', max: 9, fn: w => { for (const u of w.domain.users.values()) { u.ver++; u.stolen = null; } w.domain.krbtgtVer += 2; } }, { id: 'time', t: 'Night shift bonus', d: 'cl4ude works 8% slower from now on.', max: 3, fn: (w, r) => { r.slow *= 0.92; } }
  ];
  Game.startEndless = function () {
    Game.waveT = 0; const seed = (Date.now() % 1e9) | 1, lv = B.endless(1, seed); const w = B.Level.start(lv, seed, { bare: true }); Game.run = { id: seed.toString(36), seed, wave: 1, score: 0, fast: 1, noise: 0, slow: 1, ups: {} }; const run = Game.run; begin(w, lv); Game.run = run;
    const job = w.job; w.job = function (n, l, dur, ...a) { return job.call(w, n, l, dur * run.fast, ...a); }; B.Level.attach(w, tune(lv, run)); w.shift = lv.shift;
  };
  const tune = (lv, run) => Object.assign({}, lv, { attacker: Object.assign({}, lv.attacker, { noise: Math.min(1.4, lv.attacker.noise + run.noise), speed: lv.attacker.speed * run.slow }) });
  function waveWon(r) {
    const w = Game.world, run = Game.run, held = r.kind === 'held'; Game.state = 'wave'; const gain = (held ? 300 : 700) + run.wave * 150 + Math.round(Math.max(0, w.shift - w.t) * 2) + Math.round(w.biz * 3); run.score += gain; const res = w.result(); B.Save.encounter(res.used, res.detected);
    /* An attacker who merely ran out of time is cleaned up by the night team, which rebuilds what was touched. */
    let rebuilt = []; const bad = new Set([...w.arts.values()].filter(a => a.gone === null).map(a => a.host)); for (const a of w.arts.values()) if (a.gone === null) { a.gone = w.t; a.by = 'night'; } for (const id of bad) { const h = w.hosts[id]; if (!h || h.id === 'SOC-01') continue; const keep = [h.missing, h.installed]; h.reset(); B.Seed.build(h, { fresh: true }); h.missing = keep[0]; h.installed = keep[1]; h.encrypted = 0; h.wallpaper = null; rebuilt.push(h.name); } for (const m of w.mail) if (m._mal) m.quarantined = true;
    const pool = UP.filter(u => (run.ups[u.id] || 0) < u.max), rng = U.rng(run.seed + run.wave * 31), pick = rng.shuffle(pool).slice(0, 3);
    const take = u => { snd('detect'); run.ups[u.id] = (run.ups[u.id] || 0) + 1; w.over = null; for (const k of [...w.outage.keys()]) { w.edge.domains.delete(k); w.edge.ips.delete(k); w.outage.delete(k); } for (const h of w.hostList) { h.isolated = false; if (!h.online) { h.online = true; h.offlineUntil = 0; } } u.fn(w, run); nextWave(); };
    setTimeout(() => { if (Game.world !== w) return; sheetEl && closeSheet(true); const o = el('div.g-over.solid', el('div.g-sheet.wide', el('header', el('h2', held ? `Wave ${run.wave} held` : `Wave ${run.wave} evicted`), el('div.grow'), el('b', '+' + U.num(gain))), el('div.g-sheet-b.scroll', el('div.them-row', Game.face(held ? 'calm' : 'lose', 44), el('p.say', held ? 'I was not finished. Your night team was, unfortunately.' : rng.pick(['Fine. I was leaving anyway.', 'Noted. I will bring a different door next time.', 'That was my favourite implant.', 'You are getting quicker. I dislike data like this.']))), rebuilt.length ? el('p.muted', `The night team rebuilt ${rebuilt.join(', ')}.`) : null, el('h3', 'Choose one'), el('div.ups', ...pick.map((u, i) => el('button.up', { type: 'button', dataset: i ? {} : { focus: 1 }, onclick: () => { o.remove(); take(u); } }, el('strong', u.t), el('span', u.d), run.ups[u.id] ? el('small', `already taken ${run.ups[u.id]}×`) : null))), el('p.muted', `Total ${U.num(run.score)} · Continuity ${Math.round(w.biz)}`)))); document.body.append(o); Game._wave = o; }, 900);
  }
  function nextWave() {
    const w = Game.world, run = Game.run; run.wave++; const lv = tune(B.endless(run.wave, run.seed), run); Game.level = lv; w.c2 = []; for (const id in lv.missing) { const h = w.hosts[id]; if (h) for (const m of lv.missing[id]) if (!h.missing.some(x => x.vector === m.vector)) h.missing.push(m); }
    w.over = null; w.shift = w.t + lv.shift; Game.waveT = w.t; B.Level.attach(w, lv); Game.state = 'playing'; Game.HUD.unfreeze(); Game.em.emit('wave', run.wave); Game.setSpeed(Game.speed || 1, true); B.Audio.threat(0);
  }

  /* ------------------------------------------------ keys */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheetEl) { e.preventDefault(); closeSheet(); return; } const f = e.target, typing = f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)); if (e.key === 'Enter' && !sheetEl && Game.state === 'menu' && (f === document.body || f === root())) { const b = root().querySelector('[data-focus]'); if (b) b.click(); return; } if (e.key === 'F1') { e.preventDefault(); Game.guide(); return; } if (Game.state !== 'playing') return;
    if (e.key === 'F2') { if (e.defaultPrevented || typing || B.WM && B.WM.active && /^(explorer|regedit)$/.test(B.WM.active.app.id)) return; e.preventDefault(); if (Game.Coach) Game.Coach.hint(); return; } if (e.key === 'Pause') { Game.pause(); return; } if (typing || sheetEl || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === ' ' && f.tagName !== 'BUTTON' && !(f.closest && f.closest('.term,[data-app=terminal]'))) { e.preventDefault(); Game.pause(); }
  });

  /* ------------------------------------------------ start */
  Game.boot = function () {
    if (!root()) document.body.append(el('div#game')); B.Audio.load(); const hot = G.claude && G.claude.hot, resume = hot && hot.data && hot.data.screen; try { if (hot && hot.snapshot) hot.snapshot(() => ({ screen: Game.state === 'menu' ? Game.screen : 'title' })); } catch (e) { /* optional */ }
    resume === 'campaign' ? Game.campaign() : Game.menu(); B.Save.onmerge = () => { if (Game.state === 'menu' && (Game.screen === 'title' || Game.screen === 'campaign') && !sheetEl) Game.screen === 'title' ? Game.menu() : Game.campaign(); }; B.Save.connect();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', Game.boot); else setTimeout(Game.boot, 0);
})(window);
