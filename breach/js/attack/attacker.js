/* cl4ude, the attacker. A goal-directed planner over real simulation state.
   Each tick: keep C2 alive → fire surviving persistence → deliver mail → advance running operations → choose new ones →
   check objective and eviction. There is no script: an action runs only if its preconditions hold in the world right now,
   and it dies if the player removes something it needs. Techniques live in toolkit.js (B.Arsenal). */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, K = B.Kit, S32 = K.S32, PS = K.PS, RANK = K.RANK;
  const sam = u => String(u).split('\\').pop();
  const ALWAYS = new Set(['T1204.002', 'T1071.001', 'T1105', 'T1059.001', 'T1059.003', 'T1078.002']);
  /* Channel names are drawn fresh for every match, so blocking them needs evidence and not a good memory. */
  const C2_A = 'cdn sync telemetry static img api update assets portal beacon edge media metrics content delivery status'.split(' '), C2_B = 'statmetrics edgecache relay fontlib loadbalance shiptrack channel mirror widgets weather pixelhub gateway insights render packets libraries'.split(' ');
  const LURES = [{ d: 'haiden', why: 'haiden.example, with an i instead of the l in halden.example' }, { d: 'halden-portal', why: 'halden-portal.example is not a company domain' }, { d: 'ha1den', why: 'ha1den.example, with a digit 1 instead of the l' }, { d: 'rheinkai-billing', why: 'the real carrier writes from rheinkai.example' }, { d: 'halclen', why: 'halclen.example, with cl instead of d' }, { d: 'hald-en', why: 'hald-en.example, with a hyphen nobody ordered' }, { d: 'haldenn', why: 'haldenn.example, with one n too many' }, { d: 'halden-helpdesk', why: 'halden-helpdesk.example is not a company domain' }, { d: 'halden-docs', why: 'halden-docs.example is not a company domain' }, { d: 'rheinkal', why: 'rheinkal.example, with an l instead of the last i' }, { d: 'rheinkai-invoices', why: 'the real carrier writes from rheinkai.example' }, { d: 'haIden', why: 'haIden.example, with a capital i instead of the l' }];
  /* Entry names used by levels → technique. */
  const ENTRY = { phish: 'T1566.001', 'phish-attachment': 'T1566.001', link: 'T1566.002', 'phish-link': 'T1566.002', clickfix: 'T1566.002', web: 'T1190', 'web-exploit': 'T1190', vpn: 'T1133', 'vpn-creds': 'T1133', spray: 'T1133', 'mfa-fatigue': 'T1621', supply: 'T1195.002', 'supply-chain': 'T1195.002', 'T1110.003': 'T1133', 'T1078.002': 'T1133', T1566: 'T1566.001' };
  /* Operator tempo: seconds of thinking between two actions, before skill and speed. The most important pacing knob. */
  const THINK = 10.5;
  /* Share of the shift that passes before anything loud happens (unless the attacker is in a hurry). */
  const DWELL = 0.26;
  /* An eviction before this share of the shift is answered with up to two free new attempts and, if needed, a fresh domain. */
  const SECOND_WIND = 0.38;
  const OBJ_NAME = { ransomware: 'encrypt the file shares', exfil: 'steal the company documents', domain: 'take over the domain', wipe: 'destroy the servers', miner: 'mine on your hardware', mailtheft: 'steal the mailboxes' };
  /* What an objective needs is always in the attacker's repertoire, whatever the level allows otherwise. */
  const OBJ_TID = { ransomware: 'T1486 T1490 T1489 T1491.001', exfil: 'T1005 T1039 T1074.001 T1560.001 T1041', mailtheft: 'T1114.001 T1074.001 T1560.001 T1041', domain: 'T1003.006 T1003.003', wipe: 'T1485', miner: 'T1496.001' };
  /* Game seconds between losing an implant and each kind of persistence starting a new one. */
  const REVIVE = { task: [11, 20], service: [8, 15], rat: [9, 15], wmi: [18, 30], runkey: [26, 48], ifeo: [24, 50], webshell: [16, 30] };

  class Implant {
    constructor(a, o) { Object.assign(this, { a, id: 'i' + (++a._iid), linked: false, conn: null, ep: null, own: null, lostAt: null, retry: 0, next: 0, born: a.w.t, moved: false, stomped: false }, o); }
    get lvl() { return RANK[this.integrity] || 0; }
    alive() { return this.host.procs.get(this.proc.pid) === this.proc; }
    age() { return this.a.w.t - this.born; }
  }

  class Attacker {
    /** cfg: see docs/ARCHITECTURE.md. Extras: onEvicted(attacker) replaces world.finish on eviction (endless mode), targetSoc, tauntSeed. */
    constructor(world, cfg) {
      cfg = this.cfg = Object.assign({ skill: 0.4, speed: 1, noise: 0.5, adapt: 0.6, taunt: 0.6 }, cfg); this.w = this.world = world; this.t0 = world.t; if (world._red) world._red.dispose(); world._red = this; this.rng = this.r = U.rng((world.seed * 7919 + 101 + (cfg.wave || 0) * 65537) >>> 0);
      this.skill = U.clamp(cfg.skill, 0, 1); this.speed = cfg.speed || 1; this.stealth = cfg.stealth === undefined ? this.skill : cfg.stealth; this.noise = cfg.noise; this.adapt = cfg.adapt; this.nOps = cfg.ops || (this.skill > 0.7 ? 2 : 1);
      this.objective = this.pickObjective(cfg.objective); this.allow = cfg.allow && cfg.allow.length ? new Set(cfg.allow.concat(OBJ_TID[this.objective].split(' '))) : null; this.relaxed = false;
      this.k = new B.Kit(this); this.ev = new U.Emitter();
      this.roasted = new Set(); this.usedTpl = new Set(); this.implants = []; this.persist = []; this.creds = []; this.arts = []; this.ops = []; this.timers = []; this.tools = []; this.pend = []; this.miners = []; this.audit = [];
      this.used = {}; this.counts = {}; this.fails = {}; this.caught = {}; this.told = {}; this.onceSet = new Set(); this.usedNames = new Set(); this.burnHost = new Set(); this.wiped = new Set(); this.boxes = new Map(); this.loot = null;
      this.known = { hosts: new Set(), sess: new Set(), sys: new Set(), av: false, admins: false, shares: false };
      this.bonus = 0; this.regroup = 0; this.heat = 0; this.avLearn = 0; this.lost = 0; this.idle = 0; this.cool = this.r.float(1.5, 4); this.quietUntil = 0; this.incoming = 0; this.gotIn = false; this.paid = true; this.gone = 0; this.evicted = false; this.mined = 0; this._iid = 0; this.hint = null; this.advisor = null; this.script = (cfg.script || []).slice();
      this.weak = new Set(this.r.shuffle(['d.okafor', 'l.marchetti', 'r.nakamura']).slice(0, 2)); if (this.r.chance(0.35)) this.weak.add('t.brandt');
      this.setupInfra(cfg.infra || {}); this.prepareVictims(); this.listen(); world.systems.push(this); if (B.Taunts && cfg.taunt !== 0) this.taunts = new B.Taunts(this);
    }
    /** Endless mode: a new attacker replaces the old one, who stops acting and commenting. */
    dispose() { this.evicted = true; this.w.systems = this.w.systems.filter(s => s !== this && !(this.taunts && s.owner === this.taunts)); }
    /** Seconds since this attacker arrived, and the share of its time that is used up. */
    age() { return this.w.t - this.t0; }
    frac() { return this.age() / Math.max(60, this.w.shift - this.t0); }
    /** Has the reconnaissance for a decision been done? Always true if this attacker cannot or will not do it. */
    knows(what, id, tid, h) { if (!this.ok(tid) || this.hurry() || this.relaxed || this.failed(id) || this.did(id) >= 3) return true; const v = this.known[what]; return v instanceof Set ? v.has(h.id) : !!v; }
    em(name, data) { this.ev.emit(name, data || {}); }
    act(tid, h, phase, title) { this.w.em.emit('red:act', { tid, host: h ? h.id : null, phase, title }); }
    after(s, fn) { this.timers.push({ t: this.w.t + s, fn }); }
    count(k) { this.counts[k] = (this.counts[k] || 0) + 1; } did(k) { return this.counts[k] || 0; }
    fail(k) { this.fails[k] = (this.fails[k] || 0) + 1; } failed(k) { return this.fails[k] || 0; }
    ok(tid) { return !this.allow || this.relaxed || this.allow.has(tid) || ALWAYS.has(tid); }

    /* ================= setup ================= */
    /** An objective that this network cannot satisfy falls back to the closest one that it can. */
    pickObjective(o) { const H = this.w.hosts; if (!OBJ_NAME[o]) o = 'exfil'; if (o === 'domain' && !H['DC-01']) o = 'exfil'; if (o === 'wipe' && !this.w.hostList.some(h => /server|web|backup/.test(h.role))) o = 'ransomware'; return o; }
    c2Name() { const taken = this._names || (this._names = new Set()); let d; do d = `${this.r.pick(C2_A)}-${this.r.pick(C2_B)}${this.r.chance(0.3) ? this.r.int(2, 9) : ''}.example`; while (taken.has(d)); taken.add(d); return d; }
    /** From here on the defender could have noticed this address. Blocking it earlier is guessing. */
    exposed(ep) { if (ep) for (const c of this.w.c2) if (ep.domain && c.domain === ep.domain || ep.ip && c.ip === ep.ip) c.seen = true; }
    /** Something was blocked before it was ever used: the attacker simply registers another one. */
    replaceUnused(c) { const e = this.infra.concat(Object.values(this.extra)).find(x => x.domain === c.domain), l = this.lures.find(x => x.domain === c.domain); this.w.c2.splice(this.w.c2.indexOf(c), 1); if (e) { e.domain = e.kind === 'cloud' ? 'bucket-' + this.r.int(10, 99) + '.cloudcrate.example' : this.c2Name(); if (e.ip) { const p = e.ip.split('.').slice(0, 3).join('.'); do e.ip = p + '.' + this.r.int(150, 250); while (this.w.c2.some(x => x.ip === e.ip) || this.w.ipBlocked(e.ip)); } this.w.c2.push({ ip: e.ip, domain: e.domain, tid: e.tid }); } if (l) { const o = this.r.pick(LURES.filter(x => !this.w.domainBlocked(x.d.toLowerCase() + '.example') && !this.lures.some(y => y.domain === x.d.toLowerCase() + '.example'))); if (o) { l.domain = o.d.toLowerCase() + '.example'; l.why = o.why; this.w.c2.push({ ip: null, domain: l.domain, tid: 'T1566.002' }); } } }
    setupInfra(c) {
      const r = this.r, n = Array.isArray(c.domains) ? c.domains.length : c.domains || 3, names = Array.isArray(c.domains) ? c.domains : Array.from({ length: n }, () => this.c2Name()), ips = new Set();
      const ip = () => { let x; do x = r.chance(0.5) ? '203.0.113.' + r.int(205, 250) : '198.51.100.' + r.int(150, 250); while (ips.has(x)); ips.add(x); return x; };
      const dns = n >= 3 && this.ok('T1071.004') && (this.allow ? this.allow.has('T1071.004') : this.skill >= 0.45) && c.dns !== false; const alt = n >= 3 && this.skill < 0.8 && (!this.allow || this.allow.has('T1571'));
      this.infra = names.map((domain, i) => i === n - 1 && dns ? { domain, ip: null, port: 53, kind: 'dns', tid: 'T1071.004', tunnel: true } : i === 1 && alt ? { domain, ip: ip(), port: 8443, kind: 'alt', tid: 'T1071.001' } : { domain, ip: ip(), port: 443, kind: 'https', tid: 'T1071.001' });
      this.extra = { cloud: { domain: 'bucket-' + r.int(2, 9) + '.cloudcrate.example', ip: ip(), port: 443, kind: 'cloud', tid: 'T1567.002' }, ftp: { domain: 'drop.parcelmirror.example', ip: ip(), port: 21, kind: 'ftp', tid: 'T1048.003' }, pool: { domain: 'pool.gravelworks.example', ip: ip(), port: 3333, kind: 'pool', tid: 'T1496.001' }, relay: { domain: 'relay' + r.int(1, 9) + '.helpbeam.example', ip: ip(), port: 443, kind: 'rat', tid: 'T1219' } };
      this.lures = r.shuffle(LURES).slice(0, 4).map(l => ({ domain: l.d.toLowerCase() + '.example', why: l.why }));
      for (const e of this.infra.concat(Object.values(this.extra))) this.w.c2.push({ ip: e.ip, domain: e.domain, tid: e.tid }); for (const l of this.lures) this.w.c2.push({ ip: null, domain: l.domain, tid: 'T1566.002' });
      this.phishLeft = c.phish === undefined ? 3 : c.phish; this.reentry = c.reentry === undefined ? 1 : c.reentry;
      const names0 = this.cfg.entry && this.cfg.entry.length ? this.cfg.entry : ['T1566.001', 'T1566.002']; this.entry = [...new Set(names0.map(e => ENTRY[e] || e))]; this.wantVariant = names0.includes('clickfix') ? 'clickfix' : null;
    }
    /** Every channel is burnt: register one more domain on a new server. */
    freshInfra() { const e = { domain: this.c2Name(), ip: null, port: 443, kind: 'https', tid: 'T1071.001' }; do e.ip = '203.0.113.' + this.r.int(205, 250); while (this.w.c2.some(x => x.ip === e.ip)); this.infra.push(e); this.w.c2.push({ ip: e.ip, domain: e.domain, tid: e.tid }); this.w.log({ side: 'red', host: null, tid: 'T1008', title: 'Rents a new server and registers a new domain', detail: `${e.domain}. Old channels are burnt, new ones cost a few euros.`, evid: [], phase: 'done' }); this.regroup = Math.max(this.regroup, this.w.t + this.r.float(14, 26)); }
    /** Levels without seeded documents still need something worth attacking. */
    prepareVictims() {
      if (this.t0 > 0) for (const h of this.w.hostList) h.wiped = h.noShadow = h.backupsGone = false; // endless: the night team rebuilt things
      if (this.entry.includes('T1621')) { const h = this.r.pick(this.w.hostList.filter(x => x.role === 'workstation' && x.user && x.id !== 'SOC-01')), u = h && this.w.du(h.user); if (u && !u.disabled) { u.mfa = true; this.addCred(u.sam, 'password', 'old password leak'); } }
      if (this.entry.includes('T1133') && !this.vpnUsers().some(u => this.weak.has(u.sam))) { const u = this.vpnUsers()[0]; if (u) this.weak.add(u.sam); }
      const DOC = ['Offer_Rheinkai_2026.docx', 'Invoices_September.xlsx', 'Meeting_Notes.docx', 'Forecast_Q4.xlsx', 'Customer_Contacts.xlsx', 'Contract_Draft.docx', 'Travel_Expenses.xlsx', 'Presentation_Board.pptx', 'Scan_Delivery_Note.pdf', 'Tariff_Table.xlsx'];
      for (const h of this.w.hostList) if (h.role === 'workstation' && h.user && h.user !== 'analyst' && this.victims(h).length < 6) for (const d of DOC) h.fs.write(`C:\\Users\\${h.user}\\Documents\\${d}`, { size: this.r.int(14000, 2400000), owner: 'HALDEN\\' + h.user, t: this.w.ago(this.r.int(3000, 90000)) });
    }
    listen() {
      const w = this.w, on = (e, f) => w.em.on(e, x => { if (!this.evicted && !w.over) f(x); });
      on('proc:exit', ({ host, p, by }) => { const i = this.implants.find(x => x.proc === p); if (!i) return; if (by === 'blue') { this.lost++; this.heat += 0.35; this.em('killed', { imp: i, host, p }); } if (i.conn) w.removed(i.conn, by); if (!this.active().length) this.regroup = w.t + this.r.float(12, 24); });
      on('artifact:gone', ({ a, by }) => { if (by !== 'blue' || !this.arts.includes(a)) return; this.caught[a.tid] = (this.caught[a.tid] || 0) + 1; this.heat += 0.12; if (a.persist) this.em('unpersist', { art: a }); });
      on('edge', e => { const early = !e.dns && w.isC2(e); if (early && !early.seen) return this.replaceUnused(early); const c = e.dns ? { dns: true } : this.infra.concat(Object.values(this.extra)).find(x => (e.ip && x.ip === e.ip) || (e.domain && (x.domain === e.domain || x.domain.endsWith('.' + e.domain)))); if (e.dns ? this.infra.some(x => x.kind === 'dns') : c) { this.heat += 0.3; this.em('blocked', { what: e.domain || e.ip || 'DNS tunnelling', ep: c }); } else this.em('wrongblock', { what: e.domain || e.ip }); });
      on('cred', ({ user, what }) => { if (what === 'mfa') return; const u = w.du(user), hot = this.creds.some(c => !c.local && sam(c.user) === user); if (hot) { this.heat += 0.2; this.em('credreset', { user, what }); } if (u && u._mal) { const i = u.groups.indexOf('Domain Admins'); if (i > 0 && u.sam !== 'adm.brandt') u.groups.splice(i, 1); w.removed(u, 'blue'); u._mal = null; } });
      on('patch', ({ host, vector }) => this.em('patched', { host, vector }));
      on('svc', ({ host, s, by }) => { if (s.name === 'EventLog' && s.state === 'Running' && !host.log.enabled) { host.log.enabled = true; if (s._mal) { if (by === 'blue') w.judge(s, `Restarted Windows Event Log on ${host.name}`, 0, host); w.removed(s, by); s._mal = null; } host.ev('svcState', { ServiceName: s.display, State: 'running' }); } });
      on('mail', ({ m, what }) => { if (what === 'quarantine' && m && m._mal) { if (!this.gotIn && this.phishLeft < 1 && this.did('extramail') < 2) { this.count('extramail'); this.phishLeft = 1; } this.em('mailcaught', { m }); } });
      on('host', ({ host, what }) => {
        if (what === 'reboot') for (const p of [...host.procs.values()]) if (p._mal || this.implants.some(i => i.proc === p)) { host.kill(p.pid, 'sys'); }
        if (what === 'isolate') this.em(this.on(host) ? 'isolated' : 'wrongiso', { host }); if (what === 'reimage') this.em('reimaged', { host, had: this.implants.some(i => i.host === host) });
        if (what === 'honeypot' && this.known.hosts.size) this.after(this.r.float(10, 25), () => this.meet(host));
      });
    }

    /* ================= queries used by the arsenal ================= */
    linked() { return this.implants.filter(i => i.linked && i.alive()); }
    live() { return this.implants.filter(i => i.alive() && !i.host.wiped); }
    on(h, lvl) { return this.implants.some(i => i.host === h && i.alive() && i.lvl >= (lvl || 0)); }
    vuln(h, re) { return h.missing.find(m => re.test(m.vector || '')) || null; }
    busy(phase) { return this.ops.some(o => o.def.phase === phase); }
    /** Best command-and-control endpoint host could use right now. host null = is anything still up at all. */
    ep(host, proc) { for (const e of this.infra) { if (host ? !this.w.egress(host, { ip: e.ip, domain: e.domain, port: e.port, tunnel: e.tunnel, proc }) : !(this.w.ipBlocked(e.ip) || this.w.domainBlocked(e.domain) || e.tunnel && this.w.edge.dnsFilter)) { if (!host && e.kind === 'dns') continue; return e; } } return null; }
    deskOf(u) { return this.w.hostList.find(h => h.user === sam(u)) || null; }
    weakUsers() { return [...this.weak].map(s => this.w.du(s)).filter(u => u && u.ver === 1 && !u.disabled); }
    vpnUsers() { return [...this.w.domain.users.values()].filter(u => !u.disabled && !u.mfa && !u.service && u.sam !== 'analyst' && this.deskOf(u.sam)); }
    vpnCred() { return this.creds.find(c => c.type === 'password' && !c.local && !c.canary && this.credOk(c) && this.vpnUsers().some(u => u.sam === sam(c.user))) || null; }
    roastable() { return [...this.w.domain.users.values()].filter(u => u.spn && !u.disabled && !this.roasted.has(u.sam + u.ver) && !this.creds.some(c => sam(c.user) === u.sam && this.credOk(c))); }
    daCred() { return this.creds.find(c => !c.local && !c.canary && this.credOk(c) && this.w.du(c.user).groups.includes('Domain Admins')) || null; }
    credOk(c) { if (c.shared) return true; if (c.local) { const h = this.w.hosts[c.host], u = h && h.users.get(sam(c.user).toLowerCase()); return !!(u && u.enabled); } const u = this.w.du(c.user); return !!(u && !u.disabled && u.ver === c.ver); }
    /** Would this credential be an administrator on host (as far as the attacker believes)? */
    credFor(c, h) { if (c.canary) return true; if (c.shared) { const u = h.users.get('administrator'); return h.role === 'honeypot' || h.role !== 'workstation' && h.role !== 'dc' && !!(u && u.enabled); } if (c.local) return c.host === h.id && this.credOk(c); return h.role === 'honeypot' || this.w.isAdmin(c.user, h); }
    addCred(user, type, src, canary) {
      const u = this.w.du(user); if (!u || u.disabled || u.sam === 'analyst' && !this.cfg.targetSoc) return; const old = this.creds.find(c => !c.local && sam(c.user) === u.sam && c.ver === u.ver && (c.type === type || c.type === 'password')); if (old) return; if (canary && this.r.chance(this.skill * 0.35)) { this.em('sniffed', { what: u.sam }); return; }
      this.creds = this.creds.filter(c => c.local || sam(c.user) !== u.sam || c.type === 'password' && c.ver === u.ver); this.creds.push({ user: 'HALDEN\\' + u.sam, ver: u.ver, type, src, t: this.w.t, canary: !!(canary || u.canary) }); if (!u.canary) u.stolen = true;
    }
    dropCred(c) { this.creds = this.creds.filter(x => x !== c); }
    holds(s) { return this.creds.some(c => !c.local && sam(c.user) === s); }
    /** People whose credentials are in memory on host and not yet held. */
    freshSessions(h) { const seen = new Set(); return h.sessions.filter(s => { const n = sam(s.user); if (seen.has(n) || /SYSTEM|SERVICE/.test(s.user) || s._mal || n === 'analyst' || this.creds.some(c => !c.local && sam(c.user) === n && (c.canary || this.credOk(c)))) return false; const u = this.w.du(n); if (!u || u.disabled) return false; seen.add(n); return true; }); }
    wantUser(s) { const u = this.w.du(s); if (!u || u.disabled || this.holds(s)) return false; if (this.objective === 'domain') return u.groups.includes('Domain Admins'); return this.missingGoals().some(h => this.w.isAdmin('HALDEN\\' + s, h)); }
    /** Domain objective reaches the DA through whoever is admin where the DA is signed in. */
    stoneHosts() { return this.w.hostList.filter(h => h.online && h.role !== 'honeypot' && h.sessions.some(s => this.wantUser(sam(s.user)))); }
    stepUser(s) { if (this.wantUser(s)) return true; const u = 'HALDEN\\' + s; return !this.holds(s) && this.stoneHosts().some(h => !this.on(h, 2) && this.w.isAdmin(u, h)); }
    credValue(h) { let v = 0; for (const s of this.freshSessions(h)) { const n = sam(s.user); v = Math.max(v, s.canary ? 0.8 : this.wantUser(n) ? 1 : this.stepUser(n) ? 0.85 : s.admin ? 0.45 : 0.15); } return v; }
    goalHosts() {
      const H = this.w.hostList.filter(h => h.role !== 'honeypot' && h.id !== 'SOC-01' && !h.wiped), fs = this.w.hosts['FS-01'], ws = H.filter(h => h.role === 'workstation');
      switch (this.objective) { case 'ransomware': return (fs ? [fs] : ws).concat(this.w.hosts['BK-01'] && !this.w.hosts['BK-01'].backupsGone ? [this.w.hosts['BK-01']] : []); case 'exfil': return fs ? [fs] : ws; case 'domain': return this.stoneHosts(); case 'wipe': return H.filter(h => /server|web|backup/.test(h.role)); case 'mailtheft': return ws; default: return H.filter(h => h.role !== 'dc'); }
    }
    goalHost(h) { return this.goalHosts().includes(h); }
    missingGoals() { return this.goalHosts().filter(h => !this.on(h, this.objective === 'miner' || this.objective === 'mailtheft' ? 1 : 2)); }
    /** How much the attacker wants to be on h: 1 = the objective is there, less for stepping stones. */
    wants(h) { if (h.role === 'honeypot') return this.missingGoals().length ? 1.05 : 0.6; /* An unknown server full of finance shares is the best thing on the map. */ const miss = this.missingGoals(); if (miss.includes(h)) return h.online && !h.isolated ? 1 : 0.1; if (this.on(h, 2)) return 0.02; if (h.sessions.some(s => this.wantUser(sam(s.user)))) return 0.88; if (h.sessions.some(s => this.stepUser(sam(s.user)))) return 0.6; return miss.length ? 0.2 : 0.12; }
    learnHosts() { for (const h of this.w.hostList) if (h.online && !this.known.hosts.has(h.id)) this.meet(h); }
    /** Good operators recognise a decoy that is too tidy. */
    meet(h) { this.known.hosts.add(h.id); if (h.role === 'honeypot' && !this.burnHost.has(h.id) && this.r.chance(this.skill * 0.4)) { this.burnHost.add(h.id); this.em('sniffed', { what: h.name }); } }
    doors() { return this.persist.filter(p => p.door && p.fam === 'sethc' && p.alive() && !this.on(p.host) && p.host.online); }
    persistFam(h, fam) { return this.persist.some(p => p.host === h && p.fam === fam && p.alive()); }
    persistScore(i) { const mine = this.persist.filter(p => p.alive() && p.host === i.host && !p.door).length, total = new Set(this.persist.filter(p => p.alive()).map(p => p.host.id)).size, want = this.skill < 0.35 ? 1 : 2; if (mine >= want || total >= 4 && !mine) return 4; let s = mine ? 30 : total ? 40 : 66; if (this.goalHost(i.host)) s *= 1.1; if (this.hurry()) s *= 0.4; return s; }
    stoppable(h) { return ['MSSQLSERVER', 'W3SVC', 'HaldenBackup', 'Dfs', 'srmsvc', 'VSS', 'Spooler'].map(n => h.svc(n)).filter(s => s && s.state === 'Running'); }

    /* ---------- loot and victims ---------- */
    victims(h) { const roots = h.role === 'workstation' ? ['Documents', 'Desktop', 'Pictures', 'Downloads'].map(d => `C:\\Users\\${h.user}\\${d}`) : h.role === 'web' ? ['C:\\inetpub\\wwwroot'] : ['C:\\Shares']; const out = []; for (const r of roots) for (const f of h.fs.files(r)) if (!f._mal && !/^(exe|dll|lnk|ini|msi)$/.test(f.ext) && !/^READ_ME/.test(f.name)) out.push(f); return out.sort((a, b) => (b.canary ? 1 : 0) - (a.canary ? 1 : 0)); }
    targets(h) { return this.victims(h).filter(f => !f.enc).slice(0, 60); }
    canEncrypt(i) { const main = this.w.hosts['FS-01'] ? i.host.id === 'FS-01' : i.host.role === 'workstation' && i.host.id !== 'SOC-01'; return main && i.lvl >= (i.host.role === 'workstation' ? 1 : 2); }
    /** What could be stolen through this implant, given real share permissions. */
    lootSource(i) {
      const fs = this.w.hosts['FS-01'], h = i.host; if (!fs || !fs.online) { if (fs && !fs.wiped && this.frac() < 0.7) return null; const f = this.victims(h).slice(0, 40); return h.role === 'workstation' && f.length > 3 ? { host: h, files: f, root: `C:\\Users\\${h.user}\\Documents`, full: true } : null; }
      if (h === fs) return i.lvl >= 2 ? { host: fs, files: this.victims(fs).slice(0, 40), root: 'C:\\Shares', full: true, share: null } : null; if (!this.known.shares && !this.hurry() && this.ok('T1135') || this.w.lan(h, fs, 445) || h.role === 'web' || h.role === 'backup') return null;
      const user = /SYSTEM|APPPOOL/.test(i.user) ? h.user && 'HALDEN\\' + h.user : i.user; if (!user) return null; const pr = this.w.principals(user, fs), by = fs.shares.map(s => ({ s, f: fs.fs.files(s.path).filter(n => !n._mal && !n.enc && fs.fs.can(n, pr, 'R')) })).filter(x => x.f.length > 2).sort((a, b) => b.f.length - a.f.length); if (!by.length) return null;
      const all = this.w.isAdmin(user, fs), files = all ? this.victims(fs).slice(0, 40) : by[0].f; return { host: fs, files: files.slice().sort((a, b) => (b.canary ? 1 : 0) - (a.canary ? 1 : 0)), share: all ? 'C$' : by[0].s.name, full: all };
    }
    /** Passwords sitting in readable text files. Looks at real file contents. */
    fileSecrets(i) { const out = [], seen = new Set(), scan = (h, fs) => { for (const f of fs) if (f.content && /pass(word|wd)?\w*\s*[=:]|pwd\s*[=:]/i.test(f.content)) for (const u of this.w.domain.users.values()) if (!seen.has(u.sam) && !this.holds(u.sam) && u.ver === 1 && !u.disabled && u.sam !== 'analyst' && u.sam !== 'krbtgt' && f.content.toLowerCase().includes(u.sam)) { seen.add(u.sam); out.push({ user: u.sam, path: f.path, host: h }); } }; scan(i.host, this.victims(i.host)); const fs = this.w.hosts['FS-01']; if (fs && fs !== i.host && fs.online && i.host.user && !this.w.lan(i.host, fs, 445)) { const pr = this.w.principals('HALDEN\\' + i.host.user, fs); scan(fs, fs.fs.files('C:\\Shares', n => n.content && !n._mal && fs.fs.can(n, pr, 'R'))); } return out; }
    boxNeed() { return Math.min(this.hurry() ? 1 : 3, Math.max(1, this.w.hostList.filter(h => h.role === 'workstation' && h.id !== 'SOC-01' && h.online && !h.isolated).length)); }
    mailLoot() { const out = []; for (const b of this.boxes.values()) { const who = b.name.split('@')[0]; for (const [n, s] of [['Inbox', 0.45], ['Sent Items', 0.3], ['Contracts', 0.12], ['Archive 2025', 0.13]]) out.push({ name: `${who}: ${n}`, size: Math.round(b.size * s), host: b.host, path: b.path }); } return out; }
    encryptFile(h, n, p) { n._orig = { name: n.name, content: n.content }; const old = n.path; h.fs.rename(n.path, n.name + '.breached'); n.enc = true; let s = ''; for (let i = 0; i < 160; i++) s += String.fromCharCode(0xA1 + this.r.int(0, 90)); n.content = s; h.encrypted++; this.w.stats.encrypted++; if (h.encrypted % 3 === 1) this.k.ev(h, 'smFile', { ProcessId: p.pid, Image: p.path, TargetFilename: n.path, CreationUtcTime: U.iso(this.w.now()), User: p.user }, 'T1486', 'Documents rewritten and renamed one after another by the same process.'); this.w.em.emit('host', { host: h, what: 'encrypt', file: old }); }
    deface(h) { const text = 'Your files were encrypted by cl4ude.\r\nThis is a game, so nobody wants your money.\r\nIn a real incident: do not pay, disconnect, call your response team, restore from offline backups.\r\n'; for (const x of new Set([h, ...this.live().map(i => i.host)])) { if (!x.online) continue; x.wallpaper = 'ransom'; const dir = x.role === 'workstation' ? `C:\\Users\\${x.user}\\Desktop` : x.fs.exists('C:\\Shares') ? 'C:\\Shares' : 'C:\\Users\\Public'; const n = x.fs.write(dir + '\\READ_ME_BREACHED.txt', { content: text }); this.k.plant('file', x, n.path, 'T1491.001', 'Ransom note', 'Evidence. Keep a copy, then delete it.', n); this.w.em.emit('host', { host: x, what: 'wallpaper' }); } this.k.step(h, 'T1491.001', 'Replaces the wallpaper with a ransom note', 'So nobody misses the news.', ['READ_ME_BREACHED.txt']); }

    /* ================= entry ================= */
    entryAllowed(tid) { return this.entry.includes(tid) || (this.gotIn || this.lost || this.openEntry) && (!this.allow || this.allow.has(tid)); }
    entryScore(tid) { if (!this.entryAllowed(tid)) return -1; const i = this.entry.indexOf(tid); return (i < 0 ? 48 : 96 - i * 11) * Math.pow(0.6, this.caught[tid] || 0); }
    phishTargets() { return this.w.hostList.filter(h => h.role === 'workstation' && h.user && h.id !== 'SOC-01' && h.online && !h.isolated && !this.on(h) && !(this.w.du(h.user) || {}).disabled && h.find('explorer.exe')); }
    canPhish() { return this.phishLeft > 0 && !this.pendingMail().length && this.phishTargets().length > 0 && !!this.ep(null) && !this.busy('entry'); }
    phishVariants(internal) {
      if (internal) return [{ id: 'macro', tid: 'T1534' }];
      const v = [{ id: 'macro', tid: 'T1566.001', need: 'T1059.005', w: 6 }, { id: 'exe', tid: 'T1566.001', w: this.skill < 0.3 ? 8 : 0 }, { id: 'hta', tid: 'T1566.001', need: 'T1218.005', w: 4 }, { id: 'link', tid: 'T1566.002', w: 3 }, { id: 'clickfix', tid: 'T1566.002', need: 'T1204.004', w: 5 }, { id: 'harvest', tid: 'T1566.002', need: 'T1133', w: 1 }];
      let l = v.filter(x => (!x.need || this.ok(x.need)) && (internal || this.entryAllowed(x.tid)) && !(x.id === 'harvest' && (internal || !this.vpnUsers().length))); if (this.wantVariant && !this.did('v' + this.wantVariant) && !internal) return l.map(x => Object.assign({}, x, { w: x.id === this.wantVariant ? x.w + 40 : x.w })); if (!l.length) l = [v[1]]; l = this.r.shuffle(l).map(x => Object.assign({}, x, { w: x.w - 14 * this.did('v' + x.id) })); return internal ? l.sort((a, b) => b.w - a.w) : l;
    }
    /** A mail that talks the victim into approving the push prompts. */
    mfaMail(h) { const u = this.w.du(h.user), t = this.r.pick(((B.Emails || {}).phish || []).filter(x => x.kind === 'mfa' && x.dept === u.dept && !this.usedTpl.has(x)).concat(null).slice(0, 1)); if (!t) return null; const m = Object.assign({ id: B.mailId(this.w), t: this.w.now(), read: false, quarantined: false, camp: 'c' + this.r.hex(6), _mal: null }, B.Phish.real(this, t, u)); this.w.mail.push(m); this.k.plant('mail', null, m.id, 'T1621', `Mail asking ${u.full} to approve sign-in requests they did not start`, 'Purge it, reset the password and call the person.', m); this.w.em.emit('mail', { m, what: 'new' }); this.k.note(`Mail to ${h.user}: "${m.subject}"`); return m; }
    pendingMail() { return this.pend.filter(p => !p.done && !p.m.quarantined && !this.senderBlocked(p.m) && p.host.online && !p.host.isolated); }
    senderBlocked(m) { const f = m.from.toLowerCase(); for (const s of this.w.senders) if (f.includes(s)) return true; return false; }
    sendPhish(v, internal) {
      if (this.gotIn && !this.paid && !internal) { this.reentry--; this.paid = true; } this.count('v' + v.id); const ts = internal ? [internal.to] : this.r.shuffle(this.phishTargets()).slice(0, this.skill < 0.45 ? 2 : this.r.int(1, 2)); if (!ts.length) return false; if (!internal) this.phishLeft--;
      const lure = this.lures[this.did('phishsent') % this.lures.length]; this.count('phishsent'); if (!internal) this.exposed(lure); const evid = [];
      ts.forEach((h, n) => {
        const u = this.w.du(h.user), m = Object.assign({ id: B.mailId(this.w), t: this.w.now(), read: false, quarantined: false, attach: [], links: [], camp: 'c' + this.r.hex(6), _mal: null }, B.Phish.make(this, v, h, u, lure, internal)); this.w.mail.push(m); const tid = internal ? 'T1534' : v.tid;
        this.k.plant('mail', null, m.id, tid, internal ? `Phishing mail sent from the hijacked mailbox of ${internal.from}` : `Phishing mail to ${u.full} carrying ${v.id === 'harvest' ? 'a fake sign-in page' : v.tid === 'T1566.002' ? 'a malicious link' : 'a malicious attachment'}`, 'Purge it from all mailboxes and block the sender.', m); this.w.em.emit('mail', { m, what: 'new' }); evid.push(`Mail to ${h.user}: "${m.subject}"`);
        this.pend.push({ m, host: h, v, at: this.w.t + this.r.float(9, 19) + n * 7, sure: n === ts.length - 1 }); if (n === 0) this.k.tell(internal ? 0.2 : 0.5, 'medium', null, tid, internal ? 'Unusual attachment in internal mail' : 'Suspicious mail delivered', `"${m.subject}" to ${h.user}@halden.example ${internal ? 'came from a colleague but carries active content.' : 'failed sender checks and still landed in the inbox.'}`, { kind: 'mail', ref: m.id }, 'Mail gateway');
      });
      this.em('phish', { user: ts[0].user }); if (this.k.evid) this.k.evid.push(...evid); const sent = this.pend.slice(-ts.length); return sent.map(p => `"${p.m.subject}" went to ${p.host.user}.`).join(' ');
    }
    stepMail() { for (const p of this.pend) { if (p.done || this.w.t < p.at) continue; p.done = true; if (p.m.quarantined || this.senderBlocked(p.m) || !p.host.online || p.host.isolated) continue; p.m.read = true; this.w.em.emit('mail', { m: p.m, what: 'open' }); if (this.on(p.host) || !p.sure && !this.r.chance(0.62)) { this.w.log({ side: 'env', host: p.host.id, title: `${p.host.user} reads "${p.m.subject}" and deletes it`, detail: 'No click. Awareness training paid off, once.' }); continue; } this.detonate(p); } }
    /** The user falls for it. Each variant leaves its own real-world process chain. */
    detonate({ m, host: h, v }) {
      const k = this.k, U0 = 'C:\\Users\\' + h.user, user = 'HALDEN\\' + h.user, ex = h.find('explorer.exe'), ol = h.find('OUTLOOK.EXE') || ex, ed = h.find('msedge.exe') || ex; const okh = p => h.online && !h.isolated && (!p || h.procs.get(p.pid) === p); this.incoming = this.w.t + 10; this.em('clicked', { user: h.user, host: h });
      const blocked = () => { if (!this.gotIn) this.phishLeft = Math.max(this.phishLeft, 1); this.em('avblock', { host: h }); };
      if (v.id === 'harvest') { k.capture(h, () => { k.ev(h, 'smDns', { ProcessId: ed.pid, QueryName: m.links[0] ? m.links[0].href.split('/')[2] : 'login.' + m.from.split('@').pop().replace('>', ''), QueryStatus: 0, QueryResults: this.infra[0].ip, Image: ed.path }, 'T1566.002', 'A sign-in page on a domain that is not yours.'); this.addCred(h.user, 'password', 'fake sign-in page'); k.step(h, 'T1566.002', `${h.user} types a password into a fake sign-in page`, 'No malware, no alert, just a form that posts to the wrong place.'); }); this.incoming = this.w.t + 16; return; }
      if (v.id === 'macro') return k.capture(h, () => {
        const doc = (m.attach[0] || {}).name || 'Document.docm', f = k.file(h, `${U0}\\AppData\\Local\\Microsoft\\Windows\\INetCache\\Content.Outlook\\${k.r.hex(8).toUpperCase()}\\${doc}`, { tid: 'T1566.001', by: ol, size: (m.attach[0] || {}).size, motw: 'ZoneId=3 (Internet)', owner: user, label: 'Attachment with a malicious macro', hint: 'Quarantine it and purge the mail.' }); const word = k.proc(h, { path: 'C:\\Program Files\\Microsoft Office\\root\\Office16\\' + (/xls/.test(doc) ? 'EXCEL.EXE' : 'WINWORD.EXE'), cmd: `"C:\\Program Files\\Microsoft Office\\root\\Office16\\${/xls/.test(doc) ? 'EXCEL' : 'WINWORD'}.EXE" "${f.path}" ‹macro document›`, par: ol, user, integrity: 'Medium', mem: 142, tid: 'T1204.002', label: `Office opening the malicious attachment ${doc}`, hint: 'Close it and check what it started.' }); k.step(h, 'T1204.002', `${h.user} opens ${doc} and clicks Enable Content`, 'The document said it was protected. It was not the document that needed protection.');
        this.after(2.4, () => { if (!okh(word)) return; k.capture(h, () => { const vbs = k.file(h, `${U0}\\AppData\\Local\\Temp\\~${k.r.hex(5)}.vbs`, { tid: 'T1059.005', by: word, content: "' ‹script body elided›\r\nSet o = CreateObject(‹…›)\r\n", owner: user, label: 'Script written by the macro', hint: 'Delete it.' }); this.tools.push({ h, path: vbs.path }); const ws = k.proc(h, { path: S32 + 'wscript.exe', cmd: `wscript.exe //B "${vbs.path}" ‹args›`, par: word, user, integrity: 'Medium', tid: 'T1059.005', label: 'Script host started by an Office macro', hint: 'End it before it fetches the implant.' }); k.step(h, 'T1059.005', 'The macro starts a script', `${word.name} is the parent of wscript.exe. Office should never do that.`); k.tell(0.85, 'high', h, 'T1059.005', 'Office started a script interpreter', `${word.name} spawned wscript.exe on ${h.name}.`, { kind: 'proc', ref: ws.pid }); this.after(3, () => { if (!okh(ws)) return this.em('entryfail', { h }); k.capture(h, () => { if (!this.spawnImplant(h, { user, integrity: 'Medium', par: ws, how: 'downloaded by the macro script', tid: 'T1105' })) blocked(); k.exit(h, ws); }); this.after(9, () => k.exit(h, word)); }); }); });
      });
      if (v.id === 'hta') return k.capture(h, () => { const ms = k.proc(h, { path: S32 + 'mshta.exe', cmd: `mshta.exe "${U0}\\Downloads\\${(m.attach[0] || {}).name || 'Form.hta'}" ‹…›`, par: ex, user, integrity: 'Medium', tid: 'T1218.005', label: 'HTML application from a phishing mail', hint: 'End it. mshta.exe has almost no legitimate use today.' }); k.step(h, 'T1204.002', `${h.user} opens ${(m.attach[0] || {}).name || 'the attachment'}`, 'It looked like a web form.'); k.step(h, 'T1218.005', 'mshta.exe runs the page as a program', 'Signed by Microsoft, content by the attacker.'); k.tell(0.8, 'high', h, 'T1218.005', 'mshta.exe executed an HTML application', `Started by ${h.user} from the Downloads folder on ${h.name}.`, { kind: 'proc', ref: ms.pid }); this.after(3.2, () => { if (!okh(ms)) return this.em('entryfail', { h }); k.capture(h, () => { if (!this.spawnImplant(h, { user, integrity: 'Medium', par: ms, how: 'fetched by the HTML application', tid: 'T1105' })) blocked(); k.exit(h, ms); }); }); });
      if (v.id === 'clickfix') return k.capture(h, () => { const cmd = 'powershell.exe -W Hidden -C "‹download and run›" # Verification ID ' + k.r.int(1000, 9999); k.reg(h, 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RunMRU', 'a', cmd + '\\1', { tid: 'T1204.004', by: ex, label: 'Command the user pasted into the Run box', hint: 'Evidence of how it started. Remove it after noting it down.' }); const ps = k.proc(h, { path: PS, cmd, par: ex, user, integrity: 'Medium', tid: 'T1204.004', label: 'PowerShell command pasted by the user from a fake "prove you are human" page', hint: 'End it and talk to the user, kindly.' }); k.step(h, 'T1204.004', `${h.user} pastes a "verification" command into the Run box`, 'Win+R, Ctrl+V, Enter. Three keystrokes and no exploit.'); k.psLog(h, '‹download and run›', 'T1204.004'); k.tell(0.7, 'high', h, 'T1204.004', 'Hidden PowerShell from the Run dialog', `explorer.exe started a hidden PowerShell on ${h.name}. The command came from the clipboard.`, { kind: 'proc', ref: ps.pid }); this.after(3, () => { if (!okh(ps)) return this.em('entryfail', { h }); k.capture(h, () => { if (!this.spawnImplant(h, { user, integrity: 'Medium', par: ps, how: 'fetched by the pasted command', tid: 'T1105' })) blocked(); k.exit(h, ps); }); }); });
      k.capture(h, () => { // exe attachment or download link
        const at = (m.attach[0] || {}).name || 'Invoice.pdf.exe', box = v.id !== 'link' && /\.(iso|zip)$/i.test(at) ? at.replace(/\.\w+$/, '') : '', nm = v.id === 'link' ? k.r.pick(['Shipping_Label_Viewer.exe', 'Waybill_Reader.exe', 'Secure_Document.exe']) : box ? box + '.exe' : at, path = `${U0}\\Downloads\\${box ? box + '\\' : ''}${nm}`; K.FICTION.add(nm.toLowerCase()); const f = k.file(h, path, { tid: 'T1204.002', by: v.id === 'link' ? ed : ol, size: k.r.int(300000, 1900000), owner: user, motw: /\.iso$/i.test(at) ? null : 'ZoneId=3 (Internet)', label: 'Fake document viewer that is really the implant', hint: 'Quarantine it and purge the mail.' }); if (!/\.iso$/i.test(at)) k.ev(h, 'smStream', { ProcessId: ed.pid, Image: ed.path, TargetFilename: path + ':Zone.Identifier', Contents: '[ZoneTransfer] ZoneId=3' }, 'T1204.002', 'Mark of the Web: this file came from the internet.'); if (k.avStops(h, path, 'T1204.002')) return blocked(); k.step(h, 'T1204.002', `${h.user} runs ${nm}`, 'An icon can say PDF. The extension says program.'); const p = k.proc(h, { path, cmd: `"${path}"`, par: ex, user, integrity: 'Medium', mem: 24, tid: 'T1204.002', label: 'Implant started by the user', hint: 'End it, quarantine the file, purge the mail.' }); k.tell(0.75, 'high', h, 'T1204.002', 'Unsigned program started from Downloads', `${h.user} ran ${nm} on ${h.name}. It arrived by ${v.id === 'link' ? 'web download' : 'mail'} a minute ago.`, { kind: 'proc', ref: p.pid }); this.addImplant({ host: h, proc: p, user, integrity: 'Medium', file: f.path, form: 'exe' });
      });
    }

    /* ================= implants ================= */
    addImplant(o) { const i = new Implant(this, o); i.next = this.r.float(0.8, 2); i.retry = this.w.t + this.r.float(0.8, 2); if (i.own) i.ep = i.own; this.implants.push(i); this.gotIn = true; this.paid = false; this.incoming = 0; this.em('foothold', { imp: i }); if (this.cfg.dropper && !this.persistFam(o.host, this.cfg.dropper) && this.did('dropper' + o.host.id) < 1) this.after(1.6, () => this.drop(i)); return i; }
    /** Simple droppers do not wait for an operator: the autostart is written in the same breath as the implant. */
    drop(i) { const d = B.Arsenal.find(x => x.id === this.cfg.dropper), c = d && i.alive() && !i.host.isolated && d.opts(this, this.k).concat({ imp: i, key: i.host.id }).find(x => x.imp === i); if (!c) return; this.count('dropper' + i.host.id); this.begin(d, c, c.tid || d.tid); const op = this.ops[this.ops.length - 1]; if (op && op.c === c) op.left = op.dur = 1.4; }
    /** Put an implant on h. o:{user,integrity,par,sys,form,how,tid,reuse,dll}. Returns null if antivirus stopped it. */
    spawnImplant(h, o) {
      const k = this.k, r = this.r, who = sam(o.user), sysUser = o.sys || /SYSTEM|APPPOOL/.test(o.user) || !h.fs.exists('C:\\Users\\' + who); let form = o.form;
      if (!form) { const f = this.skill < 0.35 ? ['exe', 'exe', 'ps'] : this.skill < 0.65 ? ['exe', 'rundll', 'ps', 'exe'] : ['rundll', 'sideload', 'sideload', 'ps']; form = r.pick(f); } if (form === 'rundll' && !this.ok('T1218.011') || form === 'sideload' && !this.ok('T1574.001')) form = 'exe'; if (form === 'same') { if (o.reuse && o.reuse.file && o.reuse.form === 'exe' && h.fs.exists(o.reuse.file)) form = 'copy'; else form = r.chance(0.5) ? 'ps' : 'exe'; }
      const base = { par: o.par, user: o.user, integrity: o.integrity, tid: o.tid || 'T1105', session: sysUser ? 0 : 1 }, lab = `Implant ${o.how}`; let p, file = null;
      if (form === 'copy') { file = o.reuse.file; p = k.proc(h, Object.assign({ path: file, cmd: `"${file}" ‹elevated›`, label: lab, mem: 19 }, base)); }
      else if (form === 'ps') { p = k.proc(h, Object.assign({ path: PS, cmd: `powershell.exe -NoP -W Hidden${this.skill >= 0.35 ? ' -Enc ‹base64 blob›' : ' -C "‹in-memory implant›"'}`, label: lab + ', living only in PowerShell memory', mem: 74 }, base)); k.psLog(h, `$s = ‹download string›; ‹run in memory› # ${o.how}`, 'T1059.001'); k.once(h, 'T1059.001', 'Runs its implant inside PowerShell', 'Nothing on disk to scan.'); if (this.skill >= 0.35 && this.ok('T1027.010')) k.once(h, 'T1027.010', 'Hides the command behind encoding', 'The command line is one long blob. Event 4104 shows the decoded text.'); }
      else if (form === 'rundll') { const s = k.spot(h, who, sysUser), dll = s.path.replace(/exe$/, 'dll'); file = k.file(h, dll, { tid: 'T1218.011', by: o.par, label: 'Implant packaged as a DLL', owner: o.user }).path; if (k.avStops(h, dll, 'T1218.011', 0.8)) return null; p = k.proc(h, Object.assign({ path: S32 + 'rundll32.exe', cmd: `rundll32.exe "${dll}",‹export›`, label: lab + ', hosted by rundll32', mem: 16 }, base)); p.mods = [{ name: dll.split('\\').pop(), path: dll, bad: 'Unsigned library in a data folder' }]; k.once(h, 'T1218.011', 'Loads its DLL through rundll32', 'The process is Microsoft\'s. The library is not.'); }
      else if (form === 'sideload') { const dir = sysUser ? 'C:\\ProgramData\\Microsoft\\' + r.pick(['SyncHost', 'EdgeWebView', 'ClickToRun']) : `C:\\Users\\${who}\\AppData\\Local\\Microsoft\\` + r.pick(['SyncHost', 'EdgeWebView', 'ClickToRun']), exe = dir + '\\' + r.pick(['FileCoAuth.exe', 'edgeview2.exe', 'integrator.exe']); K.FICTION.add(exe.split('\\').pop().toLowerCase()); const e = h.fs.write(exe, { size: 512000, signer: 'Microsoft Corporation', owner: o.user, desc: 'Signed host program' }); k.plant('file', h, e.path, 'T1574.001', 'Genuine signed program copied to an odd folder to load a malicious DLL', 'Remove the whole folder.', e); const d = k.file(h, dir + '\\version.dll', { tid: 'T1574.001', by: o.par, label: 'Malicious DLL loaded by a signed program next to it', owner: o.user }); if (k.avStops(h, d.path, 'T1574.001', 0.5)) return null; p = k.proc(h, Object.assign({ path: e.path, cmd: `"${e.path}" ‹args›`, signer: 'Microsoft Corporation', label: lab + ', hidden inside a signed program', mem: 28 }, base)); file = d.path; p.mods = [{ name: 'version.dll', path: d.path, bad: 'Unsigned copy next to the program. The real one lives in System32' }]; k.ev(h, 'smImage', { ProcessId: p.pid, Image: p.path, ImageLoaded: d.path, Hashes: 'SHA256=' + d.sha, Signed: 'false', Signature: '-' }, 'T1574.001', 'A signed program loaded an unsigned library from its own folder.'); k.once(h, 'T1574.001', 'Side-loads its DLL into a signed program', 'Valid signature on the outside.'); }
      else if (form === 'planted') { const e = h.fs.get('C:\\Program Files\\Halden IT\\inventory.exe'); if (!e) return null; p = k.proc(h, Object.assign({ path: e.path, cmd: `"${e.path}" ‹args›`, label: lab, mem: 22 }, base)); file = o.dll.path; p.mods = [{ name: 'version.dll', path: file, bad: 'Unsigned copy next to the program. The real one lives in System32' }]; k.ev(h, 'smImage', { ProcessId: p.pid, Image: p.path, ImageLoaded: file, Hashes: 'SHA256=' + o.dll.sha, Signed: 'false', Signature: '-' }, 'T1574.001', 'The inventory tool loaded a library it does not ship with.'); }
      else { const s = k.spot(h, who, sysUser); file = k.file(h, s.path, { tid: s.masq && this.ok('T1036.005') ? 'T1036.005' : 'T1105', by: o.par, label: 'Implant on disk', owner: o.user }).path; if (k.avStops(h, file, 'T1036.005', 0.9)) return null; p = k.proc(h, Object.assign({ path: file, cmd: `"${file}" ‹profile›`, label: lab, mem: 21 }, base)); if (s.masq) k.once(h, 'T1036.005', `Calls itself ${s.path.split('\\').pop()}`, `${s.path}. Right name, wrong folder, no signature.`, [s.path]); }
      k.tell(0.42, form === 'ps' ? 'high' : 'medium', h, p && form === 'ps' ? 'T1059.001' : base.tid, form === 'ps' ? 'Hidden PowerShell' : 'Unknown program started', `${p.name} on ${h.name}, parent ${p.parentName}.`, { kind: 'proc', ref: p.pid });
      const im = this.addImplant({ host: h, proc: p, user: o.user, integrity: o.integrity, file, form: form === 'copy' ? 'exe' : form });
      if (o.reuse && this.skill >= 0.35) { const old = o.reuse; this.after(5, () => { if (im.alive() && old.alive() && old !== im && !this.ops.some(x => x.c.imp === old)) { if (old.file && old.file !== im.file) this.tools.push({ h, path: old.file }); k.exit(h, old.proc); } }); } return im;
    }
    /** Process injection or hollowing: same implant, new home. */
    migrate(i, tid) {
      const h = i.host, k = this.k, old = i.proc; let p; if (!i.alive()) return false;
      if (tid === 'T1055.001') { p = [...h.procs.values()].find(x => !x._mal && x.user === i.user && /^(RuntimeBroker|sihost|taskhostw|spoolsv|dfssvc|SecurityHealthSystray)\.exe$/i.test(x.name)); if (!p) return false; k.plant('proc', h, p.pid, tid, `Real ${p.name} carrying an injected implant`, 'End it. Windows will start a clean one when needed.', p); p.mods.push({ name: k.r.hex(6) + '.dll', path: '(memory only)', bad: 'Library with no file on disk, loaded by another process' }); k.ev(h, 'smThread', { SourceProcessId: old.pid, SourceImage: old.path, TargetProcessId: p.pid, TargetImage: p.path, StartAddress: '0x' + k.r.hex(12).toUpperCase(), StartModule: '-' }, tid, 'One process started a thread inside another. The start address belongs to no module.'); }
      else { const sys = i.lvl >= 2, exe = sys ? k.r.pick(['dllhost.exe', 'svchost.exe']) : 'RuntimeBroker.exe'; p = k.proc(h, { path: S32 + exe, cmd: exe === 'svchost.exe' ? S32 + 'svchost.exe -k netsvcs ‹no service›' : exe === 'dllhost.exe' ? S32 + 'dllhost.exe /Processid:‹none›' : S32 + 'RuntimeBroker.exe ‹no arguments›', par: old, user: i.user, integrity: i.integrity, tid, mem: 23, label: `Hollowed ${exe}: the name is Windows, the code inside is not`, hint: 'End it and remove what started it.' }); p.mods = [{ name: '(private memory)', path: '', bad: 'Running code that does not match the file on disk' }]; k.ev(h, 'smTamper', { ProcessId: p.pid, Image: p.path, Type: 'Image is replaced' }, tid, 'Process image replaced after start: hollowing.'); }
      k.tell(0.4, 'high', h, tid, tid === 'T1055.001' ? 'Remote thread created' : 'Process tampering', `${old.name} manipulated ${p.name} (PID ${p.pid}) on ${h.name}.`, { kind: 'proc', ref: p.pid }); if (i.file && h.fs.exists(i.file)) this.tools.push({ h, path: i.file }); if (i.conn) { h.closeConn(i.conn); this.w.removed(i.conn, 'red'); i.conn = null; } i.proc = p; i.form = tid === 'T1055.001' ? 'inject' : 'hollow'; i.moved = true; i.file = null; i.linked = false; i.retry = this.w.t + 1.5; this.after(1, () => k.exit(h, old)); return `Now lives inside ${p.name} (PID ${p.pid}). The process it came from has ended.`;
    }
    stepImplants(dt) {
      const w = this.w, t = w.t;
      for (const i of this.implants) {
        if (!i.alive()) { i.linked = false; continue; } const h = i.host, c = i.conn, up = c && h.conns.includes(c) && !w.egress(h, { ip: c.ep.ip, domain: c.ep.domain, port: c.ep.port, tunnel: c.ep.tunnel, proc: i.proc });
        if (!up) { if (c) { h.closeConn(c); w.removed(c, 'sys'); i.conn = null; } if (i.linked) { i.linked = false; i.lostAt = t; i.retry = t + this.r.float(5, 11) / (0.55 + this.adapt * 0.8); } if (t >= i.retry && h.online && !h.isolated) { const ep = i.own ? (w.egress(h, i.own) ? null : i.own) : this.ep(h, i.proc); if (ep) this.dial(i, ep); else { i.retry = t + 5; this.sinkhole(i); } } continue; }
        i.next -= dt; const busy = this.ops.some(o => o.conn === c); if (i.next <= 0 && !busy) { const slow = t < this.quietUntil ? 2.2 : 1; c.beacon.every = i.every * slow; i.next = c.beacon.every * (1 + this.r.float(-1, 1) * c.beacon.jitter); this.beat(i, c); } else if (c.state === 'ESTABLISHED' && !busy && t - c.openT > 1.3) c.state = 'TIME_WAIT';
      }
      for (const m of this.miners) if (m.alive() && m.h.online && m.h.conns.includes(m.cn) && !w.egress(m.h, this.extra.pool)) { this.mined += dt; m.n = (m.n || 0) - dt; if (m.n <= 0) { m.n = 4; m.cn.hits.push(t); m.cn.out += 900; m.cn.in += 1400; } }
      if ((this._sw = (this._sw || 0) - dt) <= 0) { this._sw = 1; for (const a of this.arts) if (a.gone === null && a.obj) { if (a.kind === 'conn' && !a.obj._host.conns.includes(a.obj)) w.removed(a.obj, 'sys'); else if (a.kind === 'proc' && a.obj._host.procs.get(a.obj.pid) !== a.obj) w.removed(a.obj, 'sys'); } }
    }
    /** A blocked implant keeps knocking. The sinkhole sees who knocks: the best way to find what the block left behind. */
    sinkhole(i) {
      const h = i.host, ep = i.ep || this.infra[0], w = this.w; if (!ep || !w.domainBlocked(ep.domain) && !w.ipBlocked(ep.ip)) return; const e = h.ev('smDns', { ProcessId: i.proc.pid, QueryName: ep.domain, QueryStatus: 0, QueryResults: '::ffff:192.0.2.53;', Image: i.proc.path }); if (e) { e.odd = null; e.tid = ep.tid; }
      i.sunk = (i.sunk || 0) + 1; if (i.sunk === 2) w.alert({ sev: 'high', host: h.id, tid: ep.tid, title: `Sinkhole hit from ${h.name}`, detail: `${i.proc.name} (PID ${i.proc.pid}) keeps asking for ${ep.domain}, which you blocked. The line is cut, the program is still there.`, source: 'Sinkhole', ref: { kind: 'proc', ref: i.proc.pid } });
    }
    dial(i, ep) {
      const h = i.host, first = !i.linked && !i.used, k = this.k; i.every = i.own ? 7 : U.clamp(2.8 + 3.4 * this.skill, 3, 6); const jitter = i.own ? 0.1 : +(0.05 + 0.32 * this.stealth).toFixed(2);
      k.capture(h, () => {
        i.conn = k.conn(h, i.proc, ep, { beacon: { every: i.every, jitter }, tid: ep.tid }); i.conn.openT = this.w.t; i.linked = true; const prev = i.ep; i.ep = ep; if (!i.used) i.used = ep; i.next = i.every;
        if (first && !i.own) k.once(h, 'T1071.001', `${h.name} calls home`, `${i.proc.name} checks in with ${ep.domain} every ${Math.round(i.every * 20)} seconds or so.`); if (prev && prev !== ep) { k.step(h, 'T1008', `Switches to its backup channel`, `${prev.domain} went quiet, so ${i.proc.name} now uses ${ep.domain}.`); this.em('fallback', { imp: i, ep }); }
        if (ep.kind === 'dns') k.once(h, 'T1071.004', 'Hides its traffic in DNS lookups', 'Data travels in the host names it asks for. Slow, but almost nobody blocks port 53.'); if (ep.kind === 'alt') k.once(h, 'T1571', 'Uses port 8443 instead of 443', 'Same protocol, unusual door.');
        k.tell(ep.kind === 'dns' ? 0.4 : 0.35, 'medium', h, ep.kind === 'dns' ? 'T1071.004' : ep.tid, ep.kind === 'dns' ? 'Unusual DNS volume' : 'Connection to a newly registered domain', ep.kind === 'dns' ? `${i.proc.name} on ${h.name} is resolving long random names under ${ep.domain}.` : `${i.proc.name} on ${h.name} contacted ${ep.domain}:${ep.port}, registered nine days ago.`, { kind: 'conn', ref: i.conn.id }, 'NDR');
      });
    }
    /** One check-in: visible in netstat as a short-lived connection with a new local port. */
    beat(i, c) {
      const h = i.host, p = i.proc; c.hits.push(this.w.t); if (c.hits.length > 400) c.hits.splice(0, 100); c.lport = this.r.int(49700, 65200); c.state = c.proto === 'UDP' ? '' : 'ESTABLISHED'; c.openT = this.w.t; c.out += this.r.int(280, 900) + (this.ops.some(o => o.c.imp === i) ? 4200 : 0); c.in += this.r.int(180, 620); p.net = 0.1;
      if (c.tunnel) { c.tunnel = this.k.dnsLabel(c.ep); h.ev('smDns', { ProcessId: p.pid, QueryName: c.tunnel, QueryStatus: 0, QueryResults: 'type: 16 ‹TXT data›', Image: p.path }, { tid: 'T1071.004', _mal: c._mal }); } else h.ev('smNet', { ProcessId: p.pid, Image: p.path, User: p.user, Protocol: 'tcp', Initiated: 'true', SourceIp: h.ip, SourcePort: c.lport, DestinationIp: c.raddr, DestinationHostname: c.domain, DestinationPort: c.rport }, { tid: c.ep.tid, _mal: c._mal });
      if (c.hits.length === 14) this.k.tell(0.4, 'medium', h, c.ep.tid, 'Beaconing pattern', `${p.name} on ${h.name} contacts ${c.domain} at machine-regular intervals.`, { kind: 'conn', ref: c.id }, 'NDR');
    }

    /* ================= persistence ================= */
    /** What the persistence entry points at: the implant itself (beginners), a separate loader file, or a fileless cradle. */
    loader(i, tid, exeOnly) {
      const h = i.host, k = this.k; if (this.skill < 0.35 && i.file && i.form === 'exe' && h.fs.exists(i.file)) return { exe: i.file, args: '‹profile›', line: `"${i.file}" ‹profile›`, file: i.file, same: true };
      if (!exeOnly && (this.pick ? this.pick('loader') === 'ps' : this.r.chance(0.45))) return { exe: PS, args: '-NoP -W Hidden -C "‹download cradle›"', line: 'powershell.exe -NoP -W Hidden -C "‹download cradle›"', file: null };
      const s = k.spot(h, sam(i.user), i.lvl >= 2 || exeOnly), n = k.file(h, s.path, { tid, by: i.proc, size: k.r.int(22000, 90000), label: 'Small loader that fetches a fresh implant when it is started', hint: 'Quarantine it together with the entry that starts it.' }); return { exe: n.path, args: '‹stage›', line: `"${n.path}" ‹stage›`, file: n.path };
    }
    addPersist(p) { p.t0 = null; p.alive = () => p.art.gone === null; this.persist.push(p); this.em('persist', { p }); return p; }
    viable(p) { const h = p.host; return p.alive() && !p.door && !h.isolated && (h.online || h.offlineUntil > 0) && (!p.ld.file || h.fs.exists(p.ld.file)) && (p.fam === 'rat' ? !this.w.egress(h, this.extra.relay) : !!this.ep(h.online ? h : null)); }
    stepPersist() {
      const t = this.w.t;
      for (const p of this.persist) {
        if (!p.alive() || p.door) continue; const h = p.host; if (!h.online || h.isolated) { p.t0 = null; continue; }
        if (p.fam === 'task' && !p.slow && t > (p.tick || 0)) { p.tick = t + 45; if (p.obj.state === 'Ready') h.runTask(p.obj); }
        if (this.on(h) || p.dud) { p.t0 = null; continue; } if (p.t0 === null) { const [a, b] = REVIVE[p.slow ? 'runkey' : p.fam] || [20, 40]; p.t0 = t + this.r.float(a, b) * (h.role === 'workstation' || p.fam !== 'runkey' ? 1 : 1.6) / Math.sqrt(this.speed); continue; }
        if (t < p.t0) continue; p.t0 = null; if (p.ld.file && !h.fs.exists(p.ld.file)) { p.dud = true; this.w.log({ side: 'env', host: h.id, tid: p.tid, title: `${p.art.label.split(/ that |: /)[0]} fires into nothing`, detail: `${p.ld.file} is gone, so there is nothing left to start.` }); this.em('dud', { p }); continue; } if (this.viable(p)) this.revive(p);
      }
    }
    revive(p) {
      const h = p.host, k = this.k; k.capture(h, () => {
        let par; const svch = h.procs.get((h.svc('Schedule') || {}).pid) || h.find('svchost.exe');
        if (p.fam === 'task') { h.runTask(p.obj); par = svch; k.note('TaskScheduler 200', h); } else if (p.fam === 'service' || p.fam === 'rat') par = h.find('services.exe'); else if (p.fam === 'wmi') par = h.find('WmiPrvSE.exe') || h.spawn({ path: S32 + 'wbem\\WmiPrvSE.exe', cmd: S32 + 'wbem\\wmiprvse.exe -secured -Embedding', ppid: svch.pid, user: 'NT AUTHORITY\\NETWORK SERVICE', integrity: 'System', session: 0 });
        else if (p.fam === 'webshell') { const w3 = h.find('w3wp.exe'); if (!w3) return; k.iis(h, this.ep(null) ? this.ep(null).ip : '-', 2, true); par = k.proc(h, { path: S32 + 'cmd.exe', cmd: 'cmd.exe /c ‹command from web shell›', par: w3, user: p.user, integrity: 'High', session: 0, tid: 'T1505.003', label: 'Shell started through the web shell', hint: 'Find the .aspx file that does not belong and delete it.' }); k.tell(0.8, 'high', h, 'T1505.003', 'Web server spawned a command shell', `w3wp.exe started cmd.exe again on ${h.name}.`, { kind: 'proc', ref: par.pid }); }
        else { if (p.fam === 'runkey' && h.user) { const s = h.sessions.find(x => x.type === 'interactive' && !x._mal); if (s) h.logoff(s); h.logon('HALDEN\\' + h.user, 'interactive'); k.note('Security 4624', h); } par = h.find('explorer.exe') || h.find('winlogon.exe'); }
        const how = { task: 'restarted by the scheduled task', service: 'restarted by its service', wmi: 'restarted by the WMI subscription', runkey: `restarted when ${h.user || 'an administrator'} signed in`, ifeo: `started when somebody opened ${p.app}`, webshell: 'uploaded again through the web shell', rat: 'restarted by the support service' }[p.fam]; let im;
        if (p.fam === 'rat') { const pr = k.proc(h, { path: p.ld.exe, cmd: p.ld.line, par, user: p.user, integrity: 'System', signer: 'HelpBeam Software Ltd', svc: p.obj.name, tid: 'T1219', label: 'Remote support tool, back again', hint: 'Delete the service, not just the process.' }); p.obj.state = 'Running'; p.obj.pid = pr.pid; im = this.addImplant({ host: h, proc: pr, user: p.user, integrity: 'System', file: p.ld.exe, form: 'rat', own: this.extra.relay }); }
        else if (p.ld.same) { const pr = k.proc(h, { path: p.ld.exe, cmd: p.ld.line, par, user: p.user, integrity: p.integrity, svc: p.fam === 'service' ? p.obj.name : null, tid: p.tid, label: `Implant ${how}`, hint: 'Killing it is not enough. Remove what restarts it.' }); im = this.addImplant({ host: h, proc: pr, user: p.user, integrity: p.integrity, file: p.ld.file, form: 'exe' }); if (p.fam === 'service') { p.obj.state = 'Running'; p.obj.pid = pr.pid; } }
        else { let ld = par; if (p.fam !== 'webshell') { ld = k.proc(h, { path: p.ld.exe, cmd: p.ld.line, par, user: p.user, integrity: p.integrity, tid: p.tid, label: `Loader ${how}`, hint: 'Remove what restarts it.' }); this.after(2, () => k.exit(h, ld)); } else this.after(3, () => k.exit(h, par)); im = this.spawnImplant(h, { user: p.user, integrity: p.integrity, par: ld, sys: p.integrity !== 'Medium', how, tid: p.tid }); }
        if (!im) return; k.step(h, p.tid, `Comes back on ${h.name}`, `${im.proc.name} (PID ${im.proc.pid}) ${how}.`, k.evid); this.em('revived', { imp: im, p }); k.tell(0.4, 'medium', h, p.tid, `Known pattern returned on ${h.name}`, `${im.proc.name} was started by ${im.proc.parentName}. Something on this machine keeps restarting it.`, { kind: 'proc', ref: im.proc.pid });
      });
    }

    /* ================= planner ================= */
    urgency() { return U.clamp((this.frac() - 0.42) / 0.25, 0, 1); }
    /** Out of time or nearly caught: skip the preparation and grab what is reachable. */
    hurry() { return this.urgency() > 0.7 || this.smash; }
    /** A way back in and a look around come before anything loud. */
    prep() { if (this.hurry()) return true; if (this.frac() < DWELL) return false; if (this.relaxed) return true; const n = new Set(this.persist.filter(p => p.alive()).map(p => p.host.id)).size, big = this.w.hostList.length > 3; return n >= (big && this.skill >= 0.5 ? 2 : 1) && this.knows('hosts0', 'hosts', 'T1018') && (this.objective !== 'domain' || this.knows('admins', 'admins', 'T1087.002')); }
    ready() {
      if (this.hurry()) return true; if (!this.prep()) return false; const H = this.w.hosts;
      switch (this.objective) { case 'ransomware': { const b = H['BK-01'], main = H['FS-01'] ? [H['FS-01']] : this.goalHosts(); return (!b || b.backupsGone || b.isolated || !b.online || !this.reachable(b)) && main.some(h => h.noShadow) && main.every(h => !this.on(h, 2) || !this.stoppable(h).length || this.did('svcstop' + h.id)); } case 'exfil': return this.known.shares || !H['FS-01'] || !this.ok('T1135'); case 'wipe': return !this.missingGoals().filter(h => h.online && !h.isolated && this.reachable(h)).length; default: return true; }
    }
    reachable(h) { return this.on(h, 2) || this.creds.some(c => this.credFor(c, h)) || this.stoneHosts().length > 0; }
    /** Implants that could still do something: not on a dead or isolated machine, and with a way to call home. */
    active() { return this.live().filter(i => i.host.online && !i.host.isolated && (i.own ? !this.w.egress(i.host, i.own) : this.ep(i.host, i.proc))); }
    needEntry() {
      if (this.idle > 8 && this.linked().length && !this.pendingMail().length && !this.busy('entry') && (this.reentry > 0 || this.paid)) return true; // stuck on machines that lead nowhere: open a second front
      return !this.active().length && this.w.t >= this.regroup && !this.pendingMail().length && this.w.t > this.incoming && !this.persist.some(p => this.viable(p) && !p.dud) && !this.busy('entry') && (!this.gotIn || this.reentry > 0 || this.paid);
    }
    /** Loot on a machine that is lost for good is written off, so the attacker collects again elsewhere. */
    forgetLoot() { const l = this.loot; if (!l || this.on(l.h) || this.persist.some(p => p.host === l.h && this.viable(p) && !p.dud)) { this.lootLost = 0; return; } if ((this.lootLost = (this.lootLost || 0) + 1) < 5) return; this.lootLost = 0; this.loot = null; this.boxes.delete(l.h.id); }
    candidates() {
      const out = [], entry = this.needEntry(); for (const d of B.Arsenal) {
        const isE = d.phase === 'entry' || d.id === 'mfa'; if (isE ? !entry : !this.linked().length) continue; if (d.phase === 'entry' ? false : !this.ok(d.tid) && !this.ok((d.tid === 'T1021.002' && 'T1550.002') || (d.tid === 'T1055.012' && 'T1055.001') || (d.tid === 'T1039' && 'T1005') || d.tid)) continue;
        for (const c of d.opts(this, this.k)) { const tid = c.tid || d.tid; if (d.phase !== 'entry' && !this.ok(tid) || this.ops.some(o => o.def.id === d.id && (o.c.key || '') === (c.key || '')) || c.imp && this.ops.some(o => o.c.imp === c.imp && (this.linked().length > 1 || d.phase === 'impact'))) continue;
          let s = d.score(this, c); if (s <= 0) continue; const big = /impact|exfil|collect|entry/.test(d.phase); s *= Math.pow(big ? 0.85 : 1 - 0.5 * this.adapt, this.caught[tid] || 0) * Math.pow(big ? 0.9 : d.phase === 'lateral' ? 0.8 : 0.55, this.failed(d.id)); if (this.w.t < this.quietUntil && !big) s *= 0.5; if (this.hurry() && /discovery|stealth/.test(d.phase)) s *= 0.3; s *= this.r.float(0.86, 1.16);
          const sn = this.inScript(d, tid); if (sn >= 0) s += sn ? 60 : 1000; if (this.hint && this.hint.until > this.w.t && this.hint.id === d.id && (this.hint.key === undefined || this.hint.key === c.key)) s += 45; out.push({ d, c, tid, s }); }
      } return out.sort((a, b) => b.s - a.s);
    }
    inScript(d, tid) { return this.script.findIndex(s => s === d.id || s === tid || s.id === d.id); }
    think() {
      this.forgetLoot();
      const cs = this.candidates(), best = cs[0]; if (!best || best.s < 12 && !this.needEntry()) { this.idle++; if (this.idle >= 3 && !this.gotIn) this.openEntry = true; if (this.idle >= 4 && this.linked().length) { this.relaxed = true; this.smash = this.idle > 8; } this.cool = 2.5; return; } this.idle = 0; if (best.s >= 45) this.strong = this.w.t; else if (this.w.t - (this.strong || this.t0) > 45) this.relaxed = true; let x = best; if (best.s < 900 && this.skill < 0.5) { const top = cs.filter(c => c.s > best.s * 0.8).slice(0, 3); x = this.r.weighted(top, c => c.s); }
      const advisor = this.advisor || (B.Live && B.Live.on ? B.Live.advise : null); if (advisor && cs.length >= 3) { const top = cs.slice(0, 5); advisor(this.brief(), top.map((c, n) => ({ id: 'm' + n, name: c.d.plain, where: c.c.to ? c.c.to.name : c.c.imp ? c.c.imp.host.name : '' })), this).then(a => { if (!a || this.w.over || this.evicted) return; const n = top.findIndex((_, j) => 'm' + j === a.pick); if (n >= 0) this.hint = { id: top[n].d.id, key: top[n].c.key, until: this.w.t + 22 }; }).catch(() => { }); }
      this.begin(x.d, x.c, x.tid);
    }
    /** What the live-mode advisor may know: only what the attacker itself can see. */
    brief() { return { objective: OBJ_NAME[this.objective], phase: this.phase(), footholds: this.live().map(i => ({ host: i.host.name, rights: i.integrity, online: i.linked })), stolenAccounts: this.creds.length, heat: +this.heat.toFixed(1), implantsLost: this.lost, timeLeft: Math.round(this.w.shift - this.w.t), progress: +this.progress().toFixed(2) }; }
    begin(d, c, tid) {
      const sp = this.speed * (1 + 0.25 * this.urgency()), h = c.h || (c.imp && c.imp.host) || null; const op = { def: Object.assign({}, d, { tid }), c, h, live: true, procs: [], conns: [], conn: null, evid: [], t0: this.w.t, guard: null, dur: d.dur[0] >= 900 ? 900 : this.r.float(d.dur[0], d.dur[1]) / sp }; op.left = op.dur; op.title = d.title(c);
      if (d.phase === 'entry' && this.gotIn && !this.paid) { this.reentry--; this.paid = true; } const sn = this.inScript(d, tid); if (sn >= 0) this.script.splice(sn, 1);
      if (d.phase === 'entry' || d.id === 'mfa') { this.exposed(c.ep); if (this.cfg.head && !this.gotIn && d.phase === 'entry') op.left = op.dur = this.cfg.head; } this.act(tid, h, 'start', op.title); this.used[tid] = (this.used[tid] || 0) + 1; this.em('act', { op, tid, h }); this.ops.push(op); let r; this.k.capture(h, () => { r = d.start(this, this.k, c, op); }, op.evid); const mark = this.w.log({ side: 'red', host: h ? h.id : null, tid, title: op.title, detail: '', evid: [], phase: 'start' }); mark.detail = op.procs[0] ? `${op.procs[0].name} (PID ${op.procs[0].pid}) on ${op.procs[0]._host.name}.` : c.imp ? `From ${c.imp.proc.name} on ${c.imp.host.name}.` : 'From the outside.'; mark.evid = op.evid.slice(); if (r === false) this.abort(op, 'av');
    }
    stepOps(dt) {
      for (const op of this.ops.slice()) {
        if (!op.live) continue; const c = op.c, h = c.imp && c.imp.host; let why = null; if (op.procs.some(p => p._host.procs.get(p.pid) !== p)) why = 'killed'; else if (c.imp && !op.def.auto && !c.imp.alive()) why = 'implant'; else if (h && !h.online) why = 'offline'; else if (c.imp && !op.def.auto && !c.imp.linked) { op.dark = (op.dark || 0) + dt; if (op.dark > 3) why = 'c2'; } else if (op.guard) why = op.guard(); if (why) { this.abort(op, why); continue; } if (this.w.over) return;
        op.left -= dt; if (op.def.tick) this.k.capture(op.h, () => op.def.tick(this, this.k, c, op, dt), op.evid); if (op.left > 0) continue; let r; op.live = false; this.k.capture(op.h, () => { r = op.def.done(this, this.k, c, op); }, op.evid); this.close(op); if (r === false) { this.fail(op.def.id); this.act(op.def.tid, op.h, 'fail', op.title); this.w.log({ side: 'red', host: op.h ? op.h.id : null, tid: op.def.tid, title: op.title, detail: 'It did not work.', evid: op.evid, phase: 'fail' }); continue; }
        this.act(op.def.tid, op.h, 'done', op.title); this.w.log({ side: 'red', host: op.h ? op.h.id : null, tid: op.def.tid, title: op.title, detail: r || '', evid: op.evid.slice(0, 10), phase: 'done', took: +(this.w.t - op.t0).toFixed(1) }); this.em('done', { op, tid: op.def.tid, h: op.h }); this.checkObjective(op); if (this.w.over) return;
      }
    }
    close(op) { op.live = false; const i = this.ops.indexOf(op); if (i >= 0) this.ops.splice(i, 1); for (const p of op.procs) this.k.exit(p._host, p); for (const c of op.conns) if (c._host.conns.includes(c)) { c._host.closeConn(c); this.w.removed(c, 'red'); } if (op.conn && op.conn !== (op.c.imp || {}).conn && op.conn._host.conns.includes(op.conn)) { op.conn._host.closeConn(op.conn); this.w.removed(op.conn, 'red'); } this.cool = Math.max(this.cool, this.pause()); }
    pause() { const quiet = this.w.t < this.quietUntil ? 1.8 : 1; return THINK * (1.1 - 0.25 * this.skill) * this.r.float(0.7, 1.3) * quiet * (1 - 0.4 * this.urgency()) / this.speed; }
    abort(op, why) {
      const TXT = { killed: 'You killed the tool while it was working.', implant: 'The implant running it was killed.', c2: 'Lost contact with the implant in the middle of it.', offline: 'The machine went down.', isolated: 'The target was isolated.', 'no-route': 'The connection was cut.', creds: 'The stolen credential stopped working.', patched: 'The hole was patched while it was being used.', 'ip-blocked': 'The source address was blocked.', av: 'Antivirus stopped it.', 'loot-gone': 'The stolen files were deleted before they left.', blocked: 'The upload was cut off.', mfa: 'MFA was switched on.', 'key-removed': 'The registry key vanished.', 'file-removed': 'The planted file vanished.' };
      if (why === 'loot-gone' && this.loot && this.loot.node._deleted) { this.loot = null; this.boxes.clear(); } this.close(op); this.fail(op.def.id); if (why !== 'av') this.heat += 0.25; if (/exfil|impact/.test(op.def.phase)) this.cool = Math.max(this.cool, this.r.float(9, 14)); // caught in the act: regroup before the next attempt
      this.act(op.def.tid, op.h, 'fail', op.title); this.w.log({ side: 'red', host: op.h ? op.h.id : null, tid: op.def.tid, title: op.title + ': interrupted', detail: TXT[why] || why, evid: op.evid.slice(0, 6), phase: 'fail' }); this.em('foiled', { op, why, tid: op.def.tid, h: op.h });
    }

    /* ================= objective, status, eviction ================= */
    encFraction() { const main = this.w.hosts['FS-01'] ? [this.w.hosts['FS-01']] : this.w.hostList.filter(h => h.role === 'workstation' && h.id !== 'SOC-01'); let e = 0, n = 0; for (const h of main) { const v = this.victims(h); n += Math.min(60, v.length); e += Math.min(60, v.filter(f => f.enc).length); } return n ? e / n : 0; }
    checkObjective(op) {
      const w = this.w, id = op.def.id, fin = (kind, tid, reason, data) => { this.won = true; this.em('won', { kind }); w.finish({ win: false, kind, tid, reason, data }); };
      if (id === 'encrypt' && this.encFraction() >= 0.55) fin('ransomware', 'T1486', `${w.stats.encrypted} files were encrypted. ${w.hosts['BK-01'] && w.hosts['BK-01'].backupsGone ? 'The backups were destroyed first, so there is nothing to restore from.' : 'Recovery will take days.'}`, { files: w.stats.encrypted, hosts: w.hostList.filter(h => h.encrypted).map(h => h.id), backups: !(w.hosts['BK-01'] || {}).backupsGone });
      if (op.def.phase === 'exfil') fin(this.objective === 'mailtheft' ? 'mailtheft' : 'exfil', op.def.tid, `${w.lost.length} ${this.objective === 'mailtheft' ? 'mail folders' : 'documents'} (${U.bytes(this.loot.node.size)}) left through ${op.conn.domain}.`, { files: w.lost.slice(), bytes: this.loot.node.size, dest: op.conn.domain });
      if (this.objective === 'domain' && (id === 'dcsync' || id === 'ntds')) fin('domain', op.def.tid, 'Every password hash in the domain was copied, including krbtgt. The attacker can now be anyone.', { accounts: [...w.domain.users.values()].filter(u => !u.canary).map(u => ({ sam: u.sam, full: u.full, admin: u.groups.includes('Domain Admins') })), via: id });
      if (id === 'wipe') { if (this.wiped.size >= this.wipeNeed()) fin('wipe', 'T1485', `${[...this.wiped].join(', ')} were wiped and will not start again.`, { hosts: [...this.wiped], files: w.lost.length }); }
    }
    wipeNeed() { return Math.min(this.w.hostList.filter(h => /server|web|backup/.test(h.role)).length, this.hurry() ? 2 : 3); }
    mineGoal() { return 90 + 50 * Math.min(4, this.goalHosts().length); }
    progress() {
      if (this.won) return 1; const g = this.goalHosts().length || 1, miss = this.missingGoals().length; let p = this.gotIn ? 0.1 : this.pendingMail().length ? 0.05 : 0; if (this.persist.some(x => x.alive())) p += 0.08; if (this.creds.length) p += 0.08; if (this.gotIn) p += 0.24 * (this.objective === 'domain' ? (this.daCred() ? 1 : miss < g ? 0.5 : 0) : 1 - miss / g); let o = 0; const run = id => this.ops.find(x => x.def.id === id);
      if (this.objective === 'ransomware') o = Math.max(this.encFraction() / 0.55 * 0.9, (this.w.hosts['BK-01'] || {}).backupsGone ? 0.2 : 0); else if (this.objective === 'miner') o = this.mined / this.mineGoal(); else if (this.objective === 'wipe') o = this.wiped.size / this.wipeNeed(); else if (this.objective === 'domain') { const x = run('dcsync') || run('ntds'); o = x ? 1 - x.left / x.dur : 0; } else o = this.loot ? 0.15 + (this.loot.stage === 'packed' ? 0.1 : 0) + 0.75 * ((this.loot.sent || 0) / this.loot.node.size || 0) : 0; return U.clamp(p + 0.5 * o, 0, 0.99);
    }
    phase() { if (this.evicted) return 'evicted'; if (this.ops.some(o => /impact|exfil/.test(o.def.phase))) return 'objective'; if (!this.live().length) return this.gotIn ? 'dark' : 'entry'; if (this.loot || this.creds.length && !this.missingGoals().length) return 'objective'; if (this.creds.length || new Set(this.live().map(i => i.host)).size > 1) return 'expand'; return 'foothold'; }
    /** Reason the attacker still counts as present, or null. */
    presence() {
      /* Cut off is not cleaned up: isolated machines and blocked channels only buy time. */
      if (this.live().length) return 'implant'; if (this.persist.some(p => this.armed(p))) return 'persistence';
      if (this.ops.some(o => o.def.auto || o.def.phase === 'entry')) return 'operation'; if (this.miners.some(m => m.alive() && m.h.online && !this.w.egress(m.h, this.extra.pool))) return 'miner'; if (this.w.t <= this.incoming) return 'incoming'; if (this.pendingMail().length) return 'mail'; if (this.canEnter()) return 'reentry';
      if ((!this.gotIn || this.reentry > 0) && this.w.hostList.some(h => h.isolated && h.role !== 'honeypot')) return 'waiting'; /* nobody can be thrown out of a network that is switched off */ return null;
    }
    /** Would this autostart work again as soon as the machine is back on the network? */
    armed(p) { return p.alive() && !p.door && !p.dud && !p.host.wiped && (!p.ld.file || p.host.fs.exists(p.ld.file)); }
    /** Implants without any channel left: real ones carry a second list, or fetch a new address from somewhere harmless. */
    stepStranded(dt) { if (this.ep(null) || !this.live().some(i => i.host.online && !i.host.isolated && !i.own) && !this.persist.some(p => this.armed(p) && p.host.online && !p.host.isolated)) { this.dry = 0; return; } this.dry = (this.dry || 0) + dt; if (this.dry > (24 + 9 * Math.min(5, this.did('fresh'))) * (1.25 - 0.4 * this.adapt)) { this.dry = 0; this.count('fresh'); this.freshInfra(); } }
    /** Is there any way back in, and budget for it? */
    canEnter() {
      /* Thrown out early in the shift: the crew regroups and tries again, whatever the level's budget says. */
      const dry = !this.ep(null), owed = this.script.length > 0 && this.frac() < 0.6; // the level has not shown its signature techniques yet
      if (this.gotIn && this.reentry > 0 && this.phishLeft < 1) this.phishLeft = 1; // a second attempt always includes the post office
      const open = () => (!this.gotIn || this.reentry > 0 || this.paid) && !!this.ep(null) && B.Arsenal.some(d => (d.phase === 'entry' || d.id === 'mfa' && this.ok(d.tid)) && d.opts(this, this.k).some(c => d.score(this, c) > 0));
      if (open()) return true; if (!(this.frac() < SECOND_WIND || owed) || this.bonus >= (this.cfg.second === undefined ? 2 : this.cfg.second) + (owed ? 2 : 0)) return false;
      const was = [this.reentry, this.phishLeft]; if (dry) this.freshInfra(); if (this.gotIn && this.reentry <= 0 && !this.paid) this.reentry++; this.phishLeft = Math.max(1, this.phishLeft); if (open()) { this.bonus++; return true; } [this.reentry, this.phishLeft] = was; return false;
    }
    status() { const live = this.live(), here = this.evicted ? null : this.presence(); return { footholds: live.map(i => ({ host: i.host.id, integrity: i.integrity, c2: i.linked && i.ep ? i.ep.domain : null, pid: i.proc.pid })), phase: this.phase(), progress: this.progress(), objective: this.objective, objectiveName: OBJ_NAME[this.objective], evicted: this.evicted, dark: !live.some(i => i.linked) && !!here, presence: here, infraLeft: this.infra.filter(e => !(this.w.ipBlocked(e.ip) || this.w.domainBlocked(e.domain) || e.tunnel && this.w.edge.dnsFilter)).length, reentry: Math.max(0, this.reentry), phish: this.phishLeft, heat: this.heat }; }
    checkEvicted(dt) {
      if ((this._ev = (this._ev || 0) + dt) < 0.5) return; const el = this._ev; this._ev = 0; if (this.presence()) { this.gone = 0; return; } this.gone += el; if (this.gone < 10) return; this.evicted = true; this.em('evicted', {}); for (const op of this.ops.slice()) this.close(op); for (const i of this.live()) if (!i.host.isolated) this.k.exit(i.host, i.proc);
      const reason = 'No implant, no working persistence and no way back in. The attacker is out.'; if (this.cfg.onEvicted) this.cfg.onEvicted(this, reason); else this.w.finish({ win: true, kind: 'evicted', reason });
    }
    step(dt) {
      if (this.evicted || this.w.over) return; const t = this.w.t; this.heat = Math.max(0, this.heat - dt * 0.006);
      for (let n = 0; n < this.timers.length; n++) if (t >= this.timers[n].t) { const [x] = this.timers.splice(n--, 1); x.fn(); if (this.w.over) return; }
      this.stepImplants(dt); this.stepStranded(dt); this.stepPersist(); this.stepMail(); this.stepOps(dt); if (this.w.over) return;
      if (this.heat > 1.1 && this.skill >= 0.5 && t > this.quietUntil + 60 && !this.hurry()) { this.quietUntil = t + this.r.float(10, 18); this.em('quiet', {}); } if (!this.smash && this.lost >= 3 && this.live().length === 1 && this.progress() > 0.4) { this.smash = true; this.em('smash', {}); }
      this.cool -= dt; if (this.cool <= 0 && this.ops.length < this.nOps) { this.cool = this.pause() * (this.nOps > 1 ? 0.7 : 1); this.think(); }
      if (this.objective === 'miner' && this.mined >= this.mineGoal()) { this.won = true; const hs = this.miners.filter(m => m.alive()).map(m => m.h.id); this.em('won', { kind: 'miner' }); this.w.finish({ win: false, kind: 'miner', tid: 'T1496.001', reason: `${hs.length} machines mined for hours before anyone turned them off.`, data: { hosts: hs, cost: Math.round(this.mined * 41) } }); return; } this.checkEvicted(dt);
    }
  }
  Attacker.OBJECTIVES = OBJ_NAME; B.Attacker = Attacker; B.Implant = Implant;
  B.mailId = w => 'M' + (w._mid = (w._mid || 2000) + 1);

  /* ================= phishing mail: templates from content if present, otherwise these ================= */
  const FALL = [
    { v: 'macro', name: 'Rheinkai Billing', box: 'billing', subject: 'Corrected invoice {ref} for shipment {ship}', body: 'Hello {first},\n\nour last invoice listed the wrong fuel surcharge. The corrected version is attached.\n\nThe document is protected. If you only see a grey page, choose "Enable Editing" and then "Enable Content".\n\nPlease confirm today, the payment run closes at noon.\n\nKind regards\nBilling desk', attach: ['Invoice_{ref}_corrected.docm', 'Rate_Adjustment_{ref}.xlsm'] },
    { v: 'macro', name: 'Tender Office', box: 'tender', subject: 'Request for quotation: 14 pallets Basel to Rotterdam', body: 'Hello {first},\n\nplease find our request for quotation attached. Volumes and pickup windows are in the document, you need to enable content to see the table.\n\nWe decide this afternoon.\n\nBest regards\nTender Office', attach: ['RFQ_{ref}.docm'] },
    { v: 'exe', name: 'Parcel Desk', box: 'dispatch', subject: 'Delivery {ship} could not be completed', body: 'Dear {first},\n\na delivery addressed to you is held at our depot. Open the attached label to choose a new date. After 24 hours it goes back to the sender.\n\nParcel Desk', attach: ['Label_{ship}.pdf.exe', 'Delivery_note_{ref}.pdf.exe'] },
    { v: 'hta', name: 'HR Portal', box: 'hr-portal', subject: 'Action needed: confirm your holiday balance', body: 'Hello {first},\n\nyour remaining holiday for 2026 does not match our records. Please open the attached form and confirm it before Friday, otherwise the days will lapse.\n\nHR Portal', attach: ['Holiday_form_{ref}.hta'] },
    { v: 'link', name: 'Customs Service Desk', box: 'customs', subject: 'Customs hold on shipment {ship}', body: 'Hello {first},\n\nshipment {ship} is on hold because a declaration is missing. You need our viewer to open the file:\n\n{link}\n\nStorage fees start tomorrow.\n\nCustoms Service Desk', link: 'Open declaration {ship}', path: '/files/viewer' },
    { v: 'clickfix', name: 'Document Exchange', box: 'share', subject: '{full}, a document is waiting for you', body: 'Hello {first},\n\na partner shared a document with you. To keep robots out, the page asks for a short verification before it opens:\n\n{link}\n\nThe link works for two hours.', link: 'View shared document', path: '/verify' },
    { v: 'harvest', name: 'IT Service', box: 'it-service', subject: 'Your password expires today', body: 'Hello {first},\n\nyour password expires today at 17:00. Keep your current one by signing in here:\n\n{link}\n\nIf you do nothing you will lose access to mail and the file shares.\n\nIT Service', link: 'Keep my current password', path: '/signin' }
  ];
  const INTERNAL = [{ subject: 'Can you check this before the meeting?', body: 'Hi {first},\n\ncan you have a quick look at the attached list? I need a second pair of eyes before the meeting.\n\nYou may have to click "Enable Content", it came out of the old template.\n\nThanks!\n{from}', attach: ['Checklist_{ref}.docm'] }, { subject: 'Printer list, please confirm', body: 'Hi {first},\n\nI got this from facilities, does it match what you have? The table only shows after you enable content.\n\n{from}', attach: ['Printers_{ref}.docm'] }];
  B.Phish = {
    /** Mail for one victim: a template from the content pack that fits department and variant, or a generic lure. */
    make(a, v, h, u, lure, internal) {
      const P = (B.Emails && B.Emails.phish) || [], ext = t => ((t.attach && t.attach[0] || {}).name || '').split('.').pop().toLowerCase(), sender = internal && internal.from;
      /* Generic templates (v) are filled in; the others are written for one person and only fit that department. */
      const fits = t => { if (a.usedTpl.has(t)) return false; if (t.v) return internal ? t.internal && (v.id === 'macro' || t.v === v.id) : !t.internal && t.v === v.id; if (t.dept !== u.dept && t.dept !== 'any') return false; if (internal) return t.kind === 'internal' && t.from.includes('<' + sender + '@') && ({ macro: /docm|xlsm/, exe: /zip|iso|exe/ }[v.id] || /^$/).test(ext(t)); if (t.kind === 'link') return v.id === 'link' || v.id === 'harvest' && /sign-in|login/i.test(t.links[0].bad); return t.kind === 'clickfix' ? v.id === 'clickfix' : t.kind === 'attachment' && ({ macro: /docm|xlsm/, exe: /exe|zip|iso/, hta: /hta/ }[v.id] || /^$/).test(ext(t)); };
      const own = P.filter(fits), t = own.length ? a.r.weighted(own, x => Math.exp(-4 * Math.abs((x.diff === undefined ? 0.4 : x.diff) - a.skill))) : null; if (t) a.usedTpl.add(t); return t && !t.v ? this.real(a, t, u) : this.fill(t || this.pick(a, v, lure, internal), a, h, u, lure, internal);
    },
    real(a, t, u) { if (t.domain && !a.w.c2.some(c => c.domain === t.domain)) a.w.c2.push({ ip: null, domain: t.domain, tid: 'T1566.002', seen: true }); return { from: t.from, to: `${u.full} <${u.sam}@halden.example>`, subject: t.subject, body: t.body, attach: t.attach.map(x => Object.assign({}, x)), links: t.links.map(x => Object.assign({}, x)), auth: Object.assign({}, t.auth), replyTo: t.replyTo, lookalike: t.lookalike, tells: t.tells }; },
    /** B.Emails.phish entries may carry a variant in `v` or `variant`; anything without one is ignored here. */
    pick(a, v, lure, internal) { const own = B.Emails && Array.isArray(B.Emails.phish) ? B.Emails.phish.filter(t => internal ? t.internal : !t.internal && (t.v || t.variant) === v.id) : []; const pool = own.length ? own : internal ? INTERNAL : FALL.filter(t => t.v === v.id); return a.r.pick(pool); },
    fill(t, a, h, u, lure, internal) {
      const r = a.r, first = u.full.split(' ')[0], ref = 'HP-' + r.int(20100, 20990), ship = 'HPL' + r.int(400000, 899999), from = internal ? a.w.du(internal.from) : null; const sub = s => String(s || '').replace(/\{(\w+)\}/g, (m, k) => ({ first, full: u.full, ref, ship, from: from ? from.full.split(' ')[0] : '', link: '[' + f2(t.link) + ']', domain: lure.domain }[k] === undefined ? m : { first, full: u.full, ref, ship, from: from ? from.full.split(' ')[0] : '', link: '[' + f2(t.link) + ']', domain: lure.domain }[k])), f2 = s => typeof s === 'string' ? s.replace('{ship}', ship).replace('{ref}', ref) : s && s.text || 'Open';
      const file = t.attach && t.attach.length ? sub(typeof t.attach[0] === 'string' ? r.pick(t.attach) : t.attach[0].name) : null, dom = internal ? 'halden.example' : lure.domain, addr = internal ? `${from.full} <${from.sam}@halden.example>` : `${t.name || 'Service Desk'} <${t.box || 'service'}@${dom}>`;
      const bad = file && (/\.(docm|xlsm)$/i.test(file) ? 'Office document with macros' : /\.pdf\.exe$/i.test(file) ? 'A program pretending to be a PDF' : /\.hta$/i.test(file) ? 'HTML application: runs as a program' : 'Active content'); const link = t.link ? { text: f2(t.link), href: `https://${dom}${t.path || '/open'}?id=${r.hex(6)}`, bad: 'Leads to ' + dom + ', first seen today' } : null;
      return { from: addr, to: `${u.full} <${u.sam}@halden.example>`, subject: sub(t.subject), body: sub(t.body), attach: file ? [{ name: file, size: r.int(48000, 900000), bad }] : [], links: link ? [link] : [], auth: internal ? { spf: 'pass', dkim: 'pass', dmarc: 'pass' } : { spf: r.pick(['fail', 'softfail', 'none']), dkim: r.pick(['none', 'fail']), dmarc: 'fail' }, replyTo: internal ? undefined : r.chance(0.4) ? `replies@${a.lures[1].domain}` : undefined, lookalike: internal ? undefined : lure.why };
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
