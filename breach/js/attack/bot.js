/* A simulated analyst for balancing. It sees only what a player can see (alerts, reports, process, connection, task, service,
   registry, mail and account lists) and changes the world only through world.act. It never reads ground truth: no _mal, _tid,
   alert.fp or world.arts. skill 0..1 sets pace, attention, triage accuracy and how much of the playbook it knows. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U;
  const DATA = /\\(appdata|temp|downloads|public|programdata)\\/i, RISKY = /\.(docm|xlsm|hta|exe|iso|zip|js|vbs)$/i, KNOWN = /(^|\.)(mailhost|newsdesk|kistenwerk|bastion-xdr|routefinder|office-supply|rheinblick|linderfrey|coldstore|halden|nordpalett|helvar-insurance|veterinary)\.example$/i;
  const LOUD = new Set(['T1486', 'T1490', 'T1489', 'T1485', 'T1003.006', 'T1003.003', 'T1003.001', 'T1041', 'T1567.002', 'T1048.003']);
  const RUN = ['HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'], IFEO = 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options';

  class Bot {
    constructor(world, cfg) {
      this.w = world; this.skill = U.clamp((cfg || {}).skill === undefined ? 0.5 : cfg.skill, 0, 1); this.r = U.rng((world.seed * 9176 + 13 + Math.round(this.skill * 1000)) >>> 0); this.todo = []; this.busy = 12 - 7 * this.skill; this.did = new Set(); this.trouble = {}; this.sweepAt = {}; this.round = 0; this.next = 25 - 12 * this.skill; this.ok = new Map(); this.base = {};
      for (const h of world.hostList) this.base[h.id] = new Set([...h.services.keys()]);
      const on = (e, f) => world.em.on(e, f); on('alert', a => this.add(this.sev(a), () => this.triage(a), 'al' + a.id)); on('report', r => this.add(r.verdict === 'clean' ? 1 : 78, () => this.respond(r))); on('mail', ({ m, what }) => { if (what === 'new' && this.r.chance(0.12 + 0.5 * this.skill)) this.later(this.r.float(6, 26 - 12 * this.skill), 40, () => this.readMail(m)); });
      this.wait = []; world.systems.push(this);
    }
    /* ---------- agenda ---------- */
    sev(a) { return { critical: 96, high: 82, medium: 60, low: 25, info: 8 }[a.sev] || 40; }
    add(p, fn, key) { if (key) { if (this.did.has(key)) return; this.did.add(key); } this.todo.push({ p: p * this.r.float(0.92, 1.08), fn, t: this.w.t }); }
    later(s, p, fn) { this.wait.push({ t: this.w.t + s, p, fn }); }
    delay() { const s = this.skill; return (13 - 9.6 * s) * this.r.float(0.6, 1.4); }
    knows(p) { return this.r.chance(U.clamp(p * (0.35 + 0.9 * this.skill), 0, 0.98)); }
    step(dt) {
      const t = this.w.t; for (let i = 0; i < this.wait.length; i++) if (t >= this.wait[i].t) { const [x] = this.wait.splice(i--, 1); this.add(x.p, x.fn); }
      this.busy -= dt; if (this.busy > 0) return; if ((this.next -= Math.max(dt, 0.25)) <= 0) { this.next = 30 - 20 * this.skill; const hs = this.w.hostList.filter(h => h.id !== 'SOC-01' && h.online && h.role !== 'honeypot'); if (hs.length) { const h = hs[this.round++ % hs.length]; this.add(30, () => this.sweep(h)); } if (this.skill > 0.55 && this.round > 2) this.add(28, () => this.harden()); }
      if (!this.todo.length) return; const i = this.todo.reduce((b, x, n) => x.p > this.todo[b].p ? n : b, 0), [x] = this.todo.splice(i, 1); this.busy = this.delay(); x.fn(); if (this.todo.length > 40) this.todo.sort((a, b) => b.p - a.p).length = 40;
    }
    act(n, p) { return this.w.act(n, p); }
    look(h, kind, ref, p) { const k = (h ? h.id : '') + kind + ref; if (this.did.has(k)) return; this.did.add(k); if (this.w.jobs.length >= this.w.jobsMax + 1) { this.did.delete(k); return this.later(2, p || 60, () => this.look(h, kind, ref, p)); } this.act('analyze', { host: h && h.id, kind, ref }); }

    /* ---------- alerts ---------- */
    triage(a) {
      const ref = a.ref, h = this.w.hosts[(ref && ref.host) || a.host], s = this.skill; this.act('ackAlert', { id: a.id, status: 'closed' }); for (const u of this.w.domain.users.values()) if (/T1021|T1550|T1569|T1047|T1133|T1621|T1110|T1003\.006/.test(a.tid) && (a.title + ' ' + a.detail).includes(u.sam) && u.sam !== 'analyst') this.suspectUser(u.sam, a.tid);
      if (a.source === 'Deception' && h) { this.trouble[h.id] = (this.trouble[h.id] || 0) + 1; this.add(90, () => this.sweep(h, true)); }
      if (!ref) { if (h) this.add(66, () => this.sweep(h, true)); return; }
      if (a.sev === 'low' && this.r.chance(0.5 - 0.4 * s)) return;
      /* Destruction in progress: act first, read later. */
      if (h && LOUD.has(a.tid) && (a.sev === 'critical') && this.r.chance(0.25 + 0.75 * s)) { if (ref.kind === 'proc') { const p = h.procs.get(+ref.ref); if (p && !h.isCritical(p)) { this.kill(h, p); this.after(h, p); if (/T1486|T1485|T1490/.test(a.tid) && s > 0.4) this.add(94, () => this.contain(h)); if (/T1003/.test(a.tid)) this.add(80, () => this.resetFrom(h)); return; } } if (ref.kind === 'conn') { const c = h.conns.find(x => x.id === ref.ref); if (c) { const p = h.procs.get(c.pid); this.block(c); if (p) this.add(92, () => this.look(h, 'proc', p.pid, 92)); this.add(75, () => this.sweep(h, true)); return; } } }
      /* Shooting from the hip: the classic way to break something innocent. */
      if (h && ref.kind === 'proc' && this.r.chance(0.32 * (1 - s))) { const p = h.procs.get(+ref.ref); if (p && !h.isCritical(p)) return this.kill(h, p); }
      if (a.sev === 'high' || a.sev === 'critical') this.add(64, () => this.sweep(h || this.w.local, true)); this.look(h, ref.kind, ref.ref, this.sev(a));
    }
    kill(h, p) { const cs = h.conns.filter(c => c.pid === p.pid && c.domain && !KNOWN.test(c.domain)); if (this.knows(0.95)) for (const c of cs) this.block(c); this.act('killProc', { host: h.id, pid: p.pid }); }
    block(c) { if (/^10\./.test(c.raddr) && !c.domain) return; if (c.domain && !this.did.has('bd' + c.domain)) { this.did.add('bd' + c.domain); this.act('blockDomain', { domain: this.root(c.domain) }); } if (/^10\./.test(c.raddr)) { if (this.knows(0.8) && !this.w.edge.dnsFilter) this.act('dnsFilter', { on: true }); } else if (!KNOWN.test(c.domain) && this.knows(0.7) && !this.did.has('bi' + c.raddr)) { this.did.add('bi' + c.raddr); this.add(58, () => this.act('blockIp', { ip: c.raddr })); } }
    root(d) { return d.split('.').slice(-2).join('.'); }
    after(h, p) { const f = h.fs.get(p.path); if (f && f.signer !== 'Microsoft Windows' && f.signer !== 'Microsoft Corporation' && this.knows(0.95)) this.add(74, () => this.act('quarantineFile', { host: h.id, path: p.path })); for (const m of p.mods) if (m.bad && m.path && h.fs.exists(m.path) && this.knows(0.8)) this.add(72, () => this.act('quarantineFile', { host: h.id, path: m.path })); this.trouble[h.id] = (this.trouble[h.id] || 0) + 1; this.add(70, () => this.sweep(h, true)); this.later(this.r.float(14, 24), 50, () => this.sweep(h, true)); if (this.trouble[h.id] >= 3 && this.skill > 0.45) this.add(76, () => this.contain(h)); }

    /* ---------- findings ---------- */
    respond(r) {
      const h = r.host && this.w.hosts[r.host], k = r.kind, s = this.skill; if (!r.verdict || r.verdict === 'clean') return; const context = r.facts.some(f => f.k === 'Context'); if (r.verdict === 'suspicious' && context && this.r.chance(0.55 + 0.45 * s)) return; if (r.verdict === 'malicious' && this.r.chance(0.1 * (1 - s))) return; if (/T1003\.00[12]|T1112|T1555/.test(r.tid || '') && h) this.add(80, () => this.resetFrom(h)); if (r.tid === 'T1558.003') for (const u of this.w.domain.users.values()) if (u.spn) this.suspectUser(u.sam, r.tid);
      const find = (l, f) => l.find(f);
      if (k === 'proc') { const p = h && [...h.procs.values()].find(x => `${x.name} (${x.pid})` === r.label); if (p && !h.isCritical(p)) { this.kill(h, p); this.after(h, p); } else if (h) this.add(60, () => this.sweep(h, true)); }
      else if (k === 'file') { const f = r.facts.find(x => x.k === 'Path'); if (f && h) { this.act('quarantineFile', { host: h.id, path: f.v }); this.add(60, () => this.sweep(h, true)); } }
      else if (k === 'conn') { const c = h && find(h.conns, x => `${x.domain || x.raddr}:${x.rport}` === r.label); if (c) { const p = h.procs.get(c.pid); if (this.skill > 0.2) this.block(c); if (p && !h.isCritical(p)) this.look(h, 'proc', p.pid, 85); } }
      else if (k === 'task') { const t = h && find([...h.tasks.values()], x => 'task ' + x.name === r.label && x.created >= this.w.ago(0)); if (t) { this.act('taskDelete', { host: h.id, path: t.path }); this.binary(h, t.action); } }
      else if (k === 'service') { const v = h && find([...h.services.values()], x => 'service ' + x.name === r.label); if (v) { if (v.name === 'EventLog') this.act('svcStart', { host: h.id, name: v.name }); else { const pid = v.pid; this.act('svcDelete', { host: h.id, name: v.name }); if (pid && h.procs.get(pid)) this.act('killProc', { host: h.id, pid }); this.binary(h, (v.path.match(/^"?([^"]+?\.exe)/i) || [])[1]); } } }
      else if (k === 'reg') { const x = this.regs(h).find(q => q.v.name === r.label.replace('value ', '') && B.Registry.fmt(q.v) === (r.facts.find(f => f.k === 'Data') || {}).v); if (x) { this.act('regDelete', { host: h.id, path: x.key, name: x.v.name }); this.binary(h, (String(x.v.data).match(/^"?([^"]+?\.exe)/i) || [])[1]); } }
      else if (k === 'wmi') { const n = r.label.replace('WMI ', ''), x = h.wmi.find(q => q.name === n); this.act('wmiDelete', { host: h.id, name: n }); if (x) this.binary(h, (x.cmd.match(/^"?([^"]+?\.exe)/i) || [])[1]); }
      else if (k === 'mail') { const m = this.w.mail.find(x => `"${x.subject}"` === r.label && !x.quarantined); if (m) { this.act('mailQuarantine', { id: m.id }); const d = m.from.split('@').pop().replace('>', ''); if (!KNOWN.test(d) && s > 0.3) this.act('mailBlockSender', { sender: '@' + d }); const ph = this.w.hostList.find(x => x.user && m.to.includes('<' + x.user + '@')); if (ph) this.add(55, () => this.sweep(ph, true)); } }
      else if (k === 'session') { const v = h && h.sessions.find(x => 'session ' + x.user === r.label && x.src !== '-' && x.type === 'rdp'); if (v) { this.act('logoff', { host: h.id, id: v.id }); this.suspectUser(v.user.split('\\').pop(), 'T1133'); if (!/^10\./.test(v.src) && s > 0.35) this.act('blockIp', { ip: v.src }); this.add(66, () => this.sweep(h, true)); } }
      else if (k === 'av') this.act('avOn', { host: h.id, on: true }); else if (k === 'exclusion') this.act('avExclusionRemove', { host: h.id, path: r.label.replace('exclusion ', '') }); else if (k === 'fw') { const n = r.label.replace('rule ', ''); this.act('fwDelete', { host: h.id, name: n }); } else if (k === 'user') { const u = r.label.replace('account ', ''); if (h && h.users.get(u.toLowerCase())) this.act('userDisable', { host: h.id, user: u }); else this.suspectUser(u, 'T1098'); } else if (h) this.add(58, () => this.sweep(h, true));
    }
    binary(h, path) { if (!path || /\\windows\\/i.test(path)) return; const n = h.fs.get(path); if (n && !n.signer && this.knows(0.95)) this.add(73, () => this.act('quarantineFile', { host: h.id, path: n.path })); }
    suspectUser(u, tid) { const d = this.w.du(u); if (!d || u === 'analyst' || !this.knows(0.8)) return; const k = 'cr' + u + d.ver; if (this.did.has(k) || this.did.has('cr' + u + 'x3')) return; this.did.add(k); if (d.ver > 3) this.did.add('cr' + u + 'x3'); if (u === 'krbtgt') return; this.add(79, () => this.act('resetCreds', { user: u })); if (/T1133|T1621|T1110/.test(tid) && !d.mfa && !d.service && this.knows(0.7)) this.add(57, () => this.act('enableMfa', { user: u })); }
    /** Everyone who was signed in where credentials were dumped. */
    resetFrom(h) { if (this.did.has('rf' + h.id + Math.floor(this.w.t / 60))) return; this.did.add('rf' + h.id + Math.floor(this.w.t / 60)); for (const n of new Set(h.sessions.map(s => s.user.split('\\').pop()))) if (this.w.du(n) && n !== 'analyst') this.suspectUser(n, 'T1003.001'); }

    /* ---------- hunting ---------- */
    regs(h) { const o = []; for (const k of RUN) { const x = h.reg.key(k); if (x) for (const v of x.vals.values()) o.push({ key: k, v }); } const f = h.reg.key(IFEO); if (f) for (const c of f.kids.values()) for (const v of c.vals.values()) if (/^debugger$/i.test(v.name)) o.push({ key: IFEO + '\\' + c.name, v }); const ms = h.reg.key('HKCU\\Software\\Classes\\ms-settings\\Shell\\Open\\command'); if (ms) for (const v of ms.vals.values()) o.push({ key: 'HKCU\\Software\\Classes\\ms-settings\\Shell\\Open\\command', v }); return o; }
    /** Look through one machine the way a person scrolls through Task Manager, Task Scheduler, Services and the registry. */
    sweep(h, focus) {
      if (!h || !h.online || h.id === 'SOC-01') return; const gap = focus ? 7 : 20; if (this.w.t - (this.sweepAt[h.id] || -99) < gap) return; this.sweepAt[h.id] = this.w.t; const see = p => this.knows(p * (focus ? 1 : 0.62)), out = []; const seen = (k, ref, p, base) => { if (!this.did.has(h.id + k + ref) && see(base)) out.push([k, ref, p]); };
      for (const p of h.procs.values()) { if (h.isCritical(p) || !p.path || /^MsMpEng/i.test(p.name)) continue; const cs = h.conns.filter(c => c.pid === p.pid && (c.domain ? !KNOWN.test(c.domain) : false)); if (!p.signer) seen('proc', p.pid, 72, 0.85); else if (cs.length) seen('proc', p.pid, 74, 0.8); else if (/ -(e|enc)\b|hidden/i.test(p.cmd)) seen('proc', p.pid, 74, 0.85); else if (DATA.test(p.path) && !/Windows Defender/.test(p.path)) seen('proc', p.pid, 68, 0.7); else if (/^(rundll32|mshta|wscript)/i.test(p.name)) seen('proc', p.pid, 66, 0.7); else if (/^(dllhost|svchost|runtimebroker)/i.test(p.name) && !/^(services|svchost)\.exe$/i.test(p.parentName) && p.parentName) seen('proc', p.pid, 60, 0.4); }
      for (const c of h.conns) if (c.domain && !KNOWN.test(c.domain) && c.raddr !== '0.0.0.0') seen('conn', c.id, 70, 0.75); for (const t of h.tasks.values()) if (t.created > this.w.ago(0)) seen('task', t.path, 71, 0.8); for (const s of h.services.values()) if (!(this.base[h.id] || new Set()).has(s.name.toLowerCase())) seen('service', s.name, 71, 0.75);
      for (const { key, v } of this.regs(h)) if (/debugger/i.test(v.name) || /ms-settings/.test(key) || /‹|hidden/i.test(String(v.data)) || DATA.test(String(v.data))) seen('reg', key + '|' + v.name, 70, 0.7); for (const x of h.wmi) if (!/^SCM Event Log Filter$|BVT/i.test(x.name)) seen('wmi', x.name, 70, 0.55); for (const x of h.av.exclusions) seen('exclusion', x.path, 58, 0.6);
      if (!h.av.on && see(0.8)) this.add(62, () => this.act('avOn', { host: h.id, on: true })); if (!h.fw.on && see(0.7)) this.act('fwOn', { host: h.id, on: true }); const el = h.svc('EventLog'); if (el && el.state !== 'Running' && see(0.7)) this.act('svcStart', { host: h.id, name: 'EventLog' });
      if (h.role === 'web') for (const f of h.fs.files('C:\\inetpub\\wwwroot\\tracking\\uploads')) if (/\.aspx?$/i.test(f.name)) seen('file', f.path, 73, 0.7); for (const f of h.fs.files('C:\\ProgramData', f => /^(exe|dll|dat|7z|hiv)$/.test(f.ext) && !f.signer && f.ctime > this.w.ago(0))) seen('file', f.path, 60, 0.45); for (const s of h.sessions) if (s.type === 'rdp') seen('session', s.id, 64, 0.6);
      for (const [k, ref, p] of out.slice(0, 2 + Math.round(4 * this.skill))) this.add(p, () => this.look(h, k, ref, p)); if (h.isolated && !out.length && this.skill > 0.3) { this.quiet = this.quiet || {}; if ((this.quiet[h.id] = (this.quiet[h.id] || 0) + 1) >= (this.skill > 0.7 ? 2 : 3)) { this.quiet[h.id] = 0; this.trouble[h.id] = 1; this.act('unisolate', { host: h.id }); } else this.later(8, 80, () => this.sweep(h, true)); }
    }
    contain(h) { if (h.isolated || !h.online || h.role === 'dc' || this.skill > 0.4 && (this.w.biz < 45 && h.role !== 'workstation' || this.w.hostList.filter(x => x.isolated && !(this.extra && this.extra.has(x.id))).length >= 2)) return; const k = 'ct' + h.id + Math.floor(this.w.t / 80); if (this.did.has(k)) return; this.did.add(k); this.act('isolate', { host: h.id }); if (this.skill > 0.4) this.later(45, 77, () => { if (!h.isolated || !h.online) return; if (h.role === 'workstation' && this.w.biz > 35) this.act('reimage', { host: h.id }); this.later(35, 78, () => { if (h.isolated && h.online) this.act('unisolate', { host: h.id }); }); }); this.later(7, 75, () => this.sweep(h, true)); this.trouble[h.id] = (this.trouble[h.id] || 0) + 1; if (this.trouble[h.id] > 7 && this.skill > 0.7 && !this.did.has('ri' + h.id)) { this.did.add('ri' + h.id); this.act('reimage', { host: h.id }); } }
    readMail(m) { if (m.quarantined || !this.w.mail.includes(m)) return; const d = m.from.split('@').pop().replace('>', ''), a = m.auth || {}, bad = [a.spf, a.dkim, a.dmarc].some(x => x && x !== 'pass'), risky = (m.attach || []).some(x => RISKY.test(x.name)); if (bad || risky || !KNOWN.test(d) && this.knows(0.8)) this.look(null, 'mail', m.id, 76); }
    harden() { const trouble = Object.keys(this.trouble).length; const v = this.w.hostList.flatMap(h => h.online ? h.missing.map(m => ({ h, m })) : []).sort((a, b) => (b.m.vector === 'web-rce') - (a.m.vector === 'web-rce'))[0]; if (v && (trouble || v.m.vector === 'web-rce') && this.w.jobs.length < 2) this.act('patch', { host: v.h.id, kb: v.m.kb }); }
  }
  B.Bot = Bot;
})(typeof globalThis !== 'undefined' ? globalThis : window);
