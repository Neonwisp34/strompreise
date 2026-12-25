/* A bot that plays the attacker through the same interface as a person: menu(), launch(), odds(). wit 0..1 = how sensible its choices are. */
'use strict';
module.exports = function (B, w, wit, launch) {
  const a = w.attacker, r = B.U.rng(w.seed * 77 + 5); let next = r.float(4, 9); const out = { moves: 0, quiet: 0 };
  a.profile.names = wit > 0.5 ? 'masq' : 'plain'; if (wit > 0.7) { a.profile.form = 'sideload'; a.profile.sleep = 'slow'; } else if (wit > 0.4) a.profile.form = 'rundll';
  const mail = v => { let best = null; for (const h of a.phishTargets()) for (const s of a.stories(v)) a.lures.forEach((l, i) => { const m = { to: h.id, v, story: s.id, lure: i }, o = a.odds(m); if (o) { const q = o.p - 0.3 * o.gate * wit + r.float(0, 0.6 * (1 - wit)); if (!best || q > best.q) best = { m, q }; } }); return best && best.m; };
  const sys = { step() {
    if (w.over || w.t < next) return; next = w.t + r.float(1.5, 3) + (1 - wit) * r.float(2, 16); if (!a.slots()) return;
    if (!a.ep(null) && a.fresh > 0 && !a.renting) { a.rent(); return; }
    const xs = []; for (const g of a.menu()) for (const m of g.moves) for (const x of m.ctx) { let s; try { s = x.d.score ? x.d.score(a, x.c, x.tid) : x.d.id === 'stage' ? 16 : 3; } catch (e) { s = 5; } if (x.d.phase === 'entry' && a.linked().length > 1) s *= 0.4; s = s * (0.15 + 0.85 * wit) + r.float(0, 75 * (1 - wit)) + r.float(0, 6); if (s > 3) xs.push({ x, s }); }
    xs.sort((p, q) => q.s - p.s); for (const { x } of xs.slice(0, 4)) { const o = { pace: wit > 0.6 && a.w.defender && a.w.defender.alarm < 0.6 ? 'careful' : 'normal' }; if (/impact|exfil/.test(x.d.phase) && wit > 0.4) o.pace = 'fast'; if (x.d.id === 'phish') { o.compose = mail(x.c.variant.id); if (!o.compose) continue; } if (x.d.id === 'lsass') o.opt = wit > 0.5 ? 'lol' : 'tool'; const res = launch ? launch(x, o) : a.launch(x, o); if (res.ok) { out.moves++; break; } }
  } }; w.systems.push(sys); return out;
};
