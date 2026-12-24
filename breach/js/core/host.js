/* A simulated Windows machine: processes, services, tasks, users, sessions, sockets, firewall, AV. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U;
  const CRIT = new Set(['system', 'registry', 'smss.exe', 'csrss.exe', 'wininit.exe', 'services.exe', 'lsass.exe', 'winlogon.exe']);
  const LOGON = { interactive: 2, network: 3, batch: 4, service: 5, unlock: 7, newcreds: 9, rdp: 10 };

  class Host {
    constructor(world, c) {
      Object.assign(this, { world, id: c.id, name: c.name || c.id, ip: c.ip, role: c.role, os: c.os || 'Windows 11 Pro', build: c.build || (c.role === 'workstation' ? '26200' : '26100'), user: c.user || null, dept: c.dept || '', crit: c.crit || 1, desc: c.desc || '', icon: c.icon });
      this.fqdn = this.name + '.halden.example';
      this.online = true; this.isolated = false; this.offlineUntil = 0; this.encrypted = 0; this.wallpaper = null;
      this.reset();
      this.missing = (c.missing || []).slice(); // missing patches: [{kb,title,vector}]
      this.installed = [];
    }
    /** Wipe to an empty machine; seed.js fills it. */
    reset() {
      const w = this.world; this.fs = new B.VFS(() => w.now()); this.reg = new B.Registry(); this.procs = new Map(); this.services = new Map(); this.tasks = new Map(); this.users = new Map(); this.groups = new Map();
      this.sessions = []; this.conns = []; this.shares = []; this.wmi = []; this.log = this.log || new B.EventLog(this); this.log.enabled = true;
      this.fw = { on: true, rules: [] };
      this.av = { on: true, tamper: true, cloud: true, sig: '1.441.' + this.world.rng.int(100, 700) + '.0', sigAge: this.world.rng.int(0, 2), lastScan: null, quarantine: [], exclusions: [], history: [] };
    }
    ev(key, data, opts) { return this.log.log(key, data, opts); }
    pid() { let p; do p = this.world.rng.int(250, 3900) * 4; while (this.procs.has(p)); return p; }

    /* ---------- processes ---------- */
    /** o:{name,path,cmd,user,integrity,ppid,signer,company,cpu,mem,quiet,svc,desc,_mal,tid,session,t} */
    spawn(o) {
      const w = this.world, pid = o.pid !== undefined ? o.pid : this.pid(), par = this.procs.get(o.ppid);
      const f = o.path && this.fs.get(o.path);
      const p = { pid, ppid: o.ppid || 0, parentName: o.parentName || (par ? par.name : ''), name: o.name || (o.path ? B.VFS.basename(o.path) : '?'), path: o.path || '', cmd: o.cmd || o.path || o.name, user: o.user || 'NT AUTHORITY\\SYSTEM', integrity: o.integrity || (/SYSTEM/.test(o.user || 'SYSTEM') ? 'System' : 'Medium'), signer: o.signer !== undefined ? o.signer : (f ? f.signer : 'Microsoft Windows'), sha: f ? f.sha : U.fakeHash((o.path || o.name).toLowerCase()), desc: o.desc || (f && f.desc) || '', company: o.company || '', cpuBase: o.cpu || 0, cpu: o.cpu || 0, mem: o.mem || 6, disk: 0, net: 0, start: o.t || w.now(), svc: o.svc || null, session: o.session === undefined ? (/SYSTEM|SERVICE/.test(o.user || 'SYSTEM') ? 0 : 1) : o.session, threads: o.threads || w.rng.int(3, 40), handles: w.rng.int(80, 900), mods: o.mods || [], _mal: null, _host: this };
      if (o._mal) p._mal = o._mal;
      this.procs.set(pid, p);
      if (!o.quiet) {
        const acct = p.user.split('\\').pop();
        this.ev('proc', { SubjectUserName: acct, NewProcessId: '0x' + pid.toString(16), NewProcessName: p.path, TokenElevationType: p.integrity === 'High' || p.integrity === 'System' ? '%%1937' : '%%1938', ProcessId: '0x' + (p.ppid || 0).toString(16), ParentProcessName: par ? par.path : p.parentName, CommandLine: p.cmd }, { _mal: o._mal, tid: o.tid });
        this.ev('smProc', { ProcessId: pid, Image: p.path, Company: p.company || (p.signer ? p.signer : '-'), CommandLine: p.cmd, User: p.user, IntegrityLevel: p.integrity, Hashes: 'SHA256=' + p.sha, ParentProcessId: p.ppid, ParentImage: par ? par.path : p.parentName, ParentCommandLine: par ? par.cmd : '-' }, { _mal: o._mal, tid: o.tid });
        w.em.emit('proc:new', { host: this, p });
      }
      return p;
    }
    find(name) { name = name.toLowerCase(); for (const p of this.procs.values()) if (p.name.toLowerCase() === name) return p; return null; }
    findAll(name) { const r = U.wild(/\.\w+$/.test(name) || name.includes('*') ? name : name + '.exe'); return [...this.procs.values()].filter(p => r.test(p.name)); }
    kids(pid) { return [...this.procs.values()].filter(p => p.ppid === pid); }
    isCritical(p) { return CRIT.has(p.name.toLowerCase()); }
    kill(pid, by) {
      const p = this.procs.get(pid); if (!p) return false;
      this.procs.delete(pid); p.dead = true; (this.ended = this.ended || []).push(p); if (this.ended.length > 80) this.ended.shift(); if (by === 'blue' && this.isCritical(p) && !p._mal) (this._crit = this._crit || []).push(p); this.conns = this.conns.filter(c => c.pid !== pid);
      if (p.svc) { const s = this.services.get(p.svc.toLowerCase()); if (s && s.pid === pid) { s.state = 'Stopped'; s.pid = 0; if (by !== 'scm') this.ev('svcCrash', { ServiceName: s.display }); } }
      this.world.em.emit('proc:exit', { host: this, p, by }); this.world.removed(p, by); return true;
    }

    /* ---------- sockets ---------- */
    /** o:{pid,raddr,rport,domain,proto,lport,state,beacon:{every,jitter},quiet,_mal,tid} */
    connect(o) {
      const p = this.procs.get(o.pid); const w = this.world;
      const c = { id: 'c' + (++w._cid), pid: o.pid, proto: o.proto || 'TCP', laddr: o.laddr || this.ip, lport: o.lport || w.rng.int(49700, 65200), raddr: o.raddr || '0.0.0.0', rport: o.rport || 0, domain: o.domain || '', state: o.state || 'ESTABLISHED', out: 0, in: 0, t: w.now(), beacon: o.beacon || null, hits: [], _mal: o._mal || null, _host: this };
      this.conns.push(c);
      if (!o.quiet && p) {
        if (c.domain) this.ev('smDns', { ProcessId: p.pid, QueryName: c.domain, QueryStatus: 0, QueryResults: c.raddr, Image: p.path }, { _mal: o._mal, tid: o.tid });
        this.ev('smNet', { ProcessId: p.pid, Image: p.path, User: p.user, Protocol: c.proto.toLowerCase(), Initiated: 'true', SourceIp: c.laddr, SourcePort: c.lport, DestinationIp: c.raddr, DestinationHostname: c.domain || '-', DestinationPort: c.rport }, { _mal: o._mal, tid: o.tid });
        w.em.emit('conn:new', { host: this, c });
      }
      return c;
    }
    closeConn(c) { const i = this.conns.indexOf(c); if (i >= 0) this.conns.splice(i, 1); c.state = 'CLOSED'; }

    /* ---------- services ---------- */
    addService(o) {
      const s = { name: o.name, display: o.display || o.name, desc: o.desc || '', path: o.path || '', start: o.start || 'Manual', state: o.state || 'Stopped', account: o.account || 'LocalSystem', pid: o.pid || 0, vital: o.vital || 0, _mal: null, _host: this };
      this.services.set(s.name.toLowerCase(), s);
      this.reg.set('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name, 'ImagePath', s.path, 'REG_EXPAND_SZ'); this.reg.set('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name, 'DisplayName', s.display); this.reg.set('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name, 'Start', { Automatic: 2, Manual: 3, Disabled: 4 }[s.start] || 3); this.reg.set('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name, 'ObjectName', s.account);
      if (!o.quiet) { this.ev('svcNew', { ServiceName: s.display, ImagePath: s.path, ServiceType: 'user mode service', StartType: s.start === 'Automatic' ? 'auto start' : 'demand start', AccountName: s.account }, { _mal: o._mal, tid: o.tid }); this.ev('svcInstall', { SubjectUserName: o.by || 'SYSTEM', ServiceName: s.name, ServiceFileName: s.path, ServiceStartType: s.start === 'Automatic' ? 2 : 3, ServiceAccount: s.account }, { _mal: o._mal, tid: o.tid }); }
      return s;
    }
    svc(n) { n = String(n).toLowerCase(); return this.services.get(n) || [...this.services.values()].find(s => s.display.toLowerCase() === n) || null; }
    setService(n, state, by) {
      const s = this.svc(n); if (!s) return false;
      if (state === 'Running' && s.state !== 'Running') { if (s.start === 'Disabled') return false; s.state = 'Running'; if (/svchost/i.test(s.path)) { const host = this.find('svchost.exe'); s.pid = host ? host.pid : 0; } else { const exe = (s.path.match(/^"?([^"]+?\.exe)/i) || [])[1] || s.path; const sp = this.find('services.exe'); const p = this.spawn({ path: exe, cmd: s.path, ppid: sp ? sp.pid : 0, user: s.account === 'LocalSystem' ? 'NT AUTHORITY\\SYSTEM' : s.account, svc: s.name, mem: 14 }); s.pid = p.pid; if (s._mal) p._mal = s._mal; } this.ev('svcState', { ServiceName: s.display, State: 'running' }); }
      if (state === 'Stopped' && s.state !== 'Stopped') { const p = this.procs.get(s.pid); s.state = 'Stopped'; s.pid = 0; if (p && p.svc === s.name) this.kill(p.pid, 'scm'); this.ev('svcState', { ServiceName: s.display, State: 'stopped' }); }
      if (/^(Automatic|Manual|Disabled)$/.test(state)) { const f = { Automatic: 'auto start', Manual: 'demand start', Disabled: 'disabled' }; this.ev('svcStartType', { ServiceName: s.display, From: f[s.start], To: f[state] }); s.start = state; this.reg.set('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name, 'Start', { Automatic: 2, Manual: 3, Disabled: 4 }[state]); }
      this.world.em.emit('svc', { host: this, s, by }); return true;
    }
    delService(n, by) { const s = this.svc(n); if (!s) return null; this.setService(n, 'Stopped', by); this.services.delete(s.name.toLowerCase()); this.reg.delk('HKLM\\SYSTEM\\CurrentControlSet\\Services\\' + s.name); this.world.removed(s, by); return s; }

    /* ---------- scheduled tasks ---------- */
    /** path like \\Microsoft\\Windows\\Foo\\Bar */
    addTask(o) {
      const t = { path: o.path, name: B.VFS.basename(o.path), folder: o.path.slice(0, o.path.lastIndexOf('\\')) || '\\', action: o.action, args: o.args || '', trigger: o.trigger || 'At log on', user: o.user || 'SYSTEM', author: o.author || 'Microsoft Corporation', desc: o.desc || '', state: o.state || 'Ready', last: o.last || null, next: o.next || null, created: o.t || this.world.now(), hidden: !!o.hidden, level: o.level || 'LeastPrivilege', _mal: null, _host: this };
      this.tasks.set(t.path.toLowerCase(), t);
      this.fs.write('C:\\Windows\\System32\\Tasks' + t.path, { size: 3400, t: t.created });
      if (!o.quiet) { const who = o.by || t.author; this.ev('taskReg', { User: who, TaskName: t.path }, { _mal: o._mal, tid: o.tid }); this.ev('taskNew', { SubjectUserName: who.split('\\').pop(), TaskName: t.path, TaskContent: `<Exec><Command>${t.action}</Command><Arguments>${t.args}</Arguments></Exec> <Triggers>${t.trigger}</Triggers>` }, { _mal: o._mal, tid: o.tid }); }
      return t;
    }
    task(p) { p = String(p); if (p[0] !== '\\') p = '\\' + p; return this.tasks.get(p.toLowerCase()) || [...this.tasks.values()].find(t => t.name.toLowerCase() === p.slice(1).toLowerCase()) || null; }
    delTask(p, by) { const t = this.task(p); if (!t) return null; this.tasks.delete(t.path.toLowerCase()); this.fs.remove('C:\\Windows\\System32\\Tasks' + t.path); this.ev('taskGone', { User: by === 'blue' ? 'HALDEN\\analyst' : 'SYSTEM', TaskName: t.path }); this.ev('taskDel', { SubjectUserName: by === 'blue' ? 'analyst' : 'SYSTEM', TaskName: t.path }); this.world.removed(t, by); return t; }
    runTask(t) { t.last = this.world.now(); const inst = this.world.rng.guid(); this.ev('taskRun', { Action: t.action, Instance: inst, TaskName: t.path }); this.ev('taskDone', { Action: t.action, Instance: inst, TaskName: t.path }, {}); }

    /* ---------- local users and sessions ---------- */
    addUser(o) { const u = { name: o.name, full: o.full || '', desc: o.desc || '', enabled: o.enabled !== false, groups: o.groups || ['Users'], last: o.last || null, created: o.t || this.world.now(), _mal: null, _host: this, local: true }; this.users.set(u.name.toLowerCase(), u); if (!o.quiet) { this.ev('userNew', { SubjectUserName: o.by || 'SYSTEM', TargetUserName: u.name, TargetDomainName: this.name }, { _mal: o._mal, tid: o.tid }); this.ev('userEnable', { SubjectUserName: o.by || 'SYSTEM', TargetUserName: u.name }, { _mal: o._mal, tid: o.tid }); for (const g of u.groups) if (g !== 'Users') this.ev('groupAdd', { SubjectUserName: o.by || 'SYSTEM', MemberName: this.name + '\\' + u.name, TargetUserName: g }, { _mal: o._mal, tid: o.tid }); } return u; }
    /** Create a session and log 4624 (+4672 for admins). type: interactive|network|rdp|service|newcreds */
    logon(user, type, o = {}) {
      const w = this.world, sam = user.split('\\').pop(), id = '0x' + w.rng.hex(6), adm = w.isAdmin(user, this);
      const s = { id, user, type, src: o.src || '-', t: o.t || w.now(), admin: adm, _mal: o._mal || null, _host: this }; if (type !== 'network' || o.keep) this.sessions.push(s);
      const ntlm = !!o.ntlm; const lt = LOGON[type];
      this.ev('logon', { SubjectUserSid: 'S-1-0-0', SubjectUserName: '-', LogonType: lt, ElevatedToken: adm ? 'Yes' : 'No', TargetUserName: sam, TargetDomainName: user.includes('\\') ? user.split('\\')[0] : this.name, TargetLogonId: id, ProcessName: lt === 2 || lt === 7 ? 'C:\\Windows\\System32\\winlogon.exe' : '-', WorkstationName: o.srcName || (lt === 2 ? this.name : '-'), IpAddress: o.src || (lt === 2 ? '127.0.0.1' : '-'), IpPort: o.src ? w.rng.int(49700, 65000) : 0, LogonProcessName: ntlm ? 'NtLmSsp' : lt === 9 ? 'seclogo' : lt === 2 ? 'User32' : 'Kerberos', AuthenticationPackageName: ntlm ? 'NTLM' : 'Kerberos', KeyLength: 0 }, { _mal: o._mal, tid: o.tid, t: o.t });
      if (adm) this.ev('privLogon', { SubjectUserName: sam, PrivilegeList: 'SeSecurityPrivilege SeBackupPrivilege SeRestorePrivilege SeTakeOwnershipPrivilege SeDebugPrivilege SeImpersonatePrivilege' }, { t: o.t, _mal: o._mal });
      if (type === 'rdp') this.ev('rdpOn', { User: user, SessionID: this.sessions.length + 1, Address: o.src || '-' }, { t: o.t, _mal: o._mal, tid: o.tid });
      return s;
    }
    logoff(s) { const i = this.sessions.indexOf(s); if (i < 0) return false; this.sessions.splice(i, 1); this.ev('logoff', { TargetUserName: s.user.split('\\').pop(), TargetLogonId: s.id, LogonType: LOGON[s.type] }); if (s.type === 'rdp') this.ev('rdpOff', { User: s.user, SessionID: 2 }); return true; }

    /* ---------- power ---------- */
    reboot(secs, dirty) { this.online = false; this.offlineUntil = this.world.t + secs; if (dirty) this._dirty = true; this.conns = this.conns.filter(c => c.raddr === '0.0.0.0'); this.world.em.emit('host', { host: this, what: 'reboot' }); }
    _up() { this.online = true; this.offlineUntil = 0; for (const p of this._crit || []) { p.dead = false; p.start = this.world.now(); this.procs.set(p.pid, p); const s = p.svc && this.services.get(p.svc.toLowerCase()); if (s) { s.state = 'Running'; s.pid = p.pid; } } this._crit = null; if (this._dirty) { this.ev('kernelPower', {}); this._dirty = false; } this.ev('boot', {}); this.world.em.emit('host', { host: this, what: 'up' }); }
    step(dt) {
      if (!this.online) { if (this.offlineUntil && this.world.t >= this.offlineUntil) this._up(); return; }
      this._cpuT = (this._cpuT || 0) - dt; if (this._cpuT <= 0) { this._cpuT = 1; const r = this.world.rngFx; let tot = 0; for (const p of this.procs.values()) { p.cpu = p.cpuBase ? Math.max(0, p.cpuBase * r.float(0.6, 1.4)) : (r.chance(0.12) ? r.float(0.1, 1.2) : 0); p.disk = r.chance(0.08) ? r.float(0.1, 2) : 0; tot += p.cpu; } this.cpu = U.clamp(tot, 1, 100); this.memUsed = [...this.procs.values()].reduce((a, p) => a + p.mem, 1400); }
    }
  }
  Host.LOGON = LOGON; B.Host = Host;
})(typeof globalThis !== 'undefined' ? globalThis : window);
