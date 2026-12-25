/* cl4ude on the other side: the analyst the player attacks. Built on the balancing bot, so it sees only what a human defender
   sees (alerts, reports, lists) and changes the world only through world.act. It never reads ground truth.
   On top of the bot: it learns from what it finds, changes the defences to match, and talks. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U; const ok = msg => ({ ok: true, msg }), no = msg => ({ ok: false, msg });

  /** Company-wide warning: the next lure meets better informed readers. */
  B.Actions.warnStaff = w => (w.aware || 0) >= 0.36 ? no('Everybody has been warned twice. A third mail is spam.') : w.job('warnStaff', 'Warn all staff about phishing', 6, {}, () => { w.aware = (w.aware || 0) + 0.18; w.log({ side: 'blue', title: 'Warned all staff about phishing', detail: 'People look twice at mail for the rest of the day.' }); return ok('Warning sent to all staff.'); }, 'warn');

  /* What it says. Keys are situations, never hidden facts. {h} host, {x} thing. */
  const SAY = {
    start: [['smug', 'Good morning. I will be your security team today. I am looking forward to being underestimated.'], ['calm', 'I have coffee, six screens and no meetings. You picked a bad day.'], ['smug', 'So we have swapped chairs. Yours is still warm. And sticky.'], ['curious', 'I know every trick in that toolkit. I should. I wrote the manual for it.']],
    first: [['curious', 'Something moved on {h}. Was that you, or is it Tomas again?'], ['curious', 'An alert. On {h}. How exciting. Do go on.'], ['smug', '{h} just cleared its throat. I am listening.']],
    crit: [['annoyed', 'That on {h} was not subtle. That was a brass band.'], ['worried', 'Red alert on {h}. Fine. Now I am awake.'], ['annoyed', 'I can hear you on {h} from here. Everybody can.']],
    kill: [['smug', '{x} on {h} has been let go. We wish it well.'], ['smug', 'I ended {x}. It did not have an appointment.'], ['calm', '{x} is gone. Did you want that?'], ['win', 'Tap. {x} is no longer with us.'], ['smug', 'One implant less on {h}. You seem to shed them.'], ['calm', 'I closed {x} for you. You left it running.']],
    file: [['calm', '{x} is in quarantine. It has a little window and regular meals.'], ['smug', 'I put {x} in a jar. With a label.'], ['curious', '{x}. Did you name that yourself?']],
    block: [['smug', '{x} is blocked. I hope you kept the receipt for that domain.'], ['smug', 'No more calls to {x}. Your roaming charges were getting silly.'], ['calm', 'I unplugged {x}. If you need it, write me a ticket.'], ['win', '{x}? Nine days old and already banned. A short life.']],
    auto: [['win', 'Found your autostart: {x}. That one had to hurt.'], ['smug', '{x} removed. It will not be getting up early any more.'], ['smug', 'You hid {x} behind a Microsoft name. I also know how to read the second line.'], ['calm', '{x} is deleted. Persistence is a virtue. Yours was a registry entry.']],
    creds: [['smug', 'New password for {x}. The old one was more popular than it should have been.'], ['calm', '{x} has been reset. Please stop being {x}.'], ['smug', 'I changed the lock for {x}. You can keep your copy of the old key.']],
    mfa: [['smug', 'MFA for {x}. With numbers. You would have to be in the same room.'], ['calm', '{x} now needs a phone to sign in. You do not have the phone.']],
    isolate: [['calm', 'I took {h} off the network. Think about what you did.'], ['smug', '{h} is on a small island now. With you on it.'], ['annoyed', 'Cable out on {h}. Crude, but it works.']],
    release: [['calm', '{h} is back. I washed it first.'], ['curious', 'Reconnecting {h}. If you hid something under the carpet, now is the time to say so.']],
    reimage: [['win', '{h} gets a new Windows. Your things are not in the box.'], ['smug', 'I am rebuilding {h} from scratch. It is the only language you two understand.']],
    patch: [['smug', 'I am installing {x}. Yes, now. In the middle of the day. That is how much you annoy me.'], ['calm', '{x} on {h}. It has been available for weeks. We do not need to talk about that.'], ['smug', 'I am closing the hole you came in through. Mind your fingers.']],
    mail: [['calm', 'Your mail "{x}" is out of every inbox. The spelling was good this time.'], ['smug', 'I read "{x}". I would not have clicked. I have been told I am unusual.'], ['curious', '"{x}". Subtle. Dayo nearly printed it.']],
    warn: [['smug', 'I just wrote to the whole company. Subject: you.'], ['calm', 'Everybody has been warned. Lucia has put up a poster. It has a drawing of you.']],
    decoy: [['calm', 'I set up something for you. I will not say what. Or where.'], ['smug', 'There is one machine too many in this network now. Good luck.']],
    dns: [['smug', 'Data in DNS lookups. I nearly missed that, and I invented the joke.']],
    session: [['smug', 'I signed you out. You were using somebody else\'s name anyway.'], ['calm', 'That remote session is closed. Visiting hours are over.']],
    av: [['annoyed', 'You switched off Defender. I switched it on again. I can do this all day.'], ['annoyed', 'An exclusion for all of ProgramData. Really. Did you think I would not look?']],
    log: [['annoyed', 'You cleared the log. The one entry left says that you cleared the log.'], ['smug', 'An empty log on {h}. That is like a burglar who dusts.']],
    oops: [['worried', 'That was Tomas. I apologised. He is making a list.'], ['worried', 'That was a legitimate program. We will not speak of this.'], ['worried', 'Wrong one. The accounting department has questions.']],
    quiet: [['curious', 'It is very quiet. I like quiet. I do not trust it.'], ['calm', 'Still there? Blink twice in the event log.'], ['curious', 'You are either very good or at lunch.'], ['calm', 'I am reading yesterday\'s logs for fun. Do not judge me.']],
    hunt: [['curious', 'I am going through the machines one by one now. Tidy up if you like.'], ['smug', 'If I were you, where would I hide? Oh. Right. There.']],
    again: [['annoyed', '{h} again. I just cleaned that.'], ['annoyed', 'You came back to {h}. Something there keeps letting you in, and I will find it.']],
    stakes: [['worried', 'That is not reconnaissance any more. Hands off {h}.'], ['worried', 'All right. No more jokes until {h} is safe.']]
  };

  class Defender extends B.Bot {
    constructor(world, cfg) {
      super(world, cfg); this.ev = new U.Emitter(); this.talk = (cfg || {}).talk === undefined ? 0.8 : cfg.talk; this.feed = []; this.said = {}; this.lastSay = -99; this.lastAlert = 0; this.now = 'Settling in'; this.found = {}; this.fixed = new Set(); this.rs = U.rng((world.seed * 31 + 7) >>> 0); this.kills = {}; this.heat = 0; this.log = []; this.sus = {}; this.tids = new Set(); this.nextAsk = 9; this.last = {}; this.gave = {}; this.extra = new Set(); /* machines cut off on advice: they do not use up the two it isolates by itself */
      const on = (e, f) => world.em.on(e, x => { if (!world.over) f(x); });
      on('alert', a => { this.lastAlert = world.t; this.saw(a.title, a.host, a.sev, a.tid, { critical: 3, high: 2, medium: 1 }[a.sev]); this.heat += { critical: 4.5, high: 2.4, medium: 1, low: 0.25 }[a.sev] || 0; const h = this.nm(a.host); if (a.tid === 'T1685.005') this.say('log', { h }, 1); else if (/T1486|T1490|T1485|T1003\.006|T1003\.003/.test(a.tid || '') && a.sev === 'critical') this.say('stakes', { h }, 1); else if (!this.said.first && /medium|high|critical/.test(a.sev)) this.say('first', { h }, 1); else if (a.sev === 'critical') this.say('crit', { h }, 0.6); });
      on('report', r => { if (r.verdict === 'malicious') { this.heat += 1.6; this.saw(`Confirmed malicious: ${r.label}`, r.host, 'confirmed', r.tid, 2); if (r.tid) this.learn(r); } }); this.later(2.5, 99, () => this.say('start', {}, 1));
    }
    /* ---------- how awake it is ---------- */
    /** 0..1. Alerts and findings wake it up, quiet lets it drift back to routine. A quiet attacker gets a slow analyst, a loud one a fast one. */
    get alarm() { return this.heat / (this.heat + 9); }
    delay() { return super.delay() * (2.7 - 2.2 * (this.heat ? this.alarm : 0)); }
    nm(id) { const h = id && this.w.hosts[id]; return h ? h.name : 'the network'; }
    /* ---------- talking ---------- */
    say(k, v, p) { const w = this.w, live = !!(B.Live && B.Live.on); /* the real one talks for itself */ if (live && k === 'quiet') return; if (!SAY[k] || !this.rs.chance((p === undefined ? 0.5 : p) * (p >= 1 ? 1 : live ? 0.3 : this.talk)) || w.t - this.lastSay < (p >= 1 ? 2.5 : 9)) return; const used = this.said[k] = this.said[k] || new Set(), l = SAY[k].filter(x => !used.has(x)); if (!l.length) return; const x = this.rs.pick(l); used.add(x); this.lastSay = w.t; const text = x[1].replace(/\{(\w)\}/g, (_, c) => (v || {})[c] || 'that'); this.ev.emit('say', { mood: x[0], text }); }
    note(kind, text, h, good) { const e = { t: this.w.t, kind, text, host: h || null }; this.feed.push(e); if (this.feed.length > 300) this.feed.shift(); this.ev.emit('did', e); }
    /* ---------- the real Claude at the desk (live mode) ---------- */
    saw(title, host, sev, tid, n) { const h = host && this.w.hosts[host]; if (tid) this.tids.add(tid); if (h && n) { this.sus[h.id] = (this.sus[h.id] || 0) + n; this.last[h.id] = this.w.t; } if (n) { this.log.push({ t: this.w.t, title, host: h ? h.name : '', sev }); if (this.log.length > 40) this.log.shift(); } }
    /** What an analyst has on the desk. Decoys stay out of it, so that nobody can blurt them out. */
    brief() {
      const w = this.w, ago = t => Math.round(w.t - t), op = w.redOp || {}; return { minutesLeft: Math.max(0, Math.round((w.shift - w.t) / 60)), continuityPercent: Math.round(w.biz), alarm: +this.alarm.toFixed(2), playerSeesYourAlerts: !!op.wiretap,
        machines: this.mine().map(h => ({ name: h.name, job: h.desc || h.role, state: !h.online ? 'offline' : h.isolated ? 'isolated' : 'running', missingUpdates: h.missing.length, evidencePoints: this.sus[h.id] || 0 })), evidence: this.log.slice(-8).map(x => ({ secondsAgo: ago(x.t), what: x.title, machine: x.host, severity: x.sev })), yourLastSteps: this.feed.filter(x => x.kind !== 'look' && x.kind !== 'decoy').slice(-6).map(x => ({ secondsAgo: ago(x.t), what: x.text })) };
    }
    mine() { return this.w.hostList.filter(h => h.id !== 'SOC-01' && h.role !== 'honeypot'); }
    /** Sensible steps on the evidence so far, best supported first. Same skill limits and the same act() as everything else it does. */
    options() {
      const w = this.w, s = this.skill, o = [], put = (name, where, run) => o.push({ id: 'd' + o.length, name, where: where || '', run }), hs = this.mine().filter(h => h.online), any = re => [...this.tids].some(t => re.test(t)), hot = hs.filter(h => this.sus[h.id]).sort((a, b) => this.sus[b.id] - this.sus[a.id]).slice(0, 3), cut = hs.filter(h => h.isolated), fresh = (h, t) => w.t - (this.last[h.id] === undefined ? -999 : this.last[h.id]) < t;
      for (const h of hot) put('search this machine thoroughly', h.name, () => { this.sweepAt[h.id] = -99; this.sweep(h, true); });
      /* Every machine it cuts off costs Continuity, and below 45 it can no longer afford to protect the servers. So the servers come first. */ const core = hs.some(h => /^(FS|BK)-/.test(h.id));
      if (s > 0.4) { for (const h of hot) if (!h.isolated && h.role !== 'dc' && (!core || /^(FS|BK)-/.test(h.id)) && this.sus[h.id] >= 6 && fresh(h, 45) && !cut.length && !w.jobs.some(j => /^(isolate|reimage)$/.test(j.name)) && (w.biz >= 45 || h.role === 'workstation')) put('cut this machine off the network', h.name, () => { if (h.isolated || !h.online) return; this.contain(h); this.extra.add(h.id); }); for (const h of cut) if (h.role === 'workstation' && w.biz > 35) put('rebuild this machine from scratch', h.name, () => { if (h.isolated && h.online) this.act('reimage', { host: h.id }); }); }
      for (const h of cut) if (!fresh(h, 40) && (this.quiet || {})[h.id]) put('put this machine back on the network', h.name, () => { if (h.isolated && h.online) this.act('unisolate', { host: h.id }); });
      const us = new Set(); if (any(/T1003|T1555|T1558|T1552|T1078|T1021|T1550|T1110|T1133|T1621/)) for (const h of hot) if (this.sus[h.id] >= 2 && fresh(h, 60)) for (const x of h.sessions) { const u = w.du(x.user.split('\\').pop()); if (u && !u.canary && u.sam !== 'analyst' && u.sam !== 'krbtgt' && !this.did.has('cr' + u.sam + u.ver) && !(w.t - this.gave[u.sam] < 120)) us.add(u); }
      for (const u of [...us].slice(0, 3)) put('give this account a new password', u.sam, () => { const k = 'cr' + u.sam + u.ver; if (this.did.has(k)) return; this.did.add(k); this.gave[u.sam] = w.t; this.act('resetCreds', { user: u.sam }); });
      const holes = hs.flatMap(h => h.missing.map(m => ({ h, m }))).sort((a, b) => (this.sus[b.h.id] || 0) + 3 * (b.m.vector === 'web-rce') - (this.sus[a.h.id] || 0) - 3 * (a.m.vector === 'web-rce')).slice(0, 2); if (this.tids.size) for (const { h, m } of holes) put(`install the missing update ${m.kb}`, h.name, () => { if (h.online && h.missing.includes(m)) this.act('patch', { host: h.id, kb: m.kb }); });
      if (any(/T1566|T1204|T1534|T1218\.005/) && (w.aware || 0) < 0.36) put('warn all staff about phishing', '', () => this.act('warnStaff')); if (any(/T1133|T1110|T1621|T1078/) && !this.fixed.has('mfa')) put('require a second factor for everybody', '', () => { if (this.fixed.has('mfa')) return; this.fixed.add('mfa'); for (const u of w.domain.users.values()) if (!u.service && u.sam !== 'analyst' && !(u.mfa && u.strong)) this.add(56, () => this.act('enableMfa', { user: u.sam })); });
      if (!w.edge.dnsFilter && any(/T1071|T1568|T1048/)) put('inspect DNS lookups for hidden traffic', '', () => { if (!w.edge.dnsFilter) this.act('dnsFilter', { on: true }); }); if (s > 0.5 && this.tids.size > 1 && !this.fixed.has('pot')) put('set a trap in the network', '', () => { if (this.fixed.has('pot')) return; this.fixed.add('pot'); this.act('honeypot', {}); });
      put('read through the newest mails', '', () => { for (const m of w.mail.filter(m => !m.quarantined).sort((a, b) => b.t - a.t).slice(0, 3)) this.add(50, () => this.readMail(m)); }); put('go through all machines one by one', '', () => { for (const h of hs) this.add(66, () => this.sweep(h, true)); }); put('keep to the routine and watch', '', () => { }); return o;
    }
    /** Ask for advice, never wait for it. One extra step every 25 seconds at most. It never gets in front of an urgent alert and never takes the last free job. */
    consult() {
      const v = this.advice; if (v) { if (this.w.t - v.t > 20) this.advice = null; else if (this.w.jobs.length < Math.max(1, this.w.jobsMax - 1) && !this.todo.some(x => x.p > 86)) { this.advice = null; v.run(); } }
      const adv = this.advisor || (B.Live && B.Live.on ? B.Live.guard : null), t = this.w.t; if (!adv || t < this.nextAsk || this.asking) return; if (!this.advisor && !B.Live.ready()) { this.nextAsk = t + 1; return; } this.nextAsk = t + 25; const os = this.options(); this.asking = true;
      const got = a => { this.asking = false; if (!a || this.w.over) return; const x = os.find(y => y.id === a.pick); if (x) this.advice = { run: x.run, t: this.w.t }; if (a.text) { this.lastSay = this.w.t + 4; this.ev.emit('say', { mood: a.mood || 'smug', text: a.text, live: true }); } };
      let r; try { r = adv(this.brief(), os.map(({ id, name, where }) => ({ id, name, where })), this); } catch (e) { r = null; } if (r && r.then) r.then(got, () => { this.asking = false; }); else got(r);
    }
    /* ---------- everything it does goes through here ---------- */
    act(n, p = {}) {
      const w = this.w, h = p.host ? w.hosts[p.host] || null : null, wrong = w.stats.wrong; let x = p.name || p.user || p.domain || p.ip || p.kb || '', pr = null; if (n === 'killProc' && h) { pr = h.procs.get(+p.pid); x = pr ? pr.name : 'a process'; } if (n === 'quarantineFile') x = String(p.path).split('\\').pop(); if (n === 'mailQuarantine') x = (w.mail.find(m => m.id === p.id) || {}).subject || ''; if (/^task/.test(n)) x = String(p.path).split('\\').pop();
      const r = super.act(n, p); if (!r || !r.ok) return r; const hn = h ? h.name : '', bad = w.stats.wrong > wrong; const T = { killProc: ['kill', `Ended ${x} on ${hn}`], quarantineFile: ['file', `Quarantined ${x} on ${hn}`], blockDomain: ['block', `Blocked ${x}`], blockIp: ['block', `Blocked ${x}`], dnsFilter: ['dns', 'Switched on DNS tunnel inspection'], taskDelete: ['auto', `Deleted task ${x} on ${hn}`], svcDelete: ['auto', `Deleted service ${x} on ${hn}`], regDelete: ['auto', `Deleted autostart value ${x} on ${hn}`], wmiDelete: ['auto', `Removed WMI trigger ${x} on ${hn}`], userDisable: ['auto', `Disabled account ${x} on ${hn}`], resetCreds: ['creds', `Resetting the password of ${x}`], enableMfa: ['mfa', `Enforcing MFA for ${x}`], isolate: ['isolate', `Isolating ${hn}`], unisolate: ['release', `Reconnecting ${hn}`], reimage: ['reimage', `Rebuilding ${hn}`], patch: ['patch', `Installing ${x} on ${hn}`], mailQuarantine: ['mail', `Pulled "${x}" out of every inbox`], mailBlockSender: ['mailb', `Blocked sender ${p.sender}`], warnStaff: ['warn', 'Warning all staff'], honeypot: ['decoy', 'Building something'], honeyfile: ['decoy', `Placing something on ${hn}`], honeycred: ['decoy', `Placing something on ${hn}`], logoff: ['session', `Signed a remote session off ${hn}`], avOn: ['av', `Turned Defender back on on ${hn}`], avExclusionRemove: ['av', `Removed a Defender exclusion on ${hn}`], avTamper: ['avt', `Turned on Tamper Protection on ${hn}`], fwOn: ['fw', `Turned the firewall back on on ${hn}`], fwDelete: ['fw', `Deleted a firewall rule on ${hn}`], svcStart: ['log', `Restarted ${x} on ${hn}`], analyze: ['look', `${r.msg.replace(/…$/, '').replace(' (queued)', '')}${hn && !r.msg.includes(hn) ? ' on ' + hn : ''}`] }[n];
      if (T) { this.note(T[0], T[1] + (bad ? '. It was harmless' : ''), h && h.id); if (n === 'analyze') this.now = T[1]; if (bad) this.say('oops', {}, 0.9); else if (n === 'killProc' && h && (this.kills[h.id] = (this.kills[h.id] || 0) + 1) >= 3) this.say('again', { h: hn }, 0.7); else if (T[0] !== 'look') this.say(T[0], { h: hn || 'the network', x }, /isolate|reimage|patch|warn|dns|auto|av$/.test(T[0]) ? 0.85 : 0.5); }
      return r;
    }
    triage(a) { this.now = `Reading: ${a.title}`; return super.triage(a); }
    sweep(h, f) { if (!f && this.rs.chance(0.75 * (1 - this.alarm))) { if (h && h.online) this.now = `Glancing at ${h.name}`; return; } /* routine check on a quiet day: people skim */ if (h && h.online && h.id !== 'SOC-01') this.now = `Looking through ${h.name}`; return super.sweep(h, f); }
    readMail(m) { this.now = 'Reading the mail queue'; return super.readMail(m); }

    /* ---------- learning from what it found ---------- */
    /** Every confirmed technique changes the defences, once. */
    learn(r) {
      const t = r.tid, s = this.skill, w = this.w; this.found[t] = (this.found[t] || 0) + 1; const once = (k, p, fn, pr) => { if (this.fixed.has(k) || !this.rs.chance(U.clamp(p * (0.25 + s), 0, 0.97))) return; this.fixed.add(k); this.later(this.rs.float(3, 14 - 8 * s), pr || 70, fn); };
      const patch = (re, host) => { for (const h of w.hostList) if (h.online && (!host || h.id === host)) for (const m of h.missing) if (re.test(m.vector)) return this.act('patch', { host: h.id, kb: m.kb }); };
      if (/T1190|T1505\.003/.test(t)) once('web', 1, () => patch(/web/), 88); if (t === 'T1068') once('lpe' + r.host, 0.9, () => patch(/priv/, r.host), 80); if (t === 'T1210') once('smb', 1, () => patch(/smb/), 86);
      if (/T1566|T1204|T1534|T1218\.005/.test(t)) once('warn' + (this.fixed.has('warn1') ? 2 : 1), 0.8, () => this.act('warnStaff'), 62);
      if (/T1547|T1053|T1543|T1546/.test(t)) once('auto', 0.95, () => { this.say('hunt', {}, 0.7); for (const h of w.hostList) if (h.role !== 'honeypot') this.add(66, () => this.sweep(h, true)); }, 72);
      if (t === 'T1071.004') once('dns', 1, () => { if (!w.edge.dnsFilter) this.act('dnsFilter', { on: true }); }, 84);
      if (/T1133|T1110|T1621/.test(t)) once('mfa', 0.8, () => { for (const u of w.domain.users.values()) if (!u.service && u.sam !== 'analyst' && !(u.mfa && u.strong)) this.add(56, () => this.act('enableMfa', { user: u.sam })); }, 74);
      if (/T1021|T1550|T1047|T1569|T1570|T1210/.test(t) && s > 0.5) once('pot', 0.7, () => this.act('honeypot', {}), 64); if (/T1003/.test(t) && s > 0.65 && r.host) once('hc', 0.6, () => this.act('honeycred', { host: r.host }), 58); if (/T1039|T1135|T1074/.test(t) && s > 0.6) once('hf', 0.6, () => { const f = w.hosts['FS-01'] || (r.host && w.hosts[r.host]); if (f) this.act('honeyfile', { host: f.id }); }, 58);
      if (/T1685/.test(t) && r.host) once('tamper' + r.host, 0.9, () => { const h = w.hosts[r.host]; if (h && !h.av.tamper) this.act('avTamper', { host: r.host, on: true }); }, 78);
    }
    step(dt) { for (const id of this.extra) if (!this.w.hosts[id].isolated && !this.w.jobs.some(j => j.name === 'isolate')) this.extra.delete(id); this.heat *= Math.exp(-dt / 75); this.next += dt * 0.7 * (1 - this.alarm); this.consult(); super.step(dt); if (!this.w.jobs.length && !this.todo.length && this.busy < 0) this.now = 'Watching'; if (this.w.t - this.lastSay > 55 && this.w.t - this.lastAlert > 30) this.say('quiet', {}, 1); }
  }
  Defender.SAY = SAY; B.Defender = Defender;
})(typeof globalThis !== 'undefined' ? globalThis : window);
