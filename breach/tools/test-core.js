const assert = require('assert'); const B = require('./load')(); const all = Object.keys(B.Seed.HOSTS);
const t0 = process.hrtime.bigint(); const w = new B.World({ seed: 7, hosts: all, shift: 600 }); console.log('build ms', Number(process.hrtime.bigint() - t0) / 1e6);
const h = w.host('WS-FIN-07');
assert(h.fs.exists('c:/windows/SYSTEM32/lsass.exe')); assert.equal(h.fs.get('C:\\Users\\d.okafor\\Documents').path, 'C:\\Users\\d.okafor\\Documents');
assert(!h.fs.can('C:\\Windows\\System32\\config\\SAM', w.principals('HALDEN\\t.brandt', h), 'R')); assert(h.fs.can('C:\\Windows\\System32\\config\\SAM', ['NT AUTHORITY\\SYSTEM'], 'R'));
assert(!w.host('FS-01').fs.can('C:\\Shares\\HR', w.principals('HALDEN\\d.okafor', w.host('FS-01')), 'R')); assert(w.host('FS-01').fs.can('C:\\Shares\\Finance', w.principals('HALDEN\\d.okafor', w.host('FS-01')), 'W'));
assert.equal(h.reg.getv('HKLM\\software\\Microsoft\\Windows NT\\CurrentVersion', 'productname').data, 'Windows 11 Pro');
assert.equal(B.VFS.resolve('C:\\Users\\a', '..\\b\\.\\c'), 'C:\\Users\\b\\c'); assert.equal(B.VFS.resolve('C:\\Users', 'C:'), 'C:\\');
// bad exe dropped, run, detected, killed, deleted
h.fs.write('C:\\Users\\Public\\upd.exe', { size: 9000, signer: null }); const n = h.fs.get('C:\\Users\\Public\\upd.exe'); w.plant({ kind: 'file', host: h, ref: n.path, tid: 'T1204.002', label: 'dropper', obj: n });
const p = h.spawn({ path: n.path, ppid: h.explorer, user: 'HALDEN\\d.okafor' }); w.plant({ kind: 'proc', host: h, ref: p.pid, tid: 'T1204.002', label: 'implant', obj: p });
let r = w.act('analyze', { host: 'WS-FIN-07', kind: 'proc', ref: p.pid }); assert(r.ok); for (let i = 0; i < 16; i++) w.step(.25); const rep = [...w.reports.values()][0]; assert.equal(rep.verdict, 'malicious'); console.log(rep.facts.map(f => f.k + ': ' + f.v + (f.bad ? '  <<' + f.bad : '')).join('\n'));
assert(!w.act('deleteFile', { host: h.id, path: n.path }).ok); assert(w.act('killProc', { host: h.id, pid: p.pid }).ok); assert(w.act('deleteFile', { host: h.id, path: n.path }).ok); assert.equal([...w.arts.values()].filter(a => a.gone === null).length, 0);
assert.equal(w.hostState(h), 'clean'); w.act('isolate', { host: h.id }); w.act('honeypot', {}); w.act('patch', { host: h.id, kb: 'x' }); for (let i = 0; i < 60; i++) w.step(.25); assert(h.isolated && w.host('FS-02'));
w.act('killProc', { host: 'WS-HR-12', pid: w.host('WS-HR-12').find('lsass.exe').pid }); assert(!w.host('WS-HR-12').online); w.act('reimage', { host: 'WS-FIN-07' }); for (let i = 0; i < 200; i++) w.step(.25); assert(w.host('WS-HR-12').online);
for (const x of w.hostList) for (const e of x.log.all()) assert(!/\{\w+\}/.test(B.EventLog.message(e).replace(/\{[0-9A-F-]{36}\}/g, '')), e.key + B.EventLog.message(e)); console.log(B.EventLog.message(w.host('DC-01').log.channel('Security').at(-1)));
console.log(w.result(), w.biz); console.log('procs', w.hostList.map(x => x.name + ':' + x.procs.size + '/' + x.services.size).join(' ')); console.log('core ok');
