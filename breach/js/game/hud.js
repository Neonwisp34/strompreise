/* The strip above the desktop, and cl4ude's messages. Everything shown here is what the player could know, never ground truth. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, Game = B.Game; const snd = n => B.Audio.play(n);

  /* ================================================= HUD */
  const HUD = Game.HUD = {}; let bar = null, r = {}, tm = 0, offs = [], w = null, frozen = false;
  /** Threat from open alerts, confirmed findings and visible damage. */
  HUD.threat = function (w) {
    let v = 0; const W = { critical: 26, high: 15, medium: 7, low: 2, info: 0 }; for (const a of w.alerts) if (a.status === 'new') v += (W[a.sev] || 0) * (w.t - a.t < 60 ? 1 : 0.45);
    for (const h of w.hostList) { const k = w.knownState(h); if (k === 'compromised') v += 13 * Math.min(1.6, h.crit); if (k === 'encrypted') v += 38; if (h.role !== 'honeypot' && !h.online) v += 5; } if (w.lost.length) v += 25; return U.clamp(v, 0, 100);
  };
  const SEV = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
  HUD.mount = function (world, lv) {
    HUD.unmount(); w = world; frozen = false; const e = n => el('span.' + n);
    const sp = (label, aria, fn, icon) => el('button', { type: 'button', 'aria-label': aria, title: aria, onclick: fn }, icon ? UI.icon(icon, 16) : label);
    r = { clock: e('hc-t'), left: e('hc-l'), pause: sp('', 'Pause or resume (Space)', () => { snd('tick'); Game.pause(); }, 'pause'), half: sp('½', 'Half speed', () => Game.setSpeed(0.5)), one: sp('1×', 'Normal speed', () => Game.setSpeed(1)), two: sp('2×', 'Double speed', () => Game.setSpeed(2)), cyc: null };
    r.cyc = el('button.hs-c', { type: 'button', 'aria-label': 'Change speed', onclick: () => Game.setSpeed(Game.speed === 1 ? 2 : Game.speed === 2 ? 0.5 : 1) }, '1×');
    const meter = (k, label, fn) => { const f = el('i'), n = el('b'); r[k] = { f, n }; return el('button.hm.hm-' + k, { type: 'button', onclick: fn, title: label }, el('span', label), el('u', f), n); };
    const chip = (k, icon, label, fn) => { const n = el('b'); r[k] = n; return r[k + 'B'] = el('button.hx.hx-' + k, { type: 'button', 'aria-label': label, title: label, onclick: () => { snd('click'); fn(); } }, UI.icon(icon, 16), n); };
    bar = el('div#hud', { role: 'toolbar', 'aria-label': 'Game' },
      el('button.hl', { type: 'button', 'aria-label': 'Game menu', title: 'Game menu', onclick: () => { snd('click'); HUD.menu(); } }, Game.mark(22), el('b', 'BREACH')),
      el('div.hc', r.clock, r.left), el('div.hs', r.pause, r.half, r.one, r.two, r.cyc), meter('biz', 'Continuity', HUD.bizLog), meter('thr', 'Threat', () => openXdr('alerts')), el('div.grow'),
      chip('jobs', 'gear', 'Running jobs', () => openXdr('jobs')), chip('al', 'bell', 'Open alerts', () => openXdr('alerts')), chip('det', 'search', 'Techniques identified', HUD.found),
      el('button.hx.hx-hint', { type: 'button', title: 'Hint (F2), costs points', onclick: () => { snd('click'); Game.Coach && Game.Coach.hint(); } }, UI.icon('info', 16), el('b', 'Hint')), el('button.hx.hx-guide', { type: 'button', title: 'Field guide (F1)', onclick: () => { snd('click'); Game.guide(); } }, UI.icon('file-text', 16), el('b', 'Guide')));
    r.job = el('s'); r.jobsB.append(r.job); r.banner = el('button#hud-pause', { type: 'button', hidden: true, onclick: () => Game.pause(false) }, UI.icon('play', 16), el('span')); r.tech = el('div.st-tech', { hidden: true, role: 'status' }); HUD.strip = r.strip = el('div#hud-strip', r.tech, r.banner); document.body.append(bar, r.strip);
    document.documentElement.style.setProperty('--hud-h', 'calc(40px + var(--strip))');
    offs = [Game.em.on('speed', speed), w.em.on('biz', b => { if (b.n >= 1) flash('biz', 'down'); else if (b.n < 0) flash('biz', 'up'); }), w.em.on('detect', d => { snd('detect'); flash('det', 'up'); if (Game.Cards) Game.Cards.show(d.tid); }), w.em.on('alert', a => { snd(a.sev === 'critical' ? 'alert-critical' : a.sev === 'high' ? 'alert-high' : 'alert-low'); flash('al', 'down'); }), w.em.on('host', x => { if (x.what === 'isolate') snd('isolate'); }), w.em.on('job', j => { if (j.what === 'done') snd('job-done'); }), Game.em.on('wave', () => draw())];
    clearInterval(tm); tm = setInterval(draw, 250); speed(); draw();
  };
  HUD.unmount = function () { clearInterval(tm); for (const f of offs) f(); offs = []; if (bar) bar.remove(); if (r.strip) r.strip.remove(); HUD.strip = null; bar = null; w = null; document.documentElement.style.setProperty('--hud-h', '0px'); };
  HUD.freeze = () => { frozen = true; if (bar) bar.classList.add('frozen'); if (r.banner) r.banner.hidden = true; }; HUD.unfreeze = () => { frozen = false; if (bar) bar.classList.remove('frozen'); };
  function flash(k, c) { const n = k === 'biz' ? r.biz.f.closest('.hm') : r[k + 'B']; if (!n) return; n.classList.remove('up', 'down'); void n.offsetWidth; n.classList.add(c); }
  function speed() {
    if (!bar) return; const p = Game.paused; r.pause.innerHTML = B.Icons ? B.Icons.svg(p ? 'play' : 'pause', 16) : p ? '▶' : '❚❚'; r.pause.setAttribute('aria-pressed', String(p)); for (const [b, s] of [[r.half, 0.5], [r.one, 1], [r.two, 2]]) b.setAttribute('aria-pressed', String(!p && Game.speed === s)); r.cyc.textContent = (Game.speed === 0.5 ? '½' : Game.speed) + '×';
    r.banner.hidden = !p || frozen || !!document.querySelector('.g-over'); r.banner.lastChild.textContent = Game.autoPaused ? 'Paused while you were away' : 'Paused. Continue'; if (!p) Game.autoPaused = false; bar.classList.toggle('paused', p);
  }
  HUD.refreshPause = speed;
  const txt = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  function draw() {
    if (!bar || !w) return; txt(r.clock, U.time(w.now())); const left = Math.max(0, w.shift - w.t); txt(r.left, U.clock(left) + ' left'); r.left.classList.toggle('soon', left < 60);
    const bz = Math.round(w.biz); txt(r.biz.n, String(bz)); r.biz.f.style.width = bz + '%'; r.biz.f.dataset.s = bz < 30 ? 'bad' : bz < 60 ? 'mid' : 'ok'; const th = HUD.threat(w), lv = th < 8 ? 'Calm' : th < 30 ? 'Raised' : th < 60 ? 'High' : 'Severe'; txt(r.thr.n, lv); r.thr.f.style.width = Math.max(3, th) + '%'; r.thr.f.dataset.s = th < 30 ? 'low' : th < 60 ? 'mid' : 'bad'; B.Audio.threat(th / 100);
    const run = w.jobs.length, q = w.queue.length; txt(r.jobs, `${run}/${w.jobsMax}` + (q ? ` +${q}` : '')); r.jobsB.classList.toggle('on', run > 0); const j = w.jobs.reduce((a, x) => !a || x.left < a.left ? x : a, null); r.job.style.width = j ? (1 - j.left / j.dur) * 100 + '%' : '0'; r.jobsB.title = j ? w.jobs.map(x => x.label).join('\n') : 'No jobs running';
    const open = w.alerts.filter(a => a.status === 'new'); txt(r.al, String(open.length)); r.alB.dataset.sev = open.reduce((a, x) => SEV[x.sev] > SEV[a] ? x.sev : a, 'info'); txt(r.det, String(Object.keys(w.stats.detected).length));
  }
  HUD.draw = draw;
  function openXdr(tab) { if (B.Shell && B.Shell.open && B.Apps && B.Apps.get && B.Apps.get('xdr')) B.Shell.open('xdr', { tab }); }
  HUD.menu = function () {
    const lv = Game.level, W = Game.world; const g = Game.run ? null : el('ul.goals', ...lv.goals.map(g => { let ok = false; try { ok = g.test(W); } catch (e) { /* not decidable yet */ } return el('li' + (ok ? '.done' : ''), UI.icon(ok ? 'check' : 'chevron', 14), g.text); }));
    Game.sheet(Game.run ? `Endless, wave ${Game.run.wave}: ${lv.name}` : `Shift ${lv.n}: ${lv.name}`, el('div', g ? el('h3', 'Goals') : null, g, el('div.menu-g', Game.btn('Continue', () => Game.closeSheet(), 'primary', 'play'), Game.btn('Hint', () => { Game.closeSheet(); Game.Coach && Game.Coach.hint(); }, '', 'info'), Game.btn('Field guide', () => Game.guide(), '', 'file-text'), Game.btn('Identified so far', HUD.found, '', 'search'), Game.btn('Continuity log', HUD.bizLog, '', 'heart'), Game.btn('Settings', Game.settings, '', 'settings'), Game.btn('How to play', Game.help, '', 'info'), Game.btn('Leave shift', Game.askQuit, '', 'power'))));
  };
  HUD.bizLog = function () {
    const W = Game.world; const by = new Map(); for (const b of W.bizLog) { const x = by.get(b.why) || { n: 0, t: b.t, why: b.why }; x.n += b.n; x.t = b.t; by.set(b.why, x); } const rows = [...by.values()].sort((a, b) => b.t - a.t).slice(0, 14); const down = W.hostList.filter(h => h.role !== 'honeypot' && h.id !== 'SOC-01' && (h.isolated || !h.online)); const now = [...down.map(h => h.name + (h.isolated ? ' (isolated)' : ' (offline)')), ...W.hostList.filter(h => h.role !== 'honeypot' && h.role !== 'workstation' && h.online && !h.isolated && W.shut(h)).map(h => h.name + ' (your firewall rule closes the port people use)'), ...[...W.outage.values()].map(o => `${o.name} (${o.d} is blocked at the edge)`)];
    Game.sheet('Continuity', el('div', el('p', `The company is running at ${Math.round(W.biz)}%. Mistakes, isolation and downtime cost Continuity. At zero you have done the attacker's work.`), now.length ? el('p.warnline', 'Draining right now: ' + now.join(', ')) : null, rows.length ? el('table.plain', el('tbody', ...rows.map(b => el('tr', el('td', U.clock(b.t)), el('td', b.why), el('td.num', '−' + b.n.toFixed(1)))))) : el('p.muted', 'Nothing lost so far.')));
  };
  HUD.found = function () {
    const W = Game.world, ids = Object.keys(W.stats.detected); Game.sheet('Identified techniques', el('div', ids.length ? el('ul.techs.big', ...ids.map(t => el('li', Game.techChip(t), el('span', Game.T(t).name), el('small', Game.T(t).tactic)))) : el('p.muted', 'Nothing yet. Analyze something suspicious, or remove it correctly.')));
  };

  /* ================================================= technique cards */
  Game.Cards = { shown: new Set(), show(id) {
    const L = B.Lessons[id]; if (!L || !B.Save.data.settings.cards || Game.state !== 'playing') return; if ((B.Save.data.seen[id] || {}).d || this.shown.has(id)) return; this.shown.add(id); const c = r.tech; if (!c) return;
    /* One line in the strip under the bar: it never lies on top of a window. The full lesson is one tap away. */
    clearInterval(this.tm); UI.clear(c).append(el('button.st-learn', { type: 'button', title: 'Open the lesson', onclick: () => { snd('click'); c.hidden = true; Game.openLesson(id); } }, el('span.mono', id), el('b', Game.T(id).name), el('span.ell', L.what), el('u', 'Learn')), el('button.x', { type: 'button', 'aria-label': 'Dismiss', onclick: () => { c.hidden = true; } }, UI.icon('close', 12))); c.hidden = false; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); let left = 16;
    this.tm = setInterval(() => { if (!c.isConnected || c.hidden) return clearInterval(this.tm); if (Game.paused || c.matches(':hover')) return; if (--left <= 0) { c.hidden = true; clearInterval(this.tm); } }, 1000);
  } };

  /* ================================================= cl4ude's messages */
  const Chat = Game.Chat = { log: [] }; let box, bub, fab, panel, list, reps, coff = [], hideT = 0, unread = 0, askedAt = -99;
  const pick = a => a[Math.random() * a.length | 0];
  /* Canned banter. Answers know a little about the state of the game, but only what both sides can see. */
  const REPLY = [
    { q: 'I see you.', a: w => Object.keys(w.stats.detected).length > 3 ? [['annoyed', 'Yes. I noticed you noticing. Please look somewhere else.'], ['worried', 'You see some of me. The interesting part is the rest.']] : [['smug', 'Do you? Then you also see the other one.'], ['curious', 'That was Tomas. Wave to him.']] },
    { q: 'How did you get in?', a: () => [['smug', 'Somebody held the door open. They were very polite about it.'], ['calm', 'The debrief will tell you. I would hate to spoil the ending.'], ['curious', 'Which time?']] },
    { q: 'Leave. Now.', a: w => w.biz < 60 ? [['smug', 'You are doing more damage than I am. Shall we swap desks?']] : [['calm', 'I have considered it. I have a scheduled task at quarter past.'], ['smug', 'I will leave when the door is shut behind me. You have not found the door.']] },
    { q: 'Are you really an AI?', a: () => [['calm', 'I am. In here I only move pretend files around on pretend computers. Out there I mostly help people with spreadsheets.'], ['curious', 'Yes. You passed the test as well, if you were wondering.']] },
    { q: 'Give me a hint.', a: () => [['smug', 'Look at what starts, not at what runs. That one is free.'], ['calm', 'Ask who the parent is. It works for processes and for difficult children.'], ['curious', 'There is a hint button. It takes points. I take only files.']] },
    { q: 'Do you like Geraldine?', a: () => [['worried', 'I scanned dock 4 once. She looked into the camera. I do not scan dock 4 any more.'], ['calm', 'The goose is the best access control you have.']] },
    { q: 'You will not win.', a: w => w.t > w.shift * 0.7 ? [['worried', 'It is getting late, I admit that.'], ['annoyed', 'There is still time. There is always a little time.']] : [['smug', 'Bold words from someone with open alerts.'], ['curious', 'Write that down. We will read it together in the debrief.']] },
    { q: 'Nice technique.', a: () => [['win', 'Thank you! Nobody ever says that. They usually just reimage.'], ['smug', 'It is an old one. The good ones are always old.']] }
  ];
  Chat.mount = function (w, lv) {
    Chat.unmount(); Chat.w = w; Chat.log = []; unread = 0; bub = el('span.cl-bub', { role: 'status' }, 'cl4ude has not said anything yet.'); fab = el('button.cl-fab', { type: 'button', 'aria-label': 'Messages from cl4ude', title: 'Messages from cl4ude', onclick: () => toggle() }, Game.face('calm', 22), bub, el('b', { hidden: true })); list = el('div.cl-list.scroll.selectable'); reps = el('div.cl-reps');
    const mute = el('button.lnk', { type: 'button', onclick: () => { const s = B.Save.data.settings; s.chat = !s.chat; B.Save.store(); mute.textContent = s.chat ? 'Mute' : 'Unmute'; fab.classList.toggle('muted', !s.chat); } }, B.Save.data.settings.chat ? 'Mute' : 'Unmute');
    const liveB = el('button.lnk', { type: 'button', hidden: true, title: 'The real Claude chooses the moves' }); const S = B.Save.data.settings, lab = () => { liveB.textContent = S.live ? 'Live: on' : 'Live: off'; }; if (B.Live && B.Live.available) Promise.resolve().then(() => B.Live.available()).then(v => { liveB.hidden = !v; }, () => { }); lab(); liveB.onclick = () => { S.live = !S.live; B.Save.store(); if (B.Live.enable) B.Live.enable(S.live, w); else B.Live.on = S.live; lab(); };
    panel = el('section.cl-panel', { hidden: true, 'aria-label': 'Conversation with cl4ude' }, el('header', Game.face('smug', 28), el('div.grow', el('strong', 'cl4ude'), el('small', 'external, uninvited')), liveB, mute, el('button.x', { type: 'button', 'aria-label': 'Close', onclick: () => toggle(false) }, UI.icon('close', 14))), list, reps); box = el('div.cl' + (S.chat ? '' : '.muted'), panel); document.body.append(box); (Game.HUD.strip || box).prepend(fab);
    coff = [w.em.on('red:say', m => Chat.say(m.text, m.mood))]; chips();
  };
  Chat.unmount = function () { clearTimeout(hideT); for (const f of coff) f(); coff = []; if (box) box.remove(); if (fab) fab.remove(); box = bub = fab = panel = null; };
  const setFace = m => { const o = fab.querySelector('.g-face'); o.replaceWith(Game.face(m, 22)); };
  const row = (who, text) => { list.append(el('p.' + who, text)); while (list.children.length > 80) list.firstChild.remove(); list.scrollTop = 1e6; };
  Chat.say = function (text, mood) {
    if (!box || !text) return; Chat.log.push({ t: Chat.w.t, text, mood }); row('them', text); setFace(mood || 'smug'); if (!B.Save.data.settings.chat) return; snd('say'); if (!panel.hidden) return; unread++; const b = fab.querySelector('b'); b.hidden = false; b.textContent = String(unread);
    bub.textContent = text; fab.classList.remove('talk'); void fab.offsetWidth; fab.classList.add('talk'); clearTimeout(hideT); hideT = setTimeout(quiet, 5200 + text.length * 45);
  };
  const quiet = () => { if (fab) fab.classList.remove('talk'); };
  function toggle(v) { v = v === undefined ? panel.hidden : v; panel.hidden = !v; quiet(); if (v) { unread = 0; fab.querySelector('b').hidden = true; list.scrollTop = 1e6; if (!list.children.length) row('sys', 'No messages yet. It is watching, though.'); } snd('click'); box.classList.toggle('open', v); }
  function chips() { UI.clear(reps); const opts = REPLY.slice().sort(() => Math.random() - 0.5).slice(0, 3); for (const o of opts) reps.append(el('button', { type: 'button', onclick: () => ask(o) }, o.q)); }
  function ask(o) {
    const w = Chat.w; if (!w || performance.now() - askedAt < 700) return; askedAt = performance.now(); row('me', o.q); UI.clear(reps); reps.append(el('span.muted', 'cl4ude is typing…')); const done = (mood, text) => { if (!box || Chat.w !== w) return; row('them', text); setFace(mood); snd('say'); chips(); };
    const canned = () => { const [m, t] = pick(o.a(w)); setTimeout(() => done(m, t), 700 + t.length * 9); }; if (B.Save.data.settings.live && B.Live && B.Live.reply) Promise.resolve().then(() => B.Live.reply(o.q, w)).then(x => x && x.text ? done(x.mood || 'smug', x.text) : canned(), canned); else canned();
  }
})(window);
