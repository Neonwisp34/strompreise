/* "Watch how" demos: short, skippable, captioned walkthroughs that play like a little video.
   A ghost cursor moves over a simplified, recognisable stage while plain-English subtitles explain
   what is happening. No live world is touched, so it never breaks. Defender demos show the console;
   attacker demos show the terminal. Scripts are data; the player (Demo.play) renders them. */
(function (G) {
  'use strict';
  const B = G.BREACH, UI = B.UI, el = UI.el, Game = B.Game; const Demo = Game.Demo = {};
  const D = () => B.Save.data;

  /* ---------------------------------------------------------------- stage kit (schematic, recognisable) */
  const chip = (cls, ...k) => el('div.dm-chip.' + cls, ...k);
  const tbtn = (t, label, hot) => el('button.dm-b' + (hot ? '.hot' : ''), { type: 'button', dataset: { t } }, label);

  /* a row of machines, one optionally compromised / isolated */
  function net(stage, { hot, iso, label } = {}) {
    UI.clear(stage); const hosts = ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'FS-01', 'DC-01'];
    const wrap = el('div.dm-net'); hosts.forEach(h => { const red = h === hot, i = h === iso; wrap.append(el('div.dm-host' + (red ? '.hot' : '') + (i ? '.iso' : ''), { dataset: { t: 'host-' + h } }, el('div.dm-pc'), el('span', h), red ? el('em', 'compromised') : i ? el('em', 'isolated') : null)); });
    stage.append(el('div.dm-scene', wrap, label ? el('p.dm-note', ...Game.caption(label)) : null));
  }

  /* the XDR console: an alert on the left, response buttons on the right once analyzed */
  function xdr(stage, { title, sev = 'high', host = 'WS-FIN-07', analyzed, actions } = {}) {
    UI.clear(stage);
    const alert = el('div.dm-alert', el('div.dm-al-h', el('span.dm-sev.' + sev, sev), el('b', title || 'Suspicious activity'), el('span.dm-host', host)),
      analyzed ? el('p.dm-al-x', 'Analysis: a program on ' + host + ' is phoning out to an unknown server and restarts itself at logon.') : el('p.dm-al-m', 'New alert \u2014 cause unknown. Analyze it to find out.'),
      analyzed ? null : el('div.dm-al-f', tbtn('analyze', 'Analyze', true)));
    const panel = el('div.dm-resp', el('h4', 'Response'), analyzed ? el('div.dm-acts', ...(actions || [['remove', 'Delete restart task'], ['kill', 'End process'], ['block', 'Block server'], ['iso', 'Isolate host']]).map(a => tbtn(a[0], a[1], a[0] === 'remove'))) : el('p.dm-dim', 'Analyze an alert to see what you can do.'));
    stage.append(el('div.dm-console', el('div.dm-col.dm-alerts', el('div.dm-ck', 'Bastion XDR \u00b7 Alerts'), alert), el('div.dm-col', panel)));
  }

  /* the golden rule: remove the hook (1) before killing the process (2) */
  function order(stage, { hookLabel = 'Scheduled task: re-launch', procLabel = 'beacon.exe', step = 0 } = {}) {
    UI.clear(stage);
    stage.append(el('div.dm-scene', el('div.dm-order',
      el('div.dm-step' + (step >= 1 ? '.done' : '.now'), { dataset: { t: 'remove' } }, el('span.dm-num', '1'), el('div', el('b', 'Remove what restarts them'), el('small', ...Game.caption('{persistence}: ' + hookLabel)))),
      el('div.dm-arrow', '\u2193'),
      el('div.dm-step' + (step >= 2 ? '.done' : step === 1 ? '.now' : ''), { dataset: { t: 'kill' } }, el('span.dm-num', '2'), el('div', el('b', 'Then stop the program'), el('small', ...Game.caption('{process}: ' + procLabel))))),
      el('p.dm-note', step >= 2 ? 'Gone for good. Nothing left to restart it.' : 'Do it the other way round and it just comes back.')));
  }

  /* a continuity meter */
  function meter(stage, { v = 100, label } = {}) {
    UI.clear(stage); stage.append(el('div.dm-scene', el('div.dm-meter', el('div.dm-mlabel', ...Game.caption('{Continuity|continuity}')), el('div.dm-bar', el('i', { style: { width: v + '%' }, className: v < 35 ? 'low' : v < 70 ? 'mid' : '' })), el('span.dm-mv', v + '%')), label ? el('p.dm-note', ...Game.caption(label)) : null));
  }

  /* a mock terminal; history lines + a live input line with a type target */
  function term(stage, { lines = [], input = true, who = 'cl4ude@WS-FIN-07' } = {}) {
    UI.clear(stage); const body = el('div.dm-term-b');
    for (const l of lines) body.append(el('div.dm-tl' + (l.k ? '.' + l.k : ''), l.k === 'cmd' ? [el('span.dm-pr', who + ' $'), ' ' + l.t] : l.t));
    if (input) body.append(el('div.dm-tl.cmd', el('span.dm-pr', who + ' $'), ' ', el('span.dm-ty'), el('span.dm-caret')));
    stage.append(el('div.dm-term', el('div.dm-term-h', el('i'), el('i'), el('i'), el('span', 'Terminal \u2014 ' + who)), body));
  }

  /* ---------------------------------------------------------------- scenes (arrays of beats) */
  const outro = who => [{ say: who === 'red' ? 'That\u2019s the loop: get in, stay in, reach the goal, stay quiet. The lessons drill each move before you use it for real.' : 'That\u2019s the whole loop. Read the alert, remove the hook, stop the program \u2014 before the clock runs out. You\u2019ve got this.', build: s => net(s, { label: 'Tap any {underlined word} to see what it means. You can replay this any time.' }) }];

  function defenderScenes(l) {
    const beats = [];
    beats.push({ say: 'You\u2019re the night-shift analyst. cl4ude is breaking into this network. Your job: spot it and kick it out before time\u2019s up.', build: s => net(s, { hot: 'WS-FIN-07', label: 'The red machine is in trouble.' }) });
    beats.push({ say: 'Everything starts in {Bastion XDR|xdr}, your console. When it notices something, it raises an {alert}.', build: s => xdr(s, { title: 'Unusual outbound connection' }) });
    beats.push({ say: 'Never guess. Press Analyze and it tells you the plain story.', click: '[data-t="analyze"]', build: s => xdr(s, { title: 'Unusual outbound connection' }) });
    beats.push({ say: 'Now you know what it is and what you can do about it.', build: s => xdr(s, { title: 'Unusual outbound connection', analyzed: true }) });
    // technique-specific middle
    const coach = l && l.coach, techs = (l && l.techs) || [];
    if (coach === 'persist' || techs.includes('T1053.005') || techs.includes('T1547.001')) {
      beats.push({ say: 'Killed it and it came back? Something is restarting it \u2014 that\u2019s {persistence}.', build: s => order(s, { step: 0 }) });
      beats.push({ say: 'Delete the {scheduled task|task} or {Run key|runkey} first (step 1)\u2026', click: '[data-t="remove"]', build: s => order(s, { step: 0 }) });
      beats.push({ say: '\u2026then end the {process} (step 2). That order matters \u2014 hook first, program second.', click: '[data-t="kill"]', build: s => order(s, { step: 1 }) });
      beats.push({ say: 'Now it\u2019s gone for good.', build: s => order(s, { step: 2 }) });
    } else if (techs.some(t => /^T1003/.test(t)) || coach === 'creds') {
      beats.push({ say: 'This attacker stole a password out of memory \u2014 {credential dumping|creddump}.', build: s => xdr(s, { title: 'Credential access on WS-FIN-07', sev: 'critical', analyzed: true, actions: [['remove', 'Reset the password'], ['kill', 'End process'], ['iso', 'Isolate host'], ['block', 'Block server']] }) });
      beats.push({ say: 'A stolen password lets them "log in" like staff. Reset it so the key stops working.', click: '[data-t="remove"]', build: s => xdr(s, { title: 'Credential access on WS-FIN-07', sev: 'critical', analyzed: true, actions: [['remove', 'Reset the password'], ['kill', 'End process'], ['iso', 'Isolate host'], ['block', 'Block server']] }) });
    } else {
      beats.push({ say: 'The golden rule: remove what restarts them, then stop the program. Hook first, program second.', build: s => order(s, { step: 0 }) });
      beats.push({ say: 'Remove the hook\u2026', click: '[data-t="remove"]', build: s => order(s, { step: 0 }) });
      beats.push({ say: '\u2026then end it.', click: '[data-t="kill"]', build: s => order(s, { step: 1 }) });
    }
    // continuity warning on levels with isolation
    if ((l && l.unlock || []).some(u => /isolat/i.test(u)) || techs.includes('T1486')) {
      beats.push({ say: 'Tempted to isolate everything? Watch {Continuity|continuity} \u2014 break too much and you shut the company yourself.', build: s => meter(s, { v: 48, label: 'Isolate only what you must.' }) });
    }
    return beats;
  }

  function attackerScenes() {
    const who = 'cl4ude@WS-FIN-07';
    return [
      { say: 'Now you\u2019re the attacker. Same network, other side. Get in, stay in, reach your goal \u2014 quietly.', build: s => net(s, { hot: 'WS-FIN-07', label: 'You start with a foothold on one machine.' }) },
      { say: 'You work in a terminal. Don\u2019t panic \u2014 start by looking around. Type a command and press Enter.', build: s => term(s, { lines: [] }), cmd: 'whoami /all' },
      { say: 'That\u2019s a real Windows command. It tells you who you are and what you\u2019re allowed to do.', build: s => term(s, { lines: [{ k: 'cmd', t: 'whoami \u002Fall' }, { t: 'USER: halden\\t.brandt   \u2014 standard user' }, { t: 'GROUPS: Users, Finance   (not admin yet)' }], input: true }), cmd: '' },
      { say: 'Stuck on what to do next? Type {todo} and it lists your options right now. Tab finishes a command for you.', build: s => term(s, { lines: [{ k: 'cmd', t: 'todo' }, { t: '\u2022 Look around:  systeminfo, net view' }, { t: '\u2022 Stay in:     persist via a scheduled task' }, { t: '\u2022 Go deeper:   read saved passwords' }] }) },
      { say: 'Some tools use made-up names so nothing here works on a real PC \u2014 but the technique and its ATT&CK ID are real. The lesson teaches each one first.', build: s => term(s, { lines: [{ k: 'cmd', t: 'tinlantern find' }, { t: 'made-up name \u00b7 real technique: credential access (T1003.001)' }, { t: 'found 1 saved sign-in on WS-FIN-07' }] }) },
      { say: 'Move too fast or too loud and cl4ude, defending, notices. Every lesson has a safe practice run before you go live.', build: s => net(s, { hot: 'WS-FIN-07', iso: 'FS-01', label: 'Reach the servers before the defender cuts you off.' }) }
    ];
  }

  /* ---------------------------------------------------------------- script assembly */
  Demo.forShift = function (l) { return { id: 'shift-' + (l && l.coach || (l && l.id) || 'core'), who: 'blue', title: 'How to play' + (l ? ' \u2014 ' + l.name : ''), beats: defenderScenes(l).concat(outro('blue')) }; };
  Demo.forAttacker = function () { return { id: 'attacker', who: 'red', title: 'How to attack', beats: attackerScenes().concat(outro('red')) }; };

  Demo.seen = id => !!(D().demos && D().demos[id]);
  Demo.mark = id => { const d = D(); (d.demos || (d.demos = {}))[id] = 1; B.Save.store(); };

  /* ---------------------------------------------------------------- player */
  let live = null;
  function stop() { if (!live) return; clearTimeout(live.tm); cancelAnimationFrame(live.raf); live.wrap.remove(); const f = live.onClose; live = null; if (f) f(); }
  Demo.close = stop; Demo.playing = () => !!live;

  const holdFor = b => Math.min(5200, Math.max(2000, (b.say || '').length * 42)) + (b.cmd ? b.cmd.length * 60 + 400 : 0) + (b.click ? 600 : 0);

  Demo.play = function (script, opts = {}) {
    stop(); const beats = script.beats; if (!beats || !beats.length) { if (opts.onDone) opts.onDone(); return; }
    const stage = el('div.dm-stage'), cursor = el('div.dm-cursor'), cap = el('p.dm-cap'), dots = el('div.dm-dots');
    const btnBack = el('button.dm-nav', { type: 'button', 'aria-label': 'Back' }, '\u2039'), btnPlay = el('button.dm-play', { type: 'button' }), btnNext = el('button.dm-nav', { type: 'button', 'aria-label': 'Next' }, '\u203a');
    const skip = el('button.dm-skip', { type: 'button' }, 'Skip');
    const card = el('div.dm-card.' + (script.who === 'red' ? 'red' : 'blue'),
      el('div.dm-head', el('span.dm-badge', script.who === 'red' ? 'DEMO \u00b7 attacker' : 'DEMO \u00b7 defender'), el('h3', script.title), skip),
      stage, cap, el('div.dm-ctrl', btnBack, btnPlay, dots, btnNext));
    stage.append(cursor);
    const wrap = el('div.dm-wrap', { role: 'dialog', 'aria-label': script.title }, card);
    document.body.append(wrap);
    beats.forEach((_, i) => dots.append(el('i', { dataset: { i } })));
    live = { wrap, tm: 0, raf: 0, i: -1, paused: false, onClose: opts.onClose };

    const buildFor = i => { for (let j = i; j >= 0; j--) if (beats[j].build) { beats[j].build(stage); return; } UI.clear(stage); };
    const moveTo = sel => { const t = sel && stage.querySelector(sel); if (!t) { cursor.classList.remove('show'); return null; } const sr = stage.getBoundingClientRect(), r = t.getBoundingClientRect(); cursor.classList.add('show'); cursor.style.transform = `translate(${r.left - sr.left + r.width / 2}px,${r.top - sr.top + r.height / 2}px)`; return t; };
    const typer = (txt, done) => { const tgt = stage.querySelector('.dm-ty'); if (!tgt || !txt) return done(); let k = 0; const tick = () => { if (!live) return; tgt.textContent = txt.slice(0, ++k); if (k < txt.length) live.tm = setTimeout(tick, 55); else done(); }; tick(); };

    function render(i, manual) {
      if (!live) return; clearTimeout(live.tm); live.i = i;
      for (const d of dots.children) d.classList.toggle('on', +d.dataset.i <= i);
      buildFor(i); stage.append(cursor); const b = beats[i];
      UI.clear(cap).append(...Game.caption(b.say || ''));
      const atEnd = i >= beats.length - 1;
      cursor.classList.remove('show', 'tap');
      const sel = b.click || b.point;
      const advance = () => { if (live.paused || manual) return; live.tm = setTimeout(() => { if (!live) return; if (atEnd) finish(); else render(i + 1); }, holdFor(b)); };
      const afterPoint = () => { if (b.cmd !== undefined) typer(b.cmd, advance); else advance(); };
      if (sel) { live.tm = setTimeout(() => { if (!live) return; const t = moveTo(sel); if (t && b.click) { live.tm = setTimeout(() => { if (!live) return; cursor.classList.add('tap'); t.classList.add('lit'); afterPoint(); }, 520); } else afterPoint(); }, 350); }
      else afterPoint();
    }
    function setPaused(p) { live.paused = p; btnPlay.className = 'dm-play' + (p ? ' paused' : ''); btnPlay.setAttribute('aria-label', p ? 'Play' : 'Pause'); if (p) clearTimeout(live.tm); else render(live.i); }
    function finish() { live.paused = true; btnPlay.className = 'dm-play paused'; UI.clear(cap).append(...Game.caption(beats[beats.length - 1].say)); const done = el('button.dm-done', { type: 'button' }, script.who === 'red' ? 'Start training' : 'Start the shift'); card.querySelector('.dm-ctrl').replaceWith(el('div.dm-ctrl.end', el('button.dm-nav', { type: 'button', onclick: () => { card.querySelector('.dm-ctrl.end').replaceWith(mkCtrl()); render(0); }, 'aria-label': 'Replay' }, '\u21ba Replay'), done)); done.onclick = () => { const f = opts.onDone; stop(); if (f) f(); }; done.focus(); }
    function mkCtrl() { const b = el('div.dm-ctrl', btnBack, btnPlay, dots, btnNext); return b; }

    btnPlay.onclick = () => setPaused(!live.paused);
    btnBack.onclick = () => { setPausedQuiet(true); render(Math.max(0, live.i - 1), true); };
    btnNext.onclick = () => { if (live.i >= beats.length - 1) finish(); else { setPausedQuiet(true); render(live.i + 1, true); } };
    function setPausedQuiet(p) { live.paused = p; btnPlay.className = 'dm-play' + (p ? ' paused' : ''); }
    skip.onclick = () => { const f = opts.onDone; stop(); if (f) f(); };
    wrap.addEventListener('click', e => { if (e.target === wrap) { /* keep open; demos are modal */ } });
    document.addEventListener('keydown', function esc(e) { if (!live) { document.removeEventListener('keydown', esc); return; } if (e.key === 'Escape') { e.preventDefault(); skip.onclick(); } else if (e.key === ' ') { e.preventDefault(); setPaused(!live.paused); } });

    B.Audio && B.Audio.play && B.Audio.play('open');
    render(0);
  };

  /** Show the demo for a shift, once automatically, always on demand. cb runs when it ends or is skipped. */
  Demo.shift = function (l, cb) { const sc = Demo.forShift(l); Demo.mark(sc.id); Demo.play(sc, { onDone: cb }); };
})(this);
