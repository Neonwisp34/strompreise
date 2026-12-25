/* The player as the attacker. The same engine as cl4ude's (attacker.js, toolkit.js) with the planner switched off:
   the player picks from the moves that are possible right now, and gets a plain reason for those that are not.
   Everything is simulated state. Headless-safe: the console (js/red/*) and the test bots use only this interface. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, K = B.Kit, S32 = K.S32; const sam = u => String(u || '').split('\\').pop();
  const PACE = { careful: { dur: 1.3, noise: 0.45 }, normal: { dur: 1, noise: 1 }, fast: { dur: 0.72, noise: 1.8 } };
  const SLEEP = { fast: { every: 3, dur: 0.88 }, normal: { every: 5, dur: 1 }, slow: { every: 10, dur: 1.1 } };
  const KIND = { https: 'c2', alt: 'altport', dns: 'dns' };

  /* ================= moves only the player has: the planner does these on its own ================= */
  const MORE = [
    { id: 'stage', tid: 'T1105', phase: 'stealth', dur: [6, 9], plain: 'bring in a second implant',
      opts: a => a.linked().filter(i => i.form !== 'rat' && a.live().filter(x => x.host === i.host).length < 2).map(imp => ({ imp, key: imp.id })), title: c => `Fetches a second implant onto ${c.imp.host.name}`, start() { },
      done(a, k, c) { const im = a.spawnImplant(c.imp.host, { user: c.imp.user, integrity: c.imp.integrity, par: c.imp.proc, how: 'fetched over the open channel', tid: 'T1105' }); return im ? `${im.proc.name} (PID ${im.proc.pid}) runs next to the first one. Somebody has to find both.` : false; } },
    { id: 'channel', tid: 'T1008', phase: 'c2', dur: [3, 5], plain: 'switch a session to another channel',
      opts: a => a.linked().filter(i => !i.own).flatMap(imp => a.infra.filter(e => e !== imp.ep && a.epOk(e, imp.host, imp.proc)).map(ep => ({ imp, to2: ep, key: imp.id + ep.domain }))), title: c => `Moves ${c.imp.host.name} to ${c.to2.domain}`, start() { },
      done(a, k, c) { const i = c.imp; i.want = c.to2; if (i.conn) { i.host.closeConn(i.conn); a.w.removed(i.conn, 'red'); i.conn = null; } i.linked = false; i.retry = 0; return `Next call home goes to ${c.to2.domain}. A block on the old name no longer hurts.`; } }
  ];

  /* ================= why a move is not possible right now ================= */
  const live = a => a.linked().length ? '' : 'Needs a live session. Get in first.';
  const adm = a => live(a) || (a.linked().some(i => i.lvl >= 2) ? '' : 'Needs administrator rights. Raise your privileges on a machine first.');
  const once = 'Already done. The answer will not change.';
  const per = lvl => (a, d) => (lvl >= 2 ? adm(a) : live(a)) || 'Already in place on every machine where it would work.';
  const lat = (a, port, what) => live(a) || (a.known.hosts.size < 2 ? 'You do not know any other machine yet. List them first (T1018).' : '') || (a.creds.some(c => a.credOk(c)) ? '' : 'Needs a stolen password or hash.') || what || 'None of your stolen accounts is an administrator on a machine you do not have yet.';
  const obj = (a, ...o) => o.includes(a.objective) ? '' : 'Not part of this job.';
  const WHY = {
    phish: a => a.pendingMail().length ? 'A mail is on its way. Wait for the reader.' : a.phishLeft <= 0 ? 'No attempts left. The next mail would go straight to the bin.' : !a.ep(null) ? 'Every server you own is blocked. Rent a new one.' : a.busy('entry') ? 'You are already working on a way in.' : 'Everybody you could write to is already yours, isolated or signed off.',
    web: a => { const h = a.w.hosts['WEB-01']; return !h ? 'This network has no public web server.' : a.on(h) ? 'You are already on it.' : !h.online || h.isolated ? 'WEB-01 does not answer.' : !a.vuln(h, /web/) ? 'The portal is fully patched. This door is closed.' : 'Every server you own is blocked. Rent a new one.'; },
    extspray: a => a.vpnCred() ? 'You already hold a password that works at the gateway.' : !a.k.dc ? 'There is no gateway to try passwords on.' : !a.vpnUsers().length ? 'Everybody uses MFA now.' : a.did('extspray') >= 2 ? 'You have tried the common passwords. Nobody else uses them.' : 'Every server you own is blocked.',
    vpn: a => a.creds.some(c => c.type === 'password' && !c.local && a.credOk(c)) ? 'Nobody whose password you hold can sign in from outside: MFA, a service account, or you are on their machine already.' : 'Needs a stolen password. A hash does not open this door.',
    mfa: a => 'Needs the stolen password of somebody who uses MFA.',
    supply: a => a.did('supply') ? 'The tampered update is out. The supplier noticed.' : 'No machine here runs the supplier\'s software.',
    iphish: a => live(a) || (a.did('iphish') >= 2 ? 'Two odd mails from colleagues are enough. A third one gets reported.' : a.pendingMail().length ? 'A mail is on its way. Wait for the reader.' : 'Nobody left to write to.'),
    portscan: a => live(a) || (a.did('portscan') ? once : 'Too few machines here to be worth a scan.'),
    uac: a => live(a) || (a.linked().some(i => i.lvl === 1) ? 'The users you are signed in as are not administrators, so there is no prompt to skip.' : 'You already run elevated.'),
    lpe: a => live(a) || (a.linked().every(i => i.lvl >= 3) ? 'You are SYSTEM already.' : a.linked().some(i => i.lvl < 3 && !a.known.sys.has(i.host.id)) ? 'Look up the missing updates first (T1082).' : 'No matching update is missing on the machines you are on.'),
    token: a => live(a) || (a.linked().some(i => i.lvl === 2) ? 'You already have SYSTEM there.' : 'Needs a session with administrator rights that is not SYSTEM yet.'),
    plantdll: a => live(a) || (a.linked().some(i => i.lvl === 1 && !a.known.sys.has(i.host.id)) ? 'Look the machine over first (T1082).' : 'Only useful with normal rights, on a machine with the inventory tool.'),
    runkey: per(1), task: per(1), service: per(2), wmi: per(2), ifeo: per(2), sethc: per(2), user: per(2), rat: a => adm(a) || 'One support tool is unusual. Two are a pattern.',
    webshell: a => a.w.hosts['WEB-01'] ? 'Needs a session on the web server.' : 'This network has no web server.',
    acctmanip: a => live(a) || (!a.daCred() ? 'Needs a domain administrator\'s credentials.' : a.did('acctmanip') ? once : 'Needs a second stolen account to promote.'),
    inject: a => live(a) || 'The sessions you have already live in a trusted process, or only just started.', timestomp: a => live(a) || 'No implant file left to backdate.', hide: a => live(a) || 'No implant file left to hide.', cleanup: a => live(a) || 'No used tools lying around.', stage: a => live(a) || 'Two implants on one machine are enough.', channel: a => live(a) || 'You have no second channel that works from there.',
    avoff: a => adm(a) || 'Already dealt with where you are administrator.', clearlog: a => adm(a) || 'Already cleared, or there is nothing in it worth clearing.', logoff: a => adm(a) || (a.did('logoff') ? 'You have done that once. A second silent machine would be shouting.' : 'Needs SYSTEM on a machine that matters for the job.'), fwopen: a => adm(a) || 'Nothing left to open.', wdigest: a => adm(a) || once,
    lsass: a => adm(a) || 'Nobody new is signed in on the machines you control.', sam: a => adm(a) || 'You already have the local hashes.', browser: a => live(a) || 'No saved passwords left to read.', files: a => live(a) || 'You have searched everything you can read.',
    roast: a => live(a) || (!a.k.dc ? 'This network has no domain controller.' : !a.known.admins ? 'Find out which accounts exist first (T1087.002).' : 'No service account left to ask for.'), spray: a => live(a) || (!a.k.dc ? 'This network has no domain controller.' : 'You have tried that already.'),
    smbexec: a => lat(a), winrm: a => lat(a, 5985, a.creds.some(c => c.type === 'password' && !c.local && a.credOk(c)) ? '' : 'Needs a real password, not a hash.'), wmiexec: a => lat(a), rdp: a => lat(a, 3389, a.creds.some(c => c.type === 'password' && a.credOk(c)) ? 'No server left that your passwords open.' : 'Needs a real password, not a hash.'), smbrce: a => live(a) || (a.known.hosts.size < 2 ? 'You do not know any other machine yet. List them first (T1018).' : 'Every machine you know has the update for this.'),
    collect: a => obj(a, 'exfil') || live(a) || (a.loot ? 'You already have the documents.' : a.w.hosts['FS-01'] && !a.known.shares ? 'Find out where the documents are first (T1135).' : 'No documents within reach of your sessions.'), mail: a => obj(a, 'mailtheft') || live(a) || (a.loot ? 'You have the mailboxes.' : 'No unread mailbox on the machines you are on. Get onto another workstation.'),
    archive: a => obj(a, 'exfil', 'mailtheft') || (a.loot ? a.loot.stage === 'packed' ? 'Already packed.' : 'Needs a session on the machine that holds the loot.' : 'Nothing collected yet.'), c2: a => a.loot && a.loot.stage === 'packed' && a.linked().some(i => i.host === a.loot.h && i.conn && i.conn.tunnel) ? 'DNS lookups are far too slow for an archive. Get a web channel to that machine first.' : up(a), cloud: a => up(a), ftp: a => up(a),
    killbackup: a => obj(a, 'ransomware', 'wipe') || (!a.w.hosts['BK-01'] ? 'This network has no backup server. Lucky you, unlucky them.' : a.w.hosts['BK-01'].backupsGone ? 'The backups are gone.' : 'Needs administrator rights on BK-01.'), shadow: a => obj(a, 'ransomware', 'wipe') || 'Needs administrator rights on a machine that is a target.', svcstop: a => obj(a, 'ransomware', 'wipe') || 'Needs administrator rights on a target with running services.',
    encrypt: a => obj(a, 'ransomware') || (a.w.hosts['FS-01'] ? 'Needs administrator rights on FS-01, where the files are.' : 'Needs a session on a workstation with documents.'), dcsync: a => obj(a, 'domain', 'wipe', 'ransomware') || live(a) || (a.daCred() ? 'DC-01 cannot be reached from your sessions.' : 'Needs a domain administrator\'s credentials.'), ntds: a => obj(a, 'domain') || 'Needs administrator rights on DC-01 itself.',
    lockout: a => obj(a, 'wipe') || (a.daCred() ? 'Already done, or you would lock yourself out.' : 'Needs a domain administrator\'s credentials.'), wipe: a => obj(a, 'wipe') || adm(a) || 'Needs administrator rights on another server. Do not saw off the only branch you sit on.', miner: a => obj(a, 'miner') || live(a) || 'Already mining there, or the pool is blocked.'
  };
  const up = a => obj(a, 'exfil', 'mailtheft') || (!a.loot ? 'Nothing collected yet.' : a.loot.stage !== 'packed' ? 'Pack it first (T1560.001).' : a.busy('exfil') ? 'An upload is running.' : 'That way out is blocked, or you have no session where the archive is.');
  for (const id of ['whoami', 'sysinfo', 'avcheck', 'hosts', 'admins', 'shares']) WHY[id] = a => live(a) || once;

  /* The order in which the toolkit is shown: the order of an intrusion. */
  const GROUPS = [['entry', 'Get in', 'Initial Access'], ['discovery', 'Look around', 'Discovery'], ['persist', 'Stay', 'Persistence'], ['privesc', 'Gain rights', 'Privilege Escalation'], ['creds', 'Steal credentials', 'Credential Access'], ['lateral', 'Move', 'Lateral Movement'], ['stealth', 'Hide', 'Stealth'], ['c2', 'Channels', 'Command and Control'], ['impair', 'Blind the defender', 'Defense Impairment'], ['collect', 'Collect', 'Collection'], ['exfil', 'Get it out', 'Exfiltration'], ['impact', 'Do damage', 'Impact']];
  /* Choices inside a technique. mod = range module that has to be cleared for the choice, if it is not the technique's own. */
  const PICKS = {
    lsass: [{ id: 'tool', label: 'Own tool', note: 'Easy to use. Antivirus knows the kind.' }, { id: 'lol', label: 'Built-in Windows library', note: 'Nothing new on disk for antivirus to catch.', mod: 'rundll' }],
    runkey: [{ id: 'user', label: 'This user', note: 'Needs no special rights.' }, { id: 'machine', label: 'Whole machine', note: 'Needs administrator rights. Starts for everybody.', when: c => c.imp.lvl >= 2 }]
  };
  const FORMS = [{ id: 'exe', label: 'Program file', tid: 'T1105', mod: null, note: 'Simple and reliable. A file on disk that antivirus can scan.' }, { id: 'ps', label: 'PowerShell, in memory', tid: 'T1059.001', mod: 'ps', note: 'No file at all, but hidden PowerShell attracts attention.' }, { id: 'rundll', label: 'DLL through rundll32', tid: 'T1218.011', mod: 'rundll', note: 'The process is Microsoft\'s, the library is yours.' }, { id: 'sideload', label: 'Side-loaded into a signed program', tid: 'T1574.001', mod: 'sideload', note: 'The quietest build. Leaves a whole folder behind.' }];
  /* Sender domains of the phishing desk: how well they pass at a glance. */
  const PASS = { 'haiden.example': 0.1, 'halclen.example': 0.1, 'haldenn.example': 0.06, 'ha1den.example': 0.02, 'hald-en.example': 0, 'halden-portal.example': 0.04, 'halden-helpdesk.example': 0.05, 'halden-docs.example': 0.04, 'rheinkai-billing.example': 0.06, 'rheinkai-invoices.example': 0.06, 'rheinkal.example': 0.08 };
  const VARIANTS = [{ id: 'macro', tid: 'T1566.001', name: 'Document with a macro', note: 'The reader has to click "Enable Content".', click: 0, gate: 0.05 }, { id: 'exe', tid: 'T1566.001', name: 'Program dressed as a document', note: 'Runs at once, but looks odd to a careful reader.', click: -0.06, gate: 0.14 }, { id: 'hta', tid: 'T1566.001', name: 'Web form that is a program', note: 'Opens through a signed Windows tool.', click: -0.02, gate: 0.08 }, { id: 'link', tid: 'T1566.002', name: 'Link to a download', note: 'No attachment to scan. One more click for the reader.', click: -0.04, gate: -0.08 }, { id: 'clickfix', tid: 'T1566.002', name: 'Fake "prove you are human" page', note: 'The reader runs the command for you.', click: 0.02, gate: -0.12 }, { id: 'harvest', tid: 'T1566.002', name: 'Fake sign-in page', note: 'No malware. You get a password, not a session.', click: 0.05, gate: -0.12 }];

  class Player extends B.Attacker {
    /** cfg: skill (quality of your tools), objective, entry:[move ids], infra:{domains,phish,fresh}, ops, trained:Set of module ids or null for everything, training:bool */
    constructor(world, cfg) {
      super(world, Object.assign({ skill: 0.56, stealth: 0.45, noise: 0.95, speed: 1, ops: 2, taunt: 0, adapt: 0.7, entry: ['phish'] }, cfg)); const c = this.cfg;
      this.isPlayer = true; this.trained = c.trained || null; this.training = !!c.training; this.fresh = (c.infra || {}).fresh === undefined ? 1 : c.infra.fresh; this.doorsOpen = new Set(c.doors || ['phish', 'web', 'extspray', 'vpn', 'mfa']);
      this.profile = { form: 'exe', loader: 'file', names: 'plain', sleep: 'normal', channel: 'auto', pace: 'normal' }; this.choice = {}; this.story = []; this.sessionsLost = 0; this.reentry = 0; this.compose = null; this._cur = null; this.base = this.speed; this.warned = {};
      const k = this.k, tell = k.tell, av = k.avStops, spot = k.spot, pick = k.pickName, me = this;
      /* How loud a step is depends on the pace chosen for it and on how ordinary the names look. */
      k.tell = function (p, ...r) { if (p >= 1) return tell.call(k, p, ...r); if (me.training) return tell.call(k, 1, ...r); const f = PACE[(me._cur && me._cur.pace) || me.profile.pace].noise * me.looks(); return tell.call(k, Math.min(0.99, p * f), ...r); };
      k.avStops = function (...x) { return me.training ? false : av.apply(k, x); };
      const named = f => function (...x) { const s = me.skill; me.skill = me.profile.names === 'masq' ? Math.max(s, 0.5) : 0.2; try { return f.apply(k, x); } finally { me.skill = s; } }; k.spot = named(spot); k.pickName = named(pick);
      this.ev.on('killed', () => this.sessionsLost++);
    }
    /** How ordinary the names of the current step look. A typed name counts for itself, but blending in has to be learned first. */
    looks() { const c = this._cur && this._cur.c; if (c && c.nm) return c.look < 0 ? 1.4 : c.look > 0 && !this.needs('names', 'masq') ? 0.8 : 1.05; return this.profile.names === 'masq' ? 0.8 : 1.05; }
    /** Staff who were warned click less. */
    get aware() { return this.w.aware || 0; }
    /* ---------- the planner is off ---------- */
    think() { } urgency() { return 0; } hurry() { return false; } prep() { return true; } stepStranded() { } prepareVictims() { super.prepareVictims(); }
    entryAllowed() { return true; }
    knows(what, id, tid, h) { const v = this.known[what]; return v instanceof Set ? v.has(h.id) : !!v; }
    /** Choices inside techniques. toolkit.js asks here instead of rolling dice. */
    pick(id, c) { if (id === 'loader') return this.profile.loader; const o = PICKS[id]; const want = c && c.opt || this.choice[id]; return o && o.some(x => x.id === want) ? want : o ? o[0].id : null; }
    has(mod) { return !mod || !this.trained || (Array.isArray(mod) ? mod.every(m => this.trained.has(m)) : this.trained.has(mod)); }
    /** Workshop setting: the module it needs, or null when it may be used. */
    needs(key, value) { const m = B.Range ? B.Range.profMod(key, value) : null; return this.has(m) ? null : [].concat(m).find(x => !this.trained.has(x)); }

    /* ---------- channels ---------- */
    epOk(e, host, proc) { return host ? !this.w.egress(host, { ip: e.ip, domain: e.domain, port: e.port, tunnel: e.tunnel, proc }) && (this.has(KIND[e.kind]) || e.kind === 'https') : !(this.w.ipBlocked(e.ip) || this.w.domainBlocked(e.domain) || e.tunnel && this.w.edge.dnsFilter); }
    ep(host, proc) { if (!this.profile) return super.ep(host, proc); const im = proc && this.implants.find(i => i.proc === proc), want = im && im.want, pref = this.profile.channel; const l = this.infra.slice().sort((a, b) => (b === want) - (a === want) || (b.kind === pref) - (a.kind === pref)); for (const e of l) if (this.epOk(e, host, proc) && (host || e.kind !== 'dns')) return e; return null; }
    dial(i, ep) { super.dial(i, ep); const s = SLEEP[i.sleep || this.profile.sleep]; i.every = i.own ? 7 : s.every; if (i.conn && i.conn.beacon) i.conn.beacon.every = i.every; i.next = i.every; }
    setSleep(v) { this.profile.sleep = v; for (const i of this.implants) if (!i.own) { i.every = SLEEP[v].every; if (i.conn && i.conn.beacon) i.conn.beacon.every = i.every; i.next = Math.min(i.next, i.every); } }
    /** A new server on a new name. Costs time and one of few chances. */
    rent() { if (this.fresh <= 0) return { ok: false, msg: 'No budget left for another server.' }; if (this.renting) return { ok: false, msg: 'Already being set up.' }; this.fresh--; this.renting = this.w.t + (this.training ? 3 : 10); this.after(this.renting - this.w.t, () => { this.renting = 0; this.freshInfra(); this.em('rented', { ep: this.infra[this.infra.length - 1] }); }); return { ok: true, msg: 'Setting up a new server. Ten seconds.' }; }

    /* ---------- credentials for the gateway: prefer a machine you are not on yet ---------- */
    vpnCred() { const ok = this.creds.filter(c => c.type === 'password' && !c.local && !c.canary && this.credOk(c) && this.vpnUsers().some(u => u.sam === sam(c.user))); return ok.find(c => { const h = this.deskOf(c.user); return h && !this.on(h) && !h.isolated && h.online; }) || ok[0] || null; }

    /* ================= the menu ================= */
    static defs() { return B.Arsenal.concat(MORE); }
    def(id) { return Player.defs().find(d => d.id === id) || null; }
    /** Which range module clears this context. */
    modOf(d, c) { if (!B.Range) return null; return B.Range.modFor(d, c); }
    /** Everything the player could try with d now: {d, c, tid, mod, locked}. */
    contexts(d) { let l; if (d.phase === 'entry' && !this.doorsOpen.has(d.id) || d.id === 'mfa' && !this.doorsOpen.has('mfa')) return []; l = d.opts(this, this.k); const out = []; for (const c of l) { const tid = c.tid || d.tid; if (this.ops.some(o => o.def.id === d.id && (o.c.key || '') === (c.key || ''))) continue; const mod = this.modOf(d, c); out.push({ d, c, tid, mod, locked: !this.has(mod) }); } return out; }
    /** state: ready | running | locked (train first) | no (with a reason) */
    look(d) { const x = this.contexts(d), run = this.ops.filter(o => o.def.id === d.id), open = x.filter(y => !y.locked); const gate = B.Range ? B.Range.modsOf(d.id) : []; const cleared = !gate.length || gate.some(m => this.has(m)); let why = ''; if (!open.length) why = !cleared ? 'Not cleared yet. Practise it on the range first.' : (d.phase === 'entry' || d.id === 'mfa') && !this.doorsOpen.has(d.id) ? 'Not an option on this job.' : x.length ? 'You can do this only in a variant you have not practised yet.' : run.length ? 'Running.' : (WHY[d.id] ? WHY[d.id](this, d) : '') || 'Nothing left to do with it here.'; return { d, id: d.id, tid: d.tid, ctx: open, all: x, running: run, state: open.length ? 'ready' : run.length ? 'running' : !cleared || x.length ? 'locked' : 'no', why }; }
    menu() { const D = Player.defs(); return GROUPS.map(([id, name, tactic]) => ({ id, name, tactic, moves: D.filter(d => (d.id === 'mfa' ? 'entry' : d.phase) === id).map(d => this.look(d)) })).filter(g => g.moves.length); }
    slots() { return Math.max(0, this.nOps - this.ops.length); }
    /** Start a move. o:{pace, opt, compose}. Returns {ok, msg, op}. */
    launch(x, o = {}) {
      if (this.w.over || this.evicted) return { ok: false, msg: 'It is over.' }; if (this.ops.length >= this.nOps) return { ok: false, msg: `You have ${this.nOps} hands. Both are busy.` }; if (x.locked) return { ok: false, msg: 'Not cleared yet. Practise it on the range first.' };
      const now = this.contexts(x.d).find(y => (y.c.key || '') === (x.c.key || '') && y.tid === x.tid && (!x.c.imp || y.c.imp === x.c.imp) && (!x.c.variant || y.c.variant.id === x.c.variant.id)); if (!now) return { ok: false, msg: this.look(x.d).why || 'That is no longer possible.' };
      const d = x.d, me = this, c = Object.assign({}, now.c); if (o.opt) c.opt = o.opt; if (o.typed) c.typed = o.typed; if (o.sc) c.sc = o.sc; if (o.nm) { c.nm = o.nm; c.look = o.look || 0; } if (d.id === 'phish') { const m = this.checkCompose(o.compose, c.variant); if (!m.ok) return m; c.mail = m.mail; }
      const pace = PACE[o.pace] ? o.pace : this.profile.pace; const wrap = n => d[n] && function (a, k, cc, op, dt) { const p = me._cur, n0 = me._pace; me._cur = op; try { return d[n].call(d, a, k, cc, op, dt); } finally { me._cur = p; me._pace = n0; } };
      const def = Object.assign({}, d, { start: (a, k, cc, op) => { op.pace = pace; return wrap('start')(a, k, cc, op); }, done: (a, k, cc, op) => { const r = wrap('done')(a, k, cc, op); op.result = r; return r; } }); if (d.tick) def.tick = wrap('tick');
      this.speed = this.base * (this.training ? 1.7 : 1) / PACE[pace].dur / SLEEP[this.profile.sleep].dur; const n = this.ops.length; try { this.begin(def, c, now.tid); } finally { this.speed = this.base; } const op = this.ops[n]; if (op) op.pace = pace; return { ok: true, msg: op ? op.title : 'Stopped before it began.', op: op || null };
    }
    /** Pull out of a running move. */
    stop(op) { if (!op.live) return false; this.close(op); this.act(op.def.tid, op.h, 'fail', op.title); this.w.log({ side: 'red', host: op.h ? op.h.id : null, tid: op.def.tid, title: op.title + ': called off', detail: 'You stopped it yourself.', evid: op.evid.slice(0, 6), phase: 'fail' }); this.em('foiled', { op, why: 'self', tid: op.def.tid, h: op.h }); return true; }
    after(s, fn) { const cur = this._cur; super.after(s, cur ? () => { const p = this._cur; this._cur = cur; try { fn(); } finally { this._cur = p; } } : fn); }

    /* ================= phishing desk ================= */
    phishVariants(internal) { if (internal) return super.phishVariants(true); return VARIANTS.filter(v => v.id !== 'harvest' || this.vpnUsers().length || !this.infra).map(v => Object.assign({}, v)); }
    static get VARIANTS() { return VARIANTS; }
    /** Stories that fit a kind of mail. own = written for one department, brings its own sender. */
    stories(v) { const P = (B.Emails || {}).phish || [], ext = t => ((t.attach && t.attach[0] || {}).name || t.attach && t.attach[0] || '').split('.').pop().toLowerCase(); return P.filter(t => { if (t.internal || t.kind === 'internal' || t.kind === 'mfa') return false; if (t.v) return t.v === v; if (t.kind === 'link') return v === 'link' && !/sign-in|login/i.test(t.links[0].bad) || v === 'harvest' && /sign-in|login/i.test(t.links[0].bad); if (t.kind === 'clickfix') return v === 'clickfix'; return ({ macro: /docm|xlsm/, exe: /exe|zip|iso/, hta: /hta/ }[v] || /^$/).test(ext(t)); }).map(t => ({ t, id: P.indexOf(t), subject: t.subject.replace(/\{\w+\}/g, m => ({ '{ref}': 'HP-20418', '{ship}': 'HPL-530117', '{full}': 'Your name' }[m] || '…')), dept: t.v ? null : t.dept === 'any' ? null : t.dept, own: !t.v, q: t.diff === undefined ? 0.4 : t.diff })); }
    /** Chance of a click, and what it is made of. m:{to, v, story, lure} */
    odds(m) {
      const h = this.w.hosts[m.to], u = h && this.w.du(h.user), s = this.stories(m.v).find(x => x.id === m.story), v = VARIANTS.find(x => x.id === m.v), l = this.lures[m.lure || 0]; if (!u || !s || !v) return null; const parts = [['A tired person at a desk', 0.5]];
      parts.push(['How well the story is told', +(0.42 * (s.q - 0.25)).toFixed(2)]); if (s.dept) parts.push(s.dept === u.dept ? ['Written for this department', 0.2] : [`A ${s.dept} story for somebody in ${u.dept}`, -0.3]); if (!s.own) parts.push([`Sender ${l.domain}`, (PASS[l.domain] || 0.03) - 0.02]); if (v.click) parts.push([v.name, v.click]);
      const n = this.tried(u.sam); if (n) parts.push(['They have had one of these before', -0.1 * n]); if (this.usedTpl.has(s.t)) parts.push(['The same story again', -0.2]); if (this.aware) parts.push(['Staff were warned', -this.aware]); const p = U.clamp(parts.reduce((a, x) => a + x[1], 0), 0.06, 0.94); return { p, parts, gate: U.clamp(0.52 - 0.45 * s.q + v.gate, 0.08, 0.8) };
    }
    tried(s) { return (this.mailed || {})[s] || 0; }
    checkCompose(m, v) { if (!m) return { ok: false, msg: 'Write the mail first.' }; const h = this.w.hosts[m.to]; if (!h || !this.phishTargets().includes(h)) return { ok: false, msg: 'That person cannot be reached.' }; if (m.v !== v.id) return { ok: false, msg: 'Pick the kind of mail again.' }; const o = this.odds(m); if (!o) return { ok: false, msg: 'Pick a story.' }; return { ok: true, mail: Object.assign({}, m, { odds: o }) }; }
    /** What the mail will look like. Built with a throwaway random stream so that looking costs nothing. */
    preview(m) { const h = this.w.hosts[m.to], u = h && this.w.du(h.user), s = this.stories(m.v).find(x => x.id === m.story); if (!u || !s) return null; const fake = { r: U.rng(this.w.seed + s.id), w: { c2: [{ domain: s.t.domain }], du: x => this.w.du(x) }, lures: this.lures }; return this.make(fake, s.t, h, u, this.lures[m.lure || 0]); }
    make(a, t, h, u, lure) { return t.v ? B.Phish.fill(t, a, h, u, lure, null) : B.Phish.real(a, t, u); }
    sendPhish(v, internal) {
      if (internal) { const r = super.sendPhish(v, internal), p = this.pend[this.pend.length - 1]; if (p) p.odds = U.clamp(0.85 - this.aware, 0.2, 0.9); return r; }
      const m = this._cur.c.mail, h = this.w.hosts[m.to], u = this.w.du(h.user), s = this.stories(m.v).find(x => x.id === m.story), lure = this.lures[m.lure || 0]; if (!this.phishTargets().includes(h)) return false; this.phishLeft--; this.count('phishsent'); (this.mailed = this.mailed || {})[u.sam] = this.tried(u.sam) + 1;
      const mail = Object.assign({ id: B.mailId(this.w), t: this.w.now(), read: false, quarantined: false, attach: [], links: [], camp: 'c' + this.r.hex(6), _mal: null }, this.make(this, s.t, h, u, lure)); this.usedTpl.add(s.t); if (!s.own) this.exposed(lure); this.w.mail.push(mail);
      this.k.plant('mail', null, mail.id, v.tid, `Phishing mail to ${u.full} carrying ${v.id === 'harvest' ? 'a fake sign-in page' : v.tid === 'T1566.002' ? 'a malicious link' : 'a malicious attachment'}`, 'Purge it from all mailboxes and block the sender.', mail); this.w.em.emit('mail', { m: mail, what: 'new' }); this.k.note(`Mail to ${h.user}: "${mail.subject}"`);
      this.pend.push({ m: mail, host: h, v, at: this.w.t + (this.training ? 3 : this.r.float(8, 16)), odds: m.odds.p, sure: true }); this.k.tell(m.odds.gate, 'medium', null, v.tid, 'Suspicious mail delivered', `"${mail.subject}" to ${h.user}@halden.example failed sender checks and still landed in the inbox.`, { kind: 'mail', ref: mail.id }, 'Mail gateway'); this.em('phish', { user: h.user }); return `"${mail.subject}" went to ${u.full}.`;
    }
    stepMail() {
      for (const p of this.pend) {
        if (p.done || this.w.t < p.at) continue; p.done = true; const u = this.w.du(p.host.user); if (p.m.quarantined || this.senderBlocked(p.m)) { this.em('nomail', { p, why: 'purged' }); continue; } if (!p.host.online || p.host.isolated) { this.em('nomail', { p, why: 'offline' }); continue; } p.m.read = true; this.w.em.emit('mail', { m: p.m, what: 'open' });
        if (this.on(p.host) || !this.training && !this.r.chance(p.odds === undefined ? 0.7 : p.odds)) { const rep = !this.on(p.host) && this.r.chance(0.5 + this.aware); this.w.log({ side: 'env', host: p.host.id, title: `${u.full} reads "${p.m.subject}" and ${rep ? 'reports it' : 'deletes it'}`, detail: 'No click.' }); if (rep) this.after(3, () => this.w.alert({ sev: 'medium', host: p.host.id, tid: p.v.tid === 'T1534' ? 'T1534' : p.v.tid, title: `Mail reported by ${u.full}`, detail: `"${p.m.subject}" looked wrong to the reader.`, source: 'User report', ref: { kind: 'mail', ref: p.m.id } })); this.em('noclick', { p, rep, user: u }); continue; }
        this.detonate(p);
      }
    }

    /* ================= implants as the workshop built them ================= */
    spawnImplant(h, o) { if (!o.form) o = Object.assign({}, o, { form: this.profile.form }); if (o.form === 'same') o = Object.assign({}, o, { form: this.profile.form !== 'exe' ? this.profile.form : o.reuse && o.reuse.file && o.reuse.form === 'exe' && h.fs.exists(o.reuse.file) ? 'copy' : 'exe' }); return super.spawnImplant(h, o); }

    /* ================= am I still in? ================= */
    canEnter() { if (this.w.over) return false; for (const d of Player.defs()) if (d.phase === 'entry' || d.id === 'mfa') if (this.contexts(d).some(x => !x.locked)) return true; return !!this.renting || this.fresh > 0 && !this.ep(null) && this.phishLeft > 0; }
    presence() { const p = super.presence(); if (p !== 'implant' && p !== 'persistence') return p; if (this.ep(null) || this.fresh > 0 || this.renting || this.ops.some(o => o.def.auto) || this.implants.some(i => i.own && i.alive() && !this.w.egress(i.host, i.own)) || this.live().some(i => i.linked)) return p; return null; /* everything you own is blocked and there is no money for more */ }
    checkObjective(op) { if (!this.training) super.checkObjective(op); }
    checkEvicted(dt) { if (!this.training) super.checkEvicted(dt); }
    step(dt) { if (this.training) this.w.shift = this.w.t + 900; super.step(dt); }

    /* ================= what it cost ================= */
    /** 0..100: how much the defender has in hand against you. */
    exposure() { const w = this.w, W = { critical: 24, high: 14, medium: 7, low: 2, info: 0 }; let v = 0; for (const a of w.alerts) if (this.mine(a)) v += (W[a.sev] || 0) * Math.exp(-(w.t - a.t) / 130) * (a.status === 'new' ? 1 : 0.8); for (const a of this.arts) if (a.gone === null && a.analyzed !== null) v += 9; return U.clamp(v, 0, 100); }
    mine(a) { return !a.fp && a.source !== 'Ambient'; }
    /** Score from the attacker's side. */
    tally() {
      const w = this.w, o = w.over || {}, won = o.win === false, r = w.result(), used = r.used, seen = r.detected.length, al = w.alerts.filter(a => this.mine(a)).length, unseen = used.length - seen, left = Math.max(0, 1 - (o.t || w.t) / w.shift), share = used.length ? unseen / used.length : 0, self = o.kind === 'business' && !(/wipe|ransomware/.test(this.objective) && w.hostList.some(h => h.wiped || h.encrypted));
      const parts = [[self ? 'They shut themselves down' : won ? 'Objective completed' : 'Objective missed', won ? self ? 900 : 1500 : Math.round(this.progress() * 500)], ['Techniques nobody noticed', unseen * 60], ['Techniques used', Math.min(15, used.length) * 20], ['Time left', won ? Math.round(left * 700) : 0], ['Alerts you caused', -Math.min(600, al * 25)], ['Sessions lost', -Math.min(400, this.sessionsLost * 40)]];
      const score = Math.max(0, parts.reduce((a, p) => a + p[1], 0)); let grade = 'F'; if (won) { const q = 40 + 38 * share + 16 * left - Math.min(18, this.sessionsLost * 3) - Math.min(16, al * 0.7) - (self ? 14 : 0); grade = q >= 78 ? 'S' : q >= 66 ? 'A' : q >= 54 ? 'B' : q >= 42 ? 'C' : 'D'; }
      return { won, score, grade, parts, used, detected: r.detected, missed: r.missed, coverage: r.coverage, alerts: al };
    }
  }
  Object.assign(Player, { PACE, SLEEP, FORMS, PICKS, GROUPS, WHY, MORE }); B.Player = Player;
})(typeof globalThis !== 'undefined' ? globalThis : window);
