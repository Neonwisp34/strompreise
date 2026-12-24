/* The simulated organisation: hosts, domain accounts, edge network, alerts, analyst jobs, timeline, score.
   Rule: the UI and the bot change state ONLY through world.act(name, params). */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U;
  const SCALE = 20; // simulated seconds per game second
  const START = Date.UTC(2026, 9, 14, 8, 41, 0); // a Wednesday

  class World {
    /** cfg:{seed,hosts:[hostCfg],level,shift(seconds),jobsMax,infra} */
    constructor(cfg) {
      this.cfg = cfg; this.seed = cfg.seed || 1; this.rng = U.rng(this.seed); this.rngFx = U.rng(this.seed ^ 0x5bd1e995);
      this.t = 0; this._cid = 0; this._aid = 0; this._jid = 0; this.em = new U.Emitter(); this.over = null; this.shift = cfg.shift || 600;
      this.domain = { users: new Map(), krbtgtVer: 1 };
      this.edge = { ips: new Map(), domains: new Map(), dnsFilter: false };
      this.hosts = {}; this.hostList = []; this.mail = []; this.senders = new Set(); this.alerts = []; this.jobs = []; this.queue = []; this.jobsMax = cfg.jobsMax || 3; this.tl = []; this.arts = new Map(); this.systems = [];
      this.biz = 100; this.bizLog = []; this.stats = { kills: 0, right: 0, wrong: 0, analyses: 0, detected: {}, exfil: 0, encrypted: 0, jobs: 0 };
      this.outage = new Map(); this.lost = []; this.known = {}; this.reports = new Map(); this.seen = new Set(); this.c2 = [];
      if (B.Seed) B.Seed.users(this);
      for (const h of cfg.hosts) this.addHost(typeof h === 'string' ? Object.assign({}, B.Seed.HOSTS[h]) : h);
    }
    now() { return new Date(START + this.t * SCALE * 1000); }
    ago(simMin) { return new Date(START - simMin * 60000); }
    host(id) { return this.hosts[id] || this.hostList.find(h => h.name.toLowerCase() === String(id).toLowerCase() || h.ip === id) || null; }
    get local() { return this.hosts['SOC-01'] || this.hostList[0]; }
    addHost(c) { const h = new B.Host(this, c); this.hosts[h.id] = h; this.hostList.push(h); if (B.Seed) B.Seed.build(h); return h; }

    /* ---------- identity ---------- */
    /** Domain account. */
    addDomainUser(o) { const u = Object.assign({ sam: '', full: '', title: '', dept: '', groups: ['Domain Users'], ver: 1, disabled: false, mfa: false, service: false, lastSet: this.ago(60 * 24 * 40), last: null, _mal: null, vital: 1 }, o); this.domain.users.set(u.sam.toLowerCase(), u); return u; }
    du(name) { return this.domain.users.get(String(name).split('\\').pop().toLowerCase()) || null; }
    isAdmin(user, host) { const sam = user.split('\\').pop().toLowerCase(); if (/system$/.test(sam)) return true; const u = this.du(sam); if (u && user.toUpperCase().startsWith('HALDEN\\')) { if (u.groups.includes('Domain Admins')) return true; if (host && u.localAdmin && (u.localAdmin === '*' || u.localAdmin.includes(host.id))) return true; return false; } const l = host && host.users.get(sam); return !!(l && l.groups.includes('Administrators')); }
    principals(user, host) { const p = [user, 'Everyone', 'BUILTIN\\Users', 'NT AUTHORITY\\Authenticated Users']; const u = this.du(user); if (u) for (const g of u.groups) p.push('HALDEN\\' + g); if (/SYSTEM/i.test(user)) p.push('NT AUTHORITY\\SYSTEM', 'BUILTIN\\Administrators'); else if (this.isAdmin(user, host)) p.push('BUILTIN\\Administrators'); return p; }

    /* ---------- network reachability ---------- */
    ipBlocked(ip) { return this.edge.ips.has(ip); }
    domainBlocked(d) { if (!d) return false; d = d.toLowerCase(); for (const b of this.edge.domains.keys()) if (d === b || d.endsWith('.' + b)) return true; return false; }
    /** Can a process on host talk to an internet endpoint? r:{ip,domain,port,proto,proc} → null if fine, else reason */
    egress(host, r) {
      if (!host.online) return 'offline'; if (host.isolated) return 'isolated';
      if (r.ip && this.ipBlocked(r.ip)) return 'ip-blocked'; if (r.domain && this.domainBlocked(r.domain)) return 'domain-blocked';
      if (r.port === 53 && r.tunnel && this.edge.dnsFilter) return 'dns-filter';
      if (host.fw.on) for (const f of host.fw.rules) if (f.enabled && f.dir === 'Out' && f.action === 'Block' && this._fwHit(f, r)) return 'host-fw'; return null;
    }
    /** Can host a reach host b on an internal port? */
    lan(a, b, port) { if (!a.online || !b.online) return 'offline'; if (a.isolated || b.isolated) return 'isolated'; if (b.fw.on) for (const f of b.fw.rules) if (f.enabled && f.dir === 'In' && f.action === 'Block' && this._fwHit(f, { port, ip: a.ip })) return 'host-fw'; if (a.fw.on) for (const f of a.fw.rules) if (f.enabled && f.dir === 'Out' && f.action === 'Block' && this._fwHit(f, { port, ip: b.ip })) return 'host-fw'; return null; }
    _fwHit(f, r) { if (f.port && f.port !== 'Any' && !String(f.port).split(',').map(s => s.trim()).includes(String(r.port))) return false; if (f.remote && f.remote !== 'Any' && f.remote !== r.ip) return false; if (f.program && f.program !== 'Any' && (!r.proc || r.proc.path.toLowerCase() !== f.program.toLowerCase())) return false; return true; }

    /* ---------- ground truth: malicious artefacts ---------- */
    /** Register obj (proc/file/task/service/reg value/user/conn/mail/wmi/fw rule) as attacker-made. */
    plant(o) { const a = { id: 'a' + (++this._aid), kind: o.kind, host: o.host ? o.host.id : null, ref: o.ref, tid: o.tid, label: o.label || o.ref, hint: o.hint || '', persist: !!o.persist, t: this.t, gone: null, by: null, analyzed: null, obj: o.obj || null }; this.arts.set(a.id, a); if (o.obj) o.obj._mal = a.id; this.em.emit('artifact', a); return a; }
    art(id) { return this.arts.get(id) || null; }
    /** Called whenever an object disappears. */
    removed(obj, by) { const a = obj && obj._mal && this.arts.get(obj._mal); if (!a || a.gone !== null) return; if (a.obj && a.obj !== obj) return; a.gone = this.t; a.by = by || 'sys'; this.em.emit('artifact:gone', { a, by }); }

    /* ---------- alerts, timeline ---------- */
    /** sev: info|low|medium|high|critical. ref:{kind,ref} lets the UI jump to the evidence. fp=true for benign noise (hidden). */
    alert(o) { const a = Object.assign({ id: 'A' + (1000 + this.alerts.length), t: this.t, at: this.now(), sev: 'medium', title: '', detail: '', host: null, source: 'XDR', tid: null, ref: null, status: 'new', fp: false }, o); /* The sensor keeps a recording, so something that has ended since can still be analyzed. */ if (a.ref && B.Analyze) Object.defineProperty(a, '_rec', { value: B.Analyze.find(this, this.hosts[a.ref.host || a.host], a.ref.kind, a.ref.ref), enumerable: false }); this.alerts.push(a); this.em.emit('alert', a); return a; }
    /** side: red|blue|env */
    log(o) { const e = Object.assign({ i: this.tl.length, t: this.t, side: 'env', host: null, tid: null, title: '', detail: '', evid: [], art: null }, o); e.hs = {}; for (const h of this.hostList) e.hs[h.id] = this.hostState(h); this.tl.push(e); this.em.emit('timeline', e); return e; }
    /** true state, only for replay/debrief */
    hostState(h) { if (h.encrypted > 0) return 'encrypted'; if (!h.online) return 'offline'; if (h.isolated) return 'isolated'; for (const a of this.arts.values()) if (a.host === h.id && a.gone === null && a.kind !== 'mail') return 'compromised'; return 'clean'; }
    /** What the analyst can know: worst open alert or confirmed finding. */
    knownState(h) { if (h.encrypted > 0) return 'encrypted'; if (!h.online) return 'offline'; if (h.isolated) return 'isolated'; for (const a of this.arts.values()) if (a.host === h.id && a.gone === null && a.analyzed) return 'compromised'; for (const a of this.alerts) if (a.host === h.id && a.status === 'new' && /medium|high|critical/.test(a.sev)) return 'suspicious'; return h.role === 'honeypot' ? 'honeypot' : 'clean'; }
    hit(n, why) { if (this.over) return; this.biz = U.clamp(this.biz - n, 0, 100); this.bizLog.push({ t: this.t, n, why }); this.em.emit('biz', { n, why, biz: this.biz }); if (this.biz <= 0) this.finish({ win: false, kind: 'business', reason: 'Business continuity reached zero. The attacker did not need to do anything.' }); }
    detect(tid, how) { if (!tid || this.stats.detected[tid]) return; let first = null; for (const e of this.tl) if (e.side === 'red' && e.tid === tid) { first = e.t; break; } this.stats.detected[tid] = { t: this.t, delay: first === null ? 0 : this.t - first, how }; this.em.emit('detect', { tid, how }); }
    finish(r) { if (this.over) return; this.over = Object.assign({ t: this.t }, r); this.log({ side: r.win ? 'blue' : 'red', title: r.win ? 'Incident closed' : 'Objective complete', detail: r.reason, tid: r.tid || null }); this.em.emit('over', this.over); }

    /* ---------- clock ---------- */
    step(dt) {
      if (this.over) return; this.t += dt;
      for (const h of this.hostList) h.step(dt);
      this._jobs(dt);
      for (const s of this.systems) { if (this.over) return; s.step(dt); }
      this._drain = (this._drain || 0) + dt; if (this._drain >= 2) { this._drain = 0; let d = 0, iso = 0; for (const h of this.hostList) if (h.role !== 'honeypot' && h.id !== 'SOC-01') { if (h.isolated) { iso++; d += h.crit * (h.role === 'workstation' ? 0.08 : 0.13); } else if (!h.online) d += h.crit * 0.1; else if (h.role !== 'workstation' && this.shut(h)) d += h.crit * 0.12; }
        if (iso > 2) d *= 1 + 0.3 * (iso - 2); /* one machine off the network is an incident, five are a closed company */ for (const o of this.outage.values()) d += o.drain; if (this.biz > 0 && d) { this.drained = (this.drained || 0) + Math.min(d, this.biz); this.biz = Math.max(0, this.biz - d); this.em.emit('biz', { n: d, why: 'downtime', biz: this.biz }); if (this.biz <= 0) this.hit(0.01, 'downtime'); } }
      if (this.t >= this.shift && !this.over) this.finish({ win: true, kind: 'held', reason: 'Shift over and the objective was never completed. The night team takes it from here.' });
    }

    /** A server whose file sharing is closed to everybody might as well be switched off. */
    shut(h) { return h.fw.on && h.fw.rules.some(f => f.enabled && !f._mal && f.dir === 'In' && f.action === 'Block' && (!f.remote || f.remote === 'Any') && (!f.program || f.program === 'Any') && (!f.port || f.port === 'Any' || String(f.port).split(',').some(p => +p === (h.role === 'web' ? 443 : 445)))); }

    /* ---------- jobs ---------- */
    job(name, label, dur, params, done, key) {
      if (key) { const ex = this.jobs.concat(this.queue).find(j => j.key === key); if (ex) return { ok: false, msg: 'Already in progress: ' + ex.label, job: ex }; }
      const j = { id: 'J' + (++this._jid), name, label, dur, left: dur, params, done, key, t0: this.t, state: 'queued' };
      (this.jobs.length < this.jobsMax ? (j.state = 'running', this.jobs) : this.queue).push(j); this.stats.jobs++; this.em.emit('job', { j, what: 'start' }); return { ok: true, msg: label + (j.state === 'queued' ? ' (queued)' : '…'), job: j };
    }
    cancelJob(id) { for (const a of [this.jobs, this.queue]) { const i = a.findIndex(j => j.id === id); if (i >= 0) { const [j] = a.splice(i, 1); j.state = 'cancelled'; this.em.emit('job', { j, what: 'cancel' }); return true; } } return false; }
    _jobs(dt) {
      for (const j of this.jobs.slice()) { j.left -= dt; if (j.left <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); j.state = 'done'; j.result = j.done(j) || {}; this.em.emit('job', { j, what: 'done' }); if (this.over) return; } }
      while (this.jobs.length < this.jobsMax && this.queue.length) { const j = this.queue.shift(); j.state = 'running'; this.jobs.push(j); this.em.emit('job', { j, what: 'run' }); }
    }

    /* ---------- defender actions ---------- */
    act(name, p = {}) { if (this.over) return { ok: false, msg: 'The incident is closed.' }; const f = B.Actions[name]; if (!f) return { ok: false, msg: 'Unknown action ' + name }; const h = p.host ? (p.host.fs ? p.host : this.host(p.host)) : null; if (p.host && !h) return { ok: false, msg: 'Host not found: ' + p.host }; if (h && !h.online && !['isolate', 'unisolate'].includes(name)) return { ok: false, msg: h.name + ' is offline.' }; const r = f(this, Object.assign({}, p, { host: h })) || { ok: true, msg: 'Done' }; this.em.emit('act', { name, p, r }); return r; }
    /** Score a response against ground truth. Returns the artefact or null. */
    judge(obj, what, cost, h) {
      const a = obj && obj._mal ? this.arts.get(obj._mal) : null;
      if (a) { this.stats.right++; this.detect(a.tid, 'response'); this.log({ side: 'blue', host: h ? h.id : a.host, tid: a.tid, title: what, detail: 'Correct: ' + a.label, art: a.id }); }
      else { this.stats.wrong++; this.log({ side: 'blue', host: h ? h.id : null, title: what, detail: 'That was legitimate.', fp: true }); if (cost) this.hit(cost, what); }
      return a;
    }
    result() {
      const s = this.stats, red = new Set(this.tl.filter(e => e.side === 'red' && e.tid).map(e => e.tid)); const det = Object.entries(s.detected).filter(([t]) => red.has(t));
      const speed = det.reduce((a, [, d]) => a + Math.max(0, 1 - d.delay / 150), 0);
      const cov = red.size ? det.length / red.size : 1; const o = this.over || { win: false };
      const parts = [['Techniques detected', det.length * 120], ['Detection speed', Math.round(speed * 80)], ['Correct responses', Math.min(20, s.right) * 40], [o.win ? (o.kind === 'evicted' ? 'Attacker evicted' : 'Held the line') : 'Breached', o.win ? (o.kind === 'evicted' ? 1500 : 800) : 0], ['Time to evict', o.win && o.kind === 'evicted' ? Math.round(Math.max(0, 1 - o.t / this.shift) * 900) : 0], ['Business continuity', Math.round(this.biz * (o.win ? 8 : 2))], ['False positives', -s.wrong * 60], ['Data lost', -Math.round(Math.min(800, s.exfil * 40 + s.encrypted * 8))]];
      const score = Math.max(0, parts.reduce((a, p) => a + p[1], 0));
      let g = 'F'; if (o.win) { const q = (o.kind === 'evicted' ? 45 : 22) + cov * 25 + this.biz * 0.2 + Math.max(0, 1 - o.t / this.shift) * 15 - s.wrong * 2; g = q >= 90 ? 'S' : q >= 83 ? 'A' : q >= 72 ? 'B' : q >= 55 ? 'C' : 'D';
        /* A quick win over an attacker you never understood is still a win, but not a top grade. */
        const goals = (this.level && this.level.goals) || [], open = goals.filter(x => !x.test(this)).length, order = 'SABCD', cap = Math.max(cov < 0.4 ? 3 : cov < 0.55 ? 2 : cov < 0.7 ? 1 : 0, Math.min(3, open)); if (order.indexOf(g) < cap) g = order[cap]; }
      return { score, grade: g, parts, coverage: cov, detected: det.map(d => d[0]), used: [...red], missed: [...red].filter(t => !s.detected[t]) };
    }
  }
  World.SCALE = SCALE; World.START = START; B.World = World;
})(typeof globalThis !== 'undefined' ? globalThis : window);
