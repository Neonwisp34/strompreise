/* Attacker mode, headless. node tools/test-red.js [part] : range | rules (default: both) */
'use strict';
const B = require('./load')(), part = process.argv[2] || 'all'; let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
/** The best mail for a variant, judged by the odds shown to the player. */
const compose = (a, v) => { let best = null; for (const h of a.phishTargets()) for (const s of a.stories(v)) a.lures.forEach((l, i) => { const m = { to: h.id, v, story: s.id, lure: i }, o = a.odds(m); if (o && (!best || o.p > best.o.p)) best = { m, o }; }); return best; };
if (part === 'all' || part === 'range') {
  const seen = new Set();
  for (const m of B.Range.modules) for (const seed of [11, 12, 47]) {
    let run; try { run = B.Range.start(m.id, seed); } catch (e) { ok(false, `${m.id}/${seed} setup: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); continue; } const { w, a } = run, d = a.def(m.move); ok(d, m.id + ': no move ' + m.move); Object.assign(a.profile, m.prof || {});
    const xs = a.contexts(d); let done = false, why = []; ok(xs.length, `${m.id}/${seed}: move not possible: ${a.look(d).why}`);
    for (const x of xs) { const o = {}; if (d.id === 'phish') { const b = compose(a, x.c.variant.id); if (b) { o.compose = b.m; o.odds = b.o; } } const j = B.Range.judge(run, d, x.c, o); if (j !== true) { why.push(j); continue; } const r = a.launch(x, o); if (!r.ok) { why.push(r.msg); continue; } run.op = r.op; let t = 0; while (!B.Range.done(run) && t++ < 600) w.step(0.2); done = B.Range.done(run); if (!done) why.push(`not finished; tids ${[...new Set(w.tl.slice(w.prep.tl).map(e => e.tid))]} op ${run.op && run.op.live}`); break; }
    ok(done, `${m.id}/${seed}: ${why.join(' // ')}`); ok(!w.over, m.id + ' ended the world'); if (seed === 11) ok(w.alerts.length > w.prep.alerts || ['timestomp', 'hide', 'cleanup', 'archive', 'channel'].includes(m.id), `${m.id}: no alert to show`); for (const s of a.audit || []) ok(/‹/.test(s) || !/powershell|cmd\.exe/i.test(s), `${m.id} audit ${s}`); m.tids.forEach(t => seen.add(t));
  }
  const miss = Object.keys(B.Techniques).filter(t => !seen.has(t)); ok(!miss.length, 'techniques without a module: ' + miss.join(' '));
  for (const m of B.Range.modules) { ok(m.why && m.task && m.q && m.q.a.length === 3 && new Set(m.q.a).size === 3 && m.q.why, m.id + ' text incomplete'); ok(m.tids.every(t => B.Lessons[t]), m.id + ' lesson'); }
  for (const d of B.Player.defs()) ok(B.Range.modsOf(d.id).length, 'no module for move ' + d.id); console.log(B.Range.modules.length + ' modules');
}
if (part === 'all' || part === 'rules') { try { require('./red-rules')(B, ok, compose); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
console.log(bad ? `${bad} of ${n} checks failed` : `red ok (${n} checks)`); process.exit(bad ? 1 : 0);
