/* Progress. localStorage first; on the hosted page also the visitor's private document. Merging only ever adds progress. */
(function (G) {
  'use strict';
  const B = G.BREACH, KEY = 'breach.save.v1', S = B.Save = {}; const RANK = 'FDCBAS';
  const blank = () => ({ v: 1, levels: {}, seen: {}, demos: {}, endless: [], runs: 0, wins: 0, onboarded: false, settings: { vol: 0.6, mute: false, music: 0.7, speed: 1, unlockAll: false, login: false, chat: true, live: false, coach: true, cards: true, theme: 'light', redui: '' }, red: { trained: {}, ops: {}, runs: 0 }, at: 0 });
  S.data = blank(); S.cloud = 'none'; let ref = null, tm = 0, read = false;
  const better = (a, b) => RANK.indexOf(a) > RANK.indexOf(b) ? a : b;
  const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  /** Union of two saves: best of everything, settings from the newer one. */
  function merge(a, b) {
    const o = blank(); a = Object.assign(blank(), obj(a)); b = Object.assign(blank(), obj(b)); const newer = (b.at || 0) > (a.at || 0) ? b : a;
    for (const s of [a, b]) for (const k in obj(s.levels)) { const x = obj(s.levels[k]), y = o.levels[k]; o.levels[k] = y ? { best: Math.max(y.best || 0, x.best || 0), grade: better(y.grade || 'F', x.grade || 'F'), plays: Math.max(y.plays || 0, x.plays || 0), won: !!(y.won || x.won), goals: [...new Set([...(y.goals || []), ...(x.goals || [])])] } : Object.assign({}, x); }
    for (const s of [a, b]) for (const k in obj(s.seen)) { const x = obj(s.seen[k]), y = o.seen[k] || { e: 0, d: 0 }; o.seen[k] = { e: Math.max(y.e, x.e || 0), d: Math.max(y.d, x.d || 0) }; }
    const seenRuns = new Set(); o.endless = [...(a.endless || []), ...(b.endless || [])].filter(r => r && !seenRuns.has(r.id) && seenRuns.add(r.id)).sort((x, y) => y.score - x.score).slice(0, 10);
    for (const s of [a, b]) { const r = obj(s.red); for (const k in obj(r.trained)) if (r.trained[k]) o.red.trained[k] = 1; for (const k in obj(r.ops)) { const x = obj(r.ops[k]), y = o.red.ops[k]; o.red.ops[k] = y ? { best: Math.max(y.best || 0, x.best || 0), grade: better(y.grade || 'F', x.grade || 'F'), plays: Math.max(y.plays || 0, x.plays || 0), won: !!(y.won || x.won) } : Object.assign({}, x); } o.red.runs = Math.max(o.red.runs, r.runs || 0); }
    for (const s of [a, b]) for (const k in obj(s.demos)) if (s.demos[k]) o.demos[k] = 1; o.runs = Math.max(a.runs || 0, b.runs || 0); o.wins = Math.max(a.wins || 0, b.wins || 0); o.onboarded = !!(a.onboarded || b.onboarded); o.settings = Object.assign(o.settings, obj(a.settings), obj(newer.settings)); o.at = Math.max(a.at || 0, b.at || 0); return o;
  }
  S.merge = merge;
  S.load = function () { try { const t = localStorage.getItem(KEY); if (t) S.data = merge(blank(), JSON.parse(t)); } catch (e) { /* private mode: play on without saving */ } return S.data; };
  S.store = function () { S.data.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { /* same */ } if (ref && read) { clearTimeout(tm); tm = setTimeout(push, 1500); } };
  async function push() { try { await ref.set(JSON.parse(JSON.stringify(S.data))); S.cloud = 'saved'; } catch (e) { S.cloud = 'error'; } }
  /** Optional private storage of the hosted page. Never writes before a successful read. */
  S.connect = async function () {
    try {
      const use = G.claude && G.claude.use; if (typeof use !== 'function') return false; const db = await G.claude.use('db'), user = await G.claude.use('user'); if (!db || !user || typeof db.doc !== 'function') return false;
      const id = await (typeof user.id === 'function' ? user.id() : user.id); if (!id) return false;
      ref = db.doc('data/users/' + id + '/save');
      /* A cached answer may be older than what another device saved, so it is merged but does not yet allow writing. */
      const take = snap => { const cloud = snap && snap.exists === true ? snap.data() : null, cached = !!(snap && snap.metadata && snap.metadata.fromCache); const before = JSON.stringify(S.data); if (cloud) S.data = merge(S.data, JSON.parse(JSON.stringify(cloud))); if (!cached && !read) { read = true; S.cloud = 'ready'; S.store(); } if (JSON.stringify(S.data) !== before && S.onmerge) S.onmerge(); };
      take(await ref.get()); if (!read && typeof ref.onSnapshot === 'function') { const off = ref.onSnapshot(s => { take(s); if (read && typeof off === 'function') off(); }, () => { }); } return true;
    } catch (e) { ref = null; S.cloud = 'none'; return false; }
  };
  /* ---- progress ---- */
  S.unlocked = n => n <= 1 || S.data.settings.unlockAll || !!(S.data.levels[B.Levels[n - 2].id] || {}).won;
  S.finishLevel = function (lv, res, won, goals) { const l = S.data.levels[lv.id] || { best: 0, grade: 'F', plays: 0, won: false, goals: [] }; const rec = res.score > (l.best || 0); l.plays = (l.plays || 0) + 1; l.best = Math.max(l.best || 0, res.score); l.grade = better(l.grade || 'F', res.grade); l.won = l.won || won; l.goals = [...new Set([...(l.goals || []), ...goals])]; S.data.levels[lv.id] = l; S.data.runs++; if (won) S.data.wins++; S.store(); return rec; };
  S.encounter = function (used, detected) { for (const t of used) { const s = S.data.seen[t] = S.data.seen[t] || { e: 0, d: 0 }; s.e++; if (detected.includes(t)) s.d++; } S.store(); };
  S.endless = function (r) { S.data.endless.push(r); S.data.endless.sort((a, b) => b.score - a.score); S.data.endless = S.data.endless.slice(0, 10); S.store(); return S.data.endless.indexOf(r) + 1; };
  /* attacker mode */
  S.train = id => { S.data.red.trained[id] = 1; S.store(); };
  S.finishOp = function (id, res) { const R = S.data.red, l = R.ops[id] || { best: 0, grade: 'F', plays: 0, won: false }, rec = res.won && res.score > (l.best || 0); l.plays++; l.best = Math.max(l.best || 0, res.score); l.grade = better(l.grade, res.grade); l.won = l.won || res.won; R.ops[id] = l; R.runs++; S.store(); return rec; };
  S.next = () => { for (const l of B.Levels) if (!(S.data.levels[l.id] || {}).won) return l; return B.Levels[B.Levels.length - 1]; };
  S.wipe = function () { const s = S.data.settings; S.data = blank(); S.data.settings = s; S.store(); };
  S.load();
})(typeof globalThis !== 'undefined' ? globalThis : window);
