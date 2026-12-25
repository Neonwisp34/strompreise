/* Clicks through every lesson of the range in a real browser: lesson, console, workshop, launch, question. node tools/test-red-ui.js [pages] */
'use strict';
const { chromium } = require('playwright'), path = require('path'); const URL = 'file://' + path.resolve(__dirname, '../index.html'), N = +process.argv[2] || 4;
/* runs inside the page */
const play = async id => {
  const B = BREACH, R = B.Red, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], nap = ms => new Promise(f => setTimeout(f, ms));
  const m = B.Range.get(id), btn = (rx, sc) => $$('button', $(sc || 'body')).find(b => rx.test(b.textContent) && !b.disabled);
  B.Save.data.red.trained[id] = 0; B.Save.data.settings.redui = 'btn'; R.lesson(id); if (!btn(/Go to the range/)) return 'no lesson button';
  btn(/Go to the range/).click(); await nap(30); const C = R.C; C.paused = true;
  if (m.prof) {
    if (!btn(/Open the workshop/, '.rcoach')) return 'coach does not ask for the workshop';
    btn(/Open the workshop/, '.rcoach').click();
    for (const [k, v] of Object.entries(m.prof)) {
      const lab = { form: B.Player.FORMS.find(f => f.id === v), names: { label: 'Blend in' }, sleep: { label: { slow: 'Rarely', fast: 'Often' }[v] }, channel: { label: { alt: 'Port 8443', dns: 'DNS lookups' }[v] }, loader: { label: { ps: 'PowerShell download', file: 'The implant file' }[v] } }[k].label;
      const b = $$('.shop-b .rt-b').find(x => x.querySelector('b').textContent.startsWith(lab)); if (!b) return `workshop: no ${k}=${v}`; if (b.disabled) return `workshop: ${lab} locked`; b.click();
    }
    R.closeCard(); R.tick();
  }
  R.tick(); const show = btn(/Show me where/, '.rcoach'); if (!show) return 'coach does not say where: ' + $('.rcoach').innerText;
  show.click(); const mv = $(`[data-m=${m.move}]`); if (!mv || mv.offsetParent === null) return 'move hidden'; if (!mv.classList.contains('ring')) return 'move not marked';
  let ok = false; const why = [];
  const combos = async function* () {
    if (m.move === 'phish') { const kinds = $$('.dk-l .rtg')[1].children.length; for (let k = 0; k < kinds; k++) { $$('.dk-l .rtg')[1].children[k].click(); yield; const st = $('.dk-s').children.length; for (let s = 1; s < st; s++) { $('.dk-s').children[s].click(); yield; } } return; }
    const tg = $$('.rcard .rtg')[0].children.length; for (let t = 0; t < tg; t++) { $$('.rcard .rtg')[0].children[t].click(); yield; const os = $$('.ropt .rt-b').length; for (let o = 0; o < os; o++) { $$('.ropt .rt-b')[o].click(); yield; } }
  };
  mv.click(); if (!C.card) return 'no card';
  for await (const _ of combos()) { const go = btn(/^(Launch|Send)$/, '.rcard footer'); if (!go) { why.push('launch disabled'); continue; } go.click(); if (!C.card) { ok = true; break; } const t = $('.rcard .rhint').textContent; if (!t) return 'refused without a reason'; why.push(t); }
  if (!ok) return 'could not launch: ' + why.join(' / ');
  let t = 0; while (t++ < 900 && !btn(/Answer the question/, '.rcoach')) { C.w.step(0.2); if (t % 10 === 0) { R.tick(); if (t % 100 === 0) await nap(0); } }
  R.tick(); const q = btn(/Answer the question/, '.rcoach'); if (!q) return 'never finished: ' + $('.rcoach').innerText.replace(/\n/g, ' ');
  const rows = $$('.rfeed .alert').length; q.click(); $$('.qz .rt-b').find(b => b.textContent !== m.q.a[0]).click(); if (B.Save.data.red.trained[id]) return 'cleared with a wrong answer';
  $$('.qz .rt-b').find(b => b.textContent === m.q.a[0]).click(); if (!B.Save.data.red.trained[id]) return 'not cleared'; if (!btn(/^(Next|Operation)/, '.g-sheet') && B.Red.next()) return 'no way on';
  await nap(20); return { ok: 1, rows, wrong: why, over: document.documentElement.scrollWidth > innerWidth + 1 };
};
(async () => {
  const br = await chromium.launch(), errs = [], t0 = Date.now(), quiet = [], hints = []; let bad = 0;
  const cx = await br.newContext(), probe = await cx.newPage(); await probe.goto(URL); const ids = await probe.evaluate(() => BREACH.Range.modules.map(m => m.id)); await cx.close();
  await Promise.all(Array.from({ length: N }, async (_, k) => {
    const c = await br.newContext({ viewport: k % 2 ? { width: 820, height: 1180 } : { width: 1280, height: 800 } }), pg = await c.newPage();
    pg.on('pageerror', e => errs.push(String(e.stack || e).split('\n').slice(0, 3).join(' | '))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); await pg.goto(URL); await pg.waitForTimeout(400);
    for (let i = k; i < ids.length; i += N) { let r; try { r = await pg.evaluate(play, ids[i]); } catch (e) { r = String(e.message).split('\n').slice(0, 3).join(' '); } if (!r.ok || r.over) { bad++; console.log('FAIL', ids[i], typeof r === 'string' ? r : 'page scrolls sideways'); } else { if (!r.rows) quiet.push(ids[i]); if (r.wrong.length) hints.push(ids[i] + ': ' + r.wrong[0]); } }
  }));
  await br.close(); for (const e of [...new Set(errs)].slice(0, 8)) console.log('ERR', e); if (process.argv[3]) console.log(hints.join('\n')); console.log('no alert shown for:', quiet.join(' ') || 'none');
  console.log(bad || errs.length ? `${bad} of ${ids.length} lessons failed, ${errs.length} errors` : `red ui ok (${ids.length} lessons, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(bad || errs.length ? 1 : 0);
})();
