/* The coach (first two shifts) and the hint button. The coach looks at the state of the world and says what matters now;
   it never blocks anything, and doing things in another order simply moves it along. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, UI = B.UI, el = UI.el, Game = B.Game; const Coach = Game.Coach = {};
  let w = null, box = null, ring = null, tm = 0, acked = new Set(), cur = null, steps = [], hintLv = new Map(), tgt = null, sig = '', offs = [], folded = false, auto = false, lost = 0;
  const TOOL = { proc: ['Task Manager', 'taskmgr'], file: ['File Explorer', 'explorer'], conn: ['Bastion XDR, connections', 'xdr'], task: ['Task Scheduler', 'taskschd'], service: ['Services', 'services'], reg: ['Registry Editor', 'regedit'], user: ['Bastion XDR, accounts', 'xdr'], mail: ['Mail', 'mail'], wmi: ['Bastion XDR, host page (WMI subscriptions)', 'xdr'], session: ['Bastion XDR, host page (sessions)', 'xdr'], fw: ['Windows Security, firewall', 'security'], av: ['Windows Security', 'security'], exclusion: ['Windows Security, exclusions', 'security'], cred: ['Bastion XDR, accounts', 'xdr'] };
  const KIND = { proc: 'a process', file: 'a file', conn: 'a network connection', task: 'a scheduled task', service: 'a service', reg: 'a registry value', user: 'an account', mail: 'an email', wmi: 'a WMI subscription', session: 'a sign-in session', fw: 'a firewall rule', av: 'the state of the antivirus', exclusion: 'an antivirus exclusion' };

  /* ---- queries ---- */
  const arts = f => [...w.arts.values()].filter(f), live = k => arts(a => a.gone === null && (!k || a.kind === k)), fixed = k => arts(a => a.gone !== null && a.by === 'blue' && (!k || a.kind === k));
  const persist = () => arts(a => a.persist && a.gone === null && a.kind !== 'mail'), openApp = id => !!(B.WM && B.WM.wins.some(x => x.app.id === id && !x.closed));
  const hn = id => (w.hosts[id] || { name: id || 'the mail system' }).name;
  /* ---- finding things on screen ---- */
  const vis = e => { if (!e || !e.isConnected) return null; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < G.innerHeight ? e : null; };
  const q = s => { for (const e of document.querySelectorAll(s)) if (vis(e)) return e; return null; };
  const byText = (scope, t) => { const s = document.querySelector(scope); if (!s || !t) return null; t = String(t).toLowerCase(); let best = null; for (const e of s.querySelectorAll('.tr,button,li,[role=button],[data-id],.row,div')) if (e.textContent.toLowerCase().includes(t) && vis(e) && (!best || e.textContent.length <= best.textContent.length)) best = e; return best; };
  const app = id => q(`.win[data-app="${id}"]`), dock = id => q(`.tb-app[data-app="${id}"]`) || (id === 'xdr' && q('#hud .hx-al')) || q('.tb-start') || q('[aria-label="Start"]');
  const inApp = (id, ...texts) => { if (!app(id)) return dock(id); for (const t of texts) { const e = byText(`.win[data-app="${id}"]`, t); if (e) return e; } return null; };

  /* Is it really on top at its centre, and usable? A ring around something covered or disabled only confuses. */
  const free = e => { if (!vis(e) || e.disabled) return null; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (e.contains(t) || t.contains(e) && t.closest('.win') === e.closest('.win')) ? e : null; };
  const button = (sel, rx) => { for (const e of document.querySelectorAll(sel)) if (rx.test(e.textContent.trim()) && free(e)) return e; return null; };
  /** Below the fold or under the coach card: bring it into view once and ring it on the next look. */
  const scrolled = new WeakSet(), nudge = e => { if (!scrolled.has(e)) { scrolled.add(e); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return null; };
  const alertOf = a => w.alerts.find(x => x.ref && x.ref.kind === a.kind && String(x.ref.ref) === String(a.ref) && (!a.host || !x.host || x.host === a.host));
  /* Only processes the player can know about: something has alerted on them, or they have been analyzed. */
  const procs = () => live('proc').filter(a => a.analyzed || alertOf(a)), nextProc = () => procs().find(a => a.analyzed) || procs()[0];
  const xdrFront = () => B.WM.active && B.WM.active.app.id === 'xdr';
  const REMOVE = { reg: /^Delete the value/, task: /^Delete the task/, service: /^Delete the service/, wmi: /^Remove the subscription/ };
  /* "End x.exe", "Quarantine y.docm": the button has to be about this artefact, not about whatever report is open. */
  const named = (verb, a) => new RegExp('^' + verb + ' ' + String(a && a.obj && a.obj.name || '').replace(/[^\w]/g, '\\$&'));
  /** Next click towards the analysis of an alert, on whichever XDR page is open. */
  const alertStep = al => {
    if (B.WM.active && B.WM.active.app.id === 'evidence' && document.querySelector('.win[data-app="evidence"] .rc-wait')) return null; if (!al || !app('xdr')) return dock('xdr'); const X = '.win[data-app="xdr"] '; const det = document.querySelector(X + '.bx-det h2'); if (det && det.textContent === al.title && det.closest('.bx-det').textContent.includes(al.id + ' ·')) { const b = button(X + '.bx-det .bx-steps button', /^(analyze evidence|show analysis)/i); if (b) return b; const low = [...document.querySelectorAll(X + '.bx-det .bx-steps button')].find(e => /^(analyze evidence|show analysis)/i.test(e.textContent.trim())); if (low) return nudge(low); }
    const card = [...document.querySelectorAll(X + '.bx-card')].find(e => e.textContent.includes(al.title)), an = card && [...card.querySelectorAll('button')].find(e => /analyze/i.test(e.textContent)); if (free(an)) return an; if (an) return nudge(an);
    const row = [...document.querySelectorAll(X + '.bx-list .tr')].find(e => e.textContent.includes(al.title) && e.textContent.includes(U.timeS(new Date(B.World.START + al.t * B.World.SCALE * 1000)))); if (free(row)) return row; const back = document.querySelector(X + '.bx-md.has .bx-back'); if (back && back.offsetParent) return free(back) || nudge(back); return free(q(X + '.bx-rail button[title="Alerts"]:not(.on)')) || (B.WM.active && B.WM.active.app.id !== 'xdr' ? dock('xdr') : null);
  };
  /** The button that answers this artefact: in the open report first, then on its alert card, then in its own tool, then the way to XDR. */
  const respond = (a, rx, toolRx) => {
    const rep = document.querySelector('.win[data-app="evidence"]'), front = rep && B.WM.active && B.WM.active.app.id === 'evidence'; const b = rep && button('.win[data-app="evidence"] .rc-a:not([disabled])', rx); if (b) return b;
    if (front) { if (rep.querySelector('.rc-wait')) return null; const low = [...rep.querySelectorAll('.rc-a:not([disabled])')].find(e => rx.test(e.textContent.trim())); if (low) return nudge(low); } const nm = a && a.obj && String(a.obj.name || a.obj.subject || a.obj.domain || ''), al = a && alertOf(a);
    if (toolRx) { const t = TOOL[a.kind][1], row = nm && app(t) && free(byText(`.win[data-app="${t}"]`, nm)); if (row) { const act = button(`.win[data-app="${t}"] button:not([disabled])`, toolRx), sel = row.closest('.sel,[aria-selected=true],.on'); return sel && act ? act : row; } }
    const st = al && al.status === 'new' && alertStep(al); if (st) return st; if (app('xdr') && B.WM.active && B.WM.active.app.id === 'xdr') { const row = nm && free(byText('.win[data-app="xdr"] .bx-view', nm)); if (row) { const blk = a.kind === 'conn' && [...(row.closest('.tr') || row).querySelectorAll('button')].find(e => /^block/i.test(e.textContent.trim())); return free(blk) || row; } const hr = a && a.host && byText('.win[data-app="xdr"] .bx-view .bx-list', hn(a.host)), tr = hr && hr.closest('.tr'); if (tr && /sel|on/.test(tr.className)) return null; return free(hr) || free(q(`.win[data-app="xdr"] .bx-rail button[title="${a && a.host ? 'Hosts' : 'Alerts'}"]:not(.on)`)); }
    return dock('xdr');
  };
  const respond2 = rx => button('.win[data-app="evidence"] .rc-a:not([disabled])', rx);
  const E = () => B.UIEvidence, study = a => a && E() && E().analyze(a.host, a.kind, a.ref);
  const mailArt = () => live('mail')[0];

  /* ---- the plan ---- */
  const real = () => w.alerts.find(a => !a.fp && a.status === 'new' && a.host && a.host !== 'SOC-01') || w.alerts.find(a => !a.fp);
  const PLAN = {
    basics: () => [
      { id: 'hello', ack: true, t: () => 'This is your desk', d: () => 'You defend other people\'s computers from here. The strip at the top is the game: time, Continuity (how well the company is running) and Threat. Everything below it is your workstation.' },
      { id: 'open', done: () => openApp('xdr') || w.reports.size, t: () => 'Open Bastion XDR', d: () => `${q('.tb-app[data-app="xdr"]') ? 'The radar in the taskbar.' : 'Tap the bell at the top.'} It watches every machine and collects the alerts.`, go: () => B.Shell.open('xdr'), at: () => dock('xdr') },
      { id: 'wait', done: () => real() || w.reports.size, t: () => 'Wait for the first sign', d: () => 'Dayo is opening the morning mail. Use the time: click through the tabs, or read the mail in your own inbox. The first alert will not be long.' },
      { id: 'look', done: () => arts(a => a.analyzed || a.by === 'blue').length, t: () => 'Analyze it before you touch it', d: () => { const a = real(); return `"${a ? a.title : 'The alert'}" ${a && a.host ? 'on ' + hn(a.host) : 'in the mail system'}. Select the alert and press Analyze. Three seconds later you know what it is, and nobody has been fired.`; }, at: () => alertStep(real()), go: () => { const a = real(); if (a && a.ref) E().analyze(a.ref.host || a.host, a.ref.kind, a.ref.ref); } },
      { id: 'kill', done: () => !procs().length && fixed('proc').length, when: () => procs().length, t: () => 'Stop the process', d: () => { const p = nextProc(); return `${p.obj ? p.obj.name : 'It'} is still running on ${hn(p.host)}. End it from the analysis card, from the host page in XDR, or in Task Manager connected to ${hn(p.host)}.`; }, at: () => { const p = nextProc(); return respond(p, named('End', p), /^end task/i); }, go: () => study(nextProc()) },
      { id: 'persist', done: () => !persist().length && fixed().some(a => a.persist), when: () => persist().length, t: () => 'Now find what starts it again', d: () => { const p = persist()[0]; return p.kind === 'reg' ? `A killed process comes back if something restarts it. On ${hn(p.host)}, look in Registry Editor under HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run. One entry does not belong to Microsoft. Delete it.` : `A killed process comes back if something restarts it. On ${hn(p.host)} it is ${KIND[p.kind]}: open ${TOOL[p.kind][0]}, connect to ${hn(p.host)}, and remove the entry that nobody can explain.`; }, at: () => { const p = persist()[0]; return p ? respond(p, REMOVE[p.kind] || named('Quarantine', p), /^delete/i) : null; }, go: () => study(persist()[0]) },
      { id: 'c2', done: () => w.c2.some(c => w.edge.domains.has(c.domain) || w.edge.ips.has(c.ip)), when: () => w.c2.length && arts(a => a.kind === 'conn').length, t: () => 'Cut the line', d: () => { const c = arts(a => a.kind === 'conn').at(-1); return `It has been phoning home to ${c.obj && c.obj.domain ? c.obj.domain : 'an outside server'} at regular intervals. Block that domain, from the report or in XDR under Network, so that a copy you have not found is mute as well.`; }, at: () => { const c = arts(a => a.kind === 'conn').at(-1), b = respond2(/^Block domain/); if (b || c.gone === null) return b || respond(c, /^Block domain/); /* The connection has closed: type the name into the edge firewall instead. */ if (!xdrFront()) return dock('xdr'); const X = '.win[data-app="xdr"] ', box = document.querySelector(X + '.bx-net .bx-hq'); return box ? free(box) || nudge(box) : free(q(X + '.bx-rail button[title="Network"]')); }, go: () => { const c = arts(a => a.kind === 'conn').at(-1); c.gone === null ? study(c) : B.Shell.open('xdr', { tab: 'network' }); } },
      { id: 'mail', done: () => w.mail.some(m => m._mal && m.quarantined), when: () => w.mail.some(m => m._mal), t: () => 'Purge the mail that started it', d: () => { const m = w.mail.find(m => m._mal && !m.quarantined); return `"${m ? m.subject : 'The phishing mail'}" is still in the mailbox, and Dayo is thorough. Remove it from all mailboxes: in Mail, or in the mail view of XDR.`; }, at: () => respond(mailArt(), /^Purge/, /^purge/i), go: () => study(mailArt()) },
      { id: 'files', done: () => !live('file').length, when: () => live('file').length, t: () => 'Quarantine what is left', d: () => { const f = live('file')[0]; return `${f.obj ? f.obj.name : 'A file'} is still on ${hn(f.host)}. It does nothing by itself, but the next double-click will change that. Quarantine it.`; }, at: () => respond(live('file')[0], named('Quarantine', live('file')[0]), /^quarantine/i), go: () => study(live('file')[0]) },
      { id: 'end', done: () => false, t: () => 'Clean for now', d: () => 'Nothing that we know of is left. cl4ude usually tries once more, so keep the alerts in view and do the same again if something new appears. When it is really out, the shift ends by itself.' }
    ],
    persist: () => [
      { id: 'hello2', ack: true, t: () => 'Today, things come back', d: () => 'Killing a process is a question. If the answer is a new process, something restarts it: a scheduled task, a service, a Run key. Find that first, then kill.' },
      { id: 'hunt', ack: true, when: () => arts(a => a.analyzed && a.kind === 'file' || a.analyzed && a.kind === 'proc').length, t: () => 'One is seldom alone', d: () => 'You have identified a program. Use Hunt in XDR with its hash or name to look for copies on all machines at once. It is one job instead of ten.', at: () => inApp('xdr', 'hunt') }
    ].concat(PLAN.basics().slice(1))
  };

  Coach.mount = function (world, lv) {
    Coach.unmount(); w = world; hintLv = new Map(); acked = new Set(); sig = ''; cur = null; folded = auto = false; if (!lv.coach || !B.Save.data.settings.coach || Game.run) return; steps = PLAN[lv.coach](); ring = el('div.g-ring', { hidden: true, 'aria-hidden': 'true' });
    box = el('aside.g-coach', { hidden: true, role: 'status' }); document.body.append(ring, box); tm = setInterval(update, 300);
    /* On a phone the card covers half the window, so it folds to its title as soon as the player starts working. The ring stays. */
    const work = e => { if (G.innerWidth <= 620 && !folded && cur && !box.contains(e.target)) { folded = auto = true; sig = ''; } }; document.addEventListener('pointerdown', work, true); offs.push(() => document.removeEventListener('pointerdown', work, true));
  };
  Coach.unmount = function () { clearInterval(tm); for (const f of offs) f(); offs = []; if (box) box.remove(); if (ring) ring.remove(); box = ring = null; const h = document.querySelector('.g-hint'); if (h) h.remove(); };
  function update() {
    if (!box || !Game.ready || Game.state !== 'playing' || !w || w.over) { if (box) box.hidden = ring.hidden = true; return; }
    const s = steps.find(s => s.ack ? !acked.has(s.id) && (!s.when || s.when()) : (!s.when || s.when()) && !s.done()) || null; if (!s) { box.hidden = ring.hidden = true; return; }
    if (auto && s.id !== cur) folded = auto = false; const title = s.t(), text = s.d(), k = s.id + text + folded; if (k !== sig) { const fresh = cur !== s.id; cur = s.id; sig = k; draw(s, title, text, fresh); } box.hidden = !!document.querySelector('.g-over');
    tgt = !box.hidden && (!folded || auto) && s.at ? free(s.at()) : null;
    /* Nothing sensible to point at for a while: point at our own "Show me", which opens the right report. */
    if (tgt || !s.at) lost = 0; else if (++lost > 12) { if (auto) { folded = auto = false; sig = ''; } tgt = vis(box.querySelector('.show')); } place();
  }
  function draw(s, title, text, fresh) {
    const core = steps.filter(x => !x.ack && x.id !== 'end'), n = core.filter(x => x.done && x.done()).length; UI.clear(box); box.classList.toggle('folded', folded); if (fresh) { box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); }
    UI.add(box, [el('header', Game.mark(20), el('strong', title), el('button.x', { type: 'button', 'aria-label': folded ? 'Show coach text' : 'Fold coach', onclick: () => { folded = !folded; auto = false; sig = ''; update(); } }, UI.icon(folded ? 'plus' : 'minus', 14))), folded ? null : el('p', text), folded ? null : el('footer', el('span.dots', ...core.map((x, i) => el('i' + (i < n ? '.on' : '')))), s.ack ? el('button.gb.primary.sm', { type: 'button', onclick: () => { acked.add(s.id); B.Audio.play('click'); update(); } }, el('span', 'Got it')) : el('button.lnk', { type: 'button', onclick: () => { Coach.unmount(); } }, 'Turn off'), s.go && E() ? el('button.gb.sm.show', { type: 'button', onclick: () => { lost = 0; B.Audio.play('click'); s.go(); } }, el('span', 'Show me')) : null)]);
  }
  function place() { if (!ring) return; if (!tgt || !vis(tgt)) { ring.hidden = true; return; } const r = tgt.getBoundingClientRect(), p = 4; ring.hidden = false; Object.assign(ring.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px' }); }

  /* ================================================= hints: more specific each time, and more expensive */
  const COST = [40, 80, 140];
  Coach.hint = function () {
    const W = Game.world; if (!W || Game.state !== 'playing' || !Game.ready) return; const keep = w; w = W; const prio = a => (a.kind === 'proc' ? 0 : a.persist ? 1 : a.kind === 'conn' ? 2 : a.kind === 'mail' ? 3 : 4) + (a.analyzed ? 0.5 : 0) - (hintLv.has(a.id) ? 0.4 : 0);
    const list = arts(a => a.gone === null && a.kind !== 'event').sort((a, b) => prio(a) - prio(b)), a = list[0]; let t, d, cost = 0, act = null;
    if (a) {
      const lv = Math.min(2, hintLv.get(a.id) || 0); hintLv.set(a.id, lv + 1); cost = COST[lv]; const where = a.host ? hn(a.host) : 'the mail system', nm = a.obj ? a.obj.name || a.obj.subject || a.obj.domain || a.ref : a.ref;
      if (lv === 0) { t = `Look at ${where}`; d = a.persist ? 'Something there makes sure that it comes back.' : a.kind === 'mail' ? 'Somebody received something they should not have.' : 'Something is active there that does not belong.'; }
      else if (lv === 1) { t = `${KIND[a.kind] ? KIND[a.kind][0].toUpperCase() + KIND[a.kind].slice(1) : 'Something'} on ${where}`; d = `Use ${(TOOL[a.kind] || ['Bastion XDR'])[0]}. The technique is ${Game.T(a.tid).name} (${a.tid}).`; }
      else { t = String(nm); d = `${a.label}. ${a.hint || ''}`; if (B.UIEvidence && B.UIEvidence.open) act = () => B.UIEvidence.open(a.host, a.kind, a.ref); }
    } else {
      const m = W.hostList.find(h => h.missing.length), c = [...W.domain.users.values()].find(u => u.stolen); if (c) { t = 'A password is in the wrong hands'; d = `Reset ${c.sam}. The attacker can still sign in with it.`; cost = 80; } else if (m) { t = 'A door is open'; d = `${m.name} lacks ${m.missing[0].kb}. Install it in XDR while it is quiet.`; cost = 40; } else { t = 'Nothing is running at the moment'; d = 'Use the pause: a decoy server, MFA for the people with rights, a canary file on the file server.'; }
    }
    w = keep || W; Game.hints += cost; const old = document.querySelector('.g-hint'); if (old) old.remove(); const x = el('aside.g-hint', { role: 'status' }, el('header', UI.icon('info', 16), el('strong', t), el('button.x', { type: 'button', 'aria-label': 'Dismiss', onclick: () => x.remove() }, UI.icon('close', 14))), el('p', d), el('footer', el('small', cost ? `−${cost} points` : 'Free of charge'), a && (hintLv.get(a.id) || 0) < 3 ? el('button.lnk', { type: 'button', onclick: () => Coach.hint() }, `More detail (−${COST[Math.min(2, hintLv.get(a.id))]})`) : null, act ? el('button.lnk', { type: 'button', onclick: () => { x.remove(); act(); } }, 'Take me there') : null)); document.body.append(x); B.Audio.play('notify'); setTimeout(() => x.remove(), 20000);
  };
})(window);
