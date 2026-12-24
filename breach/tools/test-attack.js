/* Safety and correctness checks for the attacker: node tools/test-attack.js [path to parsed ATT&CK json]
   1. Every technique ID is known (and, if the official data is at hand, current and correctly named).
   2. Everything the attacker runs, writes or registers is inert: elided with ‹…› or a fictional program.
   3. No real addresses or domains. 4. Causality: accounts are obtained before they are used, implants before actions.
   5. The bot never reads ground truth. 6. A player who does nothing always loses. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'); const B = require('./load')(); const ROOT = path.join(__dirname, '..');
let n = 0; const errs = new Map(); const bad = (k, m) => { const l = errs.get(k) || []; l.push(m); errs.set(k, l); }; const ok = (c, k, m) => { n++; if (!c) bad(k, m); };

/* ---- 1. IDs ---- */
const data = [process.argv[2], process.env.ATTCK_JSON].find(p => p && fs.existsSync(p)), T = data ? JSON.parse(fs.readFileSync(data, 'utf8')) : null; if (!T) console.log('note: official ATT&CK data not given, names are checked against techniques.js only');
for (const [id, t] of Object.entries(B.Techniques)) { ok(/^T\d{4}(\.\d{3})?$/.test(id) && t.name && t.tactics && t.tactics.length, 'technique entry', id); if (T) { ok(T[id] && !T[id].dead, 'ID not in ATT&CK or retired', id); if (T[id]) ok(T[id].name.endsWith(t.name) || t.name.endsWith(T[id].name), 'name differs', `${id} ${t.name} / ${T[id].name}`); } }
assert(Object.keys(B.Techniques).length >= 80); for (const f of fs.readdirSync(path.join(ROOT, 'js/attack'))) for (const id of fs.readFileSync(path.join(ROOT, 'js/attack', f), 'utf8').match(/'T1\d{3}(?:\.\d{3})?'/g) || []) ok(B.Techniques[id.slice(1, -1)] || f === 'techniques.js', 'unknown ID in source', f + ' ' + id);

/* ---- 5. bot source ---- */
const botSrc = fs.readFileSync(path.join(ROOT, 'js/attack/bot.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); ok(!/_mal|_tid|\.fp\b|\.arts\b|\.attacker\b|\.odd\b/.test(botSrc), 'bot reads ground truth', 'bot.js');

/* ---- 2. to 4. matches ---- */
const FICTION = B.Kit.FICTION, IPS = /^(10\.20\.0\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|127\.|0\.0\.0\.0|::)/;
const name = s => { const m = String(s).match(/([^\\"\/ ]+\.(?:exe|dll))/gi); return (m || []).map(x => x.toLowerCase()); };
/* Windows' own hosts for WMI and remoting, with the fixed arguments Windows gives them. They do nothing by themselves. */
const HOSTS = /\\(wmiprvse|wsmprovhost)\.exe (-secured )?-Embedding$/i;
const inert = s => { s = String(s); return s.includes('‹') || name(s).some(x => FICTION.has(x)); };
const seen = { cmds: new Set(), tids: new Set() };
function play(lv, seed, skill) {
  const w = B.Level ? B.Level.start(lv, seed) : null; if (!w) throw new Error('levels missing'); if (skill) new B.Bot(w, { skill }); const a = w.attacker, who = `${lv.id || 'E' + lv.wave} seed ${seed} bot ${skill}`; const plant = w.plant.bind(w);
  w.plant = o => {
    const art = plant(o), x = o.obj || {}; ok(o.label && o.hint, 'artefact without label or hint', `${o.kind} ${o.tid}`); ok(B.Techniques[o.tid], 'artefact with unknown ID', o.tid);
    if (o.kind === 'file' && x.content) ok(/‹|breached|encrypted|fiction|game/i.test(x.content) || !/\.(ps1|vbs|js|bat|cmd|hta|aspx?)$/i.test(x.name || ''), 'script without elision', (x.path || o.ref) + ' ' + x.content.slice(0, 80));
    if (o.kind === 'task') ok(inert(`${x.action} ${x.args}`), 'task that could run', `${x.action} ${x.args}`); if (o.kind === 'service' && o.tid !== 'T1685.001') ok(inert(x.path), 'service that could run', x.path); if (o.kind === 'wmi') ok(inert(x.cmd), 'WMI that could run', x.cmd);
    if (o.kind === 'conn') { ok(IPS.test(x.raddr) || !x.raddr, 'address outside the documentation ranges', x.raddr); ok(!x.domain || /\.example$/.test(x.domain), 'real domain', x.domain); } return art;
  };
  /* A bare program name cannot do harm; anything with arguments must be elided or start a fictional program. */
  w.em.on('proc:new', ({ p }) => { if (!p._mal || !p.cmd) return; seen.cmds.add(p.cmd); ok(inert(p.cmd) || inert(p.path) || HOSTS.test(p.cmd) || !/ \S/.test(p.cmd.replace(/^"[^"]*"|^\S+/, '')), 'command line that could run', p.cmd); });
  for (const c of w.c2) { ok(!c.ip || IPS.test(c.ip), 'infrastructure address', c.ip); ok(!c.domain || /\.example$/.test(c.domain), 'infrastructure domain', c.domain); }
  let footing = false; const stolen = new Set(); const add = a.addCred.bind(a); a.addCred = (u, ...r) => { stolen.add(String(u).split('\\').pop().toLowerCase()); return add(u, ...r); }; for (const c of a.creds) stolen.add(String(c.user).split('\\').pop().toLowerCase());
  w.em.on('timeline', e => {
    if (e.side !== 'red' || !e.tid) return; seen.tids.add(e.tid); ok(B.Techniques[e.tid], 'timeline ID', e.tid); if (e.tid === 'T1071.001' || e.tid === 'T1133') footing = true;
    if (/^(T1003|T1021|T1486|T1490|T1041|T1053|T1543|T1547)/.test(e.tid) && e.phase === 'done') ok(footing || a.persist.length || a.implants.length, 'action before any foothold', `${who} ${e.tid} ${e.title}`);
    const m = e.tid === 'T1078.002' && /account ([\w.-]+)/.exec(e.title); if (m) ok(stolen.has(m[1].toLowerCase()), 'account used before it was stolen', `${who} ${m[1]}`);
  });
  for (let i = 0; i < 9000 && !w.over; i++) w.step(0.25); for (const x of a.audit) ok(inert(x.text) || x.kind === 'reg' && !/[\\\/ ]/.test(x.text), 'text that could run', `${x.kind}: ${x.text.slice(0, 120)}`); ok(w.over, 'match never ended', who); if (!skill && w.over) ok(!w.over.win, 'did nothing and won', `${who} ${w.over.kind}`); for (const m of w.mail) for (const l of m.links || []) ok(!/^https?:/.test(l.href) || /^https?:\/\/[^/]+\.example(\/|$|:)/.test(l.href), 'real link in a mail', l.href);
}
const lvs = (B.Levels || []).concat([1, 3, 6, 10, 15].map(i => B.endless(i, i))); for (const lv of lvs) for (let s = 1; s <= 6; s++) { play(lv, s * 97, 0); play(lv, s * 131, [0.3, 0.6, 0.9][s % 3]); }

/* ---- an endless run: attackers replace each other on one world ---- */
{ const w = B.Level.start(B.endless(1, 5), 5); let old = w.attacker; for (let i = 2; i < 5; i++) { for (let s = 0; s < 400; s++) w.step(0.25); w.over = null; const lv = B.endless(i, 5); w.systems = w.systems.filter(x => x !== w.attacker); w.shift = w.t + lv.shift; w.attacker = new B.Attacker(w, lv.attacker); ok(old.evicted && !w.systems.includes(old) && w.systems.filter(x => x instanceof B.Attacker).length === 1, 'old attacker still active', i); old = w.attacker; } }

console.log(`${n} checks, ${seen.tids.size} techniques exercised, ${seen.cmds.size} different command lines`); for (const [k, l] of errs) { console.log(`FAIL ${k}: ${l.length}x`); for (const m of [...new Set(l)].slice(0, 5)) console.log('   ' + m); } if (errs.size) process.exit(1); console.log('attack ok');
