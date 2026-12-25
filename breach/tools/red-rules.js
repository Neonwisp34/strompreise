/* Rules of the attacker mode: no technique without training, no peeking by the defender, no side effects from planning, nothing usable outside. Called by test-red.js. */
'use strict';
const fs = require('fs'), path = require('path'), bot = require('./redbot');
module.exports = function (B, ok, compose) {
  const ids = B.Range.modules.map(m => m.id), step = (w, s) => { for (let i = 0; i < s * 5 && !w.over; i++) w.step(0.2); }, full = w => step(w, 5000);
  const sig = w => JSON.stringify([w.t.toFixed(1), w.tl.map(e => [e.t.toFixed(1), e.side, e.tid, e.title, e.host]), w.alerts.length, w.over && w.over.kind]);

  /* 1. Nothing trained: nothing can be launched, in any operation. */
  for (const op of B.Ops) { const w = B.Ops.start(op, 3, new Set()), a = w.attacker; let open = 0; for (const g of a.menu()) for (const m of g.moves) { open += m.ctx.length; for (const x of m.all) ok(!a.launch(x, {}).ok, `${op.id}: ${m.id} launched untrained`); } ok(!open, op.id + ': moves open without training'); step(w, 30); ok(!a.gotIn, op.id + ': in without training'); }

  /* 2. One lesson missing: a whole match never uses it. Techniques belong to what the trained lessons cover. */
  const r = B.U.rng(5); for (let k = 0; k < 60; k++) {
    const op = B.Ops[k % B.Ops.length], out = new Set(r.shuffle(ids.slice()).slice(0, 12 + k % 30)), set = new Set(ids.filter(i => !out.has(i))), w = B.Ops.start(op, 100 + k, set), a = w.attacker; const real = a.begin; a.begin = function (d, c, tid) { if (d.id && !d.auto) { const m = B.Range.modFor(this.def(d.id) || d, c); ok(!m || set.has(m), `${op.id}: ${d.id} started although "${m}" is not cleared`); } return real.apply(this, arguments); };
    bot(B, w, 0.8); step(w, 400); const forged = a.phishTargets().length && ['macro', 'exe', 'hta', 'link', 'clickfix', 'harvest'].find(v => out.has(B.Range.modFor(a.def('phish'), { variant: { id: v } }))); if (forged && !w.over) { const d = a.def('phish'), n = a.ops.length; a.launch({ d, c: { variant: { id: forged }, key: forged }, tid: d.tid, locked: false }, { compose: { to: a.phishTargets()[0].id, v: forged, story: (a.stories(forged)[0] || {}).id, lure: 0 } }); ok(a.ops.length === n, 'forged context got past the gate'); }
  }
  for (const [k, v] of [['form', 'ps'], ['form', 'sideload'], ['names', 'masq'], ['sleep', 'slow'], ['channel', 'dns']]) { const w = B.Ops.start(B.Ops[3], 4, new Set()); ok(w.attacker.needs(k, v), `workshop: ${k}=${v} is not gated`); }

  /* 3. Looking, planning and previewing change nothing: same match with and without. */
  for (const [i, id] of [[2, 'R04'], [9, 'R08'], [5, 'R01']]) { const run = nosy => { const w = B.Ops.start(B.Ops.byId(id), i); bot(B, w, 0.7); let n = 0; while (!w.over && n++ < 2500) { w.step(0.2); if (nosy && n % 5 === 0) { const a = w.attacker; a.menu(); a.exposure(); a.tally(); const b = compose(a, 'macro'); if (b) a.preview(b.m); } } return sig(w); }; ok(run(false) === run(true), id + ': planning changes the match'); }

  /* 4. The defender reads what a defender can see. */
  for (const f of ['defender.js', 'bot.js']) { const s = fs.readFileSync(path.join(__dirname, '../js/attack', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); for (const bad of [/\._mal\b/, /\._tid\b/, /\.arts\b/, /\.fp\b/, /attacker\.(live|linked|implants|persist|infra|creds|on|loot)\b/, /\bcfg\.objective\b/]) ok(!bad.test(s), `${f} reads ${bad}`); }

  /* 5. An idle attacker never wins. cl4ude reacts to an active one, in every way it knows. */
  const kinds = new Set(); let calm = 0; for (const op of B.Ops) { const w = B.Ops.start(op, 8); full(w); ok(w.over && w.over.win !== false, op.id + ': idle attacker wins'); calm += w.defender.feed.filter(x => /kill|file|block|isolate|creds/.test(x.kind)).length; for (const s of [21, 22, 23, 24]) { const v = B.Ops.start(op, s); v.defender.ev.on('did', x => kinds.add(x.kind)); bot(B, v, 0.5); full(v); ok(v.over, op.id + ' does not end'); const t = v.attacker.tally(); ok(t.score >= 0 && /^[SABCDF]$/.test(t.grade), op.id + ' score'); ok(v.defender.feed.length > 0, op.id + ': defender did nothing'); for (const x of v.attacker.audit || []) ok(!/(powershell|cmd|rundll32|wmic|schtasks|reg|sc|net|vssadmin|bcdedit|mshta)(\.exe)? .*(-enc|\/c )/i.test(x) || /‹/.test(x), 'command not shortened: ' + x); for (const e of v.attacker.infra) ok(/\.example$/.test(e.domain) && (!e.ip || /^(192\.0\.2|198\.51\.100|203\.0\.113)\./.test(e.ip)), 'address outside the reserved ranges: ' + e.domain + ' ' + e.ip); } }
  ok(calm <= 40, `cl4ude did ${calm} drastic things in ten shifts against nobody`); for (const k of ['kill', 'file', 'block', 'creds', 'patch', 'isolate']) ok(kinds.has(k), 'defender never used: ' + k); console.log('defender reactions seen: ' + [...kinds].sort().join(' '));

  /* 5b. What a briefing asks for is enough to finish the job, if nobody interferes. */
  for (const op of B.Ops) { let won = 0; for (let i = 1; i <= 6; i++) { const w = B.Ops.start(op, i * 7919, new Set(op.mods), { nobody: true }); bot(B, w, 0.7); full(w); if (w.over && w.over.win === false) won++; } ok(won >= 4, `${op.id}: its own lessons finish the job in only ${won} of 6 undefended tries`); }

  /* 5c. Live mode: an adviser (the real Claude) sees only the analyst's desk, chooses only from offered steps, and nonsense changes nothing. */
  for (const op of B.Ops) for (const s of [31, 32]) {
    const w = B.Ops.start(op, s), d = w.defender, r = B.U.rng(s); let asked = 0, last = -99; d.advisor = (b, ms) => {
      asked++; ok(w.t - last >= 24.9, op.id + ': asked too often'); last = w.t; const t = JSON.stringify([b.machines, ms]), all = JSON.stringify(b); ok(!/svc-legacy|FS-02|SQL-02|decoy|honey/i.test(t), op.id + ': a decoy is on the desk'); ok(all.length < 6000, op.id + ': brief too long'); ok(!/"(objective|footholds|implants|loot|creds)"/.test(all), op.id + ': brief names the attacker\'s side');
      ok(ms.length >= 3 && new Set(ms.map(m => m.id)).size === ms.length && ms.every(m => m.name && !('run' in m)), op.id + ': options'); if (!d.log.length) ok(!ms.some(m => /network|password|scratch|missing/.test(m.name) && m.where), op.id + ': drastic step without evidence'); return { pick: r.pick(ms).id, text: 'x', mood: 'smug' }; };
    bot(B, w, 0.6); full(w); ok(w.over && asked > 2, op.id + ': adviser asked ' + asked + ' times');
  }
  for (const bad of [null, 'x', 7, [], {}, { pick: 'nope' }, { pick: { a: 1 } }]) { const run = f => { const w = B.Ops.start(B.Ops[4], 9); w.defender.advisor = f; bot(B, w, 0.6); full(w); return sig(w); }; ok(run(null) === run(() => bad), 'a useless answer changes the match: ' + JSON.stringify(bad)); }

  /* 6. The training target does not fight back, and free operations start in every combination. */
  { const run = B.Range.start('phish-macro', 11); ok(!run.w.defender, 'range has a defender'); }
  for (const objective of Object.keys(B.Ops.OBJECTIVES)) for (const size of ['small', 'medium', 'full']) { const w = B.Ops.start(B.Ops.free({ objective, size, cunning: 0.5, wiretap: true }), 6); bot(B, w, 0.8); step(w, 200); ok(w.t > 100 || w.over, `free ${objective}/${size}`); }

  /* 7. The mails can not leave the page as something real. */
  { const w = B.Ops.start(B.Ops[1], 2), a = w.attacker; for (const v of B.Player.VARIANTS) for (const s of a.stories(v.id)) { const m = a.preview({ to: a.phishTargets()[0].id, v: v.id, story: s.id, lure: 0 }); if (!m) continue; ok(/\.example/.test(m.from), 'sender ' + m.from); for (const l of m.links || []) for (const u of [l.good, l.bad, l.url]) ok(!u || !/^https?:/.test(u) || /\.example(\/|$|:|\?)/.test(u), 'link ' + u); } }
};
