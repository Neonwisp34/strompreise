/* The "watch how" demos and the plain-English glossary, in a real browser. node tools/test-demo.js [shot dir] */
'use strict';
const { chromium } = require('playwright'), path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html'), dir = process.argv[2];
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const SIZES = { desk: { viewport: { width: 1200, height: 820 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };

(async () => {
  const br = await chromium.launch();
  await Promise.all(Object.entries(SIZES).map(async ([tag, o]) => {
    const cx = await br.newContext(o), pg = await cx.newPage(), errs = [], T = !!o.hasTouch;
    pg.on('pageerror', e => errs.push(String(e.stack || e).split('\n').slice(0, 3).join(' | ')));
    pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await pg.goto(URL); await pg.waitForTimeout(350); let k = 0;
    const shot = async s => { if (dir) await pg.screenshot({ path: `${dir}/${tag}-${k++}-${s}.png` }); };
    const hit = async sel => { const l = pg.locator(sel).first(); T ? await l.tap({ timeout: 4000 }) : await l.click({ timeout: 4000 }); };
    const seen = s => pg.locator(s).first().isVisible();

    // ---- auto-open on first brief, suppressed flag off ----
    await pg.evaluate(() => { window.__noDemo = 0; BREACH.Save.data.demos = {}; BREACH.Save.data.onboarded = true; BREACH.Game.brief(BREACH.Levels[0]); });
    await pg.waitForTimeout(700);
    ok(await seen('.dm-wrap'), tag + ': demo did not auto-open on first brief');
    ok(await pg.evaluate(() => document.querySelectorAll('.dm-dots i').length >= 5), tag + ': too few beats');
    ok(await pg.evaluate(() => !!(document.querySelector('.dm-cap') || {}).textContent), tag + ': empty caption');
    await shot('auto');

    // play to the end via Next, Done fires onDone
    const beats = await pg.evaluate(() => document.querySelectorAll('.dm-dots i').length);
    for (let i = 0; i < beats + 1 && !await pg.evaluate(() => !!document.querySelector('.dm-done')); i++) { await hit('.dm-nav[aria-label="Next"]'); await pg.waitForTimeout(60); }
    ok(await seen('.dm-done'), tag + ': no Done at end');
    await shot('end');
    await hit('.dm-done'); await pg.waitForTimeout(200);
    ok(!await pg.evaluate(() => !!document.querySelector('.dm-wrap')), tag + ': demo did not close on Done');

    // second brief does NOT auto-open (seen marked)
    await pg.evaluate(() => BREACH.Game.brief(BREACH.Levels[0]));
    await pg.waitForTimeout(700);
    ok(!await pg.evaluate(() => !!document.querySelector('.dm-wrap')), tag + ': demo re-opened after being seen');
    // but the Watch-how button is present and re-opens it
    ok(await seen('.watch-how'), tag + ': no Watch-how button');
    await hit('.watch-how'); await pg.waitForTimeout(300);
    ok(await seen('.dm-wrap'), tag + ': Watch-how did not open the demo');

    // ---- terms in captions are tappable -> popover -> glossary ----
    const toTerm = await pg.evaluate(() => { const b = BREACH.Game.Demo; b.close(); const beats = b.forShift(BREACH.Levels[1]).beats; return beats.findIndex(x => /\{/.test(x.say)); });
    ok(toTerm >= 0, tag + ': no term markers in any caption');
    await pg.evaluate(() => BREACH.Game.Demo.play(BREACH.Game.Demo.forShift(BREACH.Levels[1])));
    await pg.waitForTimeout(250);
    for (let i = 0; i < toTerm; i++) { await hit('.dm-nav[aria-label="Next"]'); await pg.waitForTimeout(50); }
    ok(await pg.evaluate(() => document.querySelectorAll('.dm-cap .term').length > 0), tag + ': caption term not rendered as a button');
    await hit('.dm-cap .term'); await pg.waitForTimeout(150);
    ok(await seen('.term-pop'), tag + ': term popover did not open');
    ok(await pg.evaluate(() => !!(document.querySelector('.term-pop b') || {}).textContent), tag + ': empty popover');
    await shot('term');
    await hit('.term-more'); await pg.waitForTimeout(250);
    ok(await seen('.jargon'), tag + ': All-terms link did not open the glossary');

    // ---- glossary renders and filters ----
    const rows = await pg.evaluate(() => document.querySelectorAll('.jg-row').length);
    ok(rows >= 30, tag + ': glossary has too few terms (' + rows + ')');
    await pg.locator('.jg-find').fill('ransom'); await pg.waitForTimeout(120);
    ok(await pg.evaluate(() => [...document.querySelectorAll('.jg-row')].filter(r => !r.hidden).length) < rows, tag + ': glossary search did not filter');
    await shot('glossary');
    await pg.evaluate(() => BREACH.Game.closeSheet(true));

    // ---- attacker demo + terminal typing ----
    await pg.evaluate(() => BREACH.Game.Demo.play(BREACH.Game.Demo.forAttacker()));
    await pg.waitForTimeout(300);
    ok(await seen('.dm-card.red'), tag + ': attacker demo not themed');
    // step to the terminal beat and let it type
    await hit('.dm-nav[aria-label="Next"]'); await pg.waitForTimeout(2600);
    ok(await pg.evaluate(() => /whoami/.test((document.querySelector('.dm-ty') || {}).textContent || '')), tag + ': terminal did not type the command');
    ok(await seen('.dm-term'), tag + ': no terminal in attacker demo');
    await shot('attacker');
    await pg.evaluate(() => BREACH.Game.Demo.close());

    // nothing wider than the screen while a demo is open
    await pg.evaluate(() => BREACH.Game.Demo.play(BREACH.Game.Demo.forShift(BREACH.Levels[0])));
    await pg.waitForTimeout(200);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ': demo overflows the screen');
    await pg.evaluate(() => BREACH.Game.Demo.close());

    ok(!errs.length, tag + ': page errors: ' + errs.join(' | '));
  }));
  await br.close();
  console.log(bad ? `${bad} of ${n} checks failed` : `demo ok (${n} checks)`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
