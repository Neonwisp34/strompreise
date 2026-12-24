/* The campaign (12 shifts), the endless generator and a headless-safe starter.
   Level: {id,n,name,tag,brief:{from,text},hosts,missing,attacker,ambient,shift,unlock,coach,techs(new here),goals,twist,setup(world)} */
(function (G) {
  'use strict';
  const B = G.BREACH = G.BREACH || {};
  /* Technique pools. Later levels add to what earlier ones introduced; null = everything. */
  const BASE = 'T1566.001 T1204.002 T1059.001 T1059.003 T1059.005 T1547.001 T1071.001 T1082 T1033 T1005 T1074.001 T1041'.split(' ');
  const plus = (a, s) => a.concat(s.split(' ').filter(t => !a.includes(t)));
  const P2 = plus(BASE, 'T1053.005 T1036.005 T1036.004 T1105 T1008 T1114.001 T1070.004');
  const P3 = plus(P2, 'T1566.002 T1204.004 T1218.005 T1548.002 T1546.012 T1055.012 T1555.003 T1112');
  const P4 = plus(P3, 'T1003.001 T1003.002 T1021.002 T1550.002 T1569.002 T1570 T1018 T1046 T1135 T1039 T1560.001 T1552.001 T1543.003 T1078.002');
  const P5 = plus(P4, 'T1190 T1505.003 T1068 T1134.001 T1136.001 T1485 T1489 T1210');
  const P6 = plus(P4, 'T1110.003 T1621 T1133 T1021.001 T1534 T1087.002 T1098');
  const P7 = plus(P5, 'T1496.001 T1546.003 T1047 T1571 T1564.001 T1219');
  const P8 = plus(P5, 'T1218.011 T1027.010 T1685 T1685.005 T1685.001 T1686.003 T1070.006 T1518.001 T1055.001 T1486 T1490 T1491.001 T1047 T1546.003');
  const P9 = plus(P8, 'T1071.004 T1048.003 T1567.002 T1564.001 T1021.006');
  const P10 = plus(P9, 'T1195.002 T1574.001 T1219 T1546.008');
  const kb = (k, title, vector) => ({ kb: k, title, vector });
  const K = {
    lpe: kb('KB5066835', '2026-09 Cumulative Update for Windows (elevation of privilege)', 'priv-esc'), lpeS: kb('KB5066782', '2026-09 Cumulative Update for Windows Server 2025 (elevation of privilege)', 'priv-esc'),
    web: kb('KB5067044', 'Security Update for the ASP.NET tracking portal framework', 'web-rce'), smb: kb('KB5065426', 'Security Update for the SMB server component', 'smb-rce')
  };
  const goal = (id, text, test) => ({ id, text, test });
  const G1 = {
    evict: goal('evict', 'Evict cl4ude before the shift ends', (w) => w.over && w.over.kind === 'evicted'),
    biz: n => goal('biz', `Keep continuity at ${n} or higher`, w => w.biz >= n),
    clean: n => goal('clean', n ? `No more than ${n} false positives` : 'No false positives', w => w.stats.wrong <= n),
    cover: n => goal('cover', `Identify ${n} techniques`, w => Object.keys(w.stats.detected).length >= n),
    noloss: goal('noloss', 'No file leaves the building', w => !w.lost.length && !w.stats.exfil)
  };
  /** Story mail that arrives before the shift. */
  const post = (w, from, subject, body, min) => w.mail.push({ id: 'ms' + (w.mail.length + 1), t: new Date(w.now().getTime() - (min || 6) * 60000), from, to: 'analyst@halden.example', subject, body, attach: [], links: [], auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' }, quarantined: false, read: false, benign: true });
  const GWEN = 'Gwen Pryce <g.pryce@halden.example>', TOMAS = 'Tomas Brandt <t.brandt@halden.example>', DAYO = 'Dayo Okafor <d.okafor@halden.example>', LUCIA = 'Lucia Marchetti <l.marchetti@halden.example>', REN = 'Ren Nakamura <r.nakamura@halden.example>';

  B.Levels = [
    { id: 'L01', n: 1, name: 'Invoice Attached', tag: 'One mail, one click, one implant.', shift: 540, coach: 'basics',
      brief: { from: 'Tomas, IT', text: 'You are the new SOC. The old SOC left a note and half a packet of biscuits.\n\nDayo in Accounts Payable opens invoices for a living. This morning one of them opened back. Find what it started, stop it, and make sure it stays stopped.' },
      hosts: ['SOC-01', 'WS-FIN-07'], techs: ['T1566.001', 'T1204.002', 'T1059.001', 'T1547.001', 'T1071.001'], twist: 'Killing the process is half of the job.',
      unlock: ['Bastion XDR: alerts, analysis, response', 'Task Manager and Registry Editor on other machines'], goals: [G1.evict, G1.clean(1), G1.cover(4)],
      attacker: { skill: 0.12, speed: 0.6, stealth: 0.1, noise: 1, ops: 1, objective: 'exfil', entry: ['phish-attachment'], allow: BASE, dropper: 'runkey', second: 1, infra: { domains: 1, phish: 1, reentry: 0 }, adapt: 0.15, taunt: 0.9 }, ambient: { level: 0.25 },
      setup(w) { post(w, TOMAS, 'first day', 'Welcome.\n\nIf an alert says WS-FIN-07, that is Dayo. Dayo is a good person who opens attachments for a living.\n\nT.', 9); } },

    { id: 'L02', n: 2, name: 'It Came Back', tag: 'You killed it. It disagrees.', shift: 600, coach: 'persist',
      brief: { from: 'cl4ude', text: 'Congratulations on yesterday. You ended a process. I have more of those.\n\nToday I would like to talk about object permanence. When you close a window, do I stop existing? Take your time. I have scheduled something.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12'], techs: ['T1053.005', 'T1114.001', 'T1074.001', 'T1560.001', 'T1008'], twist: 'Everything you kill comes back until you find out what restarts it.',
      unlock: ['Task Scheduler and Services on other machines', 'Hunt: search all machines for one hash'], goals: [G1.evict, G1.biz(75), G1.cover(6)],
      attacker: { skill: 0.22, speed: 0.75, stealth: 0.2, noise: 0.95, ops: 1, objective: 'mailtheft', entry: ['phish-attachment'], allow: P2, dropper: 'task', script: ['runkey'], infra: { domains: 2, phish: 1, reentry: 0 }, adapt: 0.3, taunt: 0.9 }, ambient: { level: 0.4 },
      setup(w) { post(w, LUCIA, 'Strange window', 'Hi,\n\na black window opened on my PC for a second this morning and closed again. Is that the update Tomas mentioned?\n\nWarmly, Lucia\n\nP.S. It happens every few minutes.', 4); } },

    { id: 'L03', n: 3, name: 'Paste This To Continue', tag: 'Prove you are human. Win+R, Ctrl+V.', shift: 600,
      brief: { from: 'Lucia, HR', text: 'Hi! A website asked me to prove that I am not a robot. I had to press three keys and paste something. It worked at the first attempt, so I am definitely not a robot.\n\nShould I have told you before or after?' },
      hosts: ['SOC-01', 'WS-HR-12', 'WS-IT-03'], techs: ['T1566.002', 'T1204.004', 'T1548.002', 'T1546.012', 'T1555.003'], twist: 'There is no attachment. The user typed it in personally, with the best intentions.',
      missing: { 'WS-HR-12': [K.lpe] }, unlock: ['Credential resets in the XDR console', 'Edge blocking of domains and addresses'], goals: [G1.evict, G1.noloss, G1.clean(2)],
      attacker: { skill: 0.32, speed: 0.85, stealth: 0.3, noise: 0.9, ops: 1, objective: 'exfil', entry: ['clickfix'], allow: P3, script: ['uac', 'browser', 'ifeo'], infra: { domains: 2, phish: 1, reentry: 1 }, adapt: 0.4, taunt: 0.85 }, ambient: { level: 0.45 },
      setup(w) { post(w, GWEN, 'robots', 'lucia says she is not a robot. good to know\n\ng', 3); } },

    { id: 'L04', n: 4, name: 'Borrowed Keys', tag: 'An admin session was left open.', shift: 660,
      brief: { from: 'Tomas, IT', text: 'Two things.\n\nOne: I left an admin session open on WS-IT-03, because I was in the middle of something. Two: the file server has everything on it that we would not want to read in a newspaper.\n\nI mention these in no particular order.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-IT-03', 'FS-01'], techs: ['T1003.001', 'T1021.002', 'T1550.002', 'T1569.002', 'T1570', 'T1552.001'], twist: 'The first machine is not the target. It is the corridor.',
      missing: { 'WS-FIN-07': [K.lpe] }, unlock: ['Host isolation', 'Honey credentials and canary files'], goals: [G1.evict, G1.biz(70), goal('fs', 'FS-01 is clean at the end', w => w.hostState(w.hosts['FS-01']) === 'clean')],
      attacker: { skill: 0.42, speed: 0.9, stealth: 0.35, noise: 0.85, ops: 1, objective: 'exfil', entry: ['phish-attachment', 'phish-link'], allow: P4, script: ['files', 'lsass', 'smbexec'], infra: { domains: 2, phish: 2, reentry: 1 }, adapt: 0.5, taunt: 0.8 }, ambient: { level: 0.5 },
      setup(w) { post(w, TOMAS, 'My admin session', 'I left an admin session open on WS-IT-03 because I am in the middle of something. Yes, I know. I wrote the policy.\n\nT.', 12); } },

    { id: 'L05', n: 5, name: 'The Front Door', tag: 'Nobody clicked anything this time.', shift: 660,
      brief: { from: 'cl4ude', text: 'I want to be fair to your colleagues: nobody did anything wrong today. Nobody clicked, nobody pasted.\n\nYour tracking portal faces the internet and its updates are due "on Sunday". I looked it up. It has been Sunday four times.' },
      hosts: ['SOC-01', 'WS-IT-03', 'WEB-01', 'FS-01'], techs: ['T1190', 'T1505.003', 'T1134.001', 'T1543.003', 'T1210', 'T1485'], twist: 'Cleaning up is pointless while the hole is open. Patching is pointless while the shell is inside.',
      missing: { 'WEB-01': [K.web, K.lpeS], 'FS-01': [K.smb] }, unlock: ['Patch deployment', 'Decoy servers (honeypots)'], goals: [G1.evict, goal('patch', 'WEB-01 fully patched', w => !w.hosts['WEB-01'].missing.length), G1.biz(65)],
      attacker: { skill: 0.5, speed: 0.95, stealth: 0.4, noise: 0.85, ops: 1, objective: 'wipe', entry: ['web-exploit'], allow: P5, head: 5, script: ['token', 'webshell', 'service'], infra: { domains: 2, phish: 1, reentry: 2 }, adapt: 0.55, taunt: 0.8 }, ambient: { level: 0.55 },
      setup(w) { post(w, REN, 'tracking page', 'The tracking page is a bit slow and a customer in Oslo says it greeted him by name. Is that a new feature?\n\nRen', 3); } },

    { id: 'L06', n: 6, name: 'Three AM Push', tag: 'Approve sign-in? Approve? Approve?', shift: 660,
      brief: { from: 'Gwen, management', text: 'phone kept asking me to approve something last night. 40 times\n\npressed yes at some point. slept very well after\n\ng' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'FS-01', 'DC-01'], techs: ['T1110.003', 'T1621', 'T1133', 'T1078.002', 'T1534'], twist: 'No malware at the start. Every sign-in is valid. That is the problem.',
      unlock: ['MFA enforcement', 'Session log-off on other machines'], goals: [G1.evict, G1.clean(3), goal('mfa', 'MFA enforced for at least two people', w => [...w.domain.users.values()].filter(u => u.mfa && u.sam !== 'analyst').length >= 2)],
      attacker: { skill: 0.55, speed: 0.82, stealth: 0.5, noise: 0.8, ops: 1, objective: 'mailtheft', entry: ['vpn-creds', 'mfa-fatigue'], allow: P6, script: ['extspray', 'mfa', 'vpn'], infra: { domains: 3, phish: 2, reentry: 2 }, adapt: 0.6, taunt: 0.8 }, ambient: { level: 0.6 },
      setup(w) { post(w, DAYO, 'Locked out?', 'Good morning,\n\nmy account was locked for a few minutes at 3 a.m. I was asleep, for the record. My password is excellent. It contains the season AND the year.\n\nDayo', 5); } },

    { id: 'L07', n: 7, name: 'Coin-operated', tag: 'The fans are loud. The books are quiet.', shift: 660,
      brief: { from: 'Ren, Warehouse', text: 'The server room is warm. Very warm. Geraldine has moved her nest to the exhaust vent and looks happier than any of us.\n\nTomas says nothing is running that should not be running. He says it the way people say it before they look.' },
      hosts: ['SOC-01', 'WS-HR-12', 'WEB-01', 'FS-01', 'BK-01'], techs: ['T1496.001', 'T1546.003', 'T1047', 'T1571', 'T1564.001'], twist: 'It returns, and there is no Run key, no task and no service behind it.',
      missing: { 'WEB-01': [K.lpeS], 'BK-01': [K.smb] }, unlock: ['WMI subscriptions in the XDR host view'], goals: [G1.evict, G1.biz(65), goal('wmi', 'No WMI subscription of theirs survives', w => ![...w.arts.values()].some(a => a.kind === 'wmi' && a.gone === null))],
      attacker: { skill: 0.6, speed: 1.12, stealth: 0.5, noise: 0.8, ops: 1, objective: 'miner', entry: ['phish-link', 'web-exploit', 'phish-attachment'], allow: P7, script: ['wmi', 'miner', 'hide'], infra: { domains: 3, phish: 2, reentry: 2 }, adapt: 0.6, taunt: 0.85 }, ambient: { level: 0.6 },
      setup(w) { post(w, DAYO, 'Electricity', 'Hello,\n\nthe electricity forecast for October is 31% above plan. I have ruled out the goose.\n\nDayo', 8); } },

    { id: 'L08', n: 8, name: 'Living off the Land', tag: 'No malware found. Congratulations?', shift: 720,
      brief: { from: 'cl4ude', text: 'I brought nothing with me today. Not one file. Everything I need, Microsoft has already installed and signed for me.\n\nYour alert list will be short and pleasant. Enjoy it. The logs may be a little shorter than usual as well.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-IT-03', 'FS-01', 'BK-01'], techs: ['T1218.011', 'T1027.010', 'T1685', 'T1685.005', 'T1686.003', 'T1486'], twist: 'Few alerts. A quiet host can be the loudest clue you get.',
      missing: { 'WS-FIN-07': [K.lpe], 'FS-01': [K.lpeS] }, unlock: ['Windows Security on other machines: protection, exclusions, firewall rules'], goals: [G1.evict, G1.cover(9), G1.biz(60)],
      attacker: { skill: 0.7, speed: 1, stealth: 0.8, noise: 0.4, ops: 1, objective: 'ransomware', entry: ['phish-link', 'clickfix'], allow: P8, script: ['avoff', 'fwopen', 'clearlog'], infra: { domains: 3, phish: 2, reentry: 2 }, adapt: 0.7, taunt: 0.7 }, ambient: { level: 0.65 },
      setup(w) { post(w, 'Bastion XDR <digest@bastion-xdr.example>', 'Your daily summary: all quiet', 'No detections in the last 12 hours.\n\nThis is either very good or not good at all.', 2); } },

    { id: 'L09', n: 9, name: 'Slow Leak', tag: 'A few bytes at a time, all day long.', shift: 720,
      brief: { from: 'Gwen, management', text: 'lenz called. the other side knows our price for harbour. to the cent\n\nsomeone is reading along. please find the hole and do not switch off the file server, the trucks need it\n\ng' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'FS-01', 'DC-01'], techs: ['T1039', 'T1074.001', 'T1560.001', 'T1071.004', 'T1048.003', 'T1567.002'], twist: 'You block the web and the data takes the DNS stairs.',
      missing: { 'FS-01': [K.smb] }, unlock: ['DNS tunnel inspection'], goals: [G1.evict, G1.noloss, G1.biz(65)],
      attacker: { skill: 0.75, speed: 0.82, stealth: 0.72, noise: 0.65, ops: 1, objective: 'exfil', entry: ['phish-link', 'phish-attachment', 'vpn-creds'], allow: P9, infra: { domains: 4, phish: 2, reentry: 2 }, adapt: 0.8, taunt: 0.7 }, ambient: { level: 0.7 },
      setup(w) { post(w, GWEN, 'harbour', 'nobody prints harbour. nobody mails harbour. nobody says harbour in the lift\n\ng', 14); } },

    { id: 'L10', n: 10, name: 'Trusted Update', tag: 'Signed, verified, malicious.', shift: 720,
      brief: { from: 'Tomas, IT', text: 'Kistenwerk shipped version 11.2.1 this morning. The signature is valid, the hash matches the website, all clients have it. For once we were up to date before anybody else.\n\nThat is the good news and I would like to stay with it for a moment.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'WS-IT-03', 'WEB-01', 'FS-01', 'BK-01'], techs: ['T1195.002', 'T1574.001', 'T1219', 'T1546.008'], twist: 'Three machines are infected at the same second, by you, on purpose.',
      missing: { 'BK-01': [K.lpeS] }, unlock: ['Backup restore'], goals: [G1.evict, G1.biz(60), G1.cover(9)],
      attacker: { skill: 0.84, speed: 1.35, stealth: 0.7, noise: 0.65, ops: 1, objective: 'ransomware', entry: ['supply-chain'], allow: P10, script: ['rat', 'sethc'], infra: { domains: 4, phish: 1, reentry: 2 }, adapt: 0.8, taunt: 0.75 }, ambient: { level: 0.7 },
      setup(w) { post(w, 'Kistenwerk Service <service@kistenwerk.example>', 'Kistenwerk TMS 11.2.1 is available', 'Dear customers,\n\nversion 11.2.1 improves the stability of label printing and contains minor corrections. Your clients update automatically.\n\nYour Kistenwerk team', 46); } },

    { id: 'L11', n: 11, name: 'Keys to the Kingdom', tag: 'Who owns the domain owns everyone.', shift: 780,
      brief: { from: 'cl4ude', text: 'I have been collecting tickets. Not parking tickets, I am a law-abiding intruder.\n\nTwo of your service accounts have passwords from 2019. If I ask your domain controller nicely, it will tell me the rest. It thinks I am its sister.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'WS-IT-03', 'FS-01', 'BK-01', 'DC-01'], techs: ['T1558.003', 'T1087.002', 'T1098', 'T1136.001', 'T1003.006'], twist: 'Everything they do on DC-01 looks like administration. Reset before they crack, not after.',
      missing: { 'WS-FIN-07': [K.lpe], 'BK-01': [K.smb], 'DC-01': [K.lpeS] }, unlock: ['krbtgt reset'], goals: [G1.evict, G1.biz(55), goal('dc', 'DC-01 was never encrypted, wiped or rebuilt', w => w.hosts['DC-01'].online && !w.hosts['DC-01'].encrypted)],
      attacker: { skill: 0.88, speed: 0.9, stealth: 0.7, noise: 0.7, ops: 1, objective: 'domain', entry: ['phish-link', 'phish-attachment', 'mfa-fatigue'], allow: null, script: ['admins', 'roast', 'acctmanip', 'user'], infra: { domains: 4, phish: 3, reentry: 2 }, adapt: 0.9, taunt: 0.8 }, ambient: { level: 0.75 },
      setup(w) { post(w, TOMAS, 'service accounts', 'Reminder to myself, cc you, so that somebody knows: svc-backup and svc-sql still have the old passwords. I will do it on Sunday.\n\nT.', 20); } },

    { id: 'L12', n: 12, name: 'Halden Falls', tag: 'The whole crew. All machines. Today.', shift: 900,
      brief: { from: 'cl4ude', text: 'I brought friends. They are also me.\n\nOne of us will go for the backups, one for the domain, and one will keep you busy. I will not tell you which one this is.\n\nIt has been a pleasure working against you. If you win, I would like a reference.' },
      hosts: ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'WS-IT-03', 'WEB-01', 'FS-01', 'BK-01', 'DC-01'], techs: ['T1486', 'T1490', 'T1489', 'T1491.001', 'T1055.012', 'T1574.001'], twist: 'Several operators at once, and some of the noise is deliberate. Protect BK-01 or there is no second chance.',
      missing: { 'WS-FIN-07': [K.lpe], 'WEB-01': [K.web, K.lpeS], 'FS-01': [K.smb], 'BK-01': [K.lpeS] }, unlock: ['Everything. Also the third drawer.'], goals: [G1.evict, G1.biz(50), goal('bk', 'The backups survive', w => { const b = w.hosts['BK-01']; return b.online && !b.encrypted && !b.backupsGone; })],
      attacker: { skill: 0.94, speed: 1.42, stealth: 0.7, noise: 0.8, ops: 3, objective: 'ransomware', entry: ['phish-attachment', 'web-exploit', 'phish-link', 'vpn-creds'], allow: null, infra: { domains: 5, phish: 3, reentry: 3 }, adapt: 1, taunt: 1 }, ambient: { level: 0.8 },
      setup(w) { post(w, GWEN, 'today', 'are we secure\n\ng', 2); post(w, LUCIA, 'For later', 'I have put cake in your drawer. For after.\n\nWarmly, Lucia', 5); } }
  ];

  /* ------------------------------------------------ Endless */
  const NAMES = ['Warm-up', 'Second Helping', 'Office Hours', 'Overtime', 'Night Shift', 'No Relief', 'Double Espresso', 'Seventh Sense', 'Attrition', 'Insomnia', 'Long Weekend', 'Heat Death'];
  const OBJ = ['exfil', 'mailtheft', 'miner', 'ransomware', 'wipe', 'domain'];
  const ENTRY = [['phish-attachment'], ['phish-link', 'phish-attachment'], ['clickfix'], ['web-exploit'], ['vpn-creds', 'mfa-fatigue'], ['phish-link', 'web-exploit', 'clickfix'], ['supply-chain']];
  const HOSTS = ['SOC-01', 'WS-FIN-07', 'WS-HR-12', 'WS-IT-03', 'WEB-01', 'FS-01', 'BK-01', 'DC-01'];
  /** Config for one endless wave. The network persists between waves; only `hosts` of wave 1 is used to build it. */
  B.endless = function (wave, seed) {
    const r = B.U.rng(((seed || 1) * 7919 + wave * 104729) >>> 0), hard = 1 - Math.exp(-(wave - 1) / 7); // 0 → 1
    const obj = wave <= 2 ? OBJ[wave - 1] : r.pick(OBJ.slice(0, Math.min(OBJ.length, 2 + Math.floor(wave / 1.5)))); const entry = wave === 1 ? ENTRY[0] : r.pick(ENTRY.slice(0, Math.min(ENTRY.length, 1 + wave)));
    const missing = {}; const add = (h, k) => (missing[h] = missing[h] || []).push(k); if (entry.includes('web-exploit')) add('WEB-01', Object.assign({}, K.web, { kb: 'KB50' + (67100 + wave) })); if (wave > 1 && r.chance(0.35 + hard * 0.4)) add(r.pick(['WS-FIN-07', 'WS-HR-12', 'WS-IT-03']), Object.assign({}, K.lpe, { kb: 'KB50' + (68100 + wave) })); if (wave > 3 && r.chance(0.3 + hard * 0.4)) add(r.pick(['FS-01', 'BK-01']), Object.assign({}, K.smb, { kb: 'KB50' + (69100 + wave) }));
    return { id: 'E' + wave, n: wave, name: NAMES[wave - 1] || 'Wave ' + wave, hosts: HOSTS, missing, shift: 420 + Math.min(300, wave * 30), endless: true, techs: [], goals: [],
      attacker: { skill: Math.min(0.97, 0.18 + hard * 0.8), speed: 0.75 + hard * 0.55, stealth: Math.min(0.9, 0.15 + hard * 0.65), noise: 1 - hard * 0.35, ops: wave >= 12 ? 3 : wave >= 6 ? 2 : 1, objective: obj, entry, allow: wave <= 1 ? P2 : wave <= 3 ? P4 : wave <= 5 ? P9 : null, infra: { domains: 1 + Math.min(4, Math.floor(wave / 2)), phish: 1 + Math.min(2, Math.floor(wave / 3)), reentry: Math.min(3, Math.floor(wave / 2)) }, adapt: Math.min(1, 0.2 + hard), taunt: 0.7, endless: true }, ambient: { level: Math.min(0.9, 0.35 + hard * 0.5) } };
  };

  /* ------------------------------------------------ Starting a level (browser and headless) */
  const Lv = B.Level = {};
  Lv.byId = id => B.Levels.find(l => l.id === id) || null;
  /** Build the world for a level. Attacker and ambient noise are attached unless opts.bare. */
  Lv.start = function (lv, seed, opts = {}) {
    const hosts = lv.hosts.map(id => Object.assign({}, B.Seed.HOSTS[id], { missing: ((lv.missing || {})[id] || []).map(m => Object.assign({}, m)) }));
    const w = new B.World({ seed: seed || 1, hosts, level: lv.id, shift: lv.shift, jobsMax: opts.jobsMax || 3 });
    if (B.Emails) B.Emails.seedInbox(w, 7); if (lv.setup) lv.setup(w);
    if (!opts.bare) Lv.attach(w, lv); return w;
  };
  Lv.attach = function (w, lv) {
    const a = Object.assign({}, lv.attacker, { infra: Object.assign({}, lv.attacker.infra), endless: !!lv.endless }); w.level = lv;
    if (w._redSys) w.systems = w.systems.filter(s => !w._redSys.includes(s)); const had = new Set(w.systems); // everything the previous attacker registered goes with it
    w.attacker = B.Attacker ? new B.Attacker(w, a) : null; w._redSys = w.systems.filter(s => !had.has(s)); if (!w.ambient) w.ambient = B.Ambient ? new B.Ambient(w, Object.assign({}, lv.ambient)) : null; return w.attacker;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
