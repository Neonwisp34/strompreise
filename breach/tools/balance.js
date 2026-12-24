/* Plays many headless matches and reports how fair the levels are.
   node tools/balance.js [matches per level and skill] [levelId|all|endless] [--none]
   Skills 0.25 / 0.5 / 0.75 / 0.95 of js/attack/bot.js, plus a defender who does nothing (must always lose). */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), os = require('os'), path = require('path');
const SKILLS = [0, 0.25, 0.5, 0.75, 0.95], WAVES = [1, 2, 4, 6, 9, 12, 16, 20];

/** Used when js/content/levels.js is missing. */
const TEST = [
  { id: 'T-easy', hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12'], shift: 540, attacker: { skill: 0.2, speed: 0.75, noise: 1, ops: 1, objective: 'exfil', entry: ['phish-attachment'], infra: { domains: 2, phish: 1, reentry: 0 }, adapt: 0.3 }, ambient: { level: 0.3 } },
  { id: 'T-mid', hosts: ['SOC-01', 'WS-FIN-07', 'WS-IT-03', 'FS-01', 'DC-01'], shift: 660, attacker: { skill: 0.55, speed: 1, noise: 0.8, ops: 1, objective: 'exfil', entry: ['phish-link'], infra: { domains: 3, phish: 2, reentry: 2 }, adapt: 0.6 }, ambient: { level: 0.6 } },
  { id: 'T-hard', hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'WS-IT-03', 'WEB-01', 'FS-01', 'BK-01', 'DC-01'], shift: 840, attacker: { skill: 0.92, speed: 1.1, noise: 0.7, ops: 2, objective: 'ransomware', entry: ['phish-link', 'web-exploit'], infra: { domains: 5, phish: 3, reentry: 3 }, adapt: 1 }, ambient: { level: 0.8 } }
];
function config(B, id, seed) { if (id[0] === 'T') return TEST.find(l => l.id === id); return id[0] === 'E' ? B.endless(+id.slice(1), seed) : B.Level.byId(id); }
function start(B, lv, seed) { if (B.Level) return B.Level.start(lv, seed); const w = new B.World({ seed, hosts: lv.hosts, shift: lv.shift }); w.attacker = new B.Attacker(w, lv.attacker); w.ambient = new B.Ambient(w, lv.ambient); return w; }

function play(B, id, skill, seed) {
  const out = { id, skill, seed, bad: [] }; let w;
  try {
    const lv = config(B, id, seed); w = start(B, lv, seed); if (skill) new B.Bot(w, { skill }); let lastRed = 0, gap = 0, guard = 0;
    w.em.on('timeline', e => { if (e.side === 'red') { gap = Math.max(gap, w.t - lastRed); lastRed = w.t; } }); while (!w.over && guard++ < 12000) w.step(0.2); if (!w.over) { out.bad.push('never ended'); w.over = { kind: 'none', t: w.t }; }
    gap = Math.max(gap, w.t - lastRed); const red = w.tl.filter(e => e.side === 'red' && e.tid), res = w.result(); Object.assign(out, { win: !!w.over.win, kind: w.over.kind, t: w.over.t, biz: w.biz, grade: res.grade, tech: [...new Set(red.map(e => e.tid))], alerts: w.alerts.length, fp: w.alerts.filter(a => a.fp).length, wrong: w.stats.wrong, ev: w.hostList.reduce((n, h) => n + Object.values(h.log.ch).reduce((a, c) => a + c.length, 0), 0) });
    if (w.over.kind === 'held' && gap > 150) out.bad.push(`attacker idle for ${Math.round(gap)} s, then shift end (${JSON.stringify(Object.assign(w.attacker.status(), { footholds: w.attacker.live().map(i => i.host.id) }))})`); if (!skill && out.win) out.bad.push('did nothing and won'); if (!red.length) out.bad.push('no attacker activity');
  } catch (e) { out.bad.push('EXCEPTION ' + e.stack.split('\n').slice(0, 3).join(' | ')); out.kind = out.kind || 'error'; out.t = w ? w.t : 0; out.tech = out.tech || []; }
  return out;
}

if (!isMainThread) { const B = require(path.join(__dirname, 'load'))(); for (const [id, s, seed] of workerData.jobs) parentPort.postMessage(play(B, id, s, seed)); }
else {
  const args = process.argv.slice(2).filter(a => a[0] !== '-'), n = +args[0] || 20, which = args[1] || 'all', B = require(path.join(__dirname, 'load'))(); const camp = B.Levels && B.Levels.length ? B.Levels.map(l => l.id) : TEST.map(l => l.id), end = B.endless ? WAVES.map(i => 'E' + i) : [];
  const ids = which === 'all' ? camp.concat(end) : which === 'endless' ? end : which === 'levels' ? camp : [which]; const skills = process.argv.includes('--none') ? [0] : SKILLS; const jobs = []; for (const id of ids) for (const s of skills) for (let i = 1; i <= n; i++) jobs.push([id, s, i * 7919 % 100003 + i]);
  const T = Math.max(1, Math.min(os.cpus().length, 8)), res = [], t0 = Date.now(); let open = T; for (let i = 0; i < T; i++) { const w = new Worker(__filename, { workerData: { jobs: jobs.filter((_, j) => j % T === i) } }); w.on('message', m => res.push(m)); w.on('error', e => { console.error('worker', e); }); w.on('exit', () => { if (!--open) report(res); }); }
  const pc = x => (x * 100).toFixed(0).padStart(4) + '%', avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, tally = a => { const o = {}; for (const x of a) o[x] = (o[x] || 0) + 1; return Object.entries(o).sort((x, y) => y[1] - x[1]).map(([k, v]) => k + ' ' + v).join(', '); };
  function report(R) {
    console.log(`${R.length} matches in ${((Date.now() - t0) / 1000).toFixed(0)} s\n`); console.log('level  bot    win   time  p10  p90  biz  wrong alerts(fp)  ev  endings / grades');
    for (const id of ids) { for (const s of skills) { const m = R.filter(r => r.id === id && r.skill === s && r.kind !== 'error'); if (!m.length) continue; const ts = m.map(r => r.t).sort((a, b) => a - b), q = p => String(Math.round(ts[Math.min(ts.length - 1, Math.floor(p * ts.length))])).padStart(4); console.log(id.padEnd(6), (s ? s.toFixed(2) : 'none').padEnd(5), pc(m.filter(r => r.win).length / m.length), String(Math.round(avg(ts))).padStart(5), q(0.1), q(0.9), avg(m.map(r => r.biz)).toFixed(0).padStart(4), avg(m.map(r => r.wrong)).toFixed(1).padStart(5), `${avg(m.map(r => r.alerts)).toFixed(0)}(${avg(m.map(r => r.fp)).toFixed(1)})`.padStart(9), avg(m.map(r => r.ev)).toFixed(0).padStart(5), ' ', tally(m.map(r => r.kind)), '|', tally(m.map(r => r.grade))); } }
    const cov = {}; for (const r of R) for (const t of r.tech) cov[t] = (cov[t] || 0) + 1; const known = Object.keys(B.Techniques), used = Object.keys(cov); console.log(`\nTechniques seen: ${used.length} of ${known.length}. Never: ${known.filter(t => !cov[t]).join(' ') || 'none'}`); console.log('Rare (<1%):', used.filter(t => cov[t] < R.length * 0.01).map(t => t + ' ' + cov[t]).join(', ') || 'none');
    const bad = R.filter(r => r.bad.length); console.log(`\nAnomalies: ${bad.length}`); const g = {}; for (const r of bad) for (const b of r.bad) { const k = b.replace(/\d+/g, '#').slice(0, 60); (g[k] = g[k] || []).push([r, b]); } for (const k in g) { const [r, b] = g[k][0]; console.log(`  ${g[k].length}x ${b}   e.g. ${r.id} bot ${r.skill} seed ${r.seed}`); } process.exitCode = bad.some(r => r.bad.some(b => /EXC|nothing|never/.test(b))) ? 1 : 0;
  }
}
