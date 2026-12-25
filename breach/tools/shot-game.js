/* Drives the game layer in Chromium and takes screenshots. node tools/shot-game.js [views] [scenes] [--stub] [--http]
   views: d,t,p,m (1440x900, 1180x820, 820x1180 touch, 390x844 touch)  scenes: menu,play,end,all */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), http = require('http');
const OUT = process.env.OUT || '/tmp/claude-0/s/954382748010/scratchpad/game', ROOT = path.join(__dirname, '..'); const A = process.argv.slice(2), flag = f => A.includes(f), pos = A.filter(a => !a.startsWith('--'));
const VIEWS = { d: [1440, 900], t: [1180, 820, 1], p: [820, 1180, 1], m: [390, 844, 1] }, views = (pos[0] || 'd,t,p,m').split(','), scenes = (pos[1] || 'all').split(','); const want = s => scenes.includes('all') || scenes.includes(s);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
(async () => {
  let base = 'file://' + ROOT + '/index.html', srv; if (flag('--http')) { srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' }); r.end(d || ''); }); }).listen(0); base = `http://127.0.0.1:${srv.address().port}/index.html`; }
  const br = await chromium.launch(); let bad = 0;
  for (const v of views) {
    const [w, h, touch] = VIEWS[v]; const cx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: v === 'm', deviceScaleFactor: 1 }); const pg = await cx.newPage(); const errs = []; pg.on('console', m => { if (m.type() === 'error') errs.push(m.text() + ' ' + (m.location().url || '')); }); pg.on('pageerror', e => errs.push('PAGE ' + e.stack.split('\n').slice(0, 4).join(' | ')));
    const shot = async n => { await pg.screenshot({ path: `${OUT}/${v}-${n}.png` }); }; const wait = ms => pg.waitForTimeout(ms); const ev = (f, a) => pg.evaluate(f, a);
    await pg.goto(base); await pg.addScriptTag({ path: path.join(__dirname, 'stub-attacker.js') }); await wait(900); await ev(() => { window.__noDemo = 1; });
    if (flag('--stub')) await ev(() => { BREACH.Attacker = BREACH.StubAttacker; BREACH.Ambient = null; });
    /* returns horizontal overflow and off-screen buttons */
    const fit = async n => { const o = await ev(() => { const r = []; if (document.documentElement.scrollWidth > innerWidth + 1) r.push('doc overflow ' + document.documentElement.scrollWidth); const g = document.getElementById('game'); if (g && !g.hidden && g.scrollWidth > g.clientWidth + 1) r.push('game overflow ' + g.scrollWidth + '/' + g.clientWidth); const hud = document.getElementById('hud'); if (hud && hud.scrollWidth > hud.clientWidth + 1) r.push('hud overflow ' + hud.scrollWidth + '/' + hud.clientWidth); return r; }); if (o.length) console.log(v, n, o.join('; ')); };
    if (want('menu')) {
      await shot('title'); await fit('title'); await ev(() => BREACH.Game.campaign()); await wait(150); await shot('campaign'); await fit('campaign'); await ev(() => BREACH.Game.brief(BREACH.Levels[3])); await wait(150); await shot('brief'); await fit('brief');
      await ev(() => BREACH.Game.guide()); await wait(250); await shot('guide'); await ev(() => BREACH.Game.openLesson('T1685.005')); await wait(250); await shot('lesson'); await ev(() => BREACH.Game.settings()); await wait(250); await shot('settings'); await ev(() => BREACH.Game.help()); await wait(250); await shot('help'); await ev(() => { BREACH.Game.closeSheet(); BREACH.Game.endless(); }); await wait(150); await shot('endless'); await fit('endless');
    }
    const enter = async (lv, stub) => { await ev(([lv, stub]) => { window.__stub = stub; if (stub) BREACH.Attacker = BREACH.StubAttacker; BREACH.Game._retry = true; BREACH.Game.start(BREACH.Levels[lv], 7); }, [lv, stub]); await wait(300); };
    const run = s => ev(s => { const w = BREACH.Game.world; for (let i = 0; i < s * 10 && w && !w.over; i++) w.step(0.1); }, s);
    if (want('play')) {
      await enter(0, { kind: 'exfil', end: 200 }); await wait(800); await shot('play0'); await ev(() => { const b = [...document.querySelectorAll('.g-coach .gb')][0]; if (b) b.click(); }); await wait(500); await shot('play1'); await fit('play'); await run(13); await wait(400); await ev(() => { try { BREACH.Shell.open('xdr', { tab: 'alerts' }); } catch (e) { } }); await wait(700); await shot('play2'); await run(9); await wait(600); await shot('play3'); await ev(() => BREACH.Game.Coach.hint()); await wait(300); await shot('hint'); await ev(() => document.querySelector('.cl-fab').click()); await wait(200); await ev(() => document.querySelector('.cl-reps button').click()); await wait(2600); await shot('chat'); await ev(() => BREACH.Game.HUD.menu()); await wait(300); await shot('hudmenu'); await ev(() => BREACH.Game.quit()); await wait(200);
    }
    if (want('end')) for (const k of ['ransomware', 'exfil', 'mailtheft', 'domain', 'wipe', 'miner', 'business', 'evicted']) {
      await enter(k === 'evicted' ? 0 : 11, { kind: k, end: 50 }); await run(49); await wait(150); await run(3); await wait(k === 'ransomware' ? 1500 : 700); if (k === 'ransomware' || k === 'wipe') await shot('fx-' + k); await wait(2600); await shot('end-' + k); await fit('end-' + k);
      if (k === 'ransomware') { await ev(() => BREACH.Game.debrief(BREACH.Game.last)); await wait(300); await shot('db-over'); await fit('db-over'); for (const t of ['line', 'less', 'replay']) { await ev(t => BREACH.Game.debrief(BREACH.Game.last, t), t); await wait(t === 'replay' ? 6500 : 300); await shot('db-' + t); await fit('db-' + t); } }
      await ev(() => BREACH.Game.menu());
    }
    const real = errs.filter(e => !/ERR_FILE_NOT_FOUND|404/.test(e)); bad += real.length; console.log(v, 'errors:', real.length, [...new Set(real)].slice(0, 8).join('\n  '), errs.length - real.length ? `(${errs.length - real.length} missing files)` : ''); await cx.close();
  }
  await br.close(); if (srv) srv.close(); process.exit(bad ? 1 : 0);
})();
